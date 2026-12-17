"""Motor de renderização: documento -> áudio estéreo. Determinístico (mesmo documento = mesmo áudio)."""
from __future__ import annotations

import hashlib
import math
from dataclasses import dataclass

import numpy as np

from app.music.dsp.effects import FxContext, apply_chain
from app.music.dsp.loudness import finalize_master
from app.music.instruments import InstrumentCatalog
from app.music.instruments.synth import Voice

SAFE_PEAK = 0.98


@dataclass(frozen=True)
class RenderOptions:
    sample_rate: int = 44100
    fold_tail: bool = True  # dobra a cauda (reverb/release) no início: o loop fica contínuo
    tail_s: float = 2.5
    want_stems: bool = False
    only_tracks: tuple[str, ...] | None = None
    respect_mute_solo: bool = True


@dataclass
class RenderResult:
    audio: np.ndarray  # (n, 2) float32
    stems: dict[str, np.ndarray]
    sample_rate: int
    duration_s: float
    peak: float
    gain_applied: float
    master: dict | None = None  # medições do limitador do master (LUFS de entrada e saída, pico real, redução de ganho)


def _seed(*parts: object) -> int:
    return int.from_bytes(hashlib.sha256("|".join(map(str, parts)).encode()).digest()[:4], "little")


def _db(x: float) -> float:
    return 10 ** (x / 20)


def _pan_gains(pan: float) -> tuple[float, float]:
    theta = (pan + 1) * math.pi / 4
    return min(1.0, math.cos(theta) * math.sqrt(2)), min(1.0, math.sin(theta) * math.sqrt(2))


def _swung(pos: float, swing: float) -> float:
    if swing <= 0:
        return pos
    sixteenth = pos * 4
    if abs(sixteenth - round(sixteenth)) < 0.2 and int(round(sixteenth)) % 2 == 1:  # tolera a humanização
        return pos + swing * 0.25
    return pos


def _fold(buf: np.ndarray, total: int) -> np.ndarray:
    extra = buf[total:]
    out = buf[:total].copy()
    for k in range(0, len(extra), total):
        seg = extra[k:k + total]
        out[: len(seg)] += seg
    return out


CACHE_MAX_BYTES = 128 * 1024 * 1024


def _render_track(track: dict, doc: dict, catalog: InstrumentCatalog, sr: int, buflen: int, cache: dict) -> np.ndarray:
    spb = 60.0 / doc["tempo"]["bpm"]
    swing = doc["tempo"].get("swing", 0.0)
    ref = track["instrument"]["ref"]
    kind = catalog.kind(ref)
    base_seed = _seed(doc["meta"].get("seed") or 0, ref)
    buf = np.zeros(buflen)
    prev_pitch: int | None = None
    for note in track["notes"]:
        slide_from = prev_pitch if (note.get("sl") and prev_pitch is not None and abs(prev_pitch - note["p"]) <= 24) else None
        prev_pitch = note["p"]
        dur_s = 0.0 if kind == "drum" else round(note["d"] * spb, 3)
        key = (ref, note["p"], dur_s, note["v"], slide_from)
        hit = cache.get(key)
        if hit is None:
            hit = catalog.render(ref, Voice(note["p"], max(dur_s, 0.01), note["v"] / 127.0, sr, base_seed, slide_from, track["instrument"].get("params", {})))
            # cache com teto de memória: músicas inteiras têm milhares de notas com dinâmica própria
            # (o áudio não muda; só recalcula o que saiu do cache)
            if cache.get("_bytes", 0) + hit.nbytes > CACHE_MAX_BYTES:
                cache.clear()
            cache[key] = hit
            cache["_bytes"] = cache.get("_bytes", 0) + hit.nbytes
        start = int(round(_swung(note["s"], swing) * spb * sr))
        if start >= buflen:
            continue
        end = min(start + len(hit), buflen)
        buf[start:end] += hit[: end - start]
    return buf


def render_document(doc: dict, catalog: InstrumentCatalog, options: RenderOptions = RenderOptions()) -> RenderResult:
    sr = options.sample_rate
    bpm = doc["tempo"]["bpm"]
    total = int(round(doc["length_bars"] * 4 * 60.0 / bpm * sr))
    tail = int(options.tail_s * sr)
    buflen = total + tail
    fx_ctx = FxContext(sr=sr, bpm=bpm, seed=_seed(doc["meta"].get("seed") or 0))
    any_solo = options.respect_mute_solo and any(t["mixer"]["solo"] for t in doc["tracks"])
    cache: dict = {}
    mix = np.zeros((buflen, 2))
    stems: dict[str, np.ndarray] = {}
    for track in doc["tracks"]:
        if options.only_tracks is not None and track["id"] not in options.only_tracks:
            continue
        m = track["mixer"]
        if options.respect_mute_solo and (m["mute"] or (any_solo and not m["solo"])):
            continue
        mono = _render_track(track, doc, catalog, sr, buflen, cache)
        stereo = apply_chain(np.stack([mono, mono], axis=1), track["effects"], fx_ctx)
        del mono
        gl, gr = _pan_gains(m["pan"])
        stereo *= _db(m["volume_db"]) * np.array([gl, gr])
        mix += stereo
        if options.want_stems:
            stems[track["id"]] = stereo
        del stereo  # a faixa anterior não fica viva enquanto a próxima é renderizada (músicas inteiras)
    master = doc["master"]
    # o limitador roda por último, depois de dobrar a cauda: é ele que garante o teto na música final
    limiter = next((fx for fx in master["effects"] if fx["type"] == "limiter" and not fx.get("bypass")), None)
    chain = [fx for fx in master["effects"] if fx["type"] != "limiter"]
    mix = apply_chain(mix * _db(master["volume_db"]), chain, fx_ctx)
    if options.fold_tail:
        mix = _fold(mix, total)
        stems = {k: _fold(v, total) for k, v in stems.items()}
    else:
        mix, stems = mix[: total + tail], stems
    peak = float(np.abs(mix).max()) if mix.size else 0.0
    gain = SAFE_PEAK / peak if peak > SAFE_PEAK else 1.0  # sem limitador o master só reduz: nunca estoura 0 dBFS
    # stems saem sem o master (padrão de entrega), com o mesmo ganho de segurança entre si
    stems = {k: (v * gain).astype(np.float32) for k, v in stems.items()}
    info = None
    if limiter is not None and mix.size:
        mix, info = finalize_master(mix, sr, limiter["params"])
        gain = 10 ** (info["gain_db"] / 20)
        mix = mix.astype(np.float32)
    else:
        mix = (mix * gain).astype(np.float32)
    return RenderResult(mix, stems, sr, len(mix) / sr, float(np.abs(mix).max()) if mix.size else 0.0, gain, info)
