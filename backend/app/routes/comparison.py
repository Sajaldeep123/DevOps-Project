from flask import Blueprint, jsonify, request
from app.errors import APIError
from app.services import comparison_service

comparison_bp = Blueprint("comparison", __name__, url_prefix="/api/comparison")


@comparison_bp.post("/calculate")
def calculate_comparison():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        raise APIError("Request body must be valid JSON.", 400)
    result = comparison_service.calculate_and_save(data)
    return jsonify(result), 201


@comparison_bp.get("/history")
def get_comparison_history():
    limit = request.args.get("limit", default=20, type=int)
    limit = max(1, min(limit, 100))
    history = comparison_service.get_history(limit=limit)
    return jsonify({"history": history, "total": len(history)}), 200
