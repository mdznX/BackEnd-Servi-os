"use client";

import Link from "next/link";
import { useT } from "@/i18n";
import { Badge, btn, Card, DetailGrid, Empty, ErrorBox, Loading, PageHeader, RowItem, StatCard, StatGrid } from "@/components/ui";
import { fmtDate, hoje } from "@/lib/format";
import { usePortal } from "@/components/layouts/PortalShell";
import { gruposDeImoveis } from "@/lib/relacao";
import { horario } from "@/resources/shared";
import { primeiroNome, useConsultaPortal } from './shared';
import { avisoApi, listarTodosServicos, ocorrenciaApi, reservaApi } from "@/services/servicosService";

async function carregarResumo() {
  const [reservas, ocorrencias, avisos] = await Promise.all([
    listarTodosServicos(reservaApi, { filters: { reserva_status: 1 } }),
    ocorrenciaApi.list({ page: 1, pageSize: 1, filters: { ocorrencia_tipo: "EM_ANDAMENTO", ocorrencia_status: 1 } }),
    avisoApi.list({ page: 1, pageSize: 4 }),
  ]);
  const ativas = reservas.filter((r) => r.reserva_tipo !== "CANCELADA");
  const dataAtual = hoje();
  const proximas = ativas.filter((r) => r.reserva_data_reserva >= dataAtual).sort((a, b) =>
    a.reserva_data_reserva.localeCompare(b.reserva_data_reserva) || a.reserva_horario_inicio.localeCompare(b.reserva_horario_inicio)
  ).slice(0, 4);
  return { totalReservas: ativas.length, proximas, totalOcorrencias: ocorrencias.total, avisos };
}

export function PortalHome() {
  const p = usePortal();
  const t = useT();
  const { dados, erro } = useConsultaPortal(carregarResumo);
  const nImoveis = gruposDeImoveis(p.vinculos).length;
  const subImovel = !p.imovelLabel ? t("Sem imóvel vinculado") : `${p.imovelLabel} · ${p.blocoNome}${nImoveis > 1 ? ` ${t(nImoveis - 1 === 1 ? "e mais 1 imóvel" : "e mais {n} imóveis", { n: nImoveis - 1 })}` : ""}`;
  return (
    <>
      <PageHeader
        back={false}
        title={`${t("Olá,")} ${primeiroNome(p.nome)} 👋`}
        sub={`${subImovel} — ${t("bem-vindo(a) ao seu portal.")}`}
        actions={
          <>
            <Link className={btn("outline")} href="/portal/reservas/nova">
              {t("+ Nova reserva")}
            </Link>
            <Link className={btn("amber")} href="/portal/ocorrencias/nova">
              {t("+ Abrir ocorrência")}
            </Link>
          </>
        }
      />
      {erro ? <ErrorBox>{erro}</ErrorBox> : !dados ? <Loading /> : <>
      <StatGrid>
        <StatCard value={nImoveis} label={nImoveis > 1 ? "Imóveis vinculados" : "Imóvel vinculado"} color="navy" />
        <StatCard value={dados.totalReservas} label="Reservas ativas" color="green" className="border-l-[#7c3aed]!" />
        <StatCard value={dados.totalOcorrencias} label="Ocorrência em andamento" color="amber" className="border-l-[#ea580c]!" />
        <StatCard value={dados.avisos.total} label="Avisos ativos" color="pink" className="border-l-[#0284c7]!" />
      </StatGrid>
      <DetailGrid even>
        <Card title="Minhas próximas reservas">
          {dados.proximas.length === 0 && <Empty>Nenhuma reserva futura.</Empty>}
          {dados.proximas.map((r) => (
            <RowItem key={r.id} ico="📅" tint="var(--tint-violet)" title={r.area_comum_label} sub={`${fmtDate(r.reserva_data_reserva)} · ${horario(r)}`} right={<Badge>{r.reserva_tipo}</Badge>} />
          ))}
        </Card>
        <Card title="Avisos recentes">
          {dados.avisos.total === 0 && <Empty>Nenhum aviso.</Empty>}
          {dados.avisos.data.map((a) => (
            <RowItem key={a.id} ico="📢" tint="var(--tint-sky)" title={a.avisos_titulo} sub={fmtDate(a.avisos_data_publicacao)} />
          ))}
        </Card>
      </DetailGrid>
      </>}
    </>
  );
}
