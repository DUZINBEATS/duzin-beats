"""Motor musical: documento, geração das quatro caixas, independência, edição, bancada, DSP e renderização REAIS."""
from __future__ import annotations

import copy
import unittest

import numpy as np

from app.music import combine, ops, theory
from app.music.analysis import measure
from app.music.document import GROUPS, LIMITS, STYLES, DocumentError, document_hash, notes_hash, validate_document
from app.music.generation import GenerationError, GenerationRequest, generate_beat_boxes, regenerate_track
from app.music.instruments import BUILTIN, KITS, InstrumentCatalog
from app.music.instruments.synth import Voice
from app.music.dsp.effects import FxContext, apply_chain
from app.music.dsp.loudness import MAX_MEAN_GR_DB, finalize_master, integrated_lufs, true_peak_db
from app.music.fx_specs import EFFECT_SPECS, MASTER_CEILING_DBTP, MASTER_ONLY, MASTER_TARGET_LUFS, default_params
from app.music.render import RenderOptions, render_document

SEED = 777
CATALOG = InstrumentCatalog()
_CACHE: dict = {}
_RENDER_CACHE: dict = {}


def cached_render(doc):  # noqa: ANN001, ANN202
    key = document_hash(doc)
    if key not in _RENDER_CACHE:
        _RENDER_CACHE[key] = render_document(doc, CATALOG)
    return _RENDER_CACHE[key]


def boxes(style="funk", seed=SEED, **kw):
    key = (style, seed, repr(sorted(kw.items())))
    if key not in _CACHE:
        _CACHE[key] = generate_beat_boxes(GenerationRequest(style=style, master_seed=seed, **kw))
    return copy.deepcopy(_CACHE[key])


def tiny_doc(**over):
    base = {"schema": "fb.beatbox/1", "meta": {"style": "funk", "profile": "reference", "seed": 1}, "tempo": {"bpm": 120}, "key": {"tonic": "A", "mode": "minor"}, "length_bars": 2,
            "tracks": [{"id": "trk_aaaa01", "name": "Kick", "role": "kick", "group": "drums", "instrument": {"ref": "builtin:kick.punch"}, "notes": [{"s": 0, "d": 0.25, "p": 36, "v": 110}, {"s": 4, "d": 0.25, "p": 36, "v": 100}]},
                       {"id": "trk_bbbb02", "name": "Baixo", "role": "bass", "group": "bass", "instrument": {"ref": "builtin:bass.electric"}, "notes": [{"s": 0, "d": 2, "p": 33, "v": 100}]}]}
    base.update(over)
    return validate_document(base)


class DocumentTests(unittest.TestCase):
    def test_valid_document_is_normalized_and_hash_is_stable(self):
        doc = tiny_doc()
        self.assertEqual(doc, validate_document(doc))
        self.assertEqual(document_hash(doc), document_hash(copy.deepcopy(doc)))
        self.assertEqual(doc["tracks"][0]["mixer"], {"volume_db": 0.0, "pan": 0.0, "mute": False, "solo": False})

    def test_invalid_documents_are_rejected_with_codes(self):
        def bad(mutate):  # noqa: ANN001, ANN202
            d = copy.deepcopy(tiny_doc())
            mutate(d)
            with self.assertRaises(DocumentError):
                validate_document(d)

        bad(lambda d: d["tempo"].update(bpm=10))
        bad(lambda d: d["tempo"].update(bpm=float("nan")))
        bad(lambda d: d.update(schema="fb.beatbox/9"))
        bad(lambda d: d.update(extra="x"))
        bad(lambda d: d["meta"].update(style="reggae"))
        bad(lambda d: d["tracks"][0]["notes"].append({"s": 99, "d": 1, "p": 36, "v": 100}))
        bad(lambda d: d["tracks"][0]["notes"].append({"s": 0, "d": 1, "p": 200, "v": 100}))
        bad(lambda d: d["tracks"][0]["notes"].append({"s": 0, "d": 1, "p": 36, "v": 0}))
        bad(lambda d: d["tracks"][1].update(id=d["tracks"][0]["id"]))
        bad(lambda d: d["tracks"][0]["instrument"].update(ref="http://evil.example/x.wav"))
        bad(lambda d: d["tracks"][0]["instrument"].update(ref="builtin:../../etc/passwd"))
        bad(lambda d: d["tracks"][0].update(group="bass"))
        bad(lambda d: d["tracks"][0]["effects"].append({"type": "plugin_dll", "params": {}}))
        bad(lambda d: d["tracks"][0]["effects"].append({"type": "gain", "params": {"db": 999}}))
        bad(lambda d: d["tracks"][0]["mixer"].update(pan=3))
        bad(lambda d: d["tracks"].clear())
        bad(lambda d: d["tracks"][0].update(notes=[{"s": 0, "d": 1, "p": 36, "v": 90}] * (LIMITS["notes_per_track"] + 1)))  # teto subiu de 4000 para 8000 (músicas inteiras)

    def test_note_hash_ignores_mixer_but_not_notes(self):
        a = tiny_doc()
        b = copy.deepcopy(a)
        b["tracks"][0]["mixer"]["volume_db"] = -6.0
        self.assertEqual(notes_hash(a), notes_hash(validate_document(b)))
        b["tracks"][0]["notes"][0]["p"] = 37
        self.assertNotEqual(notes_hash(a), notes_hash(validate_document(b)))


