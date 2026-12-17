"""Orquestra a análise da música INTEIRA e monta o perfil musical versionado (`fb.refprofile/1`).

Ordem: decodificar -> separar (voz, bateria, baixo, outros) -> grade rítmica -> bateria -> baixo -> melodia/
harmonia -> tonalidade e acordes -> estrutura -> timbres. O perfil guarda descritores + a transcrição na grade
(chave interna "transcription", usada pelo gerador e nunca devolvida pela API). Áudio e stems NÃO são guardados.
"""
from __future__ import annotations

import math
import time
from typing import Callable

import numpy as np

from app.music.refengine import drums as drums_mod
from app.music.refengine import harmony, pitched, rhythm, structure, timbre
from app.music.refengine.audio import SEP_SR, SR, rms_db, to_analysis_rate
from app.music.refengine.separation import Separator, Stems

PROFILE_VERSION = "fb.refprofile/1"
ENGINE_VERSION = "refengine-1.2"  # 1.1: Spleeter padrão, regra de voz presente, melodia do instrumental; 1.2: harmonia só com instrumento harmônico medido
Progress = Callable[[float, str], None]
PUBLIC_DROP = ("transcription",)
# Acordes só valem como fato com instrumento harmônico medido. O croma vem de baixo + "outros"; com o "outros" quase mudo os
# "acordes" são as notas do baixo com maior/menor chutado (funk real "300 no 7": "outros" a -25,8 dB da música, presente
# em 13 de 104 compassos, 168 acordes trocando em 82 compassos). Mesmo limiar por compasso da presença melódica.
HARMONY_MIN_COVERAGE = 0.25  # stem "outros" presente (>= OTHER_BAR_DB da música) em pelo menos 1/4 dos compassos
HARMONY_MIN_OTHER_DB = pitched.OTHER_BAR_DB  # e, na música inteira, com pelo menos 1% da energia


def _noop(_: float, __: str) -> None:
    return None


def public_view(analysis: dict | None) -> dict | None:
    """O que a API devolve: tudo menos a transcrição nota a nota (interna, grande)."""
    if not isinstance(analysis, dict):
        return analysis
    return {k: v for k, v in analysis.items() if k not in PUBLIC_DROP}


