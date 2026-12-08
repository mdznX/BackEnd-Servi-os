import { fmtDate } from '@/lib/format';
import { t } from '@/i18n';
import type { ResourceConfig } from '@/models/types';
import { Badge } from '@/components/ui';
import { areaApi, reservaApi } from '@/services/servicosService';
import { idFmt, ativoTxt, vazio, horario, status } from '../shared';

// ---------------------------------------------------------------- Áreas comuns
export const areaCfg: ResourceConfig = {
  key: 'area',
  path: '/areas-comuns',
  singular: 'área comum',
  plural: 'Áreas Comuns',
  gender: 'f',
  endpoint: 'GET /area_comum',
  idKey: 'id',
  adapter: areaApi,
  columns: [
    { key: 'area_comum_nome', label: 'Nome', strong: true },
    { key: 'area_comum_capacidade', label: 'Capacidade', render: (r) => t('{n} pessoas', { n: r.area_comum_capacidade }), sortValue: (r) => r.area_comum_capacidade },
    { key: 'reservas_no_mes', label: 'Reservas no mês', sortValue: (r) => r.reservas_no_mes },
    { key: 'area_comum_status', label: 'Status', render: (r) => <Badge>{ativoTxt(r.area_comum_status, 'ATIVA', 'INATIVA')}</Badge> },
  ],
  chips: [{ label: 'Todas', filters: {} }, { label: 'Ativas', filters: { area_comum_status: 1 } }, { label: 'Inativas', filters: { area_comum_status: 0 } }],
  searchable: true,
  searchPlaceholder: 'Buscar por nome...',
  fields: [
    { name: 'area_comum_nome', label: 'Nome', col: 'area_comum_nome', type: 'text', required: true, maxLength: 160 },
    { name: 'area_comum_descricao', label: 'Descrição', col: 'area_comum_descricao', type: 'text', maxLength: 1000 },
    { name: 'area_comum_capacidade', label: 'Capacidade', col: 'area_comum_capacidade', type: 'number', required: true, min: 1, half: true, placeholder: '80' },
    status('area_comum_status', 'Área comum ativa', 'Inativas não aceitam novas reservas'),
  ],
  formSubtitle: '',
  defaults: { area_comum_nome: '', area_comum_descricao: '', area_comum_capacidade: '', area_comum_status: 1 },
  toForm: (r) => ({ ...r }),
  toPayload: (v) => ({
    area_comum_nome: v.area_comum_nome,
    area_comum_descricao: v.area_comum_descricao || null,
    area_comum_capacidade: Number(v.area_comum_capacidade),
    area_comum_status: v.area_comum_status,
  }),
  rowTitle: (r) => r.area_comum_nome,
  idLabel: (r) => `${t('Código')} ${idFmt(r.id)}`,
  hasDetail: true,
  hero: { kind: 'ÁREA COMUM', color: 'green', badges: (r) => [ativoTxt(r.area_comum_status, 'ATIVA', 'INATIVA')], sub: (r) => t('Capacidade: {n} pessoas', { n: r.area_comum_capacidade }) },
  detailTitle: 'Dados da área comum',
  detailRows: (r) => [
    ['area_comum_nome', r.area_comum_nome],
    ['area_comum_descricao', vazio(r.area_comum_descricao)],
    ['area_comum_capacidade', t('{n} pessoas', { n: r.area_comum_capacidade })],
    ['area_comum_status', r.area_comum_status === 1 ? 'Ativa' : 'Inativa'],
  ],
  related: async (r) => {
    const rs = await reservaApi.list({ page: 1, pageSize: 5, filters: { area_comum_id: r.id } });
    return {
      title: 'Reservas vinculadas',
      items: rs.data.map((x) => ({ icon: '📅', title: x.morador_nome, sub: `${fmtDate(x.reserva_data_reserva)} · ${horario(x)} · ${t(x.reserva_tipo)}`, to: `/reservas/${x.id}/editar` })),
      footer: { label: 'Ver todas as reservas', to: `/reservas?area_comum_id=${r.id}` },
    };
  },
  detailActions: (r) => r.area_comum_status === 1 ? [{ label: '+ Nova reserva', to: `/reservas/novo?area_comum_id=${r.id}`, primary: true }] : [],
  statusOf: (r) => r.area_comum_status,
  inactivate: { label: 'Desativar', confirm: 'A área ficará inativa e não aceitará novas reservas.' },
};