class FourBoxTests(unittest.TestCase):
    def test_every_style_returns_exactly_four_independent_valid_boxes(self):
        for style in STYLES:
            with self.subTest(style=style):
                docs = boxes(style)
                self.assertEqual(len(docs), 4)
                self.assertEqual([d["meta"]["slot"] for d in docs], [1, 2, 3, 4])
                self.assertEqual([d["meta"]["profile"] for d in docs], ["reference", "commercial", "creative", "experimental"])
                self.assertEqual(len({d["meta"]["seed"] for d in docs}), 4)
                self.assertEqual(len({notes_hash(d) for d in docs}), 4)
                ids = [t["id"] for d in docs for t in d["tracks"]]
                self.assertEqual(len(ids), len(set(ids)), "ids de faixa repetidos entre caixas")
                for d in docs:
                    validate_document(d)
                    self.assertGreaterEqual(len(d["tracks"]), 4)
                    self.assertGreaterEqual(sum(len(t["notes"]) for t in d["tracks"]), 100)
                    self.assertEqual(d["meta"]["style"], style)
                    self.assertEqual(d["meta"]["master_seed"], SEED)
                # nenhuma lista de notas é compartilhada por referência entre caixas
                self.assertEqual(len({id(t["notes"]) for d in docs for t in d["tracks"]}), len(ids))

    def test_audio_of_the_four_boxes_is_different(self):
        docs = boxes("trap")
        audios = [cached_render(d).audio for d in docs]
        for i in range(4):
            for j in range(i + 1, 4):
                self.assertFalse(np.array_equal(audios[i][: 44100 * 8], audios[j][: 44100 * 8]), f"caixas {i + 1} e {j + 1} têm o mesmo áudio")
        self.assertEqual(len({a.tobytes().__hash__() for a in audios}), 4)

    def test_generation_is_reproducible_by_seed(self):
        a = generate_beat_boxes(GenerationRequest(style="drill", master_seed=42))
        b = generate_beat_boxes(GenerationRequest(style="drill", master_seed=42))
        c = generate_beat_boxes(GenerationRequest(style="drill", master_seed=43))
        self.assertEqual([document_hash(d) for d in a], [document_hash(d) for d in b])
        self.assertNotEqual([notes_hash(d) for d in a], [notes_hash(d) for d in c])

    def test_user_parameters_are_respected(self):
        docs = boxes("funk", bpm=131, tonic="D", mode="minor", bars=4)
        self.assertEqual({d["tempo"]["bpm"] for d in docs}, {131.0})
        self.assertEqual({(d["key"]["tonic"], d["key"]["mode"]) for d in docs}, {("D", "minor")})
        self.assertEqual({d["length_bars"] for d in docs}, {4})
        free = boxes("funk")
        self.assertGreater(len({d["tempo"]["bpm"] for d in free}), 1)  # sem BPM fixo, cada caixa tem o seu

    def test_instruments_kits_and_overrides(self):
        docs = boxes("trap", kit="builtin:kit.trap_dark", instruments={"bass": "builtin:bass.808"})
        for d in docs:
            by_role = {t["role"]: t["instrument"]["ref"] for t in d["tracks"]}
            self.assertEqual(by_role["bass"], "builtin:bass.808")
            self.assertEqual(by_role["kick"], KITS["builtin:kit.trap_dark"]["pieces"]["kick"])
            self.assertEqual(d["meta"]["kit"], "builtin:kit.trap_dark")
        timbres = {next(t for t in d["tracks"] if t["role"] == "melody")["instrument"]["ref"] for d in boxes("trap")}
        self.assertGreater(len(timbres), 1)  # perfis diferentes, timbres diferentes

    def test_invalid_requests_fail_loudly(self):
        for kw, code in (({"style": "reggae"}, "style_unknown"), ({"style": "funk", "bpm": 5}, "bpm_invalid"), ({"style": "funk", "bars": 99}, "bars_invalid"),
                         ({"style": "funk", "tonic": "H"}, "tonic_invalid"), ({"style": "funk", "mode": "lydian9"}, "mode_invalid"), ({"style": "funk", "kit": "builtin:kit.nada"}, "kit_unknown")):
            with self.assertRaises(GenerationError) as cm:
                generate_beat_boxes(GenerationRequest(**kw))
            self.assertEqual(cm.exception.code, code)

    def test_style_signatures(self):
        roles = lambda style: {t["role"] for d in boxes(style) for t in d["tracks"]}  # noqa: E731
        self.assertTrue({"tambor", "kick", "bass", "melody"} <= roles("funk"))
        self.assertTrue({"pandeiro", "tanta", "surdo", "recoreco", "cavaquinho", "violao"} <= roles("pagode"))
        self.assertTrue({"violao", "guitarra", "sanfona", "teclado"} <= roles("sertanejo"))
        self.assertTrue(any(n.get("sl") for d in boxes("drill") for t in d["tracks"] if t["role"] == "bass" for n in t["notes"]), "drill sem slides de 808")
        for d in boxes("trap"):
            hats = next(t for t in d["tracks"] if t["role"] == "hat")
            self.assertGreater(len(hats["notes"]), 40)

    def test_musical_validity_notes_in_key_and_in_range(self):
        for style in STYLES:
            for d in boxes(style):
                pc = theory.tonic_to_pc(d["key"]["tonic"])
                allowed = {(pc + s) % 12 for m in ("major", "minor", "harmonic_minor", "phrygian", "dorian") for s in theory.SCALES[m]}
                length = d["length_bars"] * 4
                for t in d["tracks"]:
                    for n in t["notes"]:
                        self.assertLess(n["s"] + 0.0001, length)
                        if t["group"] == "melody":
                            self.assertIn(n["p"] % 12, allowed, f"{style}/{t['role']}: nota fora da tonalidade")
                bass = next(t for t in d["tracks"] if t["role"] == "bass")
                roots = {c["root"] % 12 for c in d["meta"]["progression"]}
                fifths = {(r + 7) % 12 for r in roots}
                thirds = {(r + i) % 12 for r in roots for i in (3, 4)}
                self.assertGreater(sum(n["p"] % 12 in roots | fifths | thirds for n in bass["notes"]) / len(bass["notes"]), 0.85)

    def test_eight_bar_boxes_have_an_intro_without_melody(self):
        for d in boxes("funk"):
            mel = next(t for t in d["tracks"] if t["role"] == "melody")
            self.assertTrue(all(n["s"] >= 7.9 for n in mel["notes"]))  # entra no compasso 3 (com humanização de milissegundos)
            self.assertEqual([p["name"] for p in d["parts"]], ["Intro", "Corpo", "Final"])


