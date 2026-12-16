"""Rotas do estúdio: projetos, gerações, Beat Boxes, edição versionada, bancada e exportação."""
from __future__ import annotations

import io

from flask import Blueprint, g, jsonify, request, send_file

from app.errors import NotFoundError, ValidationFailed
from app.schemas.base import Field
from app.schemas.studio import serialize_audio, serialize_box, serialize_history, serialize_job, serialize_project
from app.security.limits import rate_limited
from app.security.permissions import require_auth
from app.security.validators import parse_uuid_v4
from app.services.container import get_services
from app.utils.http import json_body, json_object, request_context

studio_bp = Blueprint("studio", __name__, url_prefix="/api/v1")
AUDIO_CSP = "default-src 'none'; sandbox"
PROJECT_CREATE = {"name": Field(max_len=80), "description": Field(required=False, min_len=0, max_len=500), "reference_url": Field(required=False, min_len=0, max_len=300)}
PROJECT_UPDATE = {"name": Field(required=False, max_len=80), "description": Field(required=False, min_len=0, max_len=500), "reference_url": Field(required=False, min_len=0, max_len=300)}


def _id(value: str):  # noqa: ANN202
    parsed = parse_uuid_v4(value)
    if parsed is None:
        raise NotFoundError()  # id malformado = recurso inexistente (não revela nada)
    return parsed


def _version_arg() -> int | None:
    raw = request.args.get("version")
    if raw is None:
        return None
    if not raw.isdigit() or int(raw) < 1 or int(raw) > 10**6:
        raise ValidationFailed(details=[{"field": "version", "code": "out_of_range"}])
    return int(raw)


# ----------------------------------------------------------------------------- projetos
@studio_bp.get("/projects")
@require_auth
def list_projects():
    return jsonify(projects=[serialize_project(p) for p in get_services().projects.list(g.principal)])


@studio_bp.post("/projects")
@require_auth
def create_project():
    d = json_body(PROJECT_CREATE)
    p = get_services().projects.create(g.principal, d["name"], d.get("description"), d.get("reference_url"), request_context())
    return jsonify(project=serialize_project(p)), 201


@studio_bp.get("/projects/<project_id>")
@require_auth
def get_project(project_id: str):
    return jsonify(project=serialize_project(get_services().projects.get(g.principal, _id(project_id))))


@studio_bp.patch("/projects/<project_id>")
@require_auth
def update_project(project_id: str):
    d = json_body(PROJECT_UPDATE)
    p = get_services().projects.update(g.principal, _id(project_id), d.get("name"), d.get("description"), d.get("reference_url"), request_context())
    return jsonify(project=serialize_project(p))


@studio_bp.delete("/projects/<project_id>")
@require_auth
def delete_project(project_id: str):
    get_services().projects.delete(g.principal, _id(project_id), request_context())
    return jsonify(message="Projeto excluído.")


# ----------------------------------------------------------------------------- gerações
@studio_bp.post("/projects/<project_id>/generations")
@require_auth
@rate_limited("generations", by="user")
def start_generation(project_id: str):
    job = get_services().generations.start(g.principal, _id(project_id), json_object(), request_context())
    return jsonify(generation=serialize_job(job)), 202


@studio_bp.get("/projects/<project_id>/generations")
@require_auth
def list_generations(project_id: str):
    return jsonify(generations=[serialize_job(j) for j in get_services().generations.list(g.principal, _id(project_id))])


@studio_bp.get("/generations/<job_id>")
@require_auth
def get_generation(job_id: str):
    services = get_services()
    job, boxes = services.generations.get(g.principal, _id(job_id))
    return jsonify(generation=serialize_job(job, [services.boxes.summary(b) for b in boxes]))


# ----------------------------------------------------------------------------- caixas
@studio_bp.get("/projects/<project_id>/beat-boxes")
@require_auth
def list_boxes(project_id: str):
    return jsonify(beat_boxes=[serialize_box(s) for s in get_services().boxes.list(g.principal, _id(project_id))])


@studio_bp.get("/beat-boxes/<box_id>")
@require_auth
def get_box(box_id: str):
    return jsonify(beat_box=serialize_box(get_services().boxes.view(g.principal, _id(box_id), _version_arg()), True))


@studio_bp.delete("/beat-boxes/<box_id>")
@require_auth
def delete_box(box_id: str):
    get_services().boxes.delete(g.principal, _id(box_id), request_context())
    return jsonify(message="Beat Box excluída.")


@studio_bp.get("/beat-boxes/<box_id>/versions")
@require_auth
def history(box_id: str):
    return jsonify(versions=serialize_history(get_services().boxes.history(g.principal, _id(box_id))))


@studio_bp.post("/beat-boxes/<box_id>/ops")
@require_auth
@rate_limited("box_ops", by="user")
def apply_op(box_id: str):
    body = json_object()
    unknown = set(body) - {"op", "args"}
    if unknown:
        raise ValidationFailed(details=[{"field": k, "code": "extra_forbidden"} for k in sorted(unknown)])
    return jsonify(beat_box=serialize_box(get_services().boxes.apply_op(g.principal, _id(box_id), body.get("op"), body.get("args", {}), request_context()), True))


