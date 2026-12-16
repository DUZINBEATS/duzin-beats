"""Síntese dos instrumentos embutidos. TODOS são gerados proceduralmente (não são gravações).

Cada voz recebe um `Voice` e devolve áudio mono float64. Nada aqui usa laços por amostra (tudo vetorizado).
"""
from __future__ import annotations

from dataclasses import dataclass, field

import numpy as np
from scipy.signal import lfilter

from app.music.dsp.effects import biquad, run_biquad
from app.music.theory import midi_to_hz


@dataclass(frozen=True)
class Voice:
    pitch: int
    dur_s: float
    vel: float  # 0..1
    sr: int
    seed: int
    slide_from: int | None = None
    params: dict = field(default_factory=dict)


# ---------------------------------------------------------------------------------- utilidades
def _n(seconds: float, sr: int) -> int:
    return max(int(seconds * sr), 8)


def _exp(n: int, sr: int, tau: float) -> np.ndarray:
    return np.exp(-np.arange(n) / (sr * tau))


def _rng(v: Voice, salt: int = 0) -> np.random.Generator:
    return np.random.default_rng([v.seed & 0xFFFFFFFF, salt, v.pitch])


def _lp(x, sr, fc, q=0.707):  # noqa: ANN001, ANN202
    return run_biquad(x, *biquad("lowpass", fc, sr, q))


def _hp(x, sr, fc, q=0.707):  # noqa: ANN001, ANN202
    return run_biquad(x, *biquad("highpass", fc, sr, q))


def _bp(x, sr, fc, q=1.0):  # noqa: ANN001, ANN202
    return run_biquad(x, *biquad("bandpass", fc, sr, q))


def _fade_out(x: np.ndarray, sr: int, ms: float = 6.0) -> np.ndarray:
    k = min(int(sr * ms / 1000), len(x))
    if k:
        x[-k:] *= np.linspace(1, 0, k)
    return x


def _adsr(n: int, sr: int, dur_s: float, a: float, d: float, s: float, r: float) -> np.ndarray:
    """Envelope com sustentação até `dur_s` e liberação `r` (o array já inclui a cauda)."""
    t = np.arange(n) / sr
    env = np.where(t < a, t / max(a, 1e-4), s + (1 - s) * np.exp(-(t - a) / max(d, 1e-4)))
    rel = np.clip(1 - (t - dur_s) / max(r, 1e-4), 0, 1)
    return env * np.where(t > dur_s, rel, 1.0)


_TABLE_SIZE = 2048
_BUCKETS = (1, 2, 4, 8, 16, 32, 64, 128, 256)


