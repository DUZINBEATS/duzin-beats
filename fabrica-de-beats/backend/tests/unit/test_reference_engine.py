"""Motor de referência: análise da música inteira -> perfil -> quatro caixas. Tudo medido contra gabarito conhecido.

As "músicas de referência" destes testes são renderizadas pelo próprio motor a partir de partituras conhecidas
(gabarito exato de BPM, tom, acordes, bateria e baixo). Os stems "oráculo" isolam a qualidade da transcrição da
qualidade da separação; o caminho completo (mix -> separação DSP -> perfil) também é testado.
"""
from __future__ import annotations

import contextlib
import io
import tempfile
import unittest
import uuid
from pathlib import Path

import numpy as np

from app.music.document import notes_hash, validate_document
from app.music.generation import GenerationRequest, generate_beat_boxes
from app.music.instruments import InstrumentCatalog
from app.music.refengine import pitched, rhythm
from app.music.refengine.analyze import analyze_stereo, harmony_reliability, public_view
from app.music.refengine.audio import SR, to_analysis_rate
from app.music.refengine.reconstruct import MELODY_PITCH_CEILING, generate_from_reference, suggest_style
from app.music.refengine.separation import DspSeparator, Stems
from app.music.render import RenderOptions, render_document
from app.music.export import to_wav_bytes
from tests.api_scenarios import HIGH_REGISTER, ApiScenarios
from tests.fakes import build_fake_app
from tests.studio_scenarios import StudioScenarios, bearer
from tests.unit.test_billing import helpers_only

CAT = InstrumentCatalog()
PAD_S = 1.3
_CACHE: dict = {}


def song(style: str, tonic: str, mode: str, seed: int, bars: int = 16) -> dict:
    """Música sintética com gabarito: documento, mix estéreo (com 1,3 s de silêncio antes) e stems oráculo."""
    k = (style, tonic, mode, seed, bars)
    if k in _CACHE:
        return _CACHE[k]
    doc = generate_beat_boxes(GenerationRequest(style=style, tonic=tonic, mode=mode, bars=bars, master_seed=seed))[0]
    res = render_document(doc, CAT, RenderOptions(want_stems=True, fold_tail=False))
    pad = int(PAD_S * 44100)
    groups: dict[str, list] = {"drums": [], "bass": [], "other": []}
    for t in doc["tracks"]:
        groups[{"drums": "drums", "percussion": "drums", "bass": "bass"}.get(t["group"], "other")].append(res.stems[t["id"]])
    stems = {g: np.concatenate([np.zeros((2, pad)), sum(v).T], axis=1).astype(np.float32) for g, v in groups.items()}
    mix = stems["drums"] + stems["bass"] + stems["other"]
    _CACHE[k] = {"doc": doc, "mix": mix, "stems": stems}
    return _CACHE[k]


class Oracle:
    def __init__(self, stems: dict, mix: np.ndarray) -> None:
        self.s, self.mix = stems, mix

    def separate(self, stereo, progress=None):  # noqa: ANN001, ANN201
        m = lambda x: to_analysis_rate(x, 44100)  # noqa: E731
        return Stems(drums=m(self.s["drums"]), bass=m(self.s["bass"]), other=m(self.s["other"]), vocals=None, mix=m(self.mix), method="oracle")


def analyzed(style: str, tonic: str, mode: str, seed: int) -> tuple[dict, dict]:
    k = ("a", style, tonic, mode, seed)
    if k not in _CACHE:
        s = song(style, tonic, mode, seed)
        _CACHE[k] = analyze_stereo(s["mix"], Oracle(s["stems"], s["mix"]))
    return song(style, tonic, mode, seed), _CACHE[k]


def f1(est: list[float], ref: list[float], tol: float) -> float:
    used, tp = set(), 0
    for r in ref:
        c = [i for i, e in enumerate(est) if i not in used and abs(e - r) <= tol]
        if c:
            used.add(min(c, key=lambda i: abs(est[i] - r)))
            tp += 1
    p, rc = tp / max(1, len(est)), tp / max(1, len(ref))
    return 2 * p * rc / max(1e-9, p + rc)


