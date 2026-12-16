"""Baixa as músicas Creative Commons usadas para testar o motor de referência e confere o SHA-256.

O áudio NÃO vai no repositório nem no ZIP: as licenças pedem atribuição e duas delas não permitem uso
comercial. Use só para TESTAR o sistema. Atribuições: evidence/reference/SOURCES.md.

Uso (Windows, dentro de backend):  .\\.venv\\Scripts\\python.exe scripts\\fetch_test_references.py ..\\referencias-teste
"""
from __future__ import annotations

import argparse
import hashlib
import sys
import urllib.request
from pathlib import Path

LIBROSA = "https://raw.githubusercontent.com/librosa/data/main/audio/"
FILES = [
    ("Karissa_Hobbs_-_Lets_Go_Fishin.hq.ogg", LIBROSA + "Karissa_Hobbs_-_Lets_Go_Fishin.hq.ogg", "85901bde0bc5f2cad28acb83487ccf99bd6908d7359f1a449fd799d8bebb3319"),
    ("Kevin_MacLeod_-_Vibe_Ace.hq.ogg", LIBROSA + "Kevin_MacLeod_-_Vibe_Ace.hq.ogg", "73d6443ef90a7c022f164e5aa90e56c2291585930b39b1656d0765abbc1f1779"),
    ("admiralbob77_-_Choice_-_Drum-bass.hq.ogg", LIBROSA + "admiralbob77_-_Choice_-_Drum-bass.hq.ogg", "57b4d95473b92a8441c1d3ab20f836a3e0cbf501bf3afe1ce7a5d0d98d7d4576"),
    ("spleeter_audio_example.mp3", "https://raw.githubusercontent.com/deezer/spleeter/master/audio_example.mp3", "4b431d535d235bd81b62f816f08c3f1afb6679d2706d84b3b75903b7df909507"),
]


def main(dest: str) -> int:
    out = Path(dest)
    out.mkdir(parents=True, exist_ok=True)
    bad = 0
    for name, url, sha in FILES:
        target = out / name
        if not target.exists():
            print(f"baixando {name} ...")
            with urllib.request.urlopen(url, timeout=60) as r:  # noqa: S310 (URLs fixas acima)
                target.write_bytes(r.read())
        got = hashlib.sha256(target.read_bytes()).hexdigest()
        ok = got == sha
        bad += 0 if ok else 1
        print(f"{'OK ' if ok else 'ERRO'} {name} {got}")
    return 1 if bad else 0


if __name__ == "__main__":
    # argparse: "--help" mostra a ajuda em vez de virar o nome da pasta de destino
    ap = argparse.ArgumentParser(description="Baixa as músicas de teste do motor de referência e confere o SHA-256.")
    ap.add_argument("dest", nargs="?", default="referencias-teste", help="pasta de destino (padrão: referencias-teste)")
    sys.exit(main(ap.parse_args().dest))