def _build_tables() -> dict[str, dict[int, np.ndarray]]:
    x = np.arange(_TABLE_SIZE) / _TABLE_SIZE
    tables: dict[str, dict[int, np.ndarray]] = {"saw": {}, "square": {}, "tri": {}}
    for kmax in _BUCKETS:
        ks = np.arange(1, kmax + 1)
        sines = np.sin(2 * np.pi * np.outer(ks, x))
        tables["saw"][kmax] = (sines * (1.0 / ks)[:, None]).sum(0) * (2 / np.pi)
        odd = ks[ks % 2 == 1]
        tables["square"][kmax] = (np.sin(2 * np.pi * np.outer(odd, x)) * (1.0 / odd)[:, None]).sum(0) * (4 / np.pi)
        sign = np.where(((odd - 1) // 2) % 2 == 0, 1.0, -1.0)
        tables["tri"][kmax] = (np.sin(2 * np.pi * np.outer(odd, x)) * (sign / odd ** 2)[:, None]).sum(0) * (8 / np.pi ** 2)
    return tables


_TABLES = _build_tables()


def _osc(kind: str, freq, n: int, sr: int, phase0: float = 0.0) -> np.ndarray:  # noqa: ANN001
    """Oscilador por tabela com limitação de banda (sem aliasing audível). `freq` escalar ou array."""
    f = np.broadcast_to(np.asarray(freq, dtype=float), (n,))
    kneeded = max(int(sr / 2 / max(float(f.max()), 20.0)), 1)
    bucket = max(b for b in _BUCKETS if b <= kneeded) if kneeded >= 1 else 1
    table = _TABLES[kind][bucket]
    phase = (phase0 + np.cumsum(f) / sr) % 1.0
    pos = phase * _TABLE_SIZE
    i0 = pos.astype(int) % _TABLE_SIZE
    frac = pos - np.floor(pos)
    return table[i0] * (1 - frac) + table[(i0 + 1) % _TABLE_SIZE] * frac


def _sine(freq, n, sr, phase0=0.0):  # noqa: ANN001, ANN202
    f = np.broadcast_to(np.asarray(freq, dtype=float), (n,))
    return np.sin(2 * np.pi * ((phase0 + np.cumsum(f) / sr) % 1.0))


def _pitch_glide(v: Voice, n: int, glide_s: float = 0.07) -> np.ndarray:
    target = midi_to_hz(v.pitch)
    if v.slide_from is None or v.slide_from == v.pitch:
        return np.full(n, target)
    start = midi_to_hz(v.slide_from)
    t = np.arange(n) / v.sr
    k = np.clip(t / glide_s, 0, 1)
    return start * (target / start) ** k


def _amp(v: Voice) -> float:
    return float(v.vel ** 1.4)


# ---------------------------------------------------------------------------------- bateria
def _kick(v: Voice, f0: float, f_start: float, p_tau: float, a_tau: float, click: float, sat: float) -> np.ndarray:
    n, sr = _n(a_tau * 4.5, v.sr), v.sr
    t = np.arange(n) / sr
    freq = f0 + (f_start - f0) * np.exp(-t / p_tau)
    body = np.sin(2 * np.pi * np.cumsum(freq) / sr) * np.exp(-t / a_tau)
    knock = _hp(_rng(v).standard_normal(n), sr, 1800) * np.exp(-t / 0.004) * click
    mid = np.sin(2 * np.pi * np.cumsum(f0 * 2.4 + (f_start - f0) * 1.2 * np.exp(-t / (p_tau * 1.5))) / sr) * np.exp(-t / (a_tau * 0.35)) * 0.35  # "soco" nos médios
    out = np.tanh(sat * (body + mid + knock)) / np.tanh(sat)
    out = _hp(out, sr, 28)  # tira o rumble abaixo do audível útil
    return _fade_out(out * _amp(v), sr)


def kick_punch(v): return _kick(v, 55, 175, 0.035, 0.17, 0.45, 1.7)  # noqa: E704
def kick_deep(v): return _kick(v, 44, 125, 0.050, 0.34, 0.30, 1.5)  # noqa: E704
def kick_tight(v): return _kick(v, 50, 190, 0.025, 0.12, 0.45, 1.9)  # noqa: E704
def kick_pop(v): return _kick(v, 60, 150, 0.030, 0.15, 0.50, 1.5)  # noqa: E704


def _snare(v: Voice, tone_g: float, noise_tau: float, noise_fc: float, tone_f: float) -> np.ndarray:
    n, sr = _n(noise_tau * 5, v.sr), v.sr
    t = np.arange(n) / sr
    tone = (np.sin(2 * np.pi * tone_f * t) * np.exp(-t / 0.09) + 0.6 * np.sin(2 * np.pi * tone_f * 1.83 * t) * np.exp(-t / 0.06)) * tone_g
    noise = _hp(_bp(_rng(v).standard_normal(n), sr, noise_fc, 0.8), sr, 900) * np.exp(-t / noise_tau)
    out = np.tanh(1.3 * (tone + 1.2 * noise))
    return _fade_out(out * _amp(v), sr)


def snare_crisp(v): return _snare(v, 0.55, 0.16, 4200, 185)  # noqa: E704
def snare_tight(v): return _snare(v, 0.45, 0.085, 5200, 200)  # noqa: E704
def snare_pop(v): return _snare(v, 0.75, 0.13, 3200, 170)  # noqa: E704


def clap_classic(v: Voice) -> np.ndarray:
    n, sr = _n(0.45, v.sr), v.sr
    t = np.arange(n) / sr
    rng = _rng(v)
    noise = rng.standard_normal(n)
    env = np.zeros(n)
    for off in (0.0, 0.011, 0.023, 0.036):
        k = int(off * sr)
        env[k:] += np.exp(-(t[: n - k]) / 0.006) * 0.8
    env += np.where(t > 0.036, np.exp(-(t - 0.036) / 0.11), 0) * 0.9
    out = _hp(_bp(noise, sr, 1300, 1.1), sr, 650) * env
    return _fade_out(np.tanh(1.5 * out) * _amp(v), sr)


_HAT_RATIOS = np.array([205.3, 304.4, 369.6, 522.7, 540.0, 800.0])


def _hat(v: Voice, tau: float, length: float) -> np.ndarray:
    n, sr = _n(length, v.sr), v.sr
    t = np.arange(n) / sr
    metal = sum(np.sign(np.sin(2 * np.pi * f * t)) for f in _HAT_RATIOS * 2.2) / 6
    out = _hp(metal * 0.6 + _rng(v).standard_normal(n) * 0.5, sr, 7200 - 1500 * (1 - v.vel)) * np.exp(-t / tau)
    return _fade_out(out * _amp(v) * 1.2, sr)


def hat_closed(v): return _hat(v, 0.028, 0.14)  # noqa: E704
def hat_open(v): return _hat(v, 0.20, 0.70)  # noqa: E704


# ---------------------------------------------------------------------------------- percussão
def _membrane(v: Voice, f_hi: float, f_lo: float, p_tau: float, a_tau: float, knock: float = 0.25) -> np.ndarray:
    n, sr = _n(a_tau * 5, v.sr), v.sr
    t = np.arange(n) / sr
    freq = f_lo + (f_hi - f_lo) * np.exp(-t / p_tau)
    body = np.sin(2 * np.pi * np.cumsum(freq) / sr) * np.exp(-t / a_tau)
    tick = _bp(_rng(v).standard_normal(n), sr, 900, 1.2) * np.exp(-t / 0.012) * knock
    return _fade_out(np.tanh(1.4 * (body + tick)) * _amp(v), sr)


def tamborzao_atabaque(v: Voice) -> np.ndarray:
    f = midi_to_hz(v.pitch)
    return _membrane(v, f * 1.6, f, 0.04, 0.20, 0.35)


def tanta_classic(v: Voice) -> np.ndarray:
    muted = v.pitch % 2 == 1
    return _membrane(v, 125, 88, 0.045, 0.07 if muted else 0.26, 0.2)


def surdo_classic(v: Voice) -> np.ndarray:
    muted = v.pitch % 2 == 1
    return _membrane(v, 78, 54, 0.05, 0.10 if muted else 0.55, 0.12)


def pandeiro_classic(v: Voice) -> np.ndarray:
    """60 = platinela (chacoalhar), 61 = grave (polegar), 62 = tapa."""
    n, sr = _n(0.32, v.sr), v.sr
    t = np.arange(n) / sr
    rng = _rng(v)
    art = v.pitch - 60
    jingle = np.zeros(n)
    for f in (5800, 7300, 8900):
        burst = _hp(rng.standard_normal(n), sr, f * 0.8) * np.sin(2 * np.pi * f * t + rng.uniform(0, 6))
        jingle += burst
    jingle *= np.exp(-t / (0.10 if art == 0 else 0.05)) * 0.4
    skin = np.sin(2 * np.pi * (170 if art == 1 else 260) * t) * np.exp(-t / (0.09 if art == 1 else 0.05))
    slap = _bp(rng.standard_normal(n), sr, 2400, 1.0) * np.exp(-t / 0.02) if art == 2 else 0
    mix = jingle + (skin * (0.9 if art == 1 else 0.3)) + (slap * 0.8 if art == 2 else 0)
    return _fade_out(np.tanh(1.2 * mix) * _amp(v), sr)


def recoreco_scrape(v: Voice) -> np.ndarray:
    n, sr = _n(0.16, v.sr), v.sr
    t = np.arange(n) / sr
    rng = _rng(v)
    env = np.zeros(n)
    for i, off in enumerate(np.linspace(0, 0.09, 7)):
        k = int(off * sr)
        env[k:] += np.exp(-t[: n - k] / 0.009) * (0.6 + 0.4 * (i % 2))
    out = _bp(rng.standard_normal(n), sr, 5200, 0.9) * env
    return _fade_out(out * _amp(v) * 1.1, sr)


def perc_agogo(v: Voice) -> np.ndarray:
    n, sr = _n(0.4, v.sr), v.sr
    t = np.arange(n) / sr
    f = midi_to_hz(v.pitch)
    out = (np.sin(2 * np.pi * f * t) + 0.6 * np.sin(2 * np.pi * f * 1.504 * t)) * np.exp(-t / 0.13)
    out += _hp(_rng(v).standard_normal(n), sr, 3000) * np.exp(-t / 0.004) * 0.3
    return _fade_out(out * 0.6 * _amp(v), sr)


def perc_cowbell(v: Voice) -> np.ndarray:
    n, sr = _n(0.5, v.sr), v.sr
    t = np.arange(n) / sr
    sq = np.sign(np.sin(2 * np.pi * 540 * t)) + np.sign(np.sin(2 * np.pi * 800 * t))
    return _fade_out(_bp(sq, sr, 1000, 2.5) * np.exp(-t / 0.18) * 0.7 * _amp(v), sr)


def perc_rim(v: Voice) -> np.ndarray:
    n, sr = _n(0.12, v.sr), v.sr
    t = np.arange(n) / sr
    out = np.sin(2 * np.pi * 1750 * t) * np.exp(-t / 0.012) + _hp(_rng(v).standard_normal(n), sr, 2500) * np.exp(-t / 0.006) * 0.6
    return _fade_out(out * 0.8 * _amp(v), sr)


# ---------------------------------------------------------------------------------- baixos
def _bass808(v: Voice, drive: float) -> np.ndarray:
    n, sr = _n(v.dur_s + 0.25, v.sr), v.sr
    freq = _pitch_glide(v, n)
    sub = _sine(freq, n, sr) + 0.18 * _sine(freq * 2, n, sr)
    env = _adsr(n, sr, v.dur_s, 0.004, 1.4, 0.0, 0.14) * np.exp(-np.arange(n) / (sr * 2.2))
    out = np.tanh(drive * sub * (0.5 + 0.5 * env)) / np.tanh(drive) * env
    if drive > 2:
        out = 0.7 * out + 0.3 * _lp(np.tanh(6 * sub) * env, sr, 1800)
    return _fade_out(_hp(out, sr, 28) * _amp(v), sr)


def bass_808(v): return _bass808(v, 1.6)  # noqa: E704
def bass_808_dist(v): return _bass808(v, 4.5)  # noqa: E704


def bass_electric(v: Voice) -> np.ndarray:
    n, sr = _n(v.dur_s + 0.18, v.sr), v.sr
    f = midi_to_hz(v.pitch)
    saw = _osc("saw", f, n, sr) + 0.5 * _osc("square", f, n, sr) + 0.6 * _sine(f, n, sr)
    t = np.arange(n) / sr
    bright = np.exp(-t / 0.10)
    out = _lp(saw, sr, 2600) * bright + _lp(saw, sr, 420) * (1 - bright)
    out *= _adsr(n, sr, v.dur_s, 0.004, 0.5, 0.55, 0.12)
    return _fade_out(out * 0.55 * _amp(v), sr)


def bass_synth(v: Voice) -> np.ndarray:
    n, sr = _n(v.dur_s + 0.12, v.sr), v.sr
    freq = _pitch_glide(v, n, 0.05)
    out = _osc("square", freq, n, sr) * 0.5 + _osc("saw", freq * 0.5, n, sr) * 0.6 + _sine(freq * 0.5, n, sr) * 0.5
    out = _lp(out, sr, 1100) * _adsr(n, sr, v.dur_s, 0.003, 0.6, 0.6, 0.08)
    return _fade_out(np.tanh(1.4 * out) * 0.6 * _amp(v), sr)


# ---------------------------------------------------------------------------------- harmonia / melodia
def piano_keys(v: Voice) -> np.ndarray:
    n, sr = _n(v.dur_s + 0.5, v.sr), v.sr
    t = np.arange(n) / sr
    f = midi_to_hz(v.pitch)
    out = np.zeros(n)
    for k in range(1, 9):
        fk = f * k * np.sqrt(1 + 0.0004 * k * k)
        if fk > sr * 0.45:
            break
        tau = (1.6 / k ** 0.55) * (1.2 if f < 300 else 0.7)
        out += np.sin(2 * np.pi * fk * t + k) * np.exp(-t / tau) / k ** (1.05 - 0.25 * v.vel)
    out *= np.where(t < 0.002, t / 0.002, 1.0) * np.clip(1 - (t - v.dur_s) / 0.35, 0, 1)
    out += _hp(_rng(v).standard_normal(n), sr, 3000) * np.exp(-t / 0.006) * 0.05
    return _fade_out(out * 0.45 * _amp(v) / max(np.abs(out).max(), 1e-6) * 1.0, sr)


def _pad(v: Voice, cutoff: float, detune: float, attack: float, shape: str) -> np.ndarray:
    n, sr = _n(v.dur_s + 0.8, v.sr), v.sr
    f = midi_to_hz(v.pitch)
    out = sum(_osc(shape, f * 2 ** (c / 1200), n, sr, phase0=0.17 * i) for i, c in enumerate((-detune, 0.0, detune)))
    out = _lp(out + 0.5 * _sine(f / 2, n, sr), sr, cutoff, 0.9)
    out *= _adsr(n, sr, v.dur_s, attack, 0.5, 1.0, 0.7)
    return _fade_out(out * 0.28 * _amp(v), sr)


def pad_warm(v): return _pad(v, 1500, 7, 0.30, "saw")  # noqa: E704
def pad_dark(v): return _pad(v, 700, 13, 0.45, "square")  # noqa: E704


def lead_saw(v: Voice) -> np.ndarray:
    n, sr = _n(v.dur_s + 0.2, v.sr), v.sr
    t = np.arange(n) / sr
    f = midi_to_hz(v.pitch) * 2 ** ((np.sin(2 * np.pi * 5.2 * t) * 7 * np.clip(t / 0.25, 0, 1)) / 1200)
    out = _osc("saw", f, n, sr) + 0.5 * _osc("square", f * 1.004, n, sr)
    out = _lp(out, sr, 3600) * _adsr(n, sr, v.dur_s, 0.01, 0.3, 0.8, 0.12)
    return _fade_out(out * 0.45 * _amp(v), sr)


def lead_pluck(v: Voice) -> np.ndarray:
    n, sr = _n(min(v.dur_s, 0.6) + 0.35, v.sr), v.sr
    t = np.arange(n) / sr
    f = midi_to_hz(v.pitch)
    saw = _osc("saw", f, n, sr) + 0.4 * _osc("tri", f * 2, n, sr)
    out = (_lp(saw, sr, 5200) * np.exp(-t / 0.10) + _lp(saw, sr, 900) * (1 - np.exp(-t / 0.10))) * np.exp(-t / 0.28)
    return _fade_out(out * 0.6 * _amp(v), sr)


def lead_bell(v: Voice) -> np.ndarray:
    n, sr = _n(v.dur_s + 0.9, v.sr), v.sr
    t = np.arange(n) / sr
    f = midi_to_hz(v.pitch)
    index = 3.2 * np.exp(-t / 0.35)
    out = np.sin(2 * np.pi * f * t + index * np.sin(2 * np.pi * f * 3.5 * t)) * np.exp(-t / 0.9)
    out += 0.3 * np.sin(2 * np.pi * f * 2 * t) * np.exp(-t / 0.4)
    return _fade_out(out * 0.45 * _amp(v), sr)


def lead_square(v: Voice) -> np.ndarray:
    n, sr = _n(v.dur_s + 0.1, v.sr), v.sr
    f = midi_to_hz(v.pitch)
    out = _lp(_osc("square", f, n, sr) + 0.6 * _osc("square", f * 1.006, n, sr), sr, 2600)
    out *= _adsr(n, sr, v.dur_s, 0.006, 0.2, 0.7, 0.08)
    return _fade_out(out * 0.4 * _amp(v), sr)


def _ks(v: Voice, t60: float, exc_fc: float, body: float, drive: float) -> np.ndarray:
    """Karplus-Strong (corda dedilhada) via filtro recursivo — rápido e afinado."""
    sr = v.sr
    n = _n(min(t60, v.dur_s + 0.9) + 0.2, sr)
    f = midi_to_hz(v.pitch)
    period = sr / f
    big_n = int(period - 0.5)
    frac = period - 0.5 - big_n
    g = 10 ** (-3 * period / (sr * t60))
    a = np.zeros(big_n + 3)
    a[0] = 1.0
    a[big_n] = -g * 0.5 * (1 - frac)
    a[big_n + 1] = -g * 0.5
    a[big_n + 2] = -g * 0.5 * frac
    exc = np.zeros(n)
    burst = _lp(_rng(v).standard_normal(big_n + 3), sr, exc_fc)
    exc[: big_n + 3] = burst * np.hanning(big_n + 3 + 2)[1:-1]
    out = lfilter([1.0], a, exc)
    if body:
        out = out + body * _bp(out, sr, 210, 2.0)
    out *= np.clip(1 - (np.arange(n) / sr - (v.dur_s + 0.5)) / 0.25, 0, 1)
    if drive:
        out = np.tanh(drive * out / max(np.abs(out).max(), 1e-6)) * 0.8
    return _fade_out(out / max(np.abs(out).max(), 1e-6) * 0.7 * _amp(v), sr)


def guitar_nylon(v): return _ks(v, 1.4, 3600, 0.35, 0)  # noqa: E704
def guitar_steel(v): return _ks(v, 1.0, 7500, 0.15, 0)  # noqa: E704
def guitar_clean(v): return _lp(_ks(v, 1.8, 6000, 0.2, 2.2), v.sr, 5600)  # noqa: E704


def accordion_reed(v: Voice) -> np.ndarray:
    n, sr = _n(v.dur_s + 0.25, v.sr), v.sr
    t = np.arange(n) / sr
    f0 = midi_to_hz(v.pitch)
    vib = 2 ** ((np.sin(2 * np.pi * 5.6 * t) * 4 * np.clip((t - 0.15) / 0.3, 0, 1)) / 1200)
    out = sum(_osc("saw", f0 * vib * 2 ** (c / 1200), n, sr, 0.23 * i) for i, c in enumerate((-9, 0, 9)))
    out = _bp(out, sr, 900, 0.6) * 0.8 + _bp(out, sr, 2100, 0.8) * 0.5 + 0.3 * _lp(out, sr, 400)
    out += _hp(_rng(v).standard_normal(n), sr, 4000) * 0.015
    out *= _adsr(n, sr, v.dur_s, 0.045, 0.2, 0.9, 0.12)
    return _fade_out(out * 0.5 * _amp(v), sr)
