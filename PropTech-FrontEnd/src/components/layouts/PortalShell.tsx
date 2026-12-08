"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useAuth } from "@/auth/AuthContext";
import { LanguageToggle } from "@/components/LanguageToggle";
import { ThemeToggle } from "@/components/ThemeToggle";
import { t, useT } from "@/i18n";
import { ErrorBox, Loading, cx } from "@/components/ui";
import { iniciais } from "@/lib/format";
import type { Rec } from "@/models/types";
import { imovelRotulo, moradorApi } from "@/services/moradorService";
import type { SessionUser } from "@/models/sessao";

export interface PortalCtx {
  moradorId: number;
  nome: string;
  vinculo: Rec | null; // vínculo ativo principal
  vinculos: Rec[]; // todas as relações em vigor (a pessoa pode ter mais de um imóvel, ou ser Proprietário + Morador)
  imovelId: number | null;
  imovelLabel: string;
  blocoNome: string;
  morador: Rec;
}
const PCtx = createContext<PortalCtx | null>(null);
export const usePortal = () => {
  const c = useContext(PCtx);
  if (!c) throw new Error("usePortal fora do portal");
  return c;
};

const NAV = [
  { to: "/portal", label: "Início|menu", exact: true },
  { to: "/portal/imovel", label: "Meu Imóvel" },
  { to: "/portal/cobrancas", label: "Financeiro" },
  { to: "/portal/reservas", label: "Reservas" },
  { to: "/portal/ocorrencias", label: "Ocorrências" },
  { to: "/portal/avisos", label: "Avisos" },
];

export function PortalShell({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  // Trocar de conta desmonta também formulários e consultas em andamento do portal.
  return <PortalDaConta key={`${user?.usuarioId}:${user?.moradorId}`} user={user} logout={logout}>{children}</PortalDaConta>;
}

function PortalDaConta({ children, user, logout }: { children: ReactNode; user: SessionUser | null; logout: () => void }) {
  useT();
  const pathname = usePathname();
  const [ctx, setCtx] = useState<PortalCtx | null>(null);
  const [erro, setErro] = useState("");

  useEffect(() => {
    let vivo = true;
    (async () => {
      if (!user?.moradorId) {
        setErro("Esta conta ainda não está vinculada a um morador. Peça ao síndico para criar o acesso a partir de uma relação."); // traduzida na exibição (ErrorBox)
        return;
      }
      try {
        const m = await moradorApi.get(user.moradorId);
        const vs: Rec[] = (m.moradorImoveis ?? []).filter((v: Rec) => v.moradorImovelStatus === 1);
        const v = vs.find((x) => !x.moradorImovelDataFim || new Date(x.moradorImovelDataFim) > new Date()) ?? vs[0] ?? null;
        const vigentes = vs.filter((x) => !x.moradorImovelDataFim || new Date(x.moradorImovelDataFim) > new Date());
        const imovelLabel = v ? imovelRotulo(v.imovel, undefined).replace(/ · .*/, "") : "";
        const blocoNome = v?.imovel?.bloco?.blocoNome ?? "";
        if (vivo) setCtx({ moradorId: m.moradorId, nome: m.moradorNome, vinculo: v, vinculos: vigentes.length ? vigentes : v ? [v] : [], imovelId: v?.imovelId ?? null, imovelLabel, blocoNome, morador: m });
      } catch (e) {
        if (vivo) setErro((e as Error).message);
      }
    })();
    return () => {
      vivo = false;
    };
  }, [user?.moradorId]);

  const nome = ctx?.nome ?? user?.usuarioLogin ?? "";
  return (
    <div className="min-h-screen">
      <header className="h-[72px] bg-navy text-white">
        <div className="flex h-full items-center gap-3 overflow-x-auto px-4 min-[820px]:gap-8 min-[820px]:px-10">
          <Link href="/portal" className="flex flex-none items-center gap-2.5">
            <div className="grid size-8 place-items-center rounded-[9px] bg-accent text-[13px] font-extrabold text-on-accent">PT</div>
            <strong className="text-sm text-white">PropTech</strong>
          </Link>
          <nav className="flex flex-1 gap-4 min-[820px]:gap-[26px]" aria-label={t("Portal do morador")}>
            {NAV.map((n) => {
              const ativo = n.exact ? pathname === n.to : pathname === n.to || pathname.startsWith(`${n.to}/`);
              return (
                <Link key={n.to} href={n.to} className={cx("border-b-2 py-3 text-[13.5px] whitespace-nowrap min-[820px]:py-1.5", ativo ? "border-accent font-bold text-white" : "border-transparent font-medium text-side")}>
                  {t(n.label)}
                </Link>
              );
            })}
          </nav>
          <LanguageToggle variant="escuro" />
          <ThemeToggle variant="escuro" />
          <div className="flex flex-none items-center gap-2.5">
            <div className="grid size-8 place-items-center rounded-lg bg-soft-blue text-[11px] font-extrabold text-title">{iniciais(nome)}</div>
            <div>
              <strong className="block text-xs max-[820px]:hidden">{nome}</strong>
              <small>
                <button onClick={logout} className="border-0 bg-transparent p-0 text-[10.5px] text-side-muted hover:text-white hover:underline max-[819px]:-mx-2 max-[819px]:px-2 max-[819px]:py-3 max-[819px]:text-xs">
                  {t("Sair")}
                </button>
              </small>
            </div>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-[980px] px-6 pt-8 pb-14">{erro ? <ErrorBox>{erro}</ErrorBox> : !ctx ? <Loading /> : <PCtx.Provider value={ctx}>{children}</PCtx.Provider>}</main>
    </div>
  );
}
