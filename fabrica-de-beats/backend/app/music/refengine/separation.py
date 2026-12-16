"""Separação de fontes: voz, bateria, baixo e "outros" (instrumentos melódicos/harmônicos).

Usada SÓ para análise: os stems vivem em memória durante o trabalho e são descartados no fim. Nunca são
gravados nem entregues ao usuário (a referência é do usuário; as caixas geradas não contêm áudio dela).

Adaptadores:
  SpleeterSeparator -> Spleeter 4 stems (Deezer; código e modelos pré-treinados sob licença MIT), rodando em NumPy
                       puro (`spleeter.py`), sem TensorFlow. Separa voz, bateria, baixo e outros. Pesos: 157 MB,
                       baixados uma vez com `flask --app run prepare-models` (SHA-256 conferido) em MODELS_DIR.
  DemucsSeparator   -> modelo htdemucs (Meta). Melhor qualidade, mas a licença dos PESOS para uso comercial não é
                       clara: só entra com SEPARATION_BACKEND=demucs (decisão explícita do dono do servidor).
  DspSeparator      -> alternativa SEM modelo (HPSS + filtro): separa percussão/harmonia/grave de forma grosseira e
                       NÃO separa a voz. Sempre declarada no resultado (method="dsp_fallback") com aviso.
`get_separator("auto")` usa o Spleeter quando os pesos estão instalados; senão o DSP (com aviso de que a voz não
foi separada). O Demucs nunca é escolhido automaticamente.

`Stems.melodic` é o sinal de onde as NOTAS de melodia e harmonia são transcritas. No Spleeter ele não é o stem
"outros" do modelo, e sim a parte harmônica (HPSS, acima de 180 Hz) do instrumental do modelo (mix - voz): no
benchmark realista (8 músicas, FluidSynth) a melodia teve F1 0,61 assim contra 0,48 com o "outros" do Spleeter sem
voz, e 0,54 contra 0,44 com canto real. O "outros" do modelo continua sendo usado para presença, estrutura, timbre,
grade e croma dos acordes, onde ele é mais limpo. Ele também decide em que compassos há instrumento melódico
(`gate_other`, regra em `pitched.melodic_layers`): numa faixa só de bateria e baixo, o vazamento não vira melodia.
"""
from __future__ import annotations

import logging
import os
import threading
from contextlib import nullcontext
from dataclasses import dataclass, field
from pathlib import Path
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
    melodic: np.ndarray | None = None  # de onde transcrever melodia/harmonia; None = o próprio `other`
    melodic_source: str = "other"
    gate_other: bool = False  # True: `other` vem de um modelo e decide em que compassos há instrumento melódico

    @property
    def melodic_signal(self) -> np.ndarray:
        return self.other if self.melodic is None else self.melodic

    @property
    def instrumental(self) -> np.ndarray:
        return self.drums + self.bass + self.other


class Separator(Protocol):
    name: str
    method: str  # o mesmo valor de `Stems.method` (usado para saber se uma análise guardada ainda vale)

    def separate(self, stereo: np.ndarray, progress: Progress | None = None) -> Stems: ...


def _noop(_: float, __: str) -> None:
    return None


DSP_NO_VOCALS = "A voz NÃO foi separada (método leve, sem modelo): a análise de melodia e harmonia pode ser contaminada pelo canto."
DSP_NO_WEIGHTS = ("O modelo de separação de voz (Spleeter) não está instalado neste servidor; foi usado o método leve, que NÃO separa a "
                  "voz. Para instalar (download único de 146 MB): flask --app run prepare-models.")


# ---------------------------------------------------------------------------------------------- DSP
CHUNK_S, OVERLAP_S = 30.0, 2.0
BASS_CUT_HZ = 180.0


