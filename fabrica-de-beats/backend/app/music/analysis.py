"""Medições objetivas do áudio renderizado (usadas nos testes e nos relatórios de evidência)."""
from __future__ import annotations

import numpy as np


def measure(audio: np.ndarray, sr: int) -> dict:
    mono = audio.mean(axis=1) if audio.ndim == 2 else audio
    mono = mono.astype(np.float64)
    peak = float(np.abs(audio).max()) if audio.size else 0.0
    rms = float(np.sqrt(np.mean(mono ** 2))) if mono.size else 0.0
    frame = max(int(sr * 0.01), 1)
    nfr = len(mono) // frame
    frames = mono[: nfr * frame].reshape(nfr, frame)
    frame_rms = np.sqrt((frames ** 2).mean(axis=1) + 1e-20)
    win = 2048
    spec_c, flux, bands, power = [], [], np.zeros(3), np.zeros(3)
    prev = None
    hann = np.hanning(win)
    for i in range(0, max(len(mono) - win, 1), 1024):
        seg = mono[i:i + win]
        if len(seg) < win:
            break
        mag = np.abs(np.fft.rfft(seg * hann))
        freqs = np.fft.rfftfreq(win, 1 / sr)
        total = mag.sum() + 1e-12
        pw = mag ** 2
        power += [pw[freqs < 150].sum(), pw[(freqs >= 150) & (freqs < 2000)].sum(), pw[freqs >= 2000].sum()]
        spec_c.append(float((mag * freqs).sum() / total))
        bands += [mag[freqs < 150].sum(), mag[(freqs >= 150) & (freqs < 2000)].sum(), mag[freqs >= 2000].sum()]
        if prev is not None:
            flux.append(float(np.maximum(mag - prev, 0).sum()))
        prev = mag
    flux_a = np.array(flux) if flux else np.zeros(1)
    thr = flux_a.mean() + 1.2 * flux_a.std()
    onsets = int(((flux_a[1:-1] > flux_a[:-2]) & (flux_a[1:-1] >= flux_a[2:]) & (flux_a[1:-1] > thr)).sum()) if len(flux_a) > 3 else 0
    band_share = (bands / (bands.sum() + 1e-12)).round(4).tolist()
    corr = float(np.corrcoef(audio[:, 0], audio[:, 1])[0, 1]) if audio.ndim == 2 and audio[:, 0].std() > 1e-9 and audio[:, 1].std() > 1e-9 else 1.0
    return {
        "duration_s": round(len(mono) / sr, 3), "peak": round(peak, 4), "peak_dbfs": round(float(20 * np.log10(peak + 1e-12)), 2),
        "rms_dbfs": round(float(20 * np.log10(rms + 1e-12)), 2), "silence_ratio": round(float((frame_rms < 10 ** (-60 / 20)).mean()), 4) if nfr else 1.0,
        "clipped_samples": int((np.abs(audio) >= 0.999).sum()), "dc_offset": round(float(mono.mean()), 6) if mono.size else 0.0,
        "spectral_centroid_hz": round(float(np.mean(spec_c)), 1) if spec_c else 0.0, "band_share_low_mid_high": band_share, "power_share_low_mid_high": (power / (power.sum() + 1e-12)).round(4).tolist(),
        "onsets": onsets, "stereo_correlation": round(corr, 4), "finite": bool(np.isfinite(audio).all()),
    }


def audio_problems(audio: np.ndarray, sr: int, expected_duration_s: float | None = None) -> list[str]:
    """Códigos de problemas GRAVES do áudio renderizado: nan, silence, clipping, duration, low_heavy, no_highs."""
    m = measure(audio, sr)
    problems: list[str] = []
    if not m["finite"]:
        problems.append("nan")
    if m["silence_ratio"] > 0.5 or m["peak"] < 0.02:
        problems.append("silence")
    if m["clipped_samples"] > 0:
        problems.append("clipping")
    if expected_duration_s is not None and abs(m["duration_s"] - expected_duration_s) > 0.05:
        problems.append("duration")
    low, mid, high = m["power_share_low_mid_high"]
    if low > 0.93:
        problems.append("low_heavy")
    if mid + high < 0.04:
        problems.append("no_highs")
    return problems
