"""Regras de negócio do estúdio: projetos, geração das quatro caixas, edição versionada, bancada, biblioteca e exportação.

Esta camada NÃO conhece Flask nem SQLAlchemy. O motor musical (app.music) faz a composição/renderização;
aqui ficam propriedade dos dados (anti-IDOR), limites, auditoria, versões e armazenamento.
"""
from __future__ import annotations

import hashlib
import math
import logging
import re
import uuid
from dataclasses import dataclass
from typing import Any, Callable

import numpy as np

from app.errors import BadRequest, ConflictError, NotFoundError, PayloadTooLarge, ServiceUnavailable, UnsupportedMediaType, ValidationFailed
from app.music import combine as combine_mod
from app.music import ops as ops_mod
from app.music import theory
from app.music.document import GROUPS, LIMITS, ROLE_GROUP, STYLES, DocumentError, document_hash, validate_document
from app.music.analysis import audio_problems
from app.music.export import BIT_DEPTHS, MP3_BITRATES, SAMPLE_RATES, ExportError, peaks as make_peaks, resample, stems_zip, to_midi_bytes, to_mp3_bytes, to_wav_bytes
from app.music.document import notes_hash
from app.music.generation import GenerationError, GenerationRequest, derive_seed, generate_beat_boxes, new_master_seed, regenerate_box, regenerate_group, regenerate_track
from app.music.instruments import BUILTIN, KITS, InstrumentCatalog, list_builtin, list_kits
from app.music.instruments.sampler import SampleData, SampleError, encode_canonical_wav, parse_wav
from app.music.instruments.synth import Voice
from app.music.render import RenderOptions, render_document
from app.music.styles.builders import STYLES as STYLE_SPECS
from app.security.audit import AuditLogger
from app.security.permissions import Principal
from app.security.validators import clean_text, parse_uuid_v4
from app.services.context import RequestContext
from app.services.storage import StorageError

logger = logging.getLogger(__name__)
_CUSTOM_ROLE = re.compile(r"^custom\.[a-z0-9_]{1,24}$")
_YT_PATTERNS = (re.compile(r"^https://(?:www\.|m\.)?youtube\.com/watch\?(?:[^#]*&)?v=([A-Za-z0-9_-]{11})(?:[&#].*)?$"), re.compile(r"^https://youtu\.be/([A-Za-z0-9_-]{11})(?:[?#].*)?$"),
                re.compile(r"^https://(?:www\.)?youtube\.com/(?:embed|shorts)/([A-Za-z0-9_-]{11})(?:[?#].*)?$"))
SAMPLE_CATEGORIES = ("kick", "snare", "clap", "hat", "perc", "bass", "lead", "pad", "piano", "guitar", "fx")


def issue(field: str, code: str) -> ValidationFailed:
    return ValidationFailed(details=[{"field": field, "code": code}])


def parse_youtube(url: str) -> tuple[str, str]:
    """Aceita só links do YouTube e devolve (url normalizada, id do vídeo). Nunca baixa nem extrai áudio."""
    for pattern in _YT_PATTERNS:
        match = pattern.match(url.strip())
        if match:
            return f"https://www.youtube.com/watch?v={match.group(1)}", match.group(1)
    raise issue("reference_url", "reference_url_invalid")


def _own(obj: Any, principal: Principal) -> Any:
    if obj is None or str(obj.owner_id) != principal.user_id:
        raise NotFoundError()
    return obj


def _uid(principal: Principal) -> uuid.UUID:
    return uuid.UUID(principal.user_id)


def _num(args: dict, key: str, lo: float, hi: float, integer: bool = False, required: bool = True) -> Any:
    if key not in args or args[key] is None:
        if required:
            raise issue(f"args.{key}", "missing")
        return None
    v = args[key]
    if isinstance(v, bool) or not isinstance(v, (int, float)) or v != v or not lo <= v <= hi or (integer and int(v) != v):
        raise issue(f"args.{key}", "out_of_range")
    return int(v) if integer else float(v)


def _text(args: dict, key: str, max_len: int, required: bool = True) -> str | None:
    if key not in args or args[key] is None:
        if required:
            raise issue(f"args.{key}", "missing")
        return None
    if not isinstance(args[key], str):
        raise issue(f"args.{key}", "string_type")
    try:
        value = clean_text(args[key], max_len=max_len)
    except ValueError as exc:
        raise issue(f"args.{key}", str(exc)) from exc
    if required and not value:
        raise issue(f"args.{key}", "missing")
    return value


@dataclass
class Deps:
    projects: Any
    generations: Any
    boxes: Any
    library: Any
    storage: Any
    audit: AuditLogger
    uow: Any
    clock: Callable[[], Any]
    settings: Any
    billing: Any = None  # BillingService: limites e créditos do plano (None = sem controle de plano)
    references: Any = None  # ReferenceService: perfil musical para a geração por referência

    def log(self, event: str, principal: Principal, ctx: RequestContext, *, target_type: str | None = None, target_id: Any = None, outcome: str = "success", details: dict | None = None) -> None:
        self.audit.record(event, outcome=outcome, actor_id=uuid.UUID(principal.user_id), target_type=target_type, target_id=str(target_id) if target_id else None,
                          ip=ctx.ip, user_agent=ctx.user_agent, request_id=ctx.request_id, details=details)


class StoredSampleLoader:
    """Carrega samples do usuário (e SÓ do dono) para o renderizador."""

    def __init__(self, library: Any, storage: Any, owner_id: uuid.UUID) -> None:
        self._library, self._storage, self._owner = library, storage, str(owner_id)

    def load(self, ref: str) -> SampleData | None:
        sid = parse_uuid_v4(ref.split(":", 1)[1]) if ref.startswith("sample:") else None
        asset = self._library.get_sample(sid) if sid else None
        if asset is None or str(asset.owner_id) != self._owner:
            return None
        return parse_wav(self._storage.read(asset.storage_key), asset.kind, asset.root_note)