class IndependenceAndEditingTests(unittest.TestCase):
    def setUp(self):
        self.docs = boxes("funk")
        self.before = [document_hash(d) for d in self.docs]

    def test_editing_one_box_never_touches_the_others_or_the_original(self):
        d1 = self.docs[0]
        edited, op = ops.set_bpm(d1, 99)
        self.assertEqual(edited["tempo"]["bpm"], 99)
        self.assertEqual(d1["tempo"]["bpm"], boxes("funk")[0]["tempo"]["bpm"])
        edited2, _ = ops.swap_instrument(edited, edited["tracks"][0]["id"], "builtin:kick.deep")
        self.assertEqual(self.before, [document_hash(d) for d in self.docs])
        self.assertEqual(op["op"], "set_bpm")
        self.assertNotEqual(document_hash(edited2), self.before[0])

    def test_swap_instrument_preserves_notes_mixer_effects_and_arrangement(self):
        d = self.docs[1]
        t = next(t for t in d["tracks"] if t["role"] == "melody")
        new, _ = ops.swap_instrument(d, t["id"], "builtin:lead.bell")
        nt = next(x for x in new["tracks"] if x["id"] == t["id"])
        self.assertEqual((nt["notes"], nt["mixer"], nt["effects"], nt["name"]), (t["notes"], t["mixer"], t["effects"], t["name"]))
        self.assertEqual(nt["instrument"]["ref"], "builtin:lead.bell")
        self.assertEqual(notes_hash({**new, "tracks": [x for x in new["tracks"] if x["id"] != t["id"]]}), notes_hash({**d, "tracks": [x for x in d["tracks"] if x["id"] != t["id"]]}))

    def test_regenerate_track_changes_only_that_track(self):
        d = self.docs[2]
        target = next(t for t in d["tracks"] if t["role"] == "kick")
        new = regenerate_track(d, target["id"], seed=999)
        for old_t, new_t in zip(d["tracks"], new["tracks"]):
            if old_t["id"] == target["id"]:
                self.assertNotEqual(old_t["notes"], new_t["notes"])
                self.assertEqual((old_t["instrument"], old_t["mixer"], old_t["effects"]), (new_t["instrument"], new_t["mixer"], new_t["effects"]))
            else:
                self.assertEqual(old_t, new_t)
        self.assertEqual(regenerate_track(d, target["id"], 999), new)  # determinístico
        with self.assertRaises(GenerationError):
            regenerate_track(ops.add_track(d, "custom.x", "X", "builtin:perc.rim", [{"s": 0, "d": 0.25, "p": 60, "v": 90}], "percussion")[0], "trk_naoexiste", 1) if False else regenerate_track({**d, "meta": {**d["meta"], "progression": None}}, target["id"], 1)

    def test_transpose_moves_pitched_groups_key_and_progression_but_not_drums(self):
        d = self.docs[0]
        new, _ = ops.transpose(d, 3)
        for o, n in zip(d["tracks"], new["tracks"]):
            if o["group"] in ("bass", "harmony", "melody"):
                self.assertEqual([x["p"] + 3 for x in o["notes"]], [x["p"] for x in n["notes"]])
            else:
                self.assertEqual(o["notes"], n["notes"])
        self.assertEqual(theory.tonic_to_pc(new["key"]["tonic"]), (theory.tonic_to_pc(d["key"]["tonic"]) + 3) % 12)
        self.assertEqual([c["root"] + 3 for c in d["meta"]["progression"]], [c["root"] for c in new["meta"]["progression"]])
        with self.assertRaises(ops.OpError):
            ops.transpose(d, 40)

    def test_track_operations(self):
        d = self.docs[0]
        n_tracks = len(d["tracks"])
        added, op = ops.add_track(d, "custom.extra", "Extra", "builtin:perc.cowbell", [{"s": 0, "d": 0.25, "p": 56, "v": 90}], "percussion")
        self.assertEqual(len(added["tracks"]), n_tracks + 1)
        tid = op["args"]["track_id"]
        removed, _ = ops.remove_track(added, tid)
        self.assertEqual(len(removed["tracks"]), n_tracks)
        solo = tiny_doc()
        solo = ops.remove_track(solo, "trk_bbbb02")[0]
        with self.assertRaises(ops.OpError):
            ops.remove_track(solo, "trk_aaaa01")
        m, _ = ops.set_mixer(d, d["tracks"][0]["id"], volume_db=-9.0, pan=0.4, mute=True)
        self.assertEqual(m["tracks"][0]["mixer"], {"volume_db": -9.0, "pan": 0.4, "mute": True, "solo": False})
        with self.assertRaises(DocumentError):
            ops.set_mixer(d, d["tracks"][0]["id"], pan=5)
        with self.assertRaises(ops.OpError):
            ops.set_mixer(d, d["tracks"][0]["id"], colour="red")
        fx, _ = ops.set_effects(d, d["tracks"][0]["id"], [{"type": "reverb", "params": {"mix": 0.3}}])
        self.assertEqual(fx["tracks"][0]["effects"][0]["params"]["decay_s"], default_params("reverb")["decay_s"])


