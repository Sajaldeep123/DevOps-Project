from flask import Flask, jsonify
from app.config import Config
from app.errors import register_error_handlers
from app.extensions import cors, db, migrate
from app.routes import register_blueprints


def create_app(config_class=Config) -> Flask:
    """Flask application factory."""
    app = Flask(__name__)
    app.config.from_object(config_class)

    # Import models so SQLAlchemy and Flask-Migrate register every table
    from app import models  # noqa: F401

    db.init_app(app)
    migrate.init_app(app, db)
    cors.init_app(
        app,
        resources={r"/api/*": {"origins": app.config.get("CORS_ORIGINS", "*")}},
        allow_headers=["Content-Type", "Authorization"],
        methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        supports_credentials=True,
    )

    register_blueprints(app)
    register_error_handlers(app)

    @app.get("/")
    def index():
        return (
            jsonify(
                {
                    "name": "DevOps Optimizer Dashboard API",
                    "status": "running",
                    "health_endpoint": "/api/health",
                }
            ),
            200,
        )

    return app
