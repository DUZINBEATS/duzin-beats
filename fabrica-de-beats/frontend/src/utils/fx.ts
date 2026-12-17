/** Espelho de app/music/fx_specs.py (faixas dos parâmetros). O servidor valida de novo: isto é só para a interface. */
export type ParamSpec = { min: number; max: number; def: number; label: string; unit?: string } | { options: string[]; label: string };
export const FX_LABELS: Record<string, string> = { gain: "Ganho", eq: "Equalizador", filter: "Filtro", compressor: "Compressor", reverb: "Reverb", delay: "Delay", saturation: "Saturação", stereo: "Largura estéreo" };
export const FX_SPECS: Record<string, Record<string, ParamSpec>> = {
  gain: { db: { min: -60, max: 24, def: 0, label: "Ganho", unit: "dB" } },
  eq: { low_db: { min: -18, max: 18, def: 0, label: "Graves", unit: "dB" }, mid_db: { min: -18, max: 18, def: 0, label: "Médios", unit: "dB" }, mid_hz: { min: 200, max: 8000, def: 1000, label: "Freq. médios", unit: "Hz" }, mid_q: { min: 0.3, max: 8, def: 1, label: "Q médios" }, high_db: { min: -18, max: 18, def: 0, label: "Agudos", unit: "dB" } },
  filter: { mode: { options: ["lowpass", "highpass", "bandpass"], label: "Tipo" }, cutoff_hz: { min: 20, max: 20000, def: 8000, label: "Corte", unit: "Hz" }, q: { min: 0.3, max: 12, def: 0.707, label: "Ressonância" } },
  compressor: { threshold_db: { min: -60, max: 0, def: -18, label: "Limiar", unit: "dB" }, ratio: { min: 1, max: 20, def: 3, label: "Razão" }, attack_ms: { min: 0.1, max: 200, def: 10, label: "Ataque", unit: "ms" }, release_ms: { min: 10, max: 1000, def: 120, label: "Liberação", unit: "ms" }, makeup_db: { min: 0, max: 24, def: 0, label: "Ganho final", unit: "dB" } },
  reverb: { mix: { min: 0, max: 1, def: 0.2, label: "Mistura" }, decay_s: { min: 0.1, max: 8, def: 1.6, label: "Duração", unit: "s" }, damping: { min: 0, max: 1, def: 0.5, label: "Abafamento" }, predelay_ms: { min: 0, max: 200, def: 15, label: "Pré-atraso", unit: "ms" } },
  delay: { time_beats: { min: 0.0625, max: 4, def: 0.375, label: "Tempo", unit: "tempos" }, feedback: { min: 0, max: 0.95, def: 0.35, label: "Repetições" }, mix: { min: 0, max: 1, def: 0.25, label: "Mistura" }, tone_hz: { min: 500, max: 16000, def: 5000, label: "Tom", unit: "Hz" } },
  saturation: { drive_db: { min: 0, max: 36, def: 6, label: "Intensidade", unit: "dB" }, mix: { min: 0, max: 1, def: 1, label: "Mistura" } },
  stereo: { width: { min: 0, max: 2, def: 1, label: "Largura" } },
  // Só no master (MASTER_ONLY no servidor); fora da lista "Novo efeito", que usa FX_LABELS.
  limiter: { target_lufs: { min: -18, max: -6, def: -10, label: "Volume alvo", unit: "LUFS" }, ceiling_db: { min: -3, max: -0.1, def: -2, label: "Teto de pico", unit: "dBTP" }, max_gain_db: { min: 0, max: 18, def: 12, label: "Ganho máximo", unit: "dB" }, release_ms: { min: 10, max: 500, def: 80, label: "Liberação", unit: "ms" } },
};
/** Efeitos que só existem no master (o servidor recusa em faixas): ficam fora da lista "Novo efeito". */
export const MASTER_FX_LABELS: Record<string, string> = { limiter: "Limitador (volume final)" };
export function fxLabel(type: string): string {
  return FX_LABELS[type] ?? MASTER_FX_LABELS[type] ?? type;
}
export function defaultParams(type: string): Record<string, number | string> {
  const out: Record<string, number | string> = {};
  for (const [k, spec] of Object.entries(FX_SPECS[type] ?? {})) out[k] = "options" in spec ? (spec.options[0] as string) : spec.def;
  return out;
}