class Base:
    def __init__(self, d: Deps) -> None:
        self.d = d

    def _charge(self, owner_id: uuid.UUID, kind: str, ref: str | None = None) -> dict | None:
        """Consome 1 crédito do plano (levanta PlanLimit/PlanRequired). Sem serviço de cobrança, não controla."""
        return self.d.billing.consume(owner_id, kind, ref) if self.d.billing else None

    def _refund(self, owner_id: uuid.UUID, charge: dict | None, ref: str) -> None:
        if self.d.billing and charge:
            self.d.billing.refund(owner_id, charge, ref)

    def _owner(self, owner_id: uuid.UUID) -> bool:
        return bool(self.d.billing and self.d.billing.is_owner(owner_id))

    def _box_cap(self, owner_id: uuid.UUID) -> int:
        return 10_000 if self._owner(owner_id) else self.d.settings.max_boxes_per_project

    def _sample_cap(self, owner_id: uuid.UUID) -> int:
        return 10_000 if self._owner(owner_id) else self.d.settings.max_samples

    def _enforced(self) -> bool:
        return bool(self.d.billing and self.d.billing.settings.plans_enforced)

    def _max_projects(self, owner_id: uuid.UUID) -> int:
        return self.d.billing.max_projects(owner_id) if self._enforced() else self.d.settings.max_projects

    def _storage_limit(self, owner_id: uuid.UUID) -> int:
        return self.d.billing.storage_limit_bytes(owner_id) if self._enforced() else self.d.settings.max_sample_total_bytes

    def catalog_for(self, owner_id: uuid.UUID) -> InstrumentCatalog:
        return InstrumentCatalog(StoredSampleLoader(self.d.library, self.d.storage, owner_id))

    def check_ref(self, owner_id: uuid.UUID, ref: Any, field: str) -> None:
        if not isinstance(ref, str) or not (ref in BUILTIN or (ref.startswith("sample:") and self.catalog_for(owner_id).has(ref))):
            raise issue(field, "instrument_unknown")

    def check_role(self, role: Any, field: str) -> None:
        if not isinstance(role, str) or not (role in ROLE_GROUP or _CUSTOM_ROLE.match(role)):
            raise issue(field, "role_invalid")

    def render_output(self, doc: dict, catalog: InstrumentCatalog) -> dict:
        res = render_document(doc, catalog, RenderOptions(sample_rate=self.d.settings.render_sample_rate))
        wav = to_wav_bytes(res.audio, res.sample_rate, 16)
        expected = doc["length_bars"] * 4 * 60.0 / doc["tempo"]["bpm"]
        return {"wav": wav, "peaks": make_peaks(res.audio, 600), "duration_s": res.duration_s, "sample_rate": res.sample_rate, "sha256": hashlib.sha256(wav).hexdigest(),
                "problems": [p for p in audio_problems(res.audio, res.sample_rate, expected) if p in ("nan", "silence", "clipping", "duration")]}

    def save_artifact(self, owner_id: uuid.UUID, version: Any, out: dict) -> tuple[Any, str]:
        key = self.d.storage.new_key("wav")
        self.d.storage.save(key, out["wav"])
        art = self.d.boxes.add_artifact(owner_id=owner_id, version_id=version.id, kind="preview", storage_key=key, sha256=out["sha256"], size_bytes=len(out["wav"]), sample_rate=out["sample_rate"],
                                        duration_s=out["duration_s"], peaks=out["peaks"], now=self.d.clock())
        return art, key


# ======================================================================================= PROJETOS
class ProjectService(Base):
    def _fields(self, name: Any, description: Any, reference_url: Any, partial: bool = False) -> dict:
        out: dict = {}
        if name is not None or not partial:
            if not isinstance(name, str):
                raise issue("name", "missing")
            out["name"] = clean_text(name, max_len=80) if name.strip() else ""
            if not out["name"]:
                raise issue("name", "missing")
        if description is not None:
            out["description"] = clean_text(description, max_len=500, allow_newlines=True)
        if reference_url is not None:
            if reference_url == "":
                out["reference_url"], out["reference_video_id"] = None, None
            else:
                out["reference_url"], out["reference_video_id"] = parse_youtube(str(reference_url))
        return out

    def create(self, principal: Principal, name: Any, description: Any, reference_url: Any, ctx: RequestContext) -> Any:
        if self.d.projects.count_for_owner(_uid(principal)) >= self._max_projects(_uid(principal)):
            raise ConflictError("Você atingiu o limite de projetos do seu plano.", code="project_limit")
        f = self._fields(name, description if description is not None else "", reference_url)
        project = self.d.projects.create(owner_id=_uid(principal), name=f["name"], description=f.get("description", ""), reference_url=f.get("reference_url"), reference_video_id=f.get("reference_video_id"), now=self.d.clock())
        self.d.log("studio.project.create", principal, ctx, target_type="project", target_id=project.id)
        self.d.uow.commit()
        return project

    def list(self, principal: Principal) -> list[Any]:
        return self.d.projects.list_for_owner(_uid(principal))

    def get(self, principal: Principal, project_id: uuid.UUID) -> Any:
        return _own(self.d.projects.get(project_id), principal)

    def update(self, principal: Principal, project_id: uuid.UUID, name: Any, description: Any, reference_url: Any, ctx: RequestContext) -> Any:
        project = self.get(principal, project_id)
        fields = self._fields(name, description, reference_url, partial=True)
        if not fields:
            raise issue("body", "nothing_to_update")
        self.d.projects.update(project, fields, self.d.clock())
        self.d.log("studio.project.update", principal, ctx, target_type="project", target_id=project.id)
        self.d.uow.commit()
        return project

    def delete(self, principal: Principal, project_id: uuid.UUID, ctx: RequestContext) -> None:
        project = self.get(principal, project_id)
        keys = self.d.projects.storage_keys(project.id)
        self.d.projects.delete(project)
        self.d.log("studio.project.delete", principal, ctx, target_type="project", target_id=project.id, details={"files": len(keys)})
        self.d.uow.commit()
        for key in keys:  # arquivos só somem depois do commit (retenção/exclusão de dados)
            try:
                self.d.storage.delete(key)
            except StorageError:
                logger.exception("storage_cleanup_failed")


