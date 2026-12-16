"""Estrutura da música inteira, compasso a compasso: seções, quem toca em cada uma, entradas, saídas e pausas.

Cada compasso vira um vetor (energia de cada stem, ataques de bateria, croma). Fronteiras de seção = pontos de
maior novidade (curva de novidade de Foote sobre a matriz de autossimilaridade), alinhadas a frases de 4
compassos (2 quando a música é curta). Seções parecidas recebem a mesma letra (A, B, C...); os nomes (Intro,
Verso, Refrão...) são uma ESTIMATIVA por energia, repetição e posição, e vêm marcados como tal.
"""
from __future__ import annotations

import numpy as np
from scipy import ndimage

from app.music.refengine.audio import SR
from app.music.refengine.rhythm import Grid

ROLES = ("drums", "bass", "other", "vocals")


def bar_energy(x: np.ndarray | None, grid: Grid) -> np.ndarray:
    if x is None:
        return np.zeros(grid.bars)
    t = grid.time(np.arange(grid.bars + 1) * 4.0)
    out = np.zeros(grid.bars)
    for i in range(grid.bars):
        a, b = int(max(0, t[i]) * SR), int(max(0, t[i + 1]) * SR)
        seg = x[a:b]
        out[i] = float(np.sqrt(np.mean(seg**2))) if len(seg) else 0.0
    return out


def _foote(ssm: np.ndarray, k: int) -> np.ndarray:
    n = len(ssm)
    sign = np.ones((2 * k, 2 * k))
    sign[:k, k:] = -1
    sign[k:, :k] = -1
    g = np.outer(np.hanning(2 * k), np.hanning(2 * k)) * sign
    pad = np.pad(ssm, k, mode="edge")
    return np.array([float((pad[i:i + 2 * k, i:i + 2 * k] * g).sum()) for i in range(n)])


