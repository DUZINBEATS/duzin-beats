"""Precisão da análise de referência contra GABARITO (músicas sintéticas cuja partitura é conhecida).

Cada música é renderizada pelo próprio motor a partir de uma partitura gerada (BPM, tom, acordes, bateria e
baixo exatos) e passa pelo caminho COMPLETO do produto: mix estéreo -> separação -> análise. Mede:
erro de BPM, posição do primeiro tempo, tom (exato e relativo), raiz dos acordes por compasso, F1 de
bumbo/caixa/chimbal (tolerância 50 ms) e acerto das notas do baixo.

Limite honesto: o timbre destas músicas é o dos instrumentos sintetizados do próprio motor. Mede a análise
num caso controlado; NÃO prova a mesma precisão em gravações reais (para isso: verify_reference.py).

Uso (na pasta backend):  python scripts/accuracy_reference.py --out ../evidence/reference_accuracy.json
                         [--separator dsp|spleeter|demucs] [--transcriber auto|pyin|basic_pitch]
"""
from __future__ import annotations

import argparse
import json
import sys
import time
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.music.generation import GenerationRequest, generate_beat_boxes  # noqa: E402
from app.music.instruments import InstrumentCatalog  # noqa: E402
from app.music.refengine.analyze import analyze_stereo  # noqa: E402
from app.music.refengine.pitched import get_transcriber  # noqa: E402
from app.music.refengine.separation import get_separator  # noqa: E402
from app.music.render import RenderOptions, render_document  # noqa: E402

PAD_S = 1.3
NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"]
SONGS = [  # estilo, tônica, modo, semente — os cinco estilos, tons e modos variados
    ("funk", "C#", "minor", 3), ("funk", "F", "major", 21),
    ("trap", "A", "minor", 11), ("trap", "D#", "minor", 5),
    ("drill", "F#", "minor", 9), ("drill", "B", "minor", 14),
    ("pagode", "D", "major", 4), ("pagode", "A#", "major", 17),
    ("sertanejo", "G", "major", 7), ("sertanejo", "E", "minor", 12),
]


def f1(est: list[float], ref: list[float], tol: float) -> float | None:
    if not ref:
        return None
    used, tp = set(), 0
    for r in ref:
        c = [i for i, e in enumerate(est) if i not in used and abs(e - r) <= tol]
        if c:
            used.add(min(c, key=lambda i: abs(est[i] - r)))
            tp += 1
    p, rc = tp / max(1, len(est)), tp / max(1, len(ref))
    return round(2 * p * rc / max(1e-9, p + rc), 3)


def truth_times(doc: dict, roles: tuple[str, ...]) -> list[float]:
    spb = 60.0 / doc["tempo"]["bpm"]
    return sorted({round(PAD_S + n["s"] * spb, 3) for t in doc["tracks"] if t["role"] in roles for n in t["notes"]})


