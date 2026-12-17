"""Geração das QUATRO Beat Boxes independentes a partir de um único pedido.

Cada caixa recebe: identidade própria (slot + semente derivada), perfil de interpretação, andamento/tonalidade
próprios (quando o usuário não fixa), faixas, instrumentos, padrões e notas próprios. Nada é compartilhado por
referência entre caixas. A determinismo vem das sementes: mesma `master_seed` + mesmos parâmetros = mesmas caixas.
"""
from __future__ import annotations

import copy
import zlib
from dataclasses import dataclass, field

import numpy as np

from app.music import theory
from app.music.document import ROLE_GROUP, STYLES as VALID_STYLES, DocumentError, clone, find_track, new_id, notes_hash, validate_document
from app.music.fx_specs import master_chain
from app.music.instruments import KITS
from app.music.styles.builders import STYLES, PROFILE_ORDER
from app.music.styles.common import PROFILE_PARAMS, Chord, Ctx, bar_patterns, build_chords, hits
from app.music.styles.finish import finish_track, profile_swing, turnaround

GENERATOR_VERSION = "1.0.0"
BOXES_PER_GENERATION = 4
# cadeia antiga (sem limitador): continua sendo o padrão da bancada quando a caixa-base não tem master
MASTER_FX = [{"type": "compressor", "bypass": False, "params": {"threshold_db": -12.0, "ratio": 2.0, "attack_ms": 20.0, "release_ms": 160.0, "makeup_db": 1.5}}]


class GenerationError(ValueError):
    def __init__(self, code: str, message: str = "") -> None:
        super().__init__(code)
        self.code, self.message = code, message or code


@dataclass(frozen=True)
class GenerationRequest:
    style: str
    bpm: float | None = None
    tonic: str | None = None
    mode: str | None = None
    bars: int = 8
    kit: str | None = None
    instruments: dict[str, str] = field(default_factory=dict)
    master_seed: int | None = None


def derive_seed(master_seed: int, slot: int, attempt: int = 0) -> int:
    state = np.random.SeedSequence([master_seed & (2**63 - 1), slot, attempt]).generate_state(2, dtype=np.uint64)
    return int((int(state[0]) << 1 ^ int(state[1])) & (2**63 - 1))


def new_master_seed() -> int:
    return int(np.random.SeedSequence().generate_state(1, dtype=np.uint64)[0]) & (2**62 - 1)


def resolve_instruments(spec, profile: str, kit_ref: str | None, overrides: dict[str, str]) -> dict[str, str]:  # noqa: ANN001
    """Precedência: troca explícita por papel > peça do kit escolhido > timbre do perfil > padrão do estilo."""
    idx = PROFILE_ORDER.index(profile)
    chosen = {role: spec.variants[role][idx] if role in spec.variants else spec.instruments[role] for role in spec.roles}
    if kit_ref:
        for role, ref in KITS[kit_ref]["pieces"].items():
            if role in chosen:
                chosen[role] = ref
    for role, ref in overrides.items():
        if role in chosen or role.startswith("custom."):
            chosen[role] = ref
    return chosen


def _family(spec, mode: str) -> str:  # noqa: ANN001
    return mode if mode in spec.progressions else theory.MODE_FAMILY.get(mode, "minor") if theory.MODE_FAMILY.get(mode, "minor") in spec.progressions else next(iter(spec.progressions))


def _pick_key(spec, req: GenerationRequest, rng: np.random.Generator) -> dict:  # noqa: ANN001
    if req.tonic:
        return {"tonic": req.tonic, "mode": req.mode or spec.keys[0][1]}
    pool = [k for k in spec.keys if k[1] == req.mode] if req.mode else spec.keys
    tonic, mode = (pool or spec.keys)[int(rng.integers(len(pool or spec.keys)))]
    return {"tonic": tonic, "mode": req.mode or mode}


