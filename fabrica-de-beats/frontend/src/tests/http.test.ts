import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { ApiError, createApiClient } from "../services/http";

type Call = { url: string; init: RequestInit };
function fakeFetch(handler: (url: string, init: RequestInit, n: number) => { status?: number; body?: unknown; headers?: Record<string, string> }) {
  const calls: Call[] = [];
  const impl = (async (input: RequestInfo | URL, init: RequestInit = {}) => {
    calls.push({ url: String(input), init });
    const r = handler(String(input), init, calls.length);
    return new Response(r.body === undefined ? null : JSON.stringify(r.body), { status: r.status ?? 200, headers: { "Content-Type": "application/json", ...(r.headers ?? {}) } });
  }) as typeof fetch;
  return { impl, calls };
}
const session = (token: string) => ({ access_token: token, token_type: "Bearer", expires_in: 900, user: { id: "u", username: "ana", display_name: "Ana", email: "a@b.co", email_verified: true, role: "user" } });
const noLock = async <T,>(fn: () => Promise<T>) => fn();
const auth = (init: RequestInit) => (init.headers as Record<string, string>).Authorization;

test("envia o Bearer só quando há token e nunca em rotas sem auth", async () => {
  const { impl, calls } = fakeFetch(() => ({ body: { ok: true } }));
  const c = createApiClient({ baseUrl: "/api/v1", fetchImpl: impl, readCookie: () => "csrf", lock: noLock });
  await c.request("/x");
  assert.equal(auth(calls[0]!.init), undefined);
  c.setAccessToken("tok");
  await c.request("/x");
  await c.request("/y", { auth: false });
  assert.equal(auth(calls[1]!.init), "Bearer tok");
  assert.equal(auth(calls[2]!.init), undefined);
  assert.equal(calls[1]!.init.credentials, "include");
});

test("401 -> renova UMA vez (com CSRF) e repete a requisição com o token novo", async () => {
  const { impl, calls } = fakeFetch((url, init) => {
    if (url.endsWith("/auth/refresh")) return { body: session("novo") };
    return auth(init) === "Bearer novo" ? { body: { data: 1 } } : { status: 401, body: { error: { code: "unauthorized", message: "x" } } };
  });
  const c = createApiClient({ baseUrl: "/api/v1", fetchImpl: impl, readCookie: () => "csrf-token", lock: noLock });
  c.setAccessToken("velho");
  assert.deepEqual(await c.request("/projects"), { data: 1 });
  const refresh = calls.find((x) => x.url.endsWith("/auth/refresh"))!;
  assert.equal((refresh.init.headers as Record<string, string>)["X-CSRF-Token"], "csrf-token");
  assert.equal(refresh.init.method, "POST");
  assert.equal(calls.filter((x) => x.url.endsWith("/projects")).length, 2);
  assert.equal(c.getAccessToken(), "novo");
});

test("várias requisições com 401 ao mesmo tempo compartilham uma única renovação", async () => {
  let refreshes = 0;
  const { impl } = fakeFetch((url, init) => {
    if (url.endsWith("/auth/refresh")) { refreshes += 1; return { body: session("novo") }; }
    return auth(init) === "Bearer novo" ? { body: { ok: 1 } } : { status: 401, body: { error: { code: "unauthorized", message: "x" } } };
  });
  const c = createApiClient({ baseUrl: "/api/v1", fetchImpl: impl, readCookie: () => "csrf", lock: noLock });
  c.setAccessToken("velho");
  await Promise.all([c.request("/a"), c.request("/b"), c.request("/c"), c.request("/d")]);
  assert.equal(refreshes, 1);
});

