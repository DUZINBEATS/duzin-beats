"""Cenários HTTP do estúdio (projetos, geração das quatro caixas, edição versionada, bancada, biblioteca, exportação).

Mesma bateria roda com dublês em memória (tests/unit) e com SQLAlchemy real (tests/integration).
Misture com ApiScenarios (auxiliares de conta/login).
"""
from __future__ import annotations

import io
import json
import struct
import time
import wave
import zipfile
from dataclasses import replace

import numpy as np

from tests.api_scenarios import ORIGIN, bearer


def wav_info(data: bytes) -> dict:
    with wave.open(io.BytesIO(data)) as w:
        return {"channels": w.getnchannels(), "width": w.getsampwidth(), "rate": w.getframerate(), "frames": w.getnframes(), "seconds": w.getnframes() / w.getframerate()}


def make_wav(seconds=0.4, f=330.0, sr=44100) -> bytes:
    x = (np.sin(2 * np.pi * f * np.arange(int(sr * seconds)) / sr) * 0.6 * 32767).astype("<i2").tobytes()
    return b"RIFF" + struct.pack("<I", 36 + len(x)) + b"WAVEfmt " + struct.pack("<IHHIIHH", 16, 1, 1, sr, sr * 2, 2, 16) + b"data" + struct.pack("<I", len(x)) + x


