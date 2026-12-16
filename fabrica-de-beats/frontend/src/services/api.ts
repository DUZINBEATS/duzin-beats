import type { AdminOverview, AdminUser, AssistantAction, AssistantMessage, AssistantStatus, Conversation, PaymentView, Plan, ReferenceView, SubscriptionView, UsageKind, UsageLine, BenchReport, Levels, BoxSummary, BoxView, Catalog, Compatibility, Generation, HistoryItem, InstrumentItem, KitItem, Project, SessionPayload, User } from "../types/api";
import { createApiClient } from "./http";

export const client = createApiClient({ baseUrl: "/api/v1" });
const json = (body: unknown) => ({ body });

export const authApi = {
  register: (payload: { username: string; email: string; password: string; display_name?: string; accept_terms: boolean; website: string }) => client.request<{ message: string }>("/auth/register", { method: "POST", auth: false, ...json(payload) }),
  verifyEmail: (token: string) => client.request<{ message: string }>("/auth/verify-email", { method: "POST", auth: false, ...json({ token }) }),
  resend: (email: string) => client.request<{ message: string }>("/auth/resend-verification", { method: "POST", auth: false, ...json({ email }) }),
  login: async (email: string, password: string): Promise<SessionPayload> => {
    const session = await client.request<SessionPayload>("/auth/login", { method: "POST", auth: false, ...json({ email, password }) });
    client.setAccessToken(session.access_token);
    return session;
  },
  logout: () => client.cookieRequest<{ message: string }>("/auth/logout"),
  forgot: (email: string) => client.request<{ message: string }>("/auth/password/forgot", { method: "POST", auth: false, ...json({ email }) }),
  reset: (token: string, newPassword: string) => client.request<{ message: string }>("/auth/password/reset", { method: "POST", auth: false, ...json({ token, new_password: newPassword }) }),
  me: () => client.request<{ user: User }>("/users/me"),
};

