import { useCallback, useEffect, useState } from "react";
import { Alert, Button } from "../../components/ui/ui";
import { usePlayer } from "../../hooks/usePlayer";
import { referenceApi } from "../../services/api";
import type { ReferenceAnalysis, ReferenceView } from "../../types/api";
import { errorMessage } from "../../utils/errors";
import { STYLE_LABELS, clock } from "../../utils/format";

export interface Guide { bpm: number | null; tonic: string | null; mode: string | null; bars: number; referenceId?: string; referenceName?: string; style?: string | null }

const PENDING = new Set(["queued", "running"]);
const SEPARATION: Record<string, string> = {
  spleeter: "separação por IA, Spleeter (voz, bateria, baixo, outros)",
  demucs: "separação por IA, Demucs (voz, bateria, baixo, outros)",
  dsp: "separação leve por DSP (voz não separada)",
};

function minor(mode: string | null | undefined) { return mode === "minor" ? "menor" : "maior"; }

function profileChips(a: ReferenceAnalysis): string[] {
  const out: string[] = [];
  const sep = a.engine?.separation?.method;
  // o servidor manda "dsp_fallback", "spleeter:4stems" ou "demucs:<modelo>": o rótulo vem pelo prefixo, nunca o nome técnico cru
  if (sep) out.push(sep.startsWith("spleeter") ? SEPARATION.spleeter : sep.startsWith("demucs") ? SEPARATION.demucs : SEPARATION.dsp);
  const parts = [a.drums?.present ? "bateria" : null, a.bass?.present ? "baixo" : null, a.melody?.present ? "melodia/harmonia" : null, a.vocals?.present ? "voz (só medida, não usada)" : null].filter(Boolean);
  if (parts.length) out.push(`Detectado: ${parts.join(", ")}`);
  const loop = a.harmony?.loops?.[0];
  if (a.harmony?.reliable === false) out.push("Acordes: não medidos (sem instrumento harmônico claro na música)");
  else if (loop) out.push(`Progressão: ${loop.chords.join(" – ")} (${loop.degrees.join(" ")})`);
  if (a.rhythm.feel) out.push(`Divisão: ${a.rhythm.feel}`);
  if (a.grid?.bars) out.push(`${a.grid.bars} compassos analisados`);
  return out;
}