# ======================================================================================= GERAÇÃO
class GenerationService(Base):
    runner: Any = None

    def bind_runner(self, runner: Any) -> None:
        self.runner = runner

    def _parse(self, principal: Principal, params: dict) -> dict:
        extra = set(params) - {"style", "bpm", "tonic", "mode", "bars", "kit", "instruments", "master_seed", "reference_id", "reference_mode", "rights_confirmed"}
        if extra:
            raise ValidationFailed(details=[{"field": k, "code": "extra_forbidden"} for k in sorted(extra)])
        ref_id = None
        if params.get("reference_id") is not None:
            ref_id = parse_uuid_v4(params["reference_id"]) if isinstance(params["reference_id"], str) else None
            if ref_id is None:
                raise issue("reference_id", "reference_invalid")
        ref_mode = params.get("reference_mode") or "inspirado"
        if ref_mode not in ("inspirado", "fiel") or (ref_mode != "inspirado" and ref_id is None):
            raise issue("reference_mode", "reference_mode_invalid")
        if ref_mode == "fiel" and params.get("rights_confirmed") is not True:
            raise issue("rights_confirmed", "rights_required")
        if ref_id is not None and params.get("style") == "auto":
            params = {**params, "style": None}
        if params.get("style") not in STYLES and not (ref_id is not None and params.get("style") is None):
            raise issue("style", "style_unknown")
        bpm = None if params.get("bpm") is None else _num(params, "bpm", 40, 220)
        bars = 8 if params.get("bars") is None else _num(params, "bars", 4, 16, integer=True)
        tonic, mode = params.get("tonic"), params.get("mode")
        if tonic is not None and (not isinstance(tonic, str) or tonic not in theory.VALID_TONICS):
            raise issue("tonic", "tonic_invalid")
        if mode is not None and mode not in theory.SCALES:
            raise issue("mode", "mode_invalid")
        seed = None if params.get("master_seed") is None else _num(params, "master_seed", 0, 2**62, integer=True)
        instruments = params.get("instruments") or {}
        if not isinstance(instruments, dict) or len(instruments) > 24:
            raise issue("instruments", "instruments_invalid")
        for role, ref in instruments.items():
            self.check_role(role, f"instruments.{role}")
            self.check_ref(_uid(principal), ref, f"instruments.{role}")
        kit, merged = params.get("kit"), dict(instruments)
        user_kit = None
        if kit is not None:
            if kit in KITS:
                pass
            elif isinstance(kit, str) and kit.startswith("kit:") and parse_uuid_v4(kit[4:]):
                found = _own(self.d.library.get_kit(parse_uuid_v4(kit[4:])), principal)
                merged = {**found.pieces, **instruments}
                user_kit, kit = kit, None
            else:
                raise issue("kit", "kit_unknown")
        return {"style": params["style"], "bpm": bpm, "tonic": tonic, "mode": mode, "bars": bars, "kit": kit, "kit_user": user_kit, "instruments": merged, "master_seed": seed,
                "reference_id": str(ref_id) if ref_id else None, "reference_mode": ref_mode if ref_id else None, "rights_confirmed": bool(params.get("rights_confirmed")) if ref_id else None}

    def start(self, principal: Principal, project_id: uuid.UUID, params: dict, ctx: RequestContext) -> Any:
        project = _own(self.d.projects.get(project_id), principal)
        if self.d.generations.count_active(_uid(principal)) >= self.d.settings.max_active_generations:
            raise ConflictError("Já existe uma geração em andamento. Aguarde terminar.", code="generation_in_progress")
        if self.d.boxes.count_in_project(project.id) + 4 > self._box_cap(_uid(principal)):
            raise ConflictError("Este projeto atingiu o limite de caixas. Exclua algumas antes de gerar.", code="box_limit")
        request = self._parse(principal, params)
        if request["reference_id"]:
            ref = self.d.references.for_generation(_uid(principal), project.id, uuid.UUID(request["reference_id"]))
            if request["style"] is None:
                from app.music.refengine.reconstruct import suggest_style

                request["style"] = suggest_style(ref.analysis)[0]["style"]
            if request["reference_mode"] == "fiel" and getattr(ref, "rights_confirmed_at", None) is None:
                ref.rights_confirmed_at = self.d.clock()  # declaração de direitos registrada (e auditada abaixo)
            from app.music.refengine.reconstruct import box_bars

            request["bars"] = box_bars(ref.analysis, request.get("bpm"))
        seed = request["master_seed"] if request["master_seed"] is not None else new_master_seed()
        request["master_seed"] = seed
        request["charge"] = self._charge(_uid(principal), "generation")  # 403 plan_limit/plan_required se não puder gerar
        job = self.d.generations.create(project_id=project.id, owner_id=_uid(principal), request=request, master_seed=seed, now=self.d.clock())
        self.d.log("studio.generation.start", principal, ctx, target_type="generation", target_id=job.id,
                   details={"style": request["style"], "bars": request["bars"], "reference_id": request["reference_id"], "reference_mode": request["reference_mode"],
                            "rights_confirmed": request["rights_confirmed"]})
        self.d.uow.commit()
        self.runner.submit("generation", str(job.id))
        return job

    def _progress(self, job: Any, value: int, stage: str) -> None:
        self.d.generations.set_progress(job, value, stage, self.d.clock())
        self.d.uow.commit()

    def run(self, job_id: str) -> None:
        """Executa a geração (worker). Persiste as QUATRO caixas de uma vez ou nenhuma: nunca resultado parcial."""
        jid = parse_uuid_v4(job_id) if isinstance(job_id, str) else job_id
        job = self.d.generations.get(jid)
        if job is None or job.status != "queued":
            return
        self.d.generations.mark_running(job, self.d.clock())
        self.d.uow.commit()
        owner, saved = job.owner_id, []
        try:
            r = job.request
            catalog, outs = self.catalog_for(owner), []
            if r.get("reference_id"):
                docs = self._from_reference(job, r, catalog)
            else:
                self._progress(job, 8, "Compondo as quatro caixas")
                docs = generate_beat_boxes(GenerationRequest(style=r["style"], bpm=r["bpm"], tonic=r["tonic"], mode=r["mode"], bars=r["bars"], kit=r["kit"], instruments=r["instruments"], master_seed=job.master_seed))
            for i, doc in enumerate(docs):
                self._progress(job, 15 + 20 * i, f"Renderizando a caixa {i + 1} de 4")
                out = self.render_output(doc, catalog)
                if out["problems"]:  # defeito grave de áudio: a geração falha por inteiro (nada parcial é salvo)
                    raise GenerationError("render_invalid", f"A caixa {i + 1} foi renderizada com defeito ({', '.join(out['problems'])}).")
                outs.append(out)
            self._progress(job, 96, "Salvando as quatro caixas")
            for doc, out in zip(docs, outs):
                meta = doc["meta"]
                box = self.d.boxes.create_box(project_id=job.project_id, owner_id=owner, generation_id=job.id, slot=meta["slot"], name=meta["name"], style=meta["style"], profile=meta["profile"], origin="generated", now=self.d.clock())
                version = self.d.boxes.add_version(box=box, number=1, parent_number=None, label="Geração original", operation={"op": "generate", "seed": meta["seed"], "master_seed": meta["master_seed"]},
                                                   document=doc, document_hash=document_hash(doc), created_by=owner, now=self.d.clock())
                _, key = self.save_artifact(owner, version, out)
                saved.append(key)
            self.d.generations.mark_succeeded(job, self.d.clock())
            self.d.uow.commit()
        except GenerationError as exc:
            self._fail(job, saved, exc.code, exc.message)
        except Exception:  # noqa: BLE001
            logger.exception("generation_failed", extra={"job_id": str(job.id)})
            self.d.uow.rollback()
            self._cleanup(saved)
            job = self.d.generations.get(jid)
            if job.attempts < self.d.settings.generation_max_attempts:
                self.d.generations.requeue(job, self.d.clock())
                self.d.uow.commit()
                self.runner.submit("generation", str(job.id))
            else:
                self._fail(job, [], "internal_error", "Falha interna ao gerar as caixas. Tente novamente.")

    def _cleanup(self, keys: list[str]) -> None:
        for key in keys:
            try:
                self.d.storage.delete(key)
            except StorageError:
                logger.exception("storage_cleanup_failed")

    def _fail(self, job: Any, saved: list[str], code: str, message: str) -> None:
        self.d.uow.rollback()
        self._cleanup(saved)
        job = self.d.generations.get(job.id)
        self.d.generations.mark_failed(job, code, message, self.d.clock())
        self._refund(job.owner_id, (job.request or {}).get("charge"), str(job.id))  # falhou: devolve o crédito
        self.d.uow.commit()

    def _from_reference(self, job: Any, r: dict, catalog: InstrumentCatalog) -> list[dict]:
        """Quatro caixas reconstruídas a partir do perfil musical da referência (motor refengine)."""
        from app.music.refengine.reconstruct import ReconstructionError, generate_from_reference

        ref = self.d.references.refs.get(uuid.UUID(r["reference_id"]))
        if ref is None or getattr(ref, "status", "done") != "done" or not (ref.analysis or {}).get("profile_version"):
            raise GenerationError("reference_unavailable", "A referência foi excluída ou ainda não foi analisada.")
        self._progress(job, 8, "Lendo o perfil musical da referência")
        samples = [{"ref": f"sample:{s.id}", "category": s.category} for s in self.d.library.list_samples(job.owner_id)]
        key = {"tonic": r["tonic"], "mode": r["mode"]} if r.get("tonic") and r.get("mode") else None
        self._progress(job, 10, "Escolhendo instrumentos e reconstruindo as quatro caixas")
        try:
            return generate_from_reference(ref.analysis, style=r["style"], master_seed=job.master_seed, mode=r.get("reference_mode") or "inspirado", catalog=catalog,
                                           user_samples=samples, kit=r.get("kit"), instruments=r.get("instruments") or None, bpm=r.get("bpm"), key=key,
                                           reference_id=str(ref.id), reference_name=ref.name)
        except ReconstructionError as exc:
            raise GenerationError(exc.code, exc.message) from exc

    def recover_stale(self) -> int:
        """Marca como falhas as gerações 'em execução' sem sinal de vida (processo caiu)."""
        from datetime import timedelta

        stale = self.d.generations.stale_running(self.d.clock() - timedelta(seconds=self.d.settings.stale_job_seconds))
        for job in stale:
            self.d.generations.mark_failed(job, "interrupted", "A geração foi interrompida. Gere novamente.", self.d.clock())
            self._refund(job.owner_id, (job.request or {}).get("charge"), str(job.id))
        self.d.uow.commit()
        return len(stale)

    def get(self, principal: Principal, job_id: uuid.UUID) -> tuple[Any, list[Any]]:
        job = _own(self.d.generations.get(job_id), principal)
        return job, (self.d.boxes.list_for_generation(job.id) if job.status == "succeeded" else [])

    def list(self, principal: Principal, project_id: uuid.UUID) -> list[Any]:
        _own(self.d.projects.get(project_id), principal)
        return self.d.generations.list_for_project(project_id)


