"""Auditoria: precisão da análise em áudio que NÃO foi feito pelos sintetizadores do motor.

Partitura com gabarito (gerador antigo do produto) -> MIDI -> FluidSynth + MuseScore General (MIT, instrumentos
amostrados de verdade) -> mix estéreo. Três condições:
  A: só o instrumental
  B: instrumental + voz cantada (linha nova, timbre de coro amostrado "Choir Aahs"/"Voice Oohs") no mesmo volume
  C: instrumental + fala (LibriSpeech, CC BY 4.0) no mesmo volume (aproxima um rap)
  D: instrumental + CANTO REAL a cappella (arquivos seus, via --sing; repetidos em sequência) no mesmo volume
Mede BPM, 1º tempo, tom, raiz dos acordes, baixo (precisão/recall), melodia instrumental (F1) e quanto da
"melodia" transcrita é na verdade a voz (B: contra a linha cantada; D: notas falsas a mais que em A, mesma música,
em `melody_false_added_by_voice`), bateria (F1), instrumento escolhido vs. família verdadeira, voz detectada.

Pré-requisitos (só para TESTE; nada disso vai para o produto): o programa `fluidsynth` (LGPL-2.1) no PATH e o
SoundFont MuseScore General (MIT; no Ubuntu: pacote musescore-general-soundfont-small, arquivo
MuseScore_General_Lite.sf3) e uma fala CC BY 4.0 (LibriSpeech, ex.: librosa/data audio/198-209-0000.hq.ogg).
Limite honesto: as partituras são do gerador antigo (16 compassos, quantizadas) e a "voz cantada" é um timbre de
coro amostrado sem letra. Gravações reais (compressão, efeitos, 808 distorcido, vozes dobradas) são mais difíceis.

Uso (na pasta backend): python scripts/accuracy_realistic.py --out ../evidence/audit/x.json --sf MuseScore_General_Lite.sf3 \
        --speech 198-209-0000.hq.ogg [--separator dsp|spleeter|demucs] [--songs 10|5] [--conds ABCD --sing voz1.wav,voz2.wav]
"""
from __future__ import annotations

import argparse
import json
import subprocess
import sys
import tempfile
import time
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import pretty_midi  # noqa: E402

from app.music import theory  # noqa: E402
from app.music.export import GM_DRUM, GM_PROGRAM  # noqa: E402
from app.music.generation import GenerationRequest, generate_beat_boxes  # noqa: E402
from app.music.instruments import InstrumentCatalog  # noqa: E402
from app.music.refengine.analyze import analyze_stereo  # noqa: E402
from app.music.refengine.audio import decode_stereo  # noqa: E402
from app.music.refengine.pitched import get_transcriber  # noqa: E402
from app.music.refengine.reconstruct import choose_instruments  # noqa: E402
from app.music.refengine.separation import get_separator  # noqa: E402

PAD_S = 1.3
SR = 44100
NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"]
SONGS = [
    ("funk", "C#", "minor", 3), ("funk", "F", "major", 21), ("trap", "A", "minor", 11), ("trap", "D#", "minor", 5),
    ("drill", "F#", "minor", 9), ("drill", "B", "minor", 14), ("pagode", "D", "major", 4), ("pagode", "A#", "major", 17),
    ("sertanejo", "G", "major", 7), ("sertanejo", "E", "minor", 12),
]
FAMILY = {"piano.keys": "piano", "pad.warm": "pad", "pad.dark": "pad", "lead.saw": "synth_lead", "lead.square": "synth_lead", "lead.pluck": "synth_lead",
          "lead.bell": "bells", "guitar.nylon": "guitar", "guitar.steel": "guitar", "guitar.clean": "guitar", "accordion.reed": "accordion",
          "bass.808": "synth_bass", "bass.808_dist": "synth_bass", "bass.synth": "synth_bass", "bass.electric": "electric_bass"}


def f1_events(est: list[tuple[float, int]], ref: list[tuple[float, int]], tol: float, pitch: bool = True) -> dict:
    used, tp = set(), 0
    for r in ref:
        c = [i for i, e in enumerate(est) if i not in used and abs(e[0] - r[0]) <= tol and (not pitch or e[1] == r[1])]
        if c:
            used.add(min(c, key=lambda i: abs(est[i][0] - r[0])))
            tp += 1
    p, rc = tp / max(1, len(est)), tp / max(1, len(ref))
    return {"precision": round(p, 3), "recall": round(rc, 3), "f1": round(2 * p * rc / max(1e-9, p + rc), 3), "n_est": len(est), "n_ref": len(ref)}


