from app.extensions import db
from app.models.pipeline import format_iso, utcnow


class OptimizationRecommendation(db.Model):
    __tablename__ = "optimization_recommendations"

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    title = db.Column(db.String(200), nullable=False)
    stage = db.Column(db.String(100), nullable=False, index=True)
    priority = db.Column(db.String(20), nullable=False, index=True)
    problem = db.Column(db.Text, nullable=False)
    metric = db.Column(db.String(150), nullable=False)
    recommended_action = db.Column(db.Text, nullable=False)
    expected_benefit = db.Column(db.String(200), nullable=False)
    reviewed = db.Column(db.Boolean, nullable=False, default=False, index=True)
    created_at = db.Column(db.DateTime, nullable=False, default=utcnow)

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "title": self.title,
            "stage": self.stage,
            "priority": self.priority,
            "problem": self.problem,
            "metric": self.metric,
            "recommended_action": self.recommended_action,
            "expected_benefit": self.expected_benefit,
            "reviewed": self.reviewed,
            "created_at": format_iso(self.created_at),
        }