# ======================================================================================= CAIXAS
class BoxService(Base):
    def load(self, principal: Principal, box_id: uuid.UUID) -> Any:
        box = _own(self.d.boxes.get_box(box_id), principal)
        if box.deleted_at is not None:
            raise NotFoundError()
        return box

    def version(self, box: Any, number: int | None = None) -> Any:
        v = self.d.boxes.get_version(box.id, box.head_number if number is None else number)
        if v is None:
            raise NotFoundError()
        return v

    def summary(self, box: Any, number: int | None = None) -> dict:
        v = self.version(box, number)
        doc = v.document
        art = self.d.boxes.get_artifact(v.id)
        return {"box": box, "version": v, "bpm": doc["tempo"]["bpm"], "key": doc["key"], "length_bars": doc["length_bars"], "tracks": [{"id": t["id"], "name": t["name"], "role": t["role"], "group": t["group"], "instrument": t["instrument"]["ref"]} for t in doc["tracks"]], "artifact": art}

    def list(self, principal: Principal, project_id: uuid.UUID) -> list[dict]:
        _own(self.d.projects.get(project_id), principal)
        return [self.summary(b) for b in self.d.boxes.list_boxes(project_id)]

    def view(self, principal: Principal, box_id: uuid.UUID, number: int | None = None) -> dict:
        box = self.load(principal, box_id)
        s = self.summary(box, number)
        v = s["version"]
        s["document"] = v.document
        s["can_undo"] = box.head_number > 1 and v.parent_number is not None and number is None
        s["can_redo"] = number is None and bool(self.d.boxes.children(box.id, box.head_number))
        return s

    def history(self, principal: Principal, box_id: uuid.UUID) -> list[dict]:
        box = self.load(principal, box_id)
        return [{"number": v.number, "parent_number": v.parent_number, "label": v.label, "operation": v.operation.get("op"), "created_at": v.created_at, "document_hash": v.document_hash,
                 "is_head": v.number == box.head_number, "has_audio": self.d.boxes.get_artifact(v.id) is not None} for v in self.d.boxes.list_versions(box.id)]

    def _commit_version(self, principal: Principal, box: Any, doc: dict, op: dict, label: str, ctx: RequestContext, parent: int | None = None) -> Any:
        number = self.d.boxes.max_number(box.id) + 1
        self.d.boxes.add_version(box=box, number=number, parent_number=box.head_number if parent is None else parent, label=label, operation=op, document=doc, document_hash=document_hash(doc), created_by=_uid(principal), now=self.d.clock())
        self.d.boxes.set_head(box, number, self.d.clock())
        self.d.log("studio.box.edit", principal, ctx, target_type="beat_box", target_id=box.id, details={"op": op.get("op"), "version": number})
        self.d.uow.commit()
        return box

    def _op_call(self, principal: Principal, op: str, args: dict, doc: dict) -> tuple[dict, dict]:
        uid = _uid(principal)
        tid = lambda: _text(args, "track_id", 40)  # noqa: E731
        if op == "set_bpm":
            return ops_mod.set_bpm(doc, _num(args, "bpm", 40, 220))
        if op == "set_swing":
            return ops_mod.set_swing(doc, _num(args, "swing", 0, 0.5))
        if op == "transpose":
            groups = args.get("groups", list(ops_mod.PITCHED))
            if not isinstance(groups, list) or not all(isinstance(g, str) for g in groups):
                raise issue("args.groups", "groups_invalid")
            return ops_mod.transpose(doc, _num(args, "semitones", -12, 12, integer=True), tuple(groups))
        if op == "swap_instrument":
            self.check_ref(uid, args.get("ref"), "args.ref")
            return ops_mod.swap_instrument(doc, tid(), args["ref"])
        if op == "set_notes":
            notes = args.get("notes")
            if not isinstance(notes, list) or len(notes) > LIMITS["notes_per_track"]:
                raise issue("args.notes", "notes_invalid")
            return ops_mod.set_notes(doc, tid(), notes)
        if op == "set_mixer":
            fields = {k: v for k, v in args.items() if k != "track_id"}
            return ops_mod.set_mixer(doc, tid(), **fields)
        if op == "set_effects":
            if not isinstance(args.get("effects"), list):
                raise issue("args.effects", "effects_invalid")
            return ops_mod.set_effects(doc, tid(), args["effects"])
        if op == "set_master":
            vol = _num(args, "volume_db", -60, 6, required=False)
            if "effects" in args and not isinstance(args["effects"], list):
                raise issue("args.effects", "effects_invalid")
            return ops_mod.set_master(doc, vol, args.get("effects"))
        if op == "add_track":
            self.check_role(args.get("role"), "args.role")
            self.check_ref(uid, args.get("ref"), "args.ref")
            group = args.get("group")
            if args["role"] not in ROLE_GROUP and group is None:
                raise issue("args.group", "missing")
            notes = args.get("notes") or []
            if not isinstance(notes, list) or len(notes) > LIMITS["notes_per_track"]:
                raise issue("args.notes", "notes_invalid")
            return ops_mod.add_track(doc, args["role"], _text(args, "name", 40), args["ref"], notes, group)
        if op == "remove_track":
            return ops_mod.remove_track(doc, tid())
        if op == "rename":
            return ops_mod.rename(doc, _text(args, "name", 80))
        if op == "rename_track":
            return ops_mod.rename_track(doc, tid(), _text(args, "name", 40))
        raise issue("op", "op_unknown")

    def apply_op(self, principal: Principal, box_id: uuid.UUID, op: Any, args: Any, ctx: RequestContext) -> dict:
        if not isinstance(op, str) or not isinstance(args, dict):
            raise issue("body", "op_invalid")
        box = self.load(principal, box_id)
        doc = self.version(box).document
        try:
            new_doc, record = self._op_call(principal, op, args, doc)
        except (DocumentError, ops_mod.OpError) as exc:
            details = exc.errors if isinstance(exc, DocumentError) else [{"field": "args", "code": exc.code}]
            raise ValidationFailed(details=details) from exc
        except KeyError as exc:
            raise NotFoundError("Faixa não encontrada neste beat.", code="track_not_found") from exc
        if name := (new_doc["meta"]["name"] if op == "rename" else None):
            self.d.boxes.rename(box, name, self.d.clock())
        self._commit_version(principal, box, new_doc, record, record["summary"], ctx)
        return self.view(principal, box_id)

    def regenerate(self, principal: Principal, box_id: uuid.UUID, track_id: Any, seed: Any, ctx: RequestContext) -> dict:
        if not isinstance(track_id, str):
            raise issue("track_id", "missing")
        box = self.load(principal, box_id)
        doc = self.version(box).document
        seed = new_master_seed() if seed is None else _num({"seed": seed}, "seed", 0, 2**62, integer=True)
        try:
            new_doc = regenerate_track(doc, track_id, seed)
        except KeyError as exc:
            raise NotFoundError("Faixa não encontrada neste beat.", code="track_not_found") from exc
        except GenerationError as exc:
            raise ConflictError(exc.message, code=exc.code) from exc
        name = next(t["name"] for t in new_doc["tracks"] if t["id"] == track_id)
        self._commit_version(principal, box, new_doc, {"op": "regenerate_track", "args": {"track_id": track_id, "seed": seed}, "summary": f"Faixa regenerada: {name}"}, f"Faixa regenerada: {name}", ctx)
        return self.view(principal, box_id)

    def _regenerate_reference_box(self, box: Any, doc: dict, seed: int, avoid: set[str]) -> dict | None:
        """Caixa feita por referência: nova versão continua presa ao perfil da referência (se ela ainda existir)."""
        from app.music.refengine.reconstruct import ReconstructionError, choose_instruments, reconstruct_box

        meta = doc["meta"]
        refs = getattr(self.d, "references", None)
        ref = refs.refs.get(uuid.UUID(meta["reference"]["id"])) if refs is not None else None
        if ref is None or getattr(ref, "status", "done") != "done" or ref.owner_id != box.owner_id or not (ref.analysis or {}).get("profile_version"):
            return None  # referência excluída: cai no regenerador do estilo (mesma harmonia guardada)
        catalog = self.catalog_for(box.owner_id)
        samples = [{"ref": f"sample:{s.id}", "category": s.category} for s in self.d.library.list_samples(box.owner_id)]
        ranked = choose_instruments(ref.analysis, meta["style"], catalog, samples, meta.get("kit"))
        avoid = set(avoid) | {notes_hash(doc)}
        for attempt in range(6):
            try:
                cand = reconstruct_box(ref.analysis, style=meta["style"], profile=meta["profile"], slot=meta["slot"], seed=derive_seed(seed, meta["slot"] or 1, attempt),
                                       master_seed=meta.get("master_seed") or seed, mode=meta["reference"].get("mode") or "inspirado", ranked=ranked, bpm=doc["tempo"]["bpm"],
                                       key=doc["key"], kit=meta.get("kit"), reference_id=str(ref.id), reference_name=ref.name)
            except ReconstructionError as exc:
                raise GenerationError(exc.code, exc.message) from exc
            if notes_hash(cand) not in avoid:
                return cand
        raise GenerationError("boxes_not_distinct", "Não foi possível gerar uma versão diferente. Tente novamente.")

    def regenerate_whole(self, principal: Principal, box_id: uuid.UUID, seed: Any, keep_tempo_key: Any, ctx: RequestContext) -> dict:
        """Nova versão da caixa INTEIRA. Histórico preservado (dá para desfazer); as outras caixas não são tocadas."""
        box = self.load(principal, box_id)
        doc = self.version(box).document
        seed = new_master_seed() if seed is None else _num({"seed": seed}, "seed", 0, 2**62, integer=True)
        if keep_tempo_key is not None and not isinstance(keep_tempo_key, bool):
            raise issue("keep_tempo_key", "bool_type")
        charge = self._charge(_uid(principal), "regeneration", f"box:{box.id}")
        try:
            return self._regenerate_whole(principal, box, doc, seed, keep_tempo_key, ctx)
        except BaseException:
            self._refund(_uid(principal), charge, f"regen:{box.id}:{id(charge)}")
            raise

    def _regenerate_whole(self, principal: Principal, box: Any, doc: dict, seed: int, keep_tempo_key: Any, ctx: RequestContext) -> dict:
        box_id = box.id
        siblings = {notes_hash(self.version(b).document) for b in self.d.boxes.list_for_generation(box.generation_id) if b.id != box.id and b.deleted_at is None} if box.generation_id else set()
        try:
            new_doc = self._regenerate_reference_box(box, doc, seed, siblings) if (doc["meta"].get("reference") or {}).get("id") else None
            if new_doc is None:
                new_doc = regenerate_box(doc, seed, keep_tempo_key=True if keep_tempo_key is None else keep_tempo_key, avoid_hashes=siblings)
        except GenerationError as exc:
            raise ConflictError(exc.message, code=exc.code) from exc
        new_doc["meta"]["name"] = box.name
        new_doc = validate_document(new_doc)
        self._commit_version(principal, box, new_doc, {"op": "regenerate_box", "args": {"seed": seed}, "summary": "Nova versão da caixa"}, "Nova versão da caixa", ctx)
        return self.view(principal, box_id)

    def regenerate_part(self, principal: Principal, box_id: uuid.UUID, group: Any, seed: Any, ctx: RequestContext) -> dict:
        box = self.load(principal, box_id)
        doc = self.version(box).document
        seed = new_master_seed() if seed is None else _num({"seed": seed}, "seed", 0, 2**62, integer=True)
        try:
            new_doc = regenerate_group(doc, group, seed) if isinstance(group, str) else (_ for _ in ()).throw(GenerationError("group_invalid", "Grupo inválido."))
        except GenerationError as exc:
            if exc.code == "group_invalid":
                raise issue("group", "group_invalid") from exc
            raise ConflictError(exc.message, code=exc.code) from exc
        self._commit_version(principal, box, new_doc, {"op": "regenerate_group", "args": {"group": group, "seed": seed}, "summary": f"Regenerado: {group}"}, f"Regenerado: {group}", ctx)
        return self.view(principal, box_id)

    def undo(self, principal: Principal, box_id: uuid.UUID, ctx: RequestContext) -> dict:
        box = self.load(principal, box_id)
        parent = self.version(box).parent_number
        if parent is None:
            raise ConflictError("Não há o que desfazer.", code="nothing_to_undo")
        self.d.boxes.set_head(box, parent, self.d.clock())
        self.d.log("studio.box.undo", principal, ctx, target_type="beat_box", target_id=box.id, details={"head": parent})
        self.d.uow.commit()
        return self.view(principal, box_id)

    def redo(self, principal: Principal, box_id: uuid.UUID, ctx: RequestContext) -> dict:
        box = self.load(principal, box_id)
        kids = self.d.boxes.children(box.id, box.head_number)
        if not kids:
            raise ConflictError("Não há o que refazer.", code="nothing_to_redo")
        self.d.boxes.set_head(box, kids[-1].number, self.d.clock())
        self.d.log("studio.box.redo", principal, ctx, target_type="beat_box", target_id=box.id, details={"head": kids[-1].number})
        self.d.uow.commit()
        return self.view(principal, box_id)

    def restore(self, principal: Principal, box_id: uuid.UUID, number: Any, ctx: RequestContext) -> dict:
        box = self.load(principal, box_id)
        n = _num({"number": number}, "number", 1, 10**6, integer=True)
        src = self.version(box, n)
        self._commit_version(principal, box, src.document, {"op": "restore", "args": {"from": n}, "summary": f"Restaurada a versão {n}"}, f"Restaurada a versão {n}", ctx)
        return self.view(principal, box_id)

    def duplicate(self, principal: Principal, box_id: uuid.UUID, ctx: RequestContext) -> dict:
        box = self.load(principal, box_id)
        if self.d.boxes.count_in_project(box.project_id) >= self._box_cap(_uid(principal)):
            raise ConflictError("Este projeto atingiu o limite de caixas.", code="box_limit")
        v = self.version(box)
        doc = ops_mod.rename(v.document, f"{box.name} (cópia)")[0]
        new = self.d.boxes.create_box(project_id=box.project_id, owner_id=box.owner_id, generation_id=None, slot=None, name=doc["meta"]["name"], style=box.style, profile=box.profile, origin="duplicate", now=self.d.clock())
        self.d.boxes.add_version(box=new, number=1, parent_number=None, label="Cópia", operation={"op": "duplicate", "from": {"box": str(box.id), "version": v.number}}, document=doc, document_hash=document_hash(doc), created_by=_uid(principal), now=self.d.clock())
        self.d.log("studio.box.duplicate", principal, ctx, target_type="beat_box", target_id=new.id)
        self.d.uow.commit()
        return self.view(principal, new.id)

    def delete(self, principal: Principal, box_id: uuid.UUID, ctx: RequestContext) -> None:
        box = self.load(principal, box_id)
        self.d.boxes.soft_delete(box, self.d.clock())
        self.d.log("studio.box.delete", principal, ctx, target_type="beat_box", target_id=box.id)
        self.d.uow.commit()

    def ensure_render(self, principal: Principal, box: Any, number: int | None = None) -> tuple[Any, Any]:
        v = self.version(box, number)
        art = self.d.boxes.get_artifact(v.id)
        if art is not None and self.d.storage.exists(art.storage_key):
            return v, art
        try:
            out = self.render_output(v.document, self.catalog_for(_uid(principal)))
        except KeyError as exc:
            raise ConflictError("Um instrumento usado neste beat não existe mais.", code="instrument_missing") from exc
        art, key = self.save_artifact(_uid(principal), v, out)
        self.d.uow.commit()
        return v, art

    def render(self, principal: Principal, box_id: uuid.UUID, number: int | None = None) -> tuple[Any, Any]:
        return self.ensure_render(principal, self.load(principal, box_id), number)

    def levels(self, principal: Principal, box_id: uuid.UUID, number: int | None = None) -> dict:
        """Medidores reais (pico e RMS em dBFS) de cada canal e da saída master, calculados do áudio renderizado."""
        box = self.load(principal, box_id)
        doc = self.version(box, number).document
        try:
            res = render_document(doc, self.catalog_for(_uid(principal)), RenderOptions(sample_rate=self.d.settings.render_sample_rate, want_stems=True))
        except KeyError as exc:
            raise ConflictError("Um instrumento usado neste beat não existe mais.", code="instrument_missing") from exc

        def meter(x: Any) -> dict:
            peak = float(np.abs(x).max()) if len(x) else 0.0
            rms = float(np.sqrt(np.mean(np.square(x, dtype=np.float64)))) if len(x) else 0.0
            return {"peak_db": round(20 * math.log10(max(peak, 1e-6)), 1), "rms_db": round(20 * math.log10(max(rms, 1e-6)), 1)}

        return {"version": box.head_number if number is None else number, "master": meter(res.audio), "tracks": [{"track_id": tr["id"], **(meter(res.stems[tr["id"]]) if tr["id"] in res.stems else {"peak_db": -120.0, "rms_db": -120.0}), "muted": tr["id"] not in res.stems} for tr in doc["tracks"]]}

    def part_audio(self, principal: Principal, box_id: uuid.UUID, group: Any, number: int | None = None) -> bytes:
        """Pré-escuta de UMA parte (bateria, baixo...) de uma caixa, sem criar nada e sem alterar a caixa."""
        if group not in GROUPS:
            raise issue("group", "group_invalid")
        box = self.load(principal, box_id)
        doc = self.version(box, number).document
        ids = tuple(t["id"] for t in doc["tracks"] if t["group"] == group)
        if not ids:
            raise NotFoundError("Esta caixa não tem essa parte.", code="part_not_found")
        try:
            res = render_document(doc, self.catalog_for(_uid(principal)), RenderOptions(sample_rate=self.d.settings.render_sample_rate, only_tracks=ids, respect_mute_solo=False))
        except KeyError as exc:
            raise ConflictError("Um instrumento usado neste beat não existe mais.", code="instrument_missing") from exc
        return to_wav_bytes(res.audio, res.sample_rate, 16)

    def audio_path(self, principal: Principal, box_id: uuid.UUID, number: int | None = None) -> tuple[Any, Any]:
        _, art = self.render(principal, box_id, number)
        return art, self.d.storage.path_for(art.storage_key)


