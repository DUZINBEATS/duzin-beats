import type { FieldIssue, SessionPayload } from "../types/api";

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details: FieldIssue[];
  readonly retryAfterSeconds: number | null;
  constructor(status: number, code: string, message: string, details: FieldIssue[] = [], retryAfterSeconds: number | null = null) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export interface ApiClientOptions {
  baseUrl: string;
  fetchImpl?: typeof fetch;
  readCookie?: (names: readonly string[]) => string | null;
  lock?: <T>(fn: () => Promise<T>) => Promise<T>;
}
export interface RequestOptions { method?: string; body?: unknown; form?: FormData; auth?: boolean; retry?: boolean; signal?: AbortSignal }

const CSRF_COOKIES = ["__Secure-fb_csrf", "fb_csrf"] as const;

function browserCookie(names: readonly string[]): string | null {
  for (const part of document.cookie.split(";")) {
    const [rawName, ...rest] = part.trim().split("=");
    if (rawName && names.includes(rawName)) return decodeURIComponent(rest.join("="));
  }
  return null;
}

async function browserLock<T>(fn: () => Promise<T>): Promise<T> {
  // Web Locks coordena abas: duas abas nunca renovam o mesmo refresh token ao mesmo tempo (evita falso "reuso").
  const locks = (navigator as Navigator & { locks?: { request<R>(name: string, cb: () => Promise<R>): Promise<R> } }).locks;
  return locks ? locks.request("fabrica-refresh", fn) : fn();
}

export function createApiClient(options: ApiClientOptions) {
  const fetchImpl = options.fetchImpl ?? ((...args: Parameters<typeof fetch>) => fetch(...args));
  const readCookie = options.readCookie ?? browserCookie;
  const lock = options.lock ?? browserLock;
  let accessToken: string | null = null; // SÓ em memória: nunca localStorage/sessionStorage
  let refreshing: Promise<SessionPayload | null> | null = null;
  let onSessionLost: (() => void) | null = null;

  async function toError(res: Response): Promise<ApiError> {
    let body: { error?: { code?: string; message?: string; details?: FieldIssue[] } } = {};
    try { body = await res.json(); } catch { /* corpo não-JSON */ }
    const retry = res.headers.get("Retry-After");
    return new ApiError(res.status, body.error?.code ?? "http_error", body.error?.message ?? "Não foi possível concluir a operação.", body.error?.details ?? [], retry ? Number(retry) || null : null);
  }

  async function csrfToken(): Promise<string> {
    const existing = readCookie(CSRF_COOKIES);
    if (existing) return existing;
    const res = await fetchImpl(`${options.baseUrl}/auth/csrf`, { credentials: "include", headers: { Accept: "application/json" } });
    if (!res.ok) throw await toError(res);
    return ((await res.json()) as { csrf_token: string }).csrf_token;
  }

  async function doRefresh(): Promise<SessionPayload | null> {
    const token = await csrfToken();
    const res = await fetchImpl(`${options.baseUrl}/auth/refresh`, { method: "POST", credentials: "include", headers: { Accept: "application/json", "X-CSRF-Token": token } });
    if (!res.ok) { accessToken = null; return null; }
    const session = (await res.json()) as SessionPayload;
    accessToken = session.access_token;
    return session;
  }

  /** Renovação com "voo único": várias requisições com 401 compartilham UMA renovação. */
  function refreshSession(): Promise<SessionPayload | null> {
    if (!refreshing) refreshing = lock(doRefresh).finally(() => { refreshing = null; });
    return refreshing;
  }

  async function rawFetch(path: string, opts: RequestOptions): Promise<Response> {
    const headers: Record<string, string> = { Accept: "application/json" };
    let body: BodyInit | undefined;
    if (opts.form) body = opts.form;
    else if (opts.body !== undefined) { headers["Content-Type"] = "application/json"; body = JSON.stringify(opts.body); }
    if (opts.auth !== false && accessToken) headers.Authorization = `Bearer ${accessToken}`;
    return fetchImpl(`${options.baseUrl}${path}`, { method: opts.method ?? "GET", headers, body, credentials: "include", signal: opts.signal });
  }

  async function send(path: string, opts: RequestOptions = {}): Promise<Response> {
    let res = await rawFetch(path, opts);
    if (res.status === 401 && opts.auth !== false && opts.retry !== false) {
      const session = await refreshSession();
      if (!session) { onSessionLost?.(); throw await toError(res); }
      res = await rawFetch(path, { ...opts, retry: false });
    }
    if (!res.ok) throw await toError(res);
    return res;
  }

  return {
    setAccessToken(token: string | null) { accessToken = token; },
    getAccessToken: () => accessToken,
    setSessionLostHandler(handler: (() => void) | null) { onSessionLost = handler; },
    refreshSession,
    csrfToken,
    async request<T>(path: string, opts: RequestOptions = {}): Promise<T> {
      const res = await send(path, opts);
      return res.status === 204 ? (undefined as T) : ((await res.json()) as T);
    },
    async blob(path: string, opts: RequestOptions = {}): Promise<{ blob: Blob; filename: string | null }> {
      const res = await send(path, opts);
      const disp = res.headers.get("Content-Disposition") ?? "";
      const match = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(disp);
      return { blob: await res.blob(), filename: match?.[1] ? decodeURIComponent(match[1]) : null };
    },
    async cookieRequest<T>(path: string, method = "POST"): Promise<T> {
      const token = await csrfToken();
      const res = await fetchImpl(`${options.baseUrl}${path}`, { method, credentials: "include", headers: { Accept: "application/json", "X-CSRF-Token": token } });
      if (!res.ok) throw await toError(res);
      return (await res.json()) as T;
    },
  };
}

export type ApiClient = ReturnType<typeof createApiClient>;
