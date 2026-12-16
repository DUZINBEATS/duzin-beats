"""Transcrição da bateria COMPASSO A COMPASSO (bumbo, caixa/palma, chimbal fechado/aberto e percussão).

Método (transcrição automática de bateria por NMF parcialmente fixa, Wu & Lerch): o espectrograma do stem de
bateria é fatorado em moldes espectrais x ativações. Os moldes de bumbo/caixa/chimbal começam nos espectros dos
PRÓPRIOS sons da biblioteca e se adaptam ao áudio; componentes livres absorvem o resto (vazamento de grave etc.).
Picos das ativações viram ataques; cada ataque é posicionado na grade da música (compasso, tempo) com o seu desvio
de tempo (groove) e a sua força (velocidade).
"""
from __future__ import annotations

import numpy as np
from scipy import ndimage, signal

from app.music.refengine.audio import SR
from app.music.refengine.rhythm import Grid, quantize

N_FFT, HOP = 2048, 256
FPS = SR / HOP
N_MELS = 96
CLASSES = ("kick", "snare", "hat", "perc")
_TEMPLATES: np.ndarray | None = None
_FB: np.ndarray | None = None


def _mel_fb() -> np.ndarray:
    global _FB
    if _FB is None:
        import librosa

        _FB = librosa.filters.mel(sr=SR, n_fft=N_FFT, n_mels=N_MELS, fmin=25.0, fmax=SR / 2).astype(np.float64)
    return _FB


def _spec(x: np.ndarray) -> np.ndarray:
    from app.music.refengine.audio import stft_frames, stft_mag_blocks

    fb = _mel_fb()
    out = np.empty((fb.shape[0], stft_frames(len(x), N_FFT, HOP)))
    for k0, mag in stft_mag_blocks(x, N_FFT, HOP):  # em blocos: memória constante com a duração da música
        out[:, k0: k0 + mag.shape[1]] = fb @ mag
    return out


