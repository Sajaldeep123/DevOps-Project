from datetime import datetime, timezone
from app.extensions import db


def utcnow():
    return datetime.now(timezone.utc).replace(tzinfo=None)


def format_iso(dt):
    if dt is None:
        return None
    return dt.isoformat() + "Z"


class PipelineRun(db.Model):
    __tablename__ = "pipeline_runs"

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    run_id = db.Column(db.String(64), unique=True, nullable=False, index=True)
    workflow_name = db.Column(db.String(150), nullable=False, index=True)
    branch = db.Column(db.String(150), nullable=False, index=True)
    commit_sha = db.Column(db.String(64), nullable=False)
    status = db.Column(db.String(20), nullable=False, index=True)
    duration = db.Column(db.Integer, nullable=False, default=0)
    trigger_type = db.Column(db.String(50), nullable=False, default="push")
    execution_date = db.Column(db.DateTime, nullable=False, default=utcnow, index=True)
    failure_message = db.Column(db.Text, nullable=True)
    execution_logs = db.Column(db.Text, nullable=True)
    created_at = db.Column(db.DateTime, nullable=False, default=utcnow)

    stages = db.relationship(
        "PipelineStage",
        back_populates="pipeline_run",
        cascade="all, delete-orphan",
        order_by="PipelineStage.id.asc()",
        lazy="selectin",
    )
    metrics = db.relationship(
        "PipelineMetric",
        back_populates="pipeline_run",
        cascade="all, delete-orphan",
        lazy="select",
    )

    def to_dict(self, include_stages: bool = True) -> dict:
        data = {
            "id": self.id,
            "run_id": self.run_id,
            "workflow_name": self.workflow_name,
            "branch": self.branch,
            "commit_sha": self.commit_sha,
            "status": self.status,
            "duration": self.duration,
            "trigger_type": self.trigger_type,
            "execution_date": format_iso(self.execution_date),
            "failure_message": self.failure_message,
            "execution_logs": self.execution_logs,
            "created_at": format_iso(self.created_at),
        }
        if include_stages:
            data["stages"] = [stage.to_dict() for stage in self.stages]
        return data


class PipelineStage(db.Model):
    __tablename__ = "pipeline_stages"

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    pipeline_run_id = db.Column(
        db.Integer,
        db.ForeignKey("pipeline_runs.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    stage_name = db.Column(db.String(100), nullable=False, index=True)
    duration = db.Column(db.Integer, nullable=False, default=0)
    status = db.Column(db.String(20), nullable=False)
    created_at = db.Column(db.DateTime, nullable=False, default=utcnow)

    pipeline_run = db.relationship("PipelineRun", back_populates="stages")

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "pipeline_run_id": self.pipeline_run_id,
            "stage_name": self.stage_name,
            "duration": self.duration,
            "status": self.status,
            "created_at": format_iso(self.created_at),
        }