export const studioApi = {
  catalog: () => client.request<Catalog>("/instruments"),
  projects: () => client.request<{ projects: Project[] }>("/projects"),
  createProject: (name: string, referenceUrl?: string) => client.request<{ project: Project }>("/projects", { method: "POST", ...json({ name, ...(referenceUrl ? { reference_url: referenceUrl } : {}) }) }),
  project: (id: string) => client.request<{ project: Project }>(`/projects/${id}`),
  updateProject: (id: string, patch: { name?: string; reference_url?: string }) => client.request<{ project: Project }>(`/projects/${id}`, { method: "PATCH", ...json(patch) }),
  deleteProject: (id: string) => client.request<{ message: string }>(`/projects/${id}`, { method: "DELETE" }),
  boxes: (projectId: string) => client.request<{ beat_boxes: BoxSummary[] }>(`/projects/${projectId}/beat-boxes`),
  startGeneration: (projectId: string, params: Record<string, unknown>) => client.request<{ generation: Generation }>(`/projects/${projectId}/generations`, { method: "POST", ...json(params) }),
  generation: (id: string) => client.request<{ generation: Generation }>(`/generations/${id}`),
  box: (id: string, version?: number) => client.request<{ beat_box: BoxView }>(`/beat-boxes/${id}${version ? `?version=${version}` : ""}`),
  op: (id: string, op: string, args: Record<string, unknown>) => client.request<{ beat_box: BoxView }>(`/beat-boxes/${id}/ops`, { method: "POST", ...json({ op, args }) }),
  regenerateTrack: (id: string, trackId: string) => client.request<{ beat_box: BoxView }>(`/beat-boxes/${id}/regenerate-track`, { method: "POST", ...json({ track_id: trackId }) }),
  undo: (id: string) => client.request<{ beat_box: BoxView }>(`/beat-boxes/${id}/undo`, { method: "POST" }),
  redo: (id: string) => client.request<{ beat_box: BoxView }>(`/beat-boxes/${id}/redo`, { method: "POST" }),
  restore: (id: string, number: number) => client.request<{ beat_box: BoxView }>(`/beat-boxes/${id}/restore`, { method: "POST", ...json({ number }) }),
  regenerateBox: (id: string) => client.request<{ beat_box: BoxView }>(`/beat-boxes/${id}/regenerate`, { method: "POST", ...json({}) }),
  regenerateGroup: (id: string, group: string) => client.request<{ beat_box: BoxView }>(`/beat-boxes/${id}/regenerate-group`, { method: "POST", ...json({ group }) }),
  duplicate: (id: string) => client.request<{ beat_box: BoxView }>(`/beat-boxes/${id}/duplicate`, { method: "POST" }),
  deleteBox: (id: string) => client.request<{ message: string }>(`/beat-boxes/${id}`, { method: "DELETE" }),
  history: (id: string) => client.request<{ versions: HistoryItem[] }>(`/beat-boxes/${id}/versions`),
  audio: (id: string, version: number) => client.blob(`/beat-boxes/${id}/audio?version=${version}`),
  exportBox: (id: string, format: string, options: Record<string, unknown>, version?: number) => client.blob(`/beat-boxes/${id}/export`, { method: "POST", ...json({ format, options, version }) }),
  levels: (id: string, version: number) => client.request<Levels>(`/beat-boxes/${id}/levels?version=${version}`),
  partAudio: (id: string, group: string, version: number) => client.blob(`/beat-boxes/${id}/parts/${group}/audio?version=${version}`),
  compatibility: (boxIds: string[]) => client.request<{ compatibility: Compatibility }>("/beat-bench/compatibility", { method: "POST", ...json({ box_ids: boxIds }) }),
  combine: (body: Record<string, unknown>) => client.request<{ beat_box: BoxView; report: BenchReport[]; project: Project | null }>("/beat-bench/combine", { method: "POST", ...json(body) }),
  preview: (ref: string, pitch?: number) => client.blob(`/instruments/preview?ref=${encodeURIComponent(ref)}${pitch !== undefined ? `&pitch=${pitch}` : ""}`),
  importSample: (form: FormData) => client.request<{ sample: InstrumentItem }>("/instruments/import", { method: "POST", form }),
  deleteSample: (id: string) => client.request<{ message: string }>(`/instruments/samples/${id}`, { method: "DELETE" }),
  createKit: (name: string, pieces: Record<string, string>) => client.request<{ kit: KitItem }>("/drum-kits", { method: "POST", ...json({ name, pieces }) }),
  deleteKit: (id: string) => client.request<{ message: string }>(`/drum-kits/${id}`, { method: "DELETE" }),
  favorite: (ref: string, on: boolean) => client.request<{ message: string }>("/favorites", { method: on ? "PUT" : "DELETE", ...json({ ref }) }),
};

export const billingApi = {
  plans: () => client.request<{ plans: Plan[]; payments_enabled: boolean; notice: string }>("/billing/plans", { auth: false }),
  subscription: () => client.request<SubscriptionView>("/billing/subscription"),
  checkout: (plan: string, method: "pix" | "card") => client.request<{ payment: PaymentView }>("/billing/checkout", { method: "POST", ...json({ plan, method }) }),
  payments: () => client.request<{ payments: PaymentView[] }>("/billing/payments"),
  payment: (id: string) => client.request<{ payment: PaymentView }>(`/billing/payments/${id}`),
  cancel: () => client.request<SubscriptionView>("/billing/cancel", { method: "POST", ...json({}) }),
  resume: () => client.request<SubscriptionView>("/billing/resume", { method: "POST", ...json({}) }),
  downgrade: (plan: string) => client.request<SubscriptionView>("/billing/downgrade", { method: "POST", ...json({ plan }) }),
  usage: () => client.request<{ events: { kind: UsageKind; amount: number; reason: string; at: string }[] }>("/billing/usage"),
};

export const accountApi = {
  exportData: () => client.blob("/users/me/export"),
  deleteAccount: (password: string, confirm: string) => client.request<{ deleted: boolean }>("/users/me", { method: "DELETE", ...json({ password, confirm }) }),
};

