import re
from flask import Blueprint, g, jsonify, request
from app.auth_utils import create_auth_token, require_auth
from app.errors import APIError
from app.extensions import db
from app.models.pipeline import utcnow
from app.models.user import User

auth_bp = Blueprint("auth", __name__, url_prefix="/api/auth")

EMAIL_REGEX = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def _normalize_email(email: str | None) -> str:
    return str(email or "").strip().lower()


def _validate_email(email: str) -> str:
    if not email or not EMAIL_REGEX.match(email):
        raise APIError("Please enter a valid email address.", 400)
    return email


def _validate_password(password: str | None, field_name: str = "Password") -> str:
    pwd = str(password or "")
    if len(pwd) < 6:
        raise APIError(f"{field_name} must be at least 6 characters long.", 400)
    return pwd


@auth_bp.post("/register")
def register():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        raise APIError("Request body must be valid JSON.", 400)

    name = str(data.get("name") or "").strip()
    if len(name) < 2:
        raise APIError("Full name must be at least 2 characters long.", 400)

    email = _validate_email(_normalize_email(data.get("email")))
    password = _validate_password(data.get("password"))

    if User.query.filter_by(email=email).first():
        raise APIError("An account with this email already exists.", 409)

    role = str(data.get("role") or "DevOps Engineer").strip() or "DevOps Engineer"
    organization = str(data.get("organization") or "").strip() or None

    user = User(
        name=name,
        email=email,
        role=role,
        organization=organization,
        last_login_at=utcnow(),
    )
    user.set_password(password)
    db.session.add(user)
    db.session.commit()

    token = create_auth_token(user)
    return jsonify({"token": token, "user": user.to_dict()}), 201


@auth_bp.post("/login")
def login():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        raise APIError("Request body must be valid JSON.", 400)

    email = _normalize_email(data.get("email"))
    password = str(data.get("password") or "")
    if not email or not password:
        raise APIError("Email and password are required.", 400)

    user = User.query.filter_by(email=email).first()
    if not user or not user.check_password(password):
        raise APIError("Invalid email or password.", 401)

    if not user.is_active:
        raise APIError("This account has been deactivated.", 403)

    user.last_login_at = utcnow()
    db.session.commit()

    token = create_auth_token(user)
    return jsonify({"token": token, "user": user.to_dict()}), 200


@auth_bp.post("/logout")
@require_auth
def logout():
    user = g.current_user
    user.token_version = (user.token_version or 1) + 1
    db.session.commit()
    return jsonify({"message": "Logged out successfully."}), 200


@auth_bp.get("/me")
@require_auth
def get_current_user():
    return jsonify({"user": g.current_user.to_dict()}), 200


@auth_bp.put("/profile")
@require_auth
def update_profile():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        raise APIError("Request body must be valid JSON.", 400)

    user = g.current_user

    if "name" in data and data["name"] is not None:
        name = str(data["name"]).strip()
        if len(name) < 2:
            raise APIError("Full name must be at least 2 characters long.", 400)
        user.name = name

    if "email" in data and data["email"] is not None:
        email = _validate_email(_normalize_email(data["email"]))
        existing = User.query.filter(User.email == email, User.id != user.id).first()
        if existing:
            raise APIError("Another account is already using this email address.", 409)
        user.email = email

    if "role" in data and data["role"] is not None:
        role = str(data["role"]).strip()
        if not role:
            raise APIError("Role cannot be empty.", 400)
        user.role = role

    if "organization" in data:
        org = str(data["organization"] or "").strip()
        user.organization = org or None

    db.session.commit()
    return jsonify({"user": user.to_dict()}), 200


@auth_bp.put("/password")
@require_auth
def change_password():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        raise APIError("Request body must be valid JSON.", 400)

    user = g.current_user
    current_password = str(data.get("current_password") or "")
    if not current_password or not user.check_password(current_password):
        raise APIError("Current password is incorrect.", 400)

    new_password = _validate_password(data.get("new_password"), "New password")
    user.set_password(new_password)
    user.token_version = (user.token_version or 1) + 1
    db.session.commit()

    new_token = create_auth_token(user)
    return jsonify({"token": new_token, "message": "Password updated successfully."}), 200
