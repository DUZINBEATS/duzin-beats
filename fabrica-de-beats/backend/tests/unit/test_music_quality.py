"""Qualidade do áudio e do acabamento musical: clipping, silêncio, equilíbrio de frequências, duração, groove, viradas e dinâmica."""
from __future__ import annotations

import copy
import unittest

import numpy as np

from app.music.analysis import audio_problems, measure
from app.music.document import STYLES, document_hash
from app.music.generation import GenerationRequest, generate_beat_boxes
from app.music.instruments import InstrumentCatalog
from app.music.render import RenderOptions, _swung, render_document

CAT = InstrumentCatalog()
SR = 44100
_BOXES: dict = {}
_AUDIO: dict = {}


def boxes(style: str, seed: int = 2026, bars: int = 8):
    key = (style, seed, bars)
    if key not in _BOXES:
        _BOXES[key] = generate_beat_boxes(GenerationRequest(style=style, master_seed=seed, bars=bars))
    return _BOXES[key]


def audio(doc):  # noqa: ANN001, ANN201
    key = document_hash(doc)
    if key not in _AUDIO:
        _AUDIO[key] = render_document(doc, CAT).audio
    return _AUDIO[key]


class DetectorTests(unittest.TestCase):
    """O detector precisa ENXERGAR cada defeito (senão os testes de qualidade não provam nada)."""

    def test_detects_each_failure_mode(self):
        t = np.arange(SR * 4) / SR
        good = np.stack([np.sin(2 * np.pi * 220 * t) * 0.3 + np.sin(2 * np.pi * 3000 * t) * 0.15] * 2, 1).astype(np.float32)
        self.assertEqual(audio_problems(good, SR, 4.0), [])
        self.assertIn("clipping", audio_problems(np.clip(good * 6, -1, 1), SR, 4.0))
        self.assertIn("silence", audio_problems(np.zeros_like(good), SR, 4.0))
        self.assertIn("silence", audio_problems(np.concatenate([good[: SR // 2], np.zeros((SR * 3, 2), np.float32)]), SR, 4.0))
        self.assertIn("duration", audio_problems(good, SR, 5.0))
        bad = good.copy(); bad[100, 0] = np.nan
        self.assertIn("nan", audio_problems(bad, SR, 4.0))
        sub = np.stack([np.sin(2 * np.pi * 45 * t) * 0.5] * 2, 1).astype(np.float32)
        self.assertIn("low_heavy", audio_problems(sub, SR, 4.0))
        self.assertIn("no_highs", audio_problems(sub, SR, 4.0))
        self.assertAlmostEqual(measure(sub, SR)["power_share_low_mid_high"][0], 1.0, places=2)


class QualityGateTests(unittest.TestCase):
    def test_every_box_of_every_style_passes_the_quality_gate(self):
        lows = []
        for style in STYLES:
            for d in boxes(style):
                a = audio(d)
                expected = d["length_bars"] * 4 * 60 / d["tempo"]["bpm"]
                self.assertEqual(audio_problems(a, SR, expected), [], f"{style} caixa {d['meta']['slot']}")
                m = measure(a, SR)
                low, mid, high = m["power_share_low_mid_high"]
                lows.append(low)
                self.assertLessEqual(m["peak_dbfs"], -0.1, style)
                self.assertGreater(m["rms_dbfs"], -22, f"{style}: muito baixo")
                self.assertLess(m["rms_dbfs"], -9, f"{style}: muito alto")
                self.assertLess(low, 0.90, f"{style} caixa {d['meta']['slot']}: graves demais ({low})")
                self.assertGreater(mid + high, 0.09, f"{style} caixa {d['meta']['slot']}: faltam médios/agudos")
                self.assertGreater(m["onsets"], 20, style)
                self.assertLess(m["silence_ratio"], 0.02, style)
        self.assertLess(float(np.mean(lows)), 0.82, "média de graves acima do aceitável")

    def test_loop_is_seamless_tail_is_folded(self):
        d = boxes("trap")[0]
        a = audio(d)
        self.assertEqual(len(a), round(d["length_bars"] * 4 * 60 / d["tempo"]["bpm"] * SR))
        # a dobra da cauda é medida sem o limitador (ele sobe o volume inteiro e mudaria a escala absoluta da borda)
        raw = copy.deepcopy(d)
        raw["master"]["effects"] = [{**e, "bypass": True} if e["type"] == "limiter" else e for e in raw["master"]["effects"]]
        b = audio(raw)
        edge = np.abs(b[:8]).max(), np.abs(b[-8:]).max()
        self.assertLess(max(edge), 0.35, "emenda do loop com salto brusco (clique)")
        # com o limitador o salto da emenda cresce no máximo o ganho estático (o limitador só reduz a partir dele)
        gain = render_document(d, CAT).gain_applied
        self.assertLessEqual(float(np.abs(a[0] - a[-1]).max()), float(np.abs(b[0] - b[-1]).max()) * gain + 0.01)


class FinishingTests(unittest.TestCase):
    def test_humanization_is_subtle_deterministic_and_grows_with_the_profile(self):
        def drift(doc):  # noqa: ANN001, ANN202
            vals = [abs(n["s"] * 4 - round(n["s"] * 4)) / 4 for t in doc["tracks"] if t["role"] in ("hat", "melody", "bass") for n in t["notes"]]
            return float(np.mean(vals))

        for style in ("funk", "trap", "sertanejo"):
            ref, com, cre, exp = boxes(style)
            self.assertLess(drift(com), drift(exp), style)
            for d in (ref, com, cre, exp):
                self.assertGreater(drift(d), 0.0005, "sem humanização")
                self.assertLess(drift(d), 0.06, "humanização exagerada (notas fora de tempo)")
        again = generate_beat_boxes(GenerationRequest(style="trap", master_seed=2026, bars=8))
        self.assertEqual([document_hash(x) for x in again], [document_hash(x) for x in boxes("trap")])

    def test_velocities_vary_instead_of_machine_gun(self):
        for d in boxes("funk"):
            hat = next(t for t in d["tracks"] if t["role"] == "hat")
            self.assertGreater(len({n["v"] for n in hat["notes"]}), 4)

    def test_swing_depends_on_style_and_profile_and_moves_offbeats(self):
        ref, com, cre, exp = boxes("pagode")
        self.assertGreater(ref["tempo"]["swing"], 0.05)
        self.assertLess(com["tempo"]["swing"], ref["tempo"]["swing"])
        self.assertGreater(exp["tempo"]["swing"], cre["tempo"]["swing"])
        self.assertEqual(_swung(1.0, 0.1), 1.0)  # tempo forte não muda
        self.assertGreater(_swung(0.25, 0.1), 0.25)  # contratempo de semicolcheia atrasa
        self.assertGreater(_swung(0.253, 0.1), 0.253)  # mesmo humanizado
        self.assertEqual(_swung(0.125, 0.1), 0.125)  # 32avos (rolls) não sofrem swing

    def test_turnaround_in_the_last_bar_and_dynamic_sections(self):
        for style in ("funk", "trap", "drill", "sertanejo"):
            for d in boxes(style):
                start = (d["length_bars"] - 1) * 4.0
                kick = next(t for t in d["tracks"] if t["role"] == "kick")
                assert not [n for n in kick["notes"] if start + 2.2 <= n["s"] < start + 4.0], f"{style}: bumbo deveria sair na virada"
                fill = next(t for t in d["tracks"] if t["role"] in ("snare", "clap"))
                roll = sorted((n for n in fill["notes"] if start + 1.9 <= n["s"] < start + 4.0), key=lambda n: n["s"])
                self.assertGreaterEqual(len(roll), 8, style)
                self.assertGreater(roll[-1]["v"], roll[0]["v"] + 30, "o rolo precisa crescer")
        d = boxes("pagode")[0]
        tanta = next(t for t in d["tracks"] if t["role"] == "tanta")
        self.assertGreaterEqual(len([n for n in tanta["notes"] if n["s"] >= 30]), 8)
        for d in boxes("trap"):
            hat = next(t for t in d["tracks"] if t["role"] == "hat")
            intro = [n["v"] for n in hat["notes"] if n["s"] < 8]
            body = [n["v"] for n in hat["notes"] if 8 <= n["s"] < 28]
            self.assertLess(np.mean(intro), np.mean(body), "introdução deveria ser mais contida que o corpo")

    def test_four_boxes_remain_distinct_after_finishing(self):
        for style in STYLES:
            self.assertEqual(len({document_hash(d) for d in boxes(style)}), 4)
            self.assertEqual(len({audio(d).tobytes().__hash__() for d in boxes(style)}), 4)


if __name__ == "__main__":
    unittest.main()
