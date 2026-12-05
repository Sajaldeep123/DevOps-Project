from functools import wraps
from flask import current_app, g, request
from itsdangerous import BadSignature, SignatureExpired, URLSafeTimedSerializer
from app.errors import APIError
from app.extensions import db
from app.models.user import User

TOKEN_SALT = "devops-optimizer-auth-v1"
DEFAULT_TOKEN_MAX_AGE = 60 * 60 * 24 * 7  # 7 days


def _get_serializer() -> URLSafeTimedSerializer:
    secret = current_app.config["SECRET_KEY"]
    return URLSafeTimedSerializer(secret_key=secret, salt=TOKEN_SALT)


def create_auth_token(user: User) -> str:
    serializer = _get_serializer()
    return serializer.dumps({"user_id": user.id, "tv": user.token_version})


def verify_auth_token(token: str) -> User:
    if not token:
        raise APIError("Authentication token is missing.", 401)
    serializer = _get_serializer()
    max_age = current_app.config.get("AUTH_TOKEN_MAX_AGE", DEFAULT_TOKEN_MAX_AGE)
    try:
        payload = serializer.loads(token, max_age=max_age)
    except SignatureExpired:
        raise APIError("Your session has expired. Please log in again.", 401)
    except BadSignature:
        raise APIError("Invalid authentication token.", 401)

    user_id = payload.get("user_id")
    token_version = payload.get("tv")
    user = db.session.get(User, user_id) if user_id else None

    if not user or not user.is_active:
        raise APIError("User account not found or inactive.", 401)
    if token_version != user.token_version:
        raise APIError("Session is no longer valid. Please log in again.", 401)

    return user


def extract_bearer_token() -> str | None:
    auth_header = request.headers.get("Authorization", "")
    if not auth_header:
        return None
    parts = auth_header.split(None, 1)
    if len(parts) != 2 or parts[0].lower() != "bearer":
        return None
    return parts[1].strip()


def require_auth(fn):
    """Protect an API endpoint with Bearer token authentication."""

    @wraps(fn)
    def wrapper(*args, **kwargs):
        if request.method == "OPTIONS":
            return fn(*args, **kwargs)
        token = extract_bearer_token()
        if not token:
            raise APIError("Authentication required. Please log in.", 401)
        g.current_user = verify_auth_token(token)
        return fn(*args, **kwargs)

    return wrapper
