from app.extensions import db
from app.models.pipeline import format_iso, utcnow


class AppSettings(db.Model):
    __tablename__ = "app_settings"

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    user_id = db.Column(
        db.Integer,
        db.ForeignKey("users.id", ondelete="CASCADE"),
        nullable=True,
        unique=True,
        index=True,
    )
    api_base_url = db.Column(
        db.String(255), nullable=False, default="http://localhost:5000/api"
    )
    theme = db.Column(db.String(30), nullable=False, default="system")
    auto_refresh = db.Column(db.Boolean, nullable=False, default=False)
    refresh_interval = db.Column(db.Integer, nullable=False, default=30)
    updated_at = db.Column(db.DateTime, nullable=False, default=utcnow, onupdate=utcnow)

    user = db.relationship("User", back_populates="settings")

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "user_id": self.user_id,
            "api_base_url": self.api_base_url,
            "theme": self.theme,
            "auto_refresh": self.auto_refresh,
            "refresh_interval": self.refresh_interval,
            "updated_at": format_iso(self.updated_at),
        }
