import { useState, type FormEvent } from "react";
import { Link } from "../../app/router";
import { AppShell } from "../../components/layout/layout";
import { Alert, Button, Field, Spinner } from "../../components/ui/ui";
import type { Project } from "../../types/api";
import { AssistantPanel } from "./AssistantPanel";
import { BoxCard } from "./BoxCard";
import { ReferencePanel, type Guide } from "./ReferencePanel";
import { GeneratePanel, type GuideSignal } from "./GeneratePanel";
import { LibraryPanel } from "./LibraryPanel";
import { BenchSection } from "./BenchSection";
import { ExportTab, HistoryTab, MixerTab, SessionTab } from "./panels";
import { useStudio } from "./useStudio";

type EditorTab = "session" | "mixer" | "history" | "export";
const TABS: [EditorTab, string][] = [["session", "Sessão"], ["mixer", "Mixer"], ["history", "Histórico"], ["export", "Exportar"]];

function Reference({ project, onSave }: { project: Project; onSave: (url: string) => Promise<void> }) {
  const [url, setUrl] = useState("");
  async function submit(e: FormEvent) { e.preventDefault(); await onSave(url.trim()); setUrl(""); }
  return (
    <details className="reference" open={!!project.reference_embed_url}>
      <summary>Referência no YouTube</summary>
      {project.reference_embed_url ? (
        <iframe title="Referência no YouTube" src={project.reference_embed_url} allow="encrypted-media; picture-in-picture" referrerPolicy="strict-origin-when-cross-origin" sandbox="allow-scripts allow-same-origin allow-presentation" loading="lazy" />
      ) : <p className="hint">Nenhuma referência. Cole um link do YouTube para ouvir no player oficial enquanto produz.</p>}
      <p className="hint">O áudio do YouTube não é baixado nem analisado. Use o player como guia e defina BPM e tom ao gerar.</p>
      <form className="toolbar" onSubmit={(e) => void submit(e)}>
        <Field label="Link do YouTube" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://youtu.be/…" />
        <Button type="submit" variant="ghost" disabled={!url.trim()}>Salvar link</Button>
        {project.reference_url ? <Button type="button" variant="ghost" onClick={() => void onSave("")}>Remover referência</Button> : null}
      </form>
    </details>
  );
}