def analyze_stereo(stereo: np.ndarray, separator: Separator, transcriber: pitched.Transcriber | None = None, progress: Progress = _noop) -> dict:
    """`stereo`: (2, n) float32 a 44,1 kHz (saída de audio.decode_stereo)."""
    t_start = time.time()
    timings: dict[str, float] = {}
    transcriber = transcriber or pitched.get_transcriber("auto")
    duration = stereo.shape[1] / SEP_SR
    mix = to_analysis_rate(stereo, SEP_SR)
    peak = float(np.abs(mix).max()) if mix.size else 0.0
    if duration < 3.0 or peak < 1e-3:
        return {"status": "failed", "reason": "audio_too_short_or_silent", "duration_s": round(duration, 2), "warnings": ["Áudio curto demais ou em silêncio: não há o que analisar."]}

    def stage(lo: float, hi: float) -> Progress:
        return lambda f, msg: progress(lo + (hi - lo) * float(np.clip(f, 0, 1)), msg)

    progress(0.02, "Separando voz, bateria, baixo e instrumentos")
    t = time.time()
    stems: Stems = separator.separate(stereo, stage(0.02, 0.62))
    timings["separation_s"] = round(time.time() - t, 1)
    warnings = list(stems.warnings)

    progress(0.64, "Encontrando batidas, compassos e andamento")
    t = time.time()
    rt = rhythm.track(stems.drums, stems.bass, stems.other, duration)
    grid: rhythm.Grid = rt["grid"]
    timings["rhythm_s"] = round(time.time() - t, 1)

    progress(0.70, "Transcrevendo a bateria")
    t = time.time()
    dr = drums_mod.transcribe(stems.drums, grid)
    timings["drums_s"] = round(time.time() - t, 1)

    progress(0.76, "Transcrevendo a linha de baixo")
    t = time.time()
    kick_beats = [b * 4 + e[0] for b, bar in enumerate(dr["bars"]) for e in bar.get("kick", [])]
    bass = pitched.bass_line(stems.bass, grid, kick_beats, transcriber)
    timings["bass_s"] = round(time.time() - t, 1)

    progress(0.82, "Transcrevendo melodias e camadas harmônicas")
    t = time.time()
    layers = pitched.melodic_layers(stems.melodic_signal, grid, transcriber,
                                    gate=stems.other if stems.gate_other else None, mix=stems.mix)
    vocals = pitched.vocal_profile(stems.vocals, grid, stems.mix)
    timings["melodic_s"] = round(time.time() - t, 1)

    progress(0.88, "Tonalidade, acordes e progressões")
    t = time.time()
    beat_chroma = harmony.chroma_per_beat(stems.bass + stems.other, grid)
    beat_bass = harmony.chroma_per_beat(stems.bass, grid, 30.0, 260.0)
    # notas transcritas (harmonia sem a melodia de cima + baixo) limpam o croma do áudio
    n_beats = grid.bars * 4
    beat_chroma = harmony.blend(beat_chroma, harmony.symbolic_chroma(layers["harmony"] + bass["notes"], n_beats), 1.2)
    beat_bass = harmony.blend(beat_bass, harmony.symbolic_chroma(bass["notes"], n_beats), 1.0)
    key = harmony.estimate_key(beat_chroma, beat_bass)
    segs = harmony.chords(beat_chroma, beat_bass, key)
    bar_chords = harmony.per_bar(segs, grid.bars)
    fused = harmony.key_from_chords(key, beat_chroma, beat_bass, bar_chords)
    if fused["tonic"] != key["tonic"] or fused["mode"] != key["mode"]:
        segs = harmony.chords(beat_chroma, beat_bass, fused)  # acordes de novo com o viés diatônico certo
        bar_chords = harmony.per_bar(segs, grid.bars)
    key = fused
    harm_rel = harmony_reliability(layers.get("presence"), grid.bars, rms_db(stems.other) - rms_db(stems.mix))
    if not harm_rel["reliable"]:
        warnings.append(f"Sem harmonia confiável ({harm_rel['reason']}): acordes não registrados. As caixas não ganham camada de acordes "
                        "e a melodia segue a escala do tom.")
    timings["harmony_s"] = round(time.time() - t, 1)

    progress(0.93, "Estrutura: seções, entradas e pausas")
    t = time.time()
    arrangement = structure.segment({"drums": stems.drums, "bass": stems.bass, "other": stems.other, "vocals": stems.vocals}, grid, dr["bars"],
                                    structure.bar_chroma(beat_chroma, grid.bars))
    timings["structure_s"] = round(time.time() - t, 1)

    progress(0.96, "Timbres e produção")
    t = time.time()
    instruments = _instruments(stems, dr, bass, layers, grid)
    if not harm_rel["reliable"]:
        instruments.pop("harmony", None)  # notas soltas não são instrumento harmônico identificado
    timings["timbre_s"] = round(time.time() - t, 1)

    bpm = grid.bpm
    groove = _groove(dr["bars"], bpm)
    all_drum_pos = np.array([b * 4 + e[0] + e[2] for b, bar in enumerate(dr["bars"]) for role in ("hat", "snare", "perc") for e in bar.get(role, [])])
    swing = rhythm.swing_of(all_drum_pos) if len(all_drum_pos) else {"swing": None, "feel": "indefinido"}
    fills = _fills(dr["bars"], arrangement["sections"])
    tempo = {**rt["tempo"], "alternatives": rt["tempo"]["alternatives"]}
    tempo_map = []
    for b in range(0, grid.bars, 8):
        t0, t1 = grid.time(np.array([b * 4.0, min(grid.bars, b + 8) * 4.0]))
        beats_n = (min(grid.bars, b + 8) - b) * 4
        if t1 > t0:
            tempo_map.append([b, round(60.0 * beats_n / float(t1 - t0), 1)])
    loud = _loudness(mix)
    low_share, centroid = _spectrum(mix)
    sync = _syncopation(dr["bars"])
    if tempo["confidence"] < 0.25:
        warnings.append("Andamento pouco claro (ritmo irregular, sem percussão marcada).")
    if key["confidence"] < 0.25:
        warnings.append("Tom incerto (música muito percussiva ou com pouca harmonia).")
    if not tempo["stable"]:
        warnings.append(f"Andamento varia ao longo da música (±{tempo['variation_pct']}%): a grade acompanha batida a batida.")
    legacy_sections = [{"start": s["start_s"], "end": s["end_s"], "label": s["label"], "energy_db": round(20 * math.log10(max(s["energy"], 1e-4)), 1), "name": s["name"]}
                       for s in arrangement["sections"]]
    rel = None
    if key["tonic"]:
        from app.music.theory import NOTE_NAMES

        tpc = NOTE_NAMES.index(key["tonic"])
        rel = {"tonic": NOTE_NAMES[(tpc + (9 if key["mode"] == "major" else 3)) % 12], "mode": "minor" if key["mode"] == "major" else "major"}
    timings["total_s"] = round(time.time() - t_start, 1)
    progress(0.99, "Montando o perfil musical")
    return {
        "status": "done",
        "profile_version": PROFILE_VERSION,
        "engine": {"version": ENGINE_VERSION, "separation": {"method": stems.method, "model": stems.model, "melodic_source": stems.melodic_source}, "transcription": transcriber.name, "timings": timings},
        "duration_s": round(duration, 2), "analyzed_s": round(duration, 2),
        "tempo": {**tempo, "map": tempo_map},
        "meter": {"time_signature": [4, 4], "downbeat_confidence": tempo["downbeat_confidence"]},
        "key": {**key, "relative": rel},
        "sections": legacy_sections,
        "rhythm": {"onsets_per_second": round(sum(len(v) for v in dr["hits_s"].values()) / max(duration, 1e-9), 2) if dr["present"] else 0.0,
                   "syncopation": sync, "swing": swing["swing"], "feel": swing["feel"], "timing_spread_ms": groove.get("spread_ms")},
        "loudness": loud, "spectrum": {"centroid_hz": centroid, "low_share": low_share},
        "grid": {"first_beat_s": tempo["first_beat_s"], "bars": grid.bars, "bar_starts_s": grid.bar_start_s()},
        "drums": {"present": dr["present"], "source": "stem:drums", "summary": dr["summary"], "groove": groove, "fills": fills,
                  "repetition": _repetition(dr["bars"])},
        "bass": {"present": bass["present"], "source": "stem:bass", "summary": bass["summary"], "method": bass.get("method")},
        "harmony": {"source": "stem:bass+other", **harm_rel,
                    "loops": harmony.loops(bar_chords, key) if harm_rel["reliable"] else [],
                    "harmonic_rhythm_beats": harmony.harmonic_rhythm(segs) if harm_rel["reliable"] else None,
                    "chords": [{k: v for k, v in s.items() if k != "beats"} | {"beats": s["beats"]} for s in segs[:400]] if harm_rel["reliable"] else []},
        "melody": {"present": layers["present"], "source": "stem:other" if stems.melodic_source == "other" else stems.melodic_source,
                   "presence": layers.get("presence"), "summary": layers["summary"], "method": layers.get("method")},
        "vocals": {**vocals, "source": "stem:vocals" if stems.vocals is not None else None, "transcribed": False},
        "instruments": instruments,
        "arrangement": arrangement,
        "production": {"stems_db": {k: rms_db(getattr(stems, k)) for k in ("drums", "bass", "other", "vocals")}, "dynamics_db": loud.get("range_db")},
        "stems": {"analyzed": [k for k in ("vocals", "drums", "bass", "other") if getattr(stems, k) is not None], "method": stems.method, "stored": False},
        "warnings": warnings,
        "suggestion": {"bpm": tempo["bpm"], "tonic": key["tonic"], "mode": key["mode"], "bars": int(min(16, max(4, round(grid.bars / 4) * 4))),
                       "note": "Perfil completo da música; gere as quatro caixas a partir dela." if (tempo["confidence"] >= 0.25 and key["confidence"] >= 0.25)
                       else "Confiança baixa em andamento ou tom: confira de ouvido."},
        # bar_chords: sem harmonia confiável são só a leitura do baixo (o gerador usa para o baixo, nunca como acordes)
        "transcription": {"drums": dr["bars"], "bass": bass["notes"], "melody": layers["melody"], "harmony_notes": layers["harmony"] if harm_rel["reliable"] else [],
                          "bar_chords": bar_chords, "bar_starts_s": grid.bar_start_s()},
    }


