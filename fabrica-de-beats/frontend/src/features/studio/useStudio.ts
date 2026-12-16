import { useCallback, useEffect, useRef, useState } from "react";
import { studioApi } from "../../services/api";
import type { BoxSummary, BoxView, Catalog, Effect, Generation, HistoryItem, Mixer, Project } from "../../types/api";
import { errorMessage } from "../../utils/errors";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const summaryOf = (v: BoxView): BoxSummary => ({ id: v.id, project_id: v.project_id, generation_id: v.generation_id, slot: v.slot, name: v.name, style: v.style, profile: v.profile, origin: v.origin, head_number: v.head_number, version: v.version, bpm: v.bpm, key: v.key, length_bars: v.length_bars, tracks: v.tracks, audio: v.audio, updated_at: v.updated_at });

export function useStudio(projectId: string) {
  const [project, setProject] = useState<Project | null>(null);
  const [boxes, setBoxes] = useState<BoxSummary[]>([]);
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [view, setView] = useState<BoxView | null>(null);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [job, setJob] = useState<Generation | null>(null);
  const [status, setStatus] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  const guard = useCallback(async <T,>(label: string, fn: () => Promise<T>): Promise<T | undefined> => {
    setBusy(true); setError(null); setStatus(label);
    try { return await fn(); } catch (e) { setError(errorMessage(e)); setStatus(""); return undefined; } finally { if (alive.current) setBusy(false); }
  }, []);

  const showView = useCallback((v: BoxView, label?: string) => {
    setView(v); setSelectedId(v.id);
    setBoxes((list) => (list.some((b) => b.id === v.id) ? list.map((b) => (b.id === v.id ? summaryOf(v) : b)) : [...list, summaryOf(v)]));
    if (label) setStatus(label);
    studioApi.history(v.id).then((h) => { if (alive.current) setHistory(h.versions); }).catch(() => undefined);
  }, []);

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const [p, b, c] = await Promise.all([studioApi.project(projectId), studioApi.boxes(projectId), studioApi.catalog()]);
      if (!alive.current) return;
      setProject(p.project); setBoxes(b.beat_boxes); setCatalog(c);
      const first = b.beat_boxes[0];
      if (first) { const v = await studioApi.box(first.id); if (alive.current) showView(v.beat_box); }
    } catch (e) { setError(errorMessage(e)); } finally { if (alive.current) setLoading(false); }
  }, [projectId, showView]);
  useEffect(() => { void load(); }, [load]);

  const refreshCatalog = useCallback(async () => { try { setCatalog(await studioApi.catalog()); } catch (e) { setError(errorMessage(e)); } }, []);

  const select = useCallback(async (id: string) => {
    await guard("Abrindo caixa…", async () => { const r = await studioApi.box(id); showView(r.beat_box, ""); });
  }, [guard, showView]);

  const generate = useCallback(async (params: Record<string, unknown>) => {
    await guard("Gerando as quatro caixas…", async () => {
      let { generation } = await studioApi.startGeneration(projectId, params);
      setJob(generation);
      while (generation.status === "queued" || generation.status === "running") {
        await sleep(600);
        if (!alive.current) return;
        generation = (await studioApi.generation(generation.id)).generation;
        setJob(generation);
      }
      if (generation.status === "succeeded") {
        const list = (await studioApi.boxes(projectId)).beat_boxes;
        setBoxes(list);
        const first = generation.boxes[0] ?? list[0];
        if (first) showView((await studioApi.box(first.id)).beat_box, "Quatro caixas prontas");
      }
    });
  }, [guard, projectId, showView]);

  const op = useCallback(async (name: string, args: Record<string, unknown>) => {
    if (!view) return;
    await guard("Salvando…", async () => { const r = await studioApi.op(view.id, name, args); showView(r.beat_box, `Salvo — versão ${r.beat_box.head_number}`); });
  }, [guard, showView, view]);

  const simple = useCallback((label: string, call: (id: string) => Promise<{ beat_box: BoxView }>) => async () => {
    if (!view) return;
    await guard(label, async () => { const r = await call(view.id); showView(r.beat_box, `Versão atual: ${r.beat_box.head_number}`); });
  }, [guard, showView, view]);

  return {
    project, boxes, catalog, selectedId, view, history, job, status, error, loading, busy, setError, refreshCatalog, reload: load, select, generate, applyView: showView,
    setBpm: (bpm: number) => op("set_bpm", { bpm }),
    setNotes: (trackId: string, notes: unknown) => op("set_notes", { track_id: trackId, notes }),
    swap: (trackId: string, ref: string) => op("swap_instrument", { track_id: trackId, ref }),
    mixer: (trackId: string, fields: Partial<Mixer>) => op("set_mixer", { track_id: trackId, ...fields }),
    effects: (trackId: string, fx: Effect[]) => op("set_effects", { track_id: trackId, effects: fx }),
    master: (db: number) => op("set_master", { volume_db: db }),
    regenerate: async (trackId: string) => { if (view) await guard("Regenerando a faixa…", async () => { const r = await studioApi.regenerateTrack(view.id, trackId); showView(r.beat_box, `Faixa regenerada — versão ${r.beat_box.head_number}`); }); },
    undo: simple("Desfazendo…", studioApi.undo), redo: simple("Refazendo…", studioApi.redo),
    restore: async (n: number) => { if (view) await guard("Restaurando…", async () => { const r = await studioApi.restore(view.id, n); showView(r.beat_box, `Restaurada — versão ${r.beat_box.head_number}`); }); },
    regenerateBox: async (id: string) => { await guard("Gerando nova versão da caixa…", async () => { const r = await studioApi.regenerateBox(id); showView(r.beat_box, `Nova versão da caixa — versão ${r.beat_box.head_number} (as outras caixas não mudaram)`); }); },
    regenerateGroup: async (group: string) => { if (view) await guard("Regenerando o grupo…", async () => { const r = await studioApi.regenerateGroup(view.id, group); showView(r.beat_box, `Grupo regenerado — versão ${r.beat_box.head_number}`); }); },
    duplicate: async (id: string) => { await guard("Duplicando…", async () => { const r = await studioApi.duplicate(id); showView(r.beat_box, "Cópia criada"); }); },
    remove: async (id: string) => {
      await guard("Excluindo…", async () => {
        await studioApi.deleteBox(id);
        setBoxes((l) => l.filter((b) => b.id !== id));
        if (selectedId === id) { setView(null); setSelectedId(null); setHistory([]); }
        setStatus("Caixa excluída");
      });
    },
    combine: async (body: Record<string, unknown>): Promise<{ project: Project | null }> => {
      setStatus("Combinando…");
      const r = await studioApi.combine({ project_id: projectId, ...body }); // erros sobem para a Bancada exibir
      if (r.project) setStatus(`Salvo como novo projeto: ${r.project.name}`);
      else showView(r.beat_box, "Combinação criada — as caixas originais não foram alteradas");
      return { project: r.project };
    },
    exportBox: async (format: string, options: Record<string, unknown>) => {
      if (!view) return;
      await guard("Exportando…", async () => {
        const { blob, filename } = await studioApi.exportBox(view.id, format, options, view.head_number);
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url; a.download = filename ?? `beat.${format === "stems" ? "zip" : format === "midi" ? "mid" : format}`;
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 5000);
        setStatus("Arquivo exportado");
      });
    },
    saveKit: async (name: string, pieces: Record<string, string>) => { await studioApi.createKit(name, pieces); await refreshCatalog(); },
    updateReference: async (url: string) => { await guard("Salvando referência…", async () => { const r = await studioApi.updateProject(projectId, { reference_url: url }); setProject(r.project); setStatus("Referência salva"); }); },
  };
}
