"""Timbre: descritores dos sons da referência e escolha dos instrumentos da biblioteca mais parecidos.

Não "reconhece" o instrumento exato (isso exigiria um classificador treinado). Mede o som (brilho, ruído, peso
de grave, ataque, sustentação, afinação do bumbo) e compara com os mesmos descritores medidos nos instrumentos
disponíveis (embutidos + samples do usuário). O resultado é um ranking com distância e confiança.
"""
from __future__ import annotations

import threading

import numpy as np
from scipy import signal

from app.music.refengine.audio import SR

FEATS = ("centroid", "flatness", "low_share", "decay", "attack", "sustain")
_WEIGHTS = {"centroid": 1.4, "flatness": 1.0, "low_share": 1.2, "decay": 1.0, "attack": 0.6, "sustain": 0.9}
_LIB_CACHE: dict[tuple, dict] = {}
_LOCK = threading.Lock()

# instrumentos candidatos por papel (o motor nunca coloca um instrumento fora do papel dele)
CANDIDATES = {
    "kick": ["kick.punch", "kick.deep", "kick.tight", "kick.pop"],
    "snare": ["snare.crisp", "snare.tight", "snare.pop", "clap.classic"],
    "hat": ["hat.closed"],
    "open_hat": ["hat.open"],
    "perc": ["perc.rim", "perc.cowbell", "perc.agogo", "tamborzao.atabaque", "tanta.classic"],
    "bass": ["bass.808", "bass.808_dist", "bass.electric", "bass.synth"],
    "harmony": ["piano.keys", "pad.warm", "pad.dark", "guitar.nylon", "guitar.steel", "guitar.clean", "accordion.reed"],
    "melody": ["lead.saw", "lead.pluck", "lead.bell", "lead.square", "piano.keys", "guitar.nylon", "guitar.clean", "accordion.reed"],
}
SAMPLE_CATEGORIES = {"kick": ("kick",), "snare": ("snare", "clap"), "hat": ("hat",), "open_hat": ("hat", "open_hat"), "perc": ("perc",),
                     "bass": ("bass", "808"), "harmony": ("keys", "pad", "piano", "guitar", "chord"), "melody": ("lead", "keys", "piano", "guitar", "pluck", "bell")}


def describe(y: np.ndarray, sr: int = SR) -> dict:
    """Descritores de UM som (ou da média de vários ataques alinhados)."""
    y = np.asarray(y, dtype=np.float64)
    if y.size < 256 or float(np.abs(y).max()) < 1e-6:
        return {}
    y = y / (np.abs(y).max() + 1e-12)
    f, _, z = signal.stft(y, fs=sr, nperseg=1024, noverlap=768, window="hann")
    mag = np.abs(z) + 1e-12
    spec = mag.mean(axis=1)
    centroid = float((f * spec).sum() / spec.sum())
    flat = float(np.exp(np.mean(np.log(spec))) / np.mean(spec))
    low = float(spec[f < 150].sum() / spec.sum())
    env = np.sqrt(np.convolve(y**2, np.ones(64) / 64, mode="same"))
    pk = int(np.argmax(env))
    attack = pk / sr
    after = env[pk:]
    below = np.where(after < env[pk] * 0.1)[0]
    decay = (below[0] if len(below) else len(after)) / sr
    n = len(env)
    sustain = float(env[pk + int(0.25 * (n - pk)): pk + int(0.6 * (n - pk))].mean() / (env[pk] + 1e-12)) if n - pk > 100 else 0.0
    return {"centroid": round(np.log2(max(centroid, 30.0)), 4), "flatness": round(flat, 4), "low_share": round(low, 4),
            "decay": round(np.log2(max(decay, 0.01)), 4), "attack": round(min(attack, 0.3), 4), "sustain": round(sustain, 4)}


def hit_snippets(stem: np.ndarray, times_s: list[float], length_s: float = 0.35, max_hits: int = 24) -> np.ndarray | None:
    """Média dos ataques mais fortes (alinhados). Somar ataques reduz o vazamento dos outros instrumentos."""
    if not times_s:
        return None
    n = int(length_s * SR)
    snaps = []
    for t in times_s:
        a = int(max(0.0, t - 0.005) * SR)
        if a + n <= len(stem):
            snaps.append(stem[a:a + n])
    if not snaps:
        return None
    snaps_a = np.array(snaps)
    energy = np.sqrt((snaps_a[:, : int(0.05 * SR)] ** 2).mean(axis=1))
    keep = np.argsort(energy)[::-1][:max_hits]
    # média de MAGNITUDE não alinha fase; usamos a mediana no tempo dos envelopes + o espectro médio via soma
    return snaps_a[keep].mean(axis=0)


