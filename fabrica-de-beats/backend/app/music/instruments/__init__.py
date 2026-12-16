"""Catálogo de instrumentos: embutidos (sintetizados), samples do usuário e kits de bateria."""
from __future__ import annotations

from dataclasses import dataclass
from typing import Callable, Protocol

import numpy as np

from app.music.instruments import synth as S
from app.music.instruments.sampler import SampleData, render_sample_voice


@dataclass(frozen=True)
class InstrumentSpec:
    ref: str
    name: str
    category: str
    kind: str  # "drum" | "melodic"
    fn: Callable[[S.Voice], np.ndarray]
    default_pitch: int = 60


def _i(ref, name, category, kind, fn, pitch=60):  # noqa: ANN001, ANN202
    return InstrumentSpec(f"builtin:{ref}", name, category, kind, fn, pitch)


_SPECS = [
    _i("kick.punch", "Kick Punch", "kick", "drum", S.kick_punch, 36), _i("kick.deep", "Kick Profundo", "kick", "drum", S.kick_deep, 36),
    _i("kick.tight", "Kick Seco", "kick", "drum", S.kick_tight, 36), _i("kick.pop", "Kick Pop", "kick", "drum", S.kick_pop, 36),
    _i("snare.crisp", "Snare Crisp", "snare", "drum", S.snare_crisp, 38), _i("snare.tight", "Snare Seca", "snare", "drum", S.snare_tight, 38),
    _i("snare.pop", "Snare Pop", "snare", "drum", S.snare_pop, 38), _i("clap.classic", "Clap Clássico", "clap", "drum", S.clap_classic, 39),
    _i("hat.closed", "Hi-hat Fechado", "hat", "drum", S.hat_closed, 42), _i("hat.open", "Hi-hat Aberto", "hat", "drum", S.hat_open, 46),
    _i("perc.agogo", "Agogô", "perc", "drum", S.perc_agogo, 76), _i("perc.cowbell", "Cowbell", "perc", "drum", S.perc_cowbell, 56),
    _i("perc.rim", "Rimshot", "perc", "drum", S.perc_rim, 37), _i("tamborzao.atabaque", "Tamborzão (atabaque)", "tambor", "drum", S.tamborzao_atabaque, 45),
    _i("pandeiro.classic", "Pandeiro", "pandeiro", "drum", S.pandeiro_classic, 60), _i("tanta.classic", "Tantã", "tanta", "drum", S.tanta_classic, 60),
    _i("surdo.classic", "Surdo", "surdo", "drum", S.surdo_classic, 60), _i("recoreco.scrape", "Reco-reco", "recoreco", "drum", S.recoreco_scrape, 60),
    _i("bass.808", "808 Sub", "bass", "melodic", S.bass_808, 36), _i("bass.808_dist", "808 Saturado", "bass", "melodic", S.bass_808_dist, 36),
    _i("bass.electric", "Baixo Elétrico", "bass", "melodic", S.bass_electric, 40), _i("bass.synth", "Baixo Synth", "bass", "melodic", S.bass_synth, 40),
    _i("piano.keys", "Piano / Teclado", "piano", "melodic", S.piano_keys, 60), _i("pad.warm", "Pad Quente", "pad", "melodic", S.pad_warm, 60),
    _i("pad.dark", "Pad Sombrio", "pad", "melodic", S.pad_dark, 60), _i("lead.saw", "Lead Serra", "lead", "melodic", S.lead_saw, 72),
    _i("lead.pluck", "Pluck", "lead", "melodic", S.lead_pluck, 72), _i("lead.bell", "Sino (bell)", "lead", "melodic", S.lead_bell, 72),
    _i("lead.square", "Lead Quadrado", "lead", "melodic", S.lead_square, 72), _i("guitar.nylon", "Violão (nylon)", "guitar", "melodic", S.guitar_nylon, 52),
    _i("guitar.steel", "Cavaquinho", "guitar", "melodic", S.guitar_steel, 67), _i("guitar.clean", "Guitarra limpa", "guitar", "melodic", S.guitar_clean, 64),
    _i("accordion.reed", "Sanfona", "accordion", "melodic", S.accordion_reed, 60),
]
BUILTIN: dict[str, InstrumentSpec] = {s.ref: s for s in _SPECS}

