"""Formato versionado do Beat Box (`fb.beatbox/1`) com validação rigorosa.

Um documento descreve UMA composição completa e independente: andamento, tonalidade, faixas (cada uma com
instrumento, notas, mixer e cadeia de efeitos), master e partes. É o que o banco guarda por versão.
Documentos são tratados como IMUTÁVEIS: toda edição gera uma cópia nova (ver ops.py).
"""
from __future__ import annotations

import copy
import hashlib
import json
import re
import uuid
from typing import Any

from app.music.fx_specs import EFFECT_SPECS, MASTER_ONLY
from app.music.theory import CHORDS, SCALES, VALID_TONICS

SCHEMA_ID = "fb.beatbox/1"
STYLES = ("funk", "trap", "drill", "pagode", "sertanejo")
PROFILES = ("reference", "commercial", "creative", "experimental")
GROUPS = ("drums", "percussion", "bass", "harmony", "melody")
ROLE_GROUP = {
    "kick": "drums", "snare": "drums", "clap": "drums", "hat": "drums", "open_hat": "drums",
    "tambor": "percussion", "perc": "percussion", "pandeiro": "percussion", "tanta": "percussion",
    "surdo": "percussion", "recoreco": "percussion",
    "bass": "bass",
    "harmony": "harmony", "pad": "harmony", "violao": "harmony", "cavaquinho": "harmony", "teclado": "harmony",
    "melody": "melody", "lead": "melody", "guitarra": "melody", "sanfona": "melody",
}
LIMITS = {"tracks": 32, "notes_per_track": 8000, "bars": (1, 192), "bpm": (40.0, 220.0), "effects": 8, "markers": 64, "parts": 32}
_ID_RE = re.compile(r"^[a-z0-9_]{3,40}$")
_REF_RE = re.compile(r"^(builtin|sample):[A-Za-z0-9_.\-]{1,100}$")
_CUSTOM_ROLE_RE = re.compile(r"^custom\.[a-z0-9_]{1,24}$")
_TOP = {"schema", "meta", "tempo", "key", "length_bars", "tracks", "master", "markers", "parts"}


class DocumentError(ValueError):
    def __init__(self, errors: list[dict[str, str]]) -> None:
        super().__init__("; ".join(f"{e['path']}:{e['code']}" for e in errors[:5]))
        self.errors = errors


def new_id(prefix: str, rng: Any = None) -> str:
    """ID curto. Com `rng` (numpy) é determinístico: a mesma semente gera os mesmos IDs."""
    raw = int(rng.integers(0, 2**40)) if rng is not None else uuid.uuid4().int >> 88
    return f"{prefix}_{raw:010x}"[:40]


def role_group(role: str) -> str | None:
    return ROLE_GROUP.get(role)


def canonical_json(doc: dict) -> str:
    return json.dumps(doc, sort_keys=True, separators=(",", ":"), ensure_ascii=False)


def document_hash(doc: dict) -> str:
    return hashlib.sha256(canonical_json(doc).encode("utf-8")).hexdigest()


def notes_hash(doc: dict) -> str:
    """Hash só do conteúdo musical (faixas, instrumentos e notas): prova independência entre caixas."""
    core = [(t["id"], t["role"], t["instrument"]["ref"], t["notes"]) for t in doc["tracks"]]
    return hashlib.sha256(json.dumps(core, sort_keys=True, separators=(",", ":")).encode()).hexdigest()


def _num(value: Any, lo: float, hi: float, path: str, errors: list, integer: bool = False) -> float | int | None:
    if isinstance(value, bool) or not isinstance(value, (int, float)) or value != value or value in (float("inf"), float("-inf")):
        errors.append({"path": path, "code": "number_required"})
        return None
    if integer and int(value) != value:
        errors.append({"path": path, "code": "integer_required"})
        return None
    if not (lo <= value <= hi):
        errors.append({"path": path, "code": "out_of_range"})
        return None
    return int(value) if integer else float(value)


