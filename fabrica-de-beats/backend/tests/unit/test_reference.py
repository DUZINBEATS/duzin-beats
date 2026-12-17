"""Referência por arquivo: a análise é REAL (calculada do sinal) e o envio é seguro."""
from __future__ import annotations

import io
import tempfile
import unittest
import uuid
from pathlib import Path

import numpy as np

from app.music.export import to_mp3_bytes, to_wav_bytes
from app.music.generation import GenerationRequest, generate_beat_boxes
from app.music.instruments import InstrumentCatalog
from app.music.reference import SR, analyze_reference
from app.music.reference_io import AudioError, decode_reference, sniff
from app.music.render import render_document
from tests.api_scenarios import HIGH_REGISTER, ApiScenarios
from tests.fakes import build_fake_app
from tests.studio_scenarios import StudioScenarios, bearer, make_wav
from tests.unit.test_billing import helpers_only

CAT = InstrumentCatalog()


def click_track(bpm: float, seconds: float, accent_every: int = 4) -> np.ndarray:
    x = np.zeros(int(SR * seconds))
    t = np.arange(900) / SR
    for k in range(int(seconds * bpm / 60)):
        i = int(k * 60.0 / bpm * SR)
        f = 1500.0 if k % accent_every == 0 else 900.0
        burst = np.sin(2 * np.pi * f * t) * np.exp(-t * 90) * (1.0 if k % accent_every == 0 else 0.6)
        x[i:i + len(burst)] += burst[: len(x) - i]
    return x


def chords(progression: list[tuple[int, ...]], seconds_each: float) -> np.ndarray:
    out = []
    for notes in progression:
        t = np.arange(int(SR * seconds_each)) / SR
        seg = sum(sum(np.sin(2 * np.pi * (440.0 * 2 ** ((n - 69) / 12)) * h * t) / h for h in (1, 2, 3)) for n in notes)
        out.append(seg * np.minimum(1.0, t * 20) * np.minimum(1.0, (seconds_each - t) * 20))
    return np.concatenate(out) * 0.1


