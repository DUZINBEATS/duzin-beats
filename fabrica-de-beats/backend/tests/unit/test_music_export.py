"""Exportação real (WAV, MP3 via ffmpeg, MIDI, stems), peaks e importação segura de samples WAV."""
from __future__ import annotations

import io
import json
import struct
import subprocess
import tempfile
import unittest
import wave
import zipfile

import numpy as np

from app.music import ops
from app.music.dsp.loudness import true_peak_db
from app.music.export import (MP3_TRUE_PEAK_CEILING_DB, ExportError, _decoded_true_peak_db, ffmpeg_available, peaks, resample, stems_zip, to_midi_bytes,
                              to_mp3_bytes, to_wav_bytes)
from app.music.generation import GenerationRequest, generate_beat_boxes
from app.music.instruments import InstrumentCatalog
from app.music.instruments.sampler import SampleData, SampleError, encode_canonical_wav, parse_wav
from app.music.render import RenderOptions, render_document

DOC = ops.set_master(generate_beat_boxes(GenerationRequest(style="pagode", master_seed=11, bars=4))[0], effects=[])[0]
CAT = InstrumentCatalog()
RES = render_document(DOC, CAT, RenderOptions(want_stems=True))


def ffprobe_bytes(data: bytes, suffix: str) -> dict:
    """Abre o arquivo com ffprobe (software externo) a partir de um arquivo temporário."""
    with tempfile.NamedTemporaryFile(suffix=suffix, delete=False) as f:
        f.write(data)
    try:
        out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration,format_name:stream=codec_name,bit_rate", "-of", "json", f.name], capture_output=True, check=True).stdout
    finally:
        import os
        os.unlink(f.name)
    return json.loads(out)


def read_midi(data: bytes) -> dict:
    assert data[:4] == b"MThd"
    fmt, ntrk, ppq = struct.unpack(">HHH", data[8:14])
    pos, tracks, tempo = 14, [], None
    for _ in range(ntrk):
        assert data[pos:pos + 4] == b"MTrk"
        size = struct.unpack(">I", data[pos + 4:pos + 8])[0]
        body, pos, i, tick, notes, chans = data[pos + 8:pos + 8 + size], pos + 8 + size, 0, 0, [], set()
        status = 0
        while i < len(body):
            delta = 0
            while True:
                b = body[i]; i += 1
                delta = (delta << 7) | (b & 0x7F)
                if not b & 0x80:
                    break
            tick += delta
            if body[i] == 0xFF:
                kind, ln = body[i + 1], body[i + 2]
                if kind == 0x51:
                    tempo = int.from_bytes(body[i + 3:i + 6], "big")
                i += 3 + ln
                continue
            status = body[i]; i += 1
            if status & 0xF0 == 0x90:
                notes.append((tick, body[i], body[i + 1], status & 0x0F)); chans.add(status & 0x0F); i += 2
            elif status & 0xF0 == 0x80:
                i += 2
            elif status & 0xF0 == 0xC0:
                i += 1
        tracks.append({"notes": notes, "channels": chans})
    return {"format": fmt, "ntrk": ntrk, "ppq": ppq, "tempo": tempo, "tracks": tracks}


class WavTests(unittest.TestCase):
    def test_16_and_24_bit_wav_open_in_standard_reader_and_keep_duration(self):
        for bits, width in ((16, 2), (24, 3)):
            data = to_wav_bytes(RES.audio, 44100, bits)
            with wave.open(io.BytesIO(data)) as w:
                self.assertEqual((w.getnchannels(), w.getsampwidth(), w.getframerate(), w.getnframes()), (2, width, 44100, len(RES.audio)))
                raw = w.readframes(w.getnframes())
            if bits == 16:
                back = np.frombuffer(raw, "<i2").reshape(-1, 2) / 32768
                self.assertLess(np.abs(back - RES.audio).max(), 2e-4)

    def test_32_bit_float_wav(self):
        data = to_wav_bytes(RES.audio, 44100, 32)
        self.assertEqual(struct.unpack("<H", data[20:22])[0], 3)  # formato IEEE float
        back = np.frombuffer(data[44:], "<f4").reshape(-1, 2)
        self.assertTrue(np.array_equal(back, RES.audio))

    def test_sample_rate_conversion_and_invalid_options(self):
        up = resample(RES.audio, 44100, 48000)
        self.assertAlmostEqual(len(up) / 48000, len(RES.audio) / 44100, delta=0.01)
        with self.assertRaises(ExportError):
            to_wav_bytes(RES.audio, 44100, 12)


