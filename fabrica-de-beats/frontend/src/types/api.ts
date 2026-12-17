export interface User { id: string; username: string; display_name: string; email: string; email_verified: boolean; role: string }
export interface SessionPayload { access_token: string; token_type: "Bearer"; expires_in: number; user: User }
export interface FieldIssue { field: string; code: string }
export interface MusicKey { tonic: string; mode: string }
export interface Project { id: string; name: string; description: string; reference_url: string | null; reference_video_id: string | null; reference_embed_url: string | null; created_at: string; updated_at: string }
export type Group = "drums" | "percussion" | "bass" | "harmony" | "melody";
export interface TrackInfo { id: string; name: string; role: string; group: Group; instrument: string }
export interface AudioInfo { version: number; duration_s: number; sample_rate: number; size_bytes: number; peaks: number[]; url: string }
export interface BoxSummary {
  id: string; project_id: string; generation_id: string | null; slot: number | null; name: string; style: string; profile: string; origin: string; head_number: number;
  version: { number: number; parent_number: number | null; label: string; created_at: string; document_hash: string };
  bpm: number; key: MusicKey | null; length_bars: number; tracks: TrackInfo[]; audio: AudioInfo | null; updated_at: string;
}
export interface Note { s: number; d: number; p: number; v: number; sl?: boolean }
export interface Effect { type: string; bypass: boolean; params: Record<string, number | string> }
export interface Mixer { volume_db: number; pan: number; mute: boolean; solo: boolean }
export interface DocTrack { id: string; name: string; role: string; group: Group; instrument: { ref: string; params: Record<string, unknown> }; notes: Note[]; mixer: Mixer; effects: Effect[]; source?: { box: string; version: number; track: string } }
export interface BeatDocument { schema: string; meta: Record<string, unknown>; tempo: { bpm: number; swing: number }; key: MusicKey | null; length_bars: number; tracks: DocTrack[]; master: { volume_db: number; effects: Effect[] }; parts: { name: string; start_bar: number; length_bars: number }[] }
export interface BoxView extends BoxSummary { document: BeatDocument; can_undo: boolean; can_redo: boolean }
export interface Generation { id: string; project_id: string; status: "queued" | "running" | "succeeded" | "failed" | "cancelled"; progress: number; stage: string; error: { code: string; message: string } | null; master_seed: number; boxes: BoxSummary[] }
export interface HistoryItem { number: number; parent_number: number | null; label: string; operation: string; created_at: string; is_head: boolean; has_audio: boolean }
export interface InstrumentItem { ref: string; name: string; category: string; kind: string; origin: "builtin" | "user"; synthesized: boolean; favorite: boolean; id?: string }
export interface KitItem { ref: string; name: string; style: string | null; pieces: Record<string, string>; origin: "builtin" | "user" }
export interface StyleInfo { label: string; bpm: [number, number, number]; keys: [string, string][]; roles: { role: string; name: string; default: string }[] }
export interface Catalog { instruments: InstrumentItem[]; kits: KitItem[]; styles: Record<string, StyleInfo>; favorites: string[]; scales: string[]; tonics: string[]; synthesized_notice: string }
export interface Compatibility { base: string; bpm: number; key: MusicKey | null; others: { box: string; bpm: number; bpm_difference: number; key: MusicKey | null; compatibility: { compatible: boolean; relation: string; semitone_shift: number } }[] }
export interface BenchReport { box: string; version: number; groups: string[]; semitone_shift: number; compatibility: { compatible: boolean; relation: string } }

export interface Meter { peak_db: number; rms_db: number }
export interface Levels { version: number; master: Meter; tracks: (Meter & { track_id: string })[] }

