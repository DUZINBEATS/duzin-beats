import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "../../app/router";
import { Alert, Button, Field, SelectField } from "../../components/ui/ui";
import { partKey, usePlayer } from "../../hooks/usePlayer";
import { studioApi } from "../../services/api";
import type { BoxSummary, Catalog, Compatibility, Project } from "../../types/api";
import { errorMessage } from "../../utils/errors";
import { GROUPS, GROUP_LABELS, PROFILE_LABELS, bpmLabel, keyLabel } from "../../utils/format";

interface Config { pick: Record<string, string>; volume: Record<string, number>; swaps: Record<string, string> }
const EMPTY: Config = { pick: {}, volume: {}, swaps: {} };

/** Estado com desfazer/refazer (só da montagem da bancada; o beat criado tem o próprio histórico de versões). */
function useHistoryState<T>(initial: T) {
  const [h, setH] = useState<{ past: T[]; present: T; future: T[] }>({ past: [], present: initial, future: [] });
  const set = useCallback((next: T) => setH((s) => ({ past: [...s.past.slice(-49), s.present], present: next, future: [] })), []);
  const undo = useCallback(() => setH((s) => (s.past.length ? { past: s.past.slice(0, -1), present: s.past[s.past.length - 1] as T, future: [s.present, ...s.future] } : s)), []);
  const redo = useCallback(() => setH((s) => (s.future.length ? { past: [...s.past, s.present], present: s.future[0] as T, future: s.future.slice(1) } : s)), []);
  return { value: h.present, set, undo, redo, canUndo: h.past.length > 0, canRedo: h.future.length > 0 };
}

const boxLabel = (b: BoxSummary) => `${b.slot ? `Caixa ${b.slot}` : b.origin === "combined" ? "Combinação" : "Cópia"} (${PROFILE_LABELS[b.profile] ?? b.profile})`;