def kick_pitch(y: np.ndarray) -> float | None:
    if y is None or len(y) < 2048:
        return None
    seg = y[int(0.03 * SR): int(0.3 * SR)]
    if len(seg) < 1024:
        return None
    spec = np.abs(np.fft.rfft(seg * np.hanning(len(seg)), n=16384))
    f = np.fft.rfftfreq(16384, 1.0 / SR)
    band = (f >= 30) & (f <= 120)
    if not band.any():
        return None
    hz = float(f[band][np.argmax(spec[band])])
    return round(69 + 12 * np.log2(hz / 440.0), 1)


def stem_descriptor(stem: np.ndarray | None, note_times: list[float] | None = None) -> dict:
    """Descritores de um stem tonal: usa trechos a partir dos ataques das notas (ou o stem inteiro)."""
    if stem is None or float(np.sqrt(np.mean(stem**2))) < 3e-4:
        return {}
    if note_times:
        snap = hit_snippets(stem, note_times, length_s=0.6, max_hits=32)
        if snap is not None:
            return describe(snap)
    return describe(stem[: int(30 * SR)])


def _library_features(ref: str, catalog, pitch: int) -> dict:  # noqa: ANN001
    key = (ref, pitch)
    with _LOCK:
        if key in _LIB_CACHE:
            return _LIB_CACHE[key]
    from app.music.instruments.synth import Voice

    try:
        y = catalog.render(ref, Voice(pitch, 0.5, 0.85, SR, 7))
    except Exception:  # noqa: BLE001 - sample corrompido/ausente: fica fora do ranking
        return {}
    feats = describe(np.asarray(y, dtype=np.float64)[: int(0.6 * SR)])
    if not ref.startswith("sample:"):
        with _LOCK:
            _LIB_CACHE[key] = feats
    return feats


def distance(a: dict, b: dict) -> float:
    keys = [k for k in FEATS if k in a and k in b]
    if not keys:
        return 9.0
    scale = {"centroid": 1.5, "flatness": 0.25, "low_share": 0.35, "decay": 1.5, "attack": 0.08, "sustain": 0.4}
    return float(np.sqrt(sum(_WEIGHTS[k] * ((a[k] - b[k]) / scale[k]) ** 2 for k in keys) / sum(_WEIGHTS[k] for k in keys)))


def rank(role: str, target: dict, catalog, *, pitch: int = 60, extra_refs: list[str] | None = None) -> list[dict]:  # noqa: ANN001
    """Ranking dos instrumentos do papel por semelhança com o som da referência."""
    refs = ["builtin:" + r for r in CANDIDATES.get(role, [])] + list(extra_refs or [])
    out = []
    for ref in refs:
        feats = _library_features(ref, catalog, pitch)
        if feats:
            out.append({"ref": ref, "distance": round(distance(target, feats), 3)})
    out.sort(key=lambda r: r["distance"])
    if len(out) >= 2:
        gap = out[1]["distance"] - out[0]["distance"]
        out[0]["confidence"] = round(float(np.clip(gap / 0.5, 0, 1) * np.clip(1.5 - out[0]["distance"], 0, 1)), 2)
    return out


# ----------------------------------------------------------------- descritor harmônico por nota
# Num stem com vários instrumentos (pad + melodia no "outros"), o espectro inteiro mistura tudo. Aqui cada nota é
# medida SÓ nas frequências dos seus harmônicos (f0, 2f0, 3f0...): inclinação espectral, ímpares x pares, ataque,
# queda e sustentação. Isso independe da altura e separa razoavelmente instrumentos que tocam em registros diferentes.
H_FEATS = ("tilt", "odd_even", "attack_ms", "decay_db_s", "sustain")
_H_SCALE = {"tilt": 0.5, "odd_even": 0.5, "attack_ms": 35.0, "decay_db_s": 12.0, "sustain": 0.25}
_H_WEIGHT = {"tilt": 1.5, "odd_even": 0.6, "attack_ms": 1.0, "decay_db_s": 1.0, "sustain": 1.2}
_NFFT, _HOP = 4096, 256


def _stft_mag(x: np.ndarray) -> np.ndarray:
    _, _, z = signal.stft(x, nperseg=_NFFT, noverlap=_NFFT - _HOP, window="hann", boundary="zeros", padded=True)
    return np.abs(z)


