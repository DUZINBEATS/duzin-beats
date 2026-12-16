"""Ferramentas comuns de composição: contexto, padrões de bateria, acordes, baixos e melodias."""
from __future__ import annotations

import zlib
from dataclasses import dataclass, field

import numpy as np

from app.music import theory

STEP = 0.25  # um passo = semicolcheia (1/16 de compasso 4/4)

PROFILE_PARAMS: dict[str, dict] = {
    "reference": {"label": "Referência", "variation": 0.12, "syncopation": 0.10, "density": 1.00, "fills": 0.20, "complexity": 0.25, "melody_density": 0.55, "extra_roles": 0.15, "roll": 0.25, "odd": 0.0},
    "commercial": {"label": "Comercial", "variation": 0.08, "syncopation": 0.05, "density": 0.85, "fills": 0.12, "complexity": 0.10, "melody_density": 0.45, "extra_roles": 0.05, "roll": 0.18, "odd": 0.0},
    "creative": {"label": "Criativa", "variation": 0.40, "syncopation": 0.45, "density": 1.15, "fills": 0.45, "complexity": 0.65, "melody_density": 0.70, "extra_roles": 0.60, "roll": 0.50, "odd": 0.12},
    "experimental": {"label": "Experimental", "variation": 0.75, "syncopation": 0.80, "density": 1.30, "fills": 0.70, "complexity": 1.00, "melody_density": 0.85, "extra_roles": 0.95, "roll": 0.85, "odd": 0.45},
}


@dataclass
class Chord:
    bar: int
    bars: int
    root: int  # MIDI da fundamental (oitava 2: 36..47)
    quality: str

    @property
    def pcs(self) -> list[int]:
        return [(self.root + iv) % 12 for iv in theory.CHORDS[self.quality]]

    def as_dict(self) -> dict:
        return {"bar": self.bar, "bars": self.bars, "root": self.root, "quality": self.quality}


@dataclass
class Ctx:
    style: str
    profile: str
    seed: int
    bpm: float
    key: dict
    bars: int
    chords: list[Chord]
    entry: dict[str, int] = field(default_factory=dict)
    regen: int = 0

    @property
    def prof(self) -> dict:
        return PROFILE_PARAMS[self.profile]

    @property
    def tonic_pc(self) -> int:
        return theory.tonic_to_pc(self.key["tonic"])

    @property
    def mode(self) -> str:
        return self.key["mode"]

    def rng(self, role: str, salt: int = 0) -> np.random.Generator:
        return np.random.default_rng([self.seed & 0xFFFFFFFF, zlib.crc32(role.encode()), salt, self.regen])

    def chord_at(self, bar: int) -> Chord:
        for c in self.chords:
            if c.bar <= bar < c.bar + c.bars:
                return c
        return self.chords[bar % len(self.chords)]

    def active(self, role: str, bar: int) -> bool:
        return bar >= self.entry.get(role, 0)


def note(bar: int, step: float, dur_steps: float, pitch: int, vel: float, sl: bool = False) -> dict:
    n = {"s": round(bar * 4 + step * STEP, 4), "d": round(max(dur_steps, 0.04) * STEP, 4), "p": int(pitch), "v": int(max(1, min(127, round(vel))))}
    if sl:
        n["sl"] = True
    return n


# ----------------------------------------------------------------------------- padrões de bateria
def choose_pattern(patterns: list[str], rng: np.random.Generator, prof: dict) -> str:
    if len(patterns) == 1 or rng.random() > prof["variation"] * 1.6:
        return patterns[0]
    return patterns[int(rng.integers(len(patterns)))]


def mutate(pattern: str, rng: np.random.Generator, count: int) -> str:
    chars = list(pattern)
    for _ in range(count):
        i = int(rng.integers(1, 16))
        if chars[i] == ".":
            chars[i] = "o"
        elif chars[i] in "xo":
            chars[i] = "."
    return "".join(chars)


def bar_patterns(ctx: Ctx, role: str, patterns: list[str], fill: str | None = None) -> list[str]:
    rng = ctx.rng(role)
    base = choose_pattern(patterns, rng, ctx.prof)
    out = []
    for bar in range(ctx.bars):
        p = base
        if bar > 0 and rng.random() < ctx.prof["variation"] * 0.5:
            p = mutate(p, rng, 1 + int(ctx.prof["variation"] * 2))
        if fill and bar % 4 == 3 and rng.random() < ctx.prof["fills"]:
            p = fill
        out.append(p)
    return out


