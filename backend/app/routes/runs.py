from datetime import datetime, timezone
import uuid
from flask import Blueprint, jsonify, request
from sqlalchemy import or_
from app.auth_utils import require_auth
from app.errors import APIError
from app.extensions import db
from app.models.metrics import PipelineMetric
from app.models.pipeline import PipelineRun, PipelineStage
from app.services import analytics_service

runs_bp = Blueprint("runs", __name__, url_prefix="/api/runs")

VALID_RUN_STATUSES = {"success", "failed", "cancelled", "running"}
VALID_STAGE_STATUSES = {"success", "failed", "cancelled", "running", "skipped"}


def _parse_iso_datetime(value: str | None) -> datetime:
    if not value:
        return datetime.now(timezone.utc).replace(tzinfo=None)
    try:
        cleaned = str(value).strip().replace("Z", "+00:00")
        dt = datetime.fromisoformat(cleaned)
        if dt.tzinfo is not None:
            dt = dt.astimezone(timezone.utc).replace(tzinfo=None)
        return dt
    except ValueError:
        raise APIError("execution_date must be a valid ISO-8601 datetime string.", 400)


def _find_run_or_404(identifier: str) -> PipelineRun:
    run = None
    if str(identifier).isdigit():
        run = db.session.get(PipelineRun, int(identifier))
    if run is None:
        run = PipelineRun.query.filter_by(run_id=str(identifier)).first()
    if run is None:
        raise APIError(f"Pipeline run '{identifier}' not found.", 404)
    return run


def _validate_stages_payload(stages_data) -> list[dict]:
    if stages_data is None:
        return []
    if not isinstance(stages_data, list):
        raise APIError("stages must be a list of stage objects.", 400)

    validated = []
    for idx, stage in enumerate(stages_data):
        if not isinstance(stage, dict):
            raise APIError(f"stages[{idx}] must be an object.", 400)
        stage_name = str(stage.get("stage_name") or stage.get("name") or "").strip()
        if not stage_name:
            raise APIError(f"stages[{idx}].stage_name is required.", 400)

        try:
            duration = int(stage.get("duration", 0))
        except (TypeError, ValueError):
            raise APIError(f"stages[{idx}].duration must be an integer.", 400)
        if duration < 0:
            raise APIError(f"stages[{idx}].duration cannot be negative.", 400)

        status = str(stage.get("status", "success")).strip().lower()
        if status not in VALID_STAGE_STATUSES:
            raise APIError(
                f"stages[{idx}].status must be one of: {', '.join(sorted(VALID_STAGE_STATUSES))}.",
                400,
            )

        validated.append(
            {
                "stage_name": stage_name,
                "duration": duration,
                "status": status,
            }
        )
    return validated


def _record_pipeline_metrics_snapshot(run: PipelineRun) -> None:
    """Persist aggregated stage metric snapshots linked to the created pipeline run."""
    if not run.stages:
        return
    stage_metrics = analytics_service.get_stage_metrics()
    metrics_by_name = {m["stage_name"]: m for m in stage_metrics}
    for stage in run.stages:
        stat = metrics_by_name.get(stage.stage_name)
        if stat:
            db.session.add(
                PipelineMetric(
                    pipeline_run_id=run.id,
                    stage_name=stage.stage_name,
                    avg_duration=stat["avg_duration"],
                    failure_rate=stat["failure_rate"],
                    total_runs=stat["runs"],
                )
            )


@runs_bp.get("")
@require_auth
def list_runs():
    query = PipelineRun.query

    status_filter = request.args.get("status", type=str)
    if status_filter and status_filter.lower() != "all":
        query = query.filter(PipelineRun.status == status_filter.lower())

    search = request.args.get("search", type=str)
    if search and search.strip():
        pattern = f"%{search.strip()}%"
        query = query.filter(
            or_(
                PipelineRun.run_id.ilike(pattern),
                PipelineRun.workflow_name.ilike(pattern),
                PipelineRun.branch.ilike(pattern),
                PipelineRun.commit_sha.ilike(pattern),
            )
        )

    runs = query.order_by(PipelineRun.execution_date.desc(), PipelineRun.id.desc()).all()
    return jsonify({"runs": [run.to_dict(include_stages=True) for run in runs], "total": len(runs)}), 200


@runs_bp.get("/<identifier>")
@require_auth
def get_run(identifier: str):
    run = _find_run_or_404(identifier)
    return jsonify(run.to_dict(include_stages=True)), 200


