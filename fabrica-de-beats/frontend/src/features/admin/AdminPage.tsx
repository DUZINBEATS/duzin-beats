import { useCallback, useEffect, useState, type FormEvent } from "react";
import { AppShell } from "../../components/layout/layout";
import { Alert, Button, Field, SelectField, Spinner } from "../../components/ui/ui";
import { adminApi } from "../../services/api";
import type { AdminOverview, AdminUser, PaymentView, Plan, SubscriptionView } from "../../types/api";
import { errorMessage } from "../../utils/errors";
import { dayLabel, moneyBRL } from "../../utils/format";

type Tab = "overview" | "users" | "payments" | "plans" | "generations" | "audit";
const TABS: [Tab, string][] = [["overview", "Visão geral"], ["users", "Usuários"], ["payments", "Pagamentos"], ["plans", "Planos"], ["generations", "Gerações"], ["audit", "Auditoria"]];
const PLAN_FIELDS: [keyof Plan, string][] = [["price_cents", "Preço (centavos)"], ["generations", "Gerações/mês"], ["regenerations", "Novas versões/mês"], ["exports", "Exportações/mês"], ["stems", "Stems/mês"], ["ai_commands", "Comandos IA/mês"], ["storage_mb", "Armazenamento (MB)"], ["max_projects", "Projetos"]];

function Overview() {
  const [o, setO] = useState<AdminOverview | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { adminApi.overview().then(setO).catch((e) => setError(errorMessage(e))); }, []);
  if (error) return <Alert kind="error">{error}</Alert>;
  if (!o) return <Spinner />;
  return (
    <div>
      <div className="kpis">
        <div className="kpi"><span>Usuários</span><strong>{o.users}</strong></div>
        <div className="kpi"><span>Assinantes ativos</span><strong>{Object.entries(o.subscriptions_by_plan).map(([k, v]) => `${k}: ${v}`).join(" · ") || "0"}</strong></div>
        <div className="kpi"><span>Receita confirmada no mês</span><strong>{moneyBRL(o.revenue_month_cents)}</strong></div>
        <div className="kpi"><span>Estimativa mensal (MRR)</span><strong>{moneyBRL(o.mrr_estimate_cents)}</strong></div>
        <div className="kpi"><span>Pagamentos pendentes</span><strong>{o.pending_payments}</strong></div>
        <div className="kpi"><span>Gerações no mês</span><strong>{Object.entries(o.generations_month).map(([k, v]) => `${k}: ${v}`).join(" · ") || "0"}</strong></div>
      </div>
      <p className="hint">{o.note} Pagamentos {o.payments_enabled ? "configurados" : "NÃO configurados"}.</p>
    </div>
  );
}

function UserDetail({ id, onChanged }: { id: string; onChanged: () => void }) {
  const [d, setD] = useState<{ user: AdminUser; subscription: SubscriptionView; payments: PaymentView[] } | null>(null);
  const [plan, setPlan] = useState("pro");
  const [days, setDays] = useState(30);
  const [kind, setKind] = useState("generation");
  const [amount, setAmount] = useState(5);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const load = useCallback(() => { adminApi.user(id).then(setD).catch((e) => setError(errorMessage(e))); }, [id]);
  useEffect(load, [load]);
  async function run(fn: () => Promise<unknown>, done: string) { setError(null); setOk(null); try { await fn(); setOk(done); load(); onChanged(); } catch (e) { setError(errorMessage(e)); } }
  if (!d) return error ? <Alert kind="error">{error}</Alert> : <Spinner />;
  const submit = (e: FormEvent) => e.preventDefault();
  return (
    <form className="card" onSubmit={submit} aria-label={`Usuário ${d.user.username}`}>
      <h3>{d.user.display_name} <small className="muted">@{d.user.username} · {d.user.email}</small></h3>
      <p>Papel: {d.user.role} · Situação: <strong>{d.user.status}</strong> · Plano: <strong>{d.subscription.plan.name}</strong> ({d.subscription.state}{d.subscription.paid_until ? ` até ${dayLabel(d.subscription.paid_until)}` : ""})</p>
      {error ? <Alert kind="error">{error}</Alert> : null}{ok ? <Alert kind="success">{ok}</Alert> : null}
      <Field label="Motivo (obrigatório, fica na auditoria)" value={reason} onChange={(e) => setReason(e.target.value)} />
      <div className="toolbar">
        <SelectField label="Conceder plano" value={plan} onChange={(e) => setPlan(e.target.value)}><option value="pro">Pro</option><option value="studio">Studio</option></SelectField>
        <Field label="Dias" type="number" min={1} max={365} value={days} onChange={(e) => setDays(Number(e.target.value))} />
        <Button type="button" onClick={() => void run(() => adminApi.grantPlan(id, plan, days, reason), "Plano concedido.")}>Conceder</Button>
      </div>
      <div className="toolbar">
        <SelectField label="Créditos" value={kind} onChange={(e) => setKind(e.target.value)}><option value="generation">Gerações</option><option value="export">Exportações</option><option value="stems">Stems</option><option value="ai_command">Comandos IA</option></SelectField>
        <Field label="Quantidade (+ concede, − retira)" type="number" value={amount} onChange={(e) => setAmount(Number(e.target.value))} />
        <Button type="button" variant="ghost" onClick={() => void run(() => adminApi.credits(id, kind, amount, reason), "Créditos ajustados.")}>Ajustar</Button>
      </div>
      <div className="toolbar">
        {d.user.status === "active" ? <Button type="button" variant="danger" onClick={() => void run(() => adminApi.setStatus(id, "suspended", reason), "Conta suspensa e sessões encerradas.")}>Suspender conta</Button> : <Button type="button" variant="ghost" onClick={() => void run(() => adminApi.setStatus(id, "active", reason), "Conta reativada.")}>Reativar conta</Button>}
      </div>
      <h4>Últimos pagamentos</h4>
      {d.payments.length === 0 ? <p className="muted">Nenhum.</p> : <ul>{d.payments.map((p) => <li key={p.id}>{dayLabel(p.created_at)} · {p.plan} · {moneyBRL(p.amount_cents)} · {p.status}</li>)}</ul>}
    </form>
  );
}