def _hpss(mono: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """HPSS por mediana horizontal x vertical no espectrograma -> (percussão, harmonia)."""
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


def hpss_chunked(mono: np.ndarray, progress: Callable[[float, int, int], None] | None = None, *,
                 percussive: bool = True) -> tuple[np.ndarray | None, np.ndarray]:
    """HPSS em trechos de 30 s com 2 s de sobreposição e rampa nas emendas: memória constante (10 min num PC de 4 GB).
    Devolve (percussão ou None, harmonia)."""
    n = len(mono)
    chunk, ov = int(CHUNK_S * SR), int(OVERLAP_S * SR)
    drums = np.zeros(n, dtype=np.float32) if percussive else None
    harmonic, weight = np.zeros(n, dtype=np.float32), np.zeros(n, dtype=np.float32)
    starts = list(range(0, max(1, n - ov), chunk - ov)) or [0]
    for k, a in enumerate(starts):
        b = min(n, a + chunk)
        d, h = _hpss(mono[a:b])
        w = np.ones(b - a, dtype=np.float32)
        r = min(ov, b - a)
        if a > 0:
            w[:r] = np.linspace(0, 1, r, dtype=np.float32)
        if b < n:
            w[-r:] = np.minimum(w[-r:], np.linspace(1, 0, r, dtype=np.float32))
        if drums is not None:
            drums[a:b] += d * w
        harmonic[a:b] += h * w
        weight[a:b] += w
        if progress:
            progress((k + 1) / len(starts), k + 1, len(starts))
        if b >= n:
            break
    weight = np.maximum(weight, 1e-6)
    if drums is not None:
        drums /= weight
    harmonic /= weight
    return drums, harmonic


def split_low(harmonic: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """Parte harmônica -> (grave abaixo de 180 Hz, resto)."""
    sos = signal.butter(4, BASS_CUT_HZ, "lowpass", fs=SR, output="sos")
    bass = signal.sosfiltfilt(sos, harmonic).astype(np.float32)
    return bass, (harmonic - bass).astype(np.float32)


class DspSeparator:
    """HPSS (mediana horizontal x vertical no espectrograma) + passa-baixas para o grave. Sem voz."""

    name = "dsp_fallback"
    method = "dsp_fallback"
    warning = DSP_NO_VOCALS

    def separate(self, stereo: np.ndarray, progress: Progress | None = None) -> Stems:
        progress = progress or _noop
        mono = to_analysis_rate(stereo, SEP_SR)
        progress(0.2, "Separando percussão e harmonia (método sem modelo)")
        drums, harmonic = hpss_chunked(mono, lambda f, k, t: progress(0.2 + 0.7 * f, f"Separando percussão e harmonia (trecho {k} de {t})"))
        bass, other = split_low(harmonic)
        del harmonic
        progress(1.0, "Separação concluída")
        return Stems(drums, bass, other, None, mono.astype(np.float32), self.method, None, [self.warning])


# ---------------------------------------------------------------------------------------------- modelos
_MODEL_LOCK = threading.Lock()
_MODELS: dict[str, object] = {}
_RUN_LOCK = threading.BoundedSemaphore(1)  # um modelo pesado por processo de cada vez (controle de memória)


def default_models_dir() -> Path:
    """MODELS_DIR ou `<projeto>/storage/models` (fora do Git, fora do ZIP)."""
    env = os.getenv("MODELS_DIR", "").strip()
    return Path(env) if env else Path(__file__).resolve().parents[4] / "storage" / "models"


def spleeter_weights(models_dir: Path | str | None = None) -> Path:
    from app.music.refengine.spleeter import WEIGHTS_FILE

    return Path(models_dir or default_models_dir()) / WEIGHTS_FILE


def spleeter_available(models_dir: Path | str | None = None) -> bool:
    return spleeter_weights(models_dir).is_file()


# ---------------------------------------------------------------------------------------------- SPLEETER
class SpleeterSeparator:
    """Spleeter 4 stems em NumPy. Os pesos (157 MB) são carregados a cada análise e liberados no fim."""

    name = "spleeter"
    method = "spleeter:4stems"

    def __init__(self, weights_path: Path, threads: int | None = None) -> None:
        self.weights_path, self.threads = Path(weights_path), threads

    def separate(self, stereo: np.ndarray, progress: Progress | None = None) -> Stems:
        from app.music.refengine import spleeter as sp

        progress = progress or _noop
        if SEP_SR != sp.SAMPLE_RATE:  # pragma: no cover - constante do módulo
            raise RuntimeError("Taxa de amostragem incompatível com o Spleeter.")
        stereo = np.asarray(stereo, dtype=np.float32)
        if stereo.ndim == 1:
            stereo = np.stack([stereo, stereo])
        with _RUN_LOCK:
            progress(0.02, "Carregando o modelo de separação (Spleeter 4 stems)")
            model = sp.load_model(self.weights_path)
            try:
                from threadpoolctl import threadpool_limits

                limit = threadpool_limits(int(self.threads)) if self.threads else nullcontext()
            except ImportError:  # pragma: no cover - vem com o scikit-learn
                limit = nullcontext()
            with limit:
                out = sp.separate(stereo, model, lambda f: progress(0.05 + 0.9 * f, f"Separando voz, bateria, baixo e outros ({int(f * 100)}%)"),
                                  mono=sp.INSTRUMENTS)
            del model
        stems = {}
        for k in list(out):
            stems[k] = to_analysis_rate(out.pop(k), SEP_SR)  # mono 44,1 kHz -> 22,05 kHz, um de cada vez (memória)
        mix = to_analysis_rate(stereo, SEP_SR)
        n = min(len(mix), *(len(v) for v in stems.values()))
        mix, vocals = mix[:n], stems["vocals"][:n]
        # notas de melodia/harmonia: parte harmônica do instrumental do modelo (mix - voz). Medido melhor que o "outros"
        # do Spleeter (veja o docstring do módulo); o "outros" do modelo segue para presença, estrutura e timbre.
        progress(0.96, "Preparando o instrumental para a transcrição")
        _, harmonic = hpss_chunked((mix - vocals).astype(np.float32), percussive=False)
        _, melodic = split_low(harmonic)
        del harmonic
        progress(1.0, "Separação concluída")
        return Stems(stems["drums"][:n], stems["bass"][:n], stems["other"][:n], vocals, mix, self.method, "4stems", [],
                     melodic=melodic, melodic_source="hpss(mix - vocals)", gate_other=True)


# ---------------------------------------------------------------------------------------------- DEMUCS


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

    @property
    def method(self) -> str:
        return f"demucs:{self.model_name}"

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
        return Stems(stems["drums"], stems["bass"], stems["other"], stems.get("vocals"), mix[: n_out], self.method, self.model_name, [])


def get_separator(kind: str = "auto", *, model: str = "htdemucs", device: str = "auto", threads: int | None = None,
                  models_dir: Path | str | None = None) -> Separator:
    """auto: Spleeter se os pesos estiverem instalados, senão DSP (com aviso). spleeter/demucs: exigem o modelo."""
    kind = (kind or "auto").lower()
    threads = threads or int(os.getenv("ANALYSIS_THREADS", "0") or 0) or None
    if kind == "dsp":
        return DspSeparator()
    if kind == "demucs":
        if not demucs_available():
            raise RuntimeError("SEPARATION_BACKEND=demucs, mas torch/demucs não estão instalados (veja requirements-ml.txt).")
        return DemucsSeparator(model=model, device=device, threads=threads)
    if kind in ("auto", "spleeter"):
        weights = spleeter_weights(models_dir)
        if weights.is_file():
            return SpleeterSeparator(weights, threads=threads)
        if kind == "spleeter":
            raise RuntimeError(f"SEPARATION_BACKEND=spleeter, mas os pesos não estão em {weights}. Rode: flask --app run prepare-models")
        logger.warning("spleeter_weights_missing", extra={"path": str(weights)})
        sep = DspSeparator()
        sep.warning = DSP_NO_WEIGHTS
        return sep
    raise ValueError(f"Separador desconhecido: {kind}")
