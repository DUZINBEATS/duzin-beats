import { useState, type FormEvent } from "react";
import { Alert, Button, Field, SelectField } from "../../components/ui/ui";
import { usePlayer } from "../../hooks/usePlayer";
import { studioApi } from "../../services/api";
import type { Catalog } from "../../types/api";
import { errorMessage } from "../../utils/errors";

const CATEGORIES = ["kick", "snare", "clap", "hat", "perc", "bass", "lead", "pad", "piano", "guitar", "fx"];

export function LibraryPanel({ catalog, onChanged }: { catalog: Catalog; onChanged: () => void }) {
  const player = usePlayer();
  const [filter, setFilter] = useState("all");
  const [name, setName] = useState("");
  const [category, setCategory] = useState("kick");
  const [kind, setKind] = useState("oneshot");
  const [root, setRoot] = useState("60");
  const [file, setFile] = useState<File | null>(null);
  const [msg, setMsg] = useState<{ kind: "error" | "success"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function upload(e: FormEvent) {
    e.preventDefault();
    if (!file || !name.trim()) { setMsg({ kind: "error", text: "Escolha um arquivo WAV e dê um nome." }); return; }
    const form = new FormData();
    form.append("file", file); form.append("name", name.trim()); form.append("category", category); form.append("kind", kind);
    if (kind === "melodic") form.append("root_note", root);
    setBusy(true); setMsg(null);
    try { await studioApi.importSample(form); setName(""); setFile(null); setMsg({ kind: "success", text: "Sample importado. Já aparece na escolha de instrumentos." }); onChanged(); }
    catch (err) { setMsg({ kind: "error", text: errorMessage(err) }); } finally { setBusy(false); }
  }
  async function toggleFav(ref: string, on: boolean) { try { await studioApi.favorite(ref, on); onChanged(); } catch (err) { setMsg({ kind: "error", text: errorMessage(err) }); } }
  async function removeSample(id: string) {
    if (!window.confirm("Excluir este sample?")) return;
    try { await studioApi.deleteSample(id); onChanged(); } catch (err) { setMsg({ kind: "error", text: errorMessage(err) }); }
  }
  async function removeKit(id: string) { try { await studioApi.deleteKit(id); onChanged(); } catch (err) { setMsg({ kind: "error", text: errorMessage(err) }); } }
  const favs = new Set(catalog.favorites);
  const items = catalog.instruments.filter((i) => filter === "all" ? true : filter === "fav" ? favs.has(i.ref) : filter === "mine" ? i.origin === "user" : i.category === filter);
  const myKits = catalog.kits.filter((k) => k.origin === "user");

  return (
    <div className="panel">
      <h2>Biblioteca</h2>
      {msg ? <Alert kind={msg.kind}>{msg.text}</Alert> : null}
      <form onSubmit={(e) => void upload(e)} className="import">
        <h3>Importar sample WAV</h3>
        <p className="hint">Só envie áudio que você tem direito de usar. O arquivo é validado pelo conteúdo e regravado limpo.</p>
        <Field label="Arquivo WAV" type="file" accept=".wav,audio/wav" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
        <Field label="Nome" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} />
        <div className="pair">
          <SelectField label="Categoria" value={category} onChange={(e) => setCategory(e.target.value)}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</SelectField>
          <SelectField label="Tipo" value={kind} onChange={(e) => setKind(e.target.value)}><option value="oneshot">Golpe único (bateria)</option><option value="melodic">Melódico</option></SelectField>
        </div>
        {kind === "melodic" ? <Field label="Nota raiz (MIDI)" type="number" min={0} max={127} value={root} onChange={(e) => setRoot(e.target.value)} hint="60 = Dó central" /> : null}
        <Button type="submit" loading={busy}>Importar</Button>
      </form>
      <h3>Instrumentos</h3>
      <SelectField label="Mostrar" value={filter} onChange={(e) => setFilter(e.target.value)}>
        <option value="all">Todos</option><option value="fav">Favoritos</option><option value="mine">Meus samples</option>
        {Array.from(new Set(catalog.instruments.map((i) => i.category))).sort().map((c) => <option key={c} value={c}>{c}</option>)}
      </SelectField>
      <ul className="inst-list">
        {items.map((i) => (
          <li key={i.ref}>
            <button type="button" className="icon-btn" aria-pressed={favs.has(i.ref)} aria-label={`${favs.has(i.ref) ? "Remover dos" : "Adicionar aos"} favoritos: ${i.name}`} onClick={() => void toggleFav(i.ref, !favs.has(i.ref))}>{favs.has(i.ref) ? "★" : "☆"}</button>
            <span className="inst-name">{i.name}<small>{i.origin === "user" ? "seu sample" : "sintetizado"}</small></span>
            <Button type="button" variant="ghost" onClick={() => void player.playPreview(i.ref)} aria-label={`Ouvir ${i.name}`}>Ouvir</Button>
            {i.origin === "user" && i.id ? <Button type="button" variant="danger" onClick={() => void removeSample(i.id as string)} aria-label={`Excluir ${i.name}`}>Excluir</Button> : null}
          </li>
        ))}
      </ul>
      {myKits.length ? (
        <>
          <h3>Meus kits</h3>
          <ul className="inst-list">{myKits.map((k) => <li key={k.ref}><span className="inst-name">{k.name}<small>{Object.keys(k.pieces).length} peças</small></span><Button type="button" variant="danger" onClick={() => void removeKit(k.ref.slice(4))}>Excluir</Button></li>)}</ul>
        </>
      ) : null}
    </div>
  );
}
