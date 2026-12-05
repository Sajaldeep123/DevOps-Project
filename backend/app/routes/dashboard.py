from flask import Blueprint, jsonify, request
from app.auth_utils import require_auth
from app.services import dashboard_service

dashboard_bp = Blueprint("dashboard", __name__, url_prefix="/api/dashboard")


@dashboard_bp.get("/stats")
@require_auth
def get_dashboard_stats():
    return jsonify(dashboard_service.get_stats()), 200


@dashboard_bp.get("/trends")
@require_auth
def get_dashboard_trends():
    return jsonify({"trends": dashboard_service.get_trends()}), 200


@dashboard_bp.get("/stage-metrics")
@require_auth
def get_dashboard_stage_metrics():
    return jsonify({"stages": dashboard_service.get_stage_metrics()}), 200


@dashboard_bp.get("/recent-runs")
@require_auth
def get_dashboard_recent_runs():
    limit = request.args.get("limit", default=5, type=int)
    limit = max(1, min(limit, 50))
    runs = dashboard_service.get_recent_runs(limit=limit)
    return jsonify({"runs": runs, "total": len(runs)}), 200
