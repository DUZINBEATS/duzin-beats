import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "../../app/router";
import { AppShell } from "../../components/layout/layout";
import { Alert, Button, Field, SelectField, Spinner } from "../../components/ui/ui";
import { useAuth } from "../../contexts/AuthContext";
import { accountApi, billingApi } from "../../services/api";
import type { PaymentView, SubscriptionView, UsageKind } from "../../types/api";
import { errorMessage } from "../../utils/errors";
import { dayLabel, moneyBRL } from "../../utils/format";

const STATUS: Record<string, string> = { pending: "Aguardando confirmação", approved: "Aprovado", rejected: "Recusado", cancelled: "Cancelado", refunded: "Estornado", expired: "Expirado", mismatch: "Valor divergente (em análise)" };
const STATE: Record<string, string> = { free: "Gratuito", active: "Ativo", past_due: "Vencido (em carência)", owner: "Proprietário (acesso ilimitado)" };

function Meter({ label, used, limit, bonus }: { label: string; used: number; limit: number | null; bonus: number }) {
  if (limit === null) return <div className="usage-line"><div className="usage-head"><span>{label}</span><span>{used} usados · ilimitado</span></div></div>;
  const pct = limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 0;
  return (
    <div className="usage-line">
      <div className="usage-head"><span>{label}</span><span>{limit > 0 ? `${used} de ${limit}${bonus ? ` (+${bonus} extras)` : ""}` : "não incluído no plano"}</span></div>
      <progress max={100} value={pct} aria-label={`${label}: ${used} de ${limit}`} />
    </div>
  );
}