export type UsageKind = "generation" | "regeneration" | "export" | "stems" | "ai_command";
export interface PlanFeatures { custom_kits: boolean; mp3: boolean; ai_text: boolean; ai_voice: boolean; priority_queue: boolean; early_access: boolean }
export interface Plan { slug: string; name: string; price_cents: number; period_days: number; generations: number; regenerations: number; exports: number; stems: number; ai_commands: number; storage_mb: number; max_projects: number; features: PlanFeatures; sort: number; active?: boolean }
export interface UsageLine { label: string; used: number; bonus: number; limit: number | null; remaining: number | null; unlimited?: boolean }
export interface SubscriptionView { owner?: boolean; plan: Plan; state: "free" | "active" | "past_due" | "owner"; period_start: string; period_end: string | null; paid_until: string | null; cancel_at_period_end: boolean; next_plan: string | null; usage: Record<UsageKind, UsageLine>; payments_enabled: boolean; enforced: boolean }
export interface PaymentView { id: string; plan: string; status: "pending" | "approved" | "rejected" | "cancelled" | "refunded" | "expired" | "mismatch"; method: "pix" | "card"; amount_cents: number; currency: string; checkout_url: string | null; created_at: string; confirmed_at: string | null }
export interface ReferenceAnalysis {
  status: string; duration_s: number; analyzed_s: number; profile_version?: string;
  tempo: { bpm: number | null; confidence: number; alternatives: number[]; first_beat_s: number; bars_in_audio: number | null; stable?: boolean; variation_pct?: number };
  key: { tonic: string | null; mode: string | null; confidence: number; relative: { tonic: string; mode: string } | null; candidates: { tonic: string; mode: string; score: number }[] };
  sections: { start: number; end: number; label: string; energy_db: number; name?: string }[];
  rhythm: { onsets_per_second?: number; syncopation?: number | null; swing?: number | null; timing_spread_ms?: number; feel?: string };
  loudness: { rms_dbfs: number; peak_dbfs: number }; spectrum: { centroid_hz: number; low_share: number };
  engine?: { version: string; separation: { method: string; model: string | null }; transcription: string; timings: Record<string, number> };
  grid?: { first_beat_s: number; bars: number };
  drums?: { present: boolean; summary: Record<string, { hits_per_bar?: number }> };
  bass?: { present: boolean };
  melody?: { present: boolean };
  vocals?: { present?: boolean | null; separated?: boolean; coverage?: number };
  harmony?: { reliable?: boolean; reason?: string | null; loops?: { chords: string[]; degrees: string[]; bars: number; count: number }[] };
  stems?: { analyzed: string[]; method: string; stored: boolean };
  warnings: string[]; suggestion: { bpm: number | null; tonic: string | null; mode: string | null; bars: number; note: string };
}
export interface ReferenceView {
  id: string; project_id: string; name: string; duration_s: number; size_bytes: number; created_at: string;
  status: "queued" | "running" | "done" | "failed" | string; progress: number; stage: string; error_code: string | null; rights_confirmed: boolean;
  analysis?: ReferenceAnalysis | null; style_suggestions?: { style: string; score: number }[]; error?: string;
}
export interface AdminUser { id: string; username: string; email: string; display_name: string; role: string; status: string; email_verified: boolean; created_at: string | null }
export interface AdminOverview { users: number; subscriptions_by_plan: Record<string, number>; mrr_estimate_cents: number; revenue_month_cents: number; usage_month: Record<string, number>; generations_month: Record<string, number>; pending_payments: number; payments_enabled: boolean; note: string }

export interface AssistantStatus { configured: boolean; provider: string | null; text_allowed: boolean; voice_allowed: boolean; usage: UsageLine | null; max_chars: number }
export interface AssistantAction { id: string; message_id: number; tool: string; summary: string; destructive: boolean; status: "pending" | "approved" | "rejected" | "failed" | "ignored"; result: Record<string, unknown>; created_at: string }
export interface AssistantMessage { id: number; role: "user" | "assistant"; text: string; voice: boolean; created_at: string; actions: AssistantAction[] }
export interface Conversation { id: string; project_id: string; title: string; created_at: string; updated_at: string }
