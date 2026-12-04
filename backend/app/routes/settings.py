from datetime import datetime, timezone
from flask import Blueprint, jsonify, request
from sqlalchemy import text
from app.errors import APIError
from app.extensions import db
from app.models.settings import AppSettings

settings_bp = Blueprint("settings", __name__, url_prefix="/api")

VALID_THEMES = {"light", "dark", "system"}


def _get_or_create_settings() -> AppSettings:
    settings = AppSettings.query.first()
    if settings is None:
        settings = AppSettings(
            api_base_url="http://localhost:5000/api",
            theme="system",
            auto_refresh=False,
            refresh_interval=30,
        )
        db.session.add(settings)
        db.session.commit()
    return settings


@settings_bp.get("/health")
def health_check():
    timestamp = datetime.now(timezone.utc).isoformat()
    try:
        db.session.execute(text("SELECT 1"))
        return (
            jsonify(
                {
                    "status": "healthy",
                    "database": "connected",
                    "service": "devops-optimizer-backend",
                    "timestamp": timestamp,
                }
            ),
            200,
        )
    except Exception:
        return (
            jsonify(
                {
                    "status": "unhealthy",
                    "database": "disconnected",
                    "service": "devops-optimizer-backend",
                    "timestamp": timestamp,
                }
            ),
            503,
        )


@settings_bp.get("/settings")
def get_settings():
    settings = _get_or_create_settings()
    return jsonify(settings.to_dict()), 200


@settings_bp.put("/settings")
def update_settings():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        raise APIError("Request body must be valid JSON.", 400)

    settings = _get_or_create_settings()

    if "api_base_url" in data and data["api_base_url"] is not None:
        url = str(data["api_base_url"]).strip()
        if not (url.startswith("http://") or url.startswith("https://")):
            raise APIError("api_base_url must start with http:// or https://.", 400)
        settings.api_base_url = url.rstrip("/")

    if "theme" in data and data["theme"] is not None:
        theme = str(data["theme"]).strip().lower()
        if theme not in VALID_THEMES:
            raise APIError(
                f"theme must be one of: {', '.join(sorted(VALID_THEMES))}.", 400
            )
        settings.theme = theme

    if "auto_refresh" in data:
        settings.auto_refresh = bool(data["auto_refresh"])

    if "refresh_interval" in data and data["refresh_interval"] is not None:
        try:
            interval = int(data["refresh_interval"])
        except (TypeError, ValueError):
            raise APIError("refresh_interval must be an integer.", 400)
        if interval < 5 or interval > 3600:
            raise APIError("refresh_interval must be between 5 and 3600 seconds.", 400)
        settings.refresh_interval = interval

    db.session.commit()
    return jsonify(settings.to_dict()), 200
