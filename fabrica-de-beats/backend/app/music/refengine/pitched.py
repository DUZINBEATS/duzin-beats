"""Transcrição de notas: linha de baixo (monofônica) e instrumentos melódicos/harmônicos ("outros").

Provedores (trocáveis):
  BasicPitchTranscriber -> Spotify Basic Pitch (Apache-2.0), modelo ONNX que acompanha o pacote. Polifônico.
  PyinTranscriber       -> pYIN (librosa), monofônico. Sempre disponível; usado como alternativa.

A VOZ não é transcrita nota a nota: dela só se extraem descritores (registro, extensão, densidade, contorno).
A melodia de uma gravação protegida não é copiada para os resultados.
"""
from __future__ import annotations

import functools
import logging
import os
import tempfile
from typing import Protocol

import numpy as np
from scipy import ndimage

from app.music.refengine.audio import SR
from app.music.refengine.rhythm import Grid, quantize

logger = logging.getLogger(__name__)
Note = tuple[float, float, int, float]  # início (s), fim (s), pitch MIDI, amplitude 0..1


class Transcriber(Protocol):
    name: str

    def notes(self, x: np.ndarray, fmin: float, fmax: float, polyphonic: bool) -> list[Note]: ...


@functools.lru_cache(maxsize=1)
def basic_pitch_available() -> bool:
    """True só se a cadeia INTEIRA de importação funciona (inference -> note_creation -> resampy -> pkg_resources).

    Importar só o pacote raiz dava "disponível" num venv novo do Python 3.12 sem setuptools e a análise quebrava
    depois. Se falhar, registra o motivo e a análise usa pYIN (mais fraca: veja docs/REFERENCE_ENGINE.md).
    """
    try:
        import onnxruntime  # noqa: F401
        from basic_pitch import ICASSP_2022_MODEL_PATH
        from basic_pitch import inference  # noqa: F401

        ok = str(ICASSP_2022_MODEL_PATH).endswith(".onnx") and os.path.exists(ICASSP_2022_MODEL_PATH)
        if not ok:
            logger.warning("Basic Pitch sem o modelo ONNX (%s): transcrição cai para pYIN", ICASSP_2022_MODEL_PATH)
        return ok
    except Exception as exc:  # noqa: BLE001
        logger.warning("Basic Pitch indisponível (%s: %s): transcrição cai para pYIN. Veja requirements.txt", type(exc).__name__, exc)
        return False


class BasicPitchTranscriber:
    name = "basic_pitch_onnx"

    def notes(self, x: np.ndarray, fmin: float, fmax: float, polyphonic: bool) -> list[Note]:
        from scipy.io import wavfile

        logging.getLogger("root").setLevel(logging.ERROR)  # o pacote avisa que o TensorFlow não está instalado
        from basic_pitch import ICASSP_2022_MODEL_PATH
        from basic_pitch import note_creation
        from basic_pitch.constants import AUDIO_SAMPLE_RATE, FFT_HOP
        from basic_pitch.inference import run_inference

        peak = float(np.abs(x).max()) + 1e-9
        fd, path = tempfile.mkstemp(suffix=".wav")
        os.close(fd)
        try:
            wavfile.write(path, SR, (x / peak * 0.9 * 32767).astype(np.int16))
            # Mesmo cálculo de basic_pitch.inference.predict(), SEM o print() que ela faz: num processo com o stdout
            # fechado (worker sem console, servidor cujo log caiu) aquele print levanta BrokenPipeError e derruba a análise.
            output = run_inference(path, ICASSP_2022_MODEL_PATH)
            _, events = note_creation.model_output_to_notes(
                output, onset_thresh=0.5, frame_thresh=0.3, min_note_len=int(np.round(70 / 1000 * (AUDIO_SAMPLE_RATE / FFT_HOP))),
                min_freq=fmin, max_freq=fmax, multiple_pitch_bends=False, melodia_trick=True, midi_tempo=120)
        finally:
            os.unlink(path)
        out = [(float(s), float(e), int(p), float(a)) for s, e, p, a, _ in events]
        if not polyphonic:
            out = _monophonic(out)
        return sorted(out)


