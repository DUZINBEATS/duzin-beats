"""Referência musical por ARQUIVO: envio autorizado, análise da MÚSICA INTEIRA em segundo plano e áudio privado.

Fluxo: o envio valida o arquivo na hora (formato, tamanho, duração, silêncio) e devolve a referência "na fila";
um trabalho em segundo plano separa os instrumentos, transcreve e monta o perfil musical (`fb.refprofile/1`) com
progresso real. O mesmo arquivo (hash SHA-256) do mesmo dono reaproveita a análise já feita (cache).
Honestidade: um arquivo que não pode ser analisado é REJEITADO no envio (nada é guardado); se a análise falhar
depois, a referência fica com status "failed" e a mensagem do erro — nunca uma análise inventada.
"""
from __future__ import annotations

import hashlib
import logging
import os
import time
import uuid
from typing import Any

import numpy as np

from app.errors import ConflictError, NotFoundError, ValidationFailed
from app.music.reference_io import AudioError, to_wav16
from app.security.validators import clean_text
from app.services.studio import Base, Principal, RequestContext, _own, _uid

logger = logging.getLogger(__name__)
MAX_REFERENCES_PER_PROJECT = 5


class ReferenceService(Base):
    runner: Any = None

    def __init__(self, d: Any, references: Any) -> None:
        super().__init__(d)
        self.refs = references

    def bind_runner(self, runner: Any) -> None:
        self.runner = runner

    @staticmethod
    def view(r: Any, full: bool = True) -> dict:
        from app.music.refengine.analyze import public_view

        a = r.analysis or {}
        status = getattr(r, "status", None) or a.get("status", "failed")
        out = {"id": str(r.id), "project_id": str(r.project_id), "name": r.name, "duration_s": round(r.duration_s, 2), "size_bytes": r.size_bytes, "status": status,
               "progress": int(getattr(r, "progress", 100) or 0), "stage": getattr(r, "stage", "") or "", "error_code": getattr(r, "error_code", None),
               "rights_confirmed": getattr(r, "rights_confirmed_at", None) is not None, "created_at": r.created_at}
        if full:
            out["analysis"] = public_view(a) if status == "done" else None
            if status == "done" and a.get("profile_version"):
                from app.music.refengine.reconstruct import suggest_style

                out["style_suggestions"] = suggest_style(a)
            if status == "failed":
                out["error"] = (a.get("warnings") or ["A análise falhou."])[0]
        return out

    def _project(self, principal: Principal, project_id: uuid.UUID) -> Any:
        return _own(self.d.projects.get(project_id), principal)

    def upload(self, principal: Principal, project_id: uuid.UUID, data: bytes, filename: str | None, ctx: RequestContext, *, authorized: bool = False) -> dict:
        from app.music.refengine.audio import decode_stereo, to_analysis_rate

        project = self._project(principal, project_id)
        if not authorized:
            raise ValidationFailed("Confirme que você tem autorização para enviar e usar esta música como referência.", details=[{"field": "authorized", "code": "authorization_required"}])
        if self.refs.count_for_project(project.id) >= (1000 if self._owner(_uid(principal)) else MAX_REFERENCES_PER_PROJECT):
            raise ConflictError(f"Cada projeto aceita até {MAX_REFERENCES_PER_PROJECT} referências por arquivo.", code="reference_limit")
        try:
            stereo = decode_stereo(data, self.d.settings.ffmpeg_path)
        except AudioError as exc:
            raise ValidationFailed(exc.message, details=[{"field": "file", "code": exc.code}]) from exc
        duration = stereo.shape[1] / 44100.0
        mono = to_analysis_rate(stereo, 44100)
        del stereo
        if duration < 3.0 or float(np.abs(mono).max()) < 1e-3:
            raise ValidationFailed("Não foi possível analisar este áudio: curto demais ou em silêncio.", details=[{"field": "file", "code": "audio_too_short_or_silent"}])
        sha = hashlib.sha256(data).hexdigest()
        now = self.d.clock()
        cached = self.refs.find_done_by_hash(_uid(principal), sha)
        preview = to_wav16(mono)
        key = self.d.storage.new_key("wav")
        src_key = self.d.storage.new_key("bin")
        self.d.storage.save(key, preview)
        self.d.storage.save(src_key, data)
        name = clean_text(os.path.basename(filename or "referencia"), max_len=80) or "referência"
        reuse = cached is not None and self._reusable(cached.analysis)
        try:
            ref = self.refs.add(project_id=project.id, owner_id=_uid(principal), name=name, duration_s=round(duration, 2), size_bytes=len(preview) + len(data), storage_key=key,
                                analysis=dict(cached.analysis) if reuse else {"status": "queued"}, created_at=now, status="done" if reuse else "queued", progress=100 if reuse else 0,
                                stage="Análise reaproveitada (mesmo arquivo)" if reuse else "Na fila", error_code=None, source_key=src_key, sha256=sha, authorized_at=now,
                                rights_confirmed_at=None, updated_at=now)
            self.d.log("reference.upload", principal, ctx, target_type="reference", target_id=ref.id, details={"duration_s": round(duration, 2), "sha256": sha[:16], "cached": reuse})
            self.d.uow.commit()
        except BaseException:
            self.d.storage.delete(key)
            self.d.storage.delete(src_key)
            raise
        if not reuse:
            self.runner.submit("reference_analysis", str(ref.id))
            ref = self.refs.get(ref.id) or ref
        return self.view(ref)

    def _separator(self):  # noqa: ANN202
        from app.music.refengine.separation import get_separator

        s = self.d.settings
        return get_separator(s.separation_backend, model=s.demucs_model, device=s.demucs_device, threads=s.analysis_threads, models_dir=s.models_dir)

    def _reusable(self, analysis: dict | None) -> bool:
        """Uma análise guardada só é reaproveitada se foi feita pelo mesmo formato de perfil, a mesma versão do motor e o
        mesmo separador que este servidor usaria agora (ex.: uma análise sem separação de voz não é reaproveitada depois
        que o modelo de voz foi instalado)."""
        from app.music.refengine.analyze import ENGINE_VERSION, PROFILE_VERSION

        a = analysis or {}
        engine = a.get("engine") or {}
        if a.get("profile_version") != PROFILE_VERSION or engine.get("version") != ENGINE_VERSION:
            return False
        try:
            method = self._separator().method
        except (RuntimeError, ValueError):
            return False
        return (engine.get("separation") or {}).get("method") == method

    # ------------------------------------------------------------------ trabalho em segundo plano
    def _set(self, ref: Any, **fields: Any) -> None:
        for k, v in fields.items():
            setattr(ref, k, v)
        ref.updated_at = self.d.clock()
        self.d.uow.commit()

    def run(self, ref_id: str) -> None:
        """Análise completa (worker). Stems ficam só em memória; nada além do perfil é gravado."""
        from app.music.refengine.analyze import analyze_stereo
        from app.music.refengine.audio import decode_stereo
        from app.music.refengine.pitched import get_transcriber
        rid = uuid.UUID(ref_id) if isinstance(ref_id, str) else ref_id
        ref = self.refs.get(rid)
        if ref is None or getattr(ref, "status", "done") != "queued":
            return
        self._set(ref, status="running", progress=1, stage="Preparando o áudio")
        last = [0.0, 0]

        def progress(frac: float, stage: str) -> None:
            pct = int(np.clip(frac * 100, 1, 99))
            now = time.monotonic()
            if pct >= last[1] + 3 or now - last[0] > 5.0 or stage != ref.stage:
                last[0], last[1] = now, pct
                self._set(ref, progress=pct, stage=stage[:120])

        s = self.d.settings
        try:
            data = self.d.storage.read(ref.source_key) if getattr(ref, "source_key", None) else self.d.storage.read(ref.storage_key)
            stereo = decode_stereo(data, s.ffmpeg_path)
            del data
            analysis = analyze_stereo(stereo, self._separator(), get_transcriber(s.transcription_backend), progress)
            del stereo
            if analysis.get("status") != "done":
                self._set(ref, status="failed", progress=100, stage="Falhou", error_code=analysis.get("reason", "analysis_failed"), analysis=analysis)
                return
            self._set(ref, status="done", progress=100, stage="Pronta", analysis=analysis, error_code=None)
        except AudioError as exc:
            self.d.uow.rollback()
            ref = self.refs.get(rid)
            self._set(ref, status="failed", progress=100, stage="Falhou", error_code=exc.code, analysis={"status": "failed", "warnings": [exc.message]})
        except Exception as exc:  # noqa: BLE001
            logger.exception("reference_analysis_failed", extra={"reference_id": str(rid)})
            self.d.uow.rollback()
            ref = self.refs.get(rid)
            if ref is not None:
                msg = "Memória insuficiente para analisar esta música neste servidor." if isinstance(exc, MemoryError) else "Erro interno ao analisar a referência. Tente de novo."
                self._set(ref, status="failed", progress=100, stage="Falhou", error_code="analysis_error", analysis={"status": "failed", "warnings": [msg]})

    def recover_stale(self) -> int:
        from datetime import timedelta

        stale = self.refs.stale_running(self.d.clock() - timedelta(seconds=self.d.settings.stale_reference_seconds))
        for ref in stale:
            self._set(ref, status="failed", progress=100, stage="Interrompida", error_code="interrupted", analysis={"status": "failed", "warnings": ["A análise foi interrompida. Envie de novo."]})
        return len(stale)

    def retry(self, principal: Principal, ref_id: uuid.UUID, ctx: RequestContext) -> dict:
        ref = self._load(principal, ref_id)
        if ref.status not in ("failed",):
            raise ConflictError("Só uma análise que falhou pode ser refeita.", code="reference_not_failed")
        self._set(ref, status="queued", progress=0, stage="Na fila", error_code=None, analysis={"status": "queued"})
        self.d.log("reference.retry", principal, ctx, target_type="reference", target_id=ref.id)
        self.runner.submit("reference_analysis", str(ref.id))
        return self.view(self.refs.get(ref.id) or ref)

    # ------------------------------------------------------------------ leitura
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

    def for_generation(self, owner_id: uuid.UUID, project_id: uuid.UUID, ref_id: uuid.UUID) -> Any:
        """Referência pronta do MESMO dono e MESMO projeto (o id vem do cliente: desconfiado)."""
        ref = self.refs.get(ref_id)
        if ref is None or ref.owner_id != owner_id or ref.project_id != project_id:
            raise NotFoundError("Referência não encontrada.")
        if getattr(ref, "status", "done") != "done" or not (ref.analysis or {}).get("profile_version"):
            raise ConflictError("A análise desta referência ainda não terminou (ou é de uma versão antiga: envie de novo).", code="reference_not_ready")
        return ref

    def audio(self, principal: Principal, ref_id: uuid.UUID) -> bytes:
        return self.d.storage.read(self._load(principal, ref_id).storage_key)

    def delete(self, principal: Principal, ref_id: uuid.UUID, ctx: RequestContext) -> None:
        ref = self._load(principal, ref_id)
        keys = [k for k in (ref.storage_key, getattr(ref, "source_key", None)) if k]
        self.refs.delete(ref)
        self.d.log("reference.delete", principal, ctx, target_type="reference", target_id=ref.id)
        self.d.uow.commit()
        for k in keys:
            self.d.storage.delete(k)