class StudioScenarios:
    @staticmethod
    def txt(response) -> str:  # noqa: ANN001
        return response.get_data()[:300].decode("utf-8", "replace")

    # ------------------------------------------------------------------ auxiliares
    def api(self, method, path, token, payload=None, client=None, **kw):  # noqa: ANN001, ANN003, ANN201
        return getattr(client or self.client, method)(path, json=payload, headers={**bearer(token), "Origin": ORIGIN}, **kw)

    def new_project(self, token, name="Meu beat", client=None, **extra):  # noqa: ANN001, ANN003, ANN201
        r = self.api("post", "/api/v1/projects", token, {"name": name, **extra}, client)
        self.assertEqual(r.status_code, 201, self.txt(r))
        return r.get_json()["project"]

    def wait_job(self, token, job_id, client=None, timeout=180):  # noqa: ANN001, ANN201
        end = time.time() + timeout
        while time.time() < end:
            job = self.api("get", f"/api/v1/generations/{job_id}", token, client=client).get_json()["generation"]
            if job["status"] in ("succeeded", "failed", "cancelled"):
                return job
            time.sleep(0.05)
        self.fail("a geração não terminou a tempo")

    def generate(self, token, project_id, client=None, **params):  # noqa: ANN001, ANN003, ANN201
        params.setdefault("style", "funk")
        params.setdefault("bars", 4)
        r = self.api("post", f"/api/v1/projects/{project_id}/generations", token, params, client)
        self.assertEqual(r.status_code, 202, self.txt(r))
        return self.wait_job(token, r.get_json()["generation"]["id"], client)

    def box(self, token, box_id, client=None, version=None):  # noqa: ANN001, ANN201
        suffix = f"?version={version}" if version else ""
        r = self.api("get", f"/api/v1/beat-boxes/{box_id}{suffix}", token, client=client)
        self.assertEqual(r.status_code, 200, self.txt(r))
        return r.get_json()["beat_box"]

    def op(self, token, box_id, op, args, client=None, expect=200):  # noqa: ANN001, ANN201
        r = self.api("post", f"/api/v1/beat-boxes/{box_id}/ops", token, {"op": op, "args": args}, client)
        self.assertEqual(r.status_code, expect, self.txt(r))
        return r.get_json()

    def audio(self, token, box_id, version=None, client=None):  # noqa: ANN001, ANN201
        suffix = f"?version={version}" if version else ""
        r = self.api("get", f"/api/v1/beat-boxes/{box_id}/audio{suffix}", token, client=client)
        self.assertEqual(r.status_code, 200, self.txt(r))
        return r

    def setup_generation(self, **params):  # noqa: ANN003, ANN201
        token = self.new_account()
        project = self.new_project(token)
        job = self.generate(token, project["id"], **params)
        self.assertEqual(job["status"], "succeeded", job)
        return token, project, job

    # ------------------------------------------------------------------ projetos
    def test_projects_crud_reference_link_and_isolation(self):
        a_client, b_client = self.app.test_client(), self.app.test_client()
        ta = self.new_account("ana", "ana@exemplo.com", client=a_client)
        tb = self.new_account("bruno", "bruno@exemplo.com", client=b_client, ip="198.51.100.5")
        p = self.new_project(ta, "Funk da quebrada", client=a_client, description="rascunho", reference_url="https://youtu.be/dQw4w9WgXcQ")
        self.assertEqual(p["reference_video_id"], "dQw4w9WgXcQ")
        self.assertEqual(p["reference_embed_url"], "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ")
        self.assertEqual([x["id"] for x in self.api("get", "/api/v1/projects", ta, client=a_client).get_json()["projects"]], [p["id"]])
        self.assertEqual(self.api("get", "/api/v1/projects", tb, client=b_client).get_json()["projects"], [])
        for method, payload in (("get", None), ("patch", {"name": "roubado"}), ("delete", None)):
            r = self.api(method, f"/api/v1/projects/{p['id']}", tb, payload, client=b_client)
            self.assertEqual(r.status_code, 404, method)
        upd = self.api("patch", f"/api/v1/projects/{p['id']}", ta, {"name": "Novo nome", "reference_url": ""}, a_client).get_json()["project"]
        self.assertEqual((upd["name"], upd["reference_video_id"]), ("Novo nome", None))
        for bad in ({"name": ""}, {"name": "x", "reference_url": "https://evil.example/watch?v=dQw4w9WgXcQ"}, {"name": "x", "reference_url": "http://youtu.be/dQw4w9WgXcQ"}, {"name": "x", "reference_url": "javascript:alert(1)"}, {"name": "x", "extra": 1}):
            self.assertEqual(self.api("post", "/api/v1/projects", ta, bad, a_client).status_code, 422, bad)
        self.assertEqual(self.api("get", "/api/v1/projects/nao-e-uuid", ta, client=a_client).status_code, 404)
        self.assertEqual(self.api("delete", f"/api/v1/projects/{p['id']}", ta, client=a_client).status_code, 200)
        self.assertEqual(self.api("get", f"/api/v1/projects/{p['id']}", ta, client=a_client).status_code, 404)

    def test_studio_requires_authentication(self):
        for method, path in (("get", "/api/v1/projects"), ("post", "/api/v1/projects"), ("get", "/api/v1/instruments"), ("get", "/api/v1/beat-boxes/" + "0" * 8 + "-0000-4000-8000-" + "0" * 12),
                             ("post", "/api/v1/beat-bench/combine")):
            r = getattr(self.client, method)(path, json={})
            self.assertEqual(r.status_code, 401, path)

    # ------------------------------------------------------------------ as quatro caixas
    def test_generation_produces_exactly_four_independent_boxes_with_real_audio(self):
        token, project, job = self.setup_generation(style="funk", master_seed=99)
        self.assertEqual((job["progress"], job["error"], job["attempts"]), (100, None, 1))
        boxes = job["boxes"]
        self.assertEqual([b["slot"] for b in boxes], [1, 2, 3, 4])
        self.assertEqual([b["profile"] for b in boxes], ["reference", "commercial", "creative", "experimental"])
        self.assertEqual(len({b["id"] for b in boxes}), 4)
        self.assertEqual(len({b["version"]["document_hash"] for b in boxes}), 4)
        listed = self.api("get", f"/api/v1/projects/{project['id']}/beat-boxes", token).get_json()["beat_boxes"]
        self.assertEqual(len(listed), 4)
        docs, audios = [], []
        for b in boxes:
            view = self.box(token, b["id"])
            docs.append(view["document"])
            self.assertGreaterEqual(len(view["tracks"]), 4)
            self.assertEqual(view["document"]["schema"], "fb.beatbox/1")
            self.assertEqual(len(view["audio"]["peaks"]), 600)
            wav = self.audio(token, b["id"])
            self.assertEqual(wav.mimetype, "audio/wav")
            self.assertEqual(wav.headers["Content-Disposition"], "inline")
            info = wav_info(wav.data)
            self.assertEqual((info["channels"], info["rate"]), (2, 44100))
            self.assertAlmostEqual(info["seconds"], view["audio"]["duration_s"], delta=0.01)
            self.assertAlmostEqual(info["seconds"], view["length_bars"] * 4 * 60 / view["bpm"], delta=0.02)
            audios.append(wav.data)
        self.assertEqual(len({hash(a) for a in audios}), 4)  # quatro áudios diferentes
        ids = [t["id"] for d in docs for t in d["tracks"]]
        self.assertEqual(len(ids), len(set(ids)))  # nenhuma faixa compartilhada entre caixas
        ranged = self.audio(token, boxes[0]["id"])
        self.assertIn("ETag", ranged.headers)

    def test_generation_is_reproducible_by_seed_across_projects(self):
        token = self.new_account()
        hashes = []
        for _ in range(2):
            job = self.generate(token, self.new_project(token)["id"], style="drill", master_seed=7)
            hashes.append([b["version"]["document_hash"] for b in job["boxes"]])
        self.assertEqual(hashes[0], hashes[1])

    def test_generation_validation_limits_and_ownership(self):
        token = self.new_account()
        pid = self.new_project(token)["id"]
        url = f"/api/v1/projects/{pid}/generations"
        for bad in ({"style": "reggae"}, {}, {"style": "funk", "bpm": 5}, {"style": "funk", "bars": 99}, {"style": "funk", "tonic": "H"}, {"style": "funk", "mode": "xxx"}, {"style": "funk", "extra": 1},
                    {"style": "funk", "kit": "builtin:kit.nada"}, {"style": "funk", "instruments": {"kick": "builtin:kick.inexistente"}}, {"style": "funk", "instruments": {"kick": "http://x/y.wav"}},
                    {"style": "funk", "instruments": {"nao_papel": "builtin:kick.punch"}}, {"style": "funk", "instruments": {"kick": f"sample:{'0' * 8}-0000-4000-8000-{'0' * 12}"}}):
            self.assertEqual(self.api("post", url, token, bad).status_code, 422, bad)
        other = self.app.test_client()
        t2 = self.new_account("bruno", "bruno@exemplo.com", client=other, ip="198.51.100.5")
        self.assertEqual(self.api("post", url, t2, {"style": "funk"}, other).status_code, 404)  # projeto alheio
        svc = self.app.extensions["fabrica"].generations
        svc.d.settings = replace(svc.d.settings, max_active_generations=0)
        busy = self.api("post", url, token, {"style": "funk"})
        self.assertEqual((busy.status_code, busy.get_json()["error"]["code"]), (409, "generation_in_progress"))
        svc.d.settings = replace(svc.d.settings, max_active_generations=1, max_boxes_per_project=3)
        self.assertEqual(self.api("post", url, token, {"style": "funk"}).get_json()["error"]["code"], "box_limit")
        self.assertEqual(self.api("get", f"/api/v1/generations/{'0' * 8}-0000-4000-8000-{'0' * 12}", token).status_code, 404)

    def test_all_five_styles_generate_four_boxes_through_the_api(self):
        token = self.new_account()
        for style in ("trap", "drill", "pagode", "sertanejo"):
            job = self.generate(token, self.new_project(token, style)["id"], style=style, bars=4)
            self.assertEqual((job["status"], len(job["boxes"])), ("succeeded", 4), style)
            self.assertEqual({b["style"] for b in job["boxes"]}, {style})

    def test_generation_failure_is_reported_and_leaves_no_partial_boxes(self):
        token = self.new_account()
        pid = self.new_project(token)["id"]
        import app.services.studio as studio

        original = studio.generate_beat_boxes
        studio.generate_beat_boxes = lambda req: (_ for _ in ()).throw(studio.GenerationError("boxes_not_distinct", "Não foi possível gerar quatro caixas distintas."))
        try:
            job = self.generate(token, pid, style="funk")
        finally:
            studio.generate_beat_boxes = original
        self.assertEqual((job["status"], job["error"]["code"], job["boxes"]), ("failed", "boxes_not_distinct", []))
        self.assertEqual(self.api("get", f"/api/v1/projects/{pid}/beat-boxes", token).get_json()["beat_boxes"], [])
        again = self.generate(token, pid, style="funk")  # depois da falha, uma nova geração funciona
        self.assertEqual(again["status"], "succeeded")

    # ------------------------------------------------------------------ edição, versões, independência
    def test_editing_is_versioned_non_destructive_and_independent_per_box(self):
        token, project, job = self.setup_generation(style="trap", master_seed=5)
        b1, b2 = job["boxes"][0], job["boxes"][1]
        before2 = self.box(token, b2["id"])
        v1 = self.box(token, b1["id"])
        out = self.op(token, b1["id"], "set_bpm", {"bpm": 99})["beat_box"]
        self.assertEqual((out["bpm"], out["head_number"], out["can_undo"], out["can_redo"]), (99.0, 2, True, False))
        after2 = self.box(token, b2["id"])
        self.assertEqual((after2["head_number"], after2["version"]["document_hash"]), (before2["head_number"], before2["version"]["document_hash"]))  # a caixa 2 não mudou
        undone = self.api("post", f"/api/v1/beat-boxes/{b1['id']}/undo", token).get_json()["beat_box"]
        self.assertEqual((undone["head_number"], undone["bpm"], undone["can_redo"]), (1, v1["bpm"], True))
        redone = self.api("post", f"/api/v1/beat-boxes/{b1['id']}/redo", token).get_json()["beat_box"]
        self.assertEqual((redone["head_number"], redone["bpm"]), (2, 99.0))
        self.assertEqual(self.api("post", f"/api/v1/beat-boxes/{b1['id']}/redo", token).get_json()["error"]["code"], "nothing_to_redo")
        restored = self.api("post", f"/api/v1/beat-boxes/{b1['id']}/restore", token, {"number": 1}).get_json()["beat_box"]
        self.assertEqual((restored["head_number"], restored["bpm"]), (3, v1["bpm"]))
        hist = self.api("get", f"/api/v1/beat-boxes/{b1['id']}/versions", token).get_json()["versions"]
        self.assertEqual([h["number"] for h in hist], [1, 2, 3])
        self.assertEqual([h["is_head"] for h in hist], [False, False, True])
        self.assertEqual(self.box(token, b1["id"], version=2)["bpm"], 99.0)  # versões antigas continuam disponíveis
        self.assertEqual(self.api("post", f"/api/v1/beat-boxes/{b2['id']}/undo", token).get_json()["error"]["code"], "nothing_to_undo")

    def test_levels_report_real_peak_and_rms_per_track_and_master(self):
        token, _project, job = self.setup_generation(style="trap", master_seed=3, bars=4)
        box_id = job["boxes"][0]["id"]
        doc = self.box(token, box_id)["document"]
        r = self.api("get", f"/api/v1/beat-boxes/{box_id}/levels", token)
        self.assertEqual(r.status_code, 200, self.txt(r))
        data = r.get_json()
        self.assertEqual({t["track_id"] for t in data["tracks"]}, {t["id"] for t in doc["tracks"]})
        self.assertLessEqual(data["master"]["peak_db"], -0.1)
        self.assertGreater(data["master"]["rms_db"], -30)
        self.assertTrue(all(t["peak_db"] >= t["rms_db"] for t in data["tracks"]))
        kick = next(t for t in doc["tracks"] if t["role"] == "kick")
        muted = self.api("post", f"/api/v1/beat-boxes/{box_id}/ops", token, {"op": "set_mixer", "args": {"track_id": kick["id"], "mute": True}})
        self.assertEqual(muted.status_code, 200, self.txt(muted))
        after = {t["track_id"]: t for t in self.api("get", f"/api/v1/beat-boxes/{box_id}/levels", token).get_json()["tracks"]}
        before = {t["track_id"]: t for t in data["tracks"]}
        self.assertLess(after[kick["id"]]["peak_db"], -100)  # canal mudo = sem sinal
        self.assertGreater(before[kick["id"]]["peak_db"], -30)
        old = {t["track_id"]: t for t in self.api("get", f"/api/v1/beat-boxes/{box_id}/levels?version=1", token).get_json()["tracks"]}
        self.assertEqual(old[kick["id"]]["peak_db"], before[kick["id"]]["peak_db"])  # versão antiga mantém os níveis antigos
        other = self.app.test_client()
        t2 = self.new_account("bruno", "bruno@exemplo.com", client=other, ip="198.51.100.5")
        self.assertEqual(self.api("get", f"/api/v1/beat-boxes/{box_id}/levels", t2, client=other).status_code, 404)

    def test_regenerate_whole_box_and_groups_keep_history_and_other_boxes(self):
        token, project, job = self.setup_generation(style="funk", master_seed=77, bars=4)
        ids = [b["id"] for b in job["boxes"]]
        before = [self.box(token, i) for i in ids]
        hashes = [b["version"]["document_hash"] for b in before]
        r = self.api("post", f"/api/v1/beat-boxes/{ids[1]}/regenerate", token, {"seed": 12345})
        self.assertEqual(r.status_code, 200, self.txt(r))
        new = r.get_json()["beat_box"]
        self.assertEqual((new["head_number"], new["slot"], new["profile"], new["style"], new["name"]), (2, 2, "commercial", "funk", before[1]["name"]))
        self.assertEqual(new["bpm"], before[1]["bpm"])  # andamento e tom preservados por padrão
        self.assertNotEqual(new["version"]["document_hash"], hashes[1])
        self.assertNotEqual(new["document"]["tracks"][0]["notes"], before[1]["document"]["tracks"][0]["notes"])
        self.assertEqual([self.box(token, i)["version"]["document_hash"] for i in (ids[0], ids[2], ids[3])], [hashes[0], hashes[2], hashes[3]])  # as outras caixas não mudam
        sibling_notes = {json.dumps([t["notes"] for t in self.box(token, i)["document"]["tracks"]]) for i in (ids[0], ids[2], ids[3])}
        self.assertNotIn(json.dumps([t["notes"] for t in new["document"]["tracks"]]), sibling_notes)
        undone = self.api("post", f"/api/v1/beat-boxes/{ids[1]}/undo", token).get_json()["beat_box"]
        self.assertEqual(undone["version"]["document_hash"], hashes[1])  # desfazer volta à composição original
        again = self.api("post", f"/api/v1/beat-boxes/{ids[1]}/regenerate", token, {"seed": 12345, "keep_tempo_key": False})
        self.assertEqual(again.status_code, 200)
        self.assertEqual(self.api("get", f"/api/v1/beat-boxes/{ids[1]}/versions", token).get_json()["versions"][-1]["label"], "Nova versão da caixa")
        # só um grupo
        base = self.box(token, ids[2])["document"]
        g = self.api("post", f"/api/v1/beat-boxes/{ids[2]}/regenerate-group", token, {"group": "bass", "seed": 9})
        self.assertEqual(g.status_code, 200, self.txt(g))
        doc = g.get_json()["beat_box"]["document"]
        for old_t, new_t in zip(base["tracks"], doc["tracks"]):
            self.assertEqual(old_t["notes"] == new_t["notes"], old_t["group"] != "bass", old_t["role"])
        self.assertEqual(self.api("post", f"/api/v1/beat-boxes/{ids[2]}/regenerate-group", token, {"group": "voz"}).status_code, 422)
        for bad in ({"seed": "x"}, {"seed": -1}, {"keep_tempo_key": "sim"}):
            self.assertEqual(self.api("post", f"/api/v1/beat-boxes/{ids[0]}/regenerate", token, bad).status_code, 422, bad)
        other = self.app.test_client()
        t2 = self.new_account("bruno", "bruno@exemplo.com", client=other, ip="198.51.100.5")
        self.assertEqual(self.api("post", f"/api/v1/beat-boxes/{ids[0]}/regenerate", t2, {}, other).status_code, 404)
        self.assertEqual(self.api("post", f"/api/v1/beat-boxes/{ids[0]}/regenerate-group", t2, {"group": "bass"}, other).status_code, 404)
        combo = self.api("post", "/api/v1/beat-bench/combine", token, {"project_id": project["id"], "sources": [{"box_id": ids[0], "groups": ["drums"]}]}).get_json()["beat_box"]
        blocked = self.api("post", f"/api/v1/beat-boxes/{combo['id']}/regenerate", token, {})
        self.assertEqual((blocked.status_code, blocked.get_json()["error"]["code"]), (409, "not_regenerable"))  # combinação não é regenerável por inteiro

    def test_swap_instrument_keeps_notes_and_other_ops(self):
        token, project, job = self.setup_generation(style="funk", master_seed=3)
        b = job["boxes"][2]
        doc = self.box(token, b["id"])["document"]
        track = next(t for t in doc["tracks"] if t["role"] == "melody")
        new = self.op(token, b["id"], "swap_instrument", {"track_id": track["id"], "ref": "builtin:lead.bell"})["beat_box"]["document"]
        nt = next(t for t in new["tracks"] if t["id"] == track["id"])
        self.assertEqual((nt["notes"], nt["mixer"], nt["instrument"]["ref"]), (track["notes"], track["mixer"], "builtin:lead.bell"))
        mixed = self.op(token, b["id"], "set_mixer", {"track_id": track["id"], "volume_db": -9.5, "pan": -0.3, "mute": True})["beat_box"]["document"]
        self.assertEqual(next(t for t in mixed["tracks"] if t["id"] == track["id"])["mixer"], {"volume_db": -9.5, "pan": -0.3, "mute": True, "solo": False})
        fx = self.op(token, b["id"], "set_effects", {"track_id": track["id"], "effects": [{"type": "reverb", "params": {"mix": 0.4}}]})["beat_box"]["document"]
        self.assertEqual(next(t for t in fx["tracks"] if t["id"] == track["id"])["effects"][0]["params"]["mix"], 0.4)
        renamed = self.op(token, b["id"], "rename", {"name": "Minha versão"})["beat_box"]
        self.assertEqual(renamed["name"], "Minha versão")
        notes = [{"s": 0, "d": 0.5, "p": 60, "v": 100}, {"s": 1, "d": 0.5, "p": 64, "v": 90}]
        edited = self.op(token, b["id"], "set_notes", {"track_id": track["id"], "notes": notes})["beat_box"]["document"]
        self.assertEqual(next(t for t in edited["tracks"] if t["id"] == track["id"])["notes"], notes)
        added = self.op(token, b["id"], "add_track", {"role": "custom.extra", "group": "percussion", "name": "Extra", "ref": "builtin:perc.cowbell", "notes": [{"s": 0, "d": 0.25, "p": 56, "v": 90}]})["beat_box"]
        self.assertEqual(len(added["tracks"]), len(doc["tracks"]) + 1)
        gone = self.op(token, b["id"], "remove_track", {"track_id": next(t["id"] for t in added["tracks"] if t["role"] == "custom.extra")})["beat_box"]
        self.assertEqual(len(gone["tracks"]), len(doc["tracks"]))
        shifted = self.op(token, b["id"], "transpose", {"semitones": 2})["beat_box"]
        self.assertNotEqual(shifted["key"], doc["key"])

    def test_invalid_edits_are_rejected_without_creating_versions(self):
        token, project, job = self.setup_generation(style="funk", master_seed=3)
        b = job["boxes"][0]
        tid = self.box(token, b["id"])["document"]["tracks"][0]["id"]
        cases = [("set_bpm", {"bpm": 5}), ("set_bpm", {}), ("set_bpm", {"bpm": "rápido"}), ("nope", {}), ("swap_instrument", {"track_id": tid, "ref": "builtin:nada"}), ("swap_instrument", {"track_id": tid, "ref": "../../etc/passwd"}),
                 ("set_notes", {"track_id": tid, "notes": [{"s": 999, "d": 1, "p": 60, "v": 100}]}), ("set_notes", {"track_id": tid, "notes": "x"}), ("set_mixer", {"track_id": tid, "pan": 9}), ("set_mixer", {"track_id": tid, "cor": "red"}),
                 ("set_effects", {"track_id": tid, "effects": [{"type": "plugin_dll", "params": {}}]}), ("transpose", {"semitones": 99}), ("add_track", {"role": "papel_ruim", "name": "x", "ref": "builtin:perc.rim"}), ("rename", {"name": ""})]
        for op, args in cases:
            r = self.api("post", f"/api/v1/beat-boxes/{b['id']}/ops", token, {"op": op, "args": args})
            self.assertIn(r.status_code, (404, 422), (op, args, self.txt(r)))
        missing = self.api("post", f"/api/v1/beat-boxes/{b['id']}/ops", token, {"op": "set_mixer", "args": {"track_id": "trk_naoexiste", "volume_db": -3}})
        self.assertEqual((missing.status_code, missing.get_json()["error"]["code"]), (404, "track_not_found"))
        self.assertEqual(self.api("post", f"/api/v1/beat-boxes/{b['id']}/ops", token, {"op": "set_bpm", "args": {"bpm": 100}, "x": 1}).status_code, 422)
        self.assertEqual(self.box(token, b["id"])["head_number"], 1)  # nada foi gravado

    def test_regenerate_track_duplicate_delete_and_isolation_between_users(self):
        a_client, b_client = self.app.test_client(), self.app.test_client()
        ta = self.new_account("ana", "ana@exemplo.com", client=a_client)
        tb = self.new_account("bruno", "bruno@exemplo.com", client=b_client, ip="198.51.100.5")
        project = self.new_project(ta, client=a_client)
        job = self.generate(ta, project["id"], client=a_client, style="funk", master_seed=11)
        b = job["boxes"][0]
        doc = self.box(ta, b["id"], a_client)["document"]
        kick = next(t for t in doc["tracks"] if t["role"] == "kick")
        r = self.api("post", f"/api/v1/beat-boxes/{b['id']}/regenerate-track", ta, {"track_id": kick["id"], "seed": 424242}, a_client)
        self.assertEqual(r.status_code, 200, self.txt(r))
        new = r.get_json()["beat_box"]["document"]
        for old_t, new_t in zip(doc["tracks"], new["tracks"]):
            self.assertEqual(old_t == new_t, old_t["id"] != kick["id"])
        dup = self.api("post", f"/api/v1/beat-boxes/{b['id']}/duplicate", ta, client=a_client)
        self.assertEqual(dup.status_code, 201)
        copy = dup.get_json()["beat_box"]
        self.assertEqual((copy["origin"], copy["head_number"], copy["name"].endswith("(cópia)")), ("duplicate", 1, True))
        self.assertNotEqual(copy["id"], b["id"])
        # Bruno não enxerga nem altera nada da Ana
        for method, path, payload in (("get", f"/api/v1/beat-boxes/{b['id']}", None), ("post", f"/api/v1/beat-boxes/{b['id']}/ops", {"op": "set_bpm", "args": {"bpm": 100}}), ("post", f"/api/v1/beat-boxes/{b['id']}/undo", None),
                                      ("get", f"/api/v1/beat-boxes/{b['id']}/audio", None), ("post", f"/api/v1/beat-boxes/{b['id']}/export", {"format": "wav"}), ("delete", f"/api/v1/beat-boxes/{b['id']}", None),
                                      ("get", f"/api/v1/beat-boxes/{b['id']}/versions", None), ("get", f"/api/v1/projects/{project['id']}/beat-boxes", None), ("get", f"/api/v1/generations/{job['id']}", None)):
            self.assertEqual(self.api(method, path, tb, payload, b_client).status_code, 404, path)
        self.assertEqual(self.api("delete", f"/api/v1/beat-boxes/{copy['id']}", ta, client=a_client).status_code, 200)
        self.assertEqual(self.api("get", f"/api/v1/beat-boxes/{copy['id']}", ta, client=a_client).status_code, 404)
        self.assertEqual(len(self.api("get", f"/api/v1/projects/{project['id']}/beat-boxes", ta, client=a_client).get_json()["beat_boxes"]), 4)

    def test_render_is_cached_per_version_and_audio_reflects_edits(self):
        token, project, job = self.setup_generation(style="sertanejo", master_seed=8)
        bid = job["boxes"][0]["id"]
        a1 = self.audio(token, bid).data
        self.assertEqual(self.audio(token, bid).data, a1)  # mesma versão, mesmo arquivo (cache)
        self.op(token, bid, "set_bpm", {"bpm": 90})
        a2 = self.audio(token, bid).data
        self.assertNotEqual(len(a1), len(a2))
        self.assertEqual(self.audio(token, bid, version=1).data, a1)  # a versão original segue intacta
        r = self.api("post", f"/api/v1/beat-boxes/{bid}/render", token, {"version": 2})
        self.assertEqual(r.status_code, 200)
        self.assertAlmostEqual(r.get_json()["audio"]["duration_s"], 4 * 4 * 60 / 90, delta=0.02)
        self.assertEqual(self.api("get", f"/api/v1/beat-boxes/{bid}/audio?version=99", token).status_code, 404)
        self.assertEqual(self.api("get", f"/api/v1/beat-boxes/{bid}/audio?version=abc", token).status_code, 422)

    # ------------------------------------------------------------------ bancada
    def test_bench_combines_parts_without_touching_the_originals(self):
        token, project, job = self.setup_generation(style="funk", master_seed=21, bars=4)
        ids = [b["id"] for b in job["boxes"]]
        originals = [self.box(token, i)["version"]["document_hash"] for i in ids]
        compat = self.api("post", "/api/v1/beat-bench/compatibility", token, {"box_ids": ids}).get_json()["compatibility"]
        self.assertEqual(len(compat["others"]), 3)
        body = {"project_id": project["id"], "name": "Mix das caixas", "target_bpm": 128, "sources": [
            {"box_id": ids[0], "groups": ["drums"]}, {"box_id": ids[1], "groups": ["melody"]}, {"box_id": ids[2], "groups": ["bass"]}, {"box_id": ids[3], "groups": ["percussion"]}]}
        r = self.api("post", "/api/v1/beat-bench/combine", token, body)
        self.assertEqual(r.status_code, 201, self.txt(r))
        combo = r.get_json()["beat_box"]
        self.assertEqual((combo["origin"], combo["profile"], combo["bpm"], combo["head_number"]), ("combined", "combined", 128.0, 1))
        self.assertEqual({t["group"] for t in combo["tracks"]}, {"drums", "melody", "bass", "percussion"})
        self.assertTrue(all("source" in t for t in combo["document"]["tracks"]))
        self.assertEqual(len(r.get_json()["report"]), 4)
        self.assertEqual(originals, [self.box(token, i)["version"]["document_hash"] for i in ids])  # originais intactos
        self.assertEqual([self.box(token, i)["head_number"] for i in ids], [1, 1, 1, 1])
        wav = wav_info(self.audio(token, combo["id"]).data)
        self.assertAlmostEqual(wav["seconds"], 4 * 4 * 60 / 128, delta=0.02)
        self.assertEqual(len(self.api("get", f"/api/v1/projects/{project['id']}/beat-boxes", token).get_json()["beat_boxes"]), 5)
        self.op(token, combo["id"], "set_bpm", {"bpm": 120})  # editar a combinação também é versionado
        self.assertEqual(originals, [self.box(token, i)["version"]["document_hash"] for i in ids])

    def test_bench_rejections_and_key_transposition(self):
        token, project, job = self.setup_generation(style="trap", master_seed=2, tonic="C", mode="minor")
        ids = [b["id"] for b in job["boxes"]]
        dup = self.api("post", "/api/v1/beat-bench/combine", token, {"project_id": project["id"], "sources": [{"box_id": ids[0], "groups": ["drums"]}, {"box_id": ids[1], "groups": ["drums"]}]})
        self.assertEqual((dup.status_code, dup.get_json()["error"]["code"]), (409, "group_duplicate"))
        for bad in ({"project_id": project["id"], "sources": []}, {"project_id": project["id"], "sources": [{"box_id": "x", "groups": ["drums"]}]}, {"project_id": project["id"], "sources": [{"box_id": ids[0], "groups": ["voz"]}]},
                    {"project_id": project["id"], "sources": [{"box_id": ids[0], "groups": ["drums"]}], "target_key": {"tonic": "Z", "mode": "minor"}}, {"project_id": project["id"], "sources": [{"box_id": ids[0], "groups": ["drums"]}], "target_bpm": 500}):
            self.assertIn(self.api("post", "/api/v1/beat-bench/combine", token, bad).status_code, (409, 422, 404), bad)
        other = self.new_project(token, "Outro projeto")
        cross = self.api("post", "/api/v1/beat-bench/combine", token, {"project_id": other["id"], "sources": [{"box_id": ids[0], "groups": ["drums"]}]})
        self.assertEqual(cross.status_code, 404)  # caixa de outro projeto
        res = self.api("post", "/api/v1/beat-bench/combine", token, {"project_id": project["id"], "target_key": {"tonic": "F#", "mode": "minor"}, "sources": [{"box_id": ids[0], "groups": ["drums"]}, {"box_id": ids[1], "groups": ["bass", "melody"]}]})
        self.assertEqual(res.status_code, 201)
        report = res.get_json()["report"]
        self.assertTrue(all(r["semitone_shift"] != 0 for r in report if not r["compatibility"]["compatible"]))
        self.assertEqual(res.get_json()["beat_box"]["key"], {"tonic": "F#", "mode": "minor"})

    def test_bench_part_preview_volume_instrument_swap_and_save_as_new_project(self):
        token, project, job = self.setup_generation(style="funk", master_seed=9, bars=4)
        ids = [b["id"] for b in job["boxes"]]
        originals = [self.box(token, i)["version"]["document_hash"] for i in ids]
        full = wav_info(self.audio(token, ids[0]).data)
        part = self.api("get", f"/api/v1/beat-boxes/{ids[0]}/parts/drums/audio", token)
        self.assertEqual((part.status_code, part.mimetype), (200, "audio/wav"))
        self.assertAlmostEqual(wav_info(part.data)["seconds"], full["seconds"], delta=0.02)
        bass = self.api("get", f"/api/v1/beat-boxes/{ids[0]}/parts/bass/audio", token)
        self.assertNotEqual(part.data, bass.data)  # partes diferentes, áudios diferentes
        self.assertEqual(self.api("get", f"/api/v1/beat-boxes/{ids[0]}/parts/voz/audio", token).status_code, 422)
        self.assertEqual(self.api("get", f"/api/v1/beat-boxes/{ids[0]}/parts/drums/audio?version=abc", token).status_code, 422)
        self.assertEqual(originals, [self.box(token, i)["version"]["document_hash"] for i in ids])  # pré-escuta não altera nada
        other = self.app.test_client()
        t2 = self.new_account("bruno", "bruno@exemplo.com", client=other, ip="198.51.100.5")
        self.assertEqual(self.api("get", f"/api/v1/beat-boxes/{ids[0]}/parts/drums/audio", t2, client=other).status_code, 404)

        doc1 = self.box(token, ids[0])["document"]
        kick = next(t for t in doc1["tracks"] if t["role"] == "kick")
        body = {"project_id": project["id"], "name": "Mix ajustado", "sources": [
            {"box_id": ids[0], "groups": ["drums"], "volume_db": -6, "instruments": {kick["id"]: "builtin:kick.deep"}}, {"box_id": ids[2], "groups": ["bass"], "volume_db": 3}]}
        r = self.api("post", "/api/v1/beat-bench/combine", token, body)
        self.assertEqual(r.status_code, 201, self.txt(r))
        combo = r.get_json()["beat_box"]["document"]
        new_kick = next(t for t in combo["tracks"] if t["role"] == "kick")
        self.assertEqual(new_kick["instrument"]["ref"], "builtin:kick.deep")
        self.assertEqual(new_kick["mixer"]["volume_db"], max(-60.0, kick["mixer"]["volume_db"] - 6))
        self.assertFalse(any(t["mixer"]["mute"] or t["mixer"]["solo"] for t in combo["tracks"]))
        self.assertEqual(originals, [self.box(token, i)["version"]["document_hash"] for i in ids])
        for bad in ({"box_id": ids[0], "groups": ["drums"], "volume_db": 999}, {"box_id": ids[0], "groups": ["drums"], "instruments": {"trk_inexistente": "builtin:kick.deep"}},
                    {"box_id": ids[0], "groups": ["drums"], "instruments": {kick["id"]: "builtin:nada"}}, {"box_id": ids[0], "groups": ["drums"], "instruments": "x"}):
            self.assertEqual(self.api("post", "/api/v1/beat-bench/combine", token, {"project_id": project["id"], "sources": [bad]}).status_code, 422, bad)
        saved = self.api("post", "/api/v1/beat-bench/combine", token, {**body, "new_project_name": "Funk remixado"})
        self.assertEqual(saved.status_code, 201, self.txt(saved))
        new_project = saved.get_json()["project"]
        self.assertEqual(new_project["name"], "Funk remixado")
        self.assertEqual(len(self.api("get", f"/api/v1/projects/{new_project['id']}/beat-boxes", token).get_json()["beat_boxes"]), 1)
        self.assertEqual(len(self.api("get", f"/api/v1/projects/{project['id']}/beat-boxes", token).get_json()["beat_boxes"]), 5)  # o projeto original só ganhou a 1ª combinação
        self.assertEqual(originals, [self.box(token, i)["version"]["document_hash"] for i in ids])
        svc = self.app.extensions["fabrica"].bench
        svc.d.settings = replace(svc.d.settings, max_projects=2)
        limited = self.api("post", "/api/v1/beat-bench/combine", token, {**body, "new_project_name": "Mais um"})
        self.assertEqual((limited.status_code, limited.get_json()["error"]["code"]), (409, "project_limit"))

    # ------------------------------------------------------------------ biblioteca
    def test_catalog_preview_favorites(self):
        token = self.new_account()
        cat = self.api("get", "/api/v1/instruments", token).get_json()
        self.assertEqual(len([i for i in cat["instruments"] if i["origin"] == "builtin"]), 33)
        self.assertTrue(all(i["synthesized"] for i in cat["instruments"] if i["origin"] == "builtin"))
        self.assertEqual({k["ref"] for k in cat["kits"]}, {"builtin:kit.funk_classic", "builtin:kit.trap_dark", "builtin:kit.drill_uk", "builtin:kit.pagode_roda", "builtin:kit.sertanejo_pop"})
        self.assertEqual(set(cat["styles"]), {"funk", "trap", "drill", "pagode", "sertanejo"})
        self.assertIn("sintetizados", cat["synthesized_notice"])
        pv = self.api("get", "/api/v1/instruments/preview?ref=builtin:kick.punch", token)
        self.assertEqual((pv.status_code, pv.mimetype), (200, "audio/wav"))
        self.assertGreater(wav_info(pv.data)["seconds"], 0.2)
        self.assertEqual(self.api("get", "/api/v1/instruments/preview?ref=builtin:nada", token).status_code, 422)
        self.assertEqual(self.api("get", "/api/v1/instruments/preview?ref=builtin:lead.saw&pitch=abc", token).status_code, 400)
        self.assertEqual(self.api("put", "/api/v1/favorites", token, {"ref": "builtin:kick.deep"}).status_code, 200)
        self.assertIn("builtin:kick.deep", self.api("get", "/api/v1/instruments", token).get_json()["favorites"])
        self.assertEqual(self.api("delete", "/api/v1/favorites", token, {"ref": "builtin:kick.deep"}).status_code, 200)
        self.assertNotIn("builtin:kick.deep", self.api("get", "/api/v1/instruments", token).get_json()["favorites"])
        self.assertEqual(self.api("put", "/api/v1/favorites", token, {"ref": "builtin:nada"}).status_code, 404)

    def upload(self, token, content, filename="kick.wav", client=None, **form):  # noqa: ANN001, ANN003, ANN201
        data = {"file": (io.BytesIO(content), filename), "name": form.get("name", "Meu kick"), "category": form.get("category", "kick"), "kind": form.get("kind", "oneshot")}
        if "root_note" in form:
            data["root_note"] = str(form["root_note"])
        return (client or self.client).post("/api/v1/instruments/import", data=data, headers=bearer(token))

    def test_import_samples_use_them_in_generation_and_protect_them(self):
        a_client, b_client = self.app.test_client(), self.app.test_client()
        ta = self.new_account("ana", "ana@exemplo.com", client=a_client)
        tb = self.new_account("bruno", "bruno@exemplo.com", client=b_client, ip="198.51.100.5")
        up = self.upload(ta, make_wav(0.3, 90.0), client=a_client)
        self.assertEqual(up.status_code, 201, self.txt(up))
        sample = up.get_json()["sample"]
        self.assertEqual((sample["origin"], sample["synthesized"], sample["kind"]), ("user", False, "oneshot"))
        self.assertIn(sample["ref"], [i["ref"] for i in self.api("get", "/api/v1/instruments", ta, client=a_client).get_json()["instruments"]])
        self.assertNotIn(sample["ref"], [i["ref"] for i in self.api("get", "/api/v1/instruments", tb, client=b_client).get_json()["instruments"]])
        pv = self.api("get", f"/api/v1/instruments/preview?ref={sample['ref']}", ta, client=a_client)
        self.assertEqual(pv.status_code, 200)
        self.assertEqual(self.api("get", f"/api/v1/instruments/preview?ref={sample['ref']}", tb, client=b_client).status_code, 422)  # outro usuário não usa
        self.assertEqual(self.api("get", f"/api/v1/instruments/samples/{sample['id']}/audio", tb, client=b_client).status_code, 404)
        self.assertEqual(self.api("get", f"/api/v1/instruments/samples/{sample['id']}/audio", ta, client=a_client).status_code, 200)
        project = self.new_project(ta, client=a_client)
        job = self.generate(ta, project["id"], client=a_client, style="trap", master_seed=1, instruments={"kick": sample["ref"]})
        self.assertEqual(job["status"], "succeeded", job)
        for b in job["boxes"]:
            self.assertEqual(next(t for t in b["tracks"] if t["role"] == "kick")["instrument"], sample["ref"])
            self.assertGreater(wav_info(self.audio(ta, b["id"], client=a_client).data)["seconds"], 1)
        inuse = self.api("delete", f"/api/v1/instruments/samples/{sample['id']}", ta, client=a_client)
        self.assertEqual((inuse.status_code, inuse.get_json()["error"]["code"]), (409, "sample_in_use"))
        self.assertEqual(self.api("delete", f"/api/v1/instruments/samples/{sample['id']}", tb, client=b_client).status_code, 404)
        other_pid = self.new_project(tb, client=b_client)["id"]
        stolen = self.api("post", f"/api/v1/projects/{other_pid}/generations", tb, {"style": "trap", "instruments": {"kick": sample["ref"]}}, b_client)
        self.assertEqual(stolen.status_code, 422)  # não dá para usar o sample de outra pessoa
        for b in job["boxes"]:
            self.api("delete", f"/api/v1/beat-boxes/{b['id']}", ta, client=a_client)
        unused = self.upload(ta, make_wav(0.2, 200.0), client=a_client, name="descartável")
        self.assertEqual(self.api("delete", f"/api/v1/instruments/samples/{unused.get_json()['sample']['id']}", ta, client=a_client).status_code, 200)

    def test_sample_import_rejects_hostile_or_invalid_files(self):
        token = self.new_account()
        good = make_wav()
        for content, name, codes in ((b"<?php system($_GET['c']); ?>", "x.wav", (415,)), (b"MZ" + b"\x00" * 200, "x.wav", (415,)), (good[:-3000], "x.wav", (400,)),
                                     (make_wav(0.5, 0.0), "silencio.wav", (400,)), (b"", "vazio.wav", (400, 415)), (b"RIFF" + b"\x00" * (21 * 1024 * 1024), "grande.wav", (413,))):
            r = self.upload(token, content, name)
            self.assertIn(r.status_code, codes, (name, self.txt(r)))
        self.assertEqual(self.upload(token, good, category="voz").status_code, 422)
        self.assertEqual(self.upload(token, good, name="").status_code, 422)
        self.assertEqual(self.upload(token, good, kind="melodic").status_code, 422)  # melódico exige nota raiz
        ok = self.upload(token, good, kind="melodic", root_note=60, category="lead")
        self.assertEqual(ok.status_code, 201)
        self.assertEqual(self.client.post("/api/v1/instruments/import", data={"name": "x"}, headers=bearer(token)).status_code, 400)
        self.assertEqual(self.client.post("/api/v1/instruments/import", data={"file": (io.BytesIO(good), "a.wav")}).status_code, 401)

    def test_custom_kits(self):
        token = self.new_account()
        r = self.api("post", "/api/v1/drum-kits", token, {"name": "Meu kit", "pieces": {"kick": "builtin:kick.deep", "snare": "builtin:snare.pop"}})
        self.assertEqual(r.status_code, 201)
        kit = r.get_json()["kit"]
        self.assertTrue(any(k["ref"] == kit["ref"] for k in self.api("get", "/api/v1/instruments", token).get_json()["kits"]))
        upd = self.api("patch", f"/api/v1/drum-kits/{kit['id']}", token, {"name": "Renomeado"})
        self.assertEqual(upd.get_json()["kit"]["name"], "Renomeado")
        job = self.generate(token, self.new_project(token)["id"], style="trap", kit=kit["ref"], master_seed=4)
        self.assertEqual(job["status"], "succeeded")
        for b in job["boxes"]:
            tracks = {t["role"]: t["instrument"] for t in b["tracks"]}
            self.assertEqual((tracks["kick"], tracks["snare"]), ("builtin:kick.deep", "builtin:snare.pop"))
        for bad in ({"name": "x", "pieces": {}}, {"name": "x", "pieces": {"kick": "builtin:nada"}}, {"name": "x", "pieces": {"xyz": "builtin:kick.deep"}}, {"name": "", "pieces": {"kick": "builtin:kick.deep"}}):
            self.assertEqual(self.api("post", "/api/v1/drum-kits", token, bad).status_code, 422, bad)
        other = self.app.test_client()
        t2 = self.new_account("bruno", "bruno@exemplo.com", client=other, ip="198.51.100.5")
        self.assertEqual(self.api("patch", f"/api/v1/drum-kits/{kit['id']}", t2, {"name": "x"}, other).status_code, 404)
        self.assertEqual(self.api("delete", f"/api/v1/drum-kits/{kit['id']}", t2, client=other).status_code, 404)
        self.assertEqual(self.api("delete", f"/api/v1/drum-kits/{kit['id']}", token).status_code, 200)

    # ------------------------------------------------------------------ exportação
    def test_exports_are_real_files(self):
        token, project, job = self.setup_generation(style="pagode", master_seed=31, bars=4)
        b = job["boxes"][1]
        view = self.box(token, b["id"])
        seconds = view["length_bars"] * 4 * 60 / view["bpm"]

        def export(fmt, options=None, expect=200):  # noqa: ANN001, ANN202
            r = self.api("post", f"/api/v1/beat-boxes/{b['id']}/export", token, {"format": fmt, "options": options or {}})
            self.assertEqual(r.status_code, expect, self.txt(r))
            return r

        wav16 = export("wav", {"bit_depth": 16, "sample_rate": 44100})
        self.assertIn("attachment", wav16.headers["Content-Disposition"])
        i16 = wav_info(wav16.data)
        self.assertEqual((i16["width"], i16["rate"]), (2, 44100))
        self.assertAlmostEqual(i16["seconds"], seconds, delta=0.02)
        i24 = wav_info(export("wav", {"bit_depth": 24, "sample_rate": 48000}).data)
        self.assertEqual((i24["width"], i24["rate"]), (3, 48000))
        self.assertAlmostEqual(i24["seconds"], seconds, delta=0.03)
        mid = export("midi")
        self.assertEqual(mid.data[:4], b"MThd")
        self.assertEqual(mid.mimetype, "audio/midi")
        stems = zipfile.ZipFile(io.BytesIO(export("stems", {"bit_depth": 16}).data))
        manifest = json.loads(stems.read("manifest.json"))
        lengths = {wav_info(stems.read(n))["frames"] for n in manifest["stems"].values()}
        self.assertEqual(len(lengths), 1)
        self.assertTrue({"percussion.wav", "bass.wav"} <= set(manifest["stems"].values()))
        import shutil

        if shutil.which("ffmpeg"):
            mp3 = export("mp3", {"bitrate_kbps": 128})
            self.assertEqual(mp3.mimetype, "audio/mpeg")
            self.assertTrue(mp3.data[:3] == b"ID3" or mp3.data[0] == 0xFF)
        svc = self.app.extensions["fabrica"].exports
        svc.d.settings = replace(svc.d.settings, ffmpeg_path="ffmpeg-inexistente")
        nomp3 = export("mp3", expect=503)
        self.assertEqual(nomp3.get_json()["error"]["code"], "ffmpeg_missing")
        for fmt, opts in (("ogg", {}), ("wav", {"bit_depth": 12}), ("wav", {"sample_rate": 1234}), ("mp3", {"bitrate_kbps": 33}), (None, {})):
            self.assertEqual(self.api("post", f"/api/v1/beat-boxes/{b['id']}/export", token, {"format": fmt, "options": opts}).status_code, 422, (fmt, opts))

    def test_studio_events_are_audited_without_content(self):
        token, project, job = self.setup_generation(style="funk", master_seed=1)
        self.op(token, job["boxes"][0]["id"], "set_bpm", {"bpm": 101})
        self.api("post", f"/api/v1/beat-boxes/{job['boxes'][0]['id']}/export", token, {"format": "midi"})
        events = [e["event"] for e in self.audit_entries()]
        for expected in ("studio.project.create", "studio.generation.start", "studio.box.edit", "studio.export"):
            self.assertIn(expected, events)
        self.assertNotIn(token, json.dumps(self.audit_entries(), default=str))
