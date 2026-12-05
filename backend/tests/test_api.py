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


def register_and_get_headers(client, email="alex@devops.io", password="password123", name="Alex Rivera"):
    res = client.post(
        "/api/auth/register",
        json={
            "name": name,
            "email": email,
            "password": password,
            "role": "Platform Engineer",
            "organization": "CloudOps",
        },
    )
    assert res.status_code == 201
    token = res.get_json()["token"]
    return {"Authorization": f"Bearer {token}"}


def test_auth_protection_register_login_profile_logout(client):
    # Public health check stays accessible
    health = client.get("/api/health")
    assert health.status_code == 200
    assert health.get_json()["status"] == "healthy"

    # Protected routes reject unauthenticated requests
    assert client.get("/api/dashboard/stats").status_code == 401
    assert client.get("/api/runs").status_code == 401
    assert client.get("/api/settings").status_code == 401
    assert client.get("/api/auth/me").status_code == 401

    # Register
    reg = client.post(
        "/api/auth/register",
        json={"name": "Jordan Lee", "email": "jordan@example.com", "password": "secret123"},
    )
    assert reg.status_code == 201
    reg_data = reg.get_json()
    assert reg_data["user"]["email"] == "jordan@example.com"
    assert "password_hash" not in reg_data["user"]

    # Duplicate email returns 409
    dup = client.post(
        "/api/auth/register",
        json={"name": "Jordan 2", "email": "jordan@example.com", "password": "secret123"},
    )
    assert dup.status_code == 409

    # Invalid login returns 401
    bad_login = client.post(
        "/api/auth/login",
        json={"email": "jordan@example.com", "password": "wrongpassword"},
    )
    assert bad_login.status_code == 401

    # Valid login
    login_res = client.post(
        "/api/auth/login",
        json={"email": "jordan@example.com", "password": "secret123"},
    )
    assert login_res.status_code == 200
    token = login_res.get_json()["token"]
    headers = {"Authorization": f"Bearer {token}"}

    # Me & Profile update
    me_res = client.get("/api/auth/me", headers=headers)
    assert me_res.status_code == 200
    assert me_res.get_json()["user"]["name"] == "Jordan Lee"

    prof_res = client.put(
        "/api/auth/profile",
        headers=headers,
        json={"name": "Jordan K. Lee", "role": "SRE Lead", "organization": "Acme"},
    )
    assert prof_res.status_code == 200
    assert prof_res.get_json()["user"]["name"] == "Jordan K. Lee"
    assert prof_res.get_json()["user"]["role"] == "SRE Lead"

    # Logout invalidates token
    logout_res = client.post("/api/auth/logout", headers=headers)
    assert logout_res.status_code == 200
    assert client.get("/api/auth/me", headers=headers).status_code == 401


def test_health_and_empty_states(client):
    headers = register_and_get_headers(client)

    res = client.get("/api/health")
    assert res.status_code == 200
    data = res.get_json()
    assert data["status"] == "healthy"
    assert data["database"] == "connected"

    # Empty dashboard stats should not divide by zero
    stats = client.get("/api/dashboard/stats", headers=headers).get_json()
    assert stats["total_runs"] == 0
    assert stats["success_rate"] == 0.0
    assert stats["avg_duration"] == 0.0
    assert stats["failed_runs"] == 0

    # Empty mutation stats should not divide by zero
    mut_stats = client.get("/api/mutation/stats", headers=headers).get_json()
    assert mut_stats["total_mutations"] == 0
    assert mut_stats["mutation_score"] == 0.0


