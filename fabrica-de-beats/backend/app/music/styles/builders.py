"""Definição dos cinco estilos (Funk, Trap, Drill, Pagode, Sertanejo): dados musicais + construtores por papel.

Os padrões abaixo são aproximações PROGRAMÁTICAS das levadas características de cada gênero. Eles precisam
de revisão musical do proprietário/produtores; por isso ficam em dados (fáceis de editar), não escondidos em código.
"""
from __future__ import annotations

from dataclasses import dataclass, field
from typing import Callable

from app.music.styles.common import (Ctx, add_rolls, bar_patterns, hits, make_bass, make_comp, make_melody, make_pad, note)

Builder = Callable[[Ctx], list[dict]]
PROFILE_ORDER = ("reference", "commercial", "creative", "experimental")


@dataclass(frozen=True)
class StyleSpec:
    key: str
    label: str
    bpm: tuple[int, int, int]  # mín, máx, típico
    keys: list[tuple[str, str]]
    progressions: dict[str, list[list[tuple[int, str]]]]  # por modo
    chord_bars: int
    roles: list[str]
    names: dict[str, str]
    instruments: dict[str, str]
    builders: dict[str, Builder]
    mix: dict[str, tuple[float, float]]  # (volume_db, pan)
    fx: dict[str, list[dict]] = field(default_factory=dict)
    variants: dict[str, list[str]] = field(default_factory=dict)  # timbre por perfil (referência, comercial, criativa, experimental)
    late_roles: frozenset[str] = frozenset()
    swing: float = 0.0
    extras: list[dict] = field(default_factory=list)


def _drum(role: str, patterns: list[str], pitch, vel: float, dur: float = 1.0, fill: str | None = None) -> Builder:  # noqa: ANN001
    return lambda ctx: hits(ctx, role, bar_patterns(ctx, role, patterns, fill), pitch, vel, dur)


def _fx(kind: str, **params) -> dict:  # noqa: ANN003
    return {"type": kind, "bypass": False, "params": params}


