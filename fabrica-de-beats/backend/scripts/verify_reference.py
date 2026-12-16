"""Verificação do motor de referência com ÁUDIO REAL (músicas com licença que permite o uso para teste).

Para cada arquivo: decodifica, separa (Demucs ou DSP), analisa a música inteira, gera as QUATRO caixas num
estilo, renderiza cada caixa em MP3 e mede. Ao final compara todas as referências entre si (matriz cruzada):
a caixa gerada de uma referência deve se parecer mais com ELA do que com as outras.

Uso (na pasta backend, com o .venv ativo):
    python scripts/verify_reference.py --out ../evidence/reference --separator demucs \
        --ref "arquivo1.ogg:trap" --ref "arquivo2.mp3:auto"

Nunca grava o áudio da referência nem os stems: só o perfil (sem a transcrição), as métricas e os MP3 das caixas.
"""
from __future__ import annotations

import argparse
import json
import sys
import time
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.music.document import STYLES, notes_hash  # noqa: E402
from app.music.export import to_mp3_bytes  # noqa: E402
from app.music.instruments import InstrumentCatalog  # noqa: E402
from app.music.refengine.analyze import analyze_stereo, public_view  # noqa: E402
from app.music.refengine.audio import decode_stereo  # noqa: E402
from app.music.refengine.pitched import get_transcriber  # noqa: E402
from app.music.refengine.reconstruct import generate_from_reference, suggest_style  # noqa: E402
from app.music.refengine.separation import get_separator  # noqa: E402
from app.music.render import render_document  # noqa: E402


def max_rss_mb() -> int | None:
    """Pico de memória do processo (Linux/macOS). No Windows o módulo `resource` não existe: devolve None."""
    try:
        import resource
    except ImportError:
        return None
    return round(resource.getrusage(resource.RUSAGE_SELF).ru_maxrss / 1024)


def grid16(doc: dict, roles: tuple[str, ...]) -> np.ndarray:
    g = np.zeros(16)
    for t in doc["tracks"]:
        if t["role"] in roles:
            for n in t["notes"]:
                g[int(round((n["s"] % 4) * 4)) % 16] += 1
    return g / (np.linalg.norm(g) + 1e-9)


def ref_grid16(analysis: dict, roles: tuple[str, ...]) -> np.ndarray:
    g = np.zeros(16)
    for bar in analysis["transcription"]["drums"]:
        for r in roles:
            for e in bar.get(r, []):
                g[int(round(e[0] * 4)) % 16] += 1
    return g / (np.linalg.norm(g) + 1e-9)


def onset_rate(audio: np.ndarray, sr: int) -> float:
    from app.music.refengine.audio import to_analysis_rate
    from app.music.refengine.rhythm import FPS, onset_env
    from scipy import signal

    x = to_analysis_rate(audio.T.astype(np.float32), sr)
    env = onset_env(x)
    peaks, _ = signal.find_peaks(env, height=0.15, distance=int(0.05 * FPS))
    return round(len(peaks) / (len(x) / 22050), 2)


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--ref", action="append", required=True, help="caminho[:estilo] (estilo = auto ou um dos cinco)")
    ap.add_argument("--out", required=True)
    ap.add_argument("--separator", default="auto")
    ap.add_argument("--transcriber", default="auto", help="auto, basic_pitch ou pyin (pyin = configuração leve, sem modelos)")
    ap.add_argument("--mode", default="inspirado")
    ap.add_argument("--seed", type=int, default=2026)
    args = ap.parse_args()
    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    cat = InstrumentCatalog()
    results = []
    for spec in args.ref:
        path, sep_char, style = spec.rpartition(":")
        if not sep_char or style not in ("auto", *STYLES):  # "C:\\musica.mp3" (Windows) sem estilo
            path, style = spec, "auto"
        name = Path(path).stem.replace(".hq", "")
        t0 = time.time()
        stereo = decode_stereo(Path(path).read_bytes())
        sep = get_separator(args.separator)
        stages: list[tuple[float, str]] = []
        a = analyze_stereo(stereo, sep, get_transcriber(args.transcriber), lambda f, m: stages.append((round(f, 3), m)))
        t_an = time.time() - t0
        sugg = suggest_style(a)
        style = sugg[0]["style"] if style in ("", "auto") else style
        t1 = time.time()
        docs = generate_from_reference(a, style=style, master_seed=args.seed, mode=args.mode, catalog=cat, reference_id=name, reference_name=name)
        t_gen = time.time() - t1
        boxes = []
        for d in docs:
            t2 = time.time()
            r = render_document(d, cat)
            mp3 = to_mp3_bytes(r.audio, r.sample_rate, 192, title=d["meta"]["name"])
            fn = f"{name}__box{d['meta']['slot']}_{d['meta']['profile']}.mp3"
            (out / fn).write_bytes(mp3)
            rms = float(np.sqrt(np.mean(r.audio**2)))
            boxes.append({"file": fn, "name": d["meta"]["name"], "bpm": d["tempo"]["bpm"], "key": d["key"], "bars": d["length_bars"], "duration_s": round(r.duration_s, 1),
                          "peak": round(r.peak, 3), "rms_dbfs": round(20 * np.log10(rms + 1e-9), 1), "onsets_per_s": onset_rate(r.audio, r.sample_rate),
                          "tracks": [{"role": t["role"], "instrument": t["instrument"]["ref"], "notes": len(t["notes"])} for t in d["tracks"]],
                          "parts": [p["name"] for p in d["parts"]], "similarity": d["meta"]["reference"]["similarity"], "notes_hash": notes_hash(d)[:12],
                          "render_s": round(time.time() - t2, 1)})
        pa = public_view(a)
        results.append({"reference": name, "style": style, "style_suggestions": sugg[:3], "analysis_s": round(t_an, 1), "generation_s": round(t_gen, 2),
                        "max_rss_mb": max_rss_mb(), "profile": pa, "boxes": boxes,
                        "_grids": {"ref": ref_grid16(a, ("kick", "snare")).tolist(), "box1": grid16(docs[0], ("kick", "snare", "clap", "surdo", "tanta")).tolist()},
                        "_bpm": a["tempo"]["bpm"], "_key": f"{a['key']['tonic']} {a['key']['mode']}", "_box_bpm": docs[0]["tempo"]["bpm"]})
        print(f"{name}: {t_an:.1f}s análise, estilo {style}, BPM {a['tempo']['bpm']}, tom {a['key']['tonic']} {a['key']['mode']}", flush=True)
    # matriz cruzada: semelhança do padrão bumbo+caixa da caixa 1 (linha) com cada referência (coluna)
    n = len(results)
    cross = [[round(float(np.dot(results[i]["_grids"]["box1"], results[j]["_grids"]["ref"])), 3) for j in range(n)] for i in range(n)]
    for i, r in enumerate(results):
        r["cross_drum_similarity"] = cross[i]
        r["own_reference_is_most_similar"] = bool(n > 1 and int(np.argmax(cross[i])) == i)
    report = {"generated_at": time.strftime("%Y-%m-%d %H:%M:%S"), "separator": args.separator, "transcriber": args.transcriber, "mode": args.mode, "seed": args.seed, "references": results,
              "cross_drum_similarity": {"rows_box1": [r["reference"] for r in results], "cols_reference": [r["reference"] for r in results], "matrix": cross}}
    (out / "report.json").write_text(json.dumps(report, ensure_ascii=False, indent=1, default=str), encoding="utf-8")
    print(json.dumps({"cross": cross}, indent=1))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
