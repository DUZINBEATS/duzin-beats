"""Referências por arquivo: envio, análise, áudio privado e exclusão."""
from __future__ import annotations

import io

from flask import Blueprint, g, jsonify, request, send_file

from app.errors import NotFoundError, ValidationFailed
from app.music.reference_io import MAX_BYTES as REFERENCE_MAX_BYTES
from app.routes.billing import iso_all
from app.security.limits import rate_limited
from app.security.permissions import require_auth
from app.security.validators import parse_uuid_v4
from app.services.container import get_services
from app.utils.http import request_context

reference_bp = Blueprint("reference", __name__, url_prefix="/api/v1")


def _id(raw: str):  # noqa: ANN202
    parsed = parse_uuid_v4(raw)
    if parsed is None:
        raise NotFoundError("Recurso não encontrado.")
    return parsed


@reference_bp.post("/projects/<project_id>/references")
@require_auth
@rate_limited("sample_imports", by="user")
def upload_reference(project_id: str):
    # Uma música inteira (MP3, WAV, vídeo MP4) passa fácil do limite geral de envio (MAX_UPLOAD_BYTES, 5 MB por padrão).
    # Só esta rota aceita até o limite da referência (40 MB); o resto continua com o limite geral.
    request.max_content_length = REFERENCE_MAX_BYTES + 512 * 1024
    file = request.files.get("file")
    if file is None or not file.filename:
        raise ValidationFailed(details=[{"field": "file", "code": "required"}])
    data = file.stream.read(REFERENCE_MAX_BYTES + 1)  # 1 byte a mais: o decodificador recusa com a mensagem certa
    authorized = str(request.form.get("authorized", "")).lower() in ("1", "true", "on", "sim")
    ref = get_services().references.upload(g.principal, _id(project_id), data, file.filename, request_context(), authorized=authorized)
    # 201 = análise pronta (cache ou processamento imediato); 202 = aceita, analisando em segundo plano
    return jsonify(reference=iso_all(ref)), 201 if ref["status"] in ("done", "failed") else 202


@reference_bp.get("/projects/<project_id>/references")
@require_auth
def list_references(project_id: str):
    return jsonify(references=iso_all(get_services().references.list(g.principal, _id(project_id))))


@reference_bp.get("/references/<ref_id>")
@require_auth
def get_reference(ref_id: str):
    return jsonify(reference=iso_all(get_services().references.get(g.principal, _id(ref_id))))


@reference_bp.post("/references/<ref_id>/retry")
@require_auth
@rate_limited("sample_imports", by="user")
def retry_reference(ref_id: str):
    return jsonify(reference=iso_all(get_services().references.retry(g.principal, _id(ref_id), request_context()))), 202


@reference_bp.get("/references/<ref_id>/audio")
@require_auth
def reference_audio(ref_id: str):
    data = get_services().references.audio(g.principal, _id(ref_id))
    response = send_file(io.BytesIO(data), mimetype="audio/wav", as_attachment=False)
    response.headers["Content-Disposition"] = "inline"
    response.headers["Cache-Control"] = "private, no-store"
    response.headers["Content-Security-Policy"] = "default-src 'none'; sandbox"
    return response


@reference_bp.delete("/references/<ref_id>")
@require_auth
def delete_reference(ref_id: str):
    get_services().references.delete(g.principal, _id(ref_id), request_context())
    return "", 204
