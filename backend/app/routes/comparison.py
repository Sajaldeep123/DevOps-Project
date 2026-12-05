from flask import Blueprint, jsonify, request
from app.auth_utils import require_auth
from app.errors import APIError
from app.services import comparison_service

comparison_bp = Blueprint("comparison", __name__, url_prefix="/api/comparison")


@comparison_bp.post("/calculate")
@require_auth
def calculate_comparison():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        raise APIError("Request body must be valid JSON.", 400)
    result = comparison_service.calculate_and_save(data)
    return jsonify(result), 201


@comparison_bp.get("/history")
@require_auth
def get_comparison_history():
    limit = request.args.get("limit", default=20, type=int)
    limit = max(1, min(limit, 100))
    history = comparison_service.get_history(limit=limit)
    return jsonify({"history": history, "total": len(history)}), 200


@comparison_bp.delete("/history/<int:comp_id>")
@require_auth
def delete_comparison_history(comp_id: int):
    comparison_service.delete_comparison(comp_id)
    return jsonify({"message": "Comparison deleted successfully.", "id": comp_id}), 200
