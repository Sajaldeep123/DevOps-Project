from app.routes.analytics import analytics_bp
from app.routes.auth import auth_bp
from app.routes.comparison import comparison_bp
from app.routes.dashboard import dashboard_bp
from app.routes.mutation import mutation_bp
from app.routes.optimization import optimization_bp
from app.routes.runs import runs_bp
from app.routes.settings import settings_bp


def register_blueprints(app):
    app.register_blueprint(auth_bp)
    app.register_blueprint(dashboard_bp)
    app.register_blueprint(runs_bp)
    app.register_blueprint(optimization_bp)
    app.register_blueprint(analytics_bp)
    app.register_blueprint(mutation_bp)
    app.register_blueprint(comparison_bp)
    app.register_blueprint(settings_bp)
