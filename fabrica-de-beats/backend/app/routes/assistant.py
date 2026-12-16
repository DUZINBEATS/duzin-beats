"""Assistente de produção musical (texto e voz). Nenhuma ação roda sem a autorização do usuário (`/actions/<id>/approve`)."""
from __future__ import annotations

from flask import Blueprint, g, jsonify, request

from app.errors import NotFoundError, ValidationFailed
from app.routes.billing import iso_all
from app.routes.studio import serialize_box
from app.security.limits import rate_limited
from app.security.permissions import require_auth
from app.security.validators import parse_uuid_v4
from app.services.container import get_services
from app.utils.http import json_object, request_context

assistant_bp = Blueprint("assistant", __name__, url_prefix="/api/v1/assistant")


def _id(raw: str):  # noqa: ANN202
    parsed = parse_uuid_v4(raw)
    if parsed is None:
        raise NotFoundError("Recurso não encontrado.")
    return parsed


@assistant_bp.get("/status")
@require_auth
def status():
    return jsonify(iso_all(get_services().assistant.status(g.principal)))


@assistant_bp.post("/conversations")
@require_auth
def create_conversation():
    body = json_object()
    project_id = parse_uuid_v4(str(body.get("project_id", "")))
    if project_id is None:
        raise ValidationFailed(details=[{"field": "project_id", "code": "required"}])
    return jsonify(conversation=iso_all(get_services().assistant.create_conversation(g.principal, project_id, body.get("title")))), 201


@assistant_bp.get("/conversations")
@require_auth
def list_conversations():
    raw = request.args.get("project_id")
    project_id = parse_uuid_v4(raw) if raw else None
    if raw and project_id is None:
        raise NotFoundError("Projeto não encontrado.")
    return jsonify(conversations=iso_all(get_services().assistant.list_conversations(g.principal, project_id)))


@assistant_bp.get("/conversations/<conv_id>")
@require_auth
def get_conversation(conv_id: str):
    return jsonify(iso_all(get_services().assistant.get(g.principal, _id(conv_id))))


@assistant_bp.delete("/conversations/<conv_id>")
@require_auth
def delete_conversation(conv_id: str):
    get_services().assistant.delete(g.principal, _id(conv_id), request_context())
    return jsonify(deleted=True)


@assistant_bp.post("/conversations/<conv_id>/messages")
@require_auth
@rate_limited("assistant", by="user")
def send_message(conv_id: str):
    body = json_object()
    result = get_services().assistant.send(g.principal, _id(conv_id), body.get("text"), body.get("voice"), body.get("box_id"), request_context())
    return jsonify(iso_all(result)), 201


@assistant_bp.post("/actions/<action_id>/approve")
@require_auth
@rate_limited("box_ops", by="user")
def approve_action(action_id: str):
    result = get_services().assistant.approve(g.principal, _id(action_id), request_context())
    return jsonify(action=iso_all(result["action"]), beat_box=serialize_box(result["beat_box"], True))


@assistant_bp.post("/actions/<action_id>/reject")
@require_auth
def reject_action(action_id: str):
    return jsonify(iso_all(get_services().assistant.reject(g.principal, _id(action_id), request_context())))