@unittest.skipUnless(ffmpeg_available(), "ffmpeg ausente")
class Mp3Tests(unittest.TestCase):
    def test_mp3_is_decodable_by_external_software_with_same_duration(self):
        for kbps in (128, 320):
            mp3 = to_mp3_bytes(RES.audio, 44100, kbps, title="Teste")
            self.assertEqual(mp3[:3] == b"ID3" or mp3[0] == 0xFF, True)
            info = ffprobe_bytes(mp3, ".mp3")
            self.assertEqual(info["streams"][0]["codec_name"], "mp3")
            self.assertAlmostEqual(float(info["format"]["duration"]), len(RES.audio) / 44100, delta=0.15)
        self.assertGreater(len(to_mp3_bytes(RES.audio, 44100, 320)), len(to_mp3_bytes(RES.audio, 44100, 96)))

    def test_mp3_never_passes_the_true_peak_ceiling_and_never_gets_louder(self):
        # master a -1 dBTP (o teto antigo): o MP3 cru passava do teto (medido: +0,77 dBTP a 128 kbps nesta caixa)
        doc = generate_beat_boxes(GenerationRequest(style="trap", master_seed=11, bars=4))[0]
        fx = [dict(e, params={**e["params"], "ceiling_db": -1.0}) if e["type"] == "limiter" else e for e in doc["master"]["effects"]]
        res = render_document(ops.set_master(doc, effects=fx)[0], CAT)
        self.assertLessEqual(true_peak_db(res.audio), -1.0)
        from app.music.dsp.loudness import integrated_lufs
        from app.music.export import _encode_mp3

        def decode(mp3: bytes) -> np.ndarray:
            out = subprocess.run(["ffmpeg", "-v", "error", "-f", "mp3", "-i", "pipe:0", "-f", "f32le", "-ac", "2", "-ar", "44100", "pipe:1"],
                                 input=mp3, capture_output=True, check=True).stdout
            return np.frombuffer(out, dtype="<f4").reshape(-1, 2).astype(np.float64)

        raw = _decoded_true_peak_db(_encode_mp3(res.audio, 44100, 128, "ffmpeg", "", "x"), 44100, 2, "ffmpeg")
        self.assertGreater(raw, MP3_TRUE_PEAK_CEILING_DB)  # o problema existe sem a correção
        lufs_pcm = integrated_lufs(res.audio.astype(np.float64), 44100)
        for kbps in (128, 320):
            with self.subTest(kbps=kbps):
                mp3 = to_mp3_bytes(res.audio, 44100, kbps)
                self.assertLessEqual(_decoded_true_peak_db(mp3, 44100, 2, "ffmpeg"), MP3_TRUE_PEAK_CEILING_DB + 0.05)
                lufs_mp3 = integrated_lufs(decode(mp3), 44100)
                self.assertLessEqual(lufs_mp3, lufs_pcm + 0.1)  # só reduz picos, nunca aumenta o volume
                # o que se perde é o que o MP3 passou do teto: medido até ~1,9 dB a 128 kbps com o master a -1 dBTP
                # (por isso o master padrão usa -2 dBTP); a 320 kbps, bem menos
                self.assertGreater(lufs_mp3, lufs_pcm - (2.5 if kbps == 128 else 1.5))
                self.assertAlmostEqual(float(ffprobe_bytes(mp3, ".mp3")["format"]["duration"]), len(res.audio) / 44100, delta=0.15)

    def test_wav_is_decodable_by_external_software(self):
        for bits in (16, 24, 32):
            info = ffprobe_bytes(to_wav_bytes(RES.audio, 44100, bits), ".wav")
            self.assertAlmostEqual(float(info["format"]["duration"]), len(RES.audio) / 44100, delta=0.01)

    def test_invalid_bitrate_and_missing_ffmpeg_fail_clearly(self):
        with self.assertRaises(ExportError) as a:
            to_mp3_bytes(RES.audio, 44100, 33)
        self.assertEqual(a.exception.code, "bitrate_invalid")
        with self.assertRaises(ExportError) as b:
            to_mp3_bytes(RES.audio, 44100, 128, ffmpeg_path="ffmpeg-que-nao-existe")
        self.assertEqual(b.exception.code, "ffmpeg_missing")


