import { useCallback, useEffect, useState } from "react";
import { Alert, Button } from "../../components/ui/ui";
import { usePlayer } from "../../hooks/usePlayer";
import { referenceApi } from "../../services/api";
import type { ReferenceView } from "../../types/api";
import { errorMessage } from "../../utils/errors";
import { clock } from "../../utils/format";

export interface Guide { bpm: number | null; tonic: string | null; mode: string | null; bars: number }

export function ReferencePanel({ projectId, onGuide }: { projectId: string; onGuide: (g: Guide) => void }) {
  const player = usePlayer();
  const [refs, setRefs] = useState<ReferenceView[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(() => { referenceApi.list(projectId).then((r) => setRefs(r.references)).catch((e) => setError(errorMessage(e))); }, [projectId]);
  useEffect(load, [load]);

  async function send(file: File | undefined) {
    if (!file) return;
    setError(null); setBusy(true);
    try { await referenceApi.upload(projectId, file); load(); } catch (e) { setError(errorMessage(e)); } finally { setBusy(false); }
  }
  async function remove(id: string) {
    if (!window.confirm("Excluir esta referência e o arquivo de áudio?")) return;
    try { await referenceApi.remove(id); load(); } catch (e) { setError(errorMessage(e)); }
  }

  return (
    <details className="reference">
      <summary>Referência por arquivo de áudio (análise real)</summary>
      <p className="hint">Envie um áudio que você tem autorização para usar (WAV, MP3, M4A, OGG ou FLAC, até 40 MB e 10 min). O servidor mede andamento, tom, seções e ritmo do próprio sinal. Estimativas: confira de ouvido.</p>
      {error ? <Alert kind="error">{error}</Alert> : null}
      <label className="btn btn-ghost file-btn">{busy ? "Enviando e analisando…" : "Enviar arquivo de áudio"}
        <input type="file" accept=".wav,.mp3,.m4a,.ogg,.flac,audio/*" disabled={busy} onChange={(e) => { void send(e.target.files?.[0]); e.target.value = ""; }} />
      </label>
      {refs.length === 0 ? <p className="hint">Nenhuma referência neste projeto.</p> : (
        <ul className="refs">
          {refs.map((r) => {
            const a = r.analysis;
            const playing = player.key === `ref:${r.id}` && player.playing;
            return (
              <li key={r.id} className="ref" aria-label={`Referência ${r.name}`}>
                <div className="ref-head"><strong>{r.name}</strong><span className="muted"> · {clock(r.duration_s)}</span></div>
                {a && a.status === "done" ? (
                  <>
                    <ul className="chips">
                      <li>{a.tempo.bpm ? `${a.tempo.bpm} BPM (confiança ${Math.round(a.tempo.confidence * 100)}%)` : "BPM indefinido"}</li>
                      <li>{a.key.tonic ? `${a.key.tonic} ${a.key.mode === "minor" ? "menor" : "maior"}${a.key.relative ? ` / ${a.key.relative.tonic} ${a.key.relative.mode === "minor" ? "menor" : "maior"}` : ""} (confiança ${Math.round(a.key.confidence * 100)}%)` : "tom indefinido"}</li>
                      {a.rhythm.swing != null ? <li>swing ≈ {Math.round(a.rhythm.swing * 100)}%</li> : null}
                      <li>{a.loudness.rms_dbfs} dBFS médio</li>
                    </ul>
                    <div className="sections" role="img" aria-label={`Seções: ${a.sections.map((s) => `${s.label} de ${clock(s.start)} a ${clock(s.end)}`).join("; ")}`}>
                      {a.sections.map((s, i) => <span key={i} className="section" data-label={s.label} style={{ flexGrow: Math.max(0.5, s.end - s.start) }} title={`${s.label}: ${clock(s.start)}–${clock(s.end)}`}>{s.label}</span>)}
                    </div>
                    {a.tempo.alternatives.length ? <p className="hint">Andamentos alternativos (dobro/metade): {a.tempo.alternatives.join(", ")} BPM.</p> : null}
                    {a.warnings.map((w) => <p key={w} className="hint warn">{w}</p>)}
                    <div className="toolbar">
                      <Button type="button" variant="ghost" aria-pressed={playing} onClick={() => void player.toggleReference(r.id)}>{playing ? "Parar" : "Ouvir"}</Button>
                      <Button type="button" onClick={() => onGuide({ bpm: a.suggestion.bpm, tonic: a.suggestion.tonic, mode: a.suggestion.mode, bars: a.suggestion.bars })}>Usar BPM e tom na geração</Button>
                      <Button type="button" variant="ghost" onClick={() => void remove(r.id)}>Excluir</Button>
                    </div>
                    <p className="hint">{a.suggestion.note}</p>
                  </>
                ) : <p className="hint">Análise indisponível.</p>}
              </li>
            );
          })}
        </ul>
      )}
    </details>
  );
}