def truth_times(doc: dict, roles: tuple[str, ...]) -> list[float]:
    spb = 60.0 / doc["tempo"]["bpm"]
    return sorted({round(PAD_S + n["s"] * spb, 3) for t in doc["tracks"] if t["role"] in roles for n in t["notes"]})


class AnalysisAccuracyTests(unittest.TestCase):
    def test_tempo_downbeat_key_and_bars_against_ground_truth(self):
        for style, tonic, mode, seed in (("trap", "A", "minor", 11), ("sertanejo", "G", "major", 7), ("drill", "F#", "minor", 9)):
            s, a = analyzed(style, tonic, mode, seed)
            with self.subTest(style=style):
                bpm = s["doc"]["tempo"]["bpm"]
                self.assertLess(abs(a["tempo"]["bpm"] - bpm) / bpm, 0.01, a["tempo"])
                self.assertAlmostEqual(a["tempo"]["first_beat_s"], PAD_S, delta=0.05)  # compasso 0 no lugar certo
                self.assertIn(a["grid"]["bars"], (16, 17))
                self.assertEqual((a["key"]["tonic"], a["key"]["mode"]), (tonic, mode), a["key"])

    def test_drum_events_are_found_where_they_were_played(self):
        s, a = analyzed("trap", "A", "minor", 11)
        hits = a["transcription"]["drums"]
        starts = a["grid"]["bar_starts_s"]
        spb = 60.0 / a["tempo"]["bpm"]
        est = {r: [starts[b] + e[0] * spb for b, bar in enumerate(hits) for e in bar.get(r, [])] for r in ("kick", "snare")}
        self.assertGreaterEqual(f1(est["kick"], truth_times(s["doc"], ("kick",)), 0.05), 0.9)
        self.assertGreaterEqual(f1(est["snare"], truth_times(s["doc"], ("snare", "clap")), 0.05), 0.7)

    def test_bass_line_and_chords_follow_the_score(self):
        s, a = analyzed("sertanejo", "G", "major", 7)
        prog = s["doc"]["meta"]["progression"]
        truth = {}
        for c in prog:
            for b in range(c["bar"], c["bar"] + c["bars"]):
                truth[b] = c["root"] % 12
        got = a["transcription"]["bar_chords"]
        roots_ok = np.mean([got[b] is not None and got[b]["root"] == truth[b] for b in range(16)])
        self.assertGreaterEqual(roots_ok, 0.8, got)
        ref_bass = [n for t in s["doc"]["tracks"] if t["role"] == "bass" for n in t["notes"]]
        est = a["transcription"]["bass"]
        on = {round(n["s"] * 4) / 4: n["p"] for n in ref_bass}
        matched = [on.get(round((n[0] * 4 + n[1]) * 4) / 4) == n[3] for n in est]
        self.assertGreaterEqual(np.mean(matched), 0.7)

    def test_drums_and_bass_only_song_reports_no_chords_as_fact(self):
        s = song("trap", "A", "minor", 11)
        stems = {**s["stems"], "other": np.zeros_like(s["stems"]["other"])}
        mix = stems["drums"] + stems["bass"]
        a = analyze_stereo(mix, Oracle(stems, mix))
        h = a["harmony"]
        self.assertFalse(h["reliable"], h)
        self.assertIn("abaixo de -20 dB", h["reason"])
        self.assertEqual((h["chords"], h["loops"], h["harmonic_rhythm_beats"]), ([], [], None))
        self.assertNotIn("harmony", a["instruments"])
        self.assertTrue(any("Sem harmonia confiável" in w for w in a["warnings"]), a["warnings"])
        self.assertEqual(len(a["transcription"]["bar_chords"]), a["grid"]["bars"])  # leitura do baixo continua interna
        self.assertNotIn("transcription", public_view(a))

    def test_whole_song_is_analyzed_not_an_excerpt(self):
        s, a = analyzed("trap", "A", "minor", 11)
        self.assertAlmostEqual(a["analyzed_s"], a["duration_s"], delta=0.01)
        last = max(b for b, bar in enumerate(a["transcription"]["drums"]) if bar)
        self.assertGreaterEqual(last, 15)  # ataques transcritos até o último compasso
        self.assertTrue(a["arrangement"]["sections"])
        self.assertEqual(sum(x["bars"] for x in a["arrangement"]["sections"]), a["grid"]["bars"])

    def test_full_mix_path_with_dsp_separation_and_public_view(self):
        s = song("trap", "A", "minor", 11)
        a = analyze_stereo(s["mix"], DspSeparator())
        self.assertEqual(a["status"], "done")
        self.assertEqual(a["engine"]["separation"]["method"], "dsp_fallback")
        self.assertTrue(any("voz" in w.lower() for w in a["warnings"]))  # declara que a voz NÃO foi separada
        self.assertLess(abs(a["tempo"]["bpm"] - 138) / 138, 0.02)
        self.assertNotIn("transcription", public_view(a))

    def test_quantize_and_swing_helpers(self):
        self.assertEqual(rhythm.quantize(1.26)[0], 1.25)
        self.assertAlmostEqual(rhythm.quantize(1.33)[0], 1.3333, places=3)
        straight = np.arange(0, 32, 0.25)
        self.assertEqual(rhythm.swing_of(straight)["feel"], "reto")


