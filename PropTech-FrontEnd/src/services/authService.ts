// Autenticação no MS Moradores (login, encerramento e consulta da sessão atual). A renovação do token fica em http.ts.
import { http } from "@/services/http";
import type { Perfil, SessionUser } from "@/models/sessao";

export const entrar = (usuarioLogin: string, senha: string) =>
  http<{ accessToken: string; refreshToken?: string; usuario: SessionUser }>("/auth/login", { method: "POST", body: { usuarioLogin, senha } });

/** Encerra a sessão no servidor (revoga o refresh token). Rota pública, responde 204. */
export const sair = (refreshToken: string) => http<null>("/auth/logout", { method: "POST", body: { refreshToken } });

export const sessaoAtual = () => http<{ usuarioId: number; moradorId: number | null; usuarioPerfil: Perfil }>("/auth/me");
