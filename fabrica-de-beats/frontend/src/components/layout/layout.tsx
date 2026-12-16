import type { ReactNode } from "react";
import { useAuth } from "../../contexts/AuthContext";
import { Link } from "../../app/router";
import { Button } from "../ui/ui";

const BAR_TOPS = [64, 44, 54, 30];
export function Logo({ size = 28 }: { size?: number }) {
  return (
    <span className="logo">
      <svg width={size} height={size} viewBox="0 0 128 128" aria-hidden="true">
        <rect x="4" y="4" width="120" height="120" rx="26" fill="#101A2E" stroke="var(--line)" strokeWidth="2" />
        {BAR_TOPS.map((top, i) => {
          const x = 15 + 26 * i;
          const color = `var(--box-${i + 1})`;
          return <polygon key={i} points={`${x + 2},${top + 14} ${x + 18},${top + 2} ${x + 18},98 ${x + 2},98`} fill={color} stroke={color} strokeWidth="4" strokeLinejoin="round" />;
        })}
        <rect x="15" y="105" width="98" height="5" rx="2.5" fill="#E8ECF5" />
      </svg>
      <span className="logo-word">Fábrica de Beats</span>
    </span>
  );
}

export function AuthLayout({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  return (
    <main className="auth">
      <section className="auth-aside" aria-hidden="true">
        <Logo size={44} />
        <p className="auth-claim">Quatro caixas por geração. Cada uma com a sua música.</p>
        <div className="auth-grid"><i data-slot="1" /><i data-slot="2" /><i data-slot="3" /><i data-slot="4" /></div>
      </section>
      <section className="auth-card">
        <div className="auth-mobile-logo"><Logo /></div>
        <h1>{title}</h1>
        {subtitle ? <p className="muted">{subtitle}</p> : null}
        {children}
      </section>
    </main>
  );
}

export function AppShell({ children, crumbs, status }: { children: ReactNode; crumbs?: ReactNode; status?: string }) {
  const { state, logout } = useAuth();
  return (
    <div className="shell">
      <header className="topbar">
        <Link to="/" className="brand" aria-label="Fábrica de Beats, ir para projetos"><Logo size={24} /></Link>
        <div className="crumbs">{crumbs}</div>
        <div className="topbar-right">
          {state.status === "authenticated" ? <nav className="topnav" aria-label="Principal"><Link to="/">Projetos</Link><Link to="/plans">Planos</Link><Link to="/account">Conta</Link>{state.user.role === "admin" ? <Link to="/admin">Admin</Link> : null}</nav> : null}
          <span className="save-status" role="status" aria-live="polite">{status}</span>
          {state.status === "authenticated" ? <><span className="who">{state.user.display_name}</span><Button variant="ghost" onClick={() => void logout()}>Sair</Button></> : null}
        </div>
      </header>
      {children}
    </div>
  );
}
