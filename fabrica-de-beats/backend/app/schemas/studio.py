"""Serialização das respostas do estúdio (nunca expõe caminhos de arquivo nem dados de outros usuários)."""
from __future__ import annotations

from typing import Any


def _iso(v: Any) -> str | None:
    return v.isoformat() if v is not None else None


def serialize_project(p: Any) -> dict:
    vid = p.reference_video_id
    return {"id": str(p.id), "name": p.name, "description": p.description, "reference_url": p.reference_url, "reference_video_id": vid,
            "reference_embed_url": f"https://www.youtube-nocookie.com/embed/{vid}" if vid else None, "created_at": _iso(p.created_at), "updated_at": _iso(p.updated_at)}


def serialize_audio(art: Any, box_id: Any, number: int) -> dict:
    return {"version": number, "duration_s": round(art.duration_s, 3), "sample_rate": art.sample_rate, "size_bytes": art.size_bytes, "peaks": art.peaks, "url": f"/api/v1/beat-boxes/{box_id}/audio?version={number}"}


def serialize_box(s: dict, with_document: bool = False) -> dict:
    box, v = s["box"], s["version"]
    out = {"id": str(box.id), "project_id": str(box.project_id), "generation_id": str(box.generation_id) if box.generation_id else None, "slot": box.slot, "name": box.name, "style": box.style, "profile": box.profile,
           "origin": box.origin, "head_number": box.head_number, "version": {"number": v.number, "parent_number": v.parent_number, "label": v.label, "created_at": _iso(v.created_at), "document_hash": v.document_hash},
           "bpm": s["bpm"], "key": s["key"], "length_bars": s["length_bars"], "tracks": s["tracks"], "audio": serialize_audio(s["artifact"], box.id, v.number) if s.get("artifact") else None, "updated_at": _iso(box.updated_at)}
    if with_document:
        out["document"] = s["document"]
        out["can_undo"], out["can_redo"] = s["can_undo"], s["can_redo"]
    return out


def serialize_job(job: Any, boxes: list[dict] | None = None) -> dict:
    return {"id": str(job.id), "project_id": str(job.project_id), "status": job.status, "progress": job.progress, "stage": job.stage, "attempts": job.attempts, "master_seed": job.master_seed,
            "error": {"code": job.error_code, "message": job.error_message} if job.status == "failed" else None, "request": job.request, "created_at": _iso(job.created_at), "started_at": _iso(job.started_at), "finished_at": _iso(job.finished_at),
            "boxes": [serialize_box(b) for b in (boxes or [])]}


def serialize_history(items: list[dict]) -> list[dict]:
    return [{**i, "created_at": _iso(i["created_at"])} for i in items]


def serialize_sample(s: Any) -> dict:
    return {"ref": f"sample:{s.id}", "id": str(s.id), "name": s.name, "category": s.category, "kind": s.kind, "root_note": s.root_note, "duration_s": round(s.duration_s, 3), "sample_rate": s.sample_rate, "origin": "user", "synthesized": False, "created_at": _iso(s.created_at)}


def serialize_kit(k: Any) -> dict:
    return {"ref": f"kit:{k.id}", "id": str(k.id), "name": k.name, "pieces": k.pieces, "favorite": bool(k.favorite), "origin": "user", "created_at": _iso(k.created_at)}
