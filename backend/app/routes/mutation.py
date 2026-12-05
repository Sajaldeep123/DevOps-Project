from flask import Blueprint, jsonify, request
from app.auth_utils import require_auth
from app.errors import APIError
from app.services import mutation_service

mutation_bp = Blueprint("mutation", __name__, url_prefix="/api/mutation")


@mutation_bp.get("")
@require_auth
def get_mutations():
    items = mutation_service.list_mutations()
    return jsonify({"mutations": items, "total": len(items)}), 200


@mutation_bp.post("")
@require_auth
def create_mutation():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        raise APIError("Request body must be valid JSON.", 400)
    created = mutation_service.create_mutation(data)
    return jsonify(created), 201


@mutation_bp.delete("/<int:mut_id>")
@require_auth
def delete_mutation(mut_id: int):
    mutation_service.delete_mutation(mut_id)
    return jsonify({"message": "Mutation test deleted successfully.", "id": mut_id}), 200


@mutation_bp.get("/stats")
@require_auth
def get_mutation_stats():
    return jsonify(mutation_service.get_stats()), 200
