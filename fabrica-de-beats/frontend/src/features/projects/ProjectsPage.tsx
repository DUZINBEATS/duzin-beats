import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "../../app/router";
import { AppShell } from "../../components/layout/layout";
import { Alert, Button, Field, Spinner } from "../../components/ui/ui";
import { studioApi } from "../../services/api";
import type { Project } from "../../types/api";
import { errorMessage } from "../../utils/errors";
import { whenLabel } from "../../utils/format";

export function ProjectsPage() {
  const navigate = useNavigate();
  const [projects, setProjects] = useState<Project[] | null>(null);
  const [name, setName] = useState("");
  const [reference, setReference] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    studioApi.projects().then((r) => setProjects(r.projects)).catch((e) => { setError(errorMessage(e)); setProjects([]); });
  }, []);

  async function create(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) { setError("Dê um nome ao projeto."); return; }
    setBusy(true); setError(null);
    try {
      const { project } = await studioApi.createProject(name.trim(), reference.trim() || undefined);
      navigate(`/projects/${project.id}`);
    } catch (err) { setError(errorMessage(err)); } finally { setBusy(false); }
  }
  async function remove(p: Project) {
    if (!window.confirm(`Excluir o projeto “${p.name}” e todas as suas caixas? Isso não pode ser desfeito.`)) return;
    try { await studioApi.deleteProject(p.id); setProjects((list) => (list ?? []).filter((x) => x.id !== p.id)); } catch (err) { setError(errorMessage(err)); }
  }
  return (
    <AppShell crumbs={<span>Projetos</span>}>
      <main className="page">
        <h1>Seus projetos</h1>
        {error ? <Alert kind="error">{error}</Alert> : null}
        <form className="card inline-form" onSubmit={(e) => void create(e)}>
          <Field label="Nome do novo projeto" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} />
          <Field label="Link de referência no YouTube (opcional)" value={reference} onChange={(e) => setReference(e.target.value)} hint="Toca no player oficial do YouTube. O áudio nunca é baixado." />
          <Button type="submit" loading={busy}>Criar projeto</Button>
        </form>
        {projects === null ? <Spinner label="Carregando projetos" /> : projects.length === 0 ? (
          <p className="empty">Nenhum projeto ainda. Crie o primeiro acima e gere suas quatro caixas.</p>
        ) : (
          <ul className="project-list">
            {projects.map((p) => (
              <li key={p.id} className="card">
                <div><Link to={`/projects/${p.id}`} className="project-name">{p.name}</Link><p className="muted">Atualizado em {whenLabel(p.updated_at)}{p.reference_video_id ? " — com referência" : ""}</p></div>
                <Button variant="danger" onClick={() => void remove(p)} aria-label={`Excluir o projeto ${p.name}`}>Excluir</Button>
              </li>
            ))}
          </ul>
        )}
      </main>
    </AppShell>
  );
}
