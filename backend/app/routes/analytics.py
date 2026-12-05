from flask import Blueprint, jsonify
from app.auth_utils import require_auth
from app.services import analytics_service

analytics_bp = Blueprint("analytics", __name__, url_prefix="/api/analytics")


@analytics_bp.get("/overview")
@require_auth
def get_analytics_overview():
    return jsonify(analytics_service.get_overview()), 200


@analytics_bp.get("/trends")
@require_auth
def get_analytics_trends():
    trends = analytics_service.get_trends()
    return jsonify({"trends": trends, "total": len(trends)}), 200


@analytics_bp.get("/stages")
@require_auth
def get_analytics_stages():
    stages = analytics_service.get_stage_metrics()
    return jsonify({"stages": stages, "total": len(stages)}), 200