test("renovação que falha avisa a aplicação e lança ApiError 401", async () => {
  let lost = 0;
  const { impl } = fakeFetch((url) => (url.endsWith("/auth/refresh") ? { status: 401, body: { error: { code: "session_invalid", message: "expirou" } } } : { status: 401, body: { error: { code: "unauthorized", message: "x" } } }));
  const c = createApiClient({ baseUrl: "/api/v1", fetchImpl: impl, readCookie: () => "csrf", lock: noLock });
  c.setSessionLostHandler(() => { lost += 1; });
  c.setAccessToken("velho");
  await assert.rejects(c.request("/projects"), (e: unknown) => e instanceof ApiError && e.status === 401);
  assert.equal(lost, 1);
  assert.equal(c.getAccessToken(), null);
});

test("login com senha errada (auth:false) NÃO dispara renovação", async () => {
  const { impl, calls } = fakeFetch(() => ({ status: 401, body: { error: { code: "invalid_credentials", message: "E-mail ou senha incorretos." } } }));
  const c = createApiClient({ baseUrl: "/api/v1", fetchImpl: impl, readCookie: () => "csrf", lock: noLock });
  await assert.rejects(c.request("/auth/login", { method: "POST", auth: false, body: { email: "a", password: "b" } }), (e: unknown) => e instanceof ApiError && e.code === "invalid_credentials");
  assert.equal(calls.length, 1);
});

test("sem cookie CSRF, busca /auth/csrf antes de renovar", async () => {
  const { impl, calls } = fakeFetch((url) => (url.endsWith("/auth/csrf") ? { body: { csrf_token: "abc.def" } } : { body: session("t") }));
  const c = createApiClient({ baseUrl: "/api/v1", fetchImpl: impl, readCookie: () => null, lock: noLock });
  const s = await c.refreshSession();
  assert.equal(s?.access_token, "t");
  assert.ok(calls[0]!.url.endsWith("/auth/csrf"));
  assert.equal((calls[1]!.init.headers as Record<string, string>)["X-CSRF-Token"], "abc.def");
});

test("ApiError traz código, detalhes e Retry-After (429)", async () => {
  const { impl } = fakeFetch(() => ({ status: 429, headers: { "Retry-After": "120" }, body: { error: { code: "rate_limited", message: "calma", details: [{ field: "x", code: "y" }] } } }));
  const c = createApiClient({ baseUrl: "/api/v1", fetchImpl: impl, readCookie: () => "c", lock: noLock });
  await assert.rejects(c.request("/p", { auth: false }), (e: unknown) => e instanceof ApiError && e.status === 429 && e.retryAfterSeconds === 120 && e.details[0]?.code === "y");
});

test("envia FormData sem forçar Content-Type (o navegador define o boundary)", async () => {
  const { impl, calls } = fakeFetch(() => ({ body: {} }));
  const c = createApiClient({ baseUrl: "/api/v1", fetchImpl: impl, readCookie: () => "c", lock: noLock });
  const form = new FormData();
  form.append("file", new Blob(["x"]), "a.wav");
  await c.request("/instruments/import", { method: "POST", form });
  assert.equal((calls[0]!.init.headers as Record<string, string>)["Content-Type"], undefined);
  assert.ok(calls[0]!.init.body instanceof FormData);
});

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => { const p = join(dir, f); return statSync(p).isDirectory() ? (f === "tests" ? [] : sources(p)) : /\.(ts|tsx)$/.test(f) ? [p] : []; });
}
test("o código-fonte nunca usa armazenamento do navegador para tokens, innerHTML, eval nem scripts inline", () => {
  const root = join(import.meta.dirname, "..");
  const forbidden = [/localStorage/, /sessionStorage/, /dangerouslySetInnerHTML/, /\.innerHTML\s*=/, /\beval\s*\(/, /new Function\(/, /document\.write\(/];
  for (const file of sources(root)) {
    const text = readFileSync(file, "utf8").replace(/\/\/.*$/gm, "").replace(/\/\*[\s\S]*?\*\//g, "");
    for (const re of forbidden) assert.doesNotMatch(text, re, `${file} usa ${re}`);
  }
});