def _local_mag(x: np.ndarray, a: int, b: int) -> tuple[np.ndarray, int]:
    """Magnitude só em volta dos quadros [a, b) — idêntica à da STFT da música inteira nesses quadros
    (segmento alinhado ao hop e com meia janela de folga), sem alocar a STFT inteira (centenas de MB)."""
    lead = -(-(_NFFT // 2) // _HOP) + 4
    g0 = max(0, a - lead)
    i0, i1 = g0 * _HOP, min(len(x), (b + 1) * _HOP + _NFFT)
    _, _, z = signal.stft(np.asarray(x[i0:i1], dtype=np.float64), nperseg=_NFFT, noverlap=_NFFT - _HOP, window="hann", boundary="zeros", padded=True)
    return np.abs(z), g0


def harmonic_descriptor(x: np.ndarray, notes_s: list[tuple[float, float, int]], max_notes: int = 80, mag: np.ndarray | None = None) -> dict:
    if x is None or not notes_s:
        return {}
    fps = SR / _HOP
    df = SR / _NFFT
    n_frames = len(x) // _HOP + 1 if mag is None else mag.shape[1]
    rows = []
    for s, e, p in sorted(notes_s, key=lambda n: -(n[1] - n[0]))[:max_notes]:
        f0 = 440.0 * 2 ** ((p - 69) / 12)
        ks = [k for k in range(1, 13) if k * f0 < SR / 2 - 200]
        if len(ks) < 3:
            continue
        a, b = int(s * fps), int(min(e, s + 0.8) * fps) + 1
        if b - a < 4 or b > n_frames:
            continue
        if mag is None:  # padrão: STFT local por nota (memória constante, qualquer duração de música)
            m_loc, g0 = _local_mag(x, a, b)
            a, b = a - g0, b - g0
        else:
            m_loc = mag
        mag_n = m_loc
        bins = [int(round(k * f0 / df)) for k in ks]
        H = np.array([mag_n[max(0, bn - 1): bn + 2, a:b].max(axis=0) for bn in bins])  # (harmônicos, quadros)
        prof = H[:, : max(2, (b - a) // 2)].mean(axis=1) + 1e-9
        tilt = float(np.log2(np.sum(np.array(ks) * prof) / np.sum(prof)))
        odd = prof[0::2].sum() / (prof[1::2].sum() + 1e-9)
        env = H.sum(axis=0)
        pk = int(np.argmax(env[: max(3, int(0.3 * fps))]))
        attack = pk / fps * 1000.0
        pre = float(np.mean([mag_n[max(0, bn - 1): bn + 2, max(0, a - 3): max(1, a - 1)].max() for bn in bins])) if a >= 3 else 0.0
        if pre > 0.5 * float(env[pk]) / len(bins):  # nota "picotada" no meio de outra (pad sustentado): ataque não confiável
            attack = np.nan
        tail = env[pk:]
        db = 20 * np.log10(tail / (tail[0] + 1e-12) + 1e-9)
        t = np.arange(len(db)) / fps
        decay = float(np.polyfit(t[: max(3, int(0.5 * fps))], db[: max(3, int(0.5 * fps))], 1)[0]) if len(db) >= 3 else 0.0
        sustain = float(np.clip(tail[int(len(tail) * 0.6)] / (tail[0] + 1e-12), 0, 1.5)) if len(tail) > 4 else 0.0
        rows.append((tilt, float(np.clip(np.log2(odd), -3.0, 3.0)), attack, max(-80.0, decay), sustain))
    if len(rows) < 2:
        return {}
    arr = np.array(rows, dtype=np.float64)
    med = [float(np.nanmedian(arr[:, i])) if np.isfinite(arr[:, i]).any() else None for i in range(arr.shape[1])]
    return {k: round(v, 4) for k, v in zip(H_FEATS, med) if v is not None} | {"notes_measured": len(rows)}


def harmonic_distance(a: dict, b: dict) -> float:
    keys = [k for k in H_FEATS if k in a and k in b]
    if not keys:
        return 9.0
    return float(np.sqrt(sum(_H_WEIGHT[k] * ((a[k] - b[k]) / _H_SCALE[k]) ** 2 for k in keys) / sum(_H_WEIGHT[k] for k in keys)))


def library_harmonic(ref: str, catalog, pitch: int, dur_s: float = 1.0) -> dict:  # noqa: ANN001
    key = ("h", ref, pitch)
    with _LOCK:
        if key in _LIB_CACHE:
            return _LIB_CACHE[key]
    from app.music.instruments.synth import Voice

    try:
        y = np.asarray(catalog.render(ref, Voice(pitch, dur_s, 0.85, SR, 7)), dtype=np.float64)
    except Exception:  # noqa: BLE001
        return {}
    y = np.concatenate([np.zeros(_NFFT // 2), y[: int((dur_s + 0.5) * SR)], np.zeros(_NFFT)])
    t0 = (_NFFT // 2) / SR
    feats = harmonic_descriptor(y, [(t0, t0 + dur_s, pitch), (t0 + 0.0001, t0 + dur_s, pitch)])
    if not ref.startswith("sample:"):
        with _LOCK:
            _LIB_CACHE[key] = feats
    return feats
