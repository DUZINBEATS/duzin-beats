"""Bancada de combinação NÃO destrutiva: monta um beat novo a partir de partes de outros beats.

Os documentos de origem nunca são alterados. Cada faixa copiada recebe novo ID e guarda `source`
(caixa, versão e faixa de origem). Andamento e tonalidade são sincronizados; faixas melódicas são
transpostas quando as tonalidades não são compatíveis (mesma, ou relativas maior/menor).
"""
from __future__ import annotations

from dataclasses import dataclass

from app.music import theory
from app.music.document import GROUPS, clone, new_id, validate_document
from app.music.generation import GENERATOR_VERSION, MASTER_FX

PITCHED = ("bass", "harmony", "melody")


class CombineError(ValueError):
    def __init__(self, code: str, message: str = "") -> None:
        super().__init__(code)
        self.code, self.message = code, message or code


@dataclass
class Source:
    box_id: str
    version: int
    doc: dict
    groups: tuple[str, ...]
    track_ids: tuple[str, ...] | None = None
    volume_db: float = 0.0  # ajuste de volume aplicado a todas as faixas copiadas desta origem
    instruments: dict[str, str] | None = None  # troca de instrumento por faixa de ORIGEM (id da faixa -> ref)


def _tile(notes: list[dict], src_beats: float, dst_beats: float) -> list[dict]:
    out, offset = [], 0.0
    while offset < dst_beats - 1e-9:
        for n in notes:
            s = n["s"] + offset
            if s < dst_beats - 1e-6:
                out.append({**n, "s": round(s, 4)})
        offset += src_beats
    return out


def preview_compatibility(base: dict, other: dict) -> dict:
    return theory.key_compatibility(base.get("key"), other.get("key"))


def combine(sources: list[Source], *, name: str, target_bpm: float | None = None, target_key: dict | None = None, base_index: int = 0) -> tuple[dict, dict]:
    if not sources:
        raise CombineError("no_sources", "Escolha ao menos uma parte.")
    requested = [g for s in sources for g in s.groups]
    if any(g not in GROUPS for g in requested):
        raise CombineError("group_invalid", "Grupo inválido.")
    if len(requested) != len(set(requested)):
        raise CombineError("group_duplicate", "Cada grupo (bateria, baixo, melodia...) só pode vir de uma caixa.")
    base = sources[base_index].doc
    bpm = float(target_bpm or base["tempo"]["bpm"])
    key = target_key or base.get("key")
    length_bars = max(s.doc["length_bars"] for s in sources)
    tracks: list[dict] = []
    report: list[dict] = []
    swaps = 0
    progression = None
    for src in sources:
        compat = theory.key_compatibility(src.doc.get("key"), key)
        shift = 0 if compat["compatible"] else compat["semitone_shift"]
        report.append({"box": src.box_id, "version": src.version, "groups": list(src.groups), "key": src.doc.get("key"), "compatibility": compat, "semitone_shift": shift, "volume_db": src.volume_db})
        for t in src.doc["tracks"]:
            if t["group"] not in src.groups or (src.track_ids is not None and t["id"] not in src.track_ids):
                continue
            c = clone(t)
            c["source"] = {"box": src.box_id, "version": src.version, "track": t["id"]}
            c["id"] = new_id("trk")
            c["mixer"]["mute"], c["mixer"]["solo"] = False, False  # uma combinação traz as partes AUDÍVEIS
            if src.volume_db:
                c["mixer"]["volume_db"] = max(-60.0, min(12.0, c["mixer"]["volume_db"] + src.volume_db))
            if src.instruments and t["id"] in src.instruments:
                c["instrument"] = {"ref": src.instruments[t["id"]], "params": {}}
                swaps += 1
            if shift and c["group"] in PITCHED:
                for n in c["notes"]:
                    n["p"] = max(0, min(127, n["p"] + shift))
            if src.doc["length_bars"] != length_bars:
                c["notes"] = _tile(c["notes"], src.doc["length_bars"] * 4.0, length_bars * 4.0)
            tracks.append(c)
        if progression is None and any(g in ("bass", "harmony") for g in src.groups) and src.doc["meta"].get("progression"):
            progression = [{**p, "root": p["root"] + shift} for p in src.doc["meta"]["progression"]]
    if not tracks:
        raise CombineError("empty_selection", "Nenhuma faixa encontrada nos grupos escolhidos.")
    doc = {
        "schema": "fb.beatbox/1",
        "meta": {"name": name[:80], "style": base["meta"]["style"], "profile": "combined", "seed": None, "master_seed": None, "slot": None,
                 "generator_version": GENERATOR_VERSION, "kit": None, "progression": progression or base["meta"].get("progression"),
                 "combination": {"sources": [{"box": s.box_id, "version": s.version, "groups": list(s.groups)} for s in sources], "target_bpm": bpm, "target_key": key, "report": report}},
        "tempo": {"bpm": bpm, "time_signature": [4, 4], "swing": base["tempo"].get("swing", 0.0)}, "key": key, "length_bars": length_bars, "tracks": tracks,
        "master": clone(base["master"]) if base.get("master") else {"volume_db": 0.0, "effects": clone(MASTER_FX)}, "markers": [], "parts": [],
    }
    return validate_document(doc), {"op": "combine", "args": {"sources": doc["meta"]["combination"]["sources"]}, "summary": f"Combinação de {len(sources)} caixa(s)", "report": report, "instrument_swaps": swaps}