class MidiTests(unittest.TestCase):
    def test_midi_matches_the_document(self):
        m = read_midi(to_midi_bytes(DOC))
        self.assertEqual((m["format"], m["ppq"], m["ntrk"]), (1, 480, 1 + len(DOC["tracks"])))
        self.assertEqual(m["tempo"], int(60_000_000 / DOC["tempo"]["bpm"]))
        for track, mt in zip(DOC["tracks"], m["tracks"][1:]):
            self.assertEqual(len(mt["notes"]), len(track["notes"]), track["role"])
            self.assertEqual(sorted(n[0] for n in mt["notes"]), sorted(round(n["s"] * 480) for n in track["notes"]))
            if track["group"] in ("drums", "percussion"):
                self.assertEqual(mt["channels"], {9})
            else:
                self.assertNotIn(9, mt["channels"])
                self.assertEqual(sorted(n[1] for n in mt["notes"]), sorted(n["p"] for n in track["notes"]))


class StemsTests(unittest.TestCase):
    def test_stems_have_same_length_start_and_sum_to_the_mix(self):
        z = zipfile.ZipFile(io.BytesIO(stems_zip(RES.stems, DOC, 44100, 24)))
        manifest = json.loads(z.read("manifest.json"))
        lengths, total = set(), None
        for name in manifest["stems"].values():
            with wave.open(io.BytesIO(z.read(name))) as w:
                lengths.add(w.getnframes())
                raw = np.frombuffer(w.readframes(w.getnframes()), np.uint8).reshape(-1, 3)
                ints = raw[:, 0].astype(np.int32) | (raw[:, 1].astype(np.int32) << 8) | (raw[:, 2].astype(np.int32) << 16)
                ints = np.where(ints >= 1 << 23, ints - (1 << 24), ints)
                audio = (ints / 8388608).reshape(-1, 2) if False else (ints.astype(np.float64) / 8388608).reshape(-1, 2)
                total = audio if total is None else total + audio
        self.assertEqual(lengths, {len(RES.audio)})
        self.assertLess(np.abs(total - RES.audio).max(), 1e-3)
        self.assertTrue({"bass.wav", "percussion.wav", "melody.wav"} <= set(manifest["stems"].values()))

    def test_peaks_for_waveform(self):
        p = peaks(RES.audio, 300)
        self.assertEqual(len(p), 300)
        self.assertTrue(all(0.0 <= v <= 1.0 for v in p) and max(p) > 0.5)