# ======================================================================================= BANCADA
class BenchService(Base):
    def __init__(self, d: Deps, boxes: BoxService) -> None:
        super().__init__(d)
        self.boxes = boxes

    def compatibility(self, principal: Principal, box_ids: list[uuid.UUID]) -> dict:
        if not 2 <= len(box_ids) <= 4:
            raise issue("box_ids", "between_2_and_4")
        docs = [(b, self.boxes.version(b).document) for b in (self.boxes.load(principal, i) for i in box_ids)]
        base = docs[0][1]
        return {"base": str(docs[0][0].id), "bpm": base["tempo"]["bpm"], "key": base["key"], "others": [
            {"box": str(b.id), "bpm": d["tempo"]["bpm"], "bpm_difference": round(d["tempo"]["bpm"] - base["tempo"]["bpm"], 3), "key": d["key"], "compatibility": theory.key_compatibility(d["key"], base["key"])} for b, d in docs[1:]]}

    def combine(self, principal: Principal, project_id: uuid.UUID, sources: Any, name: Any, target_bpm: Any, target_key: Any, ctx: RequestContext, new_project_name: Any = None) -> dict:
        project = _own(self.d.projects.get(project_id), principal)
        target_project = project
        if not isinstance(sources, list) or not 1 <= len(sources) <= 4:
            raise issue("sources", "sources_invalid")
        if new_project_name in (None, ""):
            if self.d.boxes.count_in_project(project.id) >= self._box_cap(_uid(principal)):
                raise ConflictError("Este projeto atingiu o limite de caixas.", code="box_limit")
        elif self.d.projects.count_for_owner(_uid(principal)) >= self._max_projects(_uid(principal)):
            raise ConflictError("Você atingiu o limite de projetos do seu plano.", code="project_limit")
        bpm = None if target_bpm is None else _num({"bpm": target_bpm}, "bpm", 40, 220)
        if target_key is not None and not (isinstance(target_key, dict) and target_key.get("tonic") in theory.VALID_TONICS and target_key.get("mode") in theory.SCALES):
            raise issue("target_key", "key_invalid")
        title = clean_text(name, max_len=80) if isinstance(name, str) and name.strip() else "Combinação"
        srcs: list[combine_mod.Source] = []
        for i, s in enumerate(sources):
            bid = parse_uuid_v4(s.get("box_id")) if isinstance(s, dict) else None
            if bid is None or not isinstance(s.get("groups"), list) or not s["groups"]:
                raise issue(f"sources[{i}]", "source_invalid")
            box = self.boxes.load(principal, bid)
            if str(box.project_id) != str(project.id):
                raise NotFoundError()
            number = s.get("version")
            v = self.boxes.version(box, None if number is None else _num({"n": number}, "n", 1, 10**6, integer=True))
            track_ids = s.get("track_ids")
            volume = 0.0 if s.get("volume_db") is None else _num({"v": s.get("volume_db")}, "v", -24, 12)
            swaps = s.get("instruments")
            if swaps is not None:
                if not isinstance(swaps, dict) or len(swaps) > 32:
                    raise issue(f"sources[{i}].instruments", "instruments_invalid")
                known = {t["id"] for t in v.document["tracks"]}
                for tid, ref in swaps.items():
                    if tid not in known:
                        raise issue(f"sources[{i}].instruments", "track_not_found")
                    self.check_ref(_uid(principal), ref, f"sources[{i}].instruments")
            srcs.append(combine_mod.Source(str(box.id), v.number, v.document, tuple(s["groups"]), tuple(track_ids) if isinstance(track_ids, list) else None, volume, swaps))
        try:
            doc, record = combine_mod.combine(srcs, name=title, target_bpm=bpm, target_key=target_key)
        except combine_mod.CombineError as exc:
            raise ConflictError(exc.message, code=exc.code) from exc
        except DocumentError as exc:
            raise ValidationFailed(details=exc.errors) from exc
        created_project = None
        if new_project_name not in (None, ""):
            if not isinstance(new_project_name, str):
                raise issue("new_project_name", "string_type")
            created_project = self.d.projects.create(owner_id=_uid(principal), name=clean_text(new_project_name, max_len=80) or title, description=f"Criado na bancada a partir de “{project.name}”.", reference_url=None, reference_video_id=None, now=self.d.clock())
            target_project = created_project
        new = self.d.boxes.create_box(project_id=target_project.id, owner_id=_uid(principal), generation_id=None, slot=None, name=doc["meta"]["name"], style=doc["meta"]["style"], profile="combined", origin="combined", now=self.d.clock())
        self.d.boxes.add_version(box=new, number=1, parent_number=None, label="Combinação na bancada", operation=record, document=doc, document_hash=document_hash(doc), created_by=_uid(principal), now=self.d.clock())
        self.d.log("studio.bench.combine", principal, ctx, target_type="beat_box", target_id=new.id, details={"sources": [{"box": s.box_id, "version": s.version, "groups": list(s.groups)} for s in srcs], "new_project": created_project is not None})
        self.d.uow.commit()
        return {**self.boxes.view(principal, new.id), "report": record["report"], "project": created_project}


