"""Database seeding script with demonstration data for DevOps Optimizer Dashboard.

Run from the backend directory:
    python scripts/seed.py
"""
from datetime import datetime, timedelta, timezone
import os
import sys

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from app import create_app
from app.extensions import db
from app.models import (
    AppSettings,
    MutationTest,
    OptimizationComparison,
    OptimizationRecommendation,
    PipelineMetric,
    PipelineRun,
    PipelineStage,
)
from app.services import analytics_service


def utc_days_ago(days: int, hour: int = 12, minute: int = 0) -> datetime:
    base = datetime.now(timezone.utc).replace(tzinfo=None, hour=hour, minute=minute, second=0, microsecond=0)
    return base - timedelta(days=days)


DEMO_RUNS = [
    {
        "run_id": "run-4029",
        "workflow_name": "Production Deploy",
        "branch": "main",
        "commit_sha": "a1b2c3d",
        "status": "success",
        "duration": 420,
        "trigger_type": "push",
        "execution_date": utc_days_ago(0, 14, 30),
        "failure_message": None,
        "stages": [
            {"stage_name": "Checkout", "duration": 5, "status": "success"},
            {"stage_name": "Install Dependencies", "duration": 45, "status": "success"},
            {"stage_name": "Build", "duration": 120, "status": "success"},
            {"stage_name": "Test", "duration": 210, "status": "success"},
            {"stage_name": "Deploy", "duration": 40, "status": "success"},
        ],
    },
    {
        "run_id": "run-4028",
        "workflow_name": "PR Checks",
        "branch": "feature/new-login",
        "commit_sha": "e4f5g6h",
        "status": "failed",
        "duration": 185,
        "trigger_type": "pull_request",
        "execution_date": utc_days_ago(1, 13, 15),
        "failure_message": "[Demo] Tests failed in suite Auth: 'should redirect after login'",
        "stages": [
            {"stage_name": "Checkout", "duration": 6, "status": "success"},
            {"stage_name": "Install Dependencies", "duration": 42, "status": "success"},
            {"stage_name": "Build", "duration": 115, "status": "success"},
            {"stage_name": "Test", "duration": 22, "status": "failed"},
        ],
    },
    {
        "run_id": "run-4027",
        "workflow_name": "Production Deploy",
        "branch": "main",
        "commit_sha": "i7j8k9l",
        "status": "success",
        "duration": 415,
        "trigger_type": "push",
        "execution_date": utc_days_ago(2, 10, 5),
        "failure_message": None,
        "stages": [
            {"stage_name": "Checkout", "duration": 4, "status": "success"},
            {"stage_name": "Install Dependencies", "duration": 46, "status": "success"},
            {"stage_name": "Build", "duration": 118, "status": "success"},
            {"stage_name": "Test", "duration": 208, "status": "success"},
            {"stage_name": "Deploy", "duration": 39, "status": "success"},
        ],
    },
    {
        "run_id": "run-4026",
        "workflow_name": "Nightly Build",
        "branch": "develop",
        "commit_sha": "m0n1o2p",
        "status": "cancelled",
        "duration": 120,
        "trigger_type": "schedule",
        "execution_date": utc_days_ago(3, 2, 0),
        "failure_message": None,
        "stages": [
            {"stage_name": "Checkout", "duration": 5, "status": "success"},
            {"stage_name": "Install Dependencies", "duration": 45, "status": "success"},
            {"stage_name": "Build", "duration": 70, "status": "cancelled"},
        ],
    },
    {
        "run_id": "run-4025",
        "workflow_name": "PR Checks",
        "branch": "fix/header-bug",
        "commit_sha": "q3r4s5t",
        "status": "success",
        "duration": 380,
        "trigger_type": "pull_request",
        "execution_date": utc_days_ago(4, 16, 45),
        "failure_message": None,
        "stages": [
            {"stage_name": "Checkout", "duration": 6, "status": "success"},
            {"stage_name": "Install Dependencies", "duration": 44, "status": "success"},
            {"stage_name": "Build", "duration": 122, "status": "success"},
            {"stage_name": "Test", "duration": 208, "status": "success"},
        ],
    },
    {
        "run_id": "run-4024",
        "workflow_name": "Production Deploy",
        "branch": "main",
        "commit_sha": "u6v7w8x",
        "status": "success",
        "duration": 405,
        "trigger_type": "push",
        "execution_date": utc_days_ago(5, 11, 20),
        "failure_message": None,
        "stages": [
            {"stage_name": "Checkout", "duration": 5, "status": "success"},
            {"stage_name": "Install Dependencies", "duration": 43, "status": "success"},
            {"stage_name": "Build", "duration": 116, "status": "success"},
            {"stage_name": "Test", "duration": 201, "status": "success"},
            {"stage_name": "Deploy", "duration": 40, "status": "success"},
        ],
    },
]

