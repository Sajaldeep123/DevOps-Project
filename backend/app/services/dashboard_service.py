from app.models.pipeline import PipelineRun
from app.services import analytics_service


def get_stats() -> dict:
    """Calculate dashboard KPI statistics from database records."""
    overview = analytics_service.get_overview()
    return {
        "total_runs": overview["total_runs"],
        "completed_runs": overview["completed_runs"],
        "success_runs": overview["success_runs"],
        "failed_runs": overview["failed_runs"],
        "cancelled_runs": overview["cancelled_runs"],
        "running_runs": overview["running_runs"],
        "success_rate": overview["success_rate"],
        "avg_duration": overview["avg_duration"],
    }


def get_trends() -> list[dict]:
    """Return baseline and optimized pipeline duration trends."""
    return analytics_service.get_trends()


def get_stage_metrics() -> list[dict]:
    """Return average duration and failure rate for each pipeline stage."""
    return analytics_service.get_stage_metrics()


def get_recent_runs(limit: int = 5) -> list[dict]:
    """Return the latest pipeline executions ordered by execution date."""
    runs = (
        PipelineRun.query.order_by(PipelineRun.execution_date.desc(), PipelineRun.id.desc())
        .limit(limit)
        .all()
    )
    return [run.to_dict(include_stages=True) for run in runs]