KITS: dict[str, dict] = {
    "builtin:kit.funk_classic": {"name": "Funk Clássico", "style": "funk", "pieces": {
        "kick": "builtin:kick.punch", "snare": "builtin:snare.crisp", "clap": "builtin:clap.classic", "hat": "builtin:hat.closed",
        "open_hat": "builtin:hat.open", "tambor": "builtin:tamborzao.atabaque", "perc": "builtin:perc.agogo"}},
    "builtin:kit.trap_dark": {"name": "Trap Sombrio", "style": "trap", "pieces": {
        "kick": "builtin:kick.deep", "snare": "builtin:snare.tight", "clap": "builtin:clap.classic", "hat": "builtin:hat.closed",
        "open_hat": "builtin:hat.open", "perc": "builtin:perc.rim"}},
    "builtin:kit.drill_uk": {"name": "Drill UK", "style": "drill", "pieces": {
        "kick": "builtin:kick.tight", "snare": "builtin:snare.tight", "hat": "builtin:hat.closed", "open_hat": "builtin:hat.open",
        "perc": "builtin:perc.rim"}},
    "builtin:kit.pagode_roda": {"name": "Roda de Pagode", "style": "pagode", "pieces": {
        "pandeiro": "builtin:pandeiro.classic", "tanta": "builtin:tanta.classic", "surdo": "builtin:surdo.classic",
        "recoreco": "builtin:recoreco.scrape"}},
    "builtin:kit.sertanejo_pop": {"name": "Sertanejo Pop", "style": "sertanejo", "pieces": {
        "kick": "builtin:kick.pop", "snare": "builtin:snare.pop", "hat": "builtin:hat.closed", "open_hat": "builtin:hat.open"}},
}


class SampleLoader(Protocol):
    def load(self, ref: str) -> SampleData | None: ...


class InstrumentCatalog:
    """Resolve referências de instrumento (`builtin:...` ou `sample:<id>`) e sintetiza/reproduz notas."""

    def __init__(self, samples: SampleLoader | None = None) -> None:
        self._samples = samples
        self._sample_cache: dict[str, SampleData | None] = {}

    def has(self, ref: str) -> bool:
        if ref in BUILTIN:
            return True
        return ref.startswith("sample:") and self._load(ref) is not None

    def _load(self, ref: str) -> SampleData | None:
        if ref not in self._sample_cache:
            self._sample_cache[ref] = self._samples.load(ref) if self._samples else None
        return self._sample_cache[ref]

    def kind(self, ref: str) -> str:
        spec = BUILTIN.get(ref)
        if spec is not None:
            return spec.kind
        sample = self._load(ref) if ref.startswith("sample:") else None
        if sample is None:
            raise KeyError(ref)
        return "melodic" if sample.kind == "melodic" else "drum"

    def render(self, ref: str, voice: S.Voice) -> np.ndarray:
        spec = BUILTIN.get(ref)
        if spec is not None:
            return spec.fn(voice)
        sample = self._load(ref) if ref.startswith("sample:") else None
        if sample is None:
            raise KeyError(ref)
        return render_sample_voice(sample, voice.pitch, voice.dur_s, voice.vel, voice.sr)


def list_builtin() -> list[dict]:
    return [{"ref": s.ref, "name": s.name, "category": s.category, "kind": s.kind, "origin": "builtin", "synthesized": True} for s in _SPECS]


def list_kits() -> list[dict]:
    return [{"ref": ref, "name": k["name"], "style": k["style"], "pieces": dict(k["pieces"]), "origin": "builtin"} for ref, k in KITS.items()]