DEMO_RECOMMENDATIONS = [
    {
        "title": "Implement Dependency Caching",
        "stage": "Install Dependencies",
        "priority": "High",
        "problem": "[Demo] Dependencies are downloaded fresh on every run, taking ~45s.",
        "metric": "45s average duration",
        "recommended_action": "Add actions/cache for node_modules based on package-lock.json.",
        "expected_benefit": "~30s saved per run (Demo Data)",
        "reviewed": False,
    },
    {
        "title": "Enable Parallel Test Execution",
        "stage": "Test",
        "priority": "Critical",
        "problem": "[Demo] Test suite runs sequentially and takes over 3.5 minutes.",
        "metric": "210s average duration",
        "recommended_action": "Split test jobs across 3 parallel runners or use worker threads.",
        "expected_benefit": "~120s saved per run (Demo Data)",
        "reviewed": False,
    },
    {
        "title": "Cache Build Artifacts",
        "stage": "Build",
        "priority": "Medium",
        "problem": "[Demo] Bundler compiles assets from scratch on each pipeline run.",
        "metric": "120s average duration",
        "recommended_action": "Utilize filesystem caching for build artifacts between pipeline runs.",
        "expected_benefit": "~40s saved per run (Demo Data)",
        "reviewed": True,
    },
    {
        "title": "Optimize Deployment Rollout Time",
        "stage": "Deploy",
        "priority": "Medium",
        "problem": "[Demo] Production deployment uploads full bundle images sequentially.",
        "metric": "40s average duration",
        "recommended_action": "Enable layer caching and incremental static asset uploads.",
        "expected_benefit": "~15s saved per run (Demo Data)",
        "reviewed": False,
    },
]

DEMO_MUTATION_TESTS = [
    {
        "file_name": "auth.js",
        "mutation_expression": "if (user.role == 'admin')",
        "result": "survived",
        "test_name": "shouldLogin()",
        "duration": 1.2,
    },
    {
        "file_name": "auth.js",
        "mutation_expression": "if (user.role === 'admin')",
        "result": "killed",
        "test_name": "shouldDenyAccess()",
        "duration": 1.5,
    },
    {
        "file_name": "math.js",
        "mutation_expression": "return a + b",
        "result": "killed",
        "test_name": "addsNumbers()",
        "duration": 0.8,
    },
    {
        "file_name": "payment.js",
        "mutation_expression": "amount > 0",
        "result": "survived",
        "test_name": "processPayment()",
        "duration": 2.1,
    },
    {
        "file_name": "payment.js",
        "mutation_expression": "amount >= 0",
        "result": "killed",
        "test_name": "handlesZero()",
        "duration": 1.9,
    },
    {
        "file_name": "api.js",
        "mutation_expression": "timeout: 5000",
        "result": "timeout",
        "test_name": "handlesTimeout()",
        "duration": 5.0,
    },
]

DEMO_COMPARISONS = [
    {
        "stage_name": "Total Pipeline (Demo Baseline)",
        "baseline_duration": 420.0,
        "optimized_duration": 330.0,
        "time_saved": 90.0,
        "improvement_percentage": 21.43,
    },
]


def seed_database():
    app = create_app()
    with app.app_context():
        print("Seeding demonstration data into database...")

        # 1. Pipeline Runs & Stages
        runs_created = 0
        for item in DEMO_RUNS:
            existing = PipelineRun.query.filter_by(run_id=item["run_id"]).first()
            if existing:
                continue
            run = PipelineRun(
                run_id=item["run_id"],
                workflow_name=item["workflow_name"],
                branch=item["branch"],
                commit_sha=item["commit_sha"],
                status=item["status"],
                duration=item["duration"],
                trigger_type=item["trigger_type"],
                execution_date=item["execution_date"],
                failure_message=item["failure_message"],
            )
            for stage in item["stages"]:
                run.stages.append(PipelineStage(**stage))
            db.session.add(run)
            runs_created += 1

        db.session.commit()

        # 2. Pipeline Metrics snapshots (if table empty)
        if PipelineMetric.query.count() == 0:
            latest_run = PipelineRun.query.order_by(PipelineRun.id.desc()).first()
            if latest_run:
                for metric in analytics_service.get_stage_metrics():
                    db.session.add(
                        PipelineMetric(
                            pipeline_run_id=latest_run.id,
                            stage_name=metric["stage_name"],
                            avg_duration=metric["avg_duration"],
                            failure_rate=metric["failure_rate"],
                            total_runs=metric["runs"],
                        )
                    )
                db.session.commit()

        # 3. Optimization Recommendations
        recs_created = 0
        if OptimizationRecommendation.query.count() == 0:
            for rec in DEMO_RECOMMENDATIONS:
                db.session.add(OptimizationRecommendation(**rec))
                recs_created += 1
            db.session.commit()

        # 4. Mutation Tests
        mutations_created = 0
        if MutationTest.query.count() == 0:
            for mut in DEMO_MUTATION_TESTS:
                db.session.add(MutationTest(**mut))
                mutations_created += 1
            db.session.commit()

        # 5. Optimization Comparisons
        comparisons_created = 0
        if OptimizationComparison.query.count() == 0:
            for comp in DEMO_COMPARISONS:
                db.session.add(OptimizationComparison(**comp))
                comparisons_created += 1
            db.session.commit()

        # 6. Default App Settings
        if AppSettings.query.count() == 0:
            db.session.add(
                AppSettings(
                    api_base_url="http://localhost:5000/api",
                    theme="system",
                    auto_refresh=False,
                    refresh_interval=30,
                )
            )
            db.session.commit()

        print(
            f"Demo seeding complete: {runs_created} runs, {recs_created} recommendations, "
            f"{mutations_created} mutation tests, {comparisons_created} comparisons added."
        )


if __name__ == "__main__":
    seed_database()
