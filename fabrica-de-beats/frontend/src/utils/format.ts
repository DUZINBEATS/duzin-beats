const MODES: Record<string, string> = { major: "maior", minor: "menor", harmonic_minor: "menor harmônica", phrygian: "frígio", phrygian_dominant: "frígio dominante", dorian: "dórico", pentatonic_minor: "pentatônica menor", pentatonic_major: "pentatônica maior", blues: "blues" };
export const STYLE_LABELS: Record<string, string> = { funk: "Funk", trap: "Trap", drill: "Drill", pagode: "Pagode", sertanejo: "Sertanejo" };
export const PROFILE_LABELS: Record<string, string> = { reference: "Referência", commercial: "Comercial", creative: "Criativa", experimental: "Experimental", combined: "Combinação" };
export const GROUP_LABELS: Record<string, string> = { drums: "Bateria", percussion: "Percussão", bass: "Baixo", harmony: "Harmonia", melody: "Melodia" };
export const GROUPS = ["drums", "percussion", "bass", "harmony", "melody"] as const;

export function keyLabel(key: { tonic: string; mode: string } | null): string {
  return key ? `${key.tonic} ${MODES[key.mode] ?? key.mode}` : "sem tom";
}
export function bpmLabel(bpm: number): string {
  return `${Number.isInteger(bpm) ? bpm : bpm.toFixed(1)} BPM`;
}
export function clock(seconds: number): string {
  const s = Math.max(0, seconds);
  return `${Math.floor(s / 60)}:${Math.floor(s % 60).toString().padStart(2, "0")}`;
}
export function slotOf(box: { slot: number | null; origin: string }): "1" | "2" | "3" | "4" | "x" | "c" {
  if (box.slot && box.slot >= 1 && box.slot <= 4) return String(box.slot) as "1" | "2" | "3" | "4";
  return box.origin === "combined" ? "c" : "x";
}
export function whenLabel(iso: string): string {
  return new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
}
export function midiName(p: number): string {
  return `${["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"][p % 12]}${Math.floor(p / 12) - 1}`;
}

export const moneyBRL = (cents: number): string => new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(cents / 100);
export const dayLabel = (iso: string | null | undefined): string => (iso ? new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" }) : "—");
