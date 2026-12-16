import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { authApi, client } from "../services/api";
import type { User } from "../types/api";

type AuthState = { status: "loading" } | { status: "anonymous" } | { status: "authenticated"; user: User };
interface AuthValue {
  state: AuthState;
  login(email: string, password: string): Promise<void>;
  logout(): Promise<void>;
}
const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ status: "loading" });

  useEffect(() => {
    let active = true;
    client.setSessionLostHandler(() => setState({ status: "anonymous" }));
    // Recarregar a página: o access token só existe em memória; o cookie HttpOnly de refresh o recupera.
    client.refreshSession().then((session) => {
      if (active) setState(session ? { status: "authenticated", user: session.user } : { status: "anonymous" });
    }).catch(() => { if (active) setState({ status: "anonymous" }); });
    return () => { active = false; client.setSessionLostHandler(null); };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const session = await authApi.login(email, password);
    setState({ status: "authenticated", user: session.user });
  }, []);

  const logout = useCallback(async () => {
    try { await authApi.logout(); } finally { client.setAccessToken(null); setState({ status: "anonymous" }); }
  }, []);

  const value = useMemo(() => ({ state, login, logout }), [state, login, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth fora do AuthProvider");
  return ctx;
}