def doc_to_midi(doc: dict, path: Path, extra: list[dict] | None = None, program_extra: int = 52, only_extra: bool = False) -> None:
    pm = pretty_midi.PrettyMIDI(initial_tempo=doc["tempo"]["bpm"])
    spb = 60.0 / doc["tempo"]["bpm"]
    if not only_extra:
        for t in doc["tracks"]:
            drum = t["group"] in ("drums", "percussion")
            ref = t["instrument"]["ref"].split(":", 1)[-1]
            inst = pretty_midi.Instrument(program=0 if drum else GM_PROGRAM.get(ref, 0), is_drum=drum, name=t["role"])
            for n in t["notes"]:
                p = GM_DRUM.get(t["role"], n["p"]) if drum else n["p"]
                s = n["s"] * spb
                e = s + (0.1 if drum else max(0.05, n["d"] * spb))
                inst.notes.append(pretty_midi.Note(velocity=int(n["v"]), pitch=int(p), start=s, end=e))
            pm.instruments.append(inst)
    if extra:
        inst = pretty_midi.Instrument(program=program_extra, name="vocal")
        for n in extra:
            inst.notes.append(pretty_midi.Note(velocity=int(n["v"]), pitch=int(n["p"]), start=n["s"] * spb, end=(n["s"] + n["d"]) * spb))
        pm.instruments.append(inst)
    pm.write(str(path))


def fluid(mid: Path, wav: Path, sf: str) -> np.ndarray:
    subprocess.run(["fluidsynth", "-ni", "-q", "-g", "0.5", "-r", str(SR), "-F", str(wav), sf, str(mid)], check=True, capture_output=True)
    return decode_stereo(wav.read_bytes())  # (2, n) float32 44.1 kHz


