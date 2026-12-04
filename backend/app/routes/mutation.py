from flask import Blueprint, jsonify, request
from app.errors import APIError
from app.services import mutation_service

mutation_bp = Blueprint("mutation", __name__, url_prefix="/api/mutation")


@mutation_bp.get("")
def get_mutations():
    items = mutation_service.list_mutations()
    return jsonify({"mutations": items, "total": len(items)}), 200


@mutation_bp.post("")
def create_mutation():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        raise APIError("Request body must be valid JSON.", 400)
    created = mutation_service.create_mutation(data)
    return jsonify(created), 201


@mutation_bp.get("/stats")
def get_mutation_stats():
    return jsonify(mutation_service.get_stats()), 200
