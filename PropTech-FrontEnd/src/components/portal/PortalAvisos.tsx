"use client";

import { PageHeader, RowItem } from "@/components/ui";
import { useT } from "@/i18n";
import { fmtDate } from "@/lib/format";
import { avisoApi } from "@/services/servicosService";
import { ListaPortal } from './shared';

export function PortalAvisos() {
  const t = useT();
  return (
    <>
      <PageHeader title={t("Avisos")} sub={t("Comunicados do síndico para os moradores.")} />
      <ListaPortal api={avisoApi} titulo="Avisos ativos" vazio="Nenhum aviso ativo." linha={(a) => (
        <RowItem key={a.id} ico="📢" tint="var(--tint-sky)" title={a.avisos_titulo}
          sub={`${a.avisos_mensagem} · ${t("Publicado em {data}", { data: fmtDate(a.avisos_data_publicacao) })}${a.avisos_data_expiracao ? ` · ${t("expira em {data}", { data: fmtDate(a.avisos_data_expiracao) })}` : ""}`} />
      )} />
    </>
  );
}
