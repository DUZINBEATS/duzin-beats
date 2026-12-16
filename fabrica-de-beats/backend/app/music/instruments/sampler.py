"""Importação segura de samples WAV e reprodução de instrumentos baseados em sample.

Nada enviado pelo usuário é executado: o arquivo é INTERPRETADO como dados de áudio, validado (formato,
tamanho, duração, canais, taxa de amostragem) e regravado em um WAV canônico (mono, float32 -> PCM 24 bits),
descartando metadados e qualquer conteúdo extra do arquivo original.
"""
from __future__ import annotations

import io
import struct
from dataclasses import dataclass

import numpy as np
from scipy.signal import resample_poly

MAX_BYTES = 20 * 1024 * 1024
MAX_SECONDS = {"oneshot": 12.0, "melodic": 30.0}
SR_RANGE = (8000, 192000)


class SampleError(ValueError):
    def __init__(self, code: str, message: str) -> None:
        super().__init__(code)
        self.code, self.message = code, message


@dataclass(frozen=True)
class SampleData:
    audio: np.ndarray  # mono float32
    sr: int
    root_note: int | None = None
    kind: str = "oneshot"

    @property
    def duration_s(self) -> float:
        return len(self.audio) / self.sr


def parse_wav(data: bytes, kind: str = "oneshot", root_note: int | None = None) -> SampleData:
    """Lê PCM 8/16/24/32 bits ou float 32/64 (inclusive WAVE_FORMAT_EXTENSIBLE). Recusa o restante."""
    if kind not in MAX_SECONDS:
        raise SampleError("kind_invalid", "Tipo de sample inválido.")
    if len(data) > MAX_BYTES:
        raise SampleError("file_too_large", "O arquivo excede o limite de 20 MB.")
    if len(data) < 44 or data[:4] != b"RIFF" or data[8:12] != b"WAVE":
        raise SampleError("not_wav", "Envie um arquivo WAV válido (RIFF/WAVE).")
    pos, fmt, pcm = 12, None, None
    while pos + 8 <= len(data):
        cid, size = data[pos:pos + 4], struct.unpack("<I", data[pos + 4:pos + 8])[0]
        body = data[pos + 8:pos + 8 + size]
        if cid == b"fmt " and size >= 16:
            fmt = struct.unpack("<HHIIHH", body[:16])
            if fmt[0] == 0xFFFE and size >= 26:
                fmt = (struct.unpack("<H", body[24:26])[0],) + fmt[1:]
        elif cid == b"data":
            if size > len(data) - pos - 8:
                raise SampleError("truncated", "Arquivo WAV incompleto (truncado).")
            pcm = body
        pos += 8 + size + (size & 1)
    if fmt is None or pcm is None:
        raise SampleError("not_wav", "Cabeçalho WAV incompleto.")
    tag, channels, sr, _, _, bits = fmt
    if channels not in (1, 2) or not (SR_RANGE[0] <= sr <= SR_RANGE[1]):
        raise SampleError("unsupported_format", "Use WAV mono/estéreo entre 8 kHz e 192 kHz.")
    if tag == 1 and bits in (8, 16, 24, 32):
        if bits == 8:
            x = (np.frombuffer(pcm[: len(pcm) // channels * channels], np.uint8).astype(np.float32) - 128) / 128
        elif bits == 16:
            x = np.frombuffer(pcm[: len(pcm) // (2 * channels) * 2 * channels], "<i2").astype(np.float32) / 32768
        elif bits == 24:
            raw = np.frombuffer(pcm[: len(pcm) // (3 * channels) * 3 * channels], np.uint8).reshape(-1, 3)
            ints = (raw[:, 0].astype(np.int32) | (raw[:, 1].astype(np.int32) << 8) | (raw[:, 2].astype(np.int32) << 16))
            x = np.where(ints >= 1 << 23, ints - (1 << 24), ints).astype(np.float32) / (1 << 23)
        else:
            x = np.frombuffer(pcm[: len(pcm) // (4 * channels) * 4 * channels], "<i4").astype(np.float32) / 2 ** 31
    elif tag == 3 and bits in (32, 64):
        dtype = "<f4" if bits == 32 else "<f8"
        x = np.frombuffer(pcm[: len(pcm) // (bits // 8 * channels) * (bits // 8) * channels], dtype).astype(np.float32)
    else:
        raise SampleError("unsupported_format", "Formato de amostra não suportado (use PCM ou float).")
    mono = x.reshape(-1, channels).mean(axis=1) if channels == 2 else x
    if len(mono) < 16:
        raise SampleError("too_short", "O sample é curto demais.")
    if len(mono) / sr > MAX_SECONDS[kind]:
        raise SampleError("too_long", f"Duração máxima para este tipo: {MAX_SECONDS[kind]:.0f} s.")
    if not np.isfinite(mono).all():
        raise SampleError("invalid_data", "O áudio contém valores inválidos.")
    if float(np.abs(mono).max()) < 1e-4:
        raise SampleError("silent", "O arquivo é silencioso.")
    return SampleData(np.clip(mono, -1.0, 1.0).astype(np.float32), int(sr), root_note, kind)


def encode_canonical_wav(sample: SampleData) -> bytes:
    """WAV mono PCM 24 bits (sem metadados): é isto que vai para o armazenamento privado."""
    ints = np.round(np.clip(sample.audio, -1, 1) * (2 ** 23 - 1)).astype(np.int32)
    raw = np.stack([ints & 0xFF, (ints >> 8) & 0xFF, (ints >> 16) & 0xFF], axis=1).astype(np.uint8).tobytes()
    header = b"RIFF" + struct.pack("<I", 36 + len(raw)) + b"WAVEfmt " + struct.pack("<IHHIIHH", 16, 1, 1, sample.sr, sample.sr * 3, 3, 24) + b"data" + struct.pack("<I", len(raw))
    return header + raw


def _resample(x: np.ndarray, sr_from: int, sr_to: int) -> np.ndarray:
    if sr_from == sr_to:
        return x
    from math import gcd

    g = gcd(sr_from, sr_to)
    return resample_poly(x, sr_to // g, sr_from // g).astype(np.float32)


def render_sample_voice(sample: SampleData, pitch: int, dur_s: float, vel: float, sr: int) -> np.ndarray:
    audio = _resample(sample.audio, sample.sr, sr).astype(np.float64)
    if sample.kind == "melodic" and sample.root_note is not None:
        ratio = 2 ** ((pitch - sample.root_note) / 12)
        audio = np.interp(np.arange(0, len(audio) - 1, ratio), np.arange(len(audio)), audio)
        keep = int((dur_s + 0.15) * sr)
        if keep < len(audio):
            audio = audio[:keep]
            fade = min(int(0.12 * sr), len(audio))
            audio[-fade:] *= np.linspace(1, 0, fade)
    fade = min(int(0.004 * sr), len(audio))
    audio[-fade:] *= np.linspace(1, 0, fade)
    return audio * (vel ** 1.4)
