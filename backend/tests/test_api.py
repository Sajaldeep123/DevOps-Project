import os
import sys
import pytest

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from app import create_app
from app.config import TestingConfig
from app.extensions import db


@pytest.fixture()
def client():
    app = create_app(TestingConfig)
    with app.app_context():
        db.create_all()
        yield app.test_client()
        db.session.remove()
        db.drop_all()


def test_health_and_empty_states(client):
    res = client.get("/api/health")
    assert res.status_code == 200
    data = res.get_json()
    assert data["status"] == "healthy"
    assert data["database"] == "connected"

    # Empty dashboard stats should not divide by zero
    stats = client.get("/api/dashboard/stats").get_json()
    assert stats["total_runs"] == 0
    assert stats["success_rate"] == 0.0
    assert stats["avg_duration"] == 0.0
    assert stats["failed_runs"] == 0

    # Empty mutation stats should not divide by zero
    mut_stats = client.get("/api/mutation/stats").get_json()
    assert mut_stats["total_mutations"] == 0
    assert mut_stats["mutation_score"] == 0.0


def test_pipeline_runs_crud_and_calculations(client):
    # Create two pipeline runs with stages
    run1_payload = {
        "run_id": "run-101",
        "workflow_name": "Production Deploy",
        "branch": "main",
        "commit_sha": "abc1234",
        "status": "success",
        "trigger_type": "push",
        "execution_date": "2026-03-15T10:00:00Z",
        "stages": [
            {"stage_name": "Checkout", "duration": 5, "status": "success"},
            {"stage_name": "Install Dependencies", "duration": 45, "status": "success"},
            {"stage_name": "Build", "duration": 120, "status": "success"},
            {"stage_name": "Test", "duration": 210, "status": "success"},
            {"stage_name": "Deploy", "duration": 40, "status": "success"},
        ],
    }
    res1 = client.post("/api/runs", json=run1_payload)
    assert res1.status_code == 201
    created1 = res1.get_json()
    assert created1["duration"] == 420
    assert len(created1["stages"]) == 5

    run2_payload = {
        "run_id": "run-102",
        "workflow_name": "PR Checks",
        "branch": "feature/auth",
        "commit_sha": "def5678",
        "status": "failed",
        "trigger_type": "pull_request",
        "execution_date": "2026-03-16T12:00:00Z",
        "failure_message": "Auth test failed",
        "stages": [
            {"stage_name": "Checkout", "duration": 5, "status": "success"},
            {"stage_name": "Test", "duration": 30, "status": "failed"},
        ],
    }
    res2 = client.post("/api/runs", json=run2_payload)
    assert res2.status_code == 201

    # List & lookup by run_id and numeric id
    list_res = client.get("/api/runs").get_json()
    assert list_res["total"] == 2
    assert client.get("/api/runs/run-101").status_code == 200
    assert client.get(f"/api/runs/{created1['id']}").status_code == 200

    # Dashboard stats & analytics
    stats = client.get("/api/dashboard/stats").get_json()
    assert stats["total_runs"] == 2
    assert stats["success_runs"] == 1
    assert stats["failed_runs"] == 1
    assert stats["success_rate"] == 50.0
    assert stats["avg_duration"] == 227.5

    overview = client.get("/api/analytics/overview").get_json()
    assert overview["slowest_stage"]["stage_name"] in {"Build", "Test"}
    stages = client.get("/api/analytics/stages").get_json()["stages"]
    test_stage = next(s for s in stages if s["stage_name"] == "Test")
    assert test_stage["runs"] == 2
    assert test_stage["failure_rate"] == 50.0
    assert test_stage["avg_duration"] == 120.0

    # Update & Delete
    upd = client.put("/api/runs/run-102", json={"status": "success", "failure_message": None})
    assert upd.status_code == 200
    assert upd.get_json()["status"] == "success"

    del_res = client.delete("/api/runs/run-102")
    assert del_res.status_code == 200
    assert client.get("/api/runs/run-102").status_code == 404


def test_optimization_crud_and_analyzer(client):
    # Seed a run with slow Install Dependencies & Test
    client.post(
        "/api/runs",
        json={
            "run_id": "run-200",
            "workflow_name": "Production Deploy",
            "branch": "main",
            "commit_sha": "1112223",
            "status": "success",
            "stages": [
                {"stage_name": "Install Dependencies", "duration": 50, "status": "success"},
                {"stage_name": "Build", "duration": 120, "status": "success"},
                {"stage_name": "Test", "duration": 200, "status": "success"},
            ],
        },
    )

    analyzed = client.post("/api/optimization/analyze")
    assert analyzed.status_code == 200
    recs = analyzed.get_json()["recommendations"]
    assert len(recs) >= 3

    rec_id = recs[0]["id"]
    upd = client.put(f"/api/optimization/recommendations/{rec_id}", json={"reviewed": True})
    assert upd.status_code == 200
    assert upd.get_json()["reviewed"] is True

    created = client.post(
        "/api/optimization/recommendations",
        json={
            "title": "Custom Cache",
            "stage": "Build",
            "priority": "High",
            "problem": "Slow build",
            "metric": "120s",
            "recommended_action": "Enable cache",
            "expected_benefit": "40s saved",
        },
    )
    assert created.status_code == 201
    new_id = created.get_json()["id"]
    assert client.delete(f"/api/optimization/recommendations/{new_id}").status_code == 200


def test_mutation_and_comparison_and_settings(client):
    # Mutation tests
    client.post(
        "/api/mutation",
        json={
            "file_name": "auth.js",
            "mutation_expression": "a == b",
            "result": "survived",
            "test_name": "testAuth",
            "duration": 1.2,
        },
    )
    client.post(
        "/api/mutation",
        json={
            "file_name": "auth.js",
            "mutation_expression": "a === b",
            "result": "killed",
            "test_name": "testAuthStrict",
            "duration": 1.4,
        },
    )
    client.post(
        "/api/mutation",
        json={
            "file_name": "api.js",
            "mutation_expression": "timeout: 5000",
            "result": "timeout",
            "test_name": "testTimeout",
            "duration": 5.0,
        },
    )

    stats = client.get("/api/mutation/stats").get_json()
    assert stats["total_mutations"] == 3
    assert stats["killed_mutations"] == 1
    assert stats["survived_mutations"] == 1
    assert stats["timeout_mutations"] == 1
    assert stats["mutation_score"] == 50.0
    assert stats["vulnerable_file"] == "auth.js"

    # Comparison
    comp = client.post(
        "/api/comparison/calculate",
        json={"baseline_duration": 420, "optimized_duration": 280},
    )
    assert comp.status_code == 201
    comp_data = comp.get_json()
    assert comp_data["time_saved"] == 140.0
    assert round(comp_data["improvement_percentage"], 1) == 33.3

    hist = client.get("/api/comparison/history").get_json()
    assert hist["total"] == 1

    # Settings
    s_get = client.get("/api/settings")
    assert s_get.status_code == 200
    s_put = client.put(
        "/api/settings",
        json={"api_base_url": "http://localhost:5000/api", "theme": "light"},
    )
    assert s_put.status_code == 200
    assert s_put.get_json()["theme"] == "light"