class PyinTranscriber:
    name = "pyin"

    def notes(self, x: np.ndarray, fmin: float, fmax: float, polyphonic: bool) -> list[Note]:
        import librosa

        hop = 512
        f0, voiced, prob = librosa.pyin(x.astype(np.float32), fmin=fmin, fmax=fmax, sr=SR, frame_length=2048, hop_length=hop)
        rms = librosa.feature.rms(y=x, frame_length=2048, hop_length=hop)[0][: len(f0)]
        midi = np.where(voiced & np.isfinite(f0), 69 + 12 * np.log2(np.nan_to_num(f0, nan=440.0) / 440.0), np.nan)
        midi = ndimage.median_filter(np.nan_to_num(midi, nan=-1), size=3)
        fps = SR / hop
        onset = librosa.onset.onset_detect(y=x, sr=SR, hop_length=hop, units="frames", backtrack=False)
        onset_set = set(int(o) for o in onset)
        out: list[Note] = []
        start = None
        cur = None
        amp_ref = float(np.percentile(rms, 99)) + 1e-9
        for i in range(len(midi) + 1):
            p = round(midi[i]) if i < len(midi) and midi[i] > 0 else None
            boundary = p is None or cur is None or abs(p - cur) >= 1 or i in onset_set
            if boundary and start is not None and cur is not None:
                if (i - start) / fps >= 0.07:
                    out.append((start / fps, i / fps, int(cur), float(np.clip(rms[start:i].max() / amp_ref, 0, 1))))
                start, cur = None, None
            if p is not None and start is None:
                start, cur = i, p
        return out


def _monophonic(notes: list[Note]) -> list[Note]:
    """Mantém a nota mais grave em cada instante (linha de baixo)."""
    notes = sorted(notes, key=lambda n: (n[0], n[2]))
    out: list[Note] = []
    for n in notes:
        if out and n[0] < out[-1][1] - 0.03:
            if n[2] < out[-1][2] and n[3] > 0.3 * out[-1][3]:
                prev = out[-1]
                out[-1] = (prev[0], n[0], prev[2], prev[3])
                if out[-1][1] - out[-1][0] < 0.05:
                    out.pop()
            else:
                continue
        out.append(n)
    return out


def get_transcriber(kind: str = "auto") -> Transcriber:
    if kind in ("auto", "basic_pitch") and basic_pitch_available():
        return BasicPitchTranscriber()
    if kind == "basic_pitch":
        raise RuntimeError("Basic Pitch (ONNX) não está instalado: veja requirements-ml.txt")
    return PyinTranscriber()


# ---------------------------------------------------------------------------------- notas na grade
def to_grid(notes: list[Note], grid: Grid, *, min_dur: float = 0.125) -> list[list]:
    """[(s, e, pitch, amp)] -> [[compasso, posição no compasso (batidas), duração (batidas), pitch, velocidade, desvio]]."""
    out = []
    for s, e, p, a in notes:
        b0, b1 = grid.pos(np.array([s, e]))
        if not (np.isfinite(b0) and np.isfinite(b1)) or b0 < -0.1:
            continue
        q, dev = quantize(float(b0))
        dur = max(min_dur, round(float(b1 - b0) * 8) / 8)
        bar = int(np.floor(q / 4.0 + 1e-9))
        if not 0 <= bar < grid.bars:
            continue
        vel = int(np.clip(round(50 + 70 * np.sqrt(np.clip(a, 0, 1))), 30, 127))
        out.append([bar, round(q - 4 * bar, 4), round(dur, 3), int(p), vel, dev])
    out.sort(key=lambda n: (n[0], n[1], n[3]))
    return out


def _abs_pos(n: list) -> float:
    return n[0] * 4.0 + n[1]