def vocal_line(doc: dict, seed: int) -> list[dict]:
    """Linha cantada nova (não está no instrumental): frases de 2 compassos, notas do acorde, passos."""
    rng = np.random.default_rng(seed + 991)
    prog = doc["meta"]["progression"]
    chord_at = {}
    for c in prog:
        for b in range(c["bar"], c["bar"] + c["bars"]):
            chord_at[b] = c
    bars = doc["length_bars"]
    out, cur = [], 67
    rhythms = [[(0, 1), (1, 0.5), (1.5, 1), (2.5, 1.5)], [(0.5, 0.5), (1, 1), (2, 0.5), (2.5, 0.5), (3, 1)], [(0, 1.5), (2, 2)]]
    for b in range(2, bars - 1):
        c = chord_at.get(b, prog[-1])
        tones = [(c["root"] + iv) % 12 for iv in theory.CHORDS.get(c["quality"], (0, 4, 7))]
        for k, (pos, dur) in enumerate(rhythms[(b // 2 + int(rng.integers(0, 2))) % len(rhythms)]):
            cands = [p for p in range(60, 76) if (p % 12 in tones if k == 0 else True) and abs(p - cur) <= 4]
            cands = cands or [cur]
            cur = int(rng.choice(cands))
            out.append({"s": b * 4 + pos, "d": dur * 0.95, "p": cur, "v": 96})
    return out


def rms(x: np.ndarray) -> float:
    return float(np.sqrt(np.mean(x.astype(np.float64) ** 2)) + 1e-12)


def fit(a: np.ndarray, n: int) -> np.ndarray:
    if a.shape[1] >= n:
        return a[:, :n]
    return np.concatenate([a, np.zeros((2, n - a.shape[1]), dtype=a.dtype)], axis=1)


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", required=True)
    ap.add_argument("--sf", required=True)
    ap.add_argument("--speech", required=True)
    ap.add_argument("--separator", default="dsp")
    ap.add_argument("--transcriber", default="auto")
    ap.add_argument("--songs", type=int, default=10)
    ap.add_argument("--conds", default="ABC")
    ap.add_argument("--bars", type=int, default=16)
    ap.add_argument("--sing", default="", help="condição D: gravações a cappella reais, separadas por vírgula")
    args = ap.parse_args()
    if "D" in args.conds and not args.sing:
        ap.error("a condição D exige --sing (gravações a cappella)")
    sing_clips = [decode_stereo(Path(p).read_bytes()) for p in args.sing.split(",") if p]
    cat = InstrumentCatalog()
    speech = decode_stereo(Path(args.speech).read_bytes())
    rows = []
    tmp = Path(tempfile.mkdtemp(prefix="bench_"))
    songs = SONGS[: args.songs] if args.songs >= 2 else SONGS[:1]
    if args.songs == 5:
        songs = SONGS[::2]
    for style, tonic, mode, seed in songs:
        doc = generate_beat_boxes(GenerationRequest(style=style, tonic=tonic, mode=mode, bars=args.bars, master_seed=seed))[0]
        spb = 60.0 / doc["tempo"]["bpm"]
        doc_to_midi(doc, tmp / "inst.mid")
        inst = fluid(tmp / "inst.mid", tmp / "inst.wav", args.sf)
        voc_notes = vocal_line(doc, seed)
        doc_to_midi(doc, tmp / "voc.mid", voc_notes, 53, only_extra=True)
        voc = fit(fluid(tmp / "voc.mid", tmp / "voc.wav", args.sf), inst.shape[1])
        lead = int(2 * 4 * spb * SR)
        sp = fit(np.concatenate([np.zeros((2, lead), dtype=np.float32), speech], axis=1), inst.shape[1])
        voc *= rms(inst) / rms(voc[:, lead:]) * 1.0
        sp *= rms(inst) / rms(sp[:, lead:]) * 1.0
        sing = np.zeros_like(inst)
        if sing_clips:
            pos, k = lead, 0
            while pos < inst.shape[1]:
                clip = sing_clips[k % len(sing_clips)]
                e = min(inst.shape[1], pos + clip.shape[1])
                sing[:, pos:e] = clip[:, : e - pos]
                pos, k = e + int(0.8 * SR), k + 1
            sing *= rms(inst) / rms(sing[:, lead:])
        truth_mel = [(PAD_S + n["s"] * spb, n["p"]) for t in doc["tracks"] if t["role"] == "melody" for n in t["notes"]]
        truth_bass = [(PAD_S + n["s"] * spb, n["p"]) for t in doc["tracks"] if t["role"] == "bass" for n in t["notes"]]
        truth_voc = [(PAD_S + n["s"] * spb, n["p"]) for n in voc_notes]
        truth_root = {}
        for c in doc["meta"].get("progression", []):
            for b in range(c["bar"], c["bar"] + c["bars"]):
                truth_root[b] = c["root"] % 12
        fam = {t["role"]: FAMILY.get(t["instrument"]["ref"].split(":", 1)[-1]) for t in doc["tracks"]}
        for cond in args.conds:
            mix = inst + (voc if cond == "B" else sp if cond == "C" else sing if cond == "D" else 0)
            peak = float(np.abs(mix).max())
            if peak > 0.98:
                mix = mix * (0.98 / peak)
            stereo = np.concatenate([np.zeros((2, int(PAD_S * SR)), dtype=np.float32), mix.astype(np.float32)], axis=1)
            t0 = time.time()
            a = analyze_stereo(stereo, get_separator(args.separator), get_transcriber(args.transcriber))
            secs = time.time() - t0
            starts, aspb = a["grid"]["bar_starts_s"], 60.0 / a["tempo"]["bpm"]

            def t_of(bar: int, pos: float) -> float:
                return starts[bar] + pos * aspb if bar < len(starts) else starts[-1] + (bar - len(starts) + 1) * 4 * aspb + pos * aspb

            hits = a["transcription"]["drums"]

            def est(roles: tuple[str, ...]) -> list[tuple[float, int]]:
                return [(t_of(b, e[0]), 0) for b, bar in enumerate(hits) for r in roles for e in bar.get(r, [])]

            def drum_truth(roles: tuple[str, ...]) -> list[tuple[float, int]]:
                return sorted({(round(PAD_S + n["s"] * spb, 3), 0) for t in doc["tracks"] if t["role"] in roles for n in t["notes"]})

            got_ch = a["transcription"]["bar_chords"]
            chords = [got_ch[b] is not None and got_ch[b]["root"] == r for b, r in truth_root.items() if b < len(got_ch)]
            est_bass = [(t_of(n[0], n[1]), n[3]) for n in a["transcription"]["bass"]]
            est_mel = [(t_of(n[0], n[1]), n[3]) for n in a["transcription"]["melody"]]
            est_harm = [(t_of(n[0], n[1]), n[3]) for n in a["transcription"]["harmony_notes"]]
            tol = 0.06
            ranked = choose_instruments(a, style, cat)
            chosen = {r: (ranked.get(r) or [{}])[0].get("ref", "") for r in ("bass", "melody", "harmony", "violao", "guitarra")}
            nearest = {r: min((x for x in ranked.get(r, []) if x.get("distance") is not None), key=lambda x: x["distance"], default={}).get("ref", "") for r in ("bass", "melody")}
            kick_roles = ("kick", "surdo")
            snare_roles = ("snare", "clap", "tanta")
            hat_roles = ("hat", "open_hat", "pandeiro")
            row = {
                "style": style, "cond": cond, "separator": args.separator, "truth": {"bpm": doc["tempo"]["bpm"], "key": f"{tonic} {mode}"},
                "estimated": {"bpm": a["tempo"]["bpm"], "key": f"{a['key']['tonic']} {a['key']['mode']}"},
                "bpm_ok": abs(a["tempo"]["bpm"] - doc["tempo"]["bpm"]) / doc["tempo"]["bpm"] <= 0.01,
                "first_beat_err_ms": round(abs(a["tempo"]["first_beat_s"] - PAD_S) * 1000, 1),
                "key_exact": (a["key"]["tonic"], a["key"]["mode"]) == (tonic, mode),
                "chord_root_acc": round(float(np.mean(chords)), 3) if chords else None,
                "bass": f1_events(est_bass, truth_bass, tol),
                "bass_pc": f1_events([(t, p % 12) for t, p in est_bass], [(t, p % 12) for t, p in truth_bass], tol),
                "melody": f1_events(est_mel, truth_mel, tol) if truth_mel else None,
                "melody_is_vocal": (f1_events(est_mel, truth_voc, tol)["precision"] if cond == "B" else None),
                "harmony_is_vocal": (f1_events(est_harm, truth_voc, tol)["precision"] if cond == "B" else None),
                "melody_notes": len(est_mel), "harmony_notes": len(est_harm), "truth_melody_notes": len(truth_mel), "truth_vocal_notes": len(truth_voc),
                "drums_f1": {"kick": f1_events(est(("kick",)), drum_truth(kick_roles), 0.05, False)["f1"],
                             "snare": f1_events(est(("snare",)), drum_truth(snare_roles), 0.05, False)["f1"],
                             "hats": f1_events(est(("hat", "open_hat")), drum_truth(hat_roles), 0.05, False)["f1"]},
                "instrument_family": {"bass": [fam.get("bass"), FAMILY.get(chosen["bass"].split(":", 1)[-1], chosen["bass"])],
                                      "melody": [fam.get("melody"), FAMILY.get(chosen["melody"].split(":", 1)[-1], chosen["melody"])],
                                      "nearest_by_timbre_only": {r: FAMILY.get(nearest[r].split(":", 1)[-1], nearest[r]) for r in nearest}},
                "vocals_reported": a.get("vocals"), "stems_analyzed": a.get("stems", {}).get("analyzed"), "analysis_s": round(secs, 1),
            }
            if cond == "D":  # notas falsas de melodia que a voz real acrescentou (D contra A da mesma música, mesmo separador)
                base = next((r for r in rows if r["style"] == style and r["truth"] == row["truth"] and r["cond"] == "A"), None)
                if base and base["melody"] and row["melody"]:
                    fp = lambda r: r["melody_notes"] - round(r["melody"]["precision"] * r["melody_notes"])  # noqa: E731
                    row["melody_false_added_by_voice"] = fp(row) - fp(base)
            rows.append(row)
            print(f"{style:9s} {cond} bpm={row['bpm_ok']} key={row['key_exact']} ch={row['chord_root_acc']} bassF1={row['bass']['f1']} "
                  f"mel={row['melody'] and row['melody']['f1']} melIsVoc={row['melody_is_vocal']} drums={row['drums_f1']} fam={row['instrument_family']} {secs:.1f}s", flush=True)
    Path(args.out).write_text(json.dumps({"generated_at": time.strftime("%Y-%m-%d %H:%M:%S"), "separator": args.separator, "transcriber": args.transcriber,
                                          "soundfont": Path(args.sf).name, "rows": rows}, ensure_ascii=False, indent=1, default=str))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