@studio_bp.post("/beat-boxes/<box_id>/regenerate-track")
@require_auth
@rate_limited("box_ops", by="user")
def regenerate_track(box_id: str):
    body = json_object()
    return jsonify(beat_box=serialize_box(get_services().boxes.regenerate(g.principal, _id(box_id), body.get("track_id"), body.get("seed"), request_context()), True))


@studio_bp.post("/beat-boxes/<box_id>/regenerate")
@require_auth
@rate_limited("generations", by="user")
def regenerate_box_route(box_id: str):
    body = json_object() if request.data else {}
    return jsonify(beat_box=serialize_box(get_services().boxes.regenerate_whole(g.principal, _id(box_id), body.get("seed"), body.get("keep_tempo_key"), request_context()), True))


@studio_bp.post("/beat-boxes/<box_id>/regenerate-group")
@require_auth
@rate_limited("box_ops", by="user")
def regenerate_group_route(box_id: str):
    body = json_object()
    return jsonify(beat_box=serialize_box(get_services().boxes.regenerate_part(g.principal, _id(box_id), body.get("group"), body.get("seed"), request_context()), True))


@studio_bp.post("/beat-boxes/<box_id>/undo")
@require_auth
def undo(box_id: str):
    return jsonify(beat_box=serialize_box(get_services().boxes.undo(g.principal, _id(box_id), request_context()), True))


@studio_bp.post("/beat-boxes/<box_id>/redo")
@require_auth
def redo(box_id: str):
    return jsonify(beat_box=serialize_box(get_services().boxes.redo(g.principal, _id(box_id), request_context()), True))


@studio_bp.post("/beat-boxes/<box_id>/restore")
@require_auth
def restore(box_id: str):
    return jsonify(beat_box=serialize_box(get_services().boxes.restore(g.principal, _id(box_id), json_object().get("number"), request_context()), True))


@studio_bp.post("/beat-boxes/<box_id>/duplicate")
@require_auth
def duplicate(box_id: str):
    return jsonify(beat_box=serialize_box(get_services().boxes.duplicate(g.principal, _id(box_id), request_context()), True)), 201


@studio_bp.post("/beat-boxes/<box_id>/render")
@require_auth
@rate_limited("renders", by="user")
def render(box_id: str):
    number = json_object().get("version") if request.data else None
    version, art = get_services().boxes.render(g.principal, _id(box_id), number)
    return jsonify(audio=serialize_audio(art, box_id, version.number))


@studio_bp.get("/beat-boxes/<box_id>/audio")
@require_auth
@rate_limited("renders", by="user")
def audio(box_id: str):
    art, path = get_services().boxes.audio_path(g.principal, _id(box_id), _version_arg())
    response = send_file(path, mimetype="audio/wav", as_attachment=False, conditional=True, etag=art.sha256[:32])
    response.headers["Content-Disposition"] = "inline"
    response.headers["Content-Security-Policy"] = AUDIO_CSP
    response.headers["Cache-Control"] = "private, no-cache"  # revalida sempre: só o dono acessa
    return response


@studio_bp.get("/beat-boxes/<box_id>/levels")
@require_auth
@rate_limited("renders", by="user")
def box_levels(box_id: str):
    return jsonify(get_services().boxes.levels(g.principal, _id(box_id), _version_arg()))


@studio_bp.get("/beat-boxes/<box_id>/parts/<group>/audio")
@require_auth
@rate_limited("renders", by="user")
def part_audio(box_id: str, group: str):
    data = get_services().boxes.part_audio(g.principal, _id(box_id), group, _version_arg())
    response = send_file(io.BytesIO(data), mimetype="audio/wav", as_attachment=False)
    response.headers["Content-Disposition"] = "inline"
    response.headers["Content-Security-Policy"] = AUDIO_CSP
    response.headers["Cache-Control"] = "private, no-store"
    return response


@studio_bp.post("/beat-boxes/<box_id>/export")
@require_auth
@rate_limited("exports", by="user")
def export(box_id: str):
    body = json_object()
    file = get_services().exports.export(g.principal, _id(box_id), body.get("format"), body.get("options"), body.get("version"), request_context())
    response = send_file(io.BytesIO(file.data), mimetype=file.mimetype, as_attachment=True, download_name=file.filename)
    response.headers["Content-Security-Policy"] = AUDIO_CSP
    response.headers["Cache-Control"] = "private, no-store"
    return response


# ----------------------------------------------------------------------------- bancada
@studio_bp.post("/beat-bench/compatibility")
@require_auth
def bench_compatibility():
    ids = json_object().get("box_ids")
    if not isinstance(ids, list):
        raise ValidationFailed(details=[{"field": "box_ids", "code": "box_ids_invalid"}])
    return jsonify(compatibility=get_services().bench.compatibility(g.principal, [_id(str(i)) for i in ids]))


@studio_bp.post("/beat-bench/combine")
@require_auth
@rate_limited("box_ops", by="user")
def bench_combine():
    b = json_object()
    result = get_services().bench.combine(g.principal, _id(str(b.get("project_id", ""))), b.get("sources"), b.get("name"), b.get("target_bpm"), b.get("target_key"), request_context(), b.get("new_project_name"))
    report, project = result.pop("report"), result.pop("project")
    return jsonify(beat_box=serialize_box(result, True), report=report, project=serialize_project(project) if project else None), 201
