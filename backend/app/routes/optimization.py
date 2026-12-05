from flask import Blueprint, jsonify, request
from app.auth_utils import require_auth
from app.errors import APIError
from app.services import optimization_service

optimization_bp = Blueprint("optimization", __name__, url_prefix="/api/optimization")


@optimization_bp.get("/recommendations")
@require_auth
def get_recommendations():
    reviewed = request.args.get("reviewed", type=str)
    recs = optimization_service.list_recommendations(reviewed_filter=reviewed)
    return jsonify({"recommendations": recs, "total": len(recs)}), 200


@optimization_bp.post("/recommendations")
@require_auth
def create_recommendation():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        raise APIError("Request body must be valid JSON.", 400)
    rec = optimization_service.create_recommendation(data)
    return jsonify(rec), 201


@optimization_bp.put("/recommendations/<int:rec_id>")
@require_auth
def update_recommendation(rec_id: int):
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        raise APIError("Request body must be valid JSON.", 400)
    rec = optimization_service.update_recommendation(rec_id, data)
    return jsonify(rec), 200


@optimization_bp.delete("/recommendations/<int:rec_id>")
@require_auth
def delete_recommendation(rec_id: int):
    optimization_service.delete_recommendation(rec_id)
    return jsonify({"message": "Recommendation deleted successfully.", "id": rec_id}), 200


@optimization_bp.post("/analyze")
@require_auth
def analyze_pipelines():
    recs = optimization_service.analyze_and_generate()
    return jsonify({"recommendations": recs, "total": len(recs)}), 200