export function BenchSection({ boxes, catalog, onCombine }: { boxes: BoxSummary[]; catalog: Catalog; onCombine: (body: Record<string, unknown>) => Promise<{ project: Project | null }> }) {
  const player = usePlayer();
  const cfg = useHistoryState<Config>(EMPTY);
  const { pick, volume, swaps } = cfg.value;
  const [name, setName] = useState("Minha combinação");
  const [autoBpm, setAutoBpm] = useState(true);
  const [bpm, setBpm] = useState(130);
  const [volDraft, setVolDraft] = useState<Record<string, number>>({});
  const [compat, setCompat] = useState<Compatibility | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ text: string; project: Project | null } | null>(null);
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(false);
  const [newProject, setNewProject] = useState("");

  const ids = useMemo(() => Array.from(new Set(Object.values(pick).filter(Boolean))), [pick]);
  useEffect(() => {
    if (ids.length < 2) { setCompat(null); return; }
    let alive = true;
    studioApi.compatibility(ids).then((r) => { if (alive) setCompat(r.compatibility); }).catch(() => { if (alive) setCompat(null); });
    return () => { alive = false; };
  }, [ids]);

  const picked = GROUPS.filter((g) => pick[g]).map((g) => ({ group: g, box: boxes.find((b) => b.id === pick[g]) })).filter((x): x is { group: (typeof GROUPS)[number]; box: BoxSummary } => !!x.box);

  async function create(asNewProject: boolean) {
    setError(null); setDone(null);
    if (!picked.length) { setError("Escolha ao menos uma parte."); return; }
    if (asNewProject && !newProject.trim()) { setError("Dê um nome ao novo projeto."); return; }
    setBusy(true);
    try {
      const sources = picked.map(({ group, box }) => {
        const own = new Set(box.tracks.filter((t) => t.group === group).map((t) => t.id));
        const instruments = Object.fromEntries(Object.entries(swaps).filter(([tid]) => own.has(tid)));
        return { box_id: box.id, groups: [group], volume_db: volume[group] ?? 0, ...(Object.keys(instruments).length ? { instruments } : {}) };
      });
      const r = await onCombine({ name, sources, ...(autoBpm ? {} : { target_bpm: bpm }), ...(asNewProject ? { new_project_name: newProject.trim() } : {}) });
      setDone({ text: r.project ? `Salvo como novo projeto “${r.project.name}”. As quatro caixas originais continuam intactas.` : "Combinação criada. Ela aparece abaixo das caixas e as originais continuam intactas.", project: r.project });
      setAsking(false);
    } catch (e) { setError(errorMessage(e)); } finally { setBusy(false); }
  }

  return (
    <details className="bench-section">
      <summary><span className="bench-title">Bancada de Combinação</span><span className="muted bench-sub">Monte um beat novo com as melhores partes de cada caixa</span></summary>
      <div className="bench">
        <p className="hint">Escolha de qual caixa vem cada parte e ouça antes de combinar. Nada é sobrescrito: o resultado é um beat novo e as caixas originais ficam intactas.</p>
        {error ? <Alert kind="error">{error}</Alert> : null}
        {done ? <Alert kind="success">{done.text}{done.project ? <> <Link to={`/projects/${done.project.id}`}>Abrir o novo projeto</Link></> : null}</Alert> : null}
        <div className="matrix-wrap">
          <table className="matrix">
            <thead><tr><th scope="col">Parte</th>{boxes.map((b) => <th key={b.id} scope="col" data-slot={b.slot ?? (b.origin === "combined" ? "c" : "x")}>{boxLabel(b)}</th>)}<th scope="col">Nenhuma</th></tr></thead>
            <tbody>
              {GROUPS.map((g) => (
                <tr key={g}>
                  <th scope="row">{GROUP_LABELS[g]}</th>
                  {boxes.map((b) => {
                    const has = b.tracks.some((t) => t.group === g);
                    const playing = player.key === partKey(b.id, g, b.head_number) && player.playing;
                    return (
                      <td key={b.id}>
                        <span className="cell">
                          <input type="radio" name={`g-${g}`} disabled={!has} checked={pick[g] === b.id} onChange={() => cfg.set({ ...cfg.value, pick: { ...pick, [g]: b.id } })} aria-label={`${GROUP_LABELS[g]} da ${boxLabel(b)}`} />
                          <button type="button" className="cell-play" disabled={!has} aria-pressed={playing} aria-label={`${playing ? "Parar" : "Ouvir"} ${GROUP_LABELS[g]} da ${boxLabel(b)}`} onClick={() => void player.togglePart(b.id, g, b.head_number)}>{playing ? "■" : "▶"}</button>
                        </span>
                      </td>
                    );
                  })}
                  <td><input type="radio" name={`g-${g}`} checked={!pick[g]} onChange={() => cfg.set({ ...cfg.value, pick: { ...pick, [g]: "" } })} aria-label={`Sem ${GROUP_LABELS[g]}`} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {picked.length ? (
          <div className="parts" aria-label="Partes escolhidas">
            {picked.map(({ group, box }) => {
              const tracks = box.tracks.filter((t) => t.group === group);
              const v = volDraft[group] ?? volume[group] ?? 0;
              const playing = player.key === partKey(box.id, group, box.head_number) && player.playing;
              return (
                <section key={group} className="part-card" data-slot={box.slot ?? (box.origin === "combined" ? "c" : "x")} aria-label={`${GROUP_LABELS[group]} da ${boxLabel(box)}`}>
                  <header><strong>{GROUP_LABELS[group]}</strong><small>{boxLabel(box)}</small></header>
                  <Button type="button" variant="ghost" onClick={() => void player.togglePart(box.id, group, box.head_number)} aria-pressed={playing}>{playing ? "Parar parte" : "Ouvir parte"}</Button>
                  <label className="slider">Volume da parte (dB)
                    <input type="range" min={-24} max={12} step={0.5} value={v} onChange={(e) => setVolDraft({ ...volDraft, [group]: Number(e.target.value) })}
                      onPointerUp={() => { cfg.set({ ...cfg.value, volume: { ...volume, [group]: v } }); setVolDraft((d) => { const n = { ...d }; delete n[group]; return n; }); }}
                      onKeyUp={() => { cfg.set({ ...cfg.value, volume: { ...volume, [group]: v } }); setVolDraft((d) => { const n = { ...d }; delete n[group]; return n; }); }} />
                    <output>{v > 0 ? "+" : ""}{v.toFixed(1)}</output>
                  </label>
                  <details><summary>Trocar instrumentos ({tracks.length})</summary>
                    {tracks.map((t) => {
                      const kind = catalog.instruments.find((i) => i.ref === t.instrument)?.kind;
                      return (
                        <SelectField key={t.id} label={t.name} value={swaps[t.id] ?? t.instrument} onChange={(e) => { const next = { ...swaps }; if (e.target.value === t.instrument) delete next[t.id]; else next[t.id] = e.target.value; cfg.set({ ...cfg.value, swaps: next }); }}>
                          {catalog.instruments.filter((i) => i.kind === kind).map((i) => <option key={i.ref} value={i.ref}>{i.name}{i.origin === "user" ? " (meu sample)" : ""}</option>)}
                        </SelectField>
                      );
                    })}
                  </details>
                </section>
              );
            })}
          </div>
        ) : null}
        {compat ? (
          <ul className="compat" aria-label="Compatibilidade">
            {compat.others.map((o) => {
              const b = boxes.find((x) => x.id === o.box);
              return <li key={o.box}>{b ? boxLabel(b) : "Caixa"}: {bpmLabel(o.bpm)} ({o.bpm_difference > 0 ? "+" : ""}{o.bpm_difference} BPM), {keyLabel(o.key)} — {o.compatibility.compatible ? (o.compatibility.relation === "relative" ? "tons relativos, combinam" : "mesmo tom") : `tons distantes: as partes melódicas serão transpostas em ${o.compatibility.semitone_shift > 0 ? "+" : ""}${o.compatibility.semitone_shift} semitons`}</li>;
            })}
          </ul>
        ) : null}
        <div className="toolbar">
          <Field label="Nome da combinação" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} />
          <label className="check"><input type="checkbox" checked={autoBpm} onChange={(e) => setAutoBpm(e.target.checked)} /> BPM da primeira parte escolhida</label>
          {!autoBpm ? <Field label="BPM" type="number" min={40} max={220} value={bpm} onChange={(e) => setBpm(Number(e.target.value))} /> : null}
        </div>
        <div className="toolbar">
          <Button type="button" variant="ghost" onClick={cfg.undo} disabled={!cfg.canUndo}>Desfazer</Button>
          <Button type="button" variant="ghost" onClick={cfg.redo} disabled={!cfg.canRedo}>Refazer</Button>
          <Button type="button" variant="ghost" onClick={() => cfg.set(EMPTY)} disabled={!picked.length}>Limpar escolhas</Button>
          <Button type="button" onClick={() => void create(false)} loading={busy && !asking}>Criar combinação</Button>
          <Button type="button" variant="ghost" onClick={() => setAsking((a) => !a)} aria-expanded={asking}>Salvar como novo projeto</Button>
        </div>
        {asking ? (
          <div className="toolbar ask">
            <Field label="Nome do novo projeto" value={newProject} onChange={(e) => setNewProject(e.target.value)} maxLength={80} />
            <Button type="button" onClick={() => void create(true)} loading={busy}>Criar projeto com a combinação</Button>
          </div>
        ) : null}
      </div>
    </details>
  );
}
