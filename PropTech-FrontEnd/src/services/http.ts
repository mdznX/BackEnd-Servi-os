import { t, tApi } from "@/i18n";
// Cliente HTTP dos microsserviços: injeta o JWT (emitido pelo MS Moradores) e padroniza erros do NestJS.
//
// As variáveis NEXT_PUBLIC_* são gravadas no build. Exemplos:
// Em produção o navegador acessa os três serviços por caminhos relativos no gateway.
// Em desenvolvimento o next.config.ts pode encaminhar esses mesmos caminhos para as APIs locais.
const BASES = {
  morador: process.env.NEXT_PUBLIC_API_URL ?? "/condominio/gateway/morador",
  financeiro: process.env.NEXT_PUBLIC_FINANCEIRO_API_URL ?? "/condominio/gateway/financeiro",
  servicos: process.env.NEXT_PUBLIC_SERVICOS_API_URL ?? "/condominio/gateway/servicos",
} as const;
const NOMES = { morador: "MS Moradores", financeiro: "MS Financeiro", servicos: "MS Serviços" } as const;
export type Servico = keyof typeof BASES;
const TOKEN_KEY = "proptech.token";
const REFRESH_KEY = "proptech.refresh";
/** tempo máximo de espera por uma resposta da API */
const TIMEOUT_MS = 10_000;
const MSG_ACESSO_NEGADO = "Acesso negado. Você não tem permissão para esta ação."; // traduzida no uso (t)

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

// login/refresh/logout não passam pela renovação (um 401 delas é resposta final, não token vencido); /auth/me passa
const ROTAS_SEM_RENOVACAO = /^\/auth\/(login|refresh|logout)(\/|\?|$)/;

let onUnauthorized: (() => void) | null = null;
export const setUnauthorizedHandler = (fn: (() => void) | null) => {
  onUnauthorized = fn;
};

export const getToken = (): string | null => {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
};
export const setToken = (t: string | null) => {
  try {
    if (t) localStorage.setItem(TOKEN_KEY, t);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* sem storage: segue sem persistir */
  }
};

export const getRefreshToken = (): string | null => {
  try {
    return localStorage.getItem(REFRESH_KEY);
  } catch {
    return null;
  }
};
export const setRefreshToken = (t: string | null) => {
  try {
    if (t) localStorage.setItem(REFRESH_KEY, t);
    else localStorage.removeItem(REFRESH_KEY);
  } catch {
    /* sem storage: segue sem persistir */
  }
};

/** Resposta de /auth/login e /auth/refresh: guarda o par de tokens (o refresh token é de uso único, o antigo morre). */
export const guardarTokens = (r: { accessToken: string; refreshToken?: string }) => {
  setToken(r.accessToken);
  setRefreshToken(r.refreshToken ?? null);
};

// Renovação da sessão. O refresh token é de uso único: se duas chamadas renovassem ao mesmo tempo, a segunda
// seria recusada. Por isso todas as requisições que levarem 401 ao mesmo tempo esperam a MESMA renovação.
type Renovacao = "ok" | "invalida" | "indisponivel";
let renovando: Promise<Renovacao> | null = null;

function renovar(): Promise<Renovacao> {
  renovando ??= (async (): Promise<Renovacao> => {
    const enviado = getRefreshToken();
    if (!enviado) return "invalida";
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      const res = await fetch(new URL(BASES.morador + "/auth/refresh", window.location.origin).toString(), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refreshToken: enviado }),
        signal: controller.signal,
      });
      if (res.ok) {
        const data = safeJson(await res.text());
        if (!data?.accessToken) return "indisponivel";
        guardarTokens(data);
        return "ok";
      }
      if (res.status === 401 || res.status === 400 || res.status === 403) {
        // outra aba pode ter renovado antes de nós (o token que enviamos já foi usado): então já há tokens novos
        return getRefreshToken() !== enviado ? "ok" : "invalida";
      }
      return "indisponivel"; // 5xx/gateway fora: não derruba a sessão por falha passageira
    } catch {
      return "indisponivel";
    } finally {
      clearTimeout(timer);
    }
  })().finally(() => {
    renovando = null;
  });
  return renovando;
}