# ======================================================================================= FUNK
def _funk() -> StyleSpec:
    tambor_pitch = lambda step, ch: {"X": 45, "x": 47, "o": 52}[ch]  # noqa: E731
    agogo_pitch = lambda step, ch: 76 if (step // 2) % 2 == 0 else 80  # noqa: E731
    rhythms = ["x.x.x...x.x.x...x...x.x.x.......", "x..x..x.x..x..x.x.x...x........."]
    return StyleSpec(
        "funk", "Funk", (122, 140, 130),
        [("G", "minor"), ("F#", "minor"), ("A", "minor"), ("C", "minor"), ("D", "minor"), ("F", "minor"), ("E", "minor")],
        {"minor": [[(1, "min"), (6, "maj"), (3, "maj"), (7, "maj")], [(1, "min"), (4, "min"), (1, "min"), (5, "maj")], [(1, "min"), (7, "maj"), (6, "maj"), (5, "maj")]],
         "major": [[(1, "maj"), (4, "maj"), (5, "maj"), (4, "maj")]]},
        1, ["kick", "snare", "clap", "hat", "open_hat", "tambor", "perc", "bass", "melody", "harmony"],
        {"kick": "Kick", "snare": "Caixa", "clap": "Clap", "hat": "Hi-hat", "open_hat": "Hi-hat aberto", "tambor": "Tamborzão", "perc": "Agogô", "bass": "Sub / 808", "melody": "Melodia", "harmony": "Pad"},
        {"kick": "builtin:kick.punch", "snare": "builtin:snare.crisp", "clap": "builtin:clap.classic", "hat": "builtin:hat.closed", "open_hat": "builtin:hat.open",
         "tambor": "builtin:tamborzao.atabaque", "perc": "builtin:perc.agogo", "bass": "builtin:bass.synth", "melody": "builtin:lead.square", "harmony": "builtin:pad.warm"},
        {
            "kick": _drum("kick", ["x..x..x...x..x..", "x.....x.x.....x.", "x..x......x..x.x", "x.x...x...x..x.."], 36, 112),
            "snare": _drum("snare", ["....x.......x...", "....x..o....x..x"], 38, 96, fill="....x...x.x.xxxx"),
            "clap": _drum("clap", ["....x.......x...", "....X.......X..o"], 39, 100),
            "hat": _drum("hat", ["x.x.x.x.x.x.x.x.", "xoxoxoxoxoxoxoxo"], 42, 84),
            "open_hat": _drum("open_hat", ["..o...o...o...o.", "......x.......x."], 46, 90),
            "tambor": _drum("tambor", ["X..x..X..x..X.x.", "X..x..x..x..X.xx"], tambor_pitch, 100),
            "perc": _drum("perc", [".x..x..x.x..x...", "..x...x...x...x."], agogo_pitch, 78),
            "bass": lambda ctx: make_bass(ctx, "bass", ["x.......x.x.....", "x..x....x.x...x.", "x.....x.x......."], 28, 43, 0.15),
            "melody": lambda ctx: make_melody(ctx, "melody", "pentatonic_minor" if ctx.mode != "major" else "pentatonic_major", 67, 86, rhythms, 90),
            "harmony": lambda ctx: make_pad(ctx, "harmony", 48, 72, 3, 58),
        },
        {"kick": (-6, 0), "snare": (-4, 0), "clap": (-4, 0.1), "hat": (-10, 0.25), "open_hat": (-12, -0.25), "tambor": (-8, -0.15), "perc": (-11, 0.3), "bass": (-9, 0), "melody": (-7, 0.1), "harmony": (-14, 0)},
        {"snare": [_fx("reverb", mix=0.10, decay_s=0.6)], "clap": [_fx("reverb", mix=0.18, decay_s=0.8)], "melody": [_fx("delay", time_beats=0.375, feedback=0.3, mix=0.18), _fx("reverb", mix=0.14, decay_s=1.2)],
         "harmony": [_fx("reverb", mix=0.3, decay_s=2.0), _fx("filter", mode="lowpass", cutoff_hz=5000)], "bass": [_fx("saturation", drive_db=5, mix=0.5)]},
        {"melody": ["builtin:lead.square", "builtin:lead.pluck", "builtin:lead.saw", "builtin:lead.bell"], "bass": ["builtin:bass.synth", "builtin:bass.808", "builtin:bass.808_dist", "builtin:bass.808_dist"]},
        frozenset({"melody", "harmony"}), 0.0,
        [{"role": "custom.cowbell", "name": "Cowbell", "ref": "builtin:perc.cowbell", "patterns": ["..x...x...x...x.", ".x..x..x.x..x..."], "pitch": 56, "vel": 66, "pan": 0.3}],
    )


# ======================================================================================= TRAP
def _trap() -> StyleSpec:
    rhythms = ["x...x.x.x...x...x.......x.x.....", "x.......x.x.....x...x.x.x......."]
    return StyleSpec(
        "trap", "Trap", (130, 160, 140),
        [("C", "minor"), ("D", "minor"), ("F", "minor"), ("G", "minor"), ("A", "minor"), ("C#", "minor"), ("F#", "minor")],
        {"minor": [[(1, "min"), (6, "maj"), (3, "maj"), (7, "maj")], [(1, "min"), (7, "maj"), (6, "maj"), (7, "maj")], [(1, "min"), (4, "min"), (6, "maj"), (5, "maj")]],
         "major": [[(1, "maj"), (5, "maj"), (6, "min"), (4, "maj")]]},
        2, ["kick", "snare", "clap", "hat", "open_hat", "perc", "bass", "melody", "harmony"],
        {"kick": "Kick", "snare": "Caixa", "clap": "Clap", "hat": "Hi-hat", "open_hat": "Hi-hat aberto", "perc": "Rimshot", "bass": "808", "melody": "Lead", "harmony": "Pad"},
        {"kick": "builtin:kick.deep", "snare": "builtin:snare.tight", "clap": "builtin:clap.classic", "hat": "builtin:hat.closed", "open_hat": "builtin:hat.open",
         "perc": "builtin:perc.rim", "bass": "builtin:bass.808_dist", "melody": "builtin:lead.pluck", "harmony": "builtin:pad.dark"},
        {
            "kick": _drum("kick", ["x.....x...x.....", "x......x..x.....", "x...x.....x..x..", "x.....x.x.....x."], 36, 112),
            "snare": _drum("snare", ["........x.......", "........x......o"], 38, 92),
            "clap": _drum("clap", ["........x.......", "........X......."], 39, 100),
            "hat": lambda ctx: add_rolls(ctx, "hat", hits(ctx, "hat", bar_patterns(ctx, "hat", ["x.x.x.x.x.x.x.x.", "x.xxx.x.x.xxx.x.", "xxxxxxxxxxxxxxxx"]), 42, 82), 42, 86),
            "open_hat": _drum("open_hat", ["......x.......x.", "..........x....."], 46, 88),
            "perc": _drum("perc", ["....x.......x...", "..x......x.....x"], 37, 70),
            "bass": lambda ctx: make_bass(ctx, "bass", ["x.......x.x.....", "x....x..x.....x.", "x.......x...x..."], 24, 40, 0.35),
            "melody": lambda ctx: make_melody(ctx, "melody", "pentatonic_minor" if ctx.mode != "major" else "major", 72, 91, rhythms, 88),
            "harmony": lambda ctx: make_pad(ctx, "harmony", 48, 72, 4, 56),
        },
        {"kick": (-7, 0), "snare": (-5, 0), "clap": (-5, 0.05), "hat": (-11, 0.2), "open_hat": (-13, -0.2), "perc": (-12, -0.3), "bass": (-9, 0), "melody": (-8, 0.1), "harmony": (-15, 0)},
        {"snare": [_fx("reverb", mix=0.14, decay_s=0.9)], "clap": [_fx("reverb", mix=0.22, decay_s=1.0)], "melody": [_fx("delay", time_beats=0.5, feedback=0.4, mix=0.22), _fx("reverb", mix=0.2, decay_s=1.6)],
         "harmony": [_fx("reverb", mix=0.35, decay_s=2.4), _fx("filter", mode="lowpass", cutoff_hz=4200)], "bass": [_fx("compressor", threshold_db=-14, ratio=3.0)]},
        {"melody": ["builtin:lead.pluck", "builtin:lead.bell", "builtin:lead.saw", "builtin:lead.bell"], "bass": ["builtin:bass.808_dist", "builtin:bass.808", "builtin:bass.808_dist", "builtin:bass.808_dist"]},
        frozenset({"melody", "harmony"}), 0.0,
        [{"role": "custom.agogo", "name": "Agogô", "ref": "builtin:perc.agogo", "patterns": ["....x.......x...", "..x.....x.....x."], "pitch": 80, "vel": 58, "pan": -0.3}],
    )


# ======================================================================================= DRILL
def _drill() -> StyleSpec:
    rhythms = ["x..x..x.x.......x..x..x.x.......", "x.....x.x.x.....x.......x.x....."]
    return StyleSpec(
        "drill", "Drill", (138, 146, 142),
        [("F#", "minor"), ("G", "minor"), ("A", "minor"), ("C#", "minor"), ("D#", "phrygian"), ("B", "phrygian"), ("E", "phrygian")],
        {"minor": [[(1, "min"), (6, "maj"), (7, "maj"), (1, "min")], [(1, "min"), (4, "min"), (6, "maj"), (5, "maj")]],
         "phrygian": [[(1, "min"), (2, "maj"), (1, "min"), (7, "maj")], [(1, "min"), (2, "maj"), (7, "maj"), (1, "min")]]},
        2, ["kick", "snare", "hat", "open_hat", "perc", "bass", "melody", "harmony"],
        {"kick": "Kick", "snare": "Caixa", "hat": "Hi-hat", "open_hat": "Hi-hat aberto", "perc": "Rimshot", "bass": "808 (slide)", "melody": "Melodia", "harmony": "Pad sombrio"},
        {"kick": "builtin:kick.tight", "snare": "builtin:snare.tight", "hat": "builtin:hat.closed", "open_hat": "builtin:hat.open", "perc": "builtin:perc.rim",
         "bass": "builtin:bass.808", "melody": "builtin:piano.keys", "harmony": "builtin:pad.dark"},
        {
            "kick": _drum("kick", ["x.....x..x......", "x.......x.x.....", "x..x....x.......", "x.....x...x..x.."], 36, 112),
            "snare": _drum("snare", ["........x.......", "........x.....o."], 38, 96),
            "hat": lambda ctx: add_rolls(ctx, "hat", hits(ctx, "hat", bar_patterns(ctx, "hat", ["x.xxx.xxx.xxx.x.", "x.x.xxx.x.x.xxx.", "x.x.x.x.x.x.xxxx"]), 42, 80), 42, 84),
            "open_hat": _drum("open_hat", ["..........x.....", "......x........."], 46, 86),
            "perc": _drum("perc", ["..x......x....x.", "......x......x.."], 37, 66),
            "bass": lambda ctx: make_bass(ctx, "bass", ["x.....x..x......", "x.......x..x....", "x..x....x.......", "x.....x.x......x"], 25, 40, 0.65),
            "melody": lambda ctx: make_melody(ctx, "melody", "phrygian" if ctx.mode == "phrygian" else "harmonic_minor", 66, 88, rhythms, 86),
            "harmony": lambda ctx: make_pad(ctx, "harmony", 48, 72, 4, 52),
        },
        {"kick": (-7, 0), "snare": (-4, 0), "hat": (-11, 0.2), "open_hat": (-13, -0.2), "perc": (-12, -0.3), "bass": (-8, 0), "melody": (-6, 0.1), "harmony": (-15, 0)},
        {"snare": [_fx("reverb", mix=0.12, decay_s=0.8)], "melody": [_fx("delay", time_beats=0.75, feedback=0.35, mix=0.2), _fx("reverb", mix=0.25, decay_s=2.0)],
         "harmony": [_fx("reverb", mix=0.4, decay_s=2.8), _fx("filter", mode="lowpass", cutoff_hz=3800)], "bass": [_fx("compressor", threshold_db=-14, ratio=3.0)]},
        {"melody": ["builtin:piano.keys", "builtin:lead.bell", "builtin:lead.pluck", "builtin:lead.bell"], "kick": ["builtin:kick.tight", "builtin:kick.tight", "builtin:kick.deep", "builtin:kick.deep"]},
        frozenset({"melody", "harmony"}), 0.0,
        [{"role": "custom.cowbell", "name": "Cowbell", "ref": "builtin:perc.cowbell", "patterns": ["....x.......x...", "......x.....x..."], "pitch": 56, "vel": 52, "pan": 0.3}],
    )


# ======================================================================================= PAGODE
def _surdo(ctx: Ctx) -> list[dict]:
    rng = ctx.rng("surdo")
    out = []
    for bar in range(ctx.bars):
        for step, pitch, vel in ((0, 61, 84), (4, 60, 112), (8, 61, 84), (12, 60, 112)):
            if bar > 0 and step == 8 and rng.random() < ctx.prof["variation"] * 0.4:
                continue
            out.append(note(bar, step, 3, pitch, vel + int(rng.integers(-4, 5))))
        if rng.random() < ctx.prof["syncopation"] * 0.6:
            out.append(note(bar, 14, 1.5, 60, 88))
    return out


def _pandeiro(ctx: Ctx) -> list[dict]:
    rng = ctx.rng("pandeiro")
    art, vels = (61, 60, 62, 60), (105, 58, 92, 62)
    out = []
    for bar in range(ctx.bars):
        for step in range(16):
            k = step % 4
            if k in (1, 3) and rng.random() > ctx.prof["density"] * 0.85 + 0.1:
                continue
            pitch = art[k] if not (rng.random() < ctx.prof["variation"] * 0.15) else 62
            out.append(note(bar, step, 1, pitch, vels[k] + int(rng.integers(-5, 6))))
    return out


def _pagode() -> StyleSpec:
    rhythms = ["x.x.x...x.x.x...x..x.x..x.......", "x...x.x.x...x...x.x...x........."]
    tanta_pitch = lambda step, ch: 60 if ch == "X" else 61  # noqa: E731
    return StyleSpec(
        "pagode", "Pagode", (90, 106, 98),
        [("C", "major"), ("G", "major"), ("D", "major"), ("A", "major"), ("F", "major"), ("E", "major"), ("A", "minor"), ("D", "minor")],
        {"major": [[(1, "maj7"), (6, "min7"), (2, "min7"), (5, "dom7")], [(1, "maj7"), (4, "maj7"), (5, "dom7"), (1, "maj7")], [(2, "min7"), (5, "dom7"), (1, "maj7"), (6, "dom7")]],
         "minor": [[(1, "min7"), (4, "min7"), (5, "dom7"), (1, "min7")], [(2, "m7b5"), (5, "dom7"), (1, "min7"), (6, "maj7")]]},
        1, ["pandeiro", "tanta", "surdo", "recoreco", "cavaquinho", "violao", "bass", "melody"],
        {"pandeiro": "Pandeiro", "tanta": "Tantã", "surdo": "Surdo", "recoreco": "Reco-reco", "cavaquinho": "Cavaquinho", "violao": "Violão", "bass": "Baixo", "melody": "Melodia"},
        {"pandeiro": "builtin:pandeiro.classic", "tanta": "builtin:tanta.classic", "surdo": "builtin:surdo.classic", "recoreco": "builtin:recoreco.scrape",
         "cavaquinho": "builtin:guitar.steel", "violao": "builtin:guitar.nylon", "bass": "builtin:bass.electric", "melody": "builtin:piano.keys"},
        {
            "pandeiro": _pandeiro, "surdo": _surdo,
            "tanta": _drum("tanta", ["X..x..X.x..X..x.", ".x..X..x.X..x..x"], tanta_pitch, 98, 2.0),
            "recoreco": _drum("recoreco", ["X.x.x.x.X.x.x.x.", "x.x.x.x.x.x.x.x.", "XxxxXxxxXxxxXxxx"], 60, 74),
            "cavaquinho": lambda ctx: make_comp(ctx, "cavaquinho", ["x.xxo.xxx.xxo.xx", "X.xxo.xxX.xxo.xx"], 62, 86, 4, 80, 0.010, 1.0),
            "violao": lambda ctx: make_comp(ctx, "violao", ["B...c.c.B...c.c.", "B..cB.c.B..cB.c."], 52, 72, 3, 82, 0.014, 1.6),
            "bass": lambda ctx: make_bass(ctx, "bass", ["x.....x.x.....x.", "x..x..x.x..x..x."], 33, 48, 0.0),
            "melody": lambda ctx: make_melody(ctx, "melody", ctx.mode if ctx.mode in ("major", "minor") else "major", 69, 88, rhythms, 88),
        },
        {"pandeiro": (-6, 0.3), "tanta": (-8, -0.2), "surdo": (-9, 0), "recoreco": (-11, 0.35), "cavaquinho": (-6, 0.3), "violao": (-5, -0.3), "bass": (-10, 0), "melody": (-6, 0.05)},
        {"cavaquinho": [_fx("reverb", mix=0.1, decay_s=0.8)], "violao": [_fx("reverb", mix=0.1, decay_s=0.9)], "melody": [_fx("reverb", mix=0.18, decay_s=1.3)]},
        {"melody": ["builtin:piano.keys", "builtin:guitar.steel", "builtin:lead.bell", "builtin:accordion.reed"]},
        frozenset({"melody"}), 0.12,
        [{"role": "custom.agogo", "name": "Agogô", "ref": "builtin:perc.agogo", "patterns": ["x..x..x.x..x..x."], "pitch": 76, "vel": 66, "pan": 0.35}],
    )


# ======================================================================================= SERTANEJO
def _sertanejo() -> StyleSpec:
    rhythms = ["x.x.x...x.x.....x..x.x.x.......", "x...x.x.x...x...x.x...x........."]
    return StyleSpec(
        "sertanejo", "Sertanejo", (92, 126, 104),
        [("G", "major"), ("D", "major"), ("A", "major"), ("C", "major"), ("E", "major"), ("F", "major"), ("E", "minor")],
        {"major": [[(1, "maj"), (5, "maj"), (6, "min"), (4, "maj")], [(1, "maj"), (4, "maj"), (5, "maj"), (4, "maj")], [(1, "maj"), (6, "min"), (4, "maj"), (5, "maj")]],
         "minor": [[(1, "min"), (6, "maj"), (3, "maj"), (7, "maj")]]},
        1, ["kick", "snare", "hat", "bass", "violao", "guitarra", "sanfona", "teclado"],
        {"kick": "Kick", "snare": "Caixa", "hat": "Hi-hat", "bass": "Baixo", "violao": "Violão", "guitarra": "Guitarra", "sanfona": "Sanfona", "teclado": "Teclado"},
        {"kick": "builtin:kick.pop", "snare": "builtin:snare.pop", "hat": "builtin:hat.closed", "bass": "builtin:bass.electric", "violao": "builtin:guitar.nylon",
         "guitarra": "builtin:guitar.clean", "sanfona": "builtin:accordion.reed", "teclado": "builtin:piano.keys"},
        {
            "kick": _drum("kick", ["x.......x.x.....", "x...x...x...x...", "x.......x......."], 36, 108),
            "snare": _drum("snare", ["....x.......x...", "....x.......x..o"], 38, 94, fill="....x.......xxxx"),
            "hat": _drum("hat", ["x.x.x.x.x.x.x.x.", "xoxoxoxoxoxoxoxo"], 42, 80),
            "bass": lambda ctx: make_bass(ctx, "bass", ["x.......x.......", "x.....x.x.....x.", "x...x...x...x..."], 33, 47, 0.0),
            "violao": lambda ctx: make_comp(ctx, "violao", ["x..xx.x.x..xx.x.", "x..x..xxx..x..xx"], 52, 76, 4, 84, 0.014, 1.8),
            "guitarra": lambda ctx: make_melody(ctx, "guitarra", ctx.mode if ctx.mode in ("major", "minor") else "major", 64, 88, rhythms, 90, third_above=True),
            "sanfona": lambda ctx: make_comp(ctx, "sanfona", ["x...............", "x.......x......."], 55, 79, 3, 76, 0.004, 7.5),
            "teclado": lambda ctx: make_comp(ctx, "teclado", ["x.....x.x.....x."], 48, 72, 3, 70, 0.006, 3.0),
        },
        {"kick": (-7, 0), "snare": (-4, 0), "hat": (-10, 0.2), "bass": (-10, 0), "violao": (-5, -0.3), "guitarra": (-6, 0.2), "sanfona": (-8, 0.3), "teclado": (-10, -0.15)},
        {"snare": [_fx("reverb", mix=0.1, decay_s=0.7)], "guitarra": [_fx("delay", time_beats=0.5, feedback=0.25, mix=0.15), _fx("reverb", mix=0.15, decay_s=1.2)],
         "sanfona": [_fx("reverb", mix=0.2, decay_s=1.4)], "violao": [_fx("reverb", mix=0.08, decay_s=0.8)]},
        {"guitarra": ["builtin:guitar.clean", "builtin:guitar.clean", "builtin:lead.saw", "builtin:accordion.reed"]},
        frozenset({"guitarra", "sanfona", "teclado"}), 0.05,
        [{"role": "custom.rim", "name": "Rimshot", "ref": "builtin:perc.rim", "patterns": ["....x.......x..."], "pitch": 37, "vel": 58, "pan": 0.2}],
    )


STYLES: dict[str, StyleSpec] = {s.key: s for s in (_funk(), _trap(), _drill(), _pagode(), _sertanejo())}