def _pick_bpm(spec, req: GenerationRequest, profile: str, rng: np.random.Generator) -> float:  # noqa: ANN001
    if req.bpm:
        return float(req.bpm)
    lo, hi, typ = spec.bpm
    if profile == "reference":
        return float(typ + int(rng.integers(-2, 3)))
    if profile == "commercial":
        return float(typ + int(rng.integers(-3, 4)))
    return float(int(rng.integers(lo, hi + 1)))


def _entry(spec, bars: int) -> dict[str, int]:  # noqa: ANN001
    return {role: 2 for role in spec.late_roles} if bars >= 8 else {}


def _make_track(role: str, name: str, ref: str, notes: list[dict], mix: tuple[float, float], fx: list[dict], rng: np.random.Generator, used: set[str], group: str | None = None) -> dict:
    tid = new_id("trk", rng)
    while tid in used:
        tid = new_id("trk", rng)
    used.add(tid)
    return {"id": tid, "name": name, "role": role, "group": group or ROLE_GROUP[role], "instrument": {"ref": ref, "params": {}}, "notes": notes,
            "mixer": {"volume_db": mix[0], "pan": mix[1], "mute": False, "solo": False}, "effects": copy.deepcopy(fx)}


def _build_box(req: GenerationRequest, spec, slot: int, profile: str, seed: int, master_seed: int) -> dict:  # noqa: ANN001
    rng = np.random.default_rng([seed & 0xFFFFFFFF, 0xB0])
    prof = PROFILE_PARAMS[profile]
    key = _pick_key(spec, req, rng)
    bpm = _pick_bpm(spec, req, profile, rng)
    progs = spec.progressions[_family(spec, key["mode"])]
    h_rng = np.random.default_rng([seed & 0xFFFFFFFF, zlib.crc32(b"harmony")])
    progression = progs[0] if (len(progs) == 1 or (profile in ("reference", "commercial") and h_rng.random() < 0.7)) else progs[int(h_rng.integers(len(progs)))]
    chord_bars = spec.chord_bars if req.bars >= 8 else 1
    chords = build_chords(key, progression, req.bars, chord_bars, h_rng, prof["complexity"])
    ctx = Ctx(req.style, profile, seed, bpm, key, req.bars, chords, _entry(spec, req.bars))
    instruments = resolve_instruments(spec, profile, req.kit, req.instruments)
    used: set[str] = set()
    tracks = []
    for role in spec.roles:
        notes = spec.builders[role](ctx)
        if not notes:
            continue
        tracks.append(_make_track(role, spec.names[role], instruments[role], notes, spec.mix[role], spec.fx.get(role, []), rng, used))
    e_rng = np.random.default_rng([seed & 0xFFFFFFFF, zlib.crc32(b"extras")])
    for extra in spec.extras:
        if e_rng.random() < prof["extra_roles"]:
            ctx_e = Ctx(req.style, profile, seed, bpm, key, req.bars, chords, ctx.entry)
            notes = hits(ctx_e, extra["role"], bar_patterns(ctx_e, extra["role"], extra["patterns"]), extra["pitch"], extra["vel"])
            ref = req.instruments.get(extra["role"], extra["ref"])
            tracks.append(_make_track(extra["role"], extra["name"], ref, notes, (-12.0, extra["pan"]), [], rng, used, "percussion"))
    turnaround(tracks, req.bars, req.style)
    h_rng = np.random.default_rng([seed & 0xFFFFFFFF, zlib.crc32(b"human")])
    for t in tracks:
        t["notes"] = finish_track(t["notes"], t["role"], t["group"], h_rng, profile, req.bars)
    parts = [{"name": "Intro", "start_bar": 0, "length_bars": 2}, {"name": "Corpo", "start_bar": 2, "length_bars": req.bars - 4}, {"name": "Final", "start_bar": req.bars - 2, "length_bars": 2}] if req.bars >= 8 else [{"name": "Loop", "start_bar": 0, "length_bars": req.bars}]
    doc = {
        "schema": "fb.beatbox/1",
        "meta": {"name": f"{spec.label} {prof['label'].lower()}", "style": req.style, "profile": profile, "seed": seed, "master_seed": master_seed, "slot": slot,
                 "generator_version": GENERATOR_VERSION, "kit": req.kit, "combination": None, "progression": [c.as_dict() for c in chords]},
        "tempo": {"bpm": bpm, "time_signature": [4, 4], "swing": profile_swing(spec.swing, profile)}, "key": key, "length_bars": req.bars, "tracks": tracks,
        "master": {"volume_db": 0.0, "effects": master_chain(req.style)}, "markers": [{"beat": p["start_bar"] * 4.0, "name": p["name"]} for p in parts], "parts": parts,
    }
    try:
        return validate_document(doc)
    except DocumentError as exc:  # erro de programação do gerador: nunca entregue um documento inválido
        raise GenerationError("generator_produced_invalid_document", str(exc)) from exc


