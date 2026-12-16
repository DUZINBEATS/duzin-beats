"""Gera evidências ouvíveis e mensuráveis: 5 estilos x 4 Beat Boxes -> MP3 + report.json + REPORT.md.

Uso:  python scripts/make_evidence.py [pasta_saida] [semente]
"""
from __future__ import annotations

import json
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from app.music.analysis import measure  # noqa: E402
from app.music.document import STYLES, notes_hash  # noqa: E402
from app.music.export import ffmpeg_available, to_mp3_bytes  # noqa: E402
from app.music.generation import GenerationRequest, generate_beat_boxes  # noqa: E402
from app.music.instruments import InstrumentCatalog  # noqa: E402
from app.music.render import render_document  # noqa: E402


def main() -> int:
    out = Path(sys.argv[1] if len(sys.argv) > 1 else "evidence")
    seed = int(sys.argv[2]) if len(sys.argv) > 2 else 2026
    (out / "audio").mkdir(parents=True, exist_ok=True)
    catalog, rows = InstrumentCatalog(), []
    for style in STYLES:
        docs = generate_beat_boxes(GenerationRequest(style=style, master_seed=seed))
        hashes = {notes_hash(d) for d in docs}
        for d in docs:
            t0 = time.time()
            res = render_document(d, catalog)
            m = measure(res.audio, res.sample_rate)
            name = f"{style}_caixa{d['meta']['slot']}_{d['meta']['profile']}"
            if ffmpeg_available():
                (out / "audio" / f"{name}.mp3").write_bytes(to_mp3_bytes(res.audio, res.sample_rate, 128, title=d["meta"]["name"]))
            rows.append({"style": style, "slot": d["meta"]["slot"], "profile": d["meta"]["profile"], "bpm": d["tempo"]["bpm"], "key": d["key"],
                         "tracks": [t["role"] for t in d["tracks"]], "notes": sum(len(t["notes"]) for t in d["tracks"]), "distinct_boxes_in_generation": len(hashes),
                         "render_s": round(time.time() - t0, 2), "metrics": m, "file": f"audio/{name}.mp3" if ffmpeg_available() else None})
    (out / "report.json").write_text(json.dumps(rows, ensure_ascii=False, indent=2))
    lines = ["# Evidências de áudio (geradas pelo motor real)", "", f"Semente mestre: {seed}. Instrumentos embutidos são sintetizados.", "",
             "| estilo | caixa | perfil | bpm | tom | notas | duração s | pico dBFS | rms dBFS | silêncio | onsets | centróide Hz |", "|---|---|---|---|---|---|---|---|---|---|---|---|"]
    for r in rows:
        m = r["metrics"]
        lines.append(f"| {r['style']} | {r['slot']} | {r['profile']} | {r['bpm']:g} | {r['key']['tonic']} {r['key']['mode']} | {r['notes']} | {m['duration_s']} | {m['peak_dbfs']} | {m['rms_dbfs']} | {m['silence_ratio']} | {m['onsets']} | {int(m['spectral_centroid_hz'])} |")
    (out / "REPORT.md").write_text("\n".join(lines) + "\n")
    bad = [r for r in rows if not (r["metrics"]["finite"] and r["metrics"]["peak"] > 0.05 and r["metrics"]["silence_ratio"] < 0.05 and r["metrics"]["clipped_samples"] == 0 and r["distinct_boxes_in_generation"] == 4)]
    print(f"{len(rows)} caixas renderizadas; reprovadas: {len(bad)}")
    return 1 if bad else 0


if __name__ == "__main__":
    raise SystemExit(main())
