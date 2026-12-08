import type { Option } from '@/models/types';
import { moradorApi } from '@/services/moradorService';
import { areaApi, listarTodosServicos, ocorrenciaApi } from '@/services/servicosService';

export async function areasAtivas(): Promise<Option[]> {
  const areas = await listarTodosServicos(areaApi, { filters: { area_comum_status: 1 } });
  return areas.map((a) => ({ value: a.id, label: a.area_comum_nome }));
}

export async function ocorrenciasAtivas(): Promise<Option[]> {
  const registros = await listarTodosServicos(ocorrenciaApi, { filters: { ocorrencia_status: 1 } });
  return registros.map((o) => ({ value: o.id, label: o.ocorrencia_titulo }));
}

export async function moradoresAtivos(): Promise<Option[]> {
  const moradores = await listarTodosServicos(moradorApi, { filters: { status: 1 } });
  return moradores.map((m) => ({ value: m.moradorId, label: m.moradorNome }));
}