# ======================================================================================= BIBLIOTECA
class LibraryService(Base):
    def catalog(self, principal: Principal) -> dict:
        uid = _uid(principal)
        favs = self.d.library.list_favorites(uid)
        builtin = [{**i, "favorite": i["ref"] in favs} for i in list_builtin()]
        samples = [{"ref": f"sample:{s.id}", "id": str(s.id), "name": s.name, "category": s.category, "kind": s.kind, "root_note": s.root_note, "duration_s": round(s.duration_s, 3), "origin": "user", "synthesized": False, "favorite": f"sample:{s.id}" in favs}
                   for s in self.d.library.list_samples(uid)]
        kits = [{**k, "favorite": k["ref"] in favs} for k in list_kits()] + [{"ref": f"kit:{k.id}", "id": str(k.id), "name": k.name, "style": None, "pieces": k.pieces, "origin": "user", "favorite": bool(k.favorite)} for k in self.d.library.list_kits(uid)]
        styles = {key: {"label": s.label, "bpm": list(s.bpm), "keys": [list(k) for k in s.keys], "roles": [{"role": r, "name": s.names[r], "default": s.instruments[r]} for r in s.roles], "late_roles": sorted(s.late_roles)} for key, s in STYLE_SPECS.items()}
        return {"instruments": builtin + samples, "kits": kits, "styles": styles, "favorites": sorted(favs), "scales": sorted(theory.SCALES), "tonics": list(theory.VALID_TONICS), "synthesized_notice": "Os instrumentos embutidos são sintetizados pelo motor (não são gravações). Importe seus próprios samples WAV para sons gravados."}

    def import_sample(self, principal: Principal, data: bytes, name: Any, category: Any, kind: Any, root_note: Any, ctx: RequestContext) -> Any:
        uid = _uid(principal)
        if self.d.billing:
            self.d.billing.require_feature(uid, "custom_kits", "Importar samples e kits personalizados está disponível nos planos Pro e Studio.")
        title = _text({"name": name}, "name", 80) or ""
        if category not in SAMPLE_CATEGORIES:
            raise issue("category", "category_invalid")
        kind = kind or "oneshot"
        if isinstance(root_note, str) and root_note.strip().isdigit():  # vem de formulário (multipart): chega como texto
            root_note = int(root_note.strip())
        root = None if root_note in (None, "") else _num({"root_note": root_note}, "root_note", 0, 127, integer=True)
        if kind == "melodic" and root is None:
            raise issue("root_note", "missing")
        count, total = self.d.library.sample_stats(uid)
        if count >= self._sample_cap(uid) or total + len(data) > self._storage_limit(uid):
            raise ConflictError("Limite de armazenamento de samples atingido.", code="sample_quota")
        try:
            sample = parse_wav(data, kind, root)
        except SampleError as exc:
            self.d.log("studio.sample.rejected", principal, ctx, outcome="failure", details={"code": exc.code})
            self.d.uow.commit()
            err = PayloadTooLarge if exc.code == "file_too_large" else UnsupportedMediaType if exc.code == "not_wav" else BadRequest
            raise err(exc.message, code=exc.code) from exc
        canonical = encode_canonical_wav(sample)
        key = self.d.storage.new_key("wav")
        self.d.storage.save(key, canonical)
        try:
            asset = self.d.library.add_sample(owner_id=uid, name=title, category=category, kind=kind, root_note=root, storage_key=key, sha256=hashlib.sha256(canonical).hexdigest(), sample_rate=sample.sr,
                                             duration_s=sample.duration_s, size_bytes=len(canonical), favorite=False, created_at=self.d.clock())
            self.d.log("studio.sample.import", principal, ctx, target_type="sample", target_id=asset.id, details={"bytes": len(canonical)})
            self.d.uow.commit()
        except Exception:
            self.d.uow.rollback()
            self.d.storage.delete(key)
            raise
        return asset

    def delete_sample(self, principal: Principal, sample_id: uuid.UUID, ctx: RequestContext) -> None:
        asset = _own(self.d.library.get_sample(sample_id), principal)
        if self.d.library.ref_in_use(_uid(principal), f"sample:{asset.id}"):
            raise ConflictError("Este sample é usado em algum beat. Troque o instrumento antes de excluir.", code="sample_in_use")
        key = asset.storage_key
        self.d.library.delete_sample(asset)
        self.d.log("studio.sample.delete", principal, ctx, target_type="sample", target_id=asset.id)
        self.d.uow.commit()
        self.d.storage.delete(key)

    def preview(self, principal: Principal, ref: Any, pitch: Any) -> bytes:
        """Pré-escuta: renderiza UMA nota/golpe do instrumento escolhido (síntese real ou sample do usuário)."""
        uid = _uid(principal)
        self.check_ref(uid, ref, "ref")
        pitch = BUILTIN[ref].default_pitch if pitch is None and ref in BUILTIN else (60 if pitch is None else _num({"pitch": pitch}, "pitch", 0, 127, integer=True))
        catalog = self.catalog_for(uid)
        sr = self.d.settings.render_sample_rate
        mono = catalog.render(ref, Voice(pitch, 0.6 if catalog.kind(ref) == "melodic" else 0.3, 0.9, sr, seed=1))
        mono = mono / max(float(np.abs(mono).max()), 1e-6) * 0.9
        return to_wav_bytes(np.stack([mono, mono], axis=1).astype(np.float32), sr, 16)

    def sample_audio(self, principal: Principal, sample_id: uuid.UUID) -> Any:
        return self.d.storage.path_for(_own(self.d.library.get_sample(sample_id), principal).storage_key)

    def _kit_pieces(self, principal: Principal, pieces: Any) -> dict:
        if not isinstance(pieces, dict) or not 1 <= len(pieces) <= 24:
            raise issue("pieces", "pieces_invalid")
        for role, ref in pieces.items():
            self.check_role(role, f"pieces.{role}")
            self.check_ref(_uid(principal), ref, f"pieces.{role}")
        return dict(pieces)

    def create_kit(self, principal: Principal, name: Any, pieces: Any, ctx: RequestContext) -> Any:
        kit = self.d.library.add_kit(owner_id=_uid(principal), name=_text({"name": name}, "name", 80) or "", pieces=self._kit_pieces(principal, pieces), now=self.d.clock())
        self.d.log("studio.kit.create", principal, ctx, target_type="kit", target_id=kit.id)
        self.d.uow.commit()
        return kit

    def update_kit(self, principal: Principal, kit_id: uuid.UUID, name: Any, pieces: Any, ctx: RequestContext) -> Any:
        kit = _own(self.d.library.get_kit(kit_id), principal)
        fields: dict = {}
        if name is not None:
            fields["name"] = _text({"name": name}, "name", 80)
        if pieces is not None:
            fields["pieces"] = self._kit_pieces(principal, pieces)
        if not fields:
            raise issue("body", "nothing_to_update")
        self.d.library.update_kit(kit, fields, self.d.clock())
        self.d.log("studio.kit.update", principal, ctx, target_type="kit", target_id=kit.id)
        self.d.uow.commit()
        return kit

    def delete_kit(self, principal: Principal, kit_id: uuid.UUID, ctx: RequestContext) -> None:
        kit = _own(self.d.library.get_kit(kit_id), principal)
        self.d.library.delete_kit(kit)
        self.d.log("studio.kit.delete", principal, ctx, target_type="kit", target_id=kit.id)
        self.d.uow.commit()

    def set_favorite(self, principal: Principal, ref: Any, on: bool) -> None:
        if not isinstance(ref, str) or len(ref) > 100:
            raise issue("ref", "ref_invalid")
        known = ref in BUILTIN or ref in KITS
        if not known and ref.startswith("sample:"):
            known = (sid := parse_uuid_v4(ref[7:])) is not None and (a := self.d.library.get_sample(sid)) is not None and str(a.owner_id) == principal.user_id
        if not known and ref.startswith("kit:"):
            known = (kid := parse_uuid_v4(ref[4:])) is not None and (k := self.d.library.get_kit(kid)) is not None and str(k.owner_id) == principal.user_id
        if not known:
            raise NotFoundError()
        self.d.library.set_favorite(_uid(principal), ref, on, self.d.clock())
        self.d.uow.commit()