class BenchTests(unittest.TestCase):
    def setUp(self):
        self.docs = boxes("funk", seed=5)
        self.srcs = [combine.Source(f"box{i + 1}", 1, d, g) for i, (d, g) in enumerate(zip(self.docs, (("drums",), ("melody",), ("bass",), ("percussion",))))]
        self.before = [document_hash(d) for d in self.docs]

    def test_combination_is_a_new_document_that_references_the_originals(self):
        new, op = combine.combine(self.srcs, name="Mix das caixas", target_bpm=128)
        self.assertEqual(self.before, [document_hash(d) for d in self.docs])  # originais intactos
        self.assertEqual(new["tempo"]["bpm"], 128.0)
        expected = sum(len([t for t in d["tracks"] if t["group"] == g]) for d, g in zip(self.docs, ("drums", "melody", "bass", "percussion")))
        self.assertEqual(len(new["tracks"]), expected)
        self.assertEqual({t["group"] for t in new["tracks"]}, {"drums", "melody", "bass", "percussion"})
        self.assertTrue(all(t["source"]["box"] in {"box1", "box2", "box3", "box4"} for t in new["tracks"]))
        origin_ids = {t["id"] for d in self.docs for t in d["tracks"]}
        self.assertFalse(origin_ids & {t["id"] for t in new["tracks"]})  # ids novos
        self.assertEqual(op["op"], "combine")
        self.assertEqual(len(op["report"]), 4)
        audio = render_document(new, CATALOG).audio
        self.assertTrue(measure(audio, 44100)["silence_ratio"] < 0.05)

    def test_incompatible_keys_are_transposed_for_pitched_parts_only(self):
        a = boxes("trap", seed=1, tonic="C", mode="minor")[0]
        b = boxes("trap", seed=1, tonic="F#", mode="minor")[1]
        self.assertFalse(theory.key_compatibility(b["key"], a["key"])["compatible"])
        new, op = combine.combine([combine.Source("a", 1, a, ("drums",)), combine.Source("b", 1, b, ("bass", "melody"))], name="x", target_key=a["key"])
        shift = theory.semitone_shift(("F#", "minor"), ("C", "minor"))
        bass_old = next(t for t in b["tracks"] if t["role"] == "bass")
        bass_new = next(t for t in new["tracks"] if t["role"] == "bass")
        self.assertEqual([n["p"] + shift for n in bass_old["notes"]], [n["p"] for n in bass_new["notes"]])
        self.assertEqual(op["report"][1]["semitone_shift"], shift)
        self.assertEqual(op["report"][0]["semitone_shift"], 0)

    def test_part_volume_instrument_swap_and_unmuted_parts(self):
        muted = ops.set_mixer(self.docs[0], self.docs[0]["tracks"][0]["id"], mute=True, volume_db=-3.0)[0]
        kick = next(t for t in muted["tracks"] if t["role"] == "kick")
        new, op = combine.combine([combine.Source("a", 1, muted, ("drums",), volume_db=-6.0, instruments={kick["id"]: "builtin:kick.deep"})], name="x")
        nk = next(t for t in new["tracks"] if t["role"] == "kick")
        self.assertEqual((nk["instrument"]["ref"], nk["mixer"]["mute"]), ("builtin:kick.deep", False))
        self.assertEqual(nk["mixer"]["volume_db"], kick["mixer"]["volume_db"] - 6.0)
        self.assertEqual(op["instrument_swaps"], 1)
        self.assertEqual(op["report"][0]["volume_db"], -6.0)
        self.assertEqual(kick["instrument"]["ref"], next(t for t in muted["tracks"] if t["role"] == "kick")["instrument"]["ref"])  # origem intacta

    def test_relative_keys_are_compatible_without_shift(self):
        self.assertEqual(theory.key_compatibility({"tonic": "A", "mode": "minor"}, {"tonic": "C", "mode": "major"})["relation"], "relative")
        self.assertEqual(theory.key_compatibility({"tonic": "A", "mode": "minor"}, {"tonic": "A", "mode": "minor"})["relation"], "same")
        self.assertEqual(theory.key_compatibility(None, {"tonic": "A", "mode": "minor"})["compatible"], True)

    def test_errors_and_length_tiling(self):
        with self.assertRaises(combine.CombineError):
            combine.combine([combine.Source("a", 1, self.docs[0], ("drums",)), combine.Source("b", 1, self.docs[1], ("drums",))], name="x")
        with self.assertRaises(combine.CombineError):
            combine.combine([], name="x")
        short = boxes("funk", seed=5, bars=4)[0]
        new, _ = combine.combine([combine.Source("l", 1, self.docs[0], ("drums",)), combine.Source("s", 1, short, ("bass",))], name="x")
        self.assertEqual(new["length_bars"], 8)
        bass = next(t for t in new["tracks"] if t["role"] == "bass")
        self.assertGreater(max(n["s"] for n in bass["notes"]), 16)  # o trecho curto foi repetido até preencher


