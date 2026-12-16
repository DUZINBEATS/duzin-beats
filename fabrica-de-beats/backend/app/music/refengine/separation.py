"""Separação de fontes: voz, bateria, baixo e "outros" (instrumentos melódicos/harmônicos).

Usada SÓ para análise: os stems vivem em memória durante o trabalho e são descartados no fim. Nunca são
gravados nem entregues ao usuário (a referência é do usuário; as caixas geradas não contêm áudio dela).

Adaptadores:
  DemucsSeparator  -> modelo htdemucs (Meta, licença MIT), CPU ou GPU (CUDA). Processa em blocos com sobreposição
                      para limitar memória; converte cada bloco para mono 22,05 kHz assim que sai do modelo.
  DspSeparator     -> alternativa SEM modelo (HPSS + filtro): separa percussão/harmonia/grave de forma grosseira e
                      NÃO separa a voz. Sempre declarada no resultado (method="dsp_fallback") com aviso.
`get_separator("auto")` usa o Demucs quando torch+demucs estão instalados; senão o DSP.
"""
from __future__ import annotations

import logging
import os
import threading
from dataclasses import dataclass, field
from typing import Callable, Protocol

import numpy as np
from scipy import signal

from app.music.refengine.audio import SEP_SR, SR, to_analysis_rate

logger = logging.getLogger(__name__)
Progress = Callable[[float, str], None]


@dataclass
class Stems:
    drums: np.ndarray
    bass: np.ndarray
    other: np.ndarray
    vocals: np.ndarray | None
    mix: np.ndarray
    method: str
    model: str | None = None
    warnings: list[str] = field(default_factory=list)

    @property
    def instrumental(self) -> np.ndarray:
        return self.drums + self.bass + self.other


class Separator(Protocol):
    name: str

    def separate(self, stereo: np.ndarray, progress: Progress | None = None) -> Stems: ...


def _noop(_: float, __: str) -> None:
    return None