class _BrokenStdout(io.TextIOBase):
    """Stdout de um processo cujo leitor já fechou (servidor órfão, worker sem console): toda escrita falha."""

    def write(self, s: str) -> int:
        raise BrokenPipeError(32, "Broken pipe")


@unittest.skipUnless(pitched.basic_pitch_available(), "Basic Pitch (ONNX) não instalado")
class TranscriberRobustnessTests(unittest.TestCase):
    def test_basic_pitch_transcribes_with_closed_stdout_and_matches_the_library_predict(self):
        from basic_pitch import ICASSP_2022_MODEL_PATH
        from basic_pitch.inference import predict

        t = np.arange(int(2.0 * SR)) / SR
        x = np.zeros_like(t)
        for i, midi in enumerate((60, 64, 67, 72)):  # quatro notas de 0,5 s
            seg = (t >= i * 0.5) & (t < i * 0.5 + 0.45)
            x[seg] = 0.5 * np.sin(2 * np.pi * 440 * 2 ** ((midi - 69) / 12) * t[seg])
        x = x.astype(np.float32)
        with contextlib.redirect_stdout(_BrokenStdout()):
            got = pitched.BasicPitchTranscriber().notes(x, 100.0, 2000.0, polyphonic=True)
        self.assertEqual(sorted({p for _, _, p, _ in got}), [60, 64, 67, 72])
        # mesmo resultado que a função pública da biblioteca (que imprime no stdout)
        with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as f:
            path = f.name
        try:
            from scipy.io import wavfile
            wavfile.write(path, SR, (x / (float(np.abs(x).max()) + 1e-9) * 0.9 * 32767).astype(np.int16))  # mesma escrita do transcritor
            with contextlib.redirect_stdout(io.StringIO()):
                _, _, events = predict(path, ICASSP_2022_MODEL_PATH, onset_threshold=0.5, frame_threshold=0.3, minimum_note_length=70,
                                       minimum_frequency=100.0, maximum_frequency=2000.0, melodia_trick=True)
        finally:
            Path(path).unlink()
        self.assertEqual(got, sorted((float(s), float(e), int(p), float(a)) for s, e, p, a, _ in events))