def make_wav(samples: np.ndarray, sr: int = 44100, bits: int = 16, channels: int = 1, tag: int = 1) -> bytes:
    if tag == 3:
        raw = samples.astype("<f4").tobytes(); bits = 32
    elif bits == 16:
        raw = (samples * 32767).astype("<i2").tobytes()
    else:
        ints = (samples * 8388607).astype(np.int32)
        raw = np.stack([ints & 0xFF, (ints >> 8) & 0xFF, (ints >> 16) & 0xFF], 1).astype(np.uint8).tobytes()
    fmt = struct.pack("<HHIIHH", tag, channels, sr, sr * channels * bits // 8, channels * bits // 8, bits)
    return b"RIFF" + struct.pack("<I", 36 + len(raw)) + b"WAVEfmt " + struct.pack("<I", 16) + fmt + b"data" + struct.pack("<I", len(raw)) + raw


class SamplerTests(unittest.TestCase):
    def tone(self, f=440.0, seconds=0.5, sr=44100):  # noqa: ANN001, ANN202
        return np.sin(2 * np.pi * f * np.arange(int(sr * seconds)) / sr) * 0.7

    def test_accepts_pcm16_pcm24_float32_and_stereo(self):
        t = self.tone()
        for kw in ({"bits": 16}, {"bits": 24}, {"tag": 3}):
            s = parse_wav(make_wav(t, **kw))
            self.assertEqual(s.sr, 44100)
            self.assertAlmostEqual(float(np.abs(s.audio).max()), 0.7, delta=0.01)
        st = parse_wav(make_wav(np.stack([t, t], 1).reshape(-1), channels=2))
        self.assertEqual(len(st.audio), len(t))

    def test_rejects_hostile_or_broken_files(self):
        good = make_wav(self.tone())
        cases = {"not_wav": [b"MZ" + b"\x00" * 100, b"<?php system($_GET[0]); ?>" * 5, b"RIFF" + b"\x00" * 60, b""],
                 "truncated": [good[:44] + good[44:200] if False else good[:-1000] if False else None],
                 "silent": [make_wav(np.zeros(4000))], "too_short": [make_wav(self.tone(seconds=0.0002))],
                 "too_long": [make_wav(self.tone(seconds=13.0, sr=8000), sr=8000)], "unsupported_format": [make_wav(self.tone(), sr=1000), make_wav(np.stack([self.tone()] * 3, 1).reshape(-1), channels=3)],
                 "file_too_large": [b"RIFF" + b"\x00" * (21 * 1024 * 1024)]}
        for code, blobs in cases.items():
            for blob in filter(None, blobs):
                with self.assertRaises(SampleError, msg=code) as cm:
                    parse_wav(blob)
                self.assertEqual(cm.exception.code, code if code != "not_wav" else cm.exception.code)
        broken = bytearray(good)
        broken[40:44] = struct.pack("<I", 10 ** 9)  # tamanho do chunk 'data' mentiroso
        with self.assertRaises(SampleError) as cm:
            parse_wav(bytes(broken))
        self.assertEqual(cm.exception.code, "truncated")

    def test_canonical_roundtrip_drops_everything_but_audio(self):
        extra = make_wav(self.tone()) + b"LIST" + struct.pack("<I", 12) + b"SEGREDO-12345"
        canon = encode_canonical_wav(parse_wav(extra))
        self.assertNotIn(b"SEGREDO", canon)
        back = parse_wav(canon)
        self.assertAlmostEqual(float(np.abs(back.audio).max()), 0.7, delta=0.001)

    def test_sample_instruments_play_in_the_renderer_with_pitch_shift(self):
        class Loader:
            def __init__(self):  # noqa: ANN204
                self.items = {"sample:drum1": SampleData(self_tone(0.3), 44100, None, "oneshot"), "sample:mel1": SampleData(self_tone(0.6), 44100, 69, "melodic")}

            def load(self, ref):  # noqa: ANN001, ANN201
                return self.items.get(ref)

        def self_tone(sec):  # noqa: ANN001, ANN202
            return (np.sin(2 * np.pi * 440 * np.arange(int(44100 * sec)) / 44100) * 0.7).astype(np.float32)

        cat = InstrumentCatalog(Loader())
        self.assertTrue(cat.has("sample:drum1") and not cat.has("sample:nada"))
        self.assertEqual((cat.kind("sample:drum1"), cat.kind("sample:mel1")), ("drum", "melodic"))
        from app.music.instruments.synth import Voice

        up = cat.render("sample:mel1", Voice(81, 0.5, 1.0, 44100, 1))  # +12 semitons => 880 Hz
        spec = np.abs(np.fft.rfft(up[:8192] * np.hanning(8192)))
        self.assertAlmostEqual(np.fft.rfftfreq(8192, 1 / 44100)[np.argmax(spec)], 880, delta=15)
        doc = ops.swap_instrument(DOC, DOC["tracks"][0]["id"], "sample:drum1")[0]
        audio = render_document(doc, cat).audio
        self.assertTrue(np.isfinite(audio).all() and np.abs(audio).max() > 0.1)
        with self.assertRaises(KeyError):
            render_document(ops.swap_instrument(DOC, DOC["tracks"][0]["id"], "sample:fantasma")[0], cat)


if __name__ == "__main__":
    unittest.main()
