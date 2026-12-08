"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useT } from "@/i18n";
import { btn, Card, Empty, ErrorBox, Loading } from "@/components/ui";
import type { Adapter, Paged, Rec } from "@/models/types";

export const primeiroNome = (n: string) => n.split(" ").slice(0, 2).join(" ");

// Dados do portal permanecem somente no componente da conta autenticada.
export function useConsultaPortal<T>(carregar: () => Promise<T>) {
  const [dados, setDados] = useState<T | null>(null);
  const [erro, setErro] = useState("");
  useEffect(() => {
    let ativo = true;
    carregar().then((valor) => {
      if (ativo) setDados(valor);
    }).catch((falha: Error) => {
      if (ativo) setErro(falha.message);
    });
    return () => { ativo = false; };
  }, [carregar]);
  return { dados, erro };
}

export function ListaPortal({ api, titulo, vazio, linha }: {
  api: Adapter; titulo: string; vazio: string; linha: (registro: Rec) => ReactNode;
}) {
  const t = useT();
  const [pagina, setPagina] = useState(1);
  const [resposta, setResposta] = useState<{ pagina: number; dados?: Paged; erro?: string } | null>(null);
  useEffect(() => {
    let ativo = true;
    api.list({ page: pagina, pageSize: 20 }).then((dados) => {
      if (ativo) setResposta({ pagina, dados });
    }).catch((e: Error) => {
      if (ativo) setResposta({ pagina, erro: e.message });
    });
    return () => { ativo = false; };
  }, [api, pagina]);
  if (resposta?.pagina !== pagina) return <Loading />;
  if (resposta.erro) return <ErrorBox>{resposta.erro}</ErrorBox>;
  const dados = resposta.dados;
  if (!dados) return <Loading />;
  return (
    <Card title={titulo} count={dados.total}>
      {dados.data.length ? dados.data.map(linha) : <Empty>{vazio}</Empty>}
      {dados.totalPages > 1 && <nav className="flex justify-between px-5 py-3">
        <button type="button" className={btn("ghost")} disabled={pagina === 1} onClick={() => setPagina(pagina - 1)}>{t("Página anterior")}</button>
        <button type="button" className={btn("ghost")} disabled={pagina >= dados.totalPages} onClick={() => setPagina(pagina + 1)}>{t("Próxima página")}</button>
      </nav>}
    </Card>
  );
}

// Um envio pendente continua pertencendo à tela e à sessão que o iniciou.
export function useEnvioPortal() {
  const ativo = useRef(true);
  const pendente = useRef(false);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");
  useEffect(() => {
    ativo.current = true;
    return () => { ativo.current = false; };
  }, []);
  async function enviar(operacao: () => Promise<unknown>, sucesso: () => void) {
    if (pendente.current) return;
    pendente.current = true;
    setEnviando(true);
    setErro("");
    try {
      await operacao();
      if (ativo.current) sucesso();
    } catch (e) {
      if (ativo.current) {
        pendente.current = false;
        setEnviando(false);
        setErro((e as Error).message);
      }
    }
  }
  return { enviar, enviando, erro, setErro };
}

// "Cancelar" traduzido (FormCard é uma função de seta sem hooks; este componente assina o idioma)
const Cancelar = () => <>{useT()("Cancelar")}</>;

export const labelCls = "text-[11.5px] font-bold text-ink-2";
export const Campo = ({ id, label, half, children }: { id: string; label: string; half?: boolean; children: ReactNode }) => (
  <div className={`flex flex-col gap-[7px] ${half ? "" : "col-span-full"}`}>
    <label htmlFor={id} className={labelCls}>
      {label}
    </label>
    {children}
  </div>
);
export const FormCard = ({ title, erro, children, onCancel, submit, enviando }: { title: string; erro: string; children: ReactNode; onCancel: () => void; submit: string; enviando?: boolean }) => (
  <Card title={title} className="max-w-[760px]">
    {erro && (
      <div className="mx-[26px] mt-3.5">
        <ErrorBox>{erro}</ErrorBox>
      </div>
    )}
    <div className="grid grid-cols-1 gap-x-5 gap-y-[18px] px-[26px] pt-[22px] pb-2 min-[820px]:grid-cols-2">{children}</div>
    <div className="mt-2 flex gap-2.5 border-t border-line-soft px-[26px] pt-[18px] pb-6">
      <button type="button" className={btn("ghost")} onClick={onCancel}>
        <Cancelar />
      </button>
      <button type="submit" className={btn("primary")} disabled={enviando} aria-busy={enviando}>{submit}</button>
    </div>
  </Card>
);
