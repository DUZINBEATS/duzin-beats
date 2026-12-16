"""Acabamento musical: humanização, dinâmica por seção e viradas. Determinístico (usa a semente da caixa)."""
from __future__ import annotations

import numpy as np

# (desvio-padrão do tempo em batidas, variação de velocidade). Referência/comercial: mais "grade"; experimental: mais solto.
HUMAN = {"reference": (0.008, 4), "commercial": (0.005, 3), "creative": (0.012, 6), "experimental": (0.018, 9)}
_TIMING_SCALE = {"kick": 0.35, "snare": 0.6, "clap": 0.6}


def profile_swing(base: float, profile: str) -> float:
    if profile == "commercial":
        return round(base * 0.6, 3)
    return round(min(0.25, base + {"reference": 0.0, "creative": 0.04, "experimental": 0.08}.get(profile, 0.0)), 3)


def humanize(notes: list[dict], role: str, group: str, rng: np.random.Generator, profile: str, length_beats: float) -> list[dict]:
    """Microtiming e velocidade naturais. Acordes (violão/teclado) ganham o MESMO desvio por ataque, para não "desmanchar" o acorde."""
    sigma, vel = HUMAN[profile]
    scale = _TIMING_SCALE.get(role, 1.0) * (0.8 if group == "bass" else 1.0)
    shared: dict[int, float] = {}
    out = []
    for n in notes:
        if group == "harmony":
            key = int(n["s"] * 8)
            shared.setdefault(key, float(np.clip(rng.normal(0, sigma * scale), -2.5 * sigma, 2.5 * sigma)))
            shift = shared[key]
        else:
            shift = float(np.clip(rng.normal(0, sigma * scale), -2.5 * sigma * scale, 2.5 * sigma * scale))
        s = min(max(n["s"] + shift, 0.0), length_beats - 0.02)
        out.append({**n, "s": round(s, 4), "v": int(max(1, min(127, n["v"] + int(rng.integers(-vel, vel + 1)))))})
    return sorted(out, key=lambda x: (x["s"], x["p"]))


def dynamics(notes: list[dict], group: str, bars: int) -> list[dict]:
    """Seções com energia diferente: introdução mais contida, último compasso com mais impulso."""
    if bars < 8 or group not in ("drums", "percussion", "bass"):
        return notes
    out = []
    for n in notes:
        bar = int(n["s"] // 4)
        factor = 0.88 if bar < 2 else (1.04 if bar == bars - 1 else 1.0)
        out.append({**n, "v": int(max(1, min(127, round(n["v"] * factor))))})
    return out


def turnaround(tracks: list[dict], bars: int, style: str) -> None:
    """Virada no último compasso (some o bumbo na 2ª metade e entra um rolo crescente) — conduz de volta ao início do loop."""
    if bars < 8:
        return
    start = (bars - 1) * 4.0
    roles = {t["role"]: t for t in tracks}
    if style == "pagode":
        fill = roles.get("tanta")
        pitch = 60
    else:
        fill = roles.get("snare") or roles.get("clap")
        pitch = 38 if "snare" in roles else 39
        kick = roles.get("kick")
        if kick:
            kick["notes"] = [n for n in kick["notes"] if not (start + 2.0 <= n["s"] < start + 4.0)]
    if fill is None:
        return
    fill["notes"] = [n for n in fill["notes"] if not (start + 2.0 <= n["s"] < start + 4.0)]
    for k in range(8):
        fill["notes"].append({"s": round(start + 2.0 + k * 0.25, 4), "d": 0.2, "p": pitch, "v": int(58 + k * 8)})
    fill["notes"].sort(key=lambda n: (n["s"], n["p"]))


def finish_track(notes: list[dict], role: str, group: str, rng: np.random.Generator, profile: str, bars: int) -> list[dict]:
    return humanize(dynamics(notes, group, bars), role, group, rng, profile, bars * 4.0)
