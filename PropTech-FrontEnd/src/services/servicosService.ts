import type { Adapter, ListParams, Rec } from '@/models/types';
import { http } from '@/services/http';
import { makeApiAdapter } from '@/services/moradorService';

export const areaApi = makeApiAdapter('/area_comum', 'servicos');
export const reservaApi = makeApiAdapter('/reserva', 'servicos');
export const ocorrenciaApi = makeApiAdapter('/ocorrencia', 'servicos');
export const manutencaoApi = makeApiAdapter('/manutencao', 'servicos');
export const avisoApi = makeApiAdapter('/avisos', 'servicos');

export async function listarTodosServicos(
  adapter: Adapter,
  parametros: Pick<ListParams, 'filters' | 'busca'> = {},
): Promise<Rec[]> {
  const pageSize = 500;
  const primeira = await adapter.list({ ...parametros, page: 1, pageSize });
  const registros = [...primeira.data];
  for (let page = 2; page <= primeira.totalPages; page += 1) {
    const pagina = await adapter.list({ ...parametros, page, pageSize });
    registros.push(...pagina.data);
  }
  return registros;
}

export interface ResumoServicos {
  areasAtivas: number;
  reservasAtivas: number;
  ocorrenciasAbertas: number;
  avisosAtivos: number;
}

export function resumoServicos(): Promise<ResumoServicos> {
  return http<ResumoServicos>('/resumo', { servico: 'servicos' });
}
