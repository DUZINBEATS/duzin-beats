"""Tonalidade, acordes batida a batida e progressões da música inteira.

Croma (12 classes de altura) por batida, calculado sobre baixo + "outros" (voz e bateria ficam fora). Acordes por
modelos (templates) das qualidades que o motor sabe tocar (theory.CHORDS), com bônus para a nota do baixo e
suavização por Viterbi (troca de acorde custa; acordes mudam em geral no tempo forte).
"""
from __future__ import annotations

import numpy as np

from app.music.refengine.audio import SR
from app.music.refengine.rhythm import Grid
from app.music.theory import CHORDS, NOTE_NAMES, SCALES

_MAJOR = np.array([6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88])
_MINOR = np.array([6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17])
QUALITIES = ("maj", "min", "dim", "sus4", "maj7", "min7", "dom7")


def chroma_per_beat(x: np.ndarray, grid: Grid, fmin: float = 55.0, fmax: float = 2000.0) -> np.ndarray:
    """(n_batidas_da_grade, 12). Linha i = batida i a partir do compasso 0."""
    from app.music.refengine.audio import stft_frames, stft_mag_blocks

    n_fft, hop = 4096, 512
    freqs = np.fft.rfftfreq(n_fft, 1.0 / SR)
    keep = (freqs >= fmin) & (freqs <= fmax)
    pcs = np.round(12 * np.log2(freqs[keep] / 440.0) + 69).astype(int) % 12
    # duas passadas em blocos (máximo global, depois croma): sem alocar o espectrograma inteiro
    peak = max((float(mag[keep].max()) for _, mag in stft_mag_blocks(x, n_fft, hop)), default=0.0)
    chroma = np.zeros((12, stft_frames(len(x), n_fft, hop)))
    for k0, mag in stft_mag_blocks(x, n_fft, hop):
        sk = np.log1p(50.0 * mag[keep] / (peak + 1e-12))
        for pc in range(12):
            chroma[pc, k0: k0 + mag.shape[1]] = sk[pcs == pc].sum(axis=0)
    fps = SR / hop
    n = grid.bars * 4
    t = grid.time(np.arange(n + 1, dtype=np.float64))
    out = np.zeros((n, 12))
    for i in range(n):
        a, b = int(t[i] * fps), max(int(t[i] * fps) + 1, int(t[i + 1] * fps))
        if 0 <= a < chroma.shape[1]:
            out[i] = chroma[:, a:min(b, chroma.shape[1])].mean(axis=1)
    return out


def estimate_key(chroma: np.ndarray, bass_chroma: np.ndarray) -> dict:
    mid = chroma.sum(axis=0)
    mid = mid / (mid.sum() + 1e-12)
    bass = bass_chroma.sum(axis=0)
    bass = bass / (bass.sum() + 1e-12)
    vec = np.log1p((mid + 1.2 * bass) * 100.0)
    if not np.isfinite(vec).all() or vec.std() < 1e-6:
        return {"tonic": None, "mode": None, "confidence": 0.0, "candidates": []}
    scores = []
    for tonic in range(12):
        for mode, profile in (("major", _MAJOR), ("minor", _MINOR)):
            scores.append((float(np.corrcoef(vec, np.roll(profile, tonic))[0, 1]), tonic, mode))
    scores.sort(reverse=True)
    best, second = scores[0], scores[1]
    rel = (best[1] + (9 if best[2] == "major" else 3)) % 12
    conf = float(np.clip((best[0] - second[0]) * 4 + max(0.0, best[0]) * 0.3, 0.0, 1.0))
    # relativa (mesmas notas) empatada: a decisão vem do baixo; registramos a ambiguidade
    ambiguous = second[1] == rel and second[2] != best[2] and best[0] - second[0] < 0.03
    return {"tonic": NOTE_NAMES[best[1]], "mode": best[2], "confidence": round(conf, 2), "ambiguous_relative": bool(ambiguous),
            "candidates": [{"tonic": NOTE_NAMES[t], "mode": m, "score": round(sc, 3)} for sc, t, m in scores[:3]]}


def _templates() -> tuple[np.ndarray, list[tuple[int, str]]]:
    rows, labels = [], []
    for root in range(12):
        for q in QUALITIES:
            v = np.zeros(12)
            for k, iv in enumerate(CHORDS[q]):
                v[(root + iv) % 12] += 1.0 if k < 3 else 0.6
            rows.append(v / np.linalg.norm(v))
            labels.append((root, q))
    return np.array(rows), labels