class RenderAndDspTests(unittest.TestCase):
    def test_render_is_deterministic_and_matches_length(self):
        d = boxes("sertanejo")[0]
        a, b = render_document(d, CATALOG), render_document(d, CATALOG)
        self.assertTrue(np.array_equal(a.audio, b.audio))
        self.assertEqual(len(a.audio), round(d["length_bars"] * 4 * 60 / d["tempo"]["bpm"] * 44100))
        self.assertLessEqual(a.peak, 0.981)

    def test_every_generated_box_renders_clean_audio(self):
        for style in STYLES:
            for d in boxes(style):
                m = measure(cached_render(d).audio, 44100)
                self.assertTrue(m["finite"])
                self.assertEqual(m["clipped_samples"], 0)
                self.assertLess(m["silence_ratio"], 0.05, style)
                self.assertGreater(m["rms_dbfs"], -25)
                self.assertGreater(m["onsets"], 10)
                low, mid, high = m["power_share_low_mid_high"]
                self.assertLess(low, 0.995)
                self.assertGreater(mid + high, 0.005)

    def test_mute_solo_and_stems(self):
        d = ops.set_master(boxes("funk")[0], effects=[])[0]
        d = ops.set_mixer(d, d["tracks"][0]["id"], volume_db=-20.0)[0]
        full = render_document(d, CATALOG, RenderOptions(want_stems=True))
        self.assertEqual(set(full.stems), {t["id"] for t in d["tracks"]})
        self.assertLess(np.abs(sum(full.stems.values()) - full.audio).max(), 1e-3)  # stems somam o master
        muted = ops.set_mixer(d, d["tracks"][1]["id"], mute=True)[0]
        self.assertNotIn(d["tracks"][1]["id"], render_document(muted, CATALOG, RenderOptions(want_stems=True)).stems)
        solo = ops.set_mixer(d, d["tracks"][2]["id"], solo=True)[0]
        self.assertEqual(set(render_document(solo, CATALOG, RenderOptions(want_stems=True)).stems), {d["tracks"][2]["id"]})

    def test_one_track_never_changes_another_tracks_signal(self):
        d = tiny_doc()
        d = ops.set_mixer(d, "trk_aaaa01", volume_db=-24.0)[0]
        d = ops.set_mixer(d, "trk_bbbb02", volume_db=-24.0)[0]
        d = ops.set_master(d, effects=[])[0]
        full = render_document(d, CATALOG, RenderOptions(want_stems=True))
        alone = render_document(d, CATALOG, RenderOptions(want_stems=True, only_tracks=("trk_bbbb02",)))
        self.assertTrue(np.array_equal(full.stems["trk_bbbb02"], alone.stems["trk_bbbb02"]))
        fx = ops.set_effects(d, "trk_aaaa01", [{"type": "reverb", "params": {"mix": 0.8}}, {"type": "saturation", "params": {"drive_db": 20}}])[0]
        changed = render_document(fx, CATALOG, RenderOptions(want_stems=True))
        self.assertTrue(np.array_equal(changed.stems["trk_bbbb02"], full.stems["trk_bbbb02"]))
        self.assertFalse(np.array_equal(changed.stems["trk_aaaa01"], full.stems["trk_aaaa01"]))

    def test_bypass_equals_no_effect_and_every_effect_is_finite_and_audible(self):
        d = ops.set_master(tiny_doc(), effects=[])[0]
        d = ops.set_mixer(d, "trk_bbbb02", volume_db=-12.0)[0]
        base = render_document(d, CATALOG, RenderOptions(only_tracks=("trk_bbbb02",))).audio
        for etype in [t for t in EFFECT_SPECS if t not in MASTER_ONLY]:  # o limitador só vale no master (teste próprio)
            params = default_params(etype)
            params.update({"reverb": {"mix": 0.7}, "delay": {"mix": 0.6}, "saturation": {"drive_db": 18.0}, "eq": {"low_db": 12.0}, "filter": {"cutoff_hz": 300.0}, "gain": {"db": 6.0}, "stereo": {"width": 0.0}, "compressor": {"threshold_db": -40.0, "ratio": 10.0}}.get(etype, {}))
            on = ops.set_effects(d, "trk_bbbb02", [{"type": etype, "params": params}])[0]
            off = ops.set_effects(d, "trk_bbbb02", [{"type": etype, "bypass": True, "params": params}])[0]
            a_on = render_document(on, CATALOG, RenderOptions(only_tracks=("trk_bbbb02",), fold_tail=False)).audio
            a_off = render_document(off, CATALOG, RenderOptions(only_tracks=("trk_bbbb02",), fold_tail=False)).audio
            self.assertTrue(np.isfinite(a_on).all(), etype)
            n = min(len(a_off), len(base))
            self.assertTrue(np.allclose(a_off[:n], render_document(d, CATALOG, RenderOptions(only_tracks=("trk_bbbb02",), fold_tail=False)).audio[:n], atol=1e-6), f"bypass de {etype} alterou o som")
            if etype != "stereo":  # largura estéreo só muda sinais com conteúdo estéreo (testado em test_effect_physics)
                self.assertGreater(np.abs(a_on[:n] - a_off[:n]).max(), 1e-4, f"{etype} não alterou o som")

    def test_loudness_meter_matches_bs1770_reference_values(self):
        sr = 44100
        t = np.arange(sr * 10) / sr
        sine = np.sin(2 * np.pi * 1000 * t) * 0.1  # 1 kHz a -20 dBFS: o BS.1770 calibra a ponderação K para dar -20 LUFS em estéreo
        self.assertAlmostEqual(integrated_lufs(np.stack([sine, sine], 1), sr), -20.0, delta=0.1)
        self.assertAlmostEqual(integrated_lufs(np.stack([sine, np.zeros_like(sine)], 1), sr), -23.01, delta=0.1)  # um canal só: 3 dB a menos
        self.assertAlmostEqual(true_peak_db(np.stack([sine, sine], 1)), -20.0, delta=0.05)
        self.assertEqual(integrated_lufs(np.zeros((sr * 2, 2)), sr), -70.0)
        # pico entre amostras: seno em fs/4 com fase de 45°: as amostras ficam em 0,707 e o pico real é 1,0
        n = np.arange(sr)
        inter = np.sin(np.pi / 2 * n + np.pi / 4) * 0.5
        self.assertAlmostEqual(20 * np.log10(np.abs(inter).max()), -9.03, delta=0.05)
        self.assertAlmostEqual(true_peak_db(np.stack([inter, inter], 1)), -6.02, delta=0.15)

    def test_master_limiter_reaches_target_under_true_peak_ceiling_and_stays_smooth(self):
        sr = 44100
        rng = np.random.default_rng(7)
        t = np.arange(sr * 8) / sr
        x = np.zeros((len(t), 2))
        for b in range(0, len(t), sr // 2):  # bumbo forte a cada meio segundo + chimbal: muito pico, pouco volume
            k = np.arange(min(sr // 3, len(t) - b))
            x[b:b + len(k)] += (0.6 * np.sin(2 * np.pi * (48 + 90 * np.exp(-k / 500)) * k / sr) * np.exp(-k / 5000))[:, None]
        x += 0.06 * rng.standard_normal(x.shape)
        params = {"target_lufs": -10.0, "ceiling_db": -1.0, "max_gain_db": 12.0, "release_ms": 80.0}
        y, info = finalize_master(x, sr, params)
        self.assertLess(info["lufs_in"], -14.0)
        self.assertAlmostEqual(info["lufs"], -10.0, delta=0.5)
        self.assertAlmostEqual(integrated_lufs(y, sr), info["lufs"], delta=0.05)  # o relatório é a medida real da saída
        self.assertLessEqual(true_peak_db(y), -1.0)
        self.assertLessEqual(float(np.abs(y).max()), 10 ** (-1.0 / 20))
        self.assertTrue(info["reached_target"])
        # sem degrau: a variação entre amostras não passa do que o ganho estático daria ao sinal original
        g = 10 ** (info["gain_db"] / 20)
        self.assertLessEqual(float(np.abs(np.diff(y, axis=0)).max()), float(np.abs(np.diff(x, axis=0)).max()) * g * 1.02)
        # determinístico
        self.assertTrue(np.array_equal(y, finalize_master(x, sr, params)[0]))
        # o teto de ganho é respeitado e o relatório diz que o alvo não foi atingido (não disfarça)
        yc, infoc = finalize_master(x, sr, {**params, "max_gain_db": 3.0})
        self.assertEqual(infoc["gain_db"], 3.0)
        self.assertFalse(infoc["reached_target"])
        self.assertEqual(infoc["limited_by"], "max_gain")
        self.assertLess(infoc["lufs"], -11.0)
        # orçamento de compressão: alvo alto demais para esse sinal não vira esmagamento; para no orçamento de redução média (MAX_MEAN_GR_DB)
        yb, infob = finalize_master(x, sr, {**params, "target_lufs": -6.0, "max_gain_db": 18.0})
        self.assertFalse(infob["reached_target"])
        self.assertEqual(infob["limited_by"], "compression_budget")
        self.assertLessEqual(infob["gain_reduction_mean_db"], MAX_MEAN_GR_DB + 0.1)
        self.assertGreater(infob["lufs"], info["lufs"])  # ainda assim sobe o que o orçamento permite
        self.assertLessEqual(true_peak_db(yb), -1.0)
        # sem ganho disponível não inventa volume: max_gain_db=0 só pode reduzir
        y0, info0 = finalize_master(x, sr, {**params, "max_gain_db": 0.0})
        self.assertLessEqual(info0["lufs"], info0["lufs_in"] + 0.01)
        self.assertFalse(info0["reached_target"])
        # silêncio continua silêncio
        z, zi = finalize_master(np.zeros((sr, 2)), sr, params)
        self.assertEqual(float(np.abs(z).max()), 0.0)
        self.assertEqual(zi["gain_db"], 0.0)

    def test_limiter_lives_only_in_the_master_and_generated_boxes_use_it(self):
        lim = {"type": "limiter", "params": default_params("limiter")}
        with self.assertRaises(DocumentError) as e:
            ops.set_effects(tiny_doc(), "trk_bbbb02", [lim])
        self.assertIn("effect_master_only", str(e.exception))
        with self.assertRaises(DocumentError) as e:
            ops.set_master(tiny_doc(), effects=[lim, lim])
        self.assertIn("limiter_duplicated", str(e.exception))
        d = ops.set_master(tiny_doc(), effects=[lim])[0]
        r = render_document(d, CATALOG)
        self.assertIsNotNone(r.master)
        self.assertLessEqual(r.master["true_peak_db"], -1.0)
        off = ops.set_master(tiny_doc(), effects=[{**lim, "bypass": True}])[0]
        self.assertTrue(np.array_equal(render_document(off, CATALOG).audio, render_document(ops.set_master(tiny_doc(), effects=[])[0], CATALOG).audio))
        for style in STYLES:
            fx = boxes(style)[0]["master"]["effects"]
            self.assertEqual([e["type"] for e in fx], ["compressor", "limiter"], style)
            self.assertEqual(fx[-1]["params"]["target_lufs"], MASTER_TARGET_LUFS[style])
        res = cached_render(boxes("funk")[0])
        m = res.master
        # chega ao alvo ou para no orçamento de compressão (e diz isso); antes do limitador as caixas ficavam em ~-15 LUFS
        self.assertTrue(m["reached_target"] or m["limited_by"] == "compression_budget", m)
        self.assertGreater(m["lufs"], MASTER_TARGET_LUFS["funk"] - 1.5)
        self.assertLessEqual(m["gain_reduction_mean_db"], MAX_MEAN_GR_DB + 0.1)
        self.assertLessEqual(m["true_peak_db"], MASTER_CEILING_DBTP)

    def test_effect_physics(self):
        sr, ctx = 44100, FxContext(44100, 120.0)
        t = np.arange(sr) / sr
        sine = np.stack([np.sin(2 * np.pi * 100 * t)] * 2, 1) * 0.8
        hi = np.stack([np.sin(2 * np.pi * 8000 * t)] * 2, 1) * 0.8
        lp = apply_chain(hi, [{"type": "filter", "bypass": False, "params": {"mode": "lowpass", "cutoff_hz": 500.0, "q": 0.707}}], ctx)
        self.assertLess(np.abs(lp).max(), 0.05)  # passa-baixa derruba 8 kHz
        eq = apply_chain(sine, [{"type": "eq", "bypass": False, "params": {**default_params("eq"), "low_db": 12.0}}], ctx)
        self.assertGreater(np.abs(eq).max(), np.abs(sine).max() * 2.5)
        comp = apply_chain(sine, [{"type": "compressor", "bypass": False, "params": {**default_params("compressor"), "threshold_db": -30.0, "ratio": 8.0, "attack_ms": 1.0}}], ctx)
        self.assertLess(np.abs(comp[sr // 2:]).max(), np.abs(sine).max() * 0.6)
        click = np.zeros((sr, 2)); click[0] = 1.0
        dl = apply_chain(click, [{"type": "delay", "bypass": False, "params": {**default_params("delay"), "time_beats": 1.0, "mix": 1.0, "feedback": 0.0, "tone_hz": 16000.0}}], ctx)
        self.assertGreater(np.abs(dl[int(0.5 * sr) - 200:int(0.5 * sr) + 200]).max(), 0.2)  # eco em 1 beat (0,5 s a 120 bpm)
        rv = apply_chain(click, [{"type": "reverb", "bypass": False, "params": {**default_params("reverb"), "mix": 1.0, "decay_s": 1.0}}], ctx)
        self.assertGreater(np.abs(rv[int(0.2 * sr):]).max(), 1e-3)
        mono = apply_chain(np.stack([sine[:, 0], -sine[:, 0]], 1), [{"type": "stereo", "bypass": False, "params": {"width": 0.0}}], ctx)
        self.assertLess(np.abs(mono).max(), 1e-9)

    def test_all_builtin_instruments_make_finite_audible_sound(self):
        for ref, spec in BUILTIN.items():
            for pitch in (spec.default_pitch, spec.default_pitch + 7):
                out = spec.fn(Voice(pitch, 0.4, 0.8, 44100, 3))
                self.assertTrue(np.isfinite(out).all() and 0.03 < np.abs(out).max() < 1.6, f"{ref} pitch {pitch}")
        self.assertEqual(len(BUILTIN), 33)

    def test_pitched_instruments_play_the_requested_pitch(self):
        for ref in ("builtin:lead.saw", "builtin:piano.keys", "builtin:guitar.nylon", "builtin:bass.electric", "builtin:accordion.reed"):
            out = BUILTIN[ref].fn(Voice(57, 1.0, 0.8, 44100, 1))  # A3 = 220 Hz
            seg = out[2000:2000 + 16384] * np.hanning(16384)
            freqs = np.fft.rfftfreq(16384, 1 / 44100)
            peak = freqs[np.argmax(np.abs(np.fft.rfft(seg)))]
            ratio = peak / 220.0
            self.assertTrue(any(abs(ratio - k) < 0.04 * k for k in (0.5, 1, 2, 3, 4)), f"{ref}: pico em {peak:.0f} Hz")

    def test_velocity_changes_loudness(self):
        for ref in ("builtin:kick.punch", "builtin:snare.crisp", "builtin:hat.closed"):
            soft, loud = BUILTIN[ref].fn(Voice(40, 0.3, 0.3, 44100, 1)), BUILTIN[ref].fn(Voice(40, 0.3, 1.0, 44100, 1))
            self.assertGreater(np.abs(loud).max(), np.abs(soft).max() * 1.5)

    def test_808_slide_glides_between_pitches(self):
        out = BUILTIN["builtin:bass.808"].fn(Voice(36, 0.8, 0.9, 44100, 1, slide_from=48))
        early, late = out[200:4000], out[20000:30000]

        def f0(x):  # noqa: ANN001, ANN202
            s = x * np.hanning(len(x))
            return np.fft.rfftfreq(len(x), 1 / 44100)[np.argmax(np.abs(np.fft.rfft(s, 1 << 16))[: 3000])] if False else np.fft.rfftfreq(1 << 16, 1 / 44100)[np.argmax(np.abs(np.fft.rfft(s, 1 << 16))[:2000])]

        self.assertGreater(f0(early), f0(late) * 1.25)


if __name__ == "__main__":
    unittest.main()