function Users() {
  const [q, setQ] = useState("");
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [sel, setSel] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const search = useCallback(() => { adminApi.users(q).then((r) => setUsers(r.users)).catch((e) => setError(errorMessage(e))); }, [q]);
  useEffect(search, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div>
      {error ? <Alert kind="error">{error}</Alert> : null}
      <form className="toolbar" onSubmit={(e) => { e.preventDefault(); search(); }}><Field label="Buscar por e-mail ou usuário" value={q} onChange={(e) => setQ(e.target.value)} /><Button type="submit" variant="ghost">Buscar</Button></form>
      <div className="matrix-wrap"><table className="matrix"><thead><tr><th scope="col">Usuário</th><th scope="col">E-mail</th><th scope="col">Papel</th><th scope="col">Situação</th><th scope="col" /></tr></thead>
        <tbody>{users.map((u) => <tr key={u.id}><th scope="row">{u.username}</th><td>{u.email}</td><td>{u.role}</td><td>{u.status}</td><td><Button type="button" variant="ghost" onClick={() => setSel(u.id)}>Abrir</Button></td></tr>)}</tbody></table></div>
      {sel ? <UserDetail key={sel} id={sel} onChanged={search} /> : null}
    </div>
  );
}

function Payments() {
  const [rows, setRows] = useState<Awaited<ReturnType<typeof adminApi.payments>>["payments"]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(() => { adminApi.payments().then((r) => setRows(r.payments)).catch((e) => setError(errorMessage(e))); }, []);
  useEffect(load, [load]);
  return (
    <div>
      {error ? <Alert kind="error">{error}</Alert> : null}{msg ? <Alert kind="success">{msg}</Alert> : null}
      <div className="toolbar"><Button type="button" variant="ghost" onClick={() => adminApi.reconcile().then((r) => { setMsg(`Conciliação: ${r.checked} conferidos, ${r.updated} atualizados, ${r.expired} expirados, ${r.errors} erros.`); load(); }).catch((e) => setError(errorMessage(e)))}>Conciliar pendentes com o provedor</Button></div>
      <div className="matrix-wrap"><table className="matrix"><thead><tr><th scope="col">Data</th><th scope="col">Plano</th><th scope="col">Valor</th><th scope="col">Forma</th><th scope="col">Situação</th><th scope="col">ID no provedor</th></tr></thead>
        <tbody>{rows.map((p) => <tr key={p.id}><td>{dayLabel(p.created_at)}</td><td>{p.plan}</td><td>{moneyBRL(p.amount_cents)}</td><td>{p.method}</td><td>{p.status}</td><td>{p.provider_payment_id ?? "—"}</td></tr>)}</tbody></table></div>
    </div>
  );
}