def _validate_effect(raw: Any, path: str, errors: list) -> dict | None:
    if not isinstance(raw, dict) or set(raw) - {"type", "bypass", "params"}:
        errors.append({"path": path, "code": "effect_invalid"})
        return None
    etype = raw.get("type")
    if etype not in EFFECT_SPECS:
        errors.append({"path": f"{path}.type", "code": "effect_unknown"})
        return None
    params_in = raw.get("params", {})
    if not isinstance(params_in, dict) or set(params_in) - set(EFFECT_SPECS[etype]):
        errors.append({"path": f"{path}.params", "code": "params_invalid"})
        return None
    params: dict[str, Any] = {}
    for name, spec in EFFECT_SPECS[etype].items():
        if name not in params_in:
            params[name] = spec[0] if isinstance(spec[0], str) else spec[2]
        elif isinstance(spec[0], str):
            if params_in[name] not in spec:
                errors.append({"path": f"{path}.params.{name}", "code": "option_invalid"})
            params[name] = params_in[name]
        else:
            value = _num(params_in[name], spec[0], spec[1], f"{path}.params.{name}", errors)
            params[name] = value if value is not None else spec[2]
    return {"type": etype, "bypass": bool(raw.get("bypass", False)), "params": params}


def _validate_mixer(raw: Any, path: str, errors: list) -> dict:
    raw = raw if isinstance(raw, dict) else {}
    if set(raw) - {"volume_db", "pan", "mute", "solo"}:
        errors.append({"path": path, "code": "mixer_invalid"})
    vol = _num(raw.get("volume_db", 0.0), -60.0, 12.0, f"{path}.volume_db", errors)
    pan = _num(raw.get("pan", 0.0), -1.0, 1.0, f"{path}.pan", errors)
    return {"volume_db": vol if vol is not None else 0.0, "pan": pan if pan is not None else 0.0,
            "mute": bool(raw.get("mute", False)), "solo": bool(raw.get("solo", False))}