class ReconstructionTests(unittest.TestCase):
    def test_exactly_four_valid_distinct_full_length_boxes(self):
        _, a = analyzed("trap", "A", "minor", 11)
        docs = generate_from_reference(a, style="trap", master_seed=5, mode="inspirado", catalog=CAT)
        self.assertEqual(len(docs), 4)
        self.assertEqual(len({notes_hash(d) for d in docs}), 4)
        for d in docs:
            validate_document(d)
            self.assertEqual(d["length_bars"], a["grid"]["bars"])  # música inteira, não um loop
            self.assertAlmostEqual(d["tempo"]["bpm"], a["tempo"]["bpm"], delta=0.05)
            self.assertEqual(d["key"], {"tonic": a["key"]["tonic"], "mode": a["key"]["mode"]})
            self.assertGreaterEqual(len(d["parts"]), 2)
            self.assertEqual(d["meta"]["reference"]["mode"], "inspirado")
        self.assertEqual([d["meta"]["profile"] for d in docs], ["reference", "commercial", "creative", "experimental"])

    def test_box_one_reproduces_the_reference_drum_grid(self):
        s, a = analyzed("trap", "A", "minor", 11)
        d = generate_from_reference(a, style="trap", master_seed=5, mode="inspirado", catalog=CAT)[0]
        for role in ("kick", "snare"):
            truth = sorted(n["s"] for t in s["doc"]["tracks"] if t["role"] == role for n in t["notes"])
            got = sorted(n["s"] for t in d["tracks"] if t["role"] == role for n in t["notes"])
            beats_shift = 0.0  # compasso 0 da caixa = compasso 0 da música (o silêncio inicial fica fora)
            self.assertGreaterEqual(f1([g + beats_shift for g in got], truth, 0.13), 0.85 if role == "kick" else 0.7, role)

    def test_original_melody_respects_similarity_ceiling_and_fiel_mode_keeps_notes(self):
        _, a = analyzed("trap", "A", "minor", 11)
        insp = generate_from_reference(a, style="trap", master_seed=5, mode="inspirado", catalog=CAT)
        for d in insp:
            sim = d["meta"]["reference"]["similarity"]
            if "melody_pitch_match" in sim:
                self.assertLessEqual(sim["melody_pitch_match"], MELODY_PITCH_CEILING + 1e-9)
        fiel = generate_from_reference(a, style="trap", master_seed=5, mode="fiel", catalog=CAT)[0]
        mel = [n["p"] for t in fiel["tracks"] if t["role"] == "melody" for n in t["notes"]]
        ref = [n[3] for n in a["transcription"]["melody"]]
        self.assertEqual(mel[: len(ref) - 1], ref[: len(mel)][: len(ref) - 1])

    def test_instruments_are_chosen_by_timbre_not_all_of_them(self):
        _, a = analyzed("trap", "A", "minor", 11)
        d = generate_from_reference(a, style="trap", master_seed=5, mode="inspirado", catalog=CAT)[0]
        refs = {t["role"]: t["instrument"]["ref"] for t in d["tracks"]}
        # a referência foi tocada com kick.deep, snare.tight, perc.rim, 808 distorcido e lead.pluck
        self.assertEqual(refs.get("kick"), "builtin:kick.deep")
        self.assertEqual(refs.get("snare"), "builtin:snare.tight")
        self.assertEqual(refs.get("bass"), "builtin:bass.808_dist")
        self.assertEqual(refs.get("melody"), "builtin:lead.pluck")
        self.assertLess(len(d["tracks"]), 12)

    def test_contrasting_references_produce_contrasting_profiles_and_boxes(self):
        _, a = analyzed("trap", "A", "minor", 11)
        _, b = analyzed("sertanejo", "G", "major", 7)
        self.assertNotEqual((a["key"]["tonic"], a["key"]["mode"]), (b["key"]["tonic"], b["key"]["mode"]))
        self.assertGreater(abs(a["tempo"]["bpm"] - b["tempo"]["bpm"]), 20)
        da = generate_from_reference(a, style="trap", master_seed=5, mode="inspirado", catalog=CAT)
        db = generate_from_reference(b, style="trap", master_seed=5, mode="inspirado", catalog=CAT)  # MESMO estilo e semente
        for x, y in zip(da, db):
            self.assertNotEqual(x["tempo"]["bpm"], y["tempo"]["bpm"])
            self.assertNotEqual(x["key"], y["key"])
            kx = {round(n["s"] % 4, 2) for t in x["tracks"] if t["role"] == "kick" for n in t["notes"]}
            ky = {round(n["s"] % 4, 2) for t in y["tracks"] if t["role"] == "kick" for n in t["notes"]}
            self.assertNotEqual(kx, ky)

    def test_pitched_layers_never_double_the_same_timbre_and_leakage_is_not_a_melody(self):
        _, a = analyzed("sertanejo", "G", "major", 7)
        for style in ("pagode", "sertanejo"):
            for d in generate_from_reference(a, style=style, master_seed=5, mode="inspirado", catalog=CAT):
                tonal = [t["instrument"]["ref"] for t in d["tracks"] if t["group"] in ("harmony", "melody")]
                self.assertEqual(len(tonal), len(set(tonal)), (style, d["meta"]["profile"], tonal))
                cav = next((t for t in d["tracks"] if t["role"] == "cavaquinho"), None)
                vio = next((t for t in d["tracks"] if t["role"] == "violao"), None)
                if cav and vio:  # centrador do gênero, não cópia do ritmo do violão
                    self.assertNotEqual({round(n["s"], 2) for n in cav["notes"]}, {round(n["s"], 2) for n in vio["notes"]})
        # só 3 notas soltas no stem "other" em 16 compassos: no modo fiel não se inventa melodia
        b = dict(a, transcription=dict(a["transcription"], melody=a["transcription"]["melody"][:3]))
        fiel = generate_from_reference(b, style="trap", master_seed=5, mode="fiel", catalog=CAT)[0]
        self.assertFalse([t for t in fiel["tracks"] if t["role"] == "melody"])

    def test_no_chord_layer_is_invented_when_the_reference_has_no_measured_harmony(self):
        # regra medida: funk real com o stem "outros" a -25,8 dB da música e presente em 13 de 104 compassos
        self.assertFalse(harmony_reliability({"gated": True, "bars_active": 13}, 104, -25.8)["reliable"])
        self.assertFalse(harmony_reliability({"gated": True, "bars_active": 13}, 104, -12.0)["reliable"])  # pouca cobertura
        self.assertFalse(harmony_reliability({"gated": False}, 16, -24.0)["reliable"])  # sem modelo: só o nível global
        self.assertTrue(harmony_reliability({"gated": True, "bars_active": 17}, 19, -13.4)["reliable"])
        s, a = analyzed("trap", "A", "minor", 11)
        self.assertTrue(a["harmony"]["reliable"], a["harmony"])  # a música sintética tem pad de verdade
        self.assertTrue(a["harmony"]["chords"])
        # mesma análise sem harmonia medida: nada de camada de acordes nem progressão; baixo idêntico (usa a leitura do baixo)
        b = dict(a, harmony={**a["harmony"], "reliable": False, "chords": [], "loops": []}, transcription=dict(a["transcription"], harmony_notes=[]))
        for style in ("trap", "funk", "pagode"):
            with_h = generate_from_reference(a, style=style, master_seed=5, mode="inspirado", catalog=CAT)
            without = generate_from_reference(b, style=style, master_seed=5, mode="inspirado", catalog=CAT)
            for x, y in zip(with_h, without):
                with self.subTest(style=style, box=y["meta"]["profile"]):
                    self.assertFalse([t["role"] for t in y["tracks"] if t["group"] == "harmony"])
                    self.assertIsNone(y["meta"]["progression"])
                    self.assertFalse(y["meta"]["reference"]["harmony_measured"])
                    bx = [(n["s"], n["p"]) for t in x["tracks"] if t["role"] == "bass" for n in t["notes"]]
                    by = [(n["s"], n["p"]) for t in y["tracks"] if t["role"] == "bass" for n in t["notes"]]
                    self.assertEqual(bx, by)
                    # melodia nova só na escala do tom
                    tonic = a["key"]["tonic"]
                    from app.music import theory
                    scale = {p % 12 for p in theory.scale_pitches(theory.tonic_to_pc(tonic), a["key"]["mode"], 0, 127)}
                    mel = [n["p"] % 12 for t in y["tracks"] if t["group"] == "melody" for n in t["notes"]]
                    self.assertTrue(mel)
                    self.assertTrue(set(mel) <= scale, (sorted(set(mel)), sorted(scale)))
            self.assertTrue(any(t["group"] == "harmony" for t in with_h[0]["tracks"]))

    def test_style_suggestion_tells_funk_from_trap_by_where_the_snare_falls(self):
        # antes: funk a 128-135 BPM saía "trap" (faixas de andamento sobrepostas). A caixa no tempo 3 decide.
        for style, seed in (("funk", 3), ("trap", 11)):
            _, a = analyzed(style, "A", "minor", seed)
            with self.subTest(style=style):
                self.assertEqual(suggest_style(a)[0]["style"], style, suggest_style(a))
        grid = lambda steps: [0.9 if i in steps else 0.0 for i in range(16)]  # noqa: E731
        base = {"tempo": {"bpm": 132.0}, "key": {"mode": "minor"}, "spectrum": {"low_share": 0.6}, "rhythm": {"syncopation": 0.55, "feel": "reto"}}
        funk = dict(base, drums={"summary": {"snare": {"grid16": grid({4, 12})}, "kick": {"hits_per_bar": 5.0}}})
        trap = dict(base, drums={"summary": {"snare": {"grid16": grid({8})}, "kick": {"hits_per_bar": 3.0}}}, rhythm={"syncopation": 0.35, "feel": "reto"})
        self.assertEqual(suggest_style(funk)[0]["style"], "funk")
        self.assertEqual(suggest_style(trap)[0]["style"], "trap")

    def test_long_songs_keep_parts_after_bar_64_and_boxes_are_capped_at_four_minutes(self):
        from app.music.refengine.reconstruct import MAX_BOX_SECONDS, box_bars

        _, a = analyzed("trap", "A", "minor", 11)
        d = generate_from_reference(a, style="trap", master_seed=5, mode="inspirado", catalog=CAT)[0]
        # música inteira de referência: seção começando depois do compasso 64 (antes o documento recusava)
        long_doc = dict(d, length_bars=120, parts=[{"name": "Intro", "start_bar": 0, "length_bars": 8}, {"name": "Refrão", "start_bar": 96, "length_bars": 24}])
        self.assertEqual(validate_document(long_doc)["parts"][1]["start_bar"], 96)
        huge = {"grid": {"bars": 220}, "tempo": {"bpm": 88.0}}
        bars = box_bars(huge)
        self.assertEqual(bars % 4, 0)
        self.assertLessEqual(bars * 4 * 60.0 / 88.0, MAX_BOX_SECONDS + 1e-9)
        self.assertEqual(box_bars({"grid": {"bars": 47}, "tempo": {"bpm": 88.8}}), 47)  # música curta: inteira

    def test_rendered_audio_matches_the_midi_notes(self):
        _, a = analyzed("trap", "A", "minor", 11)
        d = generate_from_reference(a, style="trap", master_seed=5, mode="inspirado", catalog=CAT)[0]
        res = render_document(d, CAT, RenderOptions(want_stems=True, fold_tail=False))
        kick = next(t for t in d["tracks"] if t["role"] == "kick")
        x = to_analysis_rate(res.stems[kick["id"]].T, res.sample_rate)
        env = rhythm.onset_env(x)
        from scipy import signal as sg

        peaks, _ = sg.find_peaks(env, height=0.2, distance=int(0.06 * rhythm.FPS))
        spb = 60.0 / d["tempo"]["bpm"]
        self.assertGreaterEqual(f1(list(peaks / rhythm.FPS), [n["s"] * spb for n in kick["notes"]], 0.04), 0.95)
        self.assertLess(res.peak, 1.0)
        self.assertAlmostEqual(res.duration_s, d["length_bars"] * 4 * spb, delta=3.0)