def hits(ctx: Ctx, role: str, per_bar: list[str], pitch, base_vel: float, dur_steps: float = 1.0) -> list[dict]:  # noqa: ANN001
    rng = ctx.rng(role, 1)
    out: list[dict] = []
    for bar, pat in enumerate(per_bar):
        if not ctx.active(role, bar):
            continue
        for step, ch in enumerate(pat):
            if ch == ".":
                continue
            vel = base_vel + (14 if ch == "X" else -34 if ch == "o" else 0) + int(rng.integers(-5, 6))
            p = pitch(step, ch) if callable(pitch) else pitch
            out.append(note(bar, step, dur_steps, p, vel))
    return out


def add_rolls(ctx: Ctx, role: str, notes: list[dict], pitch: int, base_vel: float) -> list[dict]:
    """Rolls de hi-hat (32avos) no fim dos compassos — marca do trap/drill."""
    rng = ctx.rng(role, 2)
    out = list(notes)
    for bar in range(ctx.bars):
        if not ctx.active(role, bar) or rng.random() > ctx.prof["roll"] * 0.55:
            continue
        start = int(rng.choice([11, 12, 13, 14]))
        count = int(rng.choice([4, 6, 8]))
        t0 = bar * 4 + start * STEP
        count = min(count, int((bar * 4 + 4 - t0) / 0.125 + 1e-9))  # o roll nunca passa do fim do compasso
        if count < 3:
            continue
        out = [n for n in out if not (t0 - 1e-6 <= n["s"] < bar * 4 + 4)]
        for k in range(count):
            vel = base_vel - 30 + 40 * k / max(count - 1, 1)
            out.append({"s": round(t0 + k * 0.125, 4), "d": 0.1, "p": pitch, "v": int(vel)})
    return sorted(out, key=lambda n: n["s"])


# ----------------------------------------------------------------------------- harmonia
def build_chords(key: dict, progression: list[tuple[int, str]], bars: int, chord_bars: int, rng: np.random.Generator, complexity: float) -> list[Chord]:
    tonic = theory.tonic_to_pc(key["tonic"])
    chords: list[Chord] = []
    bar, i = 0, 0
    while bar < bars:
        degree, quality = progression[i % len(progression)]
        if quality in ("min", "maj") and rng.random() < complexity * 0.8:
            quality = {"min": "min7", "maj": "maj7"}[quality]
            if quality == "min7" and complexity > 0.9 and rng.random() < 0.5:
                quality = "min9"
        root, quality, _ = theory.degree_chord(tonic, key["mode"], degree, quality, octave_root=2)
        length = min(chord_bars, bars - bar)
        chords.append(Chord(bar, length, root, quality))
        bar += length
        i += 1
    return chords


def voicing(chord: Chord, low: int, high: int, size: int = 4) -> list[int]:
    pcs = chord.pcs
    p = next(x for x in range(low, low + 12) if x % 12 == pcs[0])
    out = [p]
    for pc in pcs[1:]:
        p = p + ((pc - p) % 12 or 12)
        out.append(p)
    kept = [x for x in out if x <= high] or out[:1]
    return kept[:size]


def fit_range(pc: int, low: int, high: int) -> int:
    p = next(x for x in range(low, low + 12) if x % 12 == pc % 12)
    return p if p <= high else p - 12


# ----------------------------------------------------------------------------- baixo
def make_bass(ctx: Ctx, role: str, patterns: list[str], low: int, high: int, slide_prob: float = 0.0, fifths: bool = True) -> list[dict]:
    rng = ctx.rng(role)
    pats = bar_patterns(ctx, role, patterns)
    notes: list[dict] = []
    for bar, pat in enumerate(pats):
        if not ctx.active(role, bar):
            continue
        chord = ctx.chord_at(bar)
        root = fit_range(chord.root, low, high)
        onsets = [i for i, ch in enumerate(pat) if ch != "."]
        for k, step in enumerate(onsets):
            nxt = onsets[k + 1] if k + 1 < len(onsets) else 16
            pitch = root
            if k > 0:
                r = rng.random()
                if r < ctx.prof["variation"] * 0.6:
                    pitch = root + 12 if root + 12 <= high + 12 and rng.random() < 0.5 else fit_range(chord.pcs[min(1, len(chord.pcs) - 1)], low, high)
                elif fifths and r < 0.5:
                    pitch = fit_range(root + 7, low, high)
            prev = notes[-1]["p"] if notes else None
            slide = bool(prev is not None and prev != pitch and abs(prev - pitch) <= 12 and rng.random() < slide_prob)
            notes.append(note(bar, step, max(nxt - step - 0.5, 1), pitch, 100 + int(rng.integers(-6, 7)) + (8 if k == 0 else 0), slide))
    return notes