def validate_request(req: GenerationRequest) -> None:
    if req.style not in VALID_STYLES:
        raise GenerationError("style_unknown", "Estilo desconhecido.")
    if req.bpm is not None and not (40 <= req.bpm <= 220):
        raise GenerationError("bpm_invalid", "BPM fora do intervalo (40–220).")
    if not (4 <= req.bars <= 16):
        raise GenerationError("bars_invalid", "Use de 4 a 16 compassos.")
    if req.tonic is not None:
        try:
            theory.tonic_to_pc(req.tonic)
        except ValueError as exc:
            raise GenerationError("tonic_invalid", "Tônica inválida.") from exc
    if req.mode is not None and req.mode not in theory.SCALES:
        raise GenerationError("mode_invalid", "Modo inválido.")
    if req.kit is not None and req.kit not in KITS:
        raise GenerationError("kit_unknown", "Kit desconhecido.")


def generate_beat_boxes(req: GenerationRequest) -> list[dict]:
    """Devolve EXATAMENTE quatro documentos independentes (ou levanta GenerationError)."""
    validate_request(req)
    spec = STYLES[req.style]
    master_seed = req.master_seed if req.master_seed is not None else new_master_seed()
    docs: list[dict] = [None] * BOXES_PER_GENERATION  # type: ignore[list-item]
    attempts = [0] * BOXES_PER_GENERATION
    for round_ in range(6):
        seen: dict[str, int] = {}
        clean = True
        for i, profile in enumerate(PROFILE_ORDER):
            if docs[i] is None:
                docs[i] = _build_box(req, spec, i + 1, profile, derive_seed(master_seed, i + 1, attempts[i]), master_seed)
            h = notes_hash(docs[i])
            if h in seen:  # duas caixas idênticas: nunca aceitável. Refaz a segunda com outra semente derivada.
                attempts[i] += 1
                docs[i] = None  # type: ignore[assignment]
                clean = False
            else:
                seen[h] = i
        if clean:
            break
    else:
        raise GenerationError("boxes_not_distinct", "Não foi possível gerar quatro caixas distintas.")
    for d in docs:
        if len(d["tracks"]) < 4 or sum(len(t["notes"]) for t in d["tracks"]) < 20:
            raise GenerationError("box_empty", "Uma das caixas ficou sem conteúdo musical válido.")
    return docs


def _regen_context(doc: dict, seed: int) -> tuple[Ctx, object, str]:
    spec = STYLES.get(doc["meta"]["style"])
    prog = doc["meta"].get("progression")
    if spec is None or not prog:
        raise GenerationError("not_regenerable", "Esta versão não guarda a harmonia necessária para regenerar.")
    profile = doc["meta"].get("profile") if doc["meta"].get("profile") in PROFILE_PARAMS else "reference"
    chords = [Chord(c["bar"], c["bars"], c["root"], c["quality"]) for c in prog]
    ctx = Ctx(doc["meta"]["style"], profile, seed, doc["tempo"]["bpm"], doc["key"] or {"tonic": "C", "mode": "minor"}, doc["length_bars"], chords, _entry(spec, doc["length_bars"]), regen=1)
    return ctx, spec, profile