export const referenceApi = {
  list: (projectId: string) => client.request<{ references: ReferenceView[] }>(`/projects/${projectId}/references`),
  upload: (projectId: string, file: File, authorized: boolean) => { const form = new FormData(); form.append("file", file); form.append("authorized", authorized ? "true" : "false"); return client.request<{ reference: ReferenceView }>(`/projects/${projectId}/references`, { method: "POST", form }); },
  get: (id: string) => client.request<{ reference: ReferenceView }>(`/references/${id}`),
  retry: (id: string) => client.request<{ reference: ReferenceView }>(`/references/${id}/retry`, { method: "POST" }),
  audio: (id: string) => client.blob(`/references/${id}/audio`),
  remove: (id: string) => client.request<unknown>(`/references/${id}`, { method: "DELETE" }),
};

export const adminApi = {
  overview: () => client.request<AdminOverview>("/admin/overview"),
  users: (query: string) => client.request<{ users: AdminUser[] }>(`/admin/users?query=${encodeURIComponent(query)}`),
  user: (id: string) => client.request<{ user: AdminUser; subscription: SubscriptionView; payments: PaymentView[] }>(`/admin/users/${id}`),
  grantPlan: (id: string, plan: string, days: number, reason: string) => client.request<SubscriptionView>(`/admin/users/${id}/plan`, { method: "POST", ...json({ plan, days, reason }) }),
  credits: (id: string, kind: string, amount: number, reason: string) => client.request<SubscriptionView>(`/admin/users/${id}/credits`, { method: "POST", ...json({ kind, amount, reason }) }),
  setStatus: (id: string, status: "active" | "suspended", reason: string) => client.request<{ user: AdminUser }>(`/admin/users/${id}/status`, { method: "POST", ...json({ status, reason }) }),
  payments: (status = "") => client.request<{ payments: (PaymentView & { user_id: string | null; provider: string; provider_payment_id: string | null })[] }>(`/admin/payments${status ? `?status=${status}` : ""}`),
  reconcile: () => client.request<{ checked: number; updated: number; expired: number; errors: number }>("/admin/billing/reconcile", { method: "POST", ...json({}) }),
  plans: () => client.request<{ plans: Plan[] }>("/admin/plans"),
  updatePlan: (slug: string, fields: Record<string, unknown>) => client.request<{ plan: Plan }>(`/admin/plans/${slug}`, { method: "PUT", ...json(fields) }),
  generations: (status = "") => client.request<{ generations: { id: string; owner_id: string; status: string; stage: string; progress: number; attempts: number; error_code: string | null; error_message: string | null; style: string | null; created_at: string }[] }>(`/admin/generations${status ? `?status=${status}` : ""}`),
  audit: (prefix = "") => client.request<{ events: { event: string; outcome: string; actor_id: string | null; target_type: string | null; target_id: string | null; at: string }[] }>(`/admin/audit?prefix=${encodeURIComponent(prefix)}`),
};

export const assistantApi = {
  status: () => client.request<AssistantStatus>("/assistant/status"),
  list: (projectId: string) => client.request<{ conversations: Conversation[] }>(`/assistant/conversations?project_id=${projectId}`),
  create: (projectId: string) => client.request<{ conversation: Conversation }>("/assistant/conversations", { method: "POST", ...json({ project_id: projectId }) }),
  get: (id: string) => client.request<{ conversation: Conversation; messages: AssistantMessage[] }>(`/assistant/conversations/${id}`),
  remove: (id: string) => client.request<{ deleted: boolean }>(`/assistant/conversations/${id}`, { method: "DELETE" }),
  send: (id: string, text: string, voice: boolean, boxId: string | null) => client.request<{ message: AssistantMessage; usage: UsageLine | null }>(`/assistant/conversations/${id}/messages`, { method: "POST", ...json({ text, voice, box_id: boxId }) }),
  approve: (actionId: string) => client.request<{ action: AssistantAction; beat_box: BoxView }>(`/assistant/actions/${actionId}/approve`, { method: "POST", ...json({}) }),
  reject: (actionId: string) => client.request<{ action: AssistantAction }>(`/assistant/actions/${actionId}/reject`, { method: "POST", ...json({}) }),
};