# ----------------------------------------------------------------------------- harmonia tocada
def make_pad(ctx: Ctx, role: str, low: int, high: int, size: int = 4, vel: float = 70) -> list[dict]:
    notes: list[dict] = []
    for chord in ctx.chords:
        if not ctx.active(role, chord.bar):
            continue
        for p in voicing(chord, low, high, size):
            notes.append({"s": round(chord.bar * 4.0, 4), "d": round(chord.bars * 4.0 - 0.05, 4), "p": p, "v": int(vel)})
    return notes


def make_comp(ctx: Ctx, role: str, patterns: list[str], low: int, high: int, size: int = 4, vel: float = 88, strum: float = 0.012, dur_steps: float = 1.5,
              bass_notes: bool = False) -> list[dict]:
    """Acompanhamento rítmico de acordes (cavaquinho, violão, teclado). 'B' = baixo do acorde, 'c' = acorde, 'x' = acorde, 'o' = abafado."""
    rng = ctx.rng(role)
    pats = bar_patterns(ctx, role, patterns)
    notes: list[dict] = []
    for bar, pat in enumerate(pats):
        if not ctx.active(role, bar):
            continue
        chord = ctx.chord_at(bar)
        tones = voicing(chord, low, high, size)
        for step, ch in enumerate(pat):
            if ch == ".":
                continue
            if ch == "B":
                root = fit_range(chord.root if (step < 8 or rng.random() < 0.5) else chord.root + 7, low - 12 if low > 40 else low, low + 11)
                notes.append(note(bar, step, 3.5, root, vel + 8))
                continue
            down = (step // 2) % 2 == 0 or ch == "X"
            order = tones if down else list(reversed(tones))
            level = vel + (10 if ch == "X" else -30 if ch == "o" else int(rng.integers(-5, 6)))
            for j, p in enumerate(order):
                notes.append(note(bar, step, 0.6 if ch == "o" else dur_steps, p, level - (0 if down else 8)) | {"s": round(bar * 4 + step * STEP + j * strum, 4)})
    return sorted(notes, key=lambda n: (n["s"], n["p"]))


# ----------------------------------------------------------------------------- melodia
def make_melody(ctx: Ctx, role: str, mode: str, low: int, high: int, rhythms: list[str], base_vel: float = 92, max_len_steps: int = 8,
                third_above: bool = False, prefer: int = 0) -> list[dict]:
    rng = ctx.rng(role)
    scale = theory.scale_pitches(ctx.tonic_pc, mode, low, high)
    template = rhythms[prefer if rng.random() > ctx.prof["variation"] * 1.5 else int(rng.integers(len(rhythms)))]
    onsets = [i for i, c in enumerate(template) if c == "x"]
    motif_bars = len(template) // 16
    idx = max(0, min(len(scale) - 1, len(scale) // 2 + int(rng.integers(-2, 3))))
    motif: list[int] = []
    for _ in onsets:
        move = int(rng.choice([-2, -1, -1, 0, 1, 1, 2]))
        if rng.random() < 0.08 + 0.2 * ctx.prof["variation"]:
            move = int(rng.choice([-4, -3, 3, 4]))
        idx = max(0, min(len(scale) - 1, idx + move))
        motif.append(idx)
    notes: list[dict] = []
    for bar in range(ctx.bars):
        if not ctx.active(role, bar):
            continue
        tones = set(ctx.chord_at(bar).pcs)
        for k, pos in enumerate(onsets):
            if pos // 16 != bar % motif_bars:
                continue
            step = pos % 16
            i = motif[k]
            if step % 8 == 0 and scale[i] % 12 not in tones:  # tempos fortes caem em notas do acorde
                cands = [j for j, p in enumerate(scale) if p % 12 in tones]
                if cands:
                    i = min(cands, key=lambda j: abs(j - i))
            if bar >= motif_bars and rng.random() < ctx.prof["variation"] * 0.5:
                i = max(0, min(len(scale) - 1, i + int(rng.choice([-1, 1]))))
            if k > 0 and rng.random() > ctx.prof["melody_density"] + 0.35:
                continue
            nxt = onsets[k + 1] if k + 1 < len(onsets) else motif_bars * 16
            length = min(max(nxt - pos, 1), max_len_steps)
            vel = base_vel + (8 if step % 8 == 0 else 0) + int(rng.integers(-6, 7))
            notes.append(note(bar, step, length - 0.3 if length > 1 else 1, scale[i], vel))
            if third_above:
                notes.append(note(bar, step, length - 0.3 if length > 1 else 1, scale[min(i + 2, len(scale) - 1)], vel - 10))
    return sorted(notes, key=lambda n: (n["s"], n["p"]))