def chords(chroma: np.ndarray, bass_chroma: np.ndarray, key: dict) -> list[dict]:
    """Acordes por batida com Viterbi. Devolve segmentos [{'beat', 'beats', 'root', 'quality', 'confidence'}]."""
    n = len(chroma)
    if n == 0:
        return []
    T, labels = _templates()
    energy = chroma.sum(axis=1)
    c = chroma / (np.linalg.norm(chroma, axis=1, keepdims=True) + 1e-12)
    b = bass_chroma / (bass_chroma.sum(axis=1, keepdims=True) + 1e-12)
    emis = c @ T.T  # (n, K) similaridade de cosseno
    roots = np.array([r for r, _ in labels])
    emis = emis + 0.5 * b[:, roots]
    # acordes fora da tonalidade custam um pouco (não proíbe: empréstimo modal existe)
    if key.get("tonic"):
        tpc = NOTE_NAMES.index(key["tonic"])
        scale = {(tpc + s) % 12 for s in SCALES[key["mode"]]}
        diatonic = np.array([all((r + iv) % 12 in scale for iv in CHORDS[q][:3]) for r, q in labels])
        emis = emis + 0.08 * diatonic
    simple = np.array([q in ("maj", "min") for _, q in labels])
    emis = emis + 0.06 * simple
    K = len(labels)
    switch = 0.22
    score = emis[0].copy()
    back = np.zeros((n, K), dtype=np.int32)
    for i in range(1, n):
        downbeat_bonus = 0.12 if i % 4 == 0 else (0.04 if i % 2 == 0 else 0.0)
        best_prev = int(np.argmax(score))
        stay = score
        move = score[best_prev] - switch + downbeat_bonus
        choose_move = move > stay
        back[i] = np.where(choose_move, best_prev, np.arange(K))
        score = np.where(choose_move, move, stay) + emis[i]
    path = np.zeros(n, dtype=np.int32)
    path[-1] = int(np.argmax(score))
    for i in range(n - 1, 0, -1):
        path[i - 1] = back[i, path[i]]
    silent = energy < 0.05 * (np.percentile(energy, 90) + 1e-12)
    segs: list[dict] = []
    for i, k in enumerate(path):
        lab = None if silent[i] else labels[k]
        if segs and segs[-1]["_lab"] == lab:
            segs[-1]["beats"] += 1
            segs[-1]["_conf"].append(float(emis[i, k]))
        else:
            segs.append({"beat": i, "beats": 1, "_lab": lab, "_conf": [float(emis[i, k])]})
    out = []
    for s in segs:
        if s["_lab"] is None:
            out.append({"beat": s["beat"], "beats": s["beats"], "root": None, "quality": None, "confidence": 0.0})
            continue
        r, q = s["_lab"]
        out.append({"beat": s["beat"], "beats": s["beats"], "root": int(r), "quality": q, "name": NOTE_NAMES[r] + ("" if q == "maj" else q.replace("min", "m")),
                    "confidence": round(float(np.clip(np.mean(s["_conf"]) - 0.5, 0, 1) * 2), 2)})
    return out


def per_bar(segments: list[dict], bars: int) -> list[dict | None]:
    """Acorde predominante de cada compasso (o que mais dura nele)."""
    out: list[dict | None] = []
    for bar in range(bars):
        a, b = bar * 4, bar * 4 + 4
        best, best_len = None, 0
        for s in segments:
            ov = min(b, s["beat"] + s["beats"]) - max(a, s["beat"])
            if ov > best_len and s.get("root") is not None:
                best, best_len = s, ov
        out.append(None if best is None else {"root": best["root"], "quality": best["quality"]})
    return out


def roman(root: int, quality: str, key: dict) -> str:
    if not key.get("tonic"):
        return "?"
    tpc = NOTE_NAMES.index(key["tonic"])
    iv = (root - tpc) % 12
    names = {0: "I", 1: "bII", 2: "II", 3: "bIII", 4: "III", 5: "IV", 6: "#IV", 7: "V", 8: "bVI", 9: "VI", 10: "bVII", 11: "VII"}
    r = names[iv]
    minorish = quality in ("min", "min7", "dim", "m7b5", "min9")
    return (r.lower() if minorish else r) + ("°" if quality == "dim" else "7" if quality in ("dom7", "min7") else "")


def loops(bar_chords: list[dict | None], key: dict) -> list[dict]:
    """Progressões que se repetem (2, 4 ou 8 compassos), em graus relativos à tonalidade."""
    seqs: dict[tuple, int] = {}
    for size in (8, 4, 2):
        for i in range(0, len(bar_chords) - size + 1, 2):
            win = bar_chords[i:i + size]
            if any(c is None for c in win):
                continue
            key_t = tuple((c["root"], c["quality"]) for c in win)
            if len(set(key_t)) < 2:
                continue
            seqs[key_t] = seqs.get(key_t, 0) + 1
    ranked = sorted(seqs.items(), key=lambda kv: (kv[1] * len(kv[0]), len(kv[0])), reverse=True)
    out = []
    for seq, count in ranked[:3]:
        if count < 2:
            continue
        out.append({"bars": len(seq), "count": count, "chords": [NOTE_NAMES[r] + ("" if q == "maj" else q.replace("min", "m")) for r, q in seq],
                    "degrees": [roman(r, q, key) for r, q in seq]})
    return out