def relative(tonic: str, mode: str) -> tuple[str, str]:
    i = NAMES.index(tonic)
    return (NAMES[(i + 9) % 12], "minor") if mode == "major" else (NAMES[(i + 3) % 12], "major")


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", required=True)
    ap.add_argument("--separator", default="dsp")
    ap.add_argument("--transcriber", default="pyin")
    ap.add_argument("--bars", type=int, default=16)
    args = ap.parse_args()
    cat = InstrumentCatalog()
    rows = []
    for style, tonic, mode, seed in SONGS:
        doc = generate_beat_boxes(GenerationRequest(style=style, tonic=tonic, mode=mode, bars=args.bars, master_seed=seed))[0]
        mix = render_document(doc, cat, RenderOptions(fold_tail=False)).audio
        pad = np.zeros((int(PAD_S * 44100), 2), dtype=np.float32)
        stereo = np.concatenate([pad, mix.astype(np.float32)]).T
        t0 = time.time()
        a = analyze_stereo(stereo, get_separator(args.separator), get_transcriber(args.transcriber))
        secs = time.time() - t0
        bpm = doc["tempo"]["bpm"]
        starts, spb = a["grid"]["bar_starts_s"], 60.0 / a["tempo"]["bpm"]
        hits = a["transcription"]["drums"]

        def est(roles: tuple[str, ...]) -> list[float]:
            return [starts[b] + e[0] * spb for b, bar in enumerate(hits) if b < len(starts) for r in roles for e in bar.get(r, [])]

        truth_root = {}
        for c in doc["meta"].get("progression", []):
            for b in range(c["bar"], c["bar"] + c["bars"]):
                truth_root[b] = c["root"] % 12
        got = a["transcription"]["bar_chords"]
        chords = [got[b] is not None and got[b]["root"] == r for b, r in truth_root.items() if b < len(got)]
        ref_bass = {round(n["s"] * 4) / 4: n["p"] for t in doc["tracks"] if t["role"] == "bass" for n in t["notes"]}
        bass = [ref_bass.get(round((n[0] * 4 + n[1]) * 4) / 4) == n[3] for n in a["transcription"]["bass"]]
        key = (a["key"]["tonic"], a["key"]["mode"])
        rows.append({
            "style": style, "truth": {"bpm": bpm, "key": f"{tonic} {mode}"},
            "estimated": {"bpm": a["tempo"]["bpm"], "key": f"{key[0]} {key[1]}", "key_confidence": a["key"].get("confidence")},
            "bpm_error_pct": round(abs(a["tempo"]["bpm"] - bpm) / bpm * 100, 2),
            "first_beat_error_ms": round(abs(a["tempo"]["first_beat_s"] - PAD_S) * 1000, 1),
            "key_exact": key == (tonic, mode), "key_exact_or_relative": key in ((tonic, mode), relative(tonic, mode)),
            "chord_root_accuracy": round(float(np.mean(chords)), 3) if chords else None,
            "bass_note_accuracy": round(float(np.mean(bass)), 3) if bass else None,
            "drum_f1_50ms": {"kick": f1(est(("kick",)), truth_times(doc, ("kick",)), 0.05),
                             "snare_clap": f1(est(("snare",)), truth_times(doc, ("snare", "clap")), 0.05),
                             "hats": f1(est(("hat", "open_hat")), truth_times(doc, ("hat", "open_hat")), 0.05)},
            "analysis_s": round(secs, 1),
        })
        r = rows[-1]
        print(f"{style:9s} {tonic:2s} {mode:5s} BPM {bpm}->{a['tempo']['bpm']} tom {r['estimated']['key']:9s} "
              f"acordes {r['chord_root_accuracy']} baixo {r['bass_note_accuracy']} bateria {r['drum_f1_50ms']}", flush=True)

    def agg(vals: list) -> dict | None:
        v = [x for x in vals if x is not None]
        return {"n": len(v), "mean": round(float(np.mean(v)), 3), "min": round(float(np.min(v)), 3)} if v else None

    summary = {
        "songs": len(rows),
        "bpm_within_1pct": sum(r["bpm_error_pct"] <= 1 for r in rows),
        "first_beat_within_50ms": sum(r["first_beat_error_ms"] <= 50 for r in rows),
        "key_exact": sum(r["key_exact"] for r in rows),
        "key_exact_or_relative": sum(r["key_exact_or_relative"] for r in rows),
        "chord_root_accuracy": agg([r["chord_root_accuracy"] for r in rows]),
        "bass_note_accuracy": agg([r["bass_note_accuracy"] for r in rows]),
        "kick_f1": agg([r["drum_f1_50ms"]["kick"] for r in rows]),
        "snare_clap_f1": agg([r["drum_f1_50ms"]["snare_clap"] for r in rows]),
        "hats_f1": agg([r["drum_f1_50ms"]["hats"] for r in rows]),
    }
    report = {"generated_at": time.strftime("%Y-%m-%d %H:%M:%S"), "separator": args.separator, "transcriber": args.transcriber,
              "bars": args.bars, "summary": summary, "songs": rows}
    Path(args.out).parent.mkdir(parents=True, exist_ok=True)
    Path(args.out).write_text(json.dumps(report, ensure_ascii=False, indent=1))
    print(json.dumps(summary, ensure_ascii=False, indent=1))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
