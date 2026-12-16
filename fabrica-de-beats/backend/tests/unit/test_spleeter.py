"""Spleeter 4 stems em NumPy: leitor do checkpoint, operações da rede, STFT/ISTFT, detecção de voz e escolha do separador.

Os testes de operação comparam com implementações diretas (laços explícitos) e com a propriedade de adjunta
(a convolução transposta do TensorFlow é o gradiente da convolução "same"). O teste com os pesos REAIS só roda
quando eles estão instalados (`flask --app run prepare-models`) e é pulado, dizendo isso, quando não estão.
"""
from __future__ import annotations

import os
import struct
import tempfile
import unittest
from pathlib import Path

import numpy as np

from app.music.refengine import spleeter as sp
from app.music.refengine.pitched import OTHER_BAR_DB, melodic_layers, vocal_profile
from app.music.refengine.rhythm import Grid
from app.music.refengine.separation import DSP_NO_WEIGHTS, DspSeparator, SpleeterSeparator, get_separator, spleeter_weights

RNG = np.random.default_rng(7)


# ------------------------------------------------------------------ tabela do TensorFlow mínima (para o leitor)
def _varint(n: int) -> bytes:
    out = bytearray()
    while True:
        b = n & 0x7F
        n >>= 7
        out.append(b | (0x80 if n else 0))
        if not n:
            return bytes(out)


def _block(entries: list[tuple[bytes, bytes]]) -> bytes:
    body = b"".join(_varint(0) + _varint(len(k)) + _varint(len(v)) + k + v for k, v in entries)
    return body + struct.pack("<I", 0) + struct.pack("<I", 1)  # 1 ponto de reinício (offset 0)


def _bundle_entry(shape: tuple[int, ...], offset: int, size: int) -> bytes:
    dims = b"".join(b"\x12" + _varint(len(d)) + d for d in (b"\x08" + _varint(n) for n in shape))
    return b"\x08\x01" + b"\x12" + _varint(len(dims)) + dims + b"\x20" + _varint(offset) + b"\x28" + _varint(size)


def tiny_index(tensors: dict[str, tuple[tuple[int, ...], int, int]]) -> bytes:
    data = _block([(b"", b"header")] + [(k.encode(), _bundle_entry(*v)) for k, v in sorted(tensors.items())])
    out = data + b"\x00" + b"\x00" * 4  # trailer: sem compressão + CRC (não conferido)
    index = _block([(b"\xff", _varint(0) + _varint(len(data)))])
    idx_off = len(out)
    out += index + b"\x00" + b"\x00" * 4
    footer = _varint(0) + _varint(0) + _varint(idx_off) + _varint(len(index))
    return out + footer + b"\x00" * (40 - len(footer)) + struct.pack("<Q", 0xDB4775248B80FB57)


