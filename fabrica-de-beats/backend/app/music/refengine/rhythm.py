"""Grade rítmica da música INTEIRA: batidas, tempo forte (início do compasso), andamento ao longo do tempo e swing.

A grade é a ponte entre segundos e posições musicais: todo evento transcrito vira (compasso, tempo dentro do
compasso). Ela acompanha a música batida a batida, então variações de andamento não desalinham a transcrição.
"""
from __future__ import annotations

from dataclasses import dataclass

import numpy as np
from scipy import ndimage

from app.music.refengine.audio import SR

HOP = 256
FPS = SR / HOP


def onset_env(x: np.ndarray, fmin: float | None = None, fmax: float | None = None) -> np.ndarray:
    """Fluxo espectral (log) numa faixa de frequência. Normalizado 0..1."""
    from app.music.refengine.audio import stft_frames, stft_mag_blocks

    n_fft = 1024
    freqs = np.fft.rfftfreq(n_fft, 1.0 / SR)
    keep = np.ones_like(freqs, dtype=bool)
    if fmin is not None:
        keep &= freqs >= fmin
    if fmax is not None:
        keep &= freqs <= fmax
    flux = np.zeros(stft_frames(len(x), n_fft, HOP))
    prev = None
    for k0, mag in stft_mag_blocks(x, n_fft, HOP):  # em blocos (memória constante); o 1º quadro do bloco usa o último do anterior
        logs = np.log1p(30.0 * mag[keep])
        both = logs if prev is None else np.concatenate([prev, logs], axis=1)
        d = np.maximum(0.0, np.diff(both, axis=1)).sum(axis=0)
        flux[k0 + (1 if prev is None else 0): k0 + logs.shape[1]] = d
        prev = logs[:, -1:]
    flux = np.maximum(flux - ndimage.uniform_filter1d(flux, size=int(0.4 * FPS) | 1), 0.0)
    return (flux / (flux.max() + 1e-12)).astype(np.float64)


@dataclass
class Grid:
    beats: np.ndarray  # instantes (s) de TODAS as batidas, já estendidas para cobrir a música inteira
    origin: int  # índice em `beats` do 1º tempo forte usado como compasso 0
    bpm: float
    bars: int

    def pos(self, t: np.ndarray | float) -> np.ndarray:
        """Segundos -> batidas contadas a partir do compasso 0 (float). Interpola entre batidas reais."""
        idx = np.arange(len(self.beats), dtype=np.float64)
        return np.interp(t, self.beats, idx, left=np.nan, right=np.nan) - self.origin

    def time(self, beat_pos: np.ndarray | float) -> np.ndarray:
        idx = np.arange(len(self.beats), dtype=np.float64)
        return np.interp(np.asarray(beat_pos) + self.origin, idx, self.beats)

    def bar_start_s(self) -> list[float]:
        return [round(float(t), 3) for t in self.time(np.arange(self.bars + 1) * 4.0)]


def _extend(beats: np.ndarray, duration: float) -> np.ndarray:
    if len(beats) < 4:
        return beats
    period_a = float(np.median(np.diff(beats[:8])))
    period_b = float(np.median(np.diff(beats[-8:])))
    head = []
    t = beats[0] - period_a
    while t > -period_a:
        head.append(t)
        t -= period_a
    tail = []
    t = beats[-1] + period_b
    while t < duration + period_b:
        tail.append(t)
        t += period_b
    return np.concatenate([np.array(head[::-1]), beats, np.array(tail)])


def _strength_at(env: np.ndarray, times: np.ndarray, win_s: float = 0.035) -> np.ndarray:
    w = max(1, int(win_s * FPS))
    out = np.zeros(len(times))
    for i, t in enumerate(times):
        c = int(round(t * FPS))
        a, b = max(0, c - w), min(len(env), c + w + 1)
        out[i] = env[a:b].max() if b > a else 0.0
    return out


