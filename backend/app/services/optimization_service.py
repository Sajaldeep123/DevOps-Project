from typing import Protocol
from app.errors import APIError
from app.extensions import db
from app.models.recommendation import OptimizationRecommendation
from app.services import analytics_service


class RecommendationProvider(Protocol):
    """Interface allowing future LLM-based recommendation generators to plug in."""

    def generate(self, stage_metrics: list[dict]) -> list[dict]:
        ...


class RuleBasedRecommendationEngine:
    """Deterministic, rule-based analyzer for pipeline stage bottlenecks and failures."""

    def generate(self, stage_metrics: list[dict]) -> list[dict]:
        if not stage_metrics:
            return []

        total_avg = sum(s["avg_duration"] for s in stage_metrics) or 1.0
        recommendations = []

        for stage in stage_metrics:
            name = stage["stage_name"]
            avg_dur = stage["avg_duration"]
            fail_rate = stage["failure_rate"]
            share_pct = round((avg_dur / total_avg) * 100, 1)

            if name.lower() == "install dependencies" and avg_dur >= 30:
                saved = max(10, round(avg_dur * 0.65))
                recommendations.append(
                    {
                        "title": "Implement Dependency Caching",
                        "stage": name,
                        "priority": "High" if avg_dur >= 40 else "Medium",
                        "problem": f"Dependencies are installed fresh across runs, taking ~{int(round(avg_dur))}s ({share_pct}% of pipeline time).",
                        "metric": f"{int(round(avg_dur))}s average duration",
                        "recommended_action": "Add actions/cache for node_modules and pip wheels keyed by lockfile hash.",
                        "expected_benefit": f"~{saved}s saved per run",
                    }
                )
            elif name.lower() == "test" and (avg_dur >= 90 or fail_rate >= 10):
                saved = max(20, round(avg_dur * 0.55))
                priority = "Critical" if avg_dur >= 180 or fail_rate >= 15 else "High"
                recommendations.append(
                    {
                        "title": "Enable Parallel Test Execution",
                        "stage": name,
                        "priority": priority,
                        "problem": f"Test suite averages {int(round(avg_dur))}s with a {fail_rate}% failure rate.",
                        "metric": f"{int(round(avg_dur))}s avg duration, {fail_rate}% failure rate",
                        "recommended_action": "Split test suites across parallel CI runners and isolate flaky integration tests.",
                        "expected_benefit": f"~{saved}s saved per run",
                    }
                )
            elif name.lower() == "build" and avg_dur >= 60:
                saved = max(15, round(avg_dur * 0.35))
                recommendations.append(
                    {
                        "title": "Cache Build Artifacts",
                        "stage": name,
                        "priority": "Medium" if avg_dur < 150 else "High",
                        "problem": f"Build stage takes {int(round(avg_dur))}s compiling assets from scratch.",
                        "metric": f"{int(round(avg_dur))}s average duration",
                        "recommended_action": "Enable incremental bundler/Vite filesystem caching and persist build artifacts between stages.",
                        "expected_benefit": f"~{saved}s saved per run",
                    }
                )
            elif name.lower() == "deploy" and avg_dur >= 30:
                saved = max(10, round(avg_dur * 0.30))
                recommendations.append(
                    {
                        "title": "Optimize Deployment Rollout Time",
                        "stage": name,
                        "priority": "Medium",
                        "problem": f"Deployment stage averages {int(round(avg_dur))}s per production release.",
                        "metric": f"{int(round(avg_dur))}s average duration",
                        "recommended_action": "Use pre-warmed container layer caching and incremental zero-downtime artifact uploads.",
                        "expected_benefit": f"~{saved}s saved per run",
                    }
                )
            elif fail_rate > 10:
                recommendations.append(
                    {
                        "title": f"Stabilize {name} Stage",
                        "stage": name,
                        "priority": "High",
                        "problem": f"Stage '{name}' has an elevated failure rate of {fail_rate}%.",
                        "metric": f"{fail_rate}% failure rate",
                        "recommended_action": f"Add pre-flight validation checks and automated retry policies for transient '{name}' failures.",
                        "expected_benefit": "Reduced pipeline reruns and improved reliability",
                    }
                )

        return recommendations


def list_recommendations(reviewed_filter: str | None = None) -> list[dict]:
    query = OptimizationRecommendation.query
    if reviewed_filter == "true":
        query = query.filter(OptimizationRecommendation.reviewed.is_(True))
    elif reviewed_filter == "false":
        query = query.filter(OptimizationRecommendation.reviewed.is_(False))

    recs = query.order_by(OptimizationRecommendation.id.asc()).all()
    return [rec.to_dict() for rec in recs]


def create_recommendation(data: dict) -> dict:
    required = ["title", "stage", "priority", "problem", "metric", "recommended_action", "expected_benefit"]
    missing = [field for field in required if not str(data.get(field, "")).strip()]
    if missing:
        raise APIError(f"Missing required fields: {', '.join(missing)}", 400)

    valid_priorities = {"Critical", "High", "Medium", "Low"}
    priority = str(data["priority"]).strip().title()
    if priority not in valid_priorities:
        raise APIError(f"Priority must be one of: {', '.join(sorted(valid_priorities))}", 400)

    rec = OptimizationRecommendation(
        title=str(data["title"]).strip(),
        stage=str(data["stage"]).strip(),
        priority=priority,
        problem=str(data["problem"]).strip(),
        metric=str(data["metric"]).strip(),
        recommended_action=str(data["recommended_action"]).strip(),
        expected_benefit=str(data["expected_benefit"]).strip(),
        reviewed=bool(data.get("reviewed", False)),
    )
    db.session.add(rec)
    db.session.commit()
    return rec.to_dict()


def update_recommendation(rec_id: int, data: dict) -> dict:
    rec = db.session.get(OptimizationRecommendation, rec_id)
    if not rec:
        raise APIError(f"Recommendation {rec_id} not found.", 404)

    updatable_text = ["title", "stage", "problem", "metric", "recommended_action", "expected_benefit"]
    for field in updatable_text:
        if field in data and data[field] is not None:
            setattr(rec, field, str(data[field]).strip())

    if "priority" in data and data["priority"] is not None:
        valid_priorities = {"Critical", "High", "Medium", "Low"}
        priority = str(data["priority"]).strip().title()
        if priority not in valid_priorities:
            raise APIError(f"Priority must be one of: {', '.join(sorted(valid_priorities))}", 400)
        rec.priority = priority

    if "reviewed" in data:
        rec.reviewed = bool(data["reviewed"])

    db.session.commit()
    return rec.to_dict()


def delete_recommendation(rec_id: int) -> None:
    rec = db.session.get(OptimizationRecommendation, rec_id)
    if not rec:
        raise APIError(f"Recommendation {rec_id} not found.", 404)
    db.session.delete(rec)
    db.session.commit()


def analyze_and_generate(provider: RecommendationProvider | None = None) -> list[dict]:
    """Run the recommendation engine against current DB metrics and persist any new insights."""
    engine = provider or RuleBasedRecommendationEngine()
    stage_metrics = analytics_service.get_stage_metrics()
    candidates = engine.generate(stage_metrics)

    existing_titles = {
        row[0].lower()
        for row in db.session.query(OptimizationRecommendation.title).all()
    }

    created = []
    for item in candidates:
        if item["title"].lower() not in existing_titles:
            rec = OptimizationRecommendation(**item, reviewed=False)
            db.session.add(rec)
            created.append(rec)
            existing_titles.add(item["title"].lower())

    if created:
        db.session.commit()

    return list_recommendations()
