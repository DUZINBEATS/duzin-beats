"""Especificação dos efeitos: nome -> {parâmetro: (mín, máx, padrão)} ou (opções...) para enumerações."""
from __future__ import annotations

EFFECT_SPECS: dict[str, dict[str, tuple]] = {
    "gain": {"db": (-60.0, 24.0, 0.0)},
    "eq": {"low_db": (-18.0, 18.0, 0.0), "mid_db": (-18.0, 18.0, 0.0), "mid_hz": (200.0, 8000.0, 1000.0),
           "mid_q": (0.3, 8.0, 1.0), "high_db": (-18.0, 18.0, 0.0)},
    "filter": {"mode": ("lowpass", "highpass", "bandpass"), "cutoff_hz": (20.0, 20000.0, 8000.0), "q": (0.3, 12.0, 0.707)},
    "compressor": {"threshold_db": (-60.0, 0.0, -18.0), "ratio": (1.0, 20.0, 3.0), "attack_ms": (0.1, 200.0, 10.0),
                   "release_ms": (10.0, 1000.0, 120.0), "makeup_db": (0.0, 24.0, 0.0)},
    "reverb": {"mix": (0.0, 1.0, 0.2), "decay_s": (0.1, 8.0, 1.6), "damping": (0.0, 1.0, 0.5), "predelay_ms": (0.0, 200.0, 15.0)},
    "delay": {"time_beats": (0.0625, 4.0, 0.375), "feedback": (0.0, 0.95, 0.35), "mix": (0.0, 1.0, 0.25), "tone_hz": (500.0, 16000.0, 5000.0)},
    "saturation": {"drive_db": (0.0, 36.0, 6.0), "mix": (0.0, 1.0, 1.0)},
    "stereo": {"width": (0.0, 2.0, 1.0)},
}


def default_params(effect_type: str) -> dict:
    return {k: (v[0] if isinstance(v[0], str) else v[2]) for k, v in EFFECT_SPECS[effect_type].items()}
