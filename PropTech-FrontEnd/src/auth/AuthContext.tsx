"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { getRefreshToken, getToken, guardarTokens, setRefreshToken, setToken, setUnauthorizedHandler } from "@/services/http";
import { entrar, sair, sessaoAtual } from "@/services/authService";
import { limparCache } from "@/services/moradorService";
import type { SessionUser } from "@/models/sessao";

interface AuthState {
  user: SessionUser | null;
  /** false até a sessão guardada no navegador ser lida e revalidada */
  ready: boolean;
  login(login: string, senha: string): Promise<SessionUser>;
  logout(): void;
}

const USER_KEY = "proptech.user";
const Ctx = createContext<AuthState | null>(null);

function readUser(): SessionUser | null {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw && getToken() ? (JSON.parse(raw) as SessionUser) : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  // começa vazio nos dois lados (servidor e navegador) para a hidratação bater; a sessão é lida no efeito
  const [user, setUser] = useState<SessionUser | null>(null);
  const [ready, setReady] = useState(false);

  const logout = useCallback(() => {
    const refresh = getRefreshToken();
    setToken(null);
    setRefreshToken(null);
    // avisa o servidor para revogar a sessão; se falhar, o refresh token já foi apagado daqui e vence sozinho
    if (refresh) sair(refresh).catch(() => {});
    limparCache(); // dados de moradores/relações em memória não podem sobreviver ao logout
    try {
      localStorage.removeItem(USER_KEY);
    } catch {
      /* ignore */
    }
    setUser(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(logout);
    return () => setUnauthorizedHandler(null);
  }, [logout]);

  // Lê a sessão salva e revalida o token (pega também usuário desativado, já que o back consulta o banco a cada request).
  useEffect(() => {
    let vivo = true;
    (async () => {
      const salvo = readUser();
      if (salvo) setUser(salvo);
      if (salvo) {
        try {
          const me = await sessaoAtual();
          if (vivo) setUser({ ...salvo, usuarioPerfil: me.usuarioPerfil, moradorId: me.moradorId });
        } catch (e) {
          if (vivo && (e as { status?: number }).status === 401) logout();
        }
      }
      if (vivo) setReady(true);
    })();
    return () => {
      vivo = false;
    };
  }, [logout]);

  const login = useCallback(async (usuarioLogin: string, senha: string) => {
    const r = await entrar(usuarioLogin, senha);
    guardarTokens(r);
    try {
      localStorage.setItem(USER_KEY, JSON.stringify(r.usuario));
    } catch {
      /* ignore */
    }
    setUser(r.usuario);
    return r.usuario;
  }, []);

  const value = useMemo(() => ({ user, ready, login, logout }), [user, ready, login, logout]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth(): AuthState {
  const c = useContext(Ctx);
  if (!c) throw new Error("useAuth fora do AuthProvider");
  return c;
}