class AnalysisTests(unittest.TestCase):
    def test_tempo_is_measured_from_the_signal(self):
        for bpm in (84, 100, 120, 128, 150):
            r = analyze_reference(click_track(bpm, 24), SR)
            self.assertEqual(r["status"], "done")
            got = r["tempo"]["bpm"]
            self.assertTrue(any(abs(got * m - bpm) / bpm < 0.02 for m in (1, 0.5, 2)), f"{bpm} -> {got}")
            self.assertAlmostEqual(r["tempo"]["bars_in_audio"], 24 / (60 / bpm * 4), delta=0.6)

    def test_key_of_a_minor_progression_is_found(self):
        am = chords([(57, 60, 64), (53, 57, 60), (60, 64, 67), (55, 59, 62)] * 3, 3.0)
        k = analyze_reference(am, SR)["key"]
        pair = {(k["tonic"], k["mode"]), (k["relative"]["tonic"], k["relative"]["mode"])}
        self.assertIn(("A", "minor"), pair)  # A menor (ou a relativa, com as mesmas notas)
        d = analyze_reference(chords([(62, 66, 69), (67, 71, 74), (57, 61, 64), (62, 66, 69)] * 3, 3.0), SR)["key"]
        self.assertIn(("D", "major"), {(d["tonic"], d["mode"]), (d["relative"]["tonic"], d["relative"]["mode"])})

    def test_silence_short_and_garbage_are_refused_honestly(self):
        self.assertEqual(analyze_reference(np.zeros(SR * 10), SR)["status"], "failed")
        self.assertEqual(analyze_reference(click_track(120, 1.5), SR)["status"], "failed")
        noise = np.random.default_rng(1).normal(0, 0.1, SR * 12)
        r = analyze_reference(noise, SR)
        self.assertEqual(r["status"], "done")
        self.assertLess(r["tempo"]["confidence"], 0.6)  # ruído não pode parecer "andamento certo"
        self.assertTrue(r["warnings"])
        self.assertTrue(analyze_reference(click_track(120, 6), SR)["warnings"])  # trecho < 8 s avisa

    def test_stereo_and_other_sample_rates_work_and_result_is_deterministic(self):
        mono = click_track(110, 16)
        stereo = np.stack([mono, mono * 0.8], axis=1)
        a = analyze_reference(stereo, SR)
        b = analyze_reference(stereo, SR)
        self.assertEqual(a, b)
        from scipy import signal

        up = signal.resample_poly(mono, 2, 1)  # 44,1 kHz
        self.assertTrue(abs(analyze_reference(up, 44100)["tempo"]["bpm"] - 110) < 3)

    def test_accuracy_on_all_20_generated_boxes_with_known_bpm_and_key(self):
        bpm_ok = octave_ok = key_exact = key_related = 0
        join = {}
        for style in ("funk", "trap", "drill", "pagode", "sertanejo"):
            for d in generate_beat_boxes(GenerationRequest(style=style, master_seed=2026, bars=8)):
                audio = np.tile(render_document(d, CAT).audio, (2, 1))  # duas voltas do loop
                r = analyze_reference(audio, 44100)
                true, got = d["tempo"]["bpm"], r["tempo"]["bpm"]
                bpm_ok += abs(got - true) / true < 0.02
                octave_ok += any(abs(got * m - true) / true < 0.02 for m in (0.5, 1, 2))
                k, key = d["key"], r["key"]
                key_exact += (key["tonic"], key["mode"]) == (k["tonic"], k["mode"])
                key_related += (key["tonic"], key["mode"]) == (k["tonic"], k["mode"]) or (key["relative"]["tonic"], key["relative"]["mode"]) == (k["tonic"], k["mode"])
                self.assertEqual(r["status"], "done")
                self.assertGreater(len(r["sections"]), 0)
                join[(style, d["meta"]["slot"])] = audio
        # Valores medidos: BPM 20/20, tom exato 10/20 e 13/20 com a relativa. Os limites abaixo ficam um pouco abaixo do medido (sem maquiar).
        # As caixas saem com limitador no master (17/12/2026): a confiança do andamento cai de ~0,89 para ~0,85 e, com orçamento
        # de compressão de 2,5 dB, o drill 4 (145 BPM) era lido como 116. Com 2,0 dB: 20/20 aqui e 40/40 em outras duas sementes.
        self.assertGreaterEqual(bpm_ok, 18, f"BPM exato {bpm_ok}/20")
        self.assertEqual(octave_ok, 20)
        self.assertGreaterEqual(key_exact, 8, f"tom exato {key_exact}/20")
        self.assertGreaterEqual(key_related, 11, f"tom ou relativa {key_related}/20")
        # seções: dois trechos MUITO diferentes emendados -> uma fronteira perto da emenda
        a, b = join[("funk", 1)], join[("sertanejo", 1)]
        joined = np.concatenate([a, b])
        r = analyze_reference(joined, 44100)
        boundary = len(a) / 44100
        starts = [s["start"] for s in r["sections"][1:]]
        self.assertTrue(any(abs(s - boundary) < 2.5 for s in starts), f"fronteiras {starts}, emenda em {boundary:.1f}s")
        self.assertGreaterEqual(len({s["label"] for s in r["sections"]}), 2)


class DecodingTests(unittest.TestCase):
    def test_sniff_by_content_not_by_name(self):
        self.assertEqual(sniff(make_wav()), "wav")
        self.assertIsNone(sniff(b"MZ\x90\x00 isto e um executavel"))
        self.assertIsNone(sniff(b"<html>nao sou audio</html>"))
        with self.assertRaises(AudioError) as ctx:
            decode_reference(b"MZ\x90\x00" + b"x" * 100)
        self.assertEqual(ctx.exception.code, "unsupported_audio")
        with self.assertRaises(AudioError):
            decode_reference(b"")

    def test_wav_16_and_24_bit_stereo_are_decoded_to_mono_22k(self):
        import struct

        sr = 48000
        t = np.arange(sr) / sr
        l24 = (np.sin(2 * np.pi * 440 * t) * 0.5 * (2**23 - 1)).astype(np.int32)
        raw = b"".join(struct.pack("<i", int(v))[:3] * 2 for v in l24)  # estéreo 24 bits
        wav = b"RIFF" + struct.pack("<I", 36 + len(raw)) + b"WAVEfmt " + struct.pack("<IHHIIHH", 16, 1, 2, sr, sr * 6, 6, 24) + b"data" + struct.pack("<I", len(raw)) + raw
        audio = decode_reference(wav)
        self.assertEqual(audio.ndim, 1)
        self.assertAlmostEqual(len(audio) / SR, 1.0, delta=0.01)
        self.assertGreater(float(np.abs(audio).max()), 0.3)

    def test_mp3_is_decoded_through_ffmpeg_without_a_shell(self):
        d = generate_beat_boxes(GenerationRequest(style="funk", master_seed=1, bars=4))[0]
        res = render_document(d, CAT)
        try:
            mp3 = to_mp3_bytes(res.audio, res.sample_rate, 128, "ffmpeg")
        except Exception as exc:  # noqa: BLE001
            self.skipTest(f"ffmpeg indisponível: {exc}")
        self.assertEqual(sniff(mp3), "mp3")
        audio = decode_reference(mp3)
        self.assertAlmostEqual(len(audio) / SR, len(res.audio) / res.sample_rate, delta=0.2)


