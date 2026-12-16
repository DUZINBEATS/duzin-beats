"""Referência musical por ARQUIVO: envio autorizado, análise real (BPM, tom, seções, ritmo) e áudio privado.

Honestidade: se a análise não puder ser calculada (silêncio, arquivo curto/ilegível), o arquivo é REJEITADO, não guardado.
"""
from __future__ import annotations

import os
import uuid
from typing import Any

from app.errors import ConflictError, NotFoundError, ValidationFailed
from app.music.reference import analyze_reference
from app.music.reference_io import AudioError, decode_reference, to_wav16
from app.security.validators import clean_text
from app.services.studio import Base, Principal, RequestContext, _own, _uid

MAX_REFERENCES_PER_PROJECT = 5


class ReferenceService(Base):
    def __init__(self, d: Any, references: Any) -> None:
        super().__init__(d)
        self.refs = references

    @staticmethod
    def view(r: Any, full: bool = True) -> dict:
        a = r.analysis or {}
        out = {"id": str(r.id), "project_id": str(r.project_id), "name": r.name, "duration_s": round(r.duration_s, 2), "size_bytes": r.size_bytes, "status": a.get("status", "failed"),
               "created_at": r.created_at}
        if full:
            out["analysis"] = a
        return out

    def _project(self, principal: Principal, project_id: uuid.UUID) -> Any:
        return _own(self.d.projects.get(project_id), principal)

    def upload(self, principal: Principal, project_id: uuid.UUID, data: bytes, filename: str | None, ctx: RequestContext) -> dict:
        project = self._project(principal, project_id)
        if self.refs.count_for_project(project.id) >= (1000 if self._owner(_uid(principal)) else MAX_REFERENCES_PER_PROJECT):
            raise ConflictError(f"Cada projeto aceita até {MAX_REFERENCES_PER_PROJECT} referências por arquivo.", code="reference_limit")
        try:
            audio = decode_reference(data, self.d.settings.ffmpeg_path)
        except AudioError as exc:
            raise ValidationFailed(exc.message, details=[{"field": "file", "code": exc.code}]) from exc
        analysis = analyze_reference(audio, 22050)
        if analysis["status"] != "done":
            raise ValidationFailed("Não foi possível analisar este áudio: " + (analysis.get("warnings") or ["áudio inválido"])[0], details=[{"field": "file", "code": analysis.get("reason", "analysis_failed")}])
        stored = to_wav16(audio)
        key = self.d.storage.new_key("wav")
        self.d.storage.save(key, stored)
        name = clean_text(os.path.basename(filename or "referencia"), max_len=80) or "referência"
        try:
            ref = self.refs.add(project_id=project.id, owner_id=_uid(principal), name=name, duration_s=analysis["duration_s"], size_bytes=len(stored), storage_key=key, analysis=analysis, created_at=self.d.clock())
            self.d.log("reference.upload", principal, ctx, target_type="reference", target_id=ref.id, details={"duration_s": analysis["duration_s"], "bpm": analysis["tempo"]["bpm"]})
            self.d.uow.commit()
        except BaseException:
            self.d.storage.delete(key)
            raise
        return self.view(ref)

    def list(self, principal: Principal, project_id: uuid.UUID) -> list[dict]:
        project = self._project(principal, project_id)
        return [self.view(r, full=True) for r in self.refs.list_for_project(project.id)]

    def _load(self, principal: Principal, ref_id: uuid.UUID) -> Any:
        ref = self.refs.get(ref_id)
        if ref is None or str(ref.owner_id) != principal.user_id:
            raise NotFoundError("Referência não encontrada.")
        return ref

    def get(self, principal: Principal, ref_id: uuid.UUID) -> dict:
        return self.view(self._load(principal, ref_id))

    def audio(self, principal: Principal, ref_id: uuid.UUID) -> bytes:
        return self.d.storage.read(self._load(principal, ref_id).storage_key)

    def delete(self, principal: Principal, ref_id: uuid.UUID, ctx: RequestContext) -> None:
        ref = self._load(principal, ref_id)
        key = ref.storage_key
        self.refs.delete(ref)
        self.d.log("reference.delete", principal, ctx, target_type="reference", target_id=ref.id)
        self.d.uow.commit()
        self.d.storage.delete(key)
