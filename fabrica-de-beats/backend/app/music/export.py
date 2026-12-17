"""Exportação real: WAV (16/24 bits PCM ou 32 bits float), MP3 (via ffmpeg), MIDI (SMF tipo 1) e stems (ZIP)."""
from __future__ import annotations

import io
import json
import shutil
import struct
import subprocess
import zipfile

import numpy as np

SAMPLE_RATES = (22050, 32000, 44100, 48000, 88200, 96000)
BIT_DEPTHS = (16, 24, 32)
MP3_BITRATES = (96, 128, 160, 192, 256, 320)


class ExportError(RuntimeError):
    def __init__(self, code: str, message: str) -> None:
        super().__init__(code)
        self.code, self.message = code, message


def resample(audio: np.ndarray, sr_from: int, sr_to: int) -> np.ndarray:
    if sr_from == sr_to:
        return audio
    from math import gcd

    from scipy.signal import resample_poly

    g = gcd(sr_from, sr_to)
    return resample_poly(audio, sr_to // g, sr_from // g, axis=0).astype(np.float32)


def to_wav_bytes(audio: np.ndarray, sr: int, bit_depth: int = 16, dither: bool = True) -> bytes:
    if bit_depth not in BIT_DEPTHS:
        raise ExportError("bit_depth_invalid", f"Profundidade inválida. Use {BIT_DEPTHS}.")
    x = np.clip(audio.astype(np.float64), -1.0, 1.0)
    channels = x.shape[1]
    if bit_depth == 32:
        raw, tag, width = x.astype("<f4").tobytes(), 3, 4
    elif bit_depth == 16:
        if dither:  # TPDF: evita distorção de quantização em sinais fracos
            rng = np.random.default_rng(0)
            x = x + (rng.random(x.shape) - rng.random(x.shape)) / 32768
        raw, tag, width = np.round(np.clip(x, -1, 1) * 32767).astype("<i2").tobytes(), 1, 2
    else:
        ints = np.round(x * 8388607).astype(np.int32).reshape(-1)
        raw = np.stack([ints & 0xFF, (ints >> 8) & 0xFF, (ints >> 16) & 0xFF], axis=1).astype(np.uint8).tobytes()
        tag, width = 1, 3
    fmt = struct.pack("<HHIIHH", tag, channels, sr, sr * channels * width, channels * width, bit_depth)
    return b"RIFF" + struct.pack("<I", 4 + 8 + 16 + 8 + len(raw)) + b"WAVEfmt " + struct.pack("<I", 16) + fmt + b"data" + struct.pack("<I", len(raw)) + raw


def ffmpeg_available(path: str = "ffmpeg") -> bool:
    return shutil.which(path) is not None


# O MP3 (com perdas) cria picos entre amostras que o PCM não tinha: medido no funk "300 no 7" com o master a -1,1 dBTP,
# o MP3 saiu a -0,8 (192 kbps) e +0,3 dBTP (320 kbps), acima de 0 dBFS. Por isso o MP3 é decodificado e medido; se passar do
# teto, os PICOS do PCM descem o que o MP3 passou (limitador, não ganho geral: abaixar tudo custava 1 a 1,6 dB de volume)
# e o arquivo é codificado de novo (no máximo duas vezes). Só reduz, nunca aumenta.
MP3_TRUE_PEAK_CEILING_DB = -1.0


def _encode_mp3(audio: np.ndarray, sr: int, bitrate_kbps: int, ffmpeg_path: str, title: str, artist: str) -> bytes:
    wav = to_wav_bytes(audio, sr, 16, dither=True)
    cmd = [ffmpeg_path, "-hide_banner", "-loglevel", "error", "-f", "wav", "-i", "pipe:0", "-codec:a", "libmp3lame", "-b:a", f"{bitrate_kbps}k",
           "-metadata", f"title={title[:80]}", "-metadata", f"artist={artist}", "-f", "mp3", "pipe:1"]
    try:
        done = subprocess.run(cmd, input=wav, capture_output=True, timeout=120, check=False)
    except subprocess.TimeoutExpired as exc:
        raise ExportError("ffmpeg_timeout", "A conversão para MP3 excedeu o tempo limite.") from exc
    if done.returncode != 0 or not done.stdout:
        raise ExportError("ffmpeg_failed", "Falha ao converter para MP3.")
    return done.stdout


def _decoded_true_peak_db(mp3: bytes, sr: int, channels: int, ffmpeg_path: str) -> float | None:
    """Pico real (8x) do MP3 decodificado, como um player o toca. None se o ffmpeg não decodificar (não bloqueia a exportação)."""
    from app.music.dsp.loudness import true_peak_db

    cmd = [ffmpeg_path, "-hide_banner", "-loglevel", "error", "-f", "mp3", "-i", "pipe:0", "-f", "f32le", "-ac", str(channels), "-ar", str(sr), "pipe:1"]
    try:
        done = subprocess.run(cmd, input=mp3, capture_output=True, timeout=120, check=False)
    except subprocess.TimeoutExpired:
        return None
    if done.returncode != 0 or len(done.stdout) < 4 * channels:
        return None
    pcm = np.frombuffer(done.stdout, dtype="<f4")
    return true_peak_db(pcm[: len(pcm) // channels * channels].reshape(-1, channels))


def to_mp3_bytes(audio: np.ndarray, sr: int, bitrate_kbps: int = 192, ffmpeg_path: str = "ffmpeg", title: str = "", artist: str = "Fábrica de Beats") -> bytes:
    if bitrate_kbps not in MP3_BITRATES:
        raise ExportError("bitrate_invalid", f"Bitrate inválido. Use {MP3_BITRATES}.")
    if not ffmpeg_available(ffmpeg_path):
        raise ExportError("ffmpeg_missing", "A exportação MP3 depende do ffmpeg instalado no servidor (variável FFMPEG_PATH).")
    data = _encode_mp3(audio, sr, bitrate_kbps, ffmpeg_path, title, artist)
    pcm_tp = None
    for _ in range(2):
        tp = _decoded_true_peak_db(data, sr, audio.shape[1], ffmpeg_path)
        if tp is None or tp <= MP3_TRUE_PEAK_CEILING_DB:
            break
        from app.music.dsp.loudness import limit, true_peak_db

        if pcm_tp is None:
            pcm_tp = true_peak_db(audio)
        pcm_tp = min(pcm_tp, MP3_TRUE_PEAK_CEILING_DB) - (tp - MP3_TRUE_PEAK_CEILING_DB) - 0.1
        limited, _ = limit(np.asarray(audio, dtype=np.float64), sr, pcm_tp, 80.0)
        audio = limited.astype(np.float32)
        data = _encode_mp3(audio, sr, bitrate_kbps, ffmpeg_path, title, artist)
    return data

def peaks(audio: np.ndarray, buckets: int = 600) -> list[float]:
    """Envelope de pico por trecho (0..1) para desenhar a waveform real no navegador."""
    mono = np.abs(audio).max(axis=1) if audio.ndim == 2 else np.abs(audio)
    if mono.size == 0:
        return [0.0] * buckets
    edges = np.linspace(0, len(mono), buckets + 1).astype(int)
    return [round(float(mono[a:b].max()) if b > a else 0.0, 3) for a, b in zip(edges[:-1], edges[1:])]


# ---------------------------------------------------------------------------------- MIDI
GM_DRUM = {"kick": 36, "snare": 38, "clap": 39, "hat": 42, "open_hat": 46, "tambor": 45, "perc": 56, "pandeiro": 54, "tanta": 64, "surdo": 41, "recoreco": 70}
GM_PROGRAM = {"bass.808": 38, "bass.808_dist": 38, "bass.electric": 33, "bass.synth": 38, "piano.keys": 0, "pad.warm": 89, "pad.dark": 95,
              "lead.saw": 81, "lead.pluck": 84, "lead.bell": 14, "lead.square": 80, "guitar.nylon": 24, "guitar.steel": 25, "guitar.clean": 27, "accordion.reed": 21}


def _vlq(value: int) -> bytes:
    out = [value & 0x7F]
    value >>= 7
    while value:
        out.append((value & 0x7F) | 0x80)
        value >>= 7
    return bytes(reversed(out))


def _chunk(kind: bytes, payload: bytes) -> bytes:
    return kind + struct.pack(">I", len(payload)) + payload


def to_midi_bytes(doc: dict, ppq: int = 480) -> bytes:
    """MIDI tipo 1: uma pista por faixa do beat (+ pista de andamento). Bateria no canal 10 (GM)."""
    bpm = doc["tempo"]["bpm"]
    tempo = _chunk(b"MTrk", _vlq(0) + b"\xff\x51\x03" + int(60_000_000 / bpm).to_bytes(3, "big") + _vlq(0) + b"\xff\x58\x04\x04\x02\x18\x08"
                   + _vlq(0) + b"\xff\x03" + bytes([min(len(doc["meta"]["name"].encode()), 60)]) + doc["meta"]["name"].encode()[:60] + _vlq(0) + b"\xff\x2f\x00")
    tracks = [tempo]
    channel = 0
    for track in doc["tracks"]:
        is_drum = track["group"] in ("drums", "percussion")
        if is_drum:
            ch = 9
        else:
            ch = channel
            channel = (channel + 1) % 16
            if channel == 9:
                channel = 10
        events: list[tuple[int, int, bytes]] = []
        for n in track["notes"]:
            pitch = GM_DRUM.get(track["role"], n["p"]) if is_drum and track["role"] not in ("perc",) else n["p"]
            on = int(round(n["s"] * ppq))
            off = max(on + 1, int(round((n["s"] + n["d"]) * ppq)))
            events.append((on, 1, bytes([0x90 | ch, pitch & 0x7F, max(1, min(127, n["v"]))])))
            events.append((off, 0, bytes([0x80 | ch, pitch & 0x7F, 0])))
        events.sort(key=lambda e: (e[0], e[1]))
        name = track["name"].encode("utf-8")[:60]
        body = _vlq(0) + b"\xff\x03" + bytes([len(name)]) + name
        if not is_drum:
            body += _vlq(0) + bytes([0xC0 | ch, GM_PROGRAM.get(track["instrument"]["ref"].split(":", 1)[1], 0)])
        last = 0
        for tick, _, data in events:
            body += _vlq(tick - last) + data
            last = tick
        body += _vlq(0) + b"\xff\x2f\x00"
        tracks.append(_chunk(b"MTrk", body))
    return _chunk(b"MThd", struct.pack(">HHH", 1, len(tracks), ppq)) + b"".join(tracks)


# ---------------------------------------------------------------------------------- STEMS
STEM_GROUPS = ("drums", "bass", "melody", "percussion", "harmony")


def stems_zip(stems: dict[str, np.ndarray], doc: dict, sr: int, bit_depth: int = 24, per_track: bool = False) -> bytes:
    """ZIP com um WAV por grupo (bateria, baixo, melodia, percussão, harmonia) — todos com o MESMO tamanho e início."""
    n = max((len(v) for v in stems.values()), default=0)
    groups: dict[str, np.ndarray] = {g: np.zeros((n, 2), np.float32) for g in STEM_GROUPS}
    by_id = {t["id"]: t for t in doc["tracks"]}
    files: dict[str, np.ndarray] = {}
    for tid, audio in stems.items():
        t = by_id[tid]
        groups[t["group"]][: len(audio)] += audio
        if per_track:
            files[f"tracks/{t['role']}_{tid}.wav"] = np.pad(audio, ((0, n - len(audio)), (0, 0)))
    manifest = {"sample_rate": sr, "bit_depth": bit_depth, "length_samples": n, "bpm": doc["tempo"]["bpm"], "name": doc["meta"]["name"],
                "stems": {}, "note": "Todos os stems começam em 0 e têm o mesmo comprimento: some-os para obter o beat."}
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as z:
        for g, audio in groups.items():
            if np.abs(audio).max() > 0:
                z.writestr(f"{g}.wav", to_wav_bytes(np.clip(audio, -1, 1), sr, bit_depth))
                manifest["stems"][g] = f"{g}.wav"
        for path, audio in files.items():
            z.writestr(path, to_wav_bytes(np.clip(audio, -1, 1), sr, bit_depth))
        z.writestr("manifest.json", json.dumps(manifest, ensure_ascii=False, indent=2))
    return buf.getvalue()
