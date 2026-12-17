"""Efeitos de áudio (NumPy/SciPy). Todos recebem e devolvem arrays estéreo float64 de forma (n, 2)."""
from __future__ import annotations

import hashlib
import math
from dataclasses import dataclass

import numpy as np
from scipy.signal import fftconvolve, lfilter

from app.music.fx_specs import EFFECT_SPECS


@dataclass(frozen=True)
class FxContext:
    sr: int
    bpm: float
    seed: int = 0


def biquad(kind: str, f0: float, sr: int, q: float = 0.707, gain_db: float = 0.0) -> tuple[np.ndarray, np.ndarray]:
    """Coeficientes de biquad (receita RBJ). Frequências são limitadas a < Nyquist."""
    f0 = min(max(f0, 10.0), sr * 0.45)
    w0 = 2 * math.pi * f0 / sr
    cw, sw = math.cos(w0), math.sin(w0)
    alpha = sw / (2 * max(q, 0.05))
    A = 10 ** (gain_db / 40)
    if kind == "lowpass":
        b = [(1 - cw) / 2, 1 - cw, (1 - cw) / 2]
        a = [1 + alpha, -2 * cw, 1 - alpha]
    elif kind == "highpass":
        b = [(1 + cw) / 2, -(1 + cw), (1 + cw) / 2]
        a = [1 + alpha, -2 * cw, 1 - alpha]
    elif kind == "bandpass":
        b = [alpha, 0, -alpha]
        a = [1 + alpha, -2 * cw, 1 - alpha]
    elif kind == "peak":
        b = [1 + alpha * A, -2 * cw, 1 - alpha * A]
        a = [1 + alpha / A, -2 * cw, 1 - alpha / A]
    elif kind == "lowshelf":
        s = 2 * math.sqrt(A) * alpha
        b = [A * ((A + 1) - (A - 1) * cw + s), 2 * A * ((A - 1) - (A + 1) * cw), A * ((A + 1) - (A - 1) * cw - s)]
        a = [(A + 1) + (A - 1) * cw + s, -2 * ((A - 1) + (A + 1) * cw), (A + 1) + (A - 1) * cw - s]
    elif kind == "highshelf":
        s = 2 * math.sqrt(A) * alpha
        b = [A * ((A + 1) + (A - 1) * cw + s), -2 * A * ((A - 1) + (A + 1) * cw), A * ((A + 1) + (A - 1) * cw - s)]
        a = [(A + 1) - (A - 1) * cw + s, 2 * ((A - 1) - (A + 1) * cw), (A + 1) - (A - 1) * cw - s]
    else:
        raise ValueError(kind)
    b_arr, a_arr = np.array(b, dtype=float), np.array(a, dtype=float)
    return b_arr / a_arr[0], a_arr / a_arr[0]


def run_biquad(x: np.ndarray, b: np.ndarray, a: np.ndarray) -> np.ndarray:
    return lfilter(b, a, x, axis=0)


def _gain(x, p, ctx):  # noqa: ANN001
    return x * 10 ** (p["db"] / 20)


def _eq(x, p, ctx):  # noqa: ANN001
    if p["low_db"]:
        x = run_biquad(x, *biquad("lowshelf", 120.0, ctx.sr, 0.707, p["low_db"]))
    if p["mid_db"]:
        x = run_biquad(x, *biquad("peak", p["mid_hz"], ctx.sr, p["mid_q"], p["mid_db"]))
    if p["high_db"]:
        x = run_biquad(x, *biquad("highshelf", 6000.0, ctx.sr, 0.707, p["high_db"]))
    return x


def _filter(x, p, ctx):  # noqa: ANN001
    return run_biquad(x, *biquad(p["mode"], p["cutoff_hz"], ctx.sr, p["q"]))


def _compressor(x, p, ctx):  # noqa: ANN001
    n, block = len(x), 32
    if n == 0:
        return x
    nb = (n + block - 1) // block
    level = np.pad(np.max(np.abs(x), axis=1), (0, nb * block - n)).reshape(nb, block).max(axis=1)
    over = np.maximum(20 * np.log10(np.maximum(level, 1e-9)) - p["threshold_db"], 0.0)
    target = over * (1 - 1 / p["ratio"])
    a_att = math.exp(-block / (ctx.sr * p["attack_ms"] / 1000))
    a_rel = math.exp(-block / (ctx.sr * p["release_ms"] / 1000))
    smooth, g = np.empty(nb), 0.0
    for i in range(nb):
        coeff = a_att if target[i] > g else a_rel
        g = coeff * g + (1 - coeff) * target[i]
        smooth[i] = g
    gain = 10 ** ((p["makeup_db"] - smooth) / 20)
    full = np.interp(np.arange(n), (np.arange(nb) + 0.5) * block, gain)
    return x * full[:, None]