# ======================================================================================= EXPORTAÇÃO
@dataclass
class ExportFile:
    filename: str
    mimetype: str
    data: bytes


class ExportService(Base):
    def __init__(self, d: Deps, boxes: BoxService) -> None:
        super().__init__(d)
        self.boxes = boxes

    def export(self, principal: Principal, box_id: uuid.UUID, fmt: Any, options: Any, number: int | None, ctx: RequestContext) -> ExportFile:
        uid = _uid(principal)
        if fmt not in ("wav", "mp3", "midi", "stems"):
            raise issue("format", "format_invalid")
        self.boxes.load(principal, box_id)  # 404 para caixa alheia ANTES de qualquer cobrança
        if fmt == "mp3" and self.d.billing:
            self.d.billing.require_feature(uid, "mp3", "A exportação em MP3 está disponível nos planos Pro e Studio.")
        charges = [self._charge(uid, "export")]
        try:
            if fmt == "stems":
                charges.append(self._charge(uid, "stems"))
            return self._export(principal, box_id, fmt, options, number, ctx)
        except BaseException:
            for kind, charge in zip(("export", "stems"), charges):
                self._refund(uid, charge, f"export:{box_id}:{kind}:{id(charge)}")
            raise

    def _export(self, principal: Principal, box_id: uuid.UUID, fmt: Any, options: Any, number: int | None, ctx: RequestContext) -> ExportFile:
        options = options or {}
        if fmt not in ("wav", "mp3", "midi", "stems") or not isinstance(options, dict):
            raise issue("format", "format_invalid")
        box = self.boxes.load(principal, box_id)
        v = self.boxes.version(box, number)
        doc = v.document
        sr = _num(options, "sample_rate", 8000, 192000, integer=True, required=False) or self.d.settings.render_sample_rate
        bits = _num(options, "bit_depth", 16, 32, integer=True, required=False) or 24
        if fmt in ("wav", "stems") and (sr not in SAMPLE_RATES or bits not in BIT_DEPTHS):
            raise issue("options", "options_invalid")
        slug = re.sub(r"[^a-z0-9]+", "-", box.name.lower()).strip("-") or "beat"
        base = f"{slug}-v{v.number}"
        if fmt == "midi":
            result = ExportFile(f"{base}.mid", "audio/midi", to_midi_bytes(doc))
        else:
            res = render_document(doc, self.catalog_for(_uid(principal)), RenderOptions(sample_rate=self.d.settings.render_sample_rate, want_stems=(fmt == "stems")))
            audio = resample(res.audio, res.sample_rate, sr) if sr != res.sample_rate else res.audio
            try:
                if fmt == "wav":
                    result = ExportFile(f"{base}.wav", "audio/wav", to_wav_bytes(audio, sr, bits))
                elif fmt == "mp3":
                    kbps = _num(options, "bitrate_kbps", 96, 320, integer=True, required=False) or 192
                    if kbps not in MP3_BITRATES:
                        raise issue("options", "options_invalid")
                    result = ExportFile(f"{base}.mp3", "audio/mpeg", to_mp3_bytes(audio, sr, kbps, self.d.settings.ffmpeg_path, title=box.name))
                else:
                    stems = {k: (resample(s, res.sample_rate, sr) if sr != res.sample_rate else s) for k, s in res.stems.items()}
                    result = ExportFile(f"{base}-stems.zip", "application/zip", stems_zip(stems, doc, sr, bits, per_track=bool(options.get("per_track"))))
            except ExportError as exc:
                raise ServiceUnavailable(exc.message, code=exc.code) from exc
        self.d.log("studio.export", principal, ctx, target_type="beat_box", target_id=box.id, details={"format": fmt, "version": v.number, "bytes": len(result.data)})
        self.d.uow.commit()
        return result
