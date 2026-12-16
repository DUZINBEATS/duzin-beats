import { useEffect, useState } from "react";
import { Link } from "../../app/router";
import { AppShell } from "../../components/layout/layout";
import { Alert, Button, Spinner } from "../../components/ui/ui";
import { useAuth } from "../../contexts/AuthContext";
import { billingApi } from "../../services/api";
import type { Plan, SubscriptionView } from "../../types/api";
import { errorMessage } from "../../utils/errors";
import { dayLabel, moneyBRL } from "../../utils/format";

const SLOT: Record<string, string> = { starter: "4", pro: "1", studio: "3" };

export function featureList(p: Plan): string[] {
  const items = [`${p.generations} gerações por mês (4 Beat Boxes em cada)`, `${p.regenerations} novas versões de caixa por mês`];
  items.push(p.exports > 0 ? `Exportar WAV, MIDI${p.features.mp3 ? " e MP3" : ""}: ${p.exports} por mês` : "Ouvir os beats (sem exportação)");
  if (p.stems > 0) items.push(`Stems individuais: ${p.stems} por mês`);
  if (p.features.custom_kits) items.push("Importar samples e kits próprios");
  items.push(`${p.storage_mb >= 1000 ? `${p.storage_mb / 1000} GB` : `${p.storage_mb} MB`} de armazenamento · até ${p.max_projects} projetos`);
  if (p.slug === "starter") items.push("Interface de produção completa para experimentar");
  if (p.ai_commands > 0) items.push(`Assistente de IA ${p.features.ai_voice ? "por texto e voz" : "por texto"}: ${p.ai_commands} comandos por mês`);
  if (p.features.priority_queue) items.push("Fila de processamento prioritária — em breve");
  if (p.features.early_access) items.push("Acesso antecipado a instrumentos e ferramentas novas");
  return items;
}

export function PlansPage() {
  const { state } = useAuth();
  const authed = state.status === "authenticated";
  const [plans, setPlans] = useState<Plan[] | null>(null);
  const [enabled, setEnabled] = useState(false);
  const [notice, setNotice] = useState("");
  const [sub, setSub] = useState<SubscriptionView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    billingApi.plans().then((r) => { setPlans(r.plans); setEnabled(r.payments_enabled); setNotice(r.notice); }).catch((e) => setError(errorMessage(e)));
    if (authed) billingApi.subscription().then(setSub).catch(() => undefined);
  }, [authed]);

  async function buy(slug: string, method: "pix" | "card") {
    setError(null); setBusy(`${slug}:${method}`);
    try {
      const { payment } = await billingApi.checkout(slug, method);
      if (!payment.checkout_url) throw new Error("O provedor não devolveu o link de pagamento.");
      window.location.assign(payment.checkout_url);
    } catch (e) { setError(errorMessage(e)); setBusy(null); }
  }

  return (
    <AppShell crumbs={<span>Planos</span>}>
      <main className="page wide">
        <h1>Planos</h1>
        <p className="muted">Preços de lançamento (hipótese comercial, sujeita a ajuste). Pagamento por período de 30 dias, via Pix ou cartão, <strong>sem renovação automática</strong>: você escolhe quando renovar. Os créditos mensais renovam a cada ciclo e não acumulam.</p>
        {error ? <Alert kind="error">{error}</Alert> : null}
        {sub?.owner ? <Alert kind="info">Esta é a conta do proprietário: acesso Premium completo e ilimitado, validado no servidor. Não há assinatura a comprar.</Alert> : null}
        {!plans ? <Spinner label="Carregando planos" /> : (
          <div className="plans">
            {plans.map((p) => {
              const current = sub?.plan.slug === p.slug;
              return (
                <section key={p.slug} className="plan" data-slot={SLOT[p.slug] ?? "x"} aria-label={`Plano ${p.name}`}>
                  <h2>{p.name}</h2>
                  <p className="price"><strong>{p.price_cents === 0 ? "Grátis" : moneyBRL(p.price_cents)}</strong>{p.price_cents ? <span className="muted"> / 30 dias</span> : null}</p>
                  <ul>{featureList(p).map((f) => <li key={f}>{f}</li>)}</ul>
                  {p.price_cents === 0 ? (
                    authed ? <p className="muted">{current ? "Seu plano atual" : "Plano gratuito"}</p> : <Link className="btn btn-ghost" to="/register">Criar conta grátis</Link>
                  ) : !authed ? (
                    <Link className="btn btn-primary" to="/login?next=/plans">Entrar para assinar</Link>
                  ) : (
                    <div className="plan-actions">
                      {current && sub?.state === "active" ? <p className="muted">Seu plano atual até {dayLabel(sub.paid_until)}. Renovar soma +30 dias.</p> : null}
                      <Button type="button" loading={busy === `${p.slug}:pix`} disabled={!enabled || busy !== null || !!sub?.owner} onClick={() => void buy(p.slug, "pix")}>{current ? "Renovar com Pix" : "Assinar com Pix"}</Button>
                      <Button type="button" variant="ghost" loading={busy === `${p.slug}:card`} disabled={!enabled || busy !== null || !!sub?.owner} onClick={() => void buy(p.slug, "card")}>{current ? "Renovar com cartão" : "Assinar com cartão"}</Button>
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        )}
        {authed && plans && !enabled ? <Alert kind="info">Os pagamentos ainda não foram configurados neste servidor (falta a credencial do provedor). Veja docs/PAYMENTS.md.</Alert> : null}
        <p className="hint">{notice} Mudar para um plano mais caro abate o que sobrou do atual; para um mais barato, agende na página Conta. Direitos de uso comercial das músicas dependem dos <Link to="/terms">Termos de uso</Link> (minuta em revisão jurídica).</p>
      </main>
    </AppShell>
  );
}
