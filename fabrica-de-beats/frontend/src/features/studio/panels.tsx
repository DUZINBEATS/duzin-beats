import { useEffect, useState } from "react";
import { Button, SelectField } from "../../components/ui/ui";
import { boxKey, usePlayer } from "../../hooks/usePlayer";
import type { BoxView, Catalog, DocTrack, Effect, HistoryItem, Levels, Mixer } from "../../types/api";
import { FX_LABELS, FX_SPECS, defaultParams } from "../../utils/fx";
import { studioApi } from "../../services/api";
import { GROUP_LABELS, keyLabel, whenLabel } from "../../utils/format";
import { PianoRoll } from "./PianoRoll";

function instrumentName(catalog: Catalog, ref: string): string {
  return catalog.instruments.find((i) => i.ref === ref)?.name ?? ref;
}
function InstrumentSelect({ catalog, track, onSwap, label }: { catalog: Catalog; track: DocTrack; onSwap: (ref: string) => void; label?: string }) {
  const sameKind = catalog.instruments.filter((i) => i.kind === catalog.instruments.find((x) => x.ref === track.instrument.ref)?.kind);
  return (
    <SelectField label={label ?? "Instrumento"} value={track.instrument.ref} onChange={(e) => onSwap(e.target.value)}>
      {sameKind.map((i) => <option key={i.ref} value={i.ref}>{i.name}{i.origin === "user" ? " (meu sample)" : ""}</option>)}
    </SelectField>
  );
}

/* ----------------------------------------------------------------------------- SESSÃO */
export function SessionTab({ view, catalog, busy, onApplyNotes, onSwap, onRegenerate, onRegenerateGroup, onBpm }: {
  view: BoxView; catalog: Catalog; busy: boolean;
  onApplyNotes: (trackId: string, notes: DocTrack["notes"]) => Promise<void>; onSwap: (trackId: string, ref: string) => void; onRegenerate: (trackId: string) => void; onRegenerateGroup: (group: string) => void; onBpm: (bpm: number) => void;
}) {
  const player = usePlayer();
  const doc = view.document;
  const [trackId, setTrackId] = useState(doc.tracks[0]?.id ?? "");
  const [grid, setGrid] = useState(0.25);
  const [zoom, setZoom] = useState(1);
  const [regenGroup, setRegenGroup] = useState("");
  const groupsHere = Array.from(new Set(doc.tracks.map((t) => t.group)));
  const [bpm, setBpm] = useState(String(doc.tempo.bpm));
  const [draft, setDraft] = useState<DocTrack["notes"] | null>(null);
  useEffect(() => { setBpm(String(doc.tempo.bpm)); }, [doc.tempo.bpm, view.head_number]);
  useEffect(() => { if (!doc.tracks.some((t) => t.id === trackId)) setTrackId(doc.tracks[0]?.id ?? ""); setDraft(null); }, [view.id, view.head_number, doc.tracks, trackId]);
  const track = doc.tracks.find((t) => t.id === trackId) ?? doc.tracks[0];
  if (!track) return <p className="empty">Este beat não tem faixas.</p>;
  const key = boxKey(view.id, view.head_number);
  const playing = player.key === key && player.playing;
  const dirty = draft !== null;
  async function saveAndListen() {
    if (draft) await onApplyNotes(track!.id, draft);
    await player.toggleBox(view.id, draft ? view.head_number + 1 : view.head_number);
  }
  return (
    <div className="session">
      <div className="toolbar">
        <Button type="button" onClick={() => void (dirty ? saveAndListen() : player.toggleBox(view.id, view.head_number))} loading={player.loading && player.key === key}>{playing ? "Parar" : dirty ? "Salvar e ouvir" : "Ouvir"}</Button>
        <label className="inline-field">BPM
          <input type="number" min={40} max={220} step={1} value={bpm} onChange={(e) => setBpm(e.target.value)} onBlur={() => { const n = Number(bpm); if (n >= 40 && n <= 220 && n !== doc.tempo.bpm) onBpm(n); }} onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }} />
        </label>
        <span className="muted">{keyLabel(doc.key)} — {doc.length_bars} compassos</span>
      </div>
      <div className="session-body">
        <ul className="tracklist" aria-label="Faixas">
          {doc.tracks.map((t) => (
            <li key={t.id}>
              <button type="button" className={t.id === track.id ? "on" : ""} aria-pressed={t.id === track.id} onClick={() => setTrackId(t.id)}>
                <strong>{t.name}</strong><small>{GROUP_LABELS[t.group]} — {t.notes.length} notas{t.mixer.mute ? " — mudo" : ""}</small>
              </button>
            </li>
          ))}
        </ul>
        <div className="roll-area">
          <div className="toolbar">
            <SelectField label="Grade" value={grid} onChange={(e) => setGrid(Number(e.target.value))}><option value={0.0625}>1/64</option><option value={0.125}>1/32</option><option value={0.25}>1/16</option><option value={0.5}>1/8</option><option value={1}>1/4</option></SelectField>
            <SelectField label="Zoom" value={zoom} onChange={(e) => setZoom(Number(e.target.value))}><option value={0.5}>50%</option><option value={1}>100%</option><option value={2}>200%</option><option value={3}>300%</option></SelectField>
            <InstrumentSelect catalog={catalog} track={track} onSwap={(ref) => onSwap(track.id, ref)} />
            <Button type="button" variant="ghost" onClick={() => onRegenerate(track.id)} disabled={busy}>Regenerar faixa</Button>
            <SelectField label="Regenerar grupo" value={regenGroup} onChange={(e) => setRegenGroup(e.target.value)}><option value="">Escolher…</option>{groupsHere.map((g) => <option key={g} value={g}>{GROUP_LABELS[g] ?? g}</option>)}</SelectField>
            <Button type="button" variant="ghost" onClick={() => regenGroup && onRegenerateGroup(regenGroup)} disabled={busy || !regenGroup}>Regenerar grupo</Button>
            <Button type="button" onClick={() => draft && void onApplyNotes(track.id, draft)} disabled={!dirty || busy}>Salvar notas</Button>
            <Button type="button" variant="ghost" onClick={() => setDraft(null)} disabled={!dirty}>Descartar</Button>
          </div>
          <p className="hint">Clique para criar uma nota, arraste para mover, puxe a borda direita para alongar. Alt+clique ou Delete apaga.{dirty ? " Há alterações não salvas." : ""}</p>
          <PianoRoll notes={draft ?? track.notes} lengthBeats={doc.length_bars * 4} grid={grid} zoom={zoom} onChange={setDraft} label={`Piano Roll da faixa ${track.name}`} />
        </div>
      </div>
    </div>
  );
}

