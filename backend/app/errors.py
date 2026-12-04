from flask import jsonify
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from werkzeug.exceptions import HTTPException


class APIError(Exception):
    """Custom exception for predictable REST API error responses."""

    def __init__(self, message: str, status_code: int = 400, details=None):
        super().__init__(message)
        self.message = message
        self.status_code = status_code
        self.details = details


def register_error_handlers(app):
    """Register centralized JSON error handlers for the Flask app."""

    @app.errorhandler(APIError)
    def handle_api_error(error: APIError):
        payload = {"error": error.message, "status": error.status_code}
        if error.details is not None:
            payload["details"] = error.details
        return jsonify(payload), error.status_code

    @app.errorhandler(HTTPException)
    def handle_http_exception(error: HTTPException):
        return (
            jsonify(
                {
                    "error": error.description or error.name,
                    "status": error.code or 500,
                }
            ),
            error.code or 500,
        )

    @app.errorhandler(IntegrityError)
    def handle_integrity_error(error: IntegrityError):
        return (
            jsonify(
                {
                    "error": "Database integrity constraint violated.",
                    "status": 409,
                }
            ),
            409,
        )

    @app.errorhandler(SQLAlchemyError)
    def handle_sqlalchemy_error(error: SQLAlchemyError):
        return (
            jsonify(
                {
                    "error": "A database error occurred while processing your request.",
                    "status": 500,
                }
            ),
            500,
        )

    @app.errorhandler(Exception)
    def handle_unexpected_error(error: Exception):
        app.logger.exception("Unhandled server exception")
        return (
            jsonify(
                {
                    "error": "An unexpected internal server error occurred.",
                    "status": 500,
                }
            ),
            500,
        )