def _regen_notes(ctx: Ctx, spec, track: dict, profile: str, bars: int, seed: int) -> list[dict]:  # noqa: ANN001
    role = track["role"]
    if role in spec.builders:
        notes = spec.builders[role](ctx)
    else:
        extra = next((e for e in spec.extras if e["role"] == role), None)
        if extra is None:
            raise GenerationError("not_regenerable", "Faixas personalizadas não podem ser regeneradas.")
        notes = hits(ctx, role, bar_patterns(ctx, role, extra["patterns"]), extra["pitch"], extra["vel"])
    if not notes:
        raise GenerationError("regeneration_empty", "A regeneração não produziu notas; tente outra semente.")
    h_rng = np.random.default_rng([seed & 0xFFFFFFFF, zlib.crc32(b"human"), 1])
    return finish_track(notes, role, track["group"], h_rng, profile, bars)


def regenerate_track(doc: dict, track_id: str, seed: int) -> dict:
    """Refaz SÓ as notas de uma faixa (mesma harmonia/andamento/instrumento/mixer). As demais faixas não mudam."""
    track = find_track(doc, track_id)
    ctx, spec, profile = _regen_context(doc, seed)
    out = clone(doc)
    find_track(out, track_id)["notes"] = _regen_notes(ctx, spec, track, profile, doc["length_bars"], seed)
    return validate_document(out)


def regenerate_group(doc: dict, group: str, seed: int) -> dict:
    """Refaz TODAS as faixas de um grupo (bateria, percussão, baixo, harmonia ou melodia) numa única versão."""
    if group not in ("drums", "percussion", "bass", "harmony", "melody"):
        raise GenerationError("group_invalid", "Grupo inválido.")
    tracks = [t for t in doc["tracks"] if t["group"] == group]
    if not tracks:
        raise GenerationError("group_missing", "Este beat não tem esse grupo.")
    out = clone(doc)
    done = 0
    for t in tracks:
        ctx, spec, profile = _regen_context(doc, (seed ^ zlib.crc32(t["id"].encode())) & 0xFFFFFFFF)
        try:
            find_track(out, t["id"])["notes"] = _regen_notes(ctx, spec, t, profile, doc["length_bars"], (seed ^ zlib.crc32(t["id"].encode())) & 0xFFFFFFFF)
            done += 1
        except GenerationError as exc:
            if exc.code != "not_regenerable":
                raise
    if done == 0:
        raise GenerationError("not_regenerable", "Nenhuma faixa deste grupo pode ser regenerada.")
    return validate_document(out)


def regenerate_box(doc: dict, seed: int, *, keep_tempo_key: bool = True, avoid_hashes: set[str] | None = None) -> dict:
    """Nova composição COMPLETA para a mesma caixa (mesmo estilo, perfil, compassos e instrumentos atuais)."""
    meta = doc["meta"]
    if meta.get("profile") not in PROFILE_ORDER or meta.get("slot") is None or meta.get("style") not in STYLES:
        raise GenerationError("not_regenerable", "Só as caixas geradas (1 a 4) podem ser regeneradas por inteiro.")
    spec = STYLES[meta["style"]]
    instruments = {t["role"]: t["instrument"]["ref"] for t in doc["tracks"] if t["role"] in spec.roles or t["role"].startswith("custom.")}
    req = GenerationRequest(style=meta["style"], bars=doc["length_bars"], kit=None, instruments=instruments,
                            bpm=doc["tempo"]["bpm"] if keep_tempo_key else None, tonic=(doc["key"] or {}).get("tonic") if keep_tempo_key else None, mode=(doc["key"] or {}).get("mode") if keep_tempo_key else None)
    avoid = set(avoid_hashes or ()) | {notes_hash(doc)}
    for attempt in range(6):
        candidate = _build_box(req, spec, meta["slot"], meta["profile"], derive_seed(seed, meta["slot"], attempt), meta.get("master_seed") or seed)
        candidate["meta"]["kit"] = meta.get("kit")
        if notes_hash(candidate) not in avoid:
            return candidate
    raise GenerationError("boxes_not_distinct", "Não foi possível gerar uma versão diferente. Tente novamente.")
