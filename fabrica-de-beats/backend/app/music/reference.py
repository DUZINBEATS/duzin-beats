"""Análise REAL de áudio de referência (NumPy/SciPy): andamento, tom, seções, ritmo e energia.

Nada aqui é "simulado": tudo é calculado do sinal. Limites honestos (também devolvidos em `warnings`):
 - o andamento pode errar por uma oitava (metade/dobro); as alternativas são devolvidas;
 - o tom é uma estimativa por perfil de acordes (Krumhansl-Schmuckler) e perde precisão com música atonal, muito percussiva ou curta;
 - as seções vêm da mudança de timbre/harmonia, não de "letra" ou compasso musical.
"""
from __future__ import annotations

import math
from typing import Any

import numpy as np
from scipy import ndimage, signal

SR = 22050
NAMES = ("C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B")
_MAJOR = np.array([6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88])
_MINOR = np.array([6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17])
MAX_ANALYSIS_S = 360.0


def _mono(audio: np.ndarray, sr: int) -> np.ndarray:
    x = np.asarray(audio, dtype=np.float64)
    if x.ndim == 2:
        x = x.mean(axis=1)
    if sr != SR:
        g = math.gcd(sr, SR)
        x = signal.resample_poly(x, SR // g, sr // g)
    return x


def _stft(x: np.ndarray, n_fft: int, hop: int) -> np.ndarray:
    _, _, z = signal.stft(x, nperseg=n_fft, noverlap=n_fft - hop, window="hann", boundary="zeros", padded=True)
    return np.abs(z)


def _onset_envelope(x: np.ndarray, hop: int = 256) -> np.ndarray:
    s = _stft(x, 1024, hop)
    logs = np.log1p(30.0 * s)  # compressão: batidas fracas também contam
    flux = np.maximum(0.0, np.diff(logs, axis=1)).sum(axis=0)
    flux = np.concatenate([[0.0], flux])
    flux -= ndimage.uniform_filter1d(flux, size=int(0.5 * SR / hop) | 1)  # remove tendência
    flux = np.maximum(flux, 0.0)
    return flux / (flux.max() + 1e-12)


def estimate_tempo(onset: np.ndarray, hop: int = 256) -> dict:
    fps = SR / hop
    n = len(onset)
    if n < fps * 4:
        return {"bpm": None, "confidence": 0.0, "alternatives": []}
    ac = signal.correlate(onset, onset, mode="full", method="fft")[n - 1:]
    ac = ac / (ac[0] + 1e-12)
    bpms = np.arange(55.0, 200.5, 0.25)
    lags = 60.0 * fps / bpms
    score = np.interp(lags, np.arange(len(ac)), ac)
    # soma harmônicos (batida, 2x, 4x): fortalece o andamento verdadeiro
    for mult, w in ((2, 0.5), (4, 0.25)):
        if mult * lags.max() < len(ac):
            score = score + w * np.interp(lags * mult, np.arange(len(ac)), ac)
    prior = np.exp(-0.5 * (np.log2(bpms / 128.0) / 0.8) ** 2)  # preferência suave por faixas comuns (reduz erro de oitava)
    weighted = score * prior
    best = int(np.argmax(weighted))
    bpm = float(bpms[best])
    peaks, _ = signal.find_peaks(weighted, distance=int(4 / 0.25))
    ranked = sorted(peaks, key=lambda i: -weighted[i])
    alts = [round(float(bpms[i]), 1) for i in ranked if abs(bpms[i] - bpm) > 3][:3]
    conf = float(np.clip((weighted[best] - np.median(weighted)) / (weighted[best] + 1e-9), 0.0, 1.0))
    return {"bpm": round(bpm, 1), "confidence": round(conf, 2), "alternatives": alts}


def beat_offset(onset: np.ndarray, bpm: float, hop: int = 256) -> float:
    """Segundo em que cai a primeira batida (melhor alinhamento da grade com os ataques)."""
    fps = SR / hop
    period = 60.0 * fps / bpm
    best, best_score = 0.0, -1.0
    for off in np.arange(0.0, period, 0.5):
        idx = np.arange(off, len(onset) - 1, period).astype(int)
        s = float(onset[idx].sum())
        if s > best_score:
            best, best_score = off, s
    return round(best / fps, 3)


def _harmonic_chroma(x: np.ndarray) -> np.ndarray:
    n_fft, hop = 4096, 2048
    s = _stft(x, n_fft, hop)
    harm = ndimage.median_filter(s, size=(1, 17))
    perc = ndimage.median_filter(s, size=(17, 1))
    mask = harm**2 / (harm**2 + perc**2 + 1e-12)
    h = s * mask
    freqs = np.fft.rfftfreq(n_fft, 1.0 / SR)
    keep = (freqs >= 65.0) & (freqs <= 2200.0)
    pitch = np.round(12 * np.log2(freqs[keep] / 440.0) + 69).astype(int) % 12
    chroma = np.zeros((12, h.shape[1]))
    for pc in range(12):
        chroma[pc] = (h[keep][pitch == pc] ** 2).sum(axis=0)
    return chroma


def _bass_chroma(x: np.ndarray) -> np.ndarray:
    """Classes de altura do GRAVE (baixo/808 costumam tocar a fundamental). FFT longa: em 55 Hz um semitom tem ~3 Hz."""
    n_fft, hop = 16384, 8192
    s = _stft(x, n_fft, hop)
    freqs = np.fft.rfftfreq(n_fft, 1.0 / SR)
    keep = (freqs >= 40.0) & (freqs <= 260.0)
    pitch = np.round(12 * np.log2(freqs[keep] / 440.0) + 69).astype(int) % 12
    power = (s[keep] ** 2).sum(axis=1)
    out = np.zeros(12)
    for pc in range(12):
        out[pc] = power[pitch == pc].sum()
    return out


def estimate_key(x: np.ndarray) -> dict:
    chroma = _harmonic_chroma(x)
    mid = chroma.sum(axis=1) / (chroma.sum() + 1e-12)
    bass = _bass_chroma(x)
    bass = bass / (bass.sum() + 1e-12)
    vec = np.log1p((mid + 1.2 * bass) * 100.0)
    if not np.isfinite(vec).all() or vec.std() < 1e-6:
        return {"tonic": None, "mode": None, "confidence": 0.0, "relative": None, "candidates": []}
    scores = []
    for tonic in range(12):
        for mode, profile in (("major", _MAJOR), ("minor", _MINOR)):
            scores.append((float(np.corrcoef(vec, np.roll(profile, tonic))[0, 1]), tonic, mode))
    scores.sort(reverse=True)
    best, second = scores[0], scores[1]
    rel_tonic = (best[1] + (9 if best[2] == "major" else 3)) % 12  # relativa: mesmas notas (A maior = F# menor)
    return {"tonic": NAMES[best[1]], "mode": best[2], "confidence": round(float(np.clip((best[0] - second[0]) * 4 + max(0.0, best[0]) * 0.3, 0.0, 1.0)), 2),
            "relative": {"tonic": NAMES[rel_tonic], "mode": "minor" if best[2] == "major" else "major"},
            "candidates": [{"tonic": NAMES[t], "mode": m, "score": round(sc, 3)} for sc, t, m in scores[:3]]}


def _features(x: np.ndarray) -> np.ndarray:
    """Vetor por janela (~0,5 s): timbre (log-espectro em 20 bandas) + harmonia (croma). Base da segmentação."""
    n_fft, hop = 2048, 1024
    s = _stft(x, n_fft, hop)
    edges = np.unique(np.geomspace(2, s.shape[0] - 1, 21).astype(int))
    bands = np.stack([s[a:b].mean(axis=0) for a, b in zip(edges[:-1], edges[1:])])
    timbre = np.log1p(40 * bands)
    chroma = _harmonic_chroma(x)
    chroma = np.log1p(chroma / (chroma.max(axis=0, keepdims=True) + 1e-12) * 10)
    frames = min(timbre.shape[1], chroma.shape[1] * 2)
    t = timbre[:, :frames]
    c = np.repeat(chroma, 2, axis=1)[:, :frames]
    f = np.vstack([t, c])
    win = max(1, int(0.5 * SR / hop))
    k = f.shape[1] // win
    f = f[:, : k * win].reshape(f.shape[0], k, win).mean(axis=2)
    f = (f - f.mean(axis=1, keepdims=True)) / (f.std(axis=1, keepdims=True) + 1e-9)
    return f


def find_sections(x: np.ndarray, duration: float) -> list[dict]:
    f = _features(x)
    n = f.shape[1]
    step = duration / max(1, n)
    if n < 12:
        return [{"start": 0.0, "end": round(duration, 2), "label": "A"}]
    norm = f / (np.linalg.norm(f, axis=0, keepdims=True) + 1e-9)
    ssm = norm.T @ norm
    half = max(3, min(8, n // 6))
    kernel = np.outer(np.r_[-np.ones(half), np.ones(half)], np.r_[-np.ones(half), np.ones(half)]) * np.outer(np.hanning(2 * half), np.hanning(2 * half))
    novelty = np.zeros(n)
    padded = np.pad(ssm, half, mode="edge")
    for i in range(n):
        novelty[i] = (padded[i : i + 2 * half, i : i + 2 * half] * kernel).sum()
    novelty = np.maximum(novelty, 0)
    thr = novelty.mean() + 1.0 * novelty.std()
    peaks, _ = signal.find_peaks(novelty, height=thr, distance=max(3, int(6.0 / step)))
    bounds = [0] + [int(p) for p in peaks] + [n]
    segs = [(a, b) for a, b in zip(bounds[:-1], bounds[1:]) if b > a]
    means = [norm[:, a:b].mean(axis=1) for a, b in segs]
    labels: list[int] = []
    for i, m in enumerate(means):
        sims = [float(m @ means[j] / (np.linalg.norm(m) * np.linalg.norm(means[j]) + 1e-9)) for j in range(i)]
        match = [j for j, sv in enumerate(sims) if sv > 0.88]
        labels.append(labels[match[0]] if match else (max(labels) + 1 if labels else 0))
    rms = np.sqrt(ndimage.uniform_filter1d(x**2, size=int(0.5 * SR)))
    out = []
    for (a, b), lab in zip(segs, labels):
        start, end = a * step, min(duration, b * step)
        seg = rms[int(start * SR): max(int(start * SR) + 1, int(end * SR))]
        out.append({"start": round(start, 2), "end": round(end, 2), "label": chr(65 + lab % 26), "energy_db": round(20 * math.log10(float(np.sqrt(np.mean(seg**2))) + 1e-9), 1)})
    return out


def rhythm_profile(onset: np.ndarray, bpm: float, offset_s: float, hop: int = 256) -> dict:
    fps = SR / hop
    peaks, _ = signal.find_peaks(onset, height=0.12, distance=max(1, int(0.045 * fps)))
    dur = len(onset) / fps
    if len(peaks) < 8 or not bpm:
        return {"onsets_per_second": round(len(peaks) / max(dur, 1e-9), 2), "syncopation": None, "swing": None}
    sixteenth = 60.0 / bpm / 4
    pos = ((peaks / fps) - offset_s) / sixteenth
    phase = pos - np.round(pos)
    grid = np.round(pos).astype(int) % 16
    on_beat = np.isin(grid, (0, 4, 8, 12))
    sync = float(np.mean(~on_beat))
    off16 = (grid % 2 == 1) & (np.abs(phase) < 0.45)
    swing = float(np.clip(np.mean(phase[off16]) / 2.0, -0.2, 0.34)) if off16.sum() >= 4 else None
    return {"onsets_per_second": round(len(peaks) / dur, 2), "syncopation": round(sync, 2), "swing": None if swing is None else round(max(0.0, swing), 3), "timing_spread_ms": round(float(np.std(phase) * sixteenth * 1000), 1)}


def analyze_reference(audio: np.ndarray, sr: int) -> dict[str, Any]:
    x = _mono(audio, sr)
    full_duration = len(x) / SR
    warnings: list[str] = []
    if full_duration > MAX_ANALYSIS_S:
        x = x[: int(MAX_ANALYSIS_S * SR)]
        warnings.append(f"Só os primeiros {int(MAX_ANALYSIS_S // 60)} minutos foram analisados.")
    duration = len(x) / SR
    peak = float(np.abs(x).max()) if len(x) else 0.0
    if duration < 3.0 or peak < 1e-3:
        return {"status": "failed", "reason": "audio_too_short_or_silent", "duration_s": round(full_duration, 2), "warnings": ["Áudio curto demais ou em silêncio: não há o que analisar."]}
    if duration < 8.0:
        warnings.append("Trecho curto (menos de 8 s): andamento e tom ficam menos confiáveis.")
    onset = _onset_envelope(x)
    tempo = estimate_tempo(onset)
    offset = beat_offset(onset, tempo["bpm"]) if tempo["bpm"] else 0.0
    key = estimate_key(x)
    if tempo["confidence"] < 0.25:
        warnings.append("Andamento pouco claro (ritmo irregular, sem percussão marcada ou trecho curto).")
    if key["confidence"] < 0.25:
        warnings.append("Tom incerto (música atonal, muito percussiva ou com pouca harmonia).")
    if tempo["bpm"]:
        warnings.append("Andamento pode estar no dobro ou na metade do real; veja as alternativas.") if tempo["alternatives"] else None
    sections = find_sections(x, duration)
    spec = np.abs(np.fft.rfft(x[: min(len(x), SR * 60)] * np.hanning(min(len(x), SR * 60)))) ** 2
    freqs = np.fft.rfftfreq(min(len(x), SR * 60), 1 / SR)
    centroid = float((freqs * spec).sum() / (spec.sum() + 1e-12))
    low = float(spec[freqs < 150].sum() / (spec.sum() + 1e-12))
    rms = float(np.sqrt(np.mean(x**2)))
    bars = None if not tempo["bpm"] else round(duration / (60.0 / tempo["bpm"] * 4), 1)
    return {
        "status": "done", "duration_s": round(full_duration, 2), "analyzed_s": round(duration, 2), "tempo": {**tempo, "first_beat_s": offset, "bars_in_audio": bars}, "key": key,
        "sections": sections, "rhythm": rhythm_profile(onset, tempo["bpm"], offset) if tempo["bpm"] else {},
        "loudness": {"rms_dbfs": round(20 * math.log10(rms + 1e-9), 1), "peak_dbfs": round(20 * math.log10(peak + 1e-9), 1)}, "spectrum": {"centroid_hz": round(centroid), "low_share": round(low, 2)},
        "warnings": warnings,
        "suggestion": {"bpm": tempo["bpm"], "tonic": key["tonic"], "mode": key["mode"], "bars": int(min(16, max(2, round((bars or 8) / 4) * 4))) if bars else 8,
                       "note": "Sugestão calculada do áudio; confirme de ouvido antes de usar." if (tempo["confidence"] >= 0.25 and key["confidence"] >= 0.25) else "Confiança baixa: ajuste BPM e tom manualmente."},
    }
