from app.extensions import db
from app.models.pipeline import format_iso, utcnow


class MutationTest(db.Model):
    __tablename__ = "mutation_tests"

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    file_name = db.Column(db.String(255), nullable=False, index=True)
    mutation_expression = db.Column(db.Text, nullable=False)
    result = db.Column(db.String(20), nullable=False, index=True)
    test_name = db.Column(db.String(255), nullable=False)
    duration = db.Column(db.Float, nullable=False, default=0.0)
    created_at = db.Column(db.DateTime, nullable=False, default=utcnow)

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "file_name": self.file_name,
            "mutation_expression": self.mutation_expression,
            "result": self.result,
            "test_name": self.test_name,
            "duration": round(float(self.duration), 2),
            "created_at": format_iso(self.created_at),
        }