@helpers_only
class ReferenceApiTests(ApiScenarios, StudioScenarios, unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.app = build_fake_app(Path(self.tmp.name), rate_rules=HIGH_REGISTER)
        self.client, self.mail = self.app.test_client(), self.app.env_.mail

    def tearDown(self):
        self.tmp.cleanup()

    def send(self, token, project_id, content, filename="ref.wav", client=None):  # noqa: ANN001
        return (client or self.client).post(f"/api/v1/projects/{project_id}/references", data={"file": (io.BytesIO(content), filename), "authorized": "true"}, headers=bearer(token))

    def beat_wav(self, bars=8, seed=3):  # noqa: ANN001
        d = generate_beat_boxes(GenerationRequest(style="trap", master_seed=seed, bars=bars))[0]
        res = render_document(d, CAT)
        return to_wav_bytes(np.tile(res.audio, (2, 1)), res.sample_rate, 16), d["tempo"]["bpm"]

    def test_upload_analyze_listen_isolate_and_delete(self):
        token = self.new_account()
        project = self.new_project(token)
        wav, bpm = self.beat_wav()
        r = self.send(token, project["id"], wav, "../../etc/passwd.wav")
        self.assertEqual(r.status_code, 201, self.txt(r))
        ref = r.get_json()["reference"]
        self.assertNotIn("/", ref["name"])  # nome do arquivo higienizado
        self.assertEqual(ref["status"], "done")
        a = ref["analysis"]
        self.assertTrue(abs(a["tempo"]["bpm"] - bpm) / bpm < 0.02)
        # perfil musical completo (fb.refprofile/1): os campos antigos continuam, os novos foram acrescentados
        legacy = {"status", "duration_s", "analyzed_s", "tempo", "key", "sections", "rhythm", "loudness", "spectrum", "warnings", "suggestion"}
        profile = {"profile_version", "engine", "meter", "grid", "drums", "bass", "harmony", "melody", "vocals", "instruments", "arrangement", "production", "stems"}
        self.assertTrue(legacy | profile <= set(a), set(a) ^ (legacy | profile))
        self.assertNotIn("transcription", a)  # transcrição nota a nota é interna (nunca sai pela API)
        self.assertEqual(a["stems"]["stored"], False)
        self.assertEqual(a["suggestion"]["bpm"], a["tempo"]["bpm"])
        self.assertEqual((ref["progress"], ref["rights_confirmed"]), (100, False))
        self.assertTrue(ref["style_suggestions"])
        listing = self.api("get", f"/api/v1/projects/{project['id']}/references", token).get_json()["references"]
        self.assertEqual([x["id"] for x in listing], [ref["id"]])
        audio = self.api("get", f"/api/v1/references/{ref['id']}/audio", token)
        self.assertEqual((audio.status_code, audio.mimetype, audio.data[:4]), (200, "audio/wav", b"RIFF"))
        other = self.app.test_client()
        t2 = self.new_account("bia", "bia@exemplo.com", client=other, ip="198.51.100.9")
        for path in (f"/api/v1/references/{ref['id']}", f"/api/v1/references/{ref['id']}/audio"):
            self.assertEqual(self.api("get", path, t2, client=other).status_code, 404, path)
        self.assertEqual(self.api("delete", f"/api/v1/references/{ref['id']}", t2, client=other).status_code, 404)
        self.assertEqual(self.send(t2, project["id"], wav, client=other).status_code, 404)  # projeto alheio
        key = self.app.extensions["fabrica"].references.refs.items[uuid.UUID(ref["id"])].storage_key
        storage = self.app.extensions["fabrica"].references.d.storage
        self.assertTrue(storage.exists(key))
        self.assertEqual(self.api("delete", f"/api/v1/references/{ref['id']}", token).status_code, 204)
        self.assertFalse(storage.exists(key))  # arquivo realmente apagado
        self.assertEqual(self.api("get", f"/api/v1/references/{ref['id']}", token).status_code, 404)

    def test_invalid_silent_short_and_too_many_files_are_refused_without_storing(self):
        token = self.new_account()
        project = self.new_project(token)
        storage = self.app.extensions["fabrica"].references.d.storage
        bad = {"executável": (b"MZ\x90\x00" + b"x" * 500, "ref.wav"), "texto": (b"isto nao e audio" * 50, "ref.mp3"), "vazio": (b"", "ref.wav"), "silêncio": (make_wav(12.0, 0.0), "ref.wav"), "curto": (make_wav(1.0, 440.0), "ref.wav")}
        for label, (content, name) in bad.items():
            r = self.send(token, project["id"], content, name)
            self.assertIn(r.status_code, (400, 422), label)
        self.assertEqual(self.api("get", f"/api/v1/projects/{project['id']}/references", token).get_json()["references"], [])
        self.assertEqual(list(Path(self.tmp.name, "private").rglob("*.*")), [])  # nada ficou no armazenamento
        wav0, _ = self.beat_wav(bars=4)
        no_auth = self.client.post(f"/api/v1/projects/{project['id']}/references", data={"file": (io.BytesIO(wav0), "ref.wav")}, headers=bearer(token))
        self.assertEqual((no_auth.status_code, no_auth.get_json()["error"]["details"][0]["code"]), (422, "authorization_required"))
        self.assertEqual(list(Path(self.tmp.name, "private").rglob("*.*")), [])  # sem autorização: nada guardado
        self.assertEqual(self.client.post(f"/api/v1/projects/{project['id']}/references", headers=bearer(token)).status_code, 422)  # sem arquivo
        wav, _ = self.beat_wav(bars=4)
        for _ in range(5):
            self.assertEqual(self.send(token, project["id"], wav).status_code, 201)
        full = self.send(token, project["id"], wav)
        self.assertEqual((full.status_code, full.get_json()["error"]["code"]), (409, "reference_limit"))
        self.assertIsNotNone(storage)

    def test_mp4_video_and_files_above_the_general_upload_cap_are_accepted_as_reference(self):
        """Vídeo MP4 (o que se baixa do YouTube/TikTok) vira referência pelo áudio; o limite é o da referência (40 MB), não o geral."""
        import shutil
        import subprocess

        if not shutil.which("ffmpeg"):
            self.skipTest("ffmpeg indisponível")
        token = self.new_account()
        project = self.new_project(token)
        d = generate_beat_boxes(GenerationRequest(style="trap", master_seed=3, bars=16))[0]
        res = render_document(d, CAT)
        stereo = np.tile(res.audio, (2, 1))
        wav = to_wav_bytes(np.concatenate([stereo, stereo], axis=1), res.sample_rate, 16)  # ~55 s, ~9,7 MB (como um MP3/MP4 de música inteira)
        self.assertGreater(len(wav), self.app.config["MAX_CONTENT_LENGTH"], "o WAV precisa passar do limite geral de envio")
        big = self.send(token, project["id"], wav)
        self.assertEqual(big.status_code, 201, self.txt(big))
        with tempfile.TemporaryDirectory() as tmp:
            src, mp4 = Path(tmp, "a.wav"), Path(tmp, "clip.mp4")
            src.write_bytes(self.beat_wav(bars=8, seed=5)[0])
            subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-f", "lavfi", "-i", "color=c=black:s=320x240:r=10", "-i", str(src),
                            "-shortest", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "128k", str(mp4)], check=True, timeout=120)
            data = mp4.read_bytes()
        self.assertEqual(sniff(data), "m4a")
        r = self.send(token, project["id"], data, "clipe do tiktok.MP4")
        self.assertEqual(r.status_code, 201, self.txt(r))
        self.assertEqual(r.get_json()["reference"]["status"], "done")
        audio = self.api("get", f"/api/v1/references/{r.get_json()['reference']['id']}/audio", token)
        self.assertEqual((audio.status_code, audio.mimetype), (200, "audio/wav"))  # o player do site recebe só o áudio, não o vídeo
        # o limite geral continua valendo nas outras rotas de envio
        other = self.client.post("/api/v1/instruments/import", data={"file": (io.BytesIO(wav), "x.wav"), "name": "x"}, headers=bearer(token))
        self.assertEqual(other.status_code, 413, self.txt(other))

    def test_deleting_the_project_removes_its_reference_files(self):
        token = self.new_account()
        project = self.new_project(token)
        wav, _ = self.beat_wav(bars=4)
        self.assertEqual(self.send(token, project["id"], wav).status_code, 201)
        self.assertEqual(len(list(Path(self.tmp.name, "private").rglob("*.wav"))), 1)
        self.assertEqual(len(list(Path(self.tmp.name, "private").rglob("*.bin"))), 1)  # o original enviado também é preservado
        self.assertEqual(self.api("delete", f"/api/v1/projects/{project['id']}", token).status_code, 200)
        self.assertEqual(list(Path(self.tmp.name, "private").rglob("*.*")), [])


if __name__ == "__main__":
    unittest.main()