@helpers_only
class ReferenceGenerationApiTests(ApiScenarios, StudioScenarios, unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.app = build_fake_app(Path(self.tmp.name), rate_rules=HIGH_REGISTER)
        self.client, self.mail = self.app.test_client(), self.app.env_.mail

    def tearDown(self):
        self.tmp.cleanup()

    def test_upload_profile_generate_four_boxes_regenerate_and_rules(self):
        token = self.new_account()
        project = self.new_project(token)
        s = song("trap", "A", "minor", 11, bars=8)
        wav = to_wav_bytes(s["mix"].T, 44100, 16)
        r = self.client.post(f"/api/v1/projects/{project['id']}/references", data={"file": (io.BytesIO(wav), "ref.wav"), "authorized": "true"}, headers=bearer(token))
        self.assertEqual(r.status_code, 201, r.get_data(as_text=True))
        ref = r.get_json()["reference"]
        self.assertEqual(ref["status"], "done")
        # modo fiel sem declaração de direitos: recusado
        bad = self.api("post", f"/api/v1/projects/{project['id']}/generations", token, {"style": "trap", "reference_id": ref["id"], "reference_mode": "fiel"})
        self.assertEqual(bad.status_code, 422, self.txt(bad))
        job = self.generate(token, project["id"], style="auto", reference_id=ref["id"], master_seed=9, bars=None)
        self.assertEqual(job["status"], "succeeded", job)
        boxes = job["boxes"]
        self.assertEqual(len(boxes), 4)
        docs = []
        for b in boxes:
            doc = self.box(token, b["id"])["document"]
            docs.append(doc)
            self.assertEqual(doc["meta"]["reference"]["id"], ref["id"])
            self.assertAlmostEqual(doc["tempo"]["bpm"], ref["analysis"]["tempo"]["bpm"], delta=0.05)
            self.assertEqual(doc["length_bars"], ref["analysis"]["grid"]["bars"])
            self.assertEqual((doc["key"]["tonic"], doc["key"]["mode"]), (ref["analysis"]["key"]["tonic"], ref["analysis"]["key"]["mode"]), "a caixa sai no tom da referência")
        self.assertEqual(len({notes_hash(d) for d in docs}), 4)
        self.audio(token, boxes[0]["id"])  # áudio renderizado da caixa existe (200)
        # outra conta não usa a referência alheia (nem no próprio projeto)
        other = self.app.test_client()
        t2 = self.new_account("bia", "bia@exemplo.com", client=other, ip="198.51.100.9")
        p2 = self.new_project(t2, client=other)
        r2 = self.api("post", f"/api/v1/projects/{p2['id']}/generations", t2, {"style": "trap", "reference_id": ref["id"]}, other)
        self.assertEqual(r2.status_code, 404, self.txt(r2))
        # nova versão da caixa continua presa à referência
        regen = self.api("post", f"/api/v1/beat-boxes/{boxes[0]['id']}/regenerate", token, {"seed": 77})
        self.assertEqual(regen.status_code, 200, self.txt(regen))
        doc = self.box(token, boxes[0]["id"])["document"]
        self.assertEqual(doc["meta"]["reference"]["id"], ref["id"])
        self.assertNotEqual(notes_hash(doc), notes_hash(docs[0]))
        self.assertTrue(uuid.UUID(ref["id"]))

    def test_cached_analysis_is_reused_only_for_same_engine_and_separator(self):
        token = self.new_account()
        project = self.new_project(token)
        wav = to_wav_bytes(song("funk", "C#", "minor", 3, bars=4)["mix"].T, 44100, 16)

        def upload() -> dict:
            r = self.client.post(f"/api/v1/projects/{project['id']}/references", data={"file": (io.BytesIO(wav), "ref.wav"), "authorized": "true"}, headers=bearer(token))
            self.assertEqual(r.status_code, 201, r.get_data(as_text=True))
            return r.get_json()["reference"]

        first = upload()
        self.assertEqual(first["status"], "done")
        self.assertEqual(first["analysis"]["engine"]["separation"]["method"], "dsp_fallback")  # testes: SEPARATION_BACKEND=dsp
        self.assertIn("reaproveitada", upload()["stage"])  # mesmo arquivo, mesmo motor, mesmo separador
        repo = self.app.extensions["fabrica"].references.refs
        for r in repo.items.values():  # análise feita por outro separador (ex.: o leve, antes de instalar o modelo de voz)
            r.analysis = {**r.analysis, "engine": {**r.analysis["engine"], "separation": {"method": "spleeter:4stems"}}}
        self.assertNotIn("reaproveitada", upload()["stage"])
        for r in repo.items.values():  # análise de uma versão anterior do motor
            r.analysis = {**r.analysis, "engine": {**r.analysis["engine"], "version": "refengine-1.0"}}
        self.assertNotIn("reaproveitada", upload()["stage"])


if __name__ == "__main__":
    unittest.main()
