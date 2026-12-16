import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate, safeInternalPath } from "../../app/router";
import { AuthLayout } from "../../components/layout/layout";
import { Alert, Button, Field } from "../../components/ui/ui";
import { useAuth } from "../../contexts/AuthContext";
import { authApi } from "../../services/api";
import { errorMessage } from "../../utils/errors";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Lê o token do FRAGMENTO (#token=...) e o remove da barra de endereço (não vai para logs nem Referer). */
function useFragmentToken(): string | null {
  const [token, setToken] = useState<string | null>(null);
  const done = useRef(false);
  useEffect(() => {
    if (done.current) return;
    done.current = true;
    const value = new URLSearchParams(window.location.hash.slice(1)).get("token");
    if (value) { setToken(value); window.history.replaceState(null, "", window.location.pathname); }
  }, []);
  return token;
}

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const { search } = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [resent, setResent] = useState(false);
  const [needsVerify, setNeedsVerify] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!EMAIL_RE.test(email) || !password) { setError("Informe e-mail e senha."); return; }
    setBusy(true);
    try {
      await login(email.trim(), password);
      navigate(safeInternalPath(new URLSearchParams(search).get("next")), { replace: true });
    } catch (err) {
      setError(errorMessage(err));
      setNeedsVerify((err as { code?: string }).code === "email_not_verified");
    } finally { setBusy(false); }
  }
  return (
    <AuthLayout title="Entrar" subtitle="Acesse seus projetos e suas caixas.">
      <form onSubmit={(e) => void submit(e)} noValidate>
        {error ? <Alert kind="error">{error}</Alert> : null}
        {resent ? <Alert kind="success">Se houver uma conta pendente, enviamos um novo link.</Alert> : null}
        <Field label="E-mail" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <Field label="Senha" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        <Button type="submit" loading={busy}>Entrar</Button>
        {needsVerify ? <Button type="button" variant="ghost" onClick={() => void authApi.resend(email).then(() => setResent(true))}>Reenviar e-mail de confirmação</Button> : null}
      </form>
      <p className="auth-links"><Link to="/forgot-password">Esqueci minha senha</Link><Link to="/register">Criar conta</Link></p>
    </AuthLayout>
  );
}

export function RegisterPage() {
  const [form, setForm] = useState({ username: "", email: "", password: "", display_name: "", accept: false, website: "" });
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof form, v: string | boolean) => setForm((f) => ({ ...f, [k]: v }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!/^[a-z][a-z0-9_]{2,29}$/.test(form.username)) { setError("Nome de usuário: 3 a 30 letras minúsculas, números ou _, começando por letra."); return; }
    if (!EMAIL_RE.test(form.email)) { setError("Informe um e-mail válido."); return; }
    if (form.password.length < 10) { setError("A senha precisa de ao menos 10 caracteres."); return; }
    if (!form.accept) { setError("Aceite os termos para continuar."); return; }
    setBusy(true);
    try {
      await authApi.register({ username: form.username, email: form.email.trim(), password: form.password, display_name: form.display_name || undefined, accept_terms: true, website: form.website });
      setDone(true);
    } catch (err) { setError(errorMessage(err)); } finally { setBusy(false); }
  }
  if (done) return (
    <AuthLayout title="Verifique seu e-mail" subtitle="Se os dados forem válidos, enviamos um link para confirmar a conta.">
      <Alert kind="success">Abra o e-mail e toque no link. Depois, <Link to="/login">entre aqui</Link>.</Alert>
    </AuthLayout>
  );
  return (
    <AuthLayout title="Criar conta" subtitle="Leva menos de um minuto.">
      <form onSubmit={(e) => void submit(e)} noValidate>
        {error ? <Alert kind="error">{error}</Alert> : null}
        <Field label="Nome de usuário" autoComplete="username" value={form.username} onChange={(e) => set("username", e.target.value.toLowerCase())} hint="Letras minúsculas, números e _." required />
        <Field label="Como quer ser chamado (opcional)" autoComplete="nickname" value={form.display_name} onChange={(e) => set("display_name", e.target.value)} maxLength={50} />
        <Field label="E-mail" type="email" autoComplete="email" value={form.email} onChange={(e) => set("email", e.target.value)} required />
        <Field label="Senha" type="password" autoComplete="new-password" value={form.password} onChange={(e) => set("password", e.target.value)} hint="Mínimo de 10 caracteres. Uma frase longa é melhor que símbolos." required />
        <div className="hp" aria-hidden="true"><label>Não preencha<input tabIndex={-1} autoComplete="off" value={form.website} onChange={(e) => set("website", e.target.value)} /></label></div>
        <label className="check"><input type="checkbox" checked={form.accept} onChange={(e) => set("accept", e.target.checked)} /> Li e aceito os termos de uso e a política de privacidade.</label>
        <Button type="submit" loading={busy}>Criar conta</Button>
      </form>
      <p className="auth-links"><Link to="/login">Já tenho conta</Link></p>
    </AuthLayout>
  );
}

