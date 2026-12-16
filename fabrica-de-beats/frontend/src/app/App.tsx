import { AppShell } from "../components/layout/layout";
import { Spinner } from "../components/ui/ui";
import { AuthProvider, useAuth } from "../contexts/AuthContext";
import { ForgotPasswordPage, LoginPage, RegisterPage, ResetPasswordPage, VerifyEmailPage } from "../features/auth/pages";
import { AdminPage } from "../features/admin/AdminPage";
import { AccountPage } from "../features/billing/AccountPage";
import { PlansPage } from "../features/billing/PlansPage";
import { PrivacyPage, TermsPage } from "../features/legal/LegalPages";
import { ProjectsPage } from "../features/projects/ProjectsPage";
import { StudioPage } from "../features/studio/StudioPage";
import { PlayerProvider } from "../hooks/usePlayer";
import { Link, Redirect, RouterProvider, Routes, useLocation, type RouteDef } from "./router";

const GUEST_ONLY = ["/login", "/register", "/forgot-password"];
const PUBLIC = [...GUEST_ONLY, "/reset-password", "/verify-email", "/terms", "/privacy"];

function NotFound() {
  return <AppShell><main className="page"><h1>Página não encontrada</h1><p><Link to="/">Voltar aos projetos</Link></p></main></AppShell>;
}

function Routing() {
  const { state } = useAuth();
  const { pathname, search } = useLocation();
  if (state.status === "loading") return <Spinner label="Carregando" />;
  const isPublic = PUBLIC.includes(pathname);
  if (state.status === "anonymous" && !isPublic) return <Redirect to={`/login?next=${encodeURIComponent(pathname + search)}`} />;
  if (state.status === "authenticated" && GUEST_ONLY.includes(pathname)) return <Redirect to="/" />;
  const routes: RouteDef[] = [
    { path: "/", render: () => <ProjectsPage /> },
    { path: "/projects/:id", render: ({ id }) => <StudioPage key={id} projectId={id as string} /> },
    { path: "/plans", render: () => <PlansPage /> },
    { path: "/account", render: () => <AccountPage /> },
    { path: "/admin", render: () => (state.status === "authenticated" && state.user.role === "admin" ? <AdminPage /> : <NotFound />) },
    { path: "/terms", render: () => <TermsPage /> },
    { path: "/privacy", render: () => <PrivacyPage /> },
    { path: "/login", render: () => <LoginPage /> },
    { path: "/register", render: () => <RegisterPage /> },
    { path: "/forgot-password", render: () => <ForgotPasswordPage /> },
    { path: "/reset-password", render: () => <ResetPasswordPage /> },
    { path: "/verify-email", render: () => <VerifyEmailPage /> },
  ];
  return <Routes routes={routes} fallback={<NotFound />} />;
}

export function App() {
  return (
    <RouterProvider>
      <AuthProvider>
        <PlayerProvider>
          <Routing />
        </PlayerProvider>
      </AuthProvider>
    </RouterProvider>
  );
}