type Query = Record<string, string | number | boolean | undefined | null>;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function http<T = any>(
  path: string,
  opts: { method?: string; body?: unknown; query?: Query; servico?: Servico; jaRenovou?: boolean } = {},
): Promise<T> {
  const servico = opts.servico ?? "morador";
  const url = new URL(BASES[servico] + path, window.location.origin);
  for (const [k, v] of Object.entries(opts.query ?? {})) {
    if (v !== undefined && v !== null && v !== "") url.searchParams.set(k, String(v));
  }
  const token = getToken();
  // timeout: sem resposta em TIMEOUT_MS a chamada é cancelada (a espera inclui a leitura do corpo)
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  let res: Response;
  let text: string;
  try {
    res = await fetch(url.toString(), {
      method: opts.method ?? "GET",
      headers: {
        ...(opts.body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
      signal: controller.signal,
    });
    text = await res.text();
  } catch {
    if (controller.signal.aborted) {
      throw new ApiError(t("A API demorou mais de {s} s para responder. Tente novamente.", { s: TIMEOUT_MS / 1000 }), 0);
    }
    throw new ApiError(t("Não foi possível falar com a API. Verifique se o {servico} está rodando.", { servico: NOMES[servico] }), 0);
  } finally {
    clearTimeout(timer);
  }
  const data = text ? safeJson(text) : null;
  if (!res.ok) {
    // 401 com sessão: tenta renovar o token (uma vez) e repete a chamada; só desloga se a renovação for recusada
    if (res.status === 401 && token && !opts.jaRenovou && !ROTAS_SEM_RENOVACAO.test(path)) {
      const atual = getToken();
      const resultado = atual && atual !== token ? "ok" : await renovar(); // outra chamada já renovou enquanto esta voava
      if (resultado === "ok") return http<T>(path, { ...opts, jaRenovou: true });
      if (resultado === "invalida") onUnauthorized?.();
      // renovação fora do ar (rede/5xx): não é sessão inválida; erro de conexão (status 0) para não deslogar à toa
      if (resultado === "indisponivel") throw new ApiError(t("Não foi possível falar com a API. Verifique se o {servico} está rodando.", { servico: NOMES.morador }), 0);
    } else if (res.status === 401 && token && opts.jaRenovou) {
      onUnauthorized?.(); // renovou e mesmo assim 401 (ex.: conta desativada): sessão encerrada
    }
    // 5xx sem corpo JSON = proxy/gateway sem conseguir chegar no microsserviço (ex.: backend desligado)
    if (res.status >= 500 && !data?.message) {
      throw new ApiError(t("API indisponível (erro {status}). Verifique se o {servico} está no ar.", { status: res.status, servico: NOMES[servico] }), res.status);
    }
    const m = data?.message;
    const msg = Array.isArray(m) ? m.map((x: string) => tApi(x)).join(" · ") : m ? tApi(String(m)) : t("Erro {status}", { status: res.status });
    // 403 do NestJS vem em inglês ("Forbidden resource"): troca por uma mensagem clara; mensagens próprias da API são mantidas
    if (res.status === 403 && (!m || m === "Forbidden resource")) throw new ApiError(t(MSG_ACESSO_NEGADO), 403);
    throw new ApiError(msg, res.status);
  }
  if (servico === "servicos" && ["POST", "PATCH", "PUT", "DELETE"].includes(opts.method?.toUpperCase() ?? "GET")) {
    window.dispatchEvent(new Event("proptech:servicos-atualizados"));
  }
  return data as T;
}

function safeJson(t: string) {
  try {
    return JSON.parse(t);
  } catch {
    return null;
  }
}
