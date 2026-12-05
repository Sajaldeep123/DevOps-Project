from sqlalchemy import func
from app.errors import APIError
from app.extensions import db
from app.models.mutation import MutationTest

VALID_RESULTS = {"killed", "survived", "timeout"}


def list_mutations() -> list[dict]:
    items = MutationTest.query.order_by(MutationTest.id.asc()).all()
    return [item.to_dict() for item in items]


def create_mutation(data: dict) -> dict:
    required = ["file_name", "mutation_expression", "result", "test_name"]
    missing = [field for field in required if not str(data.get(field, "")).strip()]
    if missing:
        raise APIError(f"Missing required fields: {', '.join(missing)}", 400)

    result_val = str(data["result"]).strip().lower()
    if result_val not in VALID_RESULTS:
        raise APIError("result must be one of: killed, survived, timeout.", 400)

    try:
        duration = float(data.get("duration", 0.0))
    except (TypeError, ValueError):
        raise APIError("duration must be a valid number.", 400)

    if duration < 0:
        raise APIError("duration must be zero or greater.", 400)

    mutation = MutationTest(
        file_name=str(data["file_name"]).strip(),
        mutation_expression=str(data["mutation_expression"]).strip(),
        result=result_val,
        test_name=str(data["test_name"]).strip(),
        duration=round(duration, 2),
    )
    db.session.add(mutation)
    db.session.commit()
    return mutation.to_dict()


def delete_mutation(mut_id: int) -> None:
    mutation = db.session.get(MutationTest, mut_id)
    if not mutation:
        raise APIError(f"Mutation test {mut_id} not found.", 404)
    db.session.delete(mutation)
    db.session.commit()


def get_stats() -> dict:
    """Calculate mutation testing counts and score safely, including empty DB."""
    rows = (
        db.session.query(MutationTest.result, func.count(MutationTest.id))
        .group_by(MutationTest.result)
        .all()
    )
    counts = {str(result).lower(): int(count) for result, count in rows}

    killed = counts.get("killed", 0)
    survived = counts.get("survived", 0)
    timeout = counts.get("timeout", 0)
    total = killed + survived + timeout
    valid_mutations = killed + survived
    mutation_score = (
        round((killed / valid_mutations) * 100.0, 1) if valid_mutations > 0 else 0.0
    )

    vulnerable_row = (
        db.session.query(MutationTest.file_name, func.count(MutationTest.id).label("cnt"))
        .filter(MutationTest.result == "survived")
        .group_by(MutationTest.file_name)
        .order_by(func.count(MutationTest.id).desc())
        .first()
    )

    return {
        "total_mutations": total,
        "valid_mutations": valid_mutations,
        "killed_mutations": killed,
        "survived_mutations": survived,
        "timeout_mutations": timeout,
        "mutation_score": mutation_score,
        "vulnerable_file": vulnerable_row.file_name if vulnerable_row else None,
        "vulnerable_file_survived_count": int(vulnerable_row.cnt) if vulnerable_row else 0,
    }
