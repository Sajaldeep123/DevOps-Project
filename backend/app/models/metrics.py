from app.extensions import db
from app.models.pipeline import format_iso, utcnow


class PipelineMetric(db.Model):
    __tablename__ = "pipeline_metrics"

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    pipeline_run_id = db.Column(
        db.Integer,
        db.ForeignKey("pipeline_runs.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    stage_name = db.Column(db.String(100), nullable=False, index=True)
    avg_duration = db.Column(db.Float, nullable=False, default=0.0)
    failure_rate = db.Column(db.Float, nullable=False, default=0.0)
    total_runs = db.Column(db.Integer, nullable=False, default=0)
    recorded_at = db.Column(db.DateTime, nullable=False, default=utcnow, index=True)

    pipeline_run = db.relationship("PipelineRun", back_populates="metrics")

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "pipeline_run_id": self.pipeline_run_id,
            "stage_name": self.stage_name,
            "avg_duration": round(float(self.avg_duration), 2),
            "failure_rate": round(float(self.failure_rate), 2),
            "total_runs": self.total_runs,
            "recorded_at": format_iso(self.recorded_at),
        }


class OptimizationComparison(db.Model):
    __tablename__ = "optimization_comparisons"

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    stage_name = db.Column(db.String(100), nullable=False, default="Total Pipeline", index=True)
    baseline_duration = db.Column(db.Float, nullable=False)
    optimized_duration = db.Column(db.Float, nullable=False)
    time_saved = db.Column(db.Float, nullable=False)
    improvement_percentage = db.Column(db.Float, nullable=False)
    created_at = db.Column(db.DateTime, nullable=False, default=utcnow, index=True)

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "stage_name": self.stage_name,
            "baseline_duration": round(float(self.baseline_duration), 2),
            "optimized_duration": round(float(self.optimized_duration), 2),
            "time_saved": round(float(self.time_saved), 2),
            "improvement_percentage": round(float(self.improvement_percentage), 2),
            "created_at": format_iso(self.created_at),
        }
