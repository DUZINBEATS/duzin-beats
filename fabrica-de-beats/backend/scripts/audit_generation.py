"""Auditoria da GERAÇÃO (etapas 7 e 8): o que as quatro caixas copiam da referência, coerência da melodia,
loudness/true peak do render.

Uso (na pasta backend): python scripts/audit_generation.py --ref musica.ogg --out ../evidence/audit/x.json [--style auto]"""
from __future__ import annotations

import argparse
import json
import sys
import time
from pathlib import Path

import numpy as np
from scipy import signal

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.music import theory  # noqa: E402
from app.music.dsp.effects import biquad  # noqa: E402
from app.music.instruments import InstrumentCatalog  # noqa: E402
from app.music.refengine.analyze import analyze_stereo  # noqa: E402
from app.music.refengine.audio import decode_stereo  # noqa: E402
from app.music.refengine.pitched import get_transcriber  # noqa: E402
from app.music.refengine.reconstruct import generate_from_reference, suggest_style  # noqa: E402
from app.music.refengine.separation import get_separator  # noqa: E402
from app.music.render import render_document  # noqa: E402


def lufs(x: np.ndarray, sr: int) -> float:
    """BS.1770-4 integrado (K-weighting, blocos de 400 ms, portas -70 LUFS e -10 LU)."""
    b1, a1 = biquad("highshelf", 1681.974, sr, 0.7071752, 3.999843)
    b2, a2 = biquad("highpass", 38.13547, sr, 0.5003270)
    y = signal.lfilter(b2, a2, signal.lfilter(b1, a1, x, axis=0), axis=0)
    blk, hop = int(0.4 * sr), int(0.1 * sr)
    z = np.array([np.mean(y[i:i + blk] ** 2, axis=0).sum() for i in range(0, len(y) - blk + 1, hop)])
    lk = -0.691 + 10 * np.log10(z + 1e-12)
    g = z[lk > -70]
    if not len(g):
        return -70.0
    rel = -0.691 + 10 * np.log10(np.mean(g)) - 10
    g = z[(lk > -70) & (lk > rel)]
    return round(float(-0.691 + 10 * np.log10(np.mean(g))), 2)


def true_peak_db(x: np.ndarray) -> float:
    up = signal.resample_poly(x, 4, 1, axis=0)
    return round(float(20 * np.log10(np.abs(up).max() + 1e-12)), 2)


def notes_abs(notes: list) -> list[tuple[float, int, float]]:
    return [(n[0] * 4 + n[1], n[3], n[2]) for n in notes]


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--ref", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--style", default="auto")
    ap.add_argument("--separator", default="dsp")
    args = ap.parse_args()
    cat = InstrumentCatalog()
    a = analyze_stereo(decode_stereo(Path(args.ref).read_bytes()), get_separator(args.separator), get_transcriber("auto"))
    style = suggest_style(a)[0]["style"] if args.style == "auto" else args.style
    docs = generate_from_reference(a, style=style, master_seed=2026, mode="inspirado", catalog=cat)
    ref_bass = notes_abs(a["transcription"]["bass"])
    ref_on = {round(s * 4) / 4 for s, _, _ in ref_bass}
    ref_joint = {(round(s * 4) / 4, p % 12) for s, p, _ in ref_bass}
    ref_mel = notes_abs(a["transcription"]["melody"])
    out = {"reference": Path(args.ref).name, "style": style, "bpm": a["tempo"]["bpm"], "key": a["key"], "ref_bass_notes": len(ref_bass),
           "ref_melody_notes": len(ref_mel), "boxes": []}
    for d in docs:
        tr = {t["role"]: t for t in d["tracks"]}
        box = {"profile": d["meta"]["profile"], "instruments": {r: t["instrument"]["ref"] for r, t in tr.items()}, "similarity_meta": d["meta"]["reference"]["similarity"]}
        bass = tr.get("bass", {}).get("notes", [])
        if bass:
            on = [round(n["s"] * 4) / 4 in ref_on for n in bass]
            joint = [(round(n["s"] * 4) / 4, n["p"] % 12) in ref_joint for n in bass]
            run = best = 0
            for j in joint:
                run = run + 1 if j else 0
                best = max(best, run)
            box["bass"] = {"notes": len(bass), "onset_copied": round(float(np.mean(on)), 3), "onset_and_pitchclass_copied": round(float(np.mean(joint)), 3),
                           "longest_copied_run_notes": best}
        mel = tr.get("melody") or tr.get("guitarra") or tr.get("sanfona")
        if mel and len(mel["notes"]) > 4:
            ps = [n["p"] for n in mel["notes"]]
            iv = np.diff(ps)
            chords = d["meta"].get("progression") or []
            chord_at = {}
            for c in chords:
                for b in range(c["bar"], c["bar"] + c["bars"]):
                    chord_at[b] = c
            strong = [n for n in mel["notes"] if abs(n["s"] % 1.0) < 0.05]
            ct = [(n["p"] - chord_at[int(n["s"] // 4)]["root"]) % 12 in theory.CHORDS[chord_at[int(n["s"] // 4)]["quality"]] for n in strong if int(n["s"] // 4) in chord_at]
            by_bar: dict[int, list[int]] = {}
            for n in mel["notes"]:
                by_bar.setdefault(int(n["s"] // 4), []).append(n["p"])
            pats = [tuple(np.diff(v)) for v in by_bar.values() if len(v) >= 3]
            rep = sum(pats.count(p) > 1 for p in pats) / max(1, len(pats))
            box["melody"] = {"notes": len(ps), "range": [min(ps), max(ps)], "stepwise_share": round(float(np.mean(np.abs(iv) <= 2)), 3),
                             "leaps_over_7_share": round(float(np.mean(np.abs(iv) > 7)), 3), "chord_tone_on_strong_beats": round(float(np.mean(ct)), 3) if ct else None,
                             "bars_with_repeated_motif_share": round(rep, 3)}
        t0 = time.time()
        r = render_document(d, cat)
        x = r.audio.astype(np.float64)
        box["render"] = {"seconds": round(r.duration_s, 1), "lufs": lufs(x, r.sample_rate), "true_peak_dbtp": true_peak_db(x), "peak_norm_gain": round(r.gain_applied, 3),
                         "render_s": round(time.time() - t0, 1)}
        out["boxes"].append(box)
        print(json.dumps(box, ensure_ascii=False), flush=True)
    Path(args.out).write_text(json.dumps(out, ensure_ascii=False, indent=1, default=str))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