def track(drums: np.ndarray, bass: np.ndarray, other: np.ndarray, duration: float) -> dict:
    """Batidas + andamento + tempo forte. Devolve {'grid': Grid, 'tempo': {...}, 'envs': {...}}."""
    import librosa

    from app.music.reference import beat_offset, estimate_tempo

    env_drums = onset_env(drums)
    env_all = onset_env(drums + bass + other)
    env = env_drums * 1.0 + 0.5 * env_all if float(np.sqrt(np.mean(drums**2))) > 1e-3 else env_all
    env = env / (env.max() + 1e-12)
    est = estimate_tempo(env, HOP)
    bpm = est["bpm"] or 120.0
    _, frames = librosa.beat.beat_track(onset_envelope=env.astype(np.float32), sr=SR, hop_length=HOP, bpm=bpm, tightness=120, trim=False, units="frames")
    beats = librosa.frames_to_time(frames, sr=SR, hop_length=HOP)
    if len(beats) < 8:  # pouca batida rastreada: grade regular a partir do melhor deslocamento
        off = beat_offset(env, bpm, HOP)
        beats = np.arange(off, duration, 60.0 / bpm)
    tracked = np.asarray(beats, dtype=np.float64)
    beats = _extend(tracked, duration)
    ibi = np.diff(beats)
    local = 60.0 / ndimage.median_filter(ibi, size=9, mode="nearest") if len(ibi) else np.array([bpm])
    core = local[2:-2] if len(local) > 8 else local
    # andamento global = inclinação batida x tempo nas batidas rastreadas (mais preciso que a mediana dos intervalos)
    if len(tracked) >= 8:
        slope = float(np.polyfit(np.arange(len(tracked)), tracked, 1)[0])
        bpm_med = 60.0 / slope
    else:
        bpm_med = float(np.median(core))
    spread = float((np.percentile(core, 95) - np.percentile(core, 5)) / bpm_med) if len(core) else 0.0
    # tempo forte: bumbo e grave caem no 1; caixa raramente; mudança de harmonia costuma cair no 1
    kick_env = onset_env(drums, 30, 150)
    snare_env = onset_env(drums, 180, 2500)
    bass_env = onset_env(bass)
    chroma_change = _harmonic_change(bass + other, beats)
    kick = _strength_at(kick_env, beats)
    snare = _strength_at(snare_env, beats)
    bsn = _strength_at(bass_env, beats)
    scores = []
    for p in range(4):
        sel = np.arange(p, len(beats), 4)
        rest = np.setdiff1d(np.arange(len(beats)), sel)
        s = (kick[sel].mean() - kick[rest].mean()) + 0.6 * (bsn[sel].mean() - bsn[rest].mean()) + 0.8 * (chroma_change[sel].mean() - chroma_change[rest].mean()) - 0.5 * (snare[sel].mean() - snare[rest].mean())
        scores.append(float(s))
    phase = int(np.argmax(scores))
    srt = sorted(scores, reverse=True)
    downbeat_conf = float(np.nan_to_num(np.clip((srt[0] - srt[1]) / (abs(srt[0]) + 1e-6), 0, 1)))
    # compasso 0 = primeiro tempo forte que já tem música (anacruse entra no compasso anterior)
    energy = env_all
    first_sound = float(np.argmax(energy > 0.05) / FPS) if (energy > 0.05).any() else 0.0
    period = 60.0 / max(bpm, 1.0)
    origin = phase  # último tempo forte no/antes do primeiro som (tolerância de 30% de batida)
    while origin + 4 < len(beats) and beats[origin + 4] <= first_sound + 0.3 * period:
        origin += 4
    bars = int(max(1, np.floor((len(beats) - 1 - origin) / 4)))
    last_sound = float((len(energy) - np.argmax(energy[::-1] > 0.03)) / FPS) if (energy > 0.03).any() else duration
    grid = Grid(beats=beats, origin=origin, bpm=bpm_med, bars=bars)
    end_bar = int(np.ceil(float(grid.pos(min(last_sound, beats[-1] - 1e-3))) / 4.0))
    grid.bars = int(max(1, min(bars, end_bar)))
    tempo = {"bpm": round(bpm_med, 1), "confidence": est["confidence"], "alternatives": est["alternatives"], "first_beat_s": round(float(beats[origin]), 3),
             "bars_in_audio": grid.bars, "downbeat_confidence": round(downbeat_conf, 2), "stable": spread < 0.04, "variation_pct": round(spread * 100, 1),
             "range_bpm": [round(float(np.percentile(core, 5)), 1), round(float(np.percentile(core, 95)), 1)] if len(core) else [bpm_med, bpm_med]}
    return {"grid": grid, "tempo": tempo, "envs": {"all": env_all, "drums": env_drums}}