def harmony_reliability(presence: dict | None, bars: int, other_vs_mix_db: float) -> dict:
    """Os acordes detectados são fato ou ruído? Exige o stem "outros" presente em parte relevante da música (quando há
    modelo de separação para medir por compasso) e com nível mínimo no todo. Devolve `reliable`, o motivo e a evidência."""
    reasons: list[str] = []
    coverage = None
    if presence and presence.get("gated"):
        active = int(presence.get("bars_active") or 0)
        coverage = round(active / max(1, bars), 3)
        if coverage < HARMONY_MIN_COVERAGE:
            reasons.append(f"instrumento melódico/harmônico em só {active} de {bars} compassos")
    if other_vs_mix_db < HARMONY_MIN_OTHER_DB:
        reasons.append(f"parte melódica/harmônica a {other_vs_mix_db:.1f} dB da música, abaixo de {HARMONY_MIN_OTHER_DB:.0f} dB")
    return {"reliable": not reasons, "reason": "; ".join(reasons) or None,
            "evidence": {"coverage": coverage, "other_vs_mix_db": round(float(other_vs_mix_db), 1),
                         "rule": {"min_coverage": HARMONY_MIN_COVERAGE, "min_other_vs_mix_db": HARMONY_MIN_OTHER_DB}}}


def _instruments(stems: Stems, dr: dict, bass: dict, layers: dict, grid: rhythm.Grid) -> dict:
    out: dict = {}
    for role in ("kick", "snare", "hat", "open_hat", "perc"):
        times = [t for t in dr["hits_s"].get(role, [])] if dr["present"] else []
        snap = timbre.hit_snippets(stems.drums, times) if len(times) >= 3 else None
        if snap is None:
            continue
        d = timbre.describe(snap)
        if role == "kick":
            d["pitch"] = timbre.kick_pitch(snap)
        out[role] = {"present": True, "descriptor": d, "hits": len(times)}
    def secs(notes: list[list]) -> list[tuple[float, float, int]]:
        out_s = []
        for n in notes:
            s0, s1 = grid.time(np.array([n[0] * 4 + n[1], n[0] * 4 + n[1] + n[2]]))
            out_s.append((float(s0), float(s1), int(n[3])))
        return out_s

    if bass["present"]:
        d = timbre.harmonic_descriptor(stems.bass, secs(bass["notes"]))
        durs = [n[2] for n in bass["notes"]]
        d["long_notes"] = round(float(np.mean(np.array(durs) >= 1.0)), 3) if durs else 0.0
        out["bass"] = {"present": True, "descriptor": d, "kind": "harmonic", "register": int(np.median([n[3] for n in bass["notes"]]))}
    if layers["present"]:
        for role, notes in (("melody", layers["melody"]), ("harmony", layers["harmony"])):
            if len(notes) >= 4:
                out[role] = {"present": True, "descriptor": timbre.harmonic_descriptor(stems.other, secs(notes)), "kind": "harmonic",
                             "register": int(np.median([n[3] for n in notes]))}
    out["note"] = "Timbre medido por descritores e comparado com a biblioteca na geração; não é identificação exata do instrumento."
    return out


