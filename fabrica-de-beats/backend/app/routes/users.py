from __future__ import annotations

import uuid

import json

from flask import Blueprint, Response, g, jsonify

from app.errors import AuthenticationError
from app.schemas.users import serialize_me
from app.security.limits import rate_limited
from app.security.permissions import require_auth
from app.services.container import get_services
from app.utils.http import json_object, request_context

users_bp = Blueprint("users", __name__, url_prefix="/api/v1/users")


@users_bp.get("/me")
@require_auth
def me():
    user = get_services().users.get(uuid.UUID(g.principal.user_id))
    if user is None:
        raise AuthenticationError()
    return jsonify(user=serialize_me(user))


@users_bp.get("/me/export")
@require_auth
@rate_limited("exports", by="user")
def export_my_data():
    """Portabilidade (LGPD): todos os dados do titular em JSON, como download."""
    data = get_services().account.export_data(g.principal, request_context())
    response = Response(json.dumps(data, ensure_ascii=False, indent=2, default=str), mimetype="application/json")
    response.headers["Content-Disposition"] = "attachment; filename=fabrica-de-beats-meus-dados.json"
    response.headers["Cache-Control"] = "private, no-store"
    return response


@users_bp.delete("/me")
@require_auth
@rate_limited("password_change", by="user")
def delete_my_account():
    body = json_object()
    get_services().account.delete_account(g.principal, body.get("password"), body.get("confirm"), request_context())
    return jsonify(deleted=True)