def bass_line(bass: np.ndarray, grid: Grid, kick_beats: list[float], transcriber: Transcriber) -> dict:
    if float(np.sqrt(np.mean(bass**2))) < 3e-4:
        return {"present": False, "notes": [], "summary": {}}
    raw = transcriber.notes(bass, 27.5, 330.0, polyphonic=False)
    notes = to_grid(raw, grid)
    # baixo muito agudo (> E4) costuma ser vazamento do stem de "outros"
    notes = [n for n in notes if n[3] <= 64]
    # junta repetições curtas da mesma nota que o detector partiu (sustentação do 808)
    merged: list[list] = []
    for n in notes:
        if merged and merged[-1][3] == n[3] and abs(_abs_pos(merged[-1]) + merged[-1][2] - _abs_pos(n)) < 0.06 and n[4] < merged[-1][4] - 10:
            merged[-1][2] = round(merged[-1][2] + n[2], 3)
            continue
        merged.append(list(n))
    notes = merged
    if not notes:
        return {"present": False, "notes": [], "summary": {}}
    pos = np.array([_abs_pos(n) for n in notes])
    pitches = np.array([n[3] for n in notes])
    kicks = np.array(sorted(kick_beats)) if kick_beats else np.array([])
    lock = float(np.mean([np.min(np.abs(kicks - p)) <= 0.13 for p in pos])) if len(kicks) else None
    offbeat = float(np.mean(np.abs(pos * 2 - np.round(pos * 2)) > 0.1))
    intervals = np.diff(pitches)
    summary = {
        "notes_per_bar": round(len(notes) / max(1, grid.bars), 2),
        "range": [int(pitches.min()), int(pitches.max())],
        "median_pitch": int(np.median(pitches)),
        "mean_duration_beats": round(float(np.mean([n[2] for n in notes])), 3),
        "syncopation": round(offbeat, 3),
        "kick_lock": None if lock is None else round(lock, 3),
        "step_share": round(float(np.mean(np.abs(intervals) <= 2)) if len(intervals) else 0.0, 3),
        "octave_jumps": int(np.sum(np.abs(intervals) == 12)),
        "pitch_classes": np.bincount(pitches % 12, minlength=12).tolist(),
    }
    return {"present": True, "notes": notes, "summary": summary, "method": transcriber.name}


OTHER_BAR_DB = -20.0  # compasso com instrumento melódico/harmônico: o stem "outros" do MODELO tem >= 1% da energia da música


def bar_presence(stem: np.ndarray, mix: np.ndarray | None, grid: Grid, bar_db: float, floor_db: float = -55.0) -> tuple[np.ndarray, np.ndarray | None, int]:
    """Compassos em que um stem está de fato tocando: nível do stem relativo à MÚSICA naquele compasso (>= `bar_db`) e
    acima do ruído de fundo (`floor_db`). Devolve (máscara por compasso, dB relativo ou None, mínimo de compassos)."""
    from app.music.refengine.structure import bar_energy

    v = bar_energy(stem, grid)
    active = 20 * np.log10(v + 1e-9) >= floor_db
    ratio_db = None
    if mix is not None:
        ratio_db = 20 * np.log10((v + 1e-9) / (bar_energy(mix, grid) + 1e-9))
        active &= ratio_db >= bar_db
    return active, ratio_db, max(2, int(np.ceil(0.05 * grid.bars)))


