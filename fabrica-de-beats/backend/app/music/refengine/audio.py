"""Decodificação da referência em qualidade de separação (estéreo 44,1 kHz) e conversão para a taxa de análise.

Segurança: o tipo vem do CONTEÚDO (reference_io.sniff), o ffmpeg roda sem shell, com protocolo restrito a pipe,
tempo e duração limitados. Nada aqui escreve em disco.
"""
from __future__ import annotations

import io
import math
import shutil
import subprocess

import numpy as np
from scipy import signal
from scipy.io import wavfile

from app.music.reference_io import MAX_BYTES, MAX_SECONDS, AudioError, _to_float, sniff

SEP_SR = 44100
SR = 22050


def _ffmpeg_exe(ffmpeg_path: str) -> str:
    exe = shutil.which(ffmpeg_path) or (ffmpeg_path if ffmpeg_path and shutil.os.path.isfile(ffmpeg_path) else None)
    if exe is None:
        raise AudioError("ffmpeg_missing", "Para ler MP3, M4A, OGG ou FLAC o servidor precisa do ffmpeg. Envie um arquivo WAV ou peça ao administrador para instalar o ffmpeg.")
    return exe


def _ffmpeg_stereo(data: bytes, ffmpeg_path: str, max_seconds: float) -> np.ndarray:
    exe = _ffmpeg_exe(ffmpeg_path)
    cmd = [exe, "-hide_banner", "-loglevel", "error", "-protocol_whitelist", "pipe", "-i", "pipe:0", "-t", str(int(max_seconds) + 1), "-vn", "-ac", "2", "-ar", str(SEP_SR), "-f", "f32le", "pipe:1"]
    try:
        run = subprocess.run(cmd, input=data, capture_output=True, timeout=180, check=False)  # noqa: S603 (argumentos fixos, sem shell)
    except subprocess.TimeoutExpired as exc:
        raise AudioError("audio_invalid", "O arquivo demorou demais para ser lido.") from exc
    if run.returncode != 0 or len(run.stdout) < 8:
        raise AudioError("audio_invalid", "Não foi possível ler este arquivo de áudio.")
    raw = np.frombuffer(run.stdout[: len(run.stdout) // 8 * 8], dtype="<f4")
    return raw.reshape(-1, 2).T.copy()


def decode_stereo(data: bytes, ffmpeg_path: str = "ffmpeg", max_seconds: float = MAX_SECONDS) -> np.ndarray:
    """Devolve (2, n) float32 a 44,1 kHz. Mono vira estéreo duplicado. Levanta AudioError com mensagem clara."""
    if not data or len(data) > MAX_BYTES:
        raise AudioError("audio_too_large", f"O arquivo precisa ter até {MAX_BYTES // (1024 * 1024)} MB.")
    kind = sniff(data)
    if kind is None:
        raise AudioError("unsupported_audio", "Formato não suportado. Envie WAV, MP3, M4A, OGG ou FLAC.")
    audio: np.ndarray | None = None
    if kind == "wav":
        try:
            sr, raw = wavfile.read(io.BytesIO(data))
            x = _to_float(raw)
            x = np.stack([x, x]) if x.ndim == 1 else x[:, :2].T
            if x.shape[0] == 1:
                x = np.vstack([x, x])
            if int(sr) != SEP_SR:
                g = math.gcd(int(sr), SEP_SR)
                x = signal.resample_poly(x, SEP_SR // g, int(sr) // g, axis=1)
            audio = x.astype(np.float32)
        except (ValueError, TypeError):
            audio = None  # WAV exótico: tenta o ffmpeg
    if audio is None:
        audio = _ffmpeg_stereo(data, ffmpeg_path, max_seconds)
    if audio.shape[1] / SEP_SR > max_seconds + 1:
        raise AudioError("audio_too_long", f"O áudio precisa ter até {int(max_seconds // 60)} minutos.")
    if not np.isfinite(audio).all():
        raise AudioError("audio_invalid", "O arquivo contém amostras inválidas.")
    return np.ascontiguousarray(audio, dtype=np.float32)


def to_analysis_rate(x: np.ndarray, sr: int = SEP_SR) -> np.ndarray:
    """Qualquer forma (n,), (2, n) ou (n, 2) -> mono float32 a 22,05 kHz."""
    x = np.asarray(x, dtype=np.float32)
    if x.ndim == 2:
        x = x.mean(axis=0) if x.shape[0] <= 2 else x.mean(axis=1)
    if sr != SR:
        g = math.gcd(int(sr), SR)
        x = signal.resample_poly(x, SR // g, int(sr) // g).astype(np.float32)
    return x


def rms_db(x: np.ndarray | None) -> float:
    if x is None or len(x) == 0:
        return -120.0
    return round(20 * math.log10(float(np.sqrt(np.mean(np.square(x, dtype=np.float64)))) + 1e-9), 1)


def stft_frames(n: int, n_fft: int, hop: int) -> int:
    """Número de quadros de scipy.signal.stft(boundary='zeros', padded=True) — o padrão do scipy."""
    length = n + 2 * (n_fft // 2)
    extra = (-(length - n_fft) % hop) % n_fft
    return (length + extra - n_fft) // hop + 1


def stft_mag_blocks(x: np.ndarray, n_fft: int, hop: int, block: int = 1024):
    """Magnitude da STFT em blocos de quadros: (k0, mag[bins, quadros]). Mesmos números de
    scipy.signal.stft(window='hann') — mesma janela, escala e convenção de bordas —, sem alocar o
    espectrograma inteiro. Uma música de 10 min cabe num PC de 4 GB."""
    from numpy.lib.stride_tricks import sliding_window_view

    n = len(x)
    total = stft_frames(n, n_fft, hop)
    win = signal.get_window("hann", n_fft)
    scale = 1.0 / win.sum()
    half = n_fft // 2
    for k0 in range(0, total, block):
        k1 = min(total, k0 + block)
        a, b = k0 * hop - half, (k1 - 1) * hop - half + n_fft
        seg = np.zeros(b - a, dtype=np.float64)
        lo, hi = max(0, a), min(n, b)
        if hi > lo:
            seg[lo - a: hi - a] = x[lo:hi]
        frames = sliding_window_view(seg, n_fft)[::hop]
        yield k0, np.abs(np.fft.rfft(frames * win, axis=1)).T * scale