export function AccountPage() {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const { search } = useLocation();
  const paymentId = new URLSearchParams(search).get("payment");
  const [sub, setSub] = useState<SubscriptionView | null>(null);
  const [payments, setPayments] = useState<PaymentView[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [downgrade, setDowngrade] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [password, setPassword] = useState("");
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [watching, setWatching] = useState<string | null>(null);

  const load = useCallback(async () => {
    try { const [s, p] = await Promise.all([billingApi.subscription(), billingApi.payments()]); setSub(s); setPayments(p.payments); } catch (e) { setError(errorMessage(e)); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  // Volta do checkout: só o SERVIDOR (que consulta o provedor) diz se o pagamento foi aprovado.
  useEffect(() => {
    if (!paymentId) return;
    let alive = true, tries = 0;
    setWatching("Aguardando a confirmação do pagamento pelo provedor…");
    const tick = async () => {
      try {
        const { payment } = await billingApi.payment(paymentId);
        if (!alive) return;
        if (payment.status === "pending" && tries++ < 40) { setTimeout(() => void tick(), 3000); return; }
        setWatching(payment.status === "approved" ? "Pagamento confirmado pelo provedor. Seu plano já está ativo." : payment.status === "pending" ? "Ainda sem confirmação. Se você já pagou, aguarde alguns minutos e atualize a página." : `Pagamento ${STATUS[payment.status]?.toLowerCase() ?? payment.status}.`);
        await load();
      } catch (e) { if (alive) { setWatching(null); setError(errorMessage(e)); } }
    };
    void tick();
    return () => { alive = false; };
  }, [paymentId, load]);

  async function act(fn: () => Promise<SubscriptionView>, ok: string) {
    setError(null); setNotice(null); setBusy(true);
    try { setSub(await fn()); setNotice(ok); } catch (e) { setError(errorMessage(e)); } finally { setBusy(false); }
  }

  async function download() {
    setError(null);
    try {
      const { blob, filename } = await accountApi.exportData();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = filename ?? "fabrica-de-beats-meus-dados.json"; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      setNotice("Seus dados foram baixados em JSON.");
    } catch (e) { setError(errorMessage(e)); }
  }

  async function remove(e: FormEvent) {
    e.preventDefault(); setError(null); setBusy(true);
    try { await accountApi.deleteAccount(password, typed); try { await logout(); } catch { /* sessão já encerrada */ } navigate("/login"); } catch (err) { setError(errorMessage(err)); setBusy(false); }
  }

  return (
    <AppShell crumbs={<span>Conta</span>}>
      <main className="page">
        <h1>Sua conta</h1>
        {error ? <Alert kind="error">{error}</Alert> : null}
        {notice ? <Alert kind="success">{notice}</Alert> : null}
        {watching ? <Alert kind="info"><span role="status">{watching}</span></Alert> : null}
        {!sub ? <Spinner label="Carregando assinatura" /> : (
          <>
            <section className="card" aria-label="Assinatura">
              <h2>Assinatura</h2>
              <p><strong>{sub.owner ? "Conta do proprietário" : `Plano ${sub.plan.name}`}</strong> — {STATE[sub.state] ?? sub.state}{sub.paid_until ? ` até ${dayLabel(sub.paid_until)}` : ""}</p>
              {sub.owner ? <Alert kind="info">Modo proprietário: todos os recursos Premium liberados e uso ilimitado de gerações, Beat Boxes, assistente de IA, exportações e importações para testes. Validado no servidor; não existe para clientes.</Alert> : null}
              {sub.state === "past_due" ? <Alert kind="error">O pagamento do período venceu. Você mantém o plano por alguns dias de carência, sem créditos novos. <Link to="/plans">Renovar agora</Link></Alert> : null}
              {sub.next_plan ? <p className="muted">Na renovação, seu plano passa para <strong>{sub.next_plan}</strong>.</p> : null}
              {sub.cancel_at_period_end ? <p className="muted">Você marcou o cancelamento: o plano não será renovado e volta ao gratuito em {dayLabel(sub.paid_until)}.</p> : null}
              <div className="toolbar">
                {sub.owner ? null : <Link className="btn btn-primary" to="/plans">{sub.state === "free" ? "Ver planos e assinar" : "Mudar ou renovar plano"}</Link>}
                {sub.state !== "free" && !sub.cancel_at_period_end ? <Button variant="ghost" disabled={busy} onClick={() => void act(billingApi.cancel, "Cancelamento registrado. Nada mais será cobrado.")}>Cancelar renovação</Button> : null}
                {sub.cancel_at_period_end ? <Button variant="ghost" disabled={busy} onClick={() => void act(billingApi.resume, "Renovação retomada.")}>Retomar</Button> : null}
              </div>
              {sub.state === "active" && sub.plan.price_cents > 0 ? (
                <div className="toolbar">
                  <SelectField label="Agendar troca para um plano mais barato" value={downgrade} onChange={(e) => setDowngrade(e.target.value)}><option value="">Escolher…</option>{sub.plan.slug === "studio" ? <option value="pro">Pro</option> : null}<option value="starter">Starter (gratuito)</option></SelectField>
                  <Button variant="ghost" disabled={busy || !downgrade} onClick={() => void act(() => billingApi.downgrade(downgrade), "Troca agendada para o fim do período pago.")}>Agendar</Button>
                </div>
              ) : null}
            </section>
            <section className="card" aria-label="Uso neste ciclo">
              <h2>Uso neste ciclo</h2>
              <p className="hint">Ciclo de {dayLabel(sub.period_start)} a {dayLabel(sub.period_end)}. Os créditos renovam no próximo ciclo e <strong>não acumulam</strong>.{!sub.enforced ? " (Limites desligados neste ambiente de teste.)" : ""}</p>
              {(Object.keys(sub.usage) as UsageKind[]).map((k) => <Meter key={k} label={sub.usage[k].label} used={sub.usage[k].used} limit={sub.usage[k].limit} bonus={sub.usage[k].bonus} />)}
            </section>
            <section className="card" aria-label="Pagamentos">
              <h2>Pagamentos</h2>
              {payments.length === 0 ? <p className="muted">Nenhum pagamento ainda.</p> : (
                <div className="matrix-wrap"><table className="matrix"><thead><tr><th scope="col">Data</th><th scope="col">Plano</th><th scope="col">Valor</th><th scope="col">Forma</th><th scope="col">Situação</th></tr></thead>
                  <tbody>{payments.map((p) => <tr key={p.id}><td>{dayLabel(p.created_at)}</td><td>{p.plan}</td><td>{moneyBRL(p.amount_cents)}</td><td>{p.method === "pix" ? "Pix" : "Cartão"}</td><td>{STATUS[p.status] ?? p.status}{p.status === "pending" && p.checkout_url ? <> — <a href={p.checkout_url}>concluir pagamento</a></> : null}</td></tr>)}</tbody></table></div>
              )}
            </section>
          </>
        )}
        <section className="card" aria-label="Privacidade e dados">
          <h2>Privacidade e dados (LGPD)</h2>
          <p className="hint">Leia a <Link to="/privacy">Política de privacidade</Link> e os <Link to="/terms">Termos de uso</Link> (minutas em revisão jurídica).</p>
          <div className="toolbar"><Button variant="ghost" onClick={() => void download()}>Baixar meus dados (JSON)</Button><Button variant="danger" onClick={() => setConfirming((c) => !c)} aria-expanded={confirming}>Excluir minha conta</Button></div>
          {confirming ? (
            <form className="ask" onSubmit={(e) => void remove(e)}>
              <Alert kind="error">Isto apaga projetos, caixas, samples e arquivos de áudio e <strong>não pode ser desfeito</strong>. Exporte seus beats antes. Registros de pagamento permanecem sem vínculo com você (obrigação fiscal).</Alert>
              <Field label="Sua senha" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
              <Field label="Digite EXCLUIR para confirmar" value={typed} onChange={(e) => setTyped(e.target.value)} />
              <Button type="submit" variant="danger" loading={busy} disabled={typed !== "EXCLUIR" || !password}>Excluir definitivamente</Button>
            </form>
          ) : null}
        </section>
      </main>
    </AppShell>
  );
}
