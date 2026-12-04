from sqlalchemy import func
from app.extensions import db
from app.models.metrics import OptimizationComparison
from app.models.pipeline import PipelineRun, PipelineStage

STANDARD_STAGE_ORDER = {
    "Checkout": 1,
    "Install Dependencies": 2,
    "Build": 3,
    "Test": 4,
    "Deploy": 5,
}


def get_stage_metrics() -> list[dict]:
    """Aggregate average duration, failure rate, and run count per pipeline stage."""
    rows = (
        db.session.query(
            PipelineStage.stage_name,
            func.avg(PipelineStage.duration).label("avg_duration"),
            func.count(PipelineStage.id).label("total_runs"),
        )
        .group_by(PipelineStage.stage_name)
        .all()
    )

    if not rows:
        return []

    failed_rows = (
        db.session.query(
            PipelineStage.stage_name,
            func.count(PipelineStage.id).label("failed_count"),
        )
        .filter(PipelineStage.status == "failed")
        .group_by(PipelineStage.stage_name)
        .all()
    )
    failed_map = {row.stage_name: int(row.failed_count) for row in failed_rows}

    metrics = []
    for row in rows:
        total = int(row.total_runs or 0)
        failed = failed_map.get(row.stage_name, 0)
        avg_dur = round(float(row.avg_duration or 0.0), 1)
        failure_rate = round((failed / total) * 100, 1) if total > 0 else 0.0
        metrics.append(
            {
                "name": row.stage_name,
                "stage_name": row.stage_name,
                "avg_duration": avg_dur,
                "failure_rate": failure_rate,
                "runs": total,
            }
        )

    metrics.sort(key=lambda item: (STANDARD_STAGE_ORDER.get(item["stage_name"], 99), item["stage_name"]))

    slowest_duration = max((m["avg_duration"] for m in metrics), default=0)
    for item in metrics:
        if slowest_duration > 0 and item["avg_duration"] == slowest_duration:
            item["status"] = "Bottleneck"
        elif item["failure_rate"] > 10:
            item["status"] = "High Failure"
        else:
            item["status"] = "Healthy"

    return metrics


def get_trends(limit: int = 14) -> list[dict]:
    """Generate historical baseline vs optimized execution trends from stored runs."""
    runs = (
        PipelineRun.query.order_by(PipelineRun.execution_date.asc(), PipelineRun.id.asc())
        .all()
    )
    if not runs:
        return []

    # Determine optimization reduction ratio from saved comparisons if available
    latest_comparison = (
        OptimizationComparison.query.filter(OptimizationComparison.improvement_percentage > 0)
        .order_by(OptimizationComparison.created_at.desc(), OptimizationComparison.id.desc())
        .first()
    )
    if latest_comparison and 0 < latest_comparison.improvement_percentage < 100:
        reduction_factor = 1.0 - (latest_comparison.improvement_percentage / 100.0)
    else:
        # Default rule-based projected optimization factor (~20% improvement) when no comparison saved yet
        reduction_factor = 0.80

    grouped: dict[str, dict] = {}
    for run in runs:
        date_key = run.execution_date.strftime("%Y-%m-%d")
        label = run.execution_date.strftime("%b %d")
        if date_key not in grouped:
            grouped[date_key] = {
                "date_key": date_key,
                "date": label,
                "durations": [],
                "runs": 0,
                "failed": 0,
            }
        grouped[date_key]["durations"].append(int(run.duration or 0))
        grouped[date_key]["runs"] += 1
        if run.status == "failed":
            grouped[date_key]["failed"] += 1

    trends = []
    for entry in list(grouped.values())[-limit:]:
        avg_baseline = round(sum(entry["durations"]) / len(entry["durations"]), 1)
        projected_optimized = round(avg_baseline * reduction_factor, 1)
        trends.append(
            {
                "date": entry["date"],
                "full_date": entry["date_key"],
                "baseline": avg_baseline,
                "optimized": projected_optimized,
                "runs": entry["runs"],
                "failed": entry["failed"],
            }
        )

    return trends


def get_overview() -> dict:
    """Return overall pipeline performance statistics derived from database records."""
    runs = PipelineRun.query.all()
    total_runs = len(runs)

    success_runs = sum(1 for r in runs if r.status == "success")
    failed_runs = sum(1 for r in runs if r.status == "failed")
    cancelled_runs = sum(1 for r in runs if r.status == "cancelled")
    running_runs = sum(1 for r in runs if r.status == "running")
    completed_runs = success_runs + failed_runs + cancelled_runs

    success_rate = (
        round((success_runs / completed_runs) * 100, 1) if completed_runs > 0 else 0.0
    )
    avg_duration = (
        round(sum(r.duration for r in runs) / total_runs, 1) if total_runs > 0 else 0.0
    )

    stage_metrics = get_stage_metrics()
    total_stage_avg_duration = round(
        sum(stage["avg_duration"] for stage in stage_metrics), 1
    )
    slowest_stage = (
        max(stage_metrics, key=lambda s: s["avg_duration"]) if stage_metrics else None
    )
    highest_failure_stage = (
        max(stage_metrics, key=lambda s: s["failure_rate"]) if stage_metrics else None
    )

    return {
        "total_runs": total_runs,
        "completed_runs": completed_runs,
        "success_runs": success_runs,
        "failed_runs": failed_runs,
        "cancelled_runs": cancelled_runs,
        "running_runs": running_runs,
        "success_rate": success_rate,
        "avg_duration": avg_duration,
        "total_stage_avg_duration": total_stage_avg_duration,
        "slowest_stage": slowest_stage,
        "highest_failure_stage": highest_failure_stage,
    }
