"use client";

import Link from "next/link";
import { useT } from "@/i18n";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Badge, btn, Empty, ErrorBox, inputCls, Loading, PageHeader, RowItem } from "@/components/ui";
import { useToast } from "@/components/Toast";
import { fmtDate } from "@/lib/format";
import { areaApi, listarTodosServicos, reservaApi } from "@/services/servicosService";
import { horario } from "@/resources/shared";
import { Campo, FormCard, ListaPortal, useConsultaPortal, useEnvioPortal } from './shared';

export function PortalReservas() {
  const t = useT();
  return (
    <>
      <PageHeader
        title={t("Minhas Reservas")}
        sub={t("Áreas comuns que você reservou.")}
        actions={
          <Link className={btn("primary")} href="/portal/reservas/nova">
            {t("+ Nova reserva")}
          </Link>
        }
      />
      <ListaPortal api={reservaApi} titulo="Reservas" vazio="Você ainda não fez reservas." linha={(r) => (
        <RowItem key={r.id} ico="📅" tint="var(--tint-violet)" title={r.area_comum_label} sub={`${fmtDate(r.reserva_data_reserva)} · ${horario(r)}`} right={<Badge>{r.reserva_tipo}</Badge>} />
      )} />
    </>
  );
}

const carregarAreas = () => listarTodosServicos(areaApi, { filters: { area_comum_status: 1 } });

export function PortalNovaReserva() {
  const t = useT();
  const router = useRouter();
  const toast = useToast();
  const { dados: areas, erro: erroAreas } = useConsultaPortal(carregarAreas);
  const [v, setV] = useState({ area: "", data: "", ini: "", fim: "" });
  const set = (k: keyof typeof v, val: string) => setV((x) => ({ ...x, [k]: val }));
  const { enviar, enviando, erro, setErro } = useEnvioPortal();
  const areaEscolhida = v.area || String(areas?.[0]?.id ?? "");
  const solicitar = async (e: FormEvent) => {
    e.preventDefault();
    if (!areaEscolhida || !v.data || !v.ini || !v.fim) return setErro(t("Preencha todos os campos."));
    if (v.fim <= v.ini) return setErro(t("O horário final deve ser depois do inicial."));
    await enviar(() => reservaApi.create({
      area_comum_id: Number(areaEscolhida),
      reserva_data_reserva: v.data, reserva_horario_inicio: v.ini, reserva_horario_fim: v.fim,
    }), () => {
      toast(t("Reserva solicitada. O síndico irá confirmar."));
      router.push("/portal/reservas");
    });
  };
  return (
    <>
      <PageHeader title={t("Nova Reserva")} sub={t("Escolha a área, a data e o horário.")} />
      {erroAreas ? <ErrorBox>{erroAreas}</ErrorBox> : !areas ? <Loading /> : !areas.length ? (
        <Empty>Nenhuma área comum disponível para reserva.</Empty>
      ) : <form onSubmit={solicitar} noValidate>
        <FormCard title={t("Dados da reserva")} erro={erro} onCancel={() => router.back()} submit={t("Solicitar reserva")} enviando={enviando}>
          <Campo id="a" label={t("Área comum")}>
            <select id="a" className={inputCls} value={areaEscolhida} onChange={(e) => set("area", e.target.value)}>
              {areas.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.area_comum_nome}
                </option>
              ))}
            </select>
          </Campo>
          <Campo id="d" label={t("Data da reserva")}>
            <input id="d" type="date" className={inputCls} value={v.data} onChange={(e) => set("data", e.target.value)} />
          </Campo>
          <Campo id="i" label={t("Horário início")} half>
            <input id="i" type="time" className={inputCls} value={v.ini} onChange={(e) => set("ini", e.target.value)} />
          </Campo>
          <Campo id="f" label={t("Horário fim")} half>
            <input id="f" type="time" className={inputCls} value={v.fim} onChange={(e) => set("fim", e.target.value)} />
          </Campo>
          <div className="col-span-full text-[11.5px] text-muted">🔒 {t("A reserva é registrada automaticamente no seu nome.")}</div>
        </FormCard>
      </form>}
    </>
  );
}