export function ReferencePanel({ projectId, onGuide }: { projectId: string; onGuide: (g: Guide) => void }) {
  const player = usePlayer();
  const [refs, setRefs] = useState<ReferenceView[]>([]);
  const [busy, setBusy] = useState(false);
  const [authorized, setAuthorized] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(() => { referenceApi.list(projectId).then((r) => setRefs(r.references)).catch((e) => setError(errorMessage(e))); }, [projectId]);
  useEffect(load, [load]);
  const pending = refs.some((r) => PENDING.has(r.status));
  useEffect(() => {
    if (!pending) return undefined;
    const t = window.setTimeout(load, 2000);
    return () => window.clearTimeout(t);
  }, [pending, refs, load]);

  async function send(file: File | undefined) {
    if (!file) return;
    setError(null); setBusy(true);
    try { await referenceApi.upload(projectId, file, authorized); load(); } catch (e) { setError(errorMessage(e)); } finally { setBusy(false); }
  }
  async function remove(id: string) {
    if (!window.confirm("Excluir esta referência e o arquivo de áudio?")) return;
    try { await referenceApi.remove(id); load(); } catch (e) { setError(errorMessage(e)); }
  }
  async function retry(id: string) {
    setError(null);
    try { await referenceApi.retry(id); load(); } catch (e) { setError(errorMessage(e)); }
  }

  return (
    <details className="reference">
      <summary>Referência por arquivo de áudio (análise real)</summary>
      <p className="hint">Envie um áudio que você tem autorização para usar (WAV, MP3, M4A, OGG, FLAC ou vídeo MP4 — só o áudio é usado; até 40 MB e 10 min). O servidor analisa a música inteira — andamento, tom, acordes, bateria, baixo, melodia, seções e instrumentação — e gera quatro caixas originais com essa identidade. Nada da gravação é reaproveitado. Estimativas: confira de ouvido.</p>
      {error ? <Alert kind="error">{error}</Alert> : null}
      <label className="check"><input type="checkbox" checked={authorized} onChange={(e) => setAuthorized(e.target.checked)} /> Confirmo que tenho autorização para enviar e usar esta música como referência.</label>
      <label className={`btn btn-ghost file-btn${authorized ? "" : " disabled"}`}>{busy ? "Enviando…" : "Enviar arquivo de áudio"}
        <input type="file" accept=".wav,.mp3,.m4a,.mp4,.ogg,.flac,audio/*,video/mp4" disabled={busy || !authorized} onChange={(e) => { void send(e.target.files?.[0]); e.target.value = ""; }} />
      </label>
      {refs.length === 0 ? <p className="hint">Nenhuma referência neste projeto.</p> : (
        <ul className="refs">
          {refs.map((r) => {
            const a = r.analysis;
            const playing = player.key === `ref:${r.id}` && player.playing;
            const best = r.style_suggestions?.[0]?.style ?? null;
            return (
              <li key={r.id} className="ref" aria-label={`Referência ${r.name}`}>
                <div className="ref-head"><strong>{r.name}</strong><span className="muted"> · {clock(r.duration_s)}</span></div>
                {PENDING.has(r.status) ? (
                  <div className="progress" role="status">
                    <progress max={100} value={r.progress} aria-label="Progresso da análise" />
                    <p>{r.stage || "Na fila para análise"} — {r.progress}%</p>
                  </div>
                ) : null}
                {r.status === "failed" ? (
                  <>
                    <Alert kind="error">{r.error ?? "A análise falhou."}</Alert>
                    <div className="toolbar">
                      <Button type="button" variant="ghost" onClick={() => void retry(r.id)}>Tentar de novo</Button>
                      <Button type="button" variant="ghost" onClick={() => void remove(r.id)}>Excluir</Button>
                    </div>
                  </>
                ) : null}
                {r.status === "done" && a && a.status === "done" ? (
                  <>
                    <ul className="chips">
                      <li>{a.tempo.bpm ? `${a.tempo.bpm} BPM (confiança ${Math.round(a.tempo.confidence * 100)}%)` : "BPM indefinido"}</li>
                      <li>{a.key.tonic ? `${a.key.tonic} ${minor(a.key.mode)}${a.key.relative ? ` / ${a.key.relative.tonic} ${minor(a.key.relative.mode)}` : ""} (confiança ${Math.round(a.key.confidence * 100)}%)` : "tom indefinido"}</li>
                      {a.rhythm.swing != null ? <li>swing ≈ {Math.round(a.rhythm.swing * 100)}%</li> : null}
                      <li>{a.loudness.rms_dbfs} dBFS médio</li>
                      {profileChips(a).map((c) => <li key={c}>{c}</li>)}
                    </ul>
                    <div className="sections" role="img" aria-label={`Seções: ${a.sections.map((s) => `${s.name ?? s.label} de ${clock(s.start)} a ${clock(s.end)}`).join("; ")}`}>
                      {a.sections.map((s, i) => <span key={i} className="section" data-label={s.label} style={{ flexGrow: Math.max(0.5, s.end - s.start) }} title={`${s.name ?? s.label}: ${clock(s.start)}–${clock(s.end)}`}>{s.name ?? s.label}</span>)}
                    </div>
                    {a.tempo.alternatives.length ? <p className="hint">Andamentos alternativos (dobro/metade): {a.tempo.alternatives.join(", ")} BPM.</p> : null}
                    {best ? <p className="hint">Estilo mais próximo pela análise: {STYLE_LABELS[best] ?? best} (você pode trocar antes de gerar).</p> : null}
                    {a.warnings.map((w) => <p key={w} className="hint warn">{w}</p>)}
                    <div className="toolbar">
                      <Button type="button" variant="ghost" aria-pressed={playing} onClick={() => void player.toggleReference(r.id)}>{playing ? "Parar" : "Ouvir"}</Button>
                      {a.profile_version ? <Button type="button" onClick={() => onGuide({ bpm: a.suggestion.bpm, tonic: a.suggestion.tonic, mode: a.suggestion.mode, bars: a.suggestion.bars, referenceId: r.id, referenceName: r.name, style: best })}>Gerar quatro caixas desta referência</Button> : null}
                      <Button type="button" variant="ghost" onClick={() => onGuide({ bpm: a.suggestion.bpm, tonic: a.suggestion.tonic, mode: a.suggestion.mode, bars: a.suggestion.bars })}>Usar BPM e tom na geração</Button>
                      <Button type="button" variant="ghost" onClick={() => void remove(r.id)}>Excluir</Button>
                    </div>
                    <p className="hint">{a.suggestion.note}</p>
                  </>
                ) : null}
                {r.status === "done" && !(a && a.status === "done") ? <p className="hint">Análise indisponível.</p> : null}
              </li>
            );
          })}
        </ul>
      )}
    </details>
  );
}