def _groove(bars: list[dict], bpm: float) -> dict:
    """Microtempo (ms) e acentuação média por semicolcheia: o "balanço" da bateria."""
    offs = [[] for _ in range(16)]
    vels = [[] for _ in range(16)]
    for bar in bars:
        for role in ("kick", "snare", "hat", "open_hat", "perc"):
            for e in bar.get(role, []):
                slot = int(round(e[0] * 4)) % 16
                if abs(e[0] * 4 - round(e[0] * 4)) < 0.05:
                    offs[slot].append(e[2])
                    vels[slot].append(e[1])
    ms = 60000.0 / max(bpm, 1.0)
    off_ms = [round(float(np.median(o)) * ms, 1) if len(o) >= 3 else 0.0 for o in offs]
    vel = [round(float(np.mean(v)), 1) if v else 0.0 for v in vels]
    allo = [x for o in offs for x in o]
    return {"offset_ms_16": off_ms, "velocity_16": vel, "spread_ms": round(float(np.std(allo)) * ms, 1) if allo else None}


def _syncopation(bars: list[dict]) -> float | None:
    pos = [e[0] for b in bars for role in ("kick", "snare", "perc") for e in b.get(role, [])]
    if len(pos) < 8:
        return None
    pos_a = np.array(pos)
    return round(float(np.mean(np.abs(pos_a - np.round(pos_a)) > 0.1)), 2)