def harmonic_rhythm(segments: list[dict]) -> float:
    real = [s for s in segments if s.get("root") is not None]
    return round(float(np.mean([s["beats"] for s in real])), 2) if real else 0.0


def resolve_relative(key: dict, bar_chords: list[dict | None]) -> dict:
    """Maior x relativa menor quase empatadas: decide pelo acorde que abre as frases e pelo que mais dura."""
    cands = key.get("candidates") or []
    if not key.get("tonic") or len(cands) < 2:
        return key
    a, b = cands[0], cands[1]
    ta, tb = NOTE_NAMES.index(a["tonic"]), NOTE_NAMES.index(b["tonic"])
    relatives = a["mode"] != b["mode"] and (tb - ta) % 12 in (3, 9)
    if not relatives or a["score"] - b["score"] > 0.06:
        return key

    def weight(tonic_pc: int, mode: str) -> float:
        q = ("min", "min7") if mode == "minor" else ("maj", "maj7", "dom7")
        w = 0.0
        for i, c in enumerate(bar_chords):
            if c and c["root"] == tonic_pc and c["quality"] in q:
                w += 3.0 if i % 4 == 0 else 1.0
        return w

    wa, wb = weight(ta, a["mode"]), weight(tb, b["mode"])
    if wb > wa * 1.2:
        return {**key, "tonic": b["tonic"], "mode": b["mode"], "ambiguous_relative": True, "resolved_by": "acordes"}
    return {**key, "ambiguous_relative": True}


def key_from_chords(key: dict, chroma: np.ndarray, bass_chroma: np.ndarray, bar_chords: list[dict | None]) -> dict:
    """Funde o perfil de croma (Krumhansl) com a função dos acordes (diatônicos, tônica abrindo frases).

    O croma sozinho erra muito por quinta (G maior x C maior) e por relativa; os acordes desempatam.
    """
    real = [(i, c) for i, c in enumerate(bar_chords) if c]
    if len(real) < 4:
        return key
    mid = chroma.sum(axis=0) / (chroma.sum() + 1e-12)
    bass = bass_chroma.sum(axis=0) / (bass_chroma.sum() + 1e-12)
    vec = np.log1p((mid + 1.2 * bass) * 100.0)
    scored = []
    for tonic in range(12):
        for mode, profile in (("major", _MAJOR), ("minor", _MINOR)):
            corr = float(np.corrcoef(vec, np.roll(profile, tonic))[0, 1])
            scale = {(tonic + st) % 12 for st in SCALES[mode]}
            tq = ("min", "min7") if mode == "minor" else ("maj", "maj7")
            sc = 0.0
            for i, c in real:
                notes = {(c["root"] + iv) % 12 for iv in CHORDS[c["quality"]][:3]}
                sc += 1.0 if notes <= scale else -1.0
                if c["root"] == tonic and c["quality"] in tq:
                    # tônica abre frases (4 e, mais forte, 8 compassos) e costuma abrir a música
                    sc += 1.5 + (1.5 if i % 4 == 0 else 0.0) + (1.5 if i % 8 == 0 else 0.0) + (2.0 if i == real[0][0] else 0.0) + (0.5 if i == real[-1][0] else 0.0)
            scored.append((corr + 0.6 * sc / len(real), corr, tonic, mode))
    scored.sort(reverse=True)
    best, second = scored[0], scored[1]
    conf = float(np.clip((best[0] - second[0]) * 2.5 + max(0.0, best[1]) * 0.3, 0.0, 1.0))
    return {**key, "tonic": NOTE_NAMES[best[2]], "mode": best[3], "confidence": round(conf, 2), "method": "croma+acordes",
            "candidates": [{"tonic": NOTE_NAMES[t], "mode": m, "score": round(f, 3)} for f, _, t, m in scored[:3]]}


def symbolic_chroma(notes: list[list], n_beats: int) -> np.ndarray:
    """Croma por batida a partir de notas transcritas [compasso, pos, dur, pitch, vel, ...] (sem a melodia de cima)."""
    out = np.zeros((n_beats, 12))
    for n in notes:
        start = n[0] * 4 + n[1]
        end = start + max(0.25, n[2])
        b0, b1 = int(np.floor(start)), int(np.ceil(end))
        for b in range(max(0, b0), min(n_beats, b1)):
            ov = min(end, b + 1) - max(start, b)
            if ov > 0:
                out[b, n[3] % 12] += ov * (n[4] / 100.0)
    return out


def blend(audio: np.ndarray, symbolic: np.ndarray, w: float = 1.0) -> np.ndarray:
    if symbolic.sum() <= 0:
        return audio
    a = audio / (audio.sum(axis=1, keepdims=True) + 1e-9)
    s = symbolic / (symbolic.sum(axis=1, keepdims=True) + 1e-9)
    return a + w * s