/* ----------------------------------------------------------------------------- MIXER (só as faixas que existem no beat) */
function EffectsEditor({ effects, onCommit }: { effects: Effect[]; onCommit: (next: Effect[]) => void }) {
  const [local, setLocal] = useState(effects);
  const [add, setAdd] = useState("reverb");
  useEffect(() => { setLocal(effects); }, [effects]);
  const setParam = (i: number, k: string, v: number | string) => setLocal((l) => l.map((fx, j) => (j === i ? { ...fx, params: { ...fx.params, [k]: v } } : fx)));
  return (
    <div className="fx">
      {local.map((fx, i) => (
        <fieldset key={`${fx.type}-${i}`} className="fx-item">
          <legend>{FX_LABELS[fx.type] ?? fx.type}</legend>
          <label className="check"><input type="checkbox" checked={fx.bypass} onChange={(e) => { const next = local.map((x, j) => (j === i ? { ...x, bypass: e.target.checked } : x)); setLocal(next); onCommit(next); }} /> Ignorar (bypass)</label>
          {Object.entries(FX_SPECS[fx.type] ?? {}).map(([k, spec]) => "options" in spec ? (
            <SelectField key={k} label={spec.label} value={String(fx.params[k])} onChange={(e) => { const next = local.map((x, j) => (j === i ? { ...x, params: { ...x.params, [k]: e.target.value } } : x)); setLocal(next); onCommit(next); }}>{spec.options.map((o) => <option key={o}>{o}</option>)}</SelectField>
          ) : (
            <label key={k} className="slider">{spec.label}{spec.unit ? ` (${spec.unit})` : ""}
              <input type="range" min={spec.min} max={spec.max} step={(spec.max - spec.min) / 200} value={Number(fx.params[k])} onChange={(e) => setParam(i, k, Number(e.target.value))} onPointerUp={() => onCommit(local)} onKeyUp={() => onCommit(local)} />
              <output>{Number(fx.params[k]).toFixed(2)}</output>
            </label>
          ))}
          <Button type="button" variant="danger" onClick={() => { const next = local.filter((_, j) => j !== i); setLocal(next); onCommit(next); }}>Remover efeito</Button>
        </fieldset>
      ))}
      <div className="fx-add">
        <SelectField label="Novo efeito" value={add} onChange={(e) => setAdd(e.target.value)}>{Object.keys(FX_LABELS).map((t) => <option key={t} value={t}>{FX_LABELS[t]}</option>)}</SelectField>
        <Button type="button" variant="ghost" disabled={local.length >= 8} onClick={() => { const next = [...local, { type: add, bypass: false, params: defaultParams(add) }]; setLocal(next); onCommit(next); }}>Adicionar</Button>
      </div>
    </div>
  );
}