def _harmonic_change(x: np.ndarray, beats: np.ndarray) -> np.ndarray:
    """Distância de croma entre a batida anterior e a seguinte (mudança de acorde)."""
    from app.music.refengine.audio import stft_frames, stft_mag_blocks

    n_fft, hop = 4096, 1024
    freqs = np.fft.rfftfreq(n_fft, 1.0 / SR)
    keep = (freqs >= 55) & (freqs <= 2000)
    pcs = np.round(12 * np.log2(freqs[keep] / 440.0) + 69).astype(int) % 12
    chroma = np.zeros((12, stft_frames(len(x), n_fft, hop)))
    for k0, mag in stft_mag_blocks(x, n_fft, hop):
        sk = mag[keep]
        for pc in range(12):
            chroma[pc, k0: k0 + mag.shape[1]] = sk[pcs == pc].sum(axis=0)
    chroma /= chroma.sum(axis=0, keepdims=True) + 1e-9
    fps = SR / hop
    out = np.zeros(len(beats))
    for i in range(1, len(beats) - 1):
        a, b, c = (int(beats[i - 1] * fps), int(beats[i] * fps), int(beats[i + 1] * fps))
        if a < 0 or b - a < 1 or c - b < 1 or c > chroma.shape[1]:
            continue
        out[i] = float(np.abs(chroma[:, a:b].mean(axis=1) - chroma[:, b:c].mean(axis=1)).sum())
    return out / (out.max() + 1e-9)


# ------------------------------------------------------------------------------------- quantização
STRAIGHT_16 = 0.25
TRIPLET_8 = 1.0 / 3.0


def quantize(beat_pos: float, fine: bool = False) -> tuple[float, float]:
    """Posição (batidas) -> (posição na grade, desvio). `fine`: 1/32 ou tercina de semicolcheia (chimbal, rolos)."""
    straight = 0.125 if fine else STRAIGHT_16
    trip = 1.0 / 6.0 if fine else TRIPLET_8
    q_s = round(beat_pos / straight) * straight
    q_t = round(beat_pos / trip) * trip
    err_s, err_t = beat_pos - q_s, beat_pos - q_t
    q = q_t if (abs(err_t) < 0.6 * abs(err_s) and abs(err_t) < 0.035) else q_s
    return round(q, 4), round(beat_pos - q, 4)


def swing_of(positions: np.ndarray) -> dict:
    """Atraso médio das semicolcheias "fracas" (2ª e 4ª de cada tempo), em fração de semicolcheia."""
    pos = np.asarray(positions, dtype=np.float64)
    if len(pos) < 8:
        return {"swing": None, "feel": "indefinido"}
    s16 = (pos * 4.0) % 2.0
    odd = s16[(s16 > 0.6) & (s16 < 1.5)] - 1.0
    trip = np.abs((pos * 3.0) - np.round(pos * 3.0))
    triplet_share = float(np.mean(trip < 0.06) - np.mean(np.abs(pos * 4 - np.round(pos * 4)) < 0.06) * 0.5)
    swing = float(np.clip(np.median(odd), 0.0, 0.5)) if len(odd) >= 6 else 0.0
    feel = "tercinas" if triplet_share > 0.35 else ("suingado" if swing > 0.12 else "reto")
    return {"swing": round(swing, 3), "feel": feel}
