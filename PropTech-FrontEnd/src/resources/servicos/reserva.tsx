import { fmtDate } from '@/lib/format';
import { t } from '@/i18n';
import type { ResourceConfig } from '@/models/types';
import { Badge } from '@/components/ui';
import { areasAtivas, moradoresAtivos } from './opcoes';
import { reservaApi } from '@/services/servicosService';
import { idFmt, ativoTxt, radio, horario, status } from '../shared';

// ---------------------------------------------------------------- Reservas
export const reservaCfg: ResourceConfig = {
  key: 'reserva',
  path: '/reservas',
  singular: 'reserva',
  plural: 'Reservas',
  gender: 'f',
  endpoint: 'GET /reserva',
  idKey: 'id',
  adapter: reservaApi,
  columns: [
    { key: 'area_comum_label', label: 'Área comum', strong: true },
    { key: 'morador_nome', label: 'Morador' },
    { key: 'reserva_data_reserva', label: 'Data', render: (r) => fmtDate(r.reserva_data_reserva), sortValue: (r) => r.reserva_data_reserva },
    { key: 'horario', label: 'Horário', render: horario },
    { key: 'reserva_tipo', label: 'Tipo', render: (r) => <Badge>{r.reserva_tipo}</Badge> },
    { key: 'reserva_status', label: 'Status', render: (r) => <Badge>{ativoTxt(r.reserva_status)}</Badge> },
  ],
  chips: [{ label: 'Todas', filters: {} }, ...['PENDENTE', 'CONFIRMADA', 'CANCELADA'].map((t) => ({ label: t[0] + t.slice(1).toLowerCase(), filters: { reserva_tipo: t } }))],
  searchable: true,
  searchPlaceholder: 'Buscar por área ou morador...',
  urlFilters: ['area_comum_id'],
  fields: [
    { name: 'area_comum_id', label: 'Área comum', col: 'area_comum_id (FK)', type: 'select', required: true, loadOptions: areasAtivas },
    { name: 'reserva_morador_id', label: 'Morador', col: 'reserva_morador_id (FK)', type: 'select', required: true, loadOptions: moradoresAtivos },
    { name: 'reserva_data_reserva', label: 'Data da reserva', col: 'reserva_data_reserva', type: 'date', required: true },
    { name: 'reserva_horario_inicio', label: 'Horário início', col: 'reserva_horario_inicio', type: 'time', required: true, half: true },
    { name: 'reserva_horario_fim', label: 'Horário fim', col: 'reserva_horario_fim', type: 'time', required: true, half: true },
    { name: 'reserva_tipo', label: 'Tipo', col: 'reserva_tipo', type: 'radio', options: radio(['PENDENTE', 'CONFIRMADA', 'CANCELADA']) },
    status('reserva_status', 'Reserva ativa', 'Inativas não bloqueiam o horário'),
  ],
  formSubtitle: '',
  defaults: { area_comum_id: '', reserva_morador_id: '', reserva_data_reserva: '', reserva_horario_inicio: '', reserva_horario_fim: '', reserva_tipo: 'PENDENTE', reserva_status: 1 },
  toForm: (r) => ({ ...r, area_comum_id__label: r.area_comum_label, reserva_morador_id__label: r.morador_nome }),
  toPayload: (v) => ({
    area_comum_id: Number(v.area_comum_id),
    reserva_morador_id: Number(v.reserva_morador_id),
    reserva_data_reserva: v.reserva_data_reserva,
    reserva_horario_inicio: v.reserva_horario_inicio,
    reserva_horario_fim: v.reserva_horario_fim,
    reserva_tipo: v.reserva_tipo,
    reserva_status: v.reserva_status,
    ...(v.reserva_morador_id__label ? { morador_nome: v.reserva_morador_id__label } : {}),
  }),
  rowTitle: (r) => `${r.area_comum_label} · ${fmtDate(r.reserva_data_reserva)}`,
  idLabel: (r) => `${t('Código')} ${idFmt(r.id)}`,
  hasDetail: false,
  statusOf: (r) => r.reserva_status,
  inactivate: { label: 'Cancelar reserva', confirm: 'A reserva ficará inativa e liberará o horário.' },
};