# ---------------------------------------------------------------------------------------------- DSP
class DspSeparator:
    """HPSS (mediana horizontal x vertical no espectrograma) + passa-baixas para o grave. Sem voz."""

    name = "dsp_fallback"

    CHUNK_S, OVERLAP_S = 30.0, 2.0

    @staticmethod
    def _hpss(mono: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
        from scipy import ndimage

        n_fft, hop = 2048, 512
        _, _, z = signal.stft(mono, nperseg=n_fft, noverlap=n_fft - hop, window="hann")
        mag = np.abs(z)
        harm = ndimage.median_filter(mag, size=(1, 17))
        perc = ndimage.median_filter(mag, size=(17, 1))
        mask_p = perc**2 / (perc**2 + harm**2 + 1e-12)
        _, drums = signal.istft(z * mask_p, nperseg=n_fft, noverlap=n_fft - hop, window="hann")
        _, harmonic = signal.istft(z * (1 - mask_p), nperseg=n_fft, noverlap=n_fft - hop, window="hann")
        n = len(mono)
        fit = lambda a: np.pad(a[:n], (0, max(0, n - len(a)))).astype(np.float32)  # noqa: E731
        return fit(drums), fit(harmonic)

    def separate(self, stereo: np.ndarray, progress: Progress | None = None) -> Stems:
        progress = progress or _noop
        mono = to_analysis_rate(stereo, SEP_SR)
        n = len(mono)
        progress(0.2, "Separando percussão e harmonia (método sem modelo)")
        # em trechos de 30 s com 2 s de sobreposição e rampa nas emendas: memória constante (música de 10 min num PC de 4 GB)
        chunk, ov = int(self.CHUNK_S * SR), int(self.OVERLAP_S * SR)
        drums, harmonic, weight = (np.zeros(n, dtype=np.float32) for _ in range(3))
        starts = list(range(0, max(1, n - ov), chunk - ov)) or [0]
        for k, a in enumerate(starts):
            b = min(n, a + chunk)
            d, h = self._hpss(mono[a:b])
            w = np.ones(b - a, dtype=np.float32)
            r = min(ov, b - a)
            if a > 0:
                w[:r] = np.linspace(0, 1, r, dtype=np.float32)
            if b < n:
                w[-r:] = np.minimum(w[-r:], np.linspace(1, 0, r, dtype=np.float32))
            drums[a:b] += d * w
            harmonic[a:b] += h * w
            weight[a:b] += w
            progress(0.2 + 0.7 * (k + 1) / len(starts), f"Separando percussão e harmonia (trecho {k + 1} de {len(starts)})")
            if b >= n:
                break
        weight = np.maximum(weight, 1e-6)
        drums /= weight
        harmonic /= weight
        sos = signal.butter(4, 180.0, "lowpass", fs=SR, output="sos")
        bass = signal.sosfiltfilt(sos, harmonic).astype(np.float32)
        other = (harmonic - bass).astype(np.float32)
        progress(1.0, "Separação concluída")
        return Stems(drums, bass, other, None, mono.astype(np.float32), self.name, None,
                     ["A voz NÃO foi separada (servidor sem o modelo Demucs): a análise de melodia e harmonia pode ser contaminada pelo canto."])


# ---------------------------------------------------------------------------------------------- DEMUCS
_MODEL_LOCK = threading.Lock()
_MODELS: dict[str, object] = {}
_RUN_LOCK = threading.BoundedSemaphore(1)  # um modelo pesado por processo de cada vez (controle de memória)


def demucs_available() -> bool:
    try:
        import demucs.apply  # noqa: F401
        import demucs.pretrained  # noqa: F401
        import torch  # noqa: F401
    except Exception:  # noqa: BLE001
        return False
    return True


class DemucsSeparator:
    name = "demucs"

    def __init__(self, model: str = "htdemucs", device: str = "auto", threads: int | None = None, chunk_s: float = 40.0, overlap_s: float = 2.0) -> None:
        self.model_name, self.device, self.threads, self.chunk_s, self.overlap_s = model, device, threads, chunk_s, overlap_s

    def _model(self):  # noqa: ANN202
        with _MODEL_LOCK:
            if self.model_name not in _MODELS:
                from demucs.pretrained import get_model

                m = get_model(self.model_name)  # baixa os pesos oficiais na 1ª vez (TORCH_HOME); o Demucs confere o hash
                m.eval()
                _MODELS[self.model_name] = m
            return _MODELS[self.model_name]

    def _device(self) -> str:
        import torch

        if self.device == "auto":
            return "cuda" if torch.cuda.is_available() else "cpu"
        return self.device

    def separate(self, stereo: np.ndarray, progress: Progress | None = None) -> Stems:
        import torch
        from demucs.apply import apply_model

        progress = progress or _noop
        model = self._model()
        device = self._device()
        if self.threads:
            torch.set_num_threads(int(self.threads))
        sources = list(model.sources)  # ['drums', 'bass', 'other', 'vocals']
        n = stereo.shape[1]
        chunk, ov = int(self.chunk_s * SEP_SR), int(self.overlap_s * SEP_SR)
        step = max(1, chunk - ov)
        n_out = len(to_analysis_rate(np.zeros(n, dtype=np.float32), SEP_SR))
        out = {s: np.zeros(n_out, dtype=np.float32) for s in sources}
        weight = np.zeros(n_out, dtype=np.float32)
        starts = list(range(0, max(1, n - ov), step)) or [0]
        with _RUN_LOCK:
            for k, a in enumerate(starts):
                b = min(n, a + chunk)
                seg = torch.from_numpy(np.ascontiguousarray(stereo[:, a:b]))
                ref = seg.mean(0)
                mean, std = ref.mean(), ref.std() + 1e-8
                with torch.no_grad():
                    est = apply_model(model, ((seg - mean) / std)[None].to(device), shifts=0, split=True, overlap=0.25, progress=False, device=device)[0]  # shifts=0: sem deslocamento aleatório (mesma música = mesmo perfil)
                est = (est * std + mean).cpu().numpy()
                # janela de transição (rampa) nas emendas; vira mono 22,05 kHz já aqui (memória baixa)
                a2 = int(round(a * SR / SEP_SR))
                for s_i, s in enumerate(sources):
                    mono = to_analysis_rate(est[s_i], SEP_SR)
                    if s_i == 0:
                        w = np.ones(len(mono), dtype=np.float32)
                        r = int(round(ov * SR / SEP_SR))
                        if a > 0 and r > 0:
                            w[:r] = np.linspace(0, 1, r, dtype=np.float32)
                        if b < n and r > 0:
                            w[-r:] = np.minimum(w[-r:], np.linspace(1, 0, r, dtype=np.float32))
                        end = min(n_out, a2 + len(mono))
                        weight[a2:end] += w[: end - a2]
                    end = min(n_out, a2 + len(mono))
                    out[s][a2:end] += (mono * w)[: end - a2]
                progress((k + 1) / len(starts), f"Separando voz e instrumentos (bloco {k + 1} de {len(starts)})")
                if b >= n:
                    break
        weight = np.maximum(weight, 1e-6)
        stems = {s: (out[s] / weight).astype(np.float32) for s in sources}
        mix = to_analysis_rate(stereo, SEP_SR)
        return Stems(stems["drums"], stems["bass"], stems["other"], stems.get("vocals"), mix[: n_out], f"demucs:{self.model_name}", self.model_name, [])


def get_separator(kind: str = "auto", *, model: str = "htdemucs", device: str = "auto", threads: int | None = None) -> Separator:
    kind = (kind or "auto").lower()
    if kind == "dsp":
        return DspSeparator()
    if kind in ("auto", "demucs"):
        if demucs_available():
            return DemucsSeparator(model=model, device=device, threads=threads or int(os.getenv("ANALYSIS_THREADS", "0") or 0) or None)
        if kind == "demucs":
            raise RuntimeError("SEPARATION_BACKEND=demucs, mas torch/demucs não estão instalados (veja requirements-ml.txt).")
    return DspSeparator()
