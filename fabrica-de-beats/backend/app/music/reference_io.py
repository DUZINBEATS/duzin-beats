"""Leitura SEGURA de arquivos de áudio de referência: identifica pelo conteúdo, limita tamanho/duração, decodifica sem shell."""
from __future__ import annotations

import contextlib
import io
import os
import shutil
import subprocess
import tempfile
from collections.abc import Iterator

import numpy as np
from scipy.io import wavfile

from app.music.reference import SR

MAX_BYTES = 40 * 1024 * 1024
MAX_SECONDS = 600.0


class AudioError(Exception):
    def __init__(self, code: str, message: str) -> None:
        super().__init__(message)
        self.code, self.message = code, message


def sniff(data: bytes) -> str | None:
    """Tipo pelo CONTEÚDO (o nome/extensão enviados pelo usuário nunca são confiados)."""
    if data[:4] == b"RIFF" and data[8:12] == b"WAVE":
        return "wav"
    if data[:3] == b"ID3" or (len(data) > 2 and data[0] == 0xFF and (data[1] & 0xE0) == 0xE0):
        return "mp3"
    if data[:4] == b"OggS":
        return "ogg"
    if data[:4] == b"fLaC":
        return "flac"
    if data[4:8] == b"ftyp":
        return "m4a"
    return None


def _to_float(arr: np.ndarray) -> np.ndarray:
    if arr.dtype == np.uint8:
        return (arr.astype(np.float32) - 128.0) / 128.0
    if np.issubdtype(arr.dtype, np.integer):
        return arr.astype(np.float32) / float(np.iinfo(arr.dtype).max + 1)
    return arr.astype(np.float32)


@contextlib.contextmanager
def ffmpeg_input(data: bytes) -> Iterator[tuple[list[str], dict]]:
    """Argumentos de entrada do ffmpeg e o que entregar no stdin.

    Quase tudo vai por pipe (nada em disco). A exceção é MP4/M4A (caixa "ftyp"): o índice "moov" pode estar no FIM
    do arquivo (vídeo gravado no celular, muitos downloads), e pela pipe o ffmpeg não volta ao começo para lê-lo.
    Esses vão por um arquivo temporário privado (0600), apagado logo depois, com o formato forçado (mov), só o
    protocolo "file" liberado e as referências externas do MP4 ("drefs") desligadas, que é o padrão do ffmpeg.
    """
    if sniff(data) != "m4a":
        yield ["-protocol_whitelist", "pipe", "-i", "pipe:0"], {"input": data}
        return
    fd, path = tempfile.mkstemp(prefix="fb-ref-", suffix=".mp4")
    try:
        with os.fdopen(fd, "wb") as f:
            f.write(data)
        yield ["-nostdin", "-protocol_whitelist", "file", "-f", "mov", "-i", path], {"stdin": subprocess.DEVNULL}
    finally:
        with contextlib.suppress(OSError):
            os.unlink(path)


def _ffmpeg(data: bytes, ffmpeg_path: str) -> np.ndarray:
    exe = shutil.which(ffmpeg_path) or (ffmpeg_path if ffmpeg_path and shutil.os.path.isfile(ffmpeg_path) else None)
    if exe is None:
        raise AudioError("ffmpeg_missing", "Para ler MP3, M4A, MP4, OGG ou FLAC o servidor precisa do ffmpeg. Envie um arquivo WAV ou peça ao administrador para instalar o ffmpeg.")
    try:
        with ffmpeg_input(data) as (source, feed):
            cmd = [exe, "-hide_banner", "-loglevel", "error", *source, "-t", str(int(MAX_SECONDS) + 1), "-vn", "-ac", "1", "-ar", str(SR), "-f", "s16le", "pipe:1"]
            run = subprocess.run(cmd, capture_output=True, timeout=90, check=False, **feed)  # noqa: S603 (argumentos fixos, sem shell)
    except subprocess.TimeoutExpired as exc:
        raise AudioError("audio_invalid", "O arquivo demorou demais para ser lido.") from exc
    if run.returncode != 0 or not run.stdout:
        raise AudioError("audio_invalid", "Não foi possível ler este arquivo de áudio.")
    return np.frombuffer(run.stdout[: len(run.stdout) // 2 * 2], dtype="<i2").astype(np.float32) / 32768.0


def decode_reference(data: bytes, ffmpeg_path: str = "ffmpeg") -> np.ndarray:
    """Devolve áudio MONO em float32 a 22,05 kHz (taxa da análise)."""
    if not data or len(data) > MAX_BYTES:
        raise AudioError("audio_too_large", f"O arquivo precisa ter até {MAX_BYTES // (1024 * 1024)} MB.")
    kind = sniff(data)
    if kind is None:
        raise AudioError("unsupported_audio", "Formato não suportado. Envie WAV, MP3, M4A, MP4 (vídeo), OGG ou FLAC.")
    audio: np.ndarray | None = None
    if kind == "wav":
        try:
            sr, raw = wavfile.read(io.BytesIO(data))
            x = _to_float(raw)
            x = x.mean(axis=1) if x.ndim == 2 else x
            if sr != SR:
                from math import gcd

                from scipy import signal

                g = gcd(int(sr), SR)
                x = signal.resample_poly(x, SR // g, int(sr) // g).astype(np.float32)
            audio = x
        except (ValueError, TypeError):
            audio = None  # WAV exótico (ex.: ADPCM): tenta o ffmpeg
    if audio is None:
        audio = _ffmpeg(data, ffmpeg_path)
    if len(audio) / SR > MAX_SECONDS:
        raise AudioError("audio_too_long", f"O áudio precisa ter até {int(MAX_SECONDS // 60)} minutos.")
    if not np.isfinite(audio).all():
        raise AudioError("audio_invalid", "O arquivo contém amostras inválidas.")
    return audio


def to_wav16(audio: np.ndarray) -> bytes:
    buf = io.BytesIO()
    wavfile.write(buf, SR, (np.clip(audio, -1, 1) * 32767).astype("<i2"))
    return buf.getvalue()
