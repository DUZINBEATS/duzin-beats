from __future__ import annotations

from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from flask import Flask


def register_blueprints(app: "Flask") -> None:
    from app.routes.admin import admin_bp
    from app.routes.assistant import assistant_bp
    from app.routes.auth import auth_bp
    from app.routes.billing import billing_bp
    from app.routes.reference import reference_bp
    from app.routes.health import health_bp
    from app.routes.library import library_bp
    from app.routes.studio import studio_bp
    from app.routes.users import users_bp

    for blueprint in (health_bp, auth_bp, users_bp, studio_bp, library_bp, billing_bp, admin_bp, reference_bp, assistant_bp):
        app.register_blueprint(blueprint)
