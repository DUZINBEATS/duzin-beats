import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link } from "../../app/router";
import { billingApi } from "../../services/api";
import type { SubscriptionView } from "../../types/api";
import { Alert, Button, Field, SelectField } from "../../components/ui/ui";
import { usePlayer } from "../../hooks/usePlayer";
import type { Catalog, Generation } from "../../types/api";
import { STYLE_LABELS } from "../../utils/format";

const ROLE_CATS: Record<string, string[]> = {
  kick: ["kick"], snare: ["snare"], clap: ["clap"], hat: ["hat"], open_hat: ["hat"], tambor: ["tambor", "perc"], perc: ["perc"], pandeiro: ["pandeiro"], tanta: ["tanta"], surdo: ["surdo"], recoreco: ["recoreco"],
  bass: ["bass"], harmony: ["pad", "piano"], melody: ["lead", "piano", "guitar", "accordion"], violao: ["guitar"], cavaquinho: ["guitar"], guitarra: ["guitar", "lead"], sanfona: ["accordion"], teclado: ["piano", "pad"],
};
const MODES = [["minor", "menor"], ["major", "maior"], ["phrygian", "frígio"], ["harmonic_minor", "menor harmônica"], ["dorian", "dórico"]] as const;

export interface GuideSignal { bpm: number | null; tonic: string | null; mode: string | null; bars: number; nonce: number; referenceId?: string; referenceName?: string; style?: string | null }

