import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { test } from "node:test";
import { ApiError } from "../services/http";
import { errorMessage } from "../utils/errors";
import { FX_SPECS, defaultParams } from "../utils/fx";
import { bpmLabel, clock, keyLabel, midiName, slotOf } from "../utils/format";
import { matchPath, safeInternalPath } from "../utils/paths";

test("redirecionamento só para caminhos internos", () => {
  for (const bad of ["https://evil.example", "//evil.example", "javascript:alert(1)", "\\\\evil", "evil", "", null, undefined]) assert.equal(safeInternalPath(bad as string | null), "/", String(bad));
  assert.equal(safeInternalPath("/projects/1?x=2"), "/projects/1?x=2");
});
test("rotas com parâmetros", () => {
  assert.deepEqual(matchPath("/projects/:id", "/projects/abc"), { id: "abc" });
  assert.equal(matchPath("/projects/:id", "/projects"), null);
  assert.equal(matchPath("/login", "/register"), null);
  assert.deepEqual(matchPath("/", "/"), {});
});
test("rótulos musicais", () => {
  assert.equal(keyLabel({ tonic: "F#", mode: "minor" }), "F# menor");
  assert.equal(keyLabel(null), "sem tom");
  assert.equal(bpmLabel(130), "130 BPM");
  assert.equal(bpmLabel(97.5), "97.5 BPM");
  assert.equal(clock(75), "1:15");
  assert.equal(midiName(60), "C4");
  assert.equal(slotOf({ slot: 3, origin: "generated" }), "3");
  assert.equal(slotOf({ slot: null, origin: "combined" }), "c");
  assert.equal(slotOf({ slot: null, origin: "duplicate" }), "x");
});
test("mensagens de erro em português, sem vazar detalhes técnicos", () => {
  assert.match(errorMessage(new ApiError(401, "invalid_credentials", "x")), /incorretos/);
  assert.match(errorMessage(new ApiError(429, "rate_limited", "x", [], 600)), /10 min/);
  assert.match(errorMessage(new ApiError(422, "validation_error", "x", [{ field: "password", code: "password_too_short" }])), /10 caracteres/);
  assert.match(errorMessage(new TypeError("fetch failed")), /conectar ao servidor/);
});
test("faixas dos efeitos na interface = faixas validadas pelo servidor (backend/app/music/fx_specs.py)", (t) => {
  const backend = join(import.meta.dirname, "..", "..", "..", "backend");
  const run = spawnSync("python3", ["-c", "import json; from app.music.fx_specs import EFFECT_SPECS; print(json.dumps(EFFECT_SPECS))"], { cwd: backend, encoding: "utf8" });
  if (run.status !== 0) { t.skip("Python indisponível neste ambiente"); return; }
  const server = JSON.parse(run.stdout) as Record<string, Record<string, unknown[]>>;
  assert.deepEqual(Object.keys(FX_SPECS).sort(), Object.keys(server).sort());
  for (const [type, params] of Object.entries(server)) {
    assert.deepEqual(Object.keys(FX_SPECS[type]!).sort(), Object.keys(params).sort(), type);
    for (const [name, spec] of Object.entries(params)) {
      const ui = FX_SPECS[type]![name]!;
      if ("options" in ui) assert.deepEqual(ui.options, spec, `${type}.${name}`);
      else assert.deepEqual([ui.min, ui.max, ui.def], spec, `${type}.${name}`);
    }
    assert.ok(Object.keys(defaultParams(type)).length > 0);
  }
});