def validate_document(doc: Any) -> dict:
    """Valida e normaliza. Devolve uma CÓPIA; levanta DocumentError com a lista de problemas."""
    errors: list[dict[str, str]] = []
    if not isinstance(doc, dict) or set(doc) - _TOP:
        raise DocumentError([{"path": "$", "code": "structure_invalid"}])
    if doc.get("schema") != SCHEMA_ID:
        raise DocumentError([{"path": "schema", "code": "schema_unsupported"}])

    meta_in = doc.get("meta") if isinstance(doc.get("meta"), dict) else {}
    meta = {
        "name": str(meta_in.get("name", "Beat Box"))[:80],
        "style": meta_in.get("style"),
        "profile": meta_in.get("profile"),
        "seed": meta_in.get("seed"),
        "master_seed": meta_in.get("master_seed"),
        "slot": meta_in.get("slot"),
        "generator_version": str(meta_in.get("generator_version", ""))[:20],
        "kit": meta_in.get("kit"),
        "combination": meta_in.get("combination"),
        "progression": meta_in.get("progression"),
        "reference": meta_in.get("reference"),
    }
    if meta["style"] not in STYLES:
        errors.append({"path": "meta.style", "code": "style_unknown"})
    if meta["profile"] is not None and meta["profile"] not in PROFILES + ("combined", "custom"):
        errors.append({"path": "meta.profile", "code": "profile_unknown"})
    for k in ("seed", "master_seed"):
        if meta[k] is not None:
            _num(meta[k], 0, 2**63 - 1, f"meta.{k}", errors, integer=True)
    if meta["slot"] is not None:
        _num(meta["slot"], 1, 4, "meta.slot", errors, integer=True)
    if meta["combination"] is not None and len(json.dumps(meta["combination"])) > 20000:
        errors.append({"path": "meta.combination", "code": "too_large"})
    # caixa gerada a partir de uma referência: de onde veio, modo, semelhança medida e por que cada instrumento
    if meta["reference"] is not None and (not isinstance(meta["reference"], dict) or len(json.dumps(meta["reference"], default=str)) > 20000):
        errors.append({"path": "meta.reference", "code": "reference_meta_invalid"})

    prog = meta["progression"]
    if prog is not None:
        ok = isinstance(prog, list) and len(prog) <= 64 and all(
            isinstance(c, dict) and set(c) == {"bar", "bars", "root", "quality"} and c["quality"] in CHORDS
            and all(isinstance(c[k], int) and not isinstance(c[k], bool) for k in ("bar", "bars", "root")) and 0 <= c["root"] <= 127 and c["bars"] >= 1
            for c in prog)
        if not ok:
            errors.append({"path": "meta.progression", "code": "progression_invalid"})

    tempo_in = doc.get("tempo") if isinstance(doc.get("tempo"), dict) else {}
    bpm = _num(tempo_in.get("bpm"), *LIMITS["bpm"], "tempo.bpm", errors)
    if tempo_in.get("time_signature", [4, 4]) != [4, 4]:
        errors.append({"path": "tempo.time_signature", "code": "only_4_4_supported"})
    swing = _num(tempo_in.get("swing", 0.0), 0.0, 0.5, "tempo.swing", errors)

    key = doc.get("key")
    if key is not None:
        if not isinstance(key, dict) or key.get("tonic") not in VALID_TONICS or key.get("mode") not in SCALES:
            errors.append({"path": "key", "code": "key_invalid"})
            key = None
        else:
            key = {"tonic": key["tonic"], "mode": key["mode"]}

    bars = _num(doc.get("length_bars"), *LIMITS["bars"], "length_bars", errors, integer=True)
    length_beats = (bars or 1) * 4

    tracks_in = doc.get("tracks")
    tracks: list[dict] = []
    if not isinstance(tracks_in, list) or not (1 <= len(tracks_in) <= LIMITS["tracks"]):
        errors.append({"path": "tracks", "code": "tracks_count_invalid"})
        tracks_in = []
    seen: set[str] = set()
    for i, t in enumerate(tracks_in):
        p = f"tracks[{i}]"
        if not isinstance(t, dict) or set(t) - {"id", "name", "role", "group", "instrument", "notes", "mixer", "effects", "source"}:
            errors.append({"path": p, "code": "track_invalid"})
            continue
        tid = t.get("id")
        if not isinstance(tid, str) or not _ID_RE.match(tid) or tid in seen:
            errors.append({"path": f"{p}.id", "code": "track_id_invalid"})
            continue
        seen.add(tid)
        role, group = t.get("role"), t.get("group")
        if group not in GROUPS or not isinstance(role, str) or not (role in ROLE_GROUP or _CUSTOM_ROLE_RE.match(role)):
            errors.append({"path": f"{p}.role", "code": "role_invalid"})
            continue
        if role in ROLE_GROUP and ROLE_GROUP[role] != group:
            errors.append({"path": f"{p}.group", "code": "group_mismatch"})
            continue
        inst = t.get("instrument")
        if not isinstance(inst, dict) or set(inst) - {"ref", "params"} or not isinstance(inst.get("ref"), str) or not _REF_RE.match(inst["ref"]):
            errors.append({"path": f"{p}.instrument", "code": "instrument_invalid"})
            continue
        iparams = inst.get("params", {})
        if not isinstance(iparams, dict) or len(json.dumps(iparams)) > 500:
            errors.append({"path": f"{p}.instrument.params", "code": "params_invalid"})
            continue
        notes_in = t.get("notes", [])
        if not isinstance(notes_in, list) or len(notes_in) > LIMITS["notes_per_track"]:
            errors.append({"path": f"{p}.notes", "code": "notes_count_invalid"})
            continue
        notes: list[dict] = []
        for j, n in enumerate(notes_in):
            np_ = f"{p}.notes[{j}]"
            if not isinstance(n, dict) or set(n) - {"s", "d", "p", "v", "sl"}:
                errors.append({"path": np_, "code": "note_invalid"})
                continue
            s = _num(n.get("s"), 0.0, length_beats - 1e-6, f"{np_}.s", errors)
            d = _num(n.get("d"), 0.01, 64.0, f"{np_}.d", errors)
            pitch = _num(n.get("p"), 0, 127, f"{np_}.p", errors, integer=True)
            vel = _num(n.get("v", 100), 1, 127, f"{np_}.v", errors, integer=True)
            if None in (s, d, pitch, vel):
                continue
            note = {"s": round(s, 4), "d": round(d, 4), "p": pitch, "v": vel}
            if n.get("sl"):
                note["sl"] = True
            notes.append(note)
        notes.sort(key=lambda x: (x["s"], x["p"]))
        effects_in = t.get("effects", [])
        if not isinstance(effects_in, list) or len(effects_in) > LIMITS["effects"]:
            errors.append({"path": f"{p}.effects", "code": "effects_count_invalid"})
            effects_in = []
        effects = [e for e in (_validate_effect(x, f"{p}.effects[{k}]", errors) for k, x in enumerate(effects_in)) if e]
        for k, e in enumerate(effects):
            if e["type"] in MASTER_ONLY:
                errors.append({"path": f"{p}.effects[{k}].type", "code": "effect_master_only"})
        effects = [e for e in effects if e["type"] not in MASTER_ONLY]
        track = {"id": tid, "name": str(t.get("name", role))[:40], "role": role, "group": group,
                 "instrument": {"ref": inst["ref"], "params": iparams}, "notes": notes,
                 "mixer": _validate_mixer(t.get("mixer"), f"{p}.mixer", errors), "effects": effects}
        if t.get("source") is not None:
            if not isinstance(t["source"], dict) or len(json.dumps(t["source"])) > 600:
                errors.append({"path": f"{p}.source", "code": "source_invalid"})
            else:
                track["source"] = t["source"]
        tracks.append(track)

    master_in = doc.get("master") if isinstance(doc.get("master"), dict) else {}
    mvol = _num(master_in.get("volume_db", 0.0), -60.0, 6.0, "master.volume_db", errors)
    m_fx_in = master_in.get("effects", [])
    if not isinstance(m_fx_in, list) or len(m_fx_in) > LIMITS["effects"]:
        errors.append({"path": "master.effects", "code": "effects_count_invalid"})
        m_fx_in = []
    master = {"volume_db": mvol if mvol is not None else 0.0,
              "effects": [e for e in (_validate_effect(x, f"master.effects[{k}]", errors) for k, x in enumerate(m_fx_in)) if e]}
    if sum(1 for e in master["effects"] if e["type"] == "limiter") > 1:
        errors.append({"path": "master.effects", "code": "limiter_duplicated"})

    markers, parts = [], []
    for k, m in enumerate((doc.get("markers") or [])[: LIMITS["markers"]]):
        if isinstance(m, dict) and isinstance(m.get("name"), str):
            beat = _num(m.get("beat"), 0.0, length_beats, f"markers[{k}].beat", errors)
            if beat is not None:
                markers.append({"beat": round(beat, 4), "name": m["name"][:40]})
    for k, part in enumerate((doc.get("parts") or [])[: LIMITS["parts"]]):
        if isinstance(part, dict) and isinstance(part.get("name"), str):
            # mesmo teto de compassos do documento (músicas inteiras de referência passam de 64 compassos)
            sb = _num(part.get("start_bar"), 0, LIMITS["bars"][1] - 1, f"parts[{k}].start_bar", errors, integer=True)
            lb = _num(part.get("length_bars"), 1, LIMITS["bars"][1], f"parts[{k}].length_bars", errors, integer=True)
            if sb is not None and lb is not None:
                parts.append({"name": part["name"][:40], "start_bar": sb, "length_bars": lb})

    if errors:
        raise DocumentError(errors)
    return {"schema": SCHEMA_ID, "meta": meta, "tempo": {"bpm": round(bpm, 3), "time_signature": [4, 4], "swing": swing or 0.0},
            "key": key, "length_bars": bars, "tracks": tracks, "master": master, "markers": markers, "parts": parts}


def clone(doc: dict) -> dict:
    return copy.deepcopy(doc)


def find_track(doc: dict, track_id: str) -> dict:
    for t in doc["tracks"]:
        if t["id"] == track_id:
            return t
    raise KeyError(track_id)


def used_instruments(doc: dict) -> list[dict]:
    """Canais que o Mixer deve mostrar: somente faixas existentes no beat."""
    return [{"track_id": t["id"], "name": t["name"], "role": t["role"], "group": t["group"], "instrument": t["instrument"]["ref"]} for t in doc["tracks"]]