export function GeneratePanel({ catalog, job, busy, onGenerate, onSaveKit, guide }: { guide?: GuideSignal | null; catalog: Catalog; job: Generation | null; busy: boolean; onGenerate: (params: Record<string, unknown>) => void; onSaveKit: (name: string, pieces: Record<string, string>) => Promise<void> }) {
  const player = usePlayer();
  const [style, setStyle] = useState("funk");
  const info = catalog.styles[style];
  const [autoBpm, setAutoBpm] = useState(true);
  const [bpm, setBpm] = useState(130);
  const [autoKey, setAutoKey] = useState(true);
  const [tonic, setTonic] = useState("C");
  const [mode, setMode] = useState("minor");
  const [bars, setBars] = useState(8);
  const [kit, setKit] = useState("");
  const [overrides, setOverrides] = useState<Record<string, string>>({});
  const [seed, setSeed] = useState("");
  const [kitName, setKitName] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [sub, setSub] = useState<SubscriptionView | null>(null);
  const [guideMsg, setGuideMsg] = useState<string | null>(null);
  const [refLink, setRefLink] = useState<{ id: string; name: string } | null>(null);
  const [refMode, setRefMode] = useState<"inspirado" | "fiel">("inspirado");
  const [rights, setRights] = useState(false);
  useEffect(() => { billingApi.subscription().then(setSub).catch(() => undefined); }, [job?.status]);
  useEffect(() => {
    if (!guide) return;
    if (guide.referenceId) {
      // geração a partir do perfil completo: andamento, tom e duração vêm da própria música (o servidor decide)
      setRefLink({ id: guide.referenceId, name: guide.referenceName ?? "referência" });
      setRefMode("inspirado"); setRights(false); setAutoBpm(true); setAutoKey(true);
      if (guide.style && catalog.styles[guide.style]) { setStyle(guide.style); setKit(""); setOverrides({}); }
      setGuideMsg(`Referência “${guide.referenceName ?? ""}” vinculada: as quatro caixas seguem o perfil da música inteira (andamento, groove, harmonia, instrumentação e arranjo), com melodia nova.`);
      return;
    }
    setRefLink(null);
    if (guide.bpm) { setAutoBpm(false); setBpm(Math.round(guide.bpm)); }
    if (guide.tonic && guide.mode) { setAutoKey(false); setTonic(guide.tonic); setMode(guide.mode); }
    if ([4, 8, 16].includes(guide.bars)) setBars(guide.bars);
    setGuideMsg("BPM e tom da referência aplicados. Ajuste se quiser e gere.");
  }, [guide?.nonce]); // eslint-disable-line react-hooks/exhaustive-deps
  const gen = sub?.usage.generation;
  const noCredits = !!sub?.enforced && !!gen && !gen.unlimited && gen.remaining !== null && gen.remaining <= 0;

  const kits = useMemo(() => catalog.kits.filter((k) => k.origin === "user" || k.style === style), [catalog.kits, style]);
  function pickStyle(s: string) {
    setStyle(s); setKit(""); setOverrides({});
    const si = catalog.styles[s];
    if (si) { setBpm(si.bpm[2]); setMode(si.keys[0]?.[1] ?? "minor"); }
  }
  function options(role: string) {
    const cats = ROLE_CATS[role] ?? [];
    return catalog.instruments.filter((i) => cats.includes(i.category));
  }
  function submit(e: FormEvent) {
    e.preventDefault();
    const params: Record<string, unknown> = refLink ? { style, reference_id: refLink.id, reference_mode: refMode, rights_confirmed: refMode === "fiel" ? rights : false } : { style, bars };
    if (!autoBpm) params.bpm = bpm;
    if (!autoKey) { params.tonic = tonic; params.mode = mode; }
    if (kit) params.kit = kit;
    if (Object.keys(overrides).length) params.instruments = overrides;
    if (seed.trim()) params.master_seed = Number(seed);
    onGenerate(params);
  }
  async function saveKit() {
    setMsg(null);
    try { await onSaveKit(kitName.trim(), overrides); setKitName(""); setMsg("Kit salvo na biblioteca."); } catch (e) { setMsg(e instanceof Error ? e.message : "Não foi possível salvar o kit."); }
  }
  const running = job && (job.status === "queued" || job.status === "running");

  return (
    <form className="panel" onSubmit={submit} aria-label="Gerar quatro Beat Boxes">
      <h2>Gerar quatro caixas</h2>
      {guideMsg ? <p className="hint" role="status">{guideMsg}</p> : null}
      {refLink ? (
        <fieldset>
          <legend>A partir da referência “{refLink.name}”</legend>
          <label className="check"><input type="radio" name="ref-mode" checked={refMode === "inspirado"} onChange={() => setRefMode("inspirado")} /> Inspirado (padrão): mesma identidade, melodia original</label>
          <label className="check"><input type="radio" name="ref-mode" checked={refMode === "fiel"} onChange={() => setRefMode("fiel")} /> Reconstrução fiel (só com direitos sobre a música)</label>
          {refMode === "fiel" ? <label className="check"><input type="checkbox" checked={rights} onChange={(e) => setRights(e.target.checked)} /> Declaro que tenho os direitos (ou autorização do titular) para reproduzir as melodias desta música.</label> : null}
          <Button type="button" variant="ghost" onClick={() => { setRefLink(null); setGuideMsg(null); }}>Desvincular referência</Button>
        </fieldset>
      ) : null}
      <fieldset className="styles">
        <legend>Estilo</legend>
        {Object.keys(catalog.styles).map((s) => (
          <label key={s} className={`style-chip${s === style ? " on" : ""}`}><input type="radio" name="style" checked={s === style} onChange={() => pickStyle(s)} />{STYLE_LABELS[s] ?? s}</label>
        ))}
      </fieldset>
      <div className="row">
        <label className="check"><input type="checkbox" checked={autoBpm} onChange={(e) => setAutoBpm(e.target.checked)} /> BPM automático</label>
        {!autoBpm ? <Field label="BPM" type="number" min={40} max={220} value={bpm} onChange={(e) => setBpm(Number(e.target.value))} /> : <p className="hint">{refLink ? "O mesmo andamento da referência." : `Típico do ${STYLE_LABELS[style]}: ${info?.bpm[0]}–${info?.bpm[1]}`}</p>}
      </div>
      <div className="row">
        <label className="check"><input type="checkbox" checked={autoKey} onChange={(e) => setAutoKey(e.target.checked)} /> Tom automático</label>
        {!autoKey ? (
          <div className="pair">
            <SelectField label="Tônica" value={tonic} onChange={(e) => setTonic(e.target.value)}>{catalog.tonics.map((t) => <option key={t}>{t}</option>)}</SelectField>
            <SelectField label="Modo" value={mode} onChange={(e) => setMode(e.target.value)}>{MODES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</SelectField>
          </div>
        ) : refLink ? <p className="hint">O mesmo tom da referência.</p> : null}
      </div>
      {refLink ? <p className="hint">Duração: a música inteira da referência (até 160 compassos).</p> : <SelectField label="Duração" value={bars} onChange={(e) => setBars(Number(e.target.value))}>{[4, 8, 12, 16].map((b) => <option key={b} value={b}>{b} compassos</option>)}</SelectField>}
      <SelectField label="Kit de bateria" value={kit} onChange={(e) => setKit(e.target.value)}>
        <option value="">Padrão do estilo</option>
        {kits.map((k) => <option key={k.ref} value={k.ref}>{k.name}{k.origin === "user" ? " (meu)" : ""}</option>)}
      </SelectField>
      <details>
        <summary>Escolher instrumento por papel</summary>
        {info?.roles.map((r) => (
          <div key={r.role} className="role-pick">
            <SelectField label={r.name} value={overrides[r.role] ?? ""} onChange={(e) => setOverrides((o) => { const n = { ...o }; if (e.target.value) n[r.role] = e.target.value; else delete n[r.role]; return n; })}>
              <option value="">Padrão</option>
              {options(r.role).map((i) => <option key={i.ref} value={i.ref}>{i.name}{i.origin === "user" ? " (meu sample)" : ""}</option>)}
            </SelectField>
            <Button type="button" variant="ghost" aria-label={`Ouvir ${r.name}`} onClick={() => void player.playPreview(overrides[r.role] ?? r.default)}>Ouvir</Button>
          </div>
        ))}
        {Object.keys(overrides).length ? (
          <div className="kit-save"><Field label="Salvar escolhas como kit" value={kitName} onChange={(e) => setKitName(e.target.value)} placeholder="Nome do kit" /><Button type="button" variant="ghost" disabled={!kitName.trim()} onClick={() => void saveKit()}>Salvar kit</Button></div>
        ) : null}
        {msg ? <p className="hint">{msg}</p> : null}
      </details>
      <details>
        <summary>Avançado</summary>
        <Field label="Semente (opcional)" inputMode="numeric" value={seed} onChange={(e) => setSeed(e.target.value.replace(/\D/g, ""))} hint="A mesma semente com os mesmos ajustes gera as mesmas quatro caixas." />
      </details>
      {gen && sub?.enforced ? <p className="hint" role="status">{gen.unlimited ? "Modo proprietário: gerações ilimitadas." : `Plano ${sub.plan.name}: ${gen.remaining} de ${gen.limit} gerações restantes neste ciclo.`}{noCredits ? <> Seus créditos acabaram. <Link to="/plans">Ver planos</Link></> : null}</p> : null}
      <Button type="submit" loading={busy || !!running} disabled={noCredits || (!!refLink && refMode === "fiel" && !rights)}>Gerar quatro caixas</Button>
      {running ? (
        <div className="progress" role="status">
          <progress max={100} value={job.progress} aria-label="Progresso da geração" />
          <p>{job.stage || "Na fila"} — {job.progress}%</p>
        </div>
      ) : null}
      {job && job.status === "failed" ? <Alert kind="error">{job.error?.message ?? "A geração falhou."} Nenhuma caixa foi criada.</Alert> : null}
      <p className="hint">{catalog.synthesized_notice}</p>
    </form>
  );
}