function Plans() {
  const [plans, setPlans] = useState<Plan[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  useEffect(() => { adminApi.plans().then((r) => setPlans(r.plans)).catch((e) => setError(errorMessage(e))); }, []);
  const set = (slug: string, key: keyof Plan, value: number) => setPlans((ps) => ps.map((p) => (p.slug === slug ? { ...p, [key]: value } : p)));
  async function save(p: Plan) {
    setError(null); setOk(null);
    try { await adminApi.updatePlan(p.slug, Object.fromEntries(PLAN_FIELDS.map(([k]) => [k, p[k]]))); setOk(`Plano ${p.name} salvo.`); } catch (e) { setError(errorMessage(e)); }
  }
  return (
    <div>
      <p className="hint">Alterar limites vale para todos os usuários do plano a partir do próximo uso. Preço novo só vale para novas cobranças.</p>
      {error ? <Alert kind="error">{error}</Alert> : null}{ok ? <Alert kind="success">{ok}</Alert> : null}
      {plans.map((p) => (
        <section key={p.slug} className="card" aria-label={`Plano ${p.name}`}>
          <h3>{p.name}</h3>
          <div className="toolbar">{PLAN_FIELDS.map(([k, label]) => <Field key={k} label={label} type="number" min={0} value={Number(p[k])} disabled={p.slug === "starter" && k === "price_cents"} onChange={(e) => set(p.slug, k, Number(e.target.value))} />)}<Button type="button" onClick={() => void save(p)}>Salvar</Button></div>
        </section>
      ))}
    </div>
  );
}

function Generations() {
  const [rows, setRows] = useState<Awaited<ReturnType<typeof adminApi.generations>>["generations"]>([]);
  const [status, setStatus] = useState("");
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { adminApi.generations(status).then((r) => setRows(r.generations)).catch((e) => setError(errorMessage(e))); }, [status]);
  return (
    <div>
      {error ? <Alert kind="error">{error}</Alert> : null}
      <SelectField label="Situação" value={status} onChange={(e) => setStatus(e.target.value)}><option value="">Todas</option><option value="failed">Com erro</option><option value="running">Em execução</option><option value="queued">Na fila</option><option value="succeeded">Concluídas</option></SelectField>
      <div className="matrix-wrap"><table className="matrix"><thead><tr><th scope="col">Data</th><th scope="col">Estilo</th><th scope="col">Situação</th><th scope="col">Tentativas</th><th scope="col">Erro</th></tr></thead>
        <tbody>{rows.map((g) => <tr key={g.id}><td>{dayLabel(g.created_at)}</td><td>{g.style ?? "—"}</td><td>{g.status} ({g.progress}%)</td><td>{g.attempts}</td><td>{g.error_code ? `${g.error_code}: ${g.error_message ?? ""}` : "—"}</td></tr>)}</tbody></table></div>
    </div>
  );
}

function Audit() {
  const [rows, setRows] = useState<Awaited<ReturnType<typeof adminApi.audit>>["events"]>([]);
  const [prefix, setPrefix] = useState("admin.");
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(() => { adminApi.audit(prefix).then((r) => setRows(r.events)).catch((e) => setError(errorMessage(e))); }, [prefix]);
  useEffect(load, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div>
      {error ? <Alert kind="error">{error}</Alert> : null}
      <form className="toolbar" onSubmit={(e) => { e.preventDefault(); load(); }}><Field label="Prefixo do evento (ex.: admin., billing., auth.)" value={prefix} onChange={(e) => setPrefix(e.target.value)} /><Button type="submit" variant="ghost">Filtrar</Button></form>
      <div className="matrix-wrap"><table className="matrix"><thead><tr><th scope="col">Quando</th><th scope="col">Evento</th><th scope="col">Resultado</th><th scope="col">Alvo</th></tr></thead>
        <tbody>{rows.map((e, i) => <tr key={i}><td>{new Date(e.at).toLocaleString("pt-BR")}</td><td>{e.event}</td><td>{e.outcome}</td><td>{e.target_type ? `${e.target_type} ${e.target_id ?? ""}` : "—"}</td></tr>)}</tbody></table></div>
    </div>
  );
}

export function AdminPage() {
  const [tab, setTab] = useState<Tab>("overview");
  return (
    <AppShell crumbs={<span>Administração</span>}>
      <main className="page wide">
        <h1>Painel administrativo</h1>
        <div role="tablist" className="tabs">{TABS.map(([id, label]) => <button key={id} role="tab" type="button" aria-selected={tab === id} onClick={() => setTab(id)}>{label}</button>)}</div>
        <div role="tabpanel">
          {tab === "overview" ? <Overview /> : tab === "users" ? <Users /> : tab === "payments" ? <Payments /> : tab === "plans" ? <Plans /> : tab === "generations" ? <Generations /> : <Audit />}
        </div>
      </main>
    </AppShell>
  );
}