def segment(stems: dict, grid: Grid, drum_bars: list[dict], bar_chroma: np.ndarray) -> dict:
    n = grid.bars
    energies = {r: bar_energy(stems.get(r), grid) for r in ROLES}
    total = sum(energies.values())
    ref_level = {r: float(np.percentile(e, 90)) + 1e-9 for r, e in energies.items()}
    # stem "ativo" no compasso: acima de 18% do seu nível típico (e audível em relação à música)
    loud = float(np.percentile(total, 90)) + 1e-9
    active = {r: (energies[r] > 0.18 * ref_level[r]) & (energies[r] > 0.02 * loud) for r in ROLES}
    hits = np.array([[len(b.get(role, [])) for role in ("kick", "snare", "hat", "open_hat", "perc")] for b in drum_bars], dtype=float) if drum_bars else np.zeros((n, 5))
    feats = np.column_stack([np.log1p(40 * np.column_stack([energies[r] for r in ROLES]) / loud), np.log1p(hits) * 0.6,
                             bar_chroma / (np.linalg.norm(bar_chroma, axis=1, keepdims=True) + 1e-9) * 0.8])
    feats = (feats - feats.mean(axis=0)) / (feats.std(axis=0) + 1e-6)
    unit = 4 if n >= 24 else 2
    boundaries = [0]
    if n >= 2 * unit:
        f = feats / (np.linalg.norm(feats, axis=1, keepdims=True) + 1e-9)
        ssm = f @ f.T
        nov = _foote(ssm, k=min(unit, max(1, n // 4)))
        nov = np.maximum(nov, 0)
        cand = [b for b in range(unit, n - unit + 1, unit)]
        thr = np.percentile(nov[cand], 50) if cand else 0
        for b in cand:
            win = nov[max(0, b - 1): b + 2]
            if nov[b] >= thr and nov[b] >= win.max() - 1e-9:
                boundaries.append(b)
        # entradas/saídas fortes de stem também abrem seção (ex.: o grave cai no refrão)
        for r in ("drums", "bass", "vocals"):
            ch = np.where(np.diff(active[r].astype(int)) != 0)[0] + 1
            for b in ch:
                bb = int(round(b / unit) * unit)
                if 0 < bb < n and bb not in boundaries:
                    boundaries.append(bb)
    boundaries = sorted(set(boundaries))
    # seções de no mínimo 1 unidade
    clean = [0]
    for b in boundaries[1:]:
        if b - clean[-1] >= unit:
            clean.append(b)
    clean.append(n)
    sections = []
    for a, b in zip(clean[:-1], clean[1:]):
        sections.append({"start_bar": a, "bars": b - a, "_feat": feats[a:b].mean(axis=0), "energy": float(total[a:b].mean() / loud),
                         "active": {r: round(float(active[r][a:b].mean()), 2) for r in ROLES}})
    # rótulos A/B/C por semelhança
    letters: list[str] = []
    protos: list[np.ndarray] = []
    for s in sections:
        v = s["_feat"]
        best, best_d = None, 9e9
        for i, p in enumerate(protos):
            d = float(np.linalg.norm(v - p) / np.sqrt(len(v)))
            if d < best_d:
                best, best_d = i, d
        if best is not None and best_d < 0.55:
            letters.append(chr(65 + best))
        else:
            protos.append(v)
            letters.append(chr(65 + len(protos) - 1))
    for s, letter in zip(sections, letters):
        s["label"] = letter
    _name(sections)
    for s in sections:
        s.pop("_feat")
        s["energy"] = round(s["energy"], 3)
        t0 = float(grid.time(s["start_bar"] * 4.0))
        t1 = float(grid.time((s["start_bar"] + s["bars"]) * 4.0))
        s["start_s"], s["end_s"] = round(t0, 2), round(t1, 2)
    events = []
    for r in ROLES:
        a = active[r].astype(int)
        for b in np.where(np.diff(a) == 1)[0] + 1:
            events.append({"bar": int(b), "role": r, "event": "entra"})
        for b in np.where(np.diff(a) == -1)[0] + 1:
            events.append({"bar": int(b), "role": r, "event": "sai"})
    pauses = [int(b) for b in range(n) if total[b] < 0.12 * loud and 0 < b < n - 1]
    return {"sections": sections, "events": sorted(events, key=lambda e: e["bar"]), "pauses": pauses,
            "bar_energy": (total / loud).round(3).tolist(), "active": {r: active[r].astype(int).tolist() for r in ROLES}, "phrase_bars": unit}


def _name(sections: list[dict]) -> None:
    if not sections:
        return
    energies = np.array([s["energy"] for s in sections])
    hi = float(np.percentile(energies, 70))
    count = {}
    for s in sections:
        count[s["label"]] = count.get(s["label"], 0) + 1
    # refrão = rótulo mais enérgico que se repete (ou o mais enérgico)
    by_label: dict[str, list[float]] = {}
    for s in sections:
        by_label.setdefault(s["label"], []).append(s["energy"])
    rep = [lab for lab in by_label if count[lab] >= 2]
    chorus = max(rep or by_label, key=lambda lab: np.mean(by_label[lab]))
    for i, s in enumerate(sections):
        if i == 0 and len(sections) > 2 and s["energy"] < hi and s["label"] != chorus:
            s["name"] = "Intro"
        elif i == len(sections) - 1 and len(sections) > 2 and s["energy"] < hi and s["label"] != chorus:
            s["name"] = "Outro"
        elif s["label"] == chorus:
            s["name"] = "Refrão"
        elif s["energy"] < 0.45 * max(1e-9, float(energies.max())):
            s["name"] = "Break"
        elif count[s["label"]] == 1 and 0 < i < len(sections) - 1 and sections[i + 1]["label"] == chorus and s["bars"] <= 8:
            s["name"] = "Pré-refrão"
        elif count[s["label"]] == 1 and i > len(sections) // 2:
            s["name"] = "Ponte"
        else:
            s["name"] = "Verso"
    sections[0].setdefault("name", "Intro")


def bar_chroma(beat_chroma: np.ndarray, bars: int) -> np.ndarray:
    out = np.zeros((bars, 12))
    for b in range(bars):
        seg = beat_chroma[b * 4: b * 4 + 4]
        if len(seg):
            out[b] = seg.mean(axis=0)
    return ndimage.uniform_filter1d(out, 1, axis=0)
