from app.errors import APIError
from app.extensions import db
from app.models.metrics import OptimizationComparison
from app.services import analytics_service


def calculate_and_save(data: dict) -> dict:
    """Calculate absolute time saved, improvement percentage, and stage breakdown; persist to MySQL."""
    try:
        baseline = float(data.get("baseline_duration"))
    except (TypeError, ValueError):
        raise APIError("baseline_duration must be a valid number greater than zero.", 400)

    try:
        optimized = float(data.get("optimized_duration"))
    except (TypeError, ValueError):
        raise APIError("optimized_duration must be a valid number zero or greater.", 400)

    if baseline <= 0:
        raise APIError("baseline_duration must be greater than zero.", 400)
    if optimized < 0:
        raise APIError("optimized_duration must be zero or greater.", 400)

    stage_name = str(data.get("stage_name") or "Total Pipeline").strip()
    time_saved = round(baseline - optimized, 2)
    improvement_pct = round((time_saved / baseline) * 100.0, 2)

    record = OptimizationComparison(
        stage_name=stage_name,
        baseline_duration=round(baseline, 2),
        optimized_duration=round(optimized, 2),
        time_saved=time_saved,
        improvement_percentage=improvement_pct,
    )
    db.session.add(record)
    db.session.commit()

    # Build baseline vs optimized stage durations
    input_stages = data.get("stages")
    stage_breakdown = []

    if isinstance(input_stages, list) and input_stages:
        for item in input_stages:
            s_name = str(item.get("stage_name") or item.get("name") or "Stage").strip()
            s_base = float(item.get("baseline_duration", 0))
            s_opt = float(item.get("optimized_duration", 0))
            stage_breakdown.append(
                {
                    "name": s_name,
                    "baseline": round(s_base, 2),
                    "optimized": round(s_opt, 2),
                    "time_saved": round(s_base - s_opt, 2),
                }
            )
    else:
        db_stages = analytics_service.get_stage_metrics()
        if db_stages:
            total_stage_avg = sum(s["avg_duration"] for s in db_stages) or 1.0
            ratio = optimized / baseline
            for s in db_stages:
                share = s["avg_duration"] / total_stage_avg
                s_base = round(baseline * share, 1)
                s_opt = round(s_base * ratio, 1)
                stage_breakdown.append(
                    {
                        "name": s["stage_name"],
                        "baseline": s_base,
                        "optimized": s_opt,
                        "time_saved": round(s_base - s_opt, 1),
                    }
                )
        else:
            stage_breakdown.append(
                {
                    "name": stage_name,
                    "baseline": round(baseline, 2),
                    "optimized": round(optimized, 2),
                    "time_saved": time_saved,
                }
            )

    return {
        "comparison": record.to_dict(),
        "baseline_duration": round(baseline, 2),
        "optimized_duration": round(optimized, 2),
        "time_saved": time_saved,
        "improvement_percentage": improvement_pct,
        "stage_breakdown": stage_breakdown,
    }


def get_history(limit: int = 20) -> list[dict]:
    records = (
        OptimizationComparison.query.order_by(
            OptimizationComparison.created_at.desc(), OptimizationComparison.id.desc()
        )
        .limit(limit)
        .all()
    )
    return [record.to_dict() for record in records]


def delete_comparison(comp_id: int) -> None:
    record = db.session.get(OptimizationComparison, comp_id)
    if not record:
        raise APIError(f"Comparison {comp_id} not found.", 404)
    db.session.delete(record)
    db.session.commit()
