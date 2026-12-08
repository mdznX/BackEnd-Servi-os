"use client";

import { useEffect, useState } from "react";
import { useT } from "@/i18n";
import { btn, ErrorBox, Loading, ModuleCard, ModuleGrid, PageHeader, SectionLabel, StatCard, StatGrid } from "@/components/ui";
import { fmtMoney } from "@/lib/format";
import { useStatsMoradores } from "@/hooks/useStatsMoradores";
import { useConsultaServicos } from "@/hooks/useConsultaServicos";
import { resumoServicos } from "@/services/servicosService";
import { resumoFinanceiro, type ResumoFinanceiro } from "@/services/financeiroService";

const CAD_MODULES = (
  <ModuleGrid>
    <ModuleCard icon="🏢" title="Blocos" desc="Nome, descrição, status" to="/blocos" tint="var(--tint-blue)" />
    <ModuleCard icon="🏠" title="Imóveis" desc="Tipo, matrícula, IPTU" to="/imoveis" tint="var(--tint-green)" />
    <ModuleCard icon="👤" title="Moradores" desc="Dados pessoais e contato" to="/moradores" tint="var(--tint-amber)" />
    <ModuleCard icon="🔗" title="Relação" desc="Tipo, vigência" to="/vinculos" tint="var(--tint-pink)" />
  </ModuleGrid>
);

function StatsMoradores() {
  const { s, erro } = useStatsMoradores();
  return (
    <>
      {erro && <ErrorBox>{erro}</ErrorBox>}
      <StatGrid>
        <StatCard value={s?.[0] ?? "—"} label="Blocos cadastrados" color="navy" to="/blocos" />
        <StatCard value={s?.[1] ?? "—"} label="Imóveis ativos" color="green" to="/imoveis?status=1" />
        <StatCard value={s?.[2] ?? "—"} label="Moradores ativos" color="amber" to="/moradores?status=1" />
        <StatCard value={s?.[3] ?? "—"} label="Vínculos registrados" color="pink" to="/vinculos" />
      </StatGrid>
    </>
  );
}

export function Dashboard() {
  const t = useT();
  return (
    <>
      <PageHeader title={t("Dashboard — Módulo Moradores")} sub={t("Visão geral do condomínio Jardim das Palmeiras.")} back={false} />
      <StatsMoradores />
      <SectionLabel>Módulos</SectionLabel>
      {CAD_MODULES}
      <SectionLabel>Financeiro</SectionLabel>
      <ModuleGrid three>
        <ModuleCard icon="🧾" title="Cobranças" desc="Competência, valor, vencimento, boleto" to="/cobrancas" tint="var(--tint-cyan)" />
        <ModuleCard icon="💸" title="Despesas" desc="Fornecedor, valor, categoria" to="/despesas" tint="var(--tint-red)" />
        <ModuleCard icon="💰" title="Receitas" desc="Valor, categoria" to="/receitas" tint="var(--tint-green)" />
      </ModuleGrid>
    </>
  );
}

export function CadastrosOverview() {
  const t = useT();
  return (
    <>
      <PageHeader title={t("Cadastros")} sub={t("Visão geral dos cadastros do condomínio Jardim das Palmeiras.")} />
      <StatsMoradores />
      <SectionLabel>Módulos</SectionLabel>
      {CAD_MODULES}
    </>
  );
}

export function FinanceiroOverview() {
  const t = useT();
  const [r, setR] = useState<ResumoFinanceiro | null>(null);
  const [erro, setErro] = useState("");
  useEffect(() => {
    let vivo = true;
    resumoFinanceiro()
      .then((x) => vivo && setR(x))
      .catch((e) => vivo && setErro((e as Error).message));
    return () => {
      vivo = false;
    };
  }, []);
  const v = (n?: number) => (n === undefined ? "—" : fmtMoney(n));
  return (
    <>
      <PageHeader title={t("Financeiro")} sub={t("Visão geral financeira do condomínio Jardim das Palmeiras.")} />
      {erro && <ErrorBox>{erro}</ErrorBox>}
      {r?.parcial && <ErrorBox>Há mais de 500 registros em algum total; os valores abaixo consideram só os 500 mais recentes de cada tipo.</ErrorBox>}
      <StatGrid>
        <StatCard value={v(r?.pendentes)} label="Cobranças em aberto" color="navy" />
        <StatCard value={v(r?.recebido)} label="Recebido (confirmado)" color="green" />
        <StatCard value={v(r?.despesas)} label="Despesas ativas" color="amber" />
        <StatCard value={v(r?.receitas)} label="Receitas extras" color="pink" />
      </StatGrid>
      <SectionLabel>Módulos</SectionLabel>
      <ModuleGrid>
        <ModuleCard icon="🧾" title="Cobranças" desc="Valor, vencimento" to="/cobrancas" tint="var(--tint-cyan)" />
        <ModuleCard icon="🏷️" title="Boletos" desc="Linha digitável, PDF" to="/boletos" tint="var(--tint-amber)" />
        <ModuleCard icon="💳" title="Pagamentos" desc="Forma, valor pago" to="/pagamentos" tint="var(--tint-violet)" />
        <ModuleCard icon="📤" title="Despesas" desc="Fornecedor, categoria" to="/despesas" tint="var(--tint-red)" />
        <ModuleCard icon="📥" title="Receitas" desc="Categoria, valor" to="/receitas" tint="var(--tint-green)" />
      </ModuleGrid>
    </>
  );
}

export function ServicosOverview() {
  const t = useT();
  const { resultado, recarregar } = useConsultaServicos(resumoServicos);
  return (
    <>
      <PageHeader title={t("Serviços")} sub={t("Áreas comuns, reservas, ocorrências e avisos do condomínio.")} />
      {resultado.estado === "carregando" && <Loading />}
      {resultado.estado === "erro" && (
        <ErrorBox>
          <div>{resultado.mensagem}</div>
          <button type="button" className={btn("ghost")} onClick={recarregar}>{t("Tentar novamente")}</button>
        </ErrorBox>
      )}
      {resultado.estado === "pronto" && (
        <StatGrid>
          <StatCard value={resultado.dados.areasAtivas} label="Áreas comuns ativas" color="navy" />
          <StatCard value={resultado.dados.reservasAtivas} label="Reservas ativas" color="green" />
          <StatCard value={resultado.dados.ocorrenciasAbertas} label="Ocorrências abertas" color="amber" />
          <StatCard value={resultado.dados.avisosAtivos} label="Avisos ativos" color="pink" />
        </StatGrid>
      )}
      <SectionLabel>Módulos</SectionLabel>
      <ModuleGrid three>
        <ModuleCard icon="🏊" title="Áreas Comuns" desc="Nome, capacidade" to="/areas-comuns" tint="var(--tint-cyan)" />
        <ModuleCard icon="⚠️" title="Ocorrências" desc="Título, tipo, morador" to="/ocorrencias" tint="var(--tint-amber)" />
        <ModuleCard icon="📢" title="Avisos" desc="Título, publicação, expiração" to="/avisos" tint="var(--tint-pink)" />
      </ModuleGrid>
    </>
  );
}