def _fills(bars: list[dict], sections: list[dict]) -> list[dict]:
    if not bars:
        return []
    counts = np.array([sum(len(b.get(r, [])) for r in ("kick", "snare", "perc")) for b in bars], dtype=float)
    if counts.max() == 0:
        return []
    mu, sd = float(np.median(counts)), float(np.std(counts)) + 1e-6
    ends = {s["start_bar"] + s["bars"] - 1 for s in sections}
    out = []
    for i, c in enumerate(counts):
        fine = sum(1 for r in ("snare", "perc", "hat") for e in bars[i].get(r, []) if abs(e[0] * 4 - round(e[0] * 4)) > 0.1)
        if c > mu + 1.3 * sd or fine >= 4 or (i in ends and c > mu + 0.6 * sd):
            out.append({"bar": i, "hits": int(c), "section_end": i in ends})
    return out


def _repetition(bars: list[dict]) -> dict:
    pats: dict[tuple, int] = {}
    for b in bars:
        key = tuple(sorted({(r, int(round(e[0] * 4))) for r in ("kick", "snare") for e in b.get(r, [])}))
        if key:
            pats[key] = pats.get(key, 0) + 1
    if not pats:
        return {"main_pattern_share": 0.0, "variants": 0}
    total = sum(pats.values())
    return {"main_pattern_share": round(max(pats.values()) / total, 3), "variants": len(pats)}


def _loudness(x: np.ndarray) -> dict:
    win = int(0.4 * SR)
    n = len(x) // win
    if n < 2:
        rms = float(np.sqrt(np.mean(x**2)))
        return {"rms_dbfs": round(20 * math.log10(rms + 1e-9), 1), "peak_dbfs": round(20 * math.log10(float(np.abs(x).max()) + 1e-9), 1)}
    blocks = np.sqrt((x[: n * win].reshape(n, win) ** 2).mean(axis=1))
    db = 20 * np.log10(blocks + 1e-9)
    active = db[db > db.max() - 40]
    rms = float(np.sqrt(np.mean(x**2)))
    return {"rms_dbfs": round(20 * math.log10(rms + 1e-9), 1), "peak_dbfs": round(20 * math.log10(float(np.abs(x).max()) + 1e-9), 1),
            "range_db": round(float(np.percentile(active, 95) - np.percentile(active, 10)), 1)}


def _spectrum(x: np.ndarray) -> tuple[float, float]:
    seg = x[: min(len(x), SR * 90)]
    spec = np.abs(np.fft.rfft(seg * np.hanning(len(seg)))) ** 2
    freqs = np.fft.rfftfreq(len(seg), 1 / SR)
    return round(float(spec[freqs < 150].sum() / (spec.sum() + 1e-12)), 2), round(float((freqs * spec).sum() / (spec.sum() + 1e-12)))