def melodic_layers(signal_: np.ndarray, grid: Grid, transcriber: Transcriber, *, gate: np.ndarray | None = None, mix: np.ndarray | None = None) -> dict:
    """Notas dos instrumentos melódicos/harmônicos. Separa a linha superior (melodia) do resto (harmonia).

    `gate` (o stem "outros" de um MODELO de separação) + `mix`: só valem as notas dos compassos em que esse stem tem
    pelo menos `OTHER_BAR_DB` da energia da música, e a parte só é "presente" se isso acontece em pelo menos
    max(2, 5% dos compassos). Sem isso, numa faixa só de bateria e baixo o vazamento virava "melodia presente". Sem
    `gate` (método leve, sem modelo), não há como distinguir vazamento: nada é filtrado."""
    empty = {"present": False, "melody": [], "harmony": [], "summary": {}}
    gating: dict = {"gated": False}
    active = None
    if gate is not None and mix is not None:
        active, ratio_db, need = bar_presence(gate, mix, grid, OTHER_BAR_DB)
        gating = {"gated": True, "bars_active": int(active.sum()), "rule": {"bar_db_vs_mix": OTHER_BAR_DB, "min_bars": need}}
        if int(active.sum()) < need:
            return {**empty, "presence": gating}
    if float(np.sqrt(np.mean(signal_**2))) < 3e-4:
        return {**empty, "presence": gating}
    poly = isinstance(transcriber, BasicPitchTranscriber)
    raw = transcriber.notes(signal_, 65.0, 2100.0, polyphonic=poly)
    notes = to_grid(raw, grid, min_dur=0.125)
    if active is not None:
        notes = [n for n in notes if n[0] < len(active) and active[n[0]]]
    if not notes:
        return {**empty, "presence": gating}
    melody, harmony = [], []
    # linha superior: em cada ataque, a nota mais aguda; vira melodia se estiver acima da harmonia vizinha
    by_onset: dict[tuple, list] = {}
    for n in notes:
        by_onset.setdefault((n[0], n[1]), []).append(n)
    for key in sorted(by_onset):
        group = sorted(by_onset[key], key=lambda n: n[3])
        top = group[-1]
        if len(group) >= 3 or top[3] < 60:
            harmony.extend(group)
        else:
            melody.append(top)
            harmony.extend(group[:-1])
    # melodia não pode sobrepor a si mesma
    melody.sort(key=_abs_pos)
    for a, b in zip(melody, melody[1:]):
        a[2] = round(min(a[2], max(0.125, _abs_pos(b) - _abs_pos(a))), 3)
    mp = np.array([n[3] for n in melody]) if melody else np.array([], dtype=int)
    summary = {
        "melody_notes_per_bar": round(len(melody) / max(1, grid.bars), 2),
        "harmony_notes_per_bar": round(len(harmony) / max(1, grid.bars), 2),
        "melody_range": [int(mp.min()), int(mp.max())] if len(mp) else None,
        "melody_median": int(np.median(mp)) if len(mp) else None,
        "polyphony": round(len(notes) / max(1, len(by_onset)), 2),
        "contour": contour_stats(melody),
    }
    return {"present": True, "melody": melody, "harmony": harmony, "summary": summary, "method": transcriber.name, "presence": gating}


def contour_stats(notes: list[list]) -> dict:
    if len(notes) < 3:
        return {}
    p = np.array([n[3] for n in notes])
    iv = np.diff(p)
    return {"steps": round(float(np.mean(np.abs(iv) <= 2)), 3), "leaps": round(float(np.mean(np.abs(iv) >= 5)), 3),
            "up": round(float(np.mean(iv > 0)), 3), "down": round(float(np.mean(iv < 0)), 3), "repeat": round(float(np.mean(iv == 0)), 3)}


VOCAL_BAR_DB = -15.0  # compasso com voz: o stem de voz tem pelo menos ~3% da energia da música naquele compasso
VOCAL_ABS_DB = -55.0  # e não é ruído de fundo (nível absoluto do stem de voz)


def vocal_profile(vocals: np.ndarray | None, grid: Grid, mix: np.ndarray | None = None) -> dict:
    """Onde há voz e com que nível. Só DESCRITORES: a melodia cantada não é guardada nota a nota.

    A decisão compara, compasso a compasso, a energia do stem de voz com a da MÚSICA (`mix`). Antes ela era relativa
    ao próprio stem de voz, e num instrumental o vazamento de outros instrumentos virava "voz presente" (auditoria de
    16/12/2026). Sem separação de voz (`vocals is None`), a presença é DESCONHECIDA (`present: None`), não "ausente"."""
    if vocals is None:
        return {"present": None, "separated": False}
    active, ratio_db, need = bar_presence(vocals, mix, grid, VOCAL_BAR_DB, VOCAL_ABS_DB)
    present = int(active.sum()) >= need
    out = {"present": bool(present), "separated": True, "bars_active": [int(i) for i in np.where(active)[0]] if present else [],
           "coverage": round(float(np.mean(active)), 3) if present and grid.bars else 0.0,
           "rule": {"bar_db_vs_mix": VOCAL_BAR_DB, "floor_db": VOCAL_ABS_DB, "min_bars": need}}
    if ratio_db is not None and grid.bars:
        out["level_db_vs_mix"] = round(float(np.median(ratio_db[active])), 1) if present else round(float(np.max(ratio_db)), 1)
    return out