function Strip({ track, catalog, onMixer, onEffects, onSwap, meter }: { track: DocTrack; catalog: Catalog; onMixer: (id: string, f: Partial<Mixer>) => void; onEffects: (id: string, fx: Effect[]) => void; onSwap: (id: string, ref: string) => void; meter?: { peak_db: number; rms_db: number } | null }) {
  const [m, setM] = useState(track.mixer);
  useEffect(() => { setM(track.mixer); }, [track.mixer]);
  return (
    <section className="strip" data-group={track.group} aria-label={`Canal ${track.name}`}>
      <header><strong>{track.name}</strong><small>{GROUP_LABELS[track.group]} — {instrumentName(catalog, track.instrument.ref)}</small><LevelMeter meter={meter} label={`Nível de ${track.name}`} /></header>
      <InstrumentSelect catalog={catalog} track={track} onSwap={(ref) => onSwap(track.id, ref)} />
      <label className="slider">Volume (dB)
        <input type="range" min={-60} max={12} step={0.5} value={m.volume_db} onChange={(e) => setM({ ...m, volume_db: Number(e.target.value) })} onPointerUp={() => onMixer(track.id, { volume_db: m.volume_db })} onKeyUp={() => onMixer(track.id, { volume_db: m.volume_db })} />
        <output>{m.volume_db.toFixed(1)}</output>
      </label>
      <label className="slider">Pan
        <input type="range" min={-1} max={1} step={0.05} value={m.pan} onChange={(e) => setM({ ...m, pan: Number(e.target.value) })} onPointerUp={() => onMixer(track.id, { pan: m.pan })} onKeyUp={() => onMixer(track.id, { pan: m.pan })} />
        <output>{m.pan.toFixed(2)}</output>
      </label>
      <div className="toggles">
        <button type="button" aria-pressed={m.mute} className="tog" onClick={() => onMixer(track.id, { mute: !m.mute })}>Mudo</button>
        <button type="button" aria-pressed={m.solo} className="tog" onClick={() => onMixer(track.id, { solo: !m.solo })}>Solo</button>
      </div>
      <details><summary>Efeitos ({track.effects.length})</summary><EffectsEditor effects={track.effects} onCommit={(fx) => onEffects(track.id, fx)} /></details>
    </section>
  );
}

function LevelMeter({ meter, label }: { meter?: { peak_db: number; rms_db: number } | null; label: string }) {
  const pct = (db: number) => Math.max(0, Math.min(100, ((db + 60) / 60) * 100));
  if (!meter) return <div className="meter" aria-label={`${label}: calculando`}><i /></div>;
  const silent = meter.peak_db <= -100;
  const hot = meter.peak_db > -1;
  return (
    <div className="meter-wrap">
      <div className={`meter${hot ? " hot" : ""}`} role="img" aria-label={`${label}: pico ${silent ? "sem sinal" : `${meter.peak_db} dB`}, nível médio ${silent ? "sem sinal" : `${meter.rms_db} dB`}`}>
        <i className="rms" style={{ width: `${pct(meter.rms_db)}%` }} /><i className="peak" style={{ left: `${pct(meter.peak_db)}%` }} />
      </div>
      <small className="muted">{silent ? "sem sinal" : `pico ${meter.peak_db} dB · médio ${meter.rms_db} dB`}</small>
    </div>
  );
}

export function MixerTab({ view, catalog, onMixer, onEffects, onSwap, onMaster }: { view: BoxView; catalog: Catalog; onMixer: (id: string, f: Partial<Mixer>) => void; onEffects: (id: string, fx: Effect[]) => void; onSwap: (id: string, ref: string) => void; onMaster: (db: number) => void }) {
  const [master, setMaster] = useState(view.document.master.volume_db);
  const [levels, setLevels] = useState<Levels | null>(null);
  useEffect(() => {
    let alive = true;
    setLevels(null);
    studioApi.levels(view.id, view.head_number).then((l) => { if (alive) setLevels(l); }).catch(() => { if (alive) setLevels(null); });
    return () => { alive = false; };
  }, [view.id, view.head_number, view.version.document_hash]);
  useEffect(() => { setMaster(view.document.master.volume_db); }, [view.document.master.volume_db, view.head_number]);
  return (
    <div className="mixer">
      <p className="hint">O Mixer mostra só os instrumentos que existem neste beat ({view.document.tracks.length}). Cada canal tem a sua própria cadeia de efeitos. Cada ajuste vira uma nova versão (dá para desfazer).</p>
      <div className="strips">
        {view.document.tracks.map((t) => <Strip key={t.id} track={t} catalog={catalog} onMixer={onMixer} onEffects={onEffects} onSwap={onSwap} meter={levels?.tracks.find((m) => m.track_id === t.id)} />)}
        <section className="strip master" aria-label="Master">
          <header><strong>Master</strong><LevelMeter meter={levels?.master} label="Saída master" /><small>{view.document.master.effects.map((e) => FX_LABELS[e.type] ?? e.type).join(", ") || "sem efeitos"}</small></header>
          <label className="slider">Volume (dB)
            <input type="range" min={-60} max={6} step={0.5} value={master} onChange={(e) => setMaster(Number(e.target.value))} onPointerUp={() => onMaster(master)} onKeyUp={() => onMaster(master)} />
            <output>{master.toFixed(1)}</output>
          </label>
        </section>
      </div>
    </div>
  );
}

