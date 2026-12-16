"""Verifica um arquivo de áudio com software EXTERNO (ffprobe) e com as medições do motor.

Uso:  python scripts/verify_audio.py caminho/arquivo.wav|mp3 [duracao_esperada_s]
"""
from __future__ import annotations

import json
import subprocess
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from app.music.analysis import measure  # noqa: E402


def probe(path: str) -> dict:
    out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration,format_name:stream=codec_name,sample_rate,channels",
                          "-of", "json", path], capture_output=True, text=True, check=True).stdout
    return json.loads(out)


def decode(path: str, sr: int = 44100) -> np.ndarray:
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-f", "f32le", "-ac", "2", "-ar", str(sr), "pipe:1"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype="<f4").reshape(-1, 2)


def main() -> int:
    if len(sys.argv) < 2:
        print(__doc__)
        return 2
    path = sys.argv[1]
    info = probe(path)
    audio = decode(path)
    metrics = measure(audio, 44100)
    ok = metrics["finite"] and metrics["silence_ratio"] < 0.05 and metrics["peak"] > 0.05
    if len(sys.argv) > 2:
        ok = ok and abs(float(info["format"]["duration"]) - float(sys.argv[2])) < 0.15
    print(json.dumps({"ffprobe": info, "metrics": metrics, "ok": bool(ok)}, ensure_ascii=False, indent=2))
    return 0 if ok else 1


if __name__ == "__main__":
    raise SystemExit(main())