export function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!EMAIL_RE.test(email)) { setError("Informe um e-mail válido."); return; }
    setBusy(true); setError(null);
    try { await authApi.forgot(email.trim()); setSent(true); } catch (err) { setError(errorMessage(err)); } finally { setBusy(false); }
  }
  return (
    <AuthLayout title="Redefinir senha" subtitle="Enviaremos as instruções se o e-mail estiver cadastrado.">
      {sent ? <Alert kind="success">Pronto. Confira seu e-mail (e o spam). O link vale por 30 minutos.</Alert> : (
        <form onSubmit={(e) => void submit(e)} noValidate>
          {error ? <Alert kind="error">{error}</Alert> : null}
          <Field label="E-mail" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          <Button type="submit" loading={busy}>Enviar instruções</Button>
        </form>
      )}
      <p className="auth-links"><Link to="/login">Voltar ao login</Link></p>
    </AuthLayout>
  );
}

export function ResetPasswordPage() {
  const token = useFragmentToken();
  const [password, setPassword] = useState("");
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!token) { setError("Link inválido. Peça um novo em “Esqueci minha senha”."); return; }
    setBusy(true); setError(null);
    try { await authApi.reset(token, password); setDone(true); } catch (err) { setError(errorMessage(err)); } finally { setBusy(false); }
  }
  return (
    <AuthLayout title="Nova senha">
      {done ? <Alert kind="success">Senha alterada. <Link to="/login">Entrar</Link></Alert> : (
        <form onSubmit={(e) => void submit(e)} noValidate>
          {error ? <Alert kind="error">{error}</Alert> : null}
          <Field label="Nova senha" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} hint="Mínimo de 10 caracteres." required />
          <Button type="submit" loading={busy}>Salvar nova senha</Button>
        </form>
      )}
    </AuthLayout>
  );
}

export function VerifyEmailPage() {
  const token = useFragmentToken();
  const [state, setState] = useState<"waiting" | "ok" | "error">("waiting");
  const [message, setMessage] = useState("");
  const started = useRef(false);
  useEffect(() => {
    if (!token || started.current) return;
    started.current = true;
    authApi.verifyEmail(token).then(() => setState("ok")).catch((err) => { setMessage(errorMessage(err)); setState("error"); });
  }, [token]);
  return (
    <AuthLayout title="Confirmação de e-mail">
      {state === "ok" ? <Alert kind="success">E-mail confirmado. <Link to="/login">Entrar</Link></Alert> : null}
      {state === "error" ? <Alert kind="error">{message}</Alert> : null}
      {state === "waiting" ? <p className="muted">{token ? "Confirmando…" : "Abra o link enviado ao seu e-mail para confirmar."}</p> : null}
    </AuthLayout>
  );
}