@runs_bp.post("")
@require_auth
def create_run():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        raise APIError("Request body must be valid JSON.", 400)

    workflow_name = str(data.get("workflow_name") or "").strip()
    branch = str(data.get("branch") or "").strip()
    commit_sha = str(data.get("commit_sha") or "").strip()
    status = str(data.get("status") or "").strip().lower()

    missing = [
        name
        for name, val in [
            ("workflow_name", workflow_name),
            ("branch", branch),
            ("commit_sha", commit_sha),
            ("status", status),
        ]
        if not val
    ]
    if missing:
        raise APIError(f"Missing required fields: {', '.join(missing)}", 400)

    if status not in VALID_RUN_STATUSES:
        raise APIError(
            f"status must be one of: {', '.join(sorted(VALID_RUN_STATUSES))}.", 400
        )

    stages_payload = _validate_stages_payload(data.get("stages"))

    if data.get("duration") is not None:
        try:
            duration = int(data["duration"])
        except (TypeError, ValueError):
            raise APIError("duration must be an integer.", 400)
        if duration < 0:
            raise APIError("duration cannot be negative.", 400)
    else:
        duration = sum(stage["duration"] for stage in stages_payload)

    run_id = str(data.get("run_id") or f"run-{uuid.uuid4().hex[:6]}").strip()
    if PipelineRun.query.filter_by(run_id=run_id).first():
        raise APIError(f"Pipeline run with run_id '{run_id}' already exists.", 409)

    trigger_type = str(data.get("trigger_type") or "push").strip()
    execution_date = _parse_iso_datetime(data.get("execution_date"))
    failure_message = data.get("failure_message")
    if failure_message is not None:
        failure_message = str(failure_message).strip() or None
    execution_logs = data.get("execution_logs")
    if execution_logs is not None:
        execution_logs = str(execution_logs).strip() or None

    run = PipelineRun(
        run_id=run_id,
        workflow_name=workflow_name,
        branch=branch,
        commit_sha=commit_sha,
        status=status,
        duration=duration,
        trigger_type=trigger_type,
        execution_date=execution_date,
        failure_message=failure_message,
        execution_logs=execution_logs,
    )
    for stage_item in stages_payload:
        run.stages.append(PipelineStage(**stage_item))

    db.session.add(run)
    db.session.flush()
    _record_pipeline_metrics_snapshot(run)
    db.session.commit()

    return jsonify(run.to_dict(include_stages=True)), 201


@runs_bp.put("/<identifier>")
@require_auth
def update_run(identifier: str):
    run = _find_run_or_404(identifier)
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        raise APIError("Request body must be valid JSON.", 400)

    if "workflow_name" in data and data["workflow_name"] is not None:
        val = str(data["workflow_name"]).strip()
        if not val:
            raise APIError("workflow_name cannot be empty.", 400)
        run.workflow_name = val

    if "branch" in data and data["branch"] is not None:
        val = str(data["branch"]).strip()
        if not val:
            raise APIError("branch cannot be empty.", 400)
        run.branch = val

    if "commit_sha" in data and data["commit_sha"] is not None:
        val = str(data["commit_sha"]).strip()
        if not val:
            raise APIError("commit_sha cannot be empty.", 400)
        run.commit_sha = val

    if "status" in data and data["status"] is not None:
        status = str(data["status"]).strip().lower()
        if status not in VALID_RUN_STATUSES:
            raise APIError(
                f"status must be one of: {', '.join(sorted(VALID_RUN_STATUSES))}.", 400
            )
        run.status = status

    if "duration" in data and data["duration"] is not None:
        try:
            duration = int(data["duration"])
        except (TypeError, ValueError):
            raise APIError("duration must be an integer.", 400)
        if duration < 0:
            raise APIError("duration cannot be negative.", 400)
        run.duration = duration

    if "trigger_type" in data and data["trigger_type"] is not None:
        run.trigger_type = str(data["trigger_type"]).strip() or run.trigger_type

    if "execution_date" in data and data["execution_date"] is not None:
        run.execution_date = _parse_iso_datetime(data["execution_date"])

    if "failure_message" in data:
        msg = data["failure_message"]
        run.failure_message = str(msg).strip() if msg else None

    if "execution_logs" in data:
        logs = data["execution_logs"]
        run.execution_logs = str(logs).strip() if logs else None

    if "stages" in data:
        stages_payload = _validate_stages_payload(data["stages"])
        run.stages.clear()
        for stage_item in stages_payload:
            run.stages.append(PipelineStage(**stage_item))

    db.session.commit()
    return jsonify(run.to_dict(include_stages=True)), 200


@runs_bp.delete("/<identifier>")
@require_auth
def delete_run(identifier: str):
    run = _find_run_or_404(identifier)
    deleted_info = {"id": run.id, "run_id": run.run_id}
    db.session.delete(run)
    db.session.commit()
    return jsonify({"message": "Pipeline run deleted successfully.", **deleted_info}), 200
