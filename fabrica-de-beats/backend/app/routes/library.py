"""Biblioteca: catálogo de instrumentos, pré-escuta, importação de samples, kits e favoritos."""
from __future__ import annotations

import io

from flask import Blueprint, g, jsonify, request, send_file

from app.errors import BadRequest, NotFoundError
from app.schemas.studio import serialize_kit, serialize_sample
from app.security.limits import rate_limited
from app.security.permissions import require_auth
from app.security.validators import parse_uuid_v4
from app.services.container import get_services
from app.utils.http import json_object, request_context

library_bp = Blueprint("library", __name__, url_prefix="/api/v1")


def _id(value: str):  # noqa: ANN202
    parsed = parse_uuid_v4(value)
    if parsed is None:
        raise NotFoundError()
    return parsed


@library_bp.get("/instruments")
@require_auth
def catalog():
    return jsonify(get_services().library.catalog(g.principal))


@library_bp.get("/instruments/preview")
@require_auth
@rate_limited("renders", by="user")
def preview():
    pitch = request.args.get("pitch")
    if pitch is not None and not pitch.isdigit():
        raise BadRequest("Nota inválida.", code="pitch_invalid")
    data = get_services().library.preview(g.principal, request.args.get("ref"), None if pitch is None else int(pitch))
    response = send_file(io.BytesIO(data), mimetype="audio/wav", as_attachment=False)
    response.headers["Cache-Control"] = "private, no-store"
    return response


@library_bp.post("/instruments/import")
@require_auth
@rate_limited("sample_imports", by="user")
def import_sample():
    if len(request.files) != 1 or "file" not in request.files:
        raise BadRequest("Envie exatamente um arquivo WAV no campo 'file'.", code="file_required")
    form = request.form
    asset = get_services().library.import_sample(g.principal, request.files["file"].stream.read(), form.get("name"), form.get("category"), form.get("kind"), form.get("root_note"), request_context())
    return jsonify(sample=serialize_sample(asset)), 201


@library_bp.get("/instruments/samples/<sample_id>/audio")
@require_auth
def sample_audio(sample_id: str):
    response = send_file(get_services().library.sample_audio(g.principal, _id(sample_id)), mimetype="audio/wav", as_attachment=False, conditional=True)
    response.headers["Cache-Control"] = "private, no-cache"
    return response


@library_bp.delete("/instruments/samples/<sample_id>")
@require_auth
def delete_sample(sample_id: str):
    get_services().library.delete_sample(g.principal, _id(sample_id), request_context())
    return jsonify(message="Sample excluído.")


@library_bp.post("/drum-kits")
@require_auth
def create_kit():
    b = json_object()
    return jsonify(kit=serialize_kit(get_services().library.create_kit(g.principal, b.get("name"), b.get("pieces"), request_context()))), 201


@library_bp.patch("/drum-kits/<kit_id>")
@require_auth
def update_kit(kit_id: str):
    b = json_object()
    return jsonify(kit=serialize_kit(get_services().library.update_kit(g.principal, _id(kit_id), b.get("name"), b.get("pieces"), request_context())))


@library_bp.delete("/drum-kits/<kit_id>")
@require_auth
def delete_kit(kit_id: str):
    get_services().library.delete_kit(g.principal, _id(kit_id), request_context())
    return jsonify(message="Kit excluído.")


@library_bp.put("/favorites")
@require_auth
def add_favorite():
    get_services().library.set_favorite(g.principal, json_object().get("ref"), True)
    return jsonify(message="Favorito salvo.")


@library_bp.delete("/favorites")
@require_auth
def remove_favorite():
    get_services().library.set_favorite(g.principal, json_object().get("ref"), False)
    return jsonify(message="Favorito removido.")