def test_pipeline_runs_crud_and_calculations(client):
    headers = register_and_get_headers(client)

    run1_payload = {
        "run_id": "run-101",
        "workflow_name": "Production Deploy",
        "branch": "main",
        "commit_sha": "abc1234",
        "status": "success",
        "trigger_type": "push",
        "execution_date": "2026-03-15T10:00:00Z",
        "execution_logs": "Build succeeded in 420s",
        "stages": [
            {"stage_name": "Checkout", "duration": 5, "status": "success"},
            {"stage_name": "Install Dependencies", "duration": 45, "status": "success"},
            {"stage_name": "Build", "duration": 120, "status": "success"},
            {"stage_name": "Test", "duration": 210, "status": "success"},
            {"stage_name": "Deploy", "duration": 40, "status": "success"},
        ],
    }
    res1 = client.post("/api/runs", json=run1_payload, headers=headers)
    assert res1.status_code == 201
    created1 = res1.get_json()
    assert created1["duration"] == 420
    assert created1["execution_logs"] == "Build succeeded in 420s"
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
    res2 = client.post("/api/runs", json=run2_payload, headers=headers)
    assert res2.status_code == 201

    list_res = client.get("/api/runs", headers=headers).get_json()
    assert list_res["total"] == 2
    assert client.get("/api/runs/run-101", headers=headers).status_code == 200
    assert client.get(f"/api/runs/{created1['id']}", headers=headers).status_code == 200

    stats = client.get("/api/dashboard/stats", headers=headers).get_json()
    assert stats["total_runs"] == 2
    assert stats["success_runs"] == 1
    assert stats["failed_runs"] == 1
    assert stats["success_rate"] == 50.0
    assert stats["avg_duration"] == 227.5

    overview = client.get("/api/analytics/overview", headers=headers).get_json()
    assert overview["slowest_stage"]["stage_name"] in {"Build", "Test"}
    stages = client.get("/api/analytics/stages", headers=headers).get_json()["stages"]
    test_stage = next(s for s in stages if s["stage_name"] == "Test")
    assert test_stage["runs"] == 2
    assert test_stage["failure_rate"] == 50.0
    assert test_stage["avg_duration"] == 120.0

    upd = client.put(
        "/api/runs/run-102",
        json={"status": "success", "failure_message": None},
        headers=headers,
    )
    assert upd.status_code == 200
    assert upd.get_json()["status"] == "success"

    del_res = client.delete("/api/runs/run-102", headers=headers)
    assert del_res.status_code == 200
    assert client.get("/api/runs/run-102", headers=headers).status_code == 404


def test_optimization_crud_and_analyzer(client):
    headers = register_and_get_headers(client)

    client.post(
        "/api/runs",
        headers=headers,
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

    analyzed = client.post("/api/optimization/analyze", headers=headers)
    assert analyzed.status_code == 200
    recs = analyzed.get_json()["recommendations"]
    assert len(recs) >= 3

    rec_id = recs[0]["id"]
    upd = client.put(
        f"/api/optimization/recommendations/{rec_id}",
        json={"reviewed": True},
        headers=headers,
    )
    assert upd.status_code == 200
    assert upd.get_json()["reviewed"] is True

    created = client.post(
        "/api/optimization/recommendations",
        headers=headers,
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
    assert client.delete(f"/api/optimization/recommendations/{new_id}", headers=headers).status_code == 200


def test_mutation_and_comparison_and_settings(client):
    headers = register_and_get_headers(client)

    m1 = client.post(
        "/api/mutation",
        headers=headers,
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
        headers=headers,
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
        headers=headers,
        json={
            "file_name": "api.js",
            "mutation_expression": "timeout: 5000",
            "result": "timeout",
            "test_name": "testTimeout",
            "duration": 5.0,
        },
    )

    stats = client.get("/api/mutation/stats", headers=headers).get_json()
    assert stats["total_mutations"] == 3
    assert stats["killed_mutations"] == 1
    assert stats["survived_mutations"] == 1
    assert stats["timeout_mutations"] == 1
    assert stats["mutation_score"] == 50.0
    assert stats["vulnerable_file"] == "auth.js"

    # Delete mutation test
    m1_id = m1.get_json()["id"]
    assert client.delete(f"/api/mutation/{m1_id}", headers=headers).status_code == 200

    # Comparison
    comp = client.post(
        "/api/comparison/calculate",
        headers=headers,
        json={"baseline_duration": 420, "optimized_duration": 280},
    )
    assert comp.status_code == 201
    comp_data = comp.get_json()
    assert comp_data["time_saved"] == 140.0
    assert round(comp_data["improvement_percentage"], 1) == 33.3

    hist = client.get("/api/comparison/history", headers=headers).get_json()
    assert hist["total"] == 1
    comp_id = hist["history"][0]["id"]
    assert client.delete(f"/api/comparison/history/{comp_id}", headers=headers).status_code == 200

    # Settings
    s_get = client.get("/api/settings", headers=headers)
    assert s_get.status_code == 200
    s_put = client.put(
        "/api/settings",
        headers=headers,
        json={"api_base_url": "http://localhost:5000/api", "theme": "dark", "auto_refresh": True, "refresh_interval": 60},
    )
    assert s_put.status_code == 200
    assert s_put.get_json()["theme"] == "dark"
    assert s_put.get_json()["auto_refresh"] is True