export function StudioPage({ projectId }: { projectId: string }) {
  const s = useStudio(projectId);
  const [rail, setRail] = useState<"generate" | "library" | "assistant">("generate");
  const [tab, setTab] = useState<EditorTab>("session");
  const [guide, setGuide] = useState<GuideSignal | null>(null);
  const applyGuide = (g: Guide) => { setGuide({ ...g, nonce: Date.now() }); setRail("generate"); };
  const crumbs = <><Link to="/">Projetos</Link><span className="sep" aria-hidden="true">/</span><span>{s.project?.name ?? "…"}</span></>;

  if (s.loading || !s.catalog || !s.project) {
    return <AppShell crumbs={crumbs}><main className="page">{s.error ? <Alert kind="error">{s.error}</Alert> : <Spinner label="Abrindo o estúdio" />}</main></AppShell>;
  }
  const generated = s.boxes.filter((b) => b.slot);
  const others = s.boxes.filter((b) => !b.slot);
  const confirmRemove = (id: string, name: string) => { if (window.confirm(`Excluir “${name}”? As versões ficam guardadas apenas até a exclusão do projeto.`)) void s.remove(id); };

  return (
    <AppShell crumbs={crumbs} status={s.status}>
      <div className="studio">
        <aside className="rail" aria-label="Gerar e biblioteca">
          <div role="tablist" className="tabs small">
            <button role="tab" type="button" aria-selected={rail === "generate"} onClick={() => setRail("generate")}>Gerar</button>
            <button role="tab" type="button" aria-selected={rail === "library"} onClick={() => setRail("library")}>Biblioteca</button>
            <button role="tab" type="button" aria-selected={rail === "assistant"} onClick={() => setRail("assistant")}>Assistente</button>
          </div>
          {rail === "generate" ? <GeneratePanel guide={guide} catalog={s.catalog} job={s.job} busy={s.busy} onGenerate={(p) => void s.generate(p)} onSaveKit={s.saveKit} /> : rail === "library" ? <LibraryPanel catalog={s.catalog} onChanged={() => void s.refreshCatalog()} /> : <AssistantPanel projectId={projectId} selectedBoxId={s.selectedId} onApplied={(box, msg) => s.applyView(box, msg)} />}
        </aside>
        <main className="stage">
          {s.error ? <div onClick={() => s.setError(null)}><Alert kind="error">{s.error}{/plano|upgrade|limite|créditos/i.test(s.error) ? <> <Link to="/plans">Ver planos</Link></> : null}</Alert></div> : null}
          <Reference project={s.project} onSave={s.updateReference} />
          <ReferencePanel projectId={projectId} onGuide={applyGuide} />
          <section aria-label="Beat Boxes">
            <h2 className="section-title">Beat Boxes</h2>
            {generated.length === 0 && others.length === 0 ? (
              <p className="empty">Ainda não há caixas neste projeto. Escolha um estilo à esquerda e gere: cada geração cria exatamente quatro caixas independentes, cada uma com a sua música.</p>
            ) : (
              <>
                <div className="console">
                  {generated.map((b) => <BoxCard key={b.id} box={b} selected={s.selectedId === b.id} onSelect={() => void s.select(b.id)} onDuplicate={() => void s.duplicate(b.id)} onDelete={() => confirmRemove(b.id, b.name)} onRegenerate={() => void s.regenerateBox(b.id)} />)}
                </div>
                {others.length ? <><h3 className="section-sub">Combinações e cópias</h3><div className="console extra">{others.map((b) => <BoxCard key={b.id} box={b} selected={s.selectedId === b.id} onSelect={() => void s.select(b.id)} onDuplicate={() => void s.duplicate(b.id)} onDelete={() => confirmRemove(b.id, b.name)} />)}</div></> : null}
              </>
            )}
          </section>
          {generated.length > 0 ? <BenchSection boxes={s.boxes} catalog={s.catalog} onCombine={s.combine} /> : null}
          {s.view ? (
            <section className="editor" aria-label={`Editor: ${s.view.name}`} data-slot={s.view.slot ?? (s.view.origin === "combined" ? "c" : "x")}>
              <header className="editor-head"><h2>{s.view.name}</h2><p className="muted">Versão {s.view.head_number}. Edições criam versões novas; o original nunca é sobrescrito.</p></header>
              <div role="tablist" className="tabs">
                {TABS.map(([id, label]) => <button key={id} role="tab" type="button" aria-selected={tab === id} id={`tab-${id}`} aria-controls={`panel-${id}`} onClick={() => setTab(id)}>{label}</button>)}
              </div>
              <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} className="tabpanel">
                {tab === "session" ? <SessionTab view={s.view} catalog={s.catalog} busy={s.busy} onApplyNotes={async (id, notes) => { await s.setNotes(id, notes); }} onSwap={(id, ref) => void s.swap(id, ref)} onRegenerate={(id) => void s.regenerate(id)} onRegenerateGroup={(g) => void s.regenerateGroup(g)} onBpm={(n) => void s.setBpm(n)} /> : null}
                {tab === "mixer" ? <MixerTab view={s.view} catalog={s.catalog} onMixer={(id, f) => void s.mixer(id, f)} onEffects={(id, fx) => void s.effects(id, fx)} onSwap={(id, ref) => void s.swap(id, ref)} onMaster={(db) => void s.master(db)} /> : null}
                {tab === "history" ? <HistoryTab view={s.view} history={s.history} onUndo={() => void s.undo()} onRedo={() => void s.redo()} onRestore={(n) => void s.restore(n)} /> : null}
                {tab === "export" ? <ExportTab view={s.view} onExport={s.exportBox} /> : null}
              </div>
            </section>
          ) : null}
        </main>
      </div>
    </AppShell>
  );
}