def _convolve(x: np.ndarray, ir: np.ndarray, block: int = 1 << 18) -> np.ndarray:
    """Convolução truncada em len(x), por sobreposição e soma em blocos: mesmo resultado do fftconvolve,
    mas a memória não cresce com a duração (faixas de música inteira, não só loops de 16 compassos)."""
    n = len(x)
    if n <= block:
        return fftconvolve(x, ir)[:n]
    out = np.zeros(n)
    for a in range(0, n, block):
        seg = fftconvolve(x[a: a + block], ir)
        end = min(n, a + len(seg))
        out[a:end] += seg[: end - a]
    return out


def _reverb(x, p, ctx):  # noqa: ANN001
    if p["mix"] <= 0:
        return x
    sr = ctx.sr
    length = int(sr * min(p["decay_s"] * 1.3, 8.0))
    seed = int(hashlib.sha256(f"rv{p['decay_s']}{p['damping']}{sr}".encode()).hexdigest()[:8], 16)
    rng = np.random.default_rng(seed)
    t = np.arange(length) / sr
    ir = rng.standard_normal((length, 2)) * np.exp(-6.9 * t / p["decay_s"])[:, None]
    cutoff = 14000.0 * (1 - p["damping"]) + 1800.0
    ir = run_biquad(ir, *biquad("lowpass", cutoff, sr, 0.6))
    ir *= 1.0 / math.sqrt(np.sum(ir ** 2) / 2 + 1e-12) * 0.55
    pre = int(sr * p["predelay_ms"] / 1000)
    if pre:
        ir = np.concatenate([np.zeros((pre, 2)), ir])
    out = x * (1 - p["mix"] * 0.5)
    for c in range(2):  # canal a canal, sem matriz "wet" estéreo inteira (memória)
        out[:, c] += _convolve(x[:, c], ir[:, c]) * p["mix"]
    return out


def _delay(x, p, ctx):  # noqa: ANN001
    d = max(int(p["time_beats"] * 60.0 / ctx.bpm * ctx.sr), 1)
    if p["mix"] <= 0 or d >= len(x):
        return x
    wet = np.zeros_like(x)
    amp, k = 1.0, 1
    while k * d < len(x) and amp > 1e-3:
        wet[k * d:] += x[: len(x) - k * d] * amp
        amp *= p["feedback"]
        k += 1
    wet = run_biquad(wet, *biquad("lowpass", p["tone_hz"], ctx.sr, 0.707))
    return x + wet * p["mix"]


def _saturation(x, p, ctx):  # noqa: ANN001
    drive = 10 ** (p["drive_db"] / 20)
    wet = np.tanh(x * drive) / max(math.tanh(drive), 1e-9) * (1.0 if drive < 2 else 1.0 / math.sqrt(drive) * 1.4)
    return x * (1 - p["mix"]) + wet * p["mix"]


def _stereo(x, p, ctx):  # noqa: ANN001
    mid, side = (x[:, 0] + x[:, 1]) / 2, (x[:, 0] - x[:, 1]) / 2 * p["width"]
    return np.stack([mid + side, mid - side], axis=1)


def _limiter(x, p, ctx):  # noqa: ANN001
    from app.music.dsp.loudness import finalize_master  # import local: loudness usa o biquad deste módulo
    return finalize_master(x, ctx.sr, p)[0]


_FX = {"gain": _gain, "eq": _eq, "filter": _filter, "compressor": _compressor, "reverb": _reverb,
       "delay": _delay, "saturation": _saturation, "stereo": _stereo, "limiter": _limiter}
assert set(_FX) == set(EFFECT_SPECS)


def apply_chain(audio: np.ndarray, chain: list[dict], ctx: FxContext) -> np.ndarray:
    """Aplica a cadeia na ordem. Efeitos com bypass=True são ignorados (pré-escuta do sinal limpo)."""
    out = audio
    for fx in chain:
        if not fx.get("bypass"):
            out = _FX[fx["type"]](out, fx["params"], ctx)
    return out