/* ----------------------------------------------------------------------------- HISTÓRICO */
export function HistoryTab({ view, history, onUndo, onRedo, onRestore }: { view: BoxView; history: HistoryItem[]; onUndo: () => void; onRedo: () => void; onRestore: (n: number) => void }) {
  const player = usePlayer();
  return (
    <div className="history">
      <div className="toolbar">
        <Button type="button" variant="ghost" onClick={onUndo} disabled={!view.can_undo}>Desfazer</Button>
        <Button type="button" variant="ghost" onClick={onRedo} disabled={!view.can_redo}>Refazer</Button>
        <span className="muted">Versão atual: {view.head_number}. Nada é apagado: versões antigas continuam disponíveis.</span>
      </div>
      <ol className="versions" reversed>
        {[...history].reverse().map((h) => (
          <li key={h.number} className={h.is_head ? "head" : ""}>
            <span className="v-num">v{h.number}</span>
            <span className="v-label">{h.label}<small>{whenLabel(h.created_at)}{h.is_head ? " — atual" : ""}</small></span>
            <Button type="button" variant="ghost" onClick={() => void player.toggleBox(view.id, h.number)}>Ouvir</Button>
            {!h.is_head ? <Button type="button" variant="ghost" onClick={() => onRestore(h.number)}>Restaurar</Button> : null}
          </li>
        ))}
      </ol>
    </div>
  );
}

/* ----------------------------------------------------------------------------- EXPORTAÇÃO */
export function ExportTab({ view, onExport }: { view: BoxView; onExport: (format: string, options: Record<string, unknown>) => Promise<void> }) {
  const [format, setFormat] = useState("wav");
  const [rate, setRate] = useState(44100);
  const [bits, setBits] = useState(24);
  const [kbps, setKbps] = useState(192);
  const [perTrack, setPerTrack] = useState(false);
  const [busy, setBusy] = useState(false);
  async function go() {
    setBusy(true);
    try { await onExport(format, format === "wav" ? { sample_rate: rate, bit_depth: bits } : format === "mp3" ? { sample_rate: rate, bitrate_kbps: kbps } : format === "stems" ? { sample_rate: rate, bit_depth: bits, per_track: perTrack } : {}); } finally { setBusy(false); }
  }
  return (
    <div className="export">
      <p className="hint">Exporta a versão atual ({view.head_number}) de “{view.name}”. Os arquivos são renderizados de verdade pelo servidor.</p>
      <fieldset className="formats"><legend>Formato</legend>
        {[["wav", "WAV"], ["mp3", "MP3"], ["midi", "MIDI"], ["stems", "Stems (ZIP)"]].map(([v, l]) => <label key={v} className={`style-chip${format === v ? " on" : ""}`}><input type="radio" name="fmt" checked={format === v} onChange={() => setFormat(v as string)} />{l}</label>)}
      </fieldset>
      {format !== "midi" ? <SelectField label="Taxa de amostragem" value={rate} onChange={(e) => setRate(Number(e.target.value))}>{[44100, 48000, 96000].map((r) => <option key={r} value={r}>{r / 1000} kHz</option>)}</SelectField> : null}
      {format === "wav" || format === "stems" ? <SelectField label="Profundidade" value={bits} onChange={(e) => setBits(Number(e.target.value))}><option value={16}>16 bits</option><option value={24}>24 bits</option><option value={32}>32 bits (float)</option></SelectField> : null}
      {format === "mp3" ? <SelectField label="Bitrate" value={kbps} onChange={(e) => setKbps(Number(e.target.value))}>{[128, 160, 192, 256, 320].map((k) => <option key={k} value={k}>{k} kbps</option>)}</SelectField> : null}
      {format === "stems" ? <label className="check"><input type="checkbox" checked={perTrack} onChange={(e) => setPerTrack(e.target.checked)} /> Incluir também um arquivo por faixa</label> : null}
      {format === "midi" ? <p className="hint">Notas, duração, posição e andamento do beat, uma pista por faixa. (Não transcreve áudio gravado.)</p> : null}
      {format === "mp3" ? <p className="hint">MP3 depende do ffmpeg instalado no servidor.</p> : null}
      <Button type="button" onClick={() => void go()} loading={busy}>Exportar {format.toUpperCase()}</Button>
    </div>
  );
}