# ------------------------------------------------------------------ referências diretas
def naive_conv_same_s2(x: np.ndarray, w: np.ndarray) -> np.ndarray:
    h, wd, _ = x.shape
    xp = np.pad(x, ((1, 2), (1, 2), (0, 0)))
    out = np.zeros((h // 2, wd // 2, w.shape[3]))
    for i in range(h // 2):
        for j in range(wd // 2):
            out[i, j] = np.einsum("abc,abcd->d", xp[2 * i:2 * i + 5, 2 * j:2 * j + 5], w)
    return out


def naive_dilated_out(x: np.ndarray, w: np.ndarray, b: np.ndarray) -> np.ndarray:
    h, wd, _ = x.shape
    xp = np.pad(x[:, :, 0], 3)
    out = np.zeros((h, wd, 2))
    for i in range(h):
        for j in range(wd):
            for ky in range(4):
                for kx in range(4):
                    out[i, j] += xp[i + 2 * ky, j + 2 * kx] * w[ky, kx, 0]
    return 1 / (1 + np.exp(-(out + b)))


class FakeModel:
    """Rede de mentira: devolve a magnitude para `winner` e zero para os outros (máscara ~1 para ele)."""

    def __init__(self, weights: dict[str, float]) -> None:
        self.weights = weights

    def unet(self, inst: str, mag: np.ndarray) -> np.ndarray:
        return (mag * self.weights.get(inst, 0.0)).astype(np.float32)


def grid(bars: int, bpm: float = 120.0) -> Grid:
    spb = 60.0 / bpm
    return Grid(beats=np.arange(bars * 4 + 8) * spb, origin=0, bpm=bpm, bars=bars)


class CheckpointReaderTests(unittest.TestCase):
    def test_reads_names_shapes_offsets(self) -> None:
        idx = tiny_index({"conv2d/kernel": ((5, 5, 2, 16), 0, 3200), "conv2d/bias": ((16,), 3200, 64)})
        t = sp.read_checkpoint_index(idx)
        self.assertEqual(t["conv2d/kernel"]["shape"], [5, 5, 2, 16])
        self.assertEqual((t["conv2d/bias"]["offset"], t["conv2d/bias"]["size"], t["conv2d/bias"]["dtype"]), (3200, 64, 1))

    def test_rejects_non_tensorflow_table(self) -> None:
        with self.assertRaises(sp.SpleeterError):
            sp.read_checkpoint_index(b"\x00" * 100)

    def test_conversion_refuses_missing_or_wrong_shapes(self) -> None:
        with tempfile.TemporaryDirectory() as d:
            data = Path(d) / "data"
            data.write_bytes(b"\x00" * 3264)
            idx = tiny_index({"conv2d/kernel": ((5, 5, 2, 8), 0, 1600)})  # forma errada (8 filtros, o certo é 16)
            with self.assertRaisesRegex(sp.SpleeterError, "conv2d/kernel"):
                sp.convert_checkpoint(idx, data, Path(d) / "out.npz")
            self.assertFalse((Path(d) / "out.npz").exists())

    def test_snappy_literal_and_overlapping_copy(self) -> None:
        # "abcd" literal + cópia de 8 bytes com deslocamento 4 (sobreposta) = "abcdabcdabcd"
        raw = _varint(12) + bytes([(4 - 1) << 2]) + b"abcd" + bytes([((8 - 4) << 2) | 1, 4])
        self.assertEqual(sp._snappy_decompress(raw), b"abcdabcdabcd")


class NetworkOpsTests(unittest.TestCase):
    def test_conv_matches_tensorflow_same_padding(self) -> None:
        x = RNG.standard_normal((8, 12, 3)).astype(np.float32)
        w = RNG.standard_normal((5, 5, 3, 4)).astype(np.float32)
        b = RNG.standard_normal(4).astype(np.float32)
        got = sp._conv_s2(x, w, b, rows_per_step=3)
        np.testing.assert_allclose(got, naive_conv_same_s2(x, w) + b, rtol=1e-4, atol=1e-4)

    def test_transposed_conv_is_adjoint_of_conv(self) -> None:
        x = RNG.standard_normal((8, 12, 3)).astype(np.float32)
        y = RNG.standard_normal((4, 6, 4)).astype(np.float32)
        w = RNG.standard_normal((5, 5, 3, 4)).astype(np.float32)
        lhs = float(np.sum(sp._conv_s2(x, w, np.zeros(4, np.float32)) * y))
        rhs = float(np.sum(x * sp._deconv_s2(y, w, np.zeros(3, np.float32))))
        self.assertAlmostEqual(lhs, rhs, delta=1e-3 * abs(lhs) + 1e-3)
        self.assertEqual(sp._deconv_s2(y, w, np.zeros(3, np.float32)).shape, (8, 12, 3))

    def test_dilated_output_layer(self) -> None:
        x = RNG.standard_normal((6, 7, 1)).astype(np.float32)
        w = RNG.standard_normal((4, 4, 1, 2)).astype(np.float32)
        b = RNG.standard_normal(2).astype(np.float32)
        np.testing.assert_allclose(sp._out_conv(x, w, b), naive_dilated_out(x, w, b), rtol=1e-4, atol=1e-5)

    def test_unet_shapes_with_random_weights(self) -> None:
        m = sp.SpleeterModel.__new__(sp.SpleeterModel)
        w: dict[str, np.ndarray] = {}
        cin = 2
        for k, c in enumerate(sp.ENC_FILTERS):
            w[f"vocals/conv{k}/w"] = (RNG.standard_normal((5, 5, cin, c)) * 0.05).astype(np.float32)
            w[f"vocals/conv{k}/b"] = np.zeros(c, np.float32)
            cin = c
        for k, (o, i) in enumerate(zip((256, 128, 64, 32, 16, 1), (512, 512, 256, 128, 64, 32))):
            w[f"vocals/deconv{k}/w"] = (RNG.standard_normal((5, 5, o, i)) * 0.05).astype(np.float32)
            w[f"vocals/deconv{k}/b"] = np.zeros(o, np.float32)
        for k, c in enumerate((*sp.ENC_FILTERS, 256, 128, 64, 32, 16, 1)):
            w[f"vocals/bn{k}/scale"], w[f"vocals/bn{k}/shift"] = np.ones(c, np.float32), np.zeros(c, np.float32)
        w["vocals/out/w"], w["vocals/out/b"] = (RNG.standard_normal((4, 4, 1, 2)) * 0.1).astype(np.float32), np.zeros(2, np.float32)
        m.w = w
        mag = np.abs(RNG.standard_normal((64, 128, 2))).astype(np.float32)
        out = m.unet("vocals", mag)
        self.assertEqual(out.shape, mag.shape)
        self.assertTrue(np.all(out >= 0) and np.all(out <= mag + 1e-6))  # sigmoide x entrada


class SeparationStreamTests(unittest.TestCase):
    def setUp(self) -> None:
        t = np.arange(int(2.5 * sp.SAMPLE_RATE)) / sp.SAMPLE_RATE
        left = 0.4 * np.sin(2 * np.pi * 220 * t) + 0.2 * np.sin(2 * np.pi * 3000 * t)
        right = 0.3 * np.sin(2 * np.pi * 330 * t + 0.5)
        fade = np.minimum(1.0, np.minimum(t, t[-1] - t) / 0.1)  # sem degrau nas pontas (um degrau tem energia acima de 16,5 kHz)
        self.x = (np.stack([left, right]) * fade).astype(np.float32)  # tudo abaixo de 16,5 kHz (faixa que a rede vê)

    def test_identity_mask_reconstructs_the_input(self) -> None:
        out = sp.separate(self.x, FakeModel({"vocals": 1.0}), keep=("vocals",))
        self.assertEqual(out["vocals"].shape, (self.x.shape[1], 2))
        np.testing.assert_allclose(out["vocals"].T, self.x, atol=2e-4)

    def test_stems_sum_to_the_mix_and_mono_option(self) -> None:
        out = sp.separate(self.x, FakeModel({"vocals": 1.0, "drums": 0.5, "bass": 0.5, "other": 1.0}), mono=("drums",))
        self.assertEqual(out["drums"].ndim, 1)
        stereo_sum = out["vocals"] + out["bass"] + out["other"]
        mixed_drums = out["drums"]
        # drums em mono = média dos canais da estimativa de bateria: a soma dos 4 stems reproduz a média dos canais
        np.testing.assert_allclose(stereo_sum.mean(axis=1) + mixed_drums, self.x.mean(axis=0), atol=3e-4)

    def test_rejects_mono_input(self) -> None:
        with self.assertRaises(sp.SpleeterError):
            sp.separate(self.x[0], FakeModel({}))


class VocalPresenceTests(unittest.TestCase):
    def setUp(self) -> None:
        self.g = grid(16)
        n = int(self.g.time(16 * 4) * 22050) + 2205
        rng = np.random.default_rng(1)
        self.mix = (0.2 * rng.standard_normal(n)).astype(np.float32)

    def test_without_separation_presence_is_unknown(self) -> None:
        self.assertEqual(vocal_profile(None, self.g, self.mix), {"present": None, "separated": False})

    def test_leakage_in_an_instrumental_is_not_a_voice(self) -> None:
        leak = self.mix * 10 ** (-40 / 20)  # vazamento a -40 dB da música em TODOS os compassos
        v = vocal_profile(leak, self.g, self.mix)
        self.assertFalse(v["present"])
        self.assertEqual(v["bars_active"], [])

    def test_real_voice_in_some_bars(self) -> None:
        voc = np.zeros_like(self.mix)
        a, b = int(self.g.time(4 * 4) * 22050), int(self.g.time(12 * 4) * 22050)
        voc[a:b] = self.mix[a:b] * 0.5  # -6 dB da música nos compassos 4 a 11
        v = vocal_profile(voc, self.g, self.mix)
        self.assertTrue(v["present"])
        self.assertEqual(v["bars_active"], list(range(4, 12)))
        self.assertAlmostEqual(v["level_db_vs_mix"], -6.0, delta=0.5)

    def test_one_isolated_bar_is_not_enough(self) -> None:
        voc = np.zeros_like(self.mix)
        a, b = int(self.g.time(4 * 4) * 22050), int(self.g.time(5 * 4) * 22050)
        voc[a:b] = self.mix[a:b]
        self.assertFalse(vocal_profile(voc, self.g, self.mix)["present"])


class OneNotePerBeat:
    """Transcritor de teste: uma nota (Lá 4) em cada tempo da grade, onde quer que haja sinal."""

    name = "fake"

    def __init__(self, g: Grid) -> None:
        self.g = g

    def notes(self, x, fmin, fmax, polyphonic):  # noqa: ANN001, ANN201
        t = self.g.time(np.arange(self.g.bars * 4, dtype=float))
        return [(float(a), float(a) + 0.2, 69, 0.8) for a in t]


class MelodicPresenceTests(unittest.TestCase):
    """O stem "outros" do modelo decide em que compassos há instrumento melódico (faixa só de bateria e baixo)."""

    def setUp(self) -> None:
        self.g = grid(16)
        n = int(self.g.time(16 * 4) * 22050) + 2205
        self.mix = (0.2 * np.random.default_rng(2).standard_normal(n)).astype(np.float32)
        self.tr = OneNotePerBeat(self.g)

    def test_without_gate_nothing_is_filtered(self) -> None:
        r = melodic_layers(self.mix, self.g, self.tr)
        self.assertTrue(r["present"])
        self.assertEqual(r["presence"], {"gated": False})

    def test_leakage_only_is_not_a_melody(self) -> None:
        leak = self.mix * 10 ** (-40 / 20)  # "outros" do modelo a -40 dB da música em todos os compassos
        r = melodic_layers(self.mix, self.g, self.tr, gate=leak, mix=self.mix)
        self.assertFalse(r["present"])
        self.assertEqual((r["melody"], r["harmony"]), ([], []))
        self.assertEqual(r["presence"]["bars_active"], 0)

    def test_notes_only_in_bars_where_the_instrument_plays(self) -> None:
        other = self.mix * 10 ** (-40 / 20)
        a, b = int(self.g.time(4 * 4) * 22050), int(self.g.time(8 * 4) * 22050)
        other[a:b] = self.mix[a:b] * 10 ** ((OTHER_BAR_DB + 6) / 20)  # compassos 4 a 7 acima do limiar
        r = melodic_layers(self.mix, self.g, self.tr, gate=other, mix=self.mix)
        self.assertTrue(r["present"])
        self.assertEqual(sorted({n[0] for n in r["melody"] + r["harmony"]}), [4, 5, 6, 7])
        self.assertEqual(r["presence"]["bars_active"], 4)


class SelectionTests(unittest.TestCase):
    def test_auto_without_weights_falls_back_to_dsp_and_says_why(self) -> None:
        with tempfile.TemporaryDirectory() as d:
            sep = get_separator("auto", models_dir=d)
            self.assertIsInstance(sep, DspSeparator)
            self.assertEqual(sep.warning, DSP_NO_WEIGHTS)
            with self.assertRaisesRegex(RuntimeError, "prepare-models"):
                get_separator("spleeter", models_dir=d)

    def test_auto_with_weights_uses_spleeter(self) -> None:
        with tempfile.TemporaryDirectory() as d:
            spleeter_weights(d).write_bytes(b"x")
            self.assertIsInstance(get_separator("auto", models_dir=d), SpleeterSeparator)
            self.assertIsInstance(get_separator("dsp", models_dir=d), DspSeparator)
            with self.assertRaises(ValueError):
                get_separator("outro", models_dir=d)


WEIGHTS = spleeter_weights(os.getenv("MODELS_DIR") or None)


@unittest.skipUnless(WEIGHTS.is_file(), f"pesos do Spleeter não instalados em {WEIGHTS} (flask --app run prepare-models)")
class RealWeightsTests(unittest.TestCase):
    def test_instrumental_has_no_voice_and_stems_rebuild_the_mix(self) -> None:
        from app.music.generation import GenerationRequest, generate_beat_boxes
        from app.music.instruments import InstrumentCatalog
        from app.music.refengine.analyze import analyze_stereo
        from app.music.render import RenderOptions, render_document

        doc = generate_beat_boxes(GenerationRequest(style="trap", tonic="A", mode="minor", bars=8, master_seed=11))[0]
        mix = render_document(doc, InstrumentCatalog(), RenderOptions(fold_tail=False)).audio.T.astype(np.float32)
        out = sp.separate(mix, sp.load_model(WEIGHTS))
        e = lambda a: float(np.sum(a.astype(np.float64) ** 2))  # noqa: E731
        self.assertLess(10 * np.log10(e(out["vocals"]) / e(mix.T)), -30.0)
        inst = out["drums"] + out["bass"] + out["other"]
        self.assertGreater(10 * np.log10(e(mix.T) / e(mix.T - inst)), 15.0)
        a = analyze_stereo(mix, SpleeterSeparator(WEIGHTS))
        self.assertEqual(a["engine"]["separation"]["method"], "spleeter:4stems")
        self.assertFalse(a["vocals"]["present"])
        self.assertTrue(a["vocals"]["separated"])
        self.assertEqual(a["engine"]["separation"]["melodic_source"], "hpss(mix - vocals)")
        self.assertTrue(a["melody"]["present"])  # o trap tem melodia e harmonia: a regra de presença não pode apagá-las
        self.assertTrue(a["melody"]["presence"]["gated"])


if __name__ == "__main__":
    unittest.main()