def library_templates() -> np.ndarray:
    """Moldes (N_MELS x 3) a partir dos sons embutidos: média dos primeiros 60 ms de cada ataque da família."""
    global _TEMPLATES
    if _TEMPLATES is None:
        from app.music.instruments import BUILTIN
        from app.music.instruments.synth import Voice

        fam = {"kick": ["kick.punch", "kick.deep", "kick.tight", "kick.pop"], "snare": ["snare.crisp", "snare.tight", "snare.pop", "clap.classic"], "hat": ["hat.closed", "hat.open"],
               "perc": ["perc.rim", "perc.cowbell", "perc.agogo", "tamborzao.atabaque", "tanta.classic"]}
        cols = []
        for c in CLASSES:
            acc = np.zeros(N_MELS)
            for name in fam[c]:
                spec = BUILTIN["builtin:" + name]
                y = spec.fn(Voice(spec.default_pitch, 0.3, 0.9, SR, 7))
                y = np.concatenate([np.zeros(N_FFT // 2), y, np.zeros(N_FFT)])
                m = _spec(y)[:, : int(0.08 * FPS) + 3]
                acc += m.mean(axis=1) / (m.mean(axis=1).sum() + 1e-12)
            cols.append(acc / len(fam[c]))
        _TEMPLATES = np.stack(cols, axis=1)
    return _TEMPLATES


def _nmf(V: np.ndarray, W0: np.ndarray, n_free: int = 3, iters: int = 60, seed: int = 0) -> tuple[np.ndarray, np.ndarray]:
    """NMF (divergência KL). Moldes de classe fixos na 1ª metade e semi-adaptativos depois."""
    rng = np.random.default_rng(seed)
    k_fix = W0.shape[1]
    W = np.hstack([W0, rng.random((V.shape[0], n_free)) * W0.mean()])
    W /= W.sum(axis=0, keepdims=True) + 1e-12
    H = rng.random((W.shape[1], V.shape[1])) * V.mean() + 1e-6
    eps = 1e-12
    for it in range(iters):
        WH = W @ H + eps
        H *= (W.T @ (V / WH)) / (W.sum(axis=0)[:, None] + eps)
        WH = W @ H + eps
        upd = W * ((V / WH) @ H.T) / (H.sum(axis=1)[None, :] + eps)
        upd /= upd.sum(axis=0, keepdims=True) + eps
        if it < iters // 2:
            W[:, k_fix:] = upd[:, k_fix:]
        else:
            W[:, :k_fix] = 0.5 * upd[:, :k_fix] + 0.5 * W0 / (W0.sum(axis=0, keepdims=True) + eps)
            W[:, k_fix:] = upd[:, k_fix:]
        W /= W.sum(axis=0, keepdims=True) + eps
    return W, H


def _peaks(act: np.ndarray, min_gap_s: float, delta: float) -> np.ndarray:
    a = ndimage.uniform_filter1d(act, 3)
    nov = np.maximum(0.0, np.diff(a, prepend=a[0]))
    nov = nov / (np.percentile(nov, 99.5) + 1e-12)
    base = ndimage.median_filter(nov, size=int(1.0 * FPS) | 1)
    thr = base + delta
    peaks, _ = signal.find_peaks(nov, height=thr, distance=max(1, int(min_gap_s * FPS)))
    return peaks


def _onset_peak_strength(act: np.ndarray, peaks: np.ndarray) -> np.ndarray:
    out = np.array([act[p: p + 4].max() if p < len(act) else 0.0 for p in peaks])
    return out / (np.percentile(out, 95) + 1e-12) if len(out) else out


def transcribe(drums: np.ndarray, grid: Grid) -> dict:
    """Devolve {'bars': [{'kick': [[pos, vel, desvio], ...], ...}], 'summary': {...}, 'hits_s': {...}}."""
    if float(np.sqrt(np.mean(drums**2))) < 2e-4:
        return {"present": False, "bars": [{} for _ in range(grid.bars)], "summary": {}, "hits_s": {}}
    V = _spec(drums)
    V = V / (V.max() + 1e-12)
    W0 = library_templates()
    W, H = _nmf(V, W0)
    acts = {c: H[i] * W[:, i].sum() for i, c in enumerate(CLASSES)}
    params = {"kick": (0.07, 0.10), "snare": (0.07, 0.12), "hat": (0.045, 0.10), "perc": (0.06, 0.14)}
    onsets = {c: _peaks(acts[c], *params[c]) for c in CLASSES}
    strengths = {c: _onset_peak_strength(acts[c], onsets[c]) for c in CLASSES}
    # vazamentos: caixa fraca colada num bumbo, chimbal fraco colado numa caixa
    for weak, strong, ratio in (("snare", "kick", 0.45), ("kick", "snare", 0.35), ("hat", "snare", 0.35), ("hat", "kick", 0.25), ("perc", "snare", 0.4), ("perc", "kick", 0.4)):
        if not len(onsets[weak]) or not len(onsets[strong]):
            continue
        keep = []
        for i, p in enumerate(onsets[weak]):
            near = np.min(np.abs(onsets[strong] - p)) <= 2
            keep.append(not (near and strengths[weak][i] < ratio))
        keep_a = np.array(keep, dtype=bool)
        onsets[weak], strengths[weak] = onsets[weak][keep_a], strengths[weak][keep_a]
    # chimbal aberto x fechado: energia aguda que CONTINUA depois do ataque, medida só até o próximo ataque
    hf = V[int(N_MELS * 0.72):].sum(axis=0)
    all_on = np.sort(np.concatenate([onsets[c] for c in CLASSES]))
    open_flags = []
    for p in onsets["hat"]:
        a = hf[p: p + 3].max() + 1e-9
        nxt = all_on[all_on > p + 2]
        end = min(p + int(0.16 * FPS), int(nxt[0]) - 1 if len(nxt) else len(hf))
        tail = hf[p + int(0.05 * FPS): end]
        open_flags.append(bool(len(tail) >= 3 and tail.mean() / a > 0.35))
    # percussão extra: ataques do stem que nenhuma classe explicou (tom, conga, rimshot...)
    full = ndimage.uniform_filter1d(V.sum(axis=0), 3)
    nov = np.maximum(0.0, np.diff(full, prepend=full[0]))
    nov /= np.percentile(nov, 99.5) + 1e-12
    cand, _ = signal.find_peaks(nov, height=ndimage.median_filter(nov, int(FPS) | 1) + 0.25, distance=int(0.06 * FPS))
    known = np.concatenate([onsets[c] for c in CLASSES])
    extra = np.array([p for p in cand if not len(known) or np.min(np.abs(known - p)) > 3], dtype=int)
    if len(extra):
        onsets["perc"] = np.sort(np.concatenate([onsets["perc"], extra]))
        strengths["perc"] = _onset_peak_strength(acts["perc"] + nov * acts["perc"].max(), onsets["perc"])
    centroid = (np.arange(N_MELS)[:, None] * V).sum(axis=0) / (V.sum(axis=0) + 1e-12) / N_MELS
    hits_s: dict[str, list[tuple[float, float]]] = {"kick": [], "snare": [], "hat": [], "open_hat": [], "perc": []}
    perc_pitch = []
    for c in CLASSES:
        for i, p in enumerate(onsets[c]):
            role = "open_hat" if (c == "hat" and open_flags[i]) else c
            hits_s[role].append((p / FPS, float(strengths[c][i])))
            if c == "perc":
                perc_pitch.append(float(centroid[p: p + 3].mean()))
    # posicionamento na grade
    bars: list[dict] = [{} for _ in range(grid.bars)]
    for role, items in hits_s.items():
        if not items:
            continue
        times = np.array([t for t, _ in items])
        pos = grid.pos(times)
        for k, (b, (_, strength)) in enumerate(zip(pos, items)):
            if not np.isfinite(b) or b < -0.1:
                continue
            q, dev = quantize(float(b), fine=role in ("hat", "open_hat"))
            bar = int(np.floor(q / 4.0 + 1e-9))
            if not (0 <= bar < grid.bars):
                continue
            vel = int(np.clip(round(45 + 82 * np.sqrt(np.clip(strength, 0, 1.2) / 1.2)), 30, 127))
            entry = [round(q - bar * 4.0, 4), vel, dev]
            if role == "perc":
                entry.append(round(perc_pitch[k], 3))
            bucket = bars[bar].setdefault(role, [])
            if not any(abs(e[0] - entry[0]) < 1e-3 for e in bucket):
                bucket.append(entry)
    for b in bars:
        for role in b:
            b[role].sort(key=lambda e: e[0])
    return {"present": True, "bars": bars, "summary": summarize(bars), "hits_s": {k: [round(t, 3) for t, _ in v] for k, v in hits_s.items()}}


def summarize(bars: list[dict]) -> dict:
    out: dict = {}
    n = max(1, len(bars))
    for role in ("kick", "snare", "hat", "open_hat", "perc"):
        grid16 = np.zeros(16)
        count = rolls = 0
        active = 0
        for b in bars:
            ev = b.get(role, [])
            if ev:
                active += 1
            count += len(ev)
            for e in ev:
                grid16[int(round(e[0] * 4)) % 16] += 1
            fine = [e for e in ev if abs(e[0] * 4 - round(e[0] * 4)) > 0.1]
            rolls += len(fine) >= 3
        if count == 0:
            continue
        out[role] = {"hits_per_bar": round(count / n, 2), "bars_active": active, "grid16": (grid16 / max(1, active)).round(2).tolist(), "bars_with_rolls": rolls}
    return out
