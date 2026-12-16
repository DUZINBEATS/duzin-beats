"""Operações de edição sobre documentos. PURAS: recebem um documento e devolvem um NOVO (o original não muda).

Cada operação devolve (novo_documento, registro_da_operacao) e passa pela validação do formato.
"""
from __future__ import annotations

from typing import Any

from app.music import theory
from app.music.document import GROUPS, ROLE_GROUP, clone, find_track, new_id, validate_document

PITCHED = ("bass", "harmony", "melody")


class OpError(ValueError):
    def __init__(self, code: str, message: str = "") -> None:
        super().__init__(code)
        self.code, self.message = code, message or code


def _done(doc: dict, op: str, args: dict[str, Any], summary: str) -> tuple[dict, dict]:
    return validate_document(doc), {"op": op, "args": args, "summary": summary}


def set_bpm(doc: dict, bpm: float) -> tuple[dict, dict]:
    out = clone(doc)
    out["tempo"]["bpm"] = float(bpm)
    return _done(out, "set_bpm", {"bpm": bpm}, f"BPM → {bpm:g}")


def set_swing(doc: dict, swing: float) -> tuple[dict, dict]:
    out = clone(doc)
    out["tempo"]["swing"] = float(swing)
    return _done(out, "set_swing", {"swing": swing}, f"Swing → {swing:g}")


def transpose(doc: dict, semitones: int, groups: tuple[str, ...] = PITCHED) -> tuple[dict, dict]:
    if not -12 <= semitones <= 12 or any(g not in GROUPS for g in groups):
        raise OpError("transpose_invalid", "Transposição inválida (-12..12).")
    out = clone(doc)
    for t in out["tracks"]:
        if t["group"] in groups and t["group"] in PITCHED:
            for n in t["notes"]:
                n["p"] += semitones
                if not 0 <= n["p"] <= 127:
                    raise OpError("transpose_out_of_range", "A transposição leva notas para fora da faixa MIDI.")
    if out["key"]:
        out["key"]["tonic"] = theory.NOTE_NAMES[(theory.tonic_to_pc(out["key"]["tonic"]) + semitones) % 12]
    for c in out["meta"].get("progression") or []:
        c["root"] += semitones
    return _done(out, "transpose", {"semitones": semitones, "groups": list(groups)}, f"Transposição {semitones:+d} semitons")


def swap_instrument(doc: dict, track_id: str, ref: str) -> tuple[dict, dict]:
    """Troca o instrumento PRESERVANDO notas, mixer, efeitos e arranjo."""
    out = clone(doc)
    find_track(out, track_id)["instrument"] = {"ref": ref, "params": {}}
    return _done(out, "swap_instrument", {"track_id": track_id, "ref": ref}, f"Instrumento da faixa → {ref}")


def set_notes(doc: dict, track_id: str, notes: list[dict]) -> tuple[dict, dict]:
    out = clone(doc)
    find_track(out, track_id)["notes"] = notes
    return _done(out, "set_notes", {"track_id": track_id, "count": len(notes)}, f"Notas editadas ({len(notes)})")


def set_mixer(doc: dict, track_id: str, **fields: Any) -> tuple[dict, dict]:
    allowed = {"volume_db", "pan", "mute", "solo"}
    if not fields or set(fields) - allowed:
        raise OpError("mixer_invalid", "Campos de mixer inválidos.")
    out = clone(doc)
    find_track(out, track_id)["mixer"].update(fields)
    return _done(out, "set_mixer", {"track_id": track_id, **fields}, "Mixer ajustado")


def set_effects(doc: dict, track_id: str, effects: list[dict]) -> tuple[dict, dict]:
    out = clone(doc)
    find_track(out, track_id)["effects"] = effects
    return _done(out, "set_effects", {"track_id": track_id, "count": len(effects)}, "Cadeia de efeitos atualizada")


def set_master(doc: dict, volume_db: float | None = None, effects: list[dict] | None = None) -> tuple[dict, dict]:
    out = clone(doc)
    if volume_db is not None:
        out["master"]["volume_db"] = volume_db
    if effects is not None:
        out["master"]["effects"] = effects
    return _done(out, "set_master", {"volume_db": volume_db, "effects": None if effects is None else len(effects)}, "Master ajustado")


def add_track(doc: dict, role: str, name: str, ref: str, notes: list[dict] | None = None, group: str | None = None) -> tuple[dict, dict]:
    out = clone(doc)
    grp = ROLE_GROUP.get(role) or group
    tid = new_id("trk")
    out["tracks"].append({"id": tid, "name": name, "role": role, "group": grp, "instrument": {"ref": ref, "params": {}}, "notes": notes or [],
                          "mixer": {"volume_db": -8.0, "pan": 0.0, "mute": False, "solo": False}, "effects": []})
    new_doc, op = _done(out, "add_track", {"track_id": tid, "role": role, "ref": ref}, f"Faixa adicionada: {name}")
    return new_doc, op


def remove_track(doc: dict, track_id: str) -> tuple[dict, dict]:
    out = clone(doc)
    find_track(out, track_id)
    if len(out["tracks"]) == 1:
        raise OpError("last_track", "O beat precisa ter ao menos uma faixa.")
    out["tracks"] = [t for t in out["tracks"] if t["id"] != track_id]
    return _done(out, "remove_track", {"track_id": track_id}, "Faixa removida")


def rename(doc: dict, name: str) -> tuple[dict, dict]:
    out = clone(doc)
    out["meta"]["name"] = name[:80]
    return _done(out, "rename", {"name": name[:80]}, "Beat renomeado")


def rename_track(doc: dict, track_id: str, name: str) -> tuple[dict, dict]:
    out = clone(doc)
    find_track(out, track_id)["name"] = name[:40]
    return _done(out, "rename_track", {"track_id": track_id, "name": name[:40]}, "Faixa renomeada")
