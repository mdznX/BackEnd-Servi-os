import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { Ator } from '../common/auth';
import { limites, paginar } from '../common/paging';
import { PrismaService } from '../prisma.service';
import { AlterarArea, AlterarReserva, CriarArea, CriarReserva, FiltroArea, FiltroReserva } from './agenda.dto';

const comArea = { area: { select: { area_comum_nome: true } } } as const;
type ReservaComArea = Prisma.ReservaGetPayload<{ include: typeof comArea }>;

function respostaReserva({ area, ...reserva }: ReservaComArea) {
  return {
    ...reserva,
    area_comum_label: area.area_comum_nome,
    morador_nome: reserva.morador_nome ?? `Morador #${reserva.reserva_morador_id}`,
  };
}

function escopoMorador(ator: Ator): Prisma.ReservaWhereInput {
  if (ator.perfil === 'SINDICO') return {};
  if (!ator.moradorId) throw new ForbiddenException('O usuário não possui vínculo de morador.');
  return { reserva_morador_id: ator.moradorId };
}

type Intervalo = Pick<CriarReserva, 'area_comum_id' | 'reserva_data_reserva' | 'reserva_horario_inicio' | 'reserva_horario_fim'> & {
  reserva_tipo: string;
  reserva_status: number;
};

// O registro da área existe antes da primeira reserva, inclusive quando a agenda está vazia.
async function bloquearArea(tx: Prisma.TransactionClient, id: number) {
  const areas = await tx.$queryRaw<{ area_comum_status: number }[]>`
    SELECT area_comum_status FROM area_comum WHERE id = ${id} FOR UPDATE`;
  if (!areas.length) throw new NotFoundException('Área comum não encontrada.');
  return areas[0];
}

async function conferirHorario(tx: Prisma.TransactionClient, reserva: Intervalo, areaAtiva: boolean, ignorarId?: number) {
  if (reserva.reserva_horario_fim <= reserva.reserva_horario_inicio) {
    throw new BadRequestException('O horário final deve ser posterior ao inicial.');
  }
  if (reserva.reserva_status === 0 || reserva.reserva_tipo === 'CANCELADA') return;
  if (!areaAtiva) throw new ConflictException('A área comum está inativa.');
  const conflito = await tx.reserva.findFirst({
    where: {
      id: ignorarId === undefined ? undefined : { not: ignorarId },
      area_comum_id: reserva.area_comum_id,
      reserva_data_reserva: reserva.reserva_data_reserva,
      reserva_status: 1,
      reserva_tipo: { in: ['PENDENTE', 'CONFIRMADA'] },
      reserva_horario_inicio: { lt: reserva.reserva_horario_fim },
      reserva_horario_fim: { gt: reserva.reserva_horario_inicio },
    },
    select: { id: true },
  });
  if (conflito) throw new ConflictException('A área já tem uma reserva neste horário.');
}

@Injectable()
export class AgendaService {
  constructor(private readonly db: PrismaService) {}

  async areas(q: FiltroArea, ator: Ator) {
    const busca = q.busca?.trim();
    const where: Prisma.AreaComumWhereInput = {
      AND: ator.perfil === 'MORADOR' ? { area_comum_status: 1 } : undefined,
      area_comum_status: q.area_comum_status,
      OR: busca ? [
        { area_comum_nome: { contains: busca } },
        { area_comum_descricao: { contains: busca } },
      ] : undefined,
    };
    // As datas de reserva são dias civis (AAAA-MM-DD) no fuso do condomínio.
    const mes = new Intl.DateTimeFormat('sv-SE', {
      timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit',
    }).format(new Date());
    const contagem = ator.perfil === 'SINDICO' && {
      select: { reservas: { where: {
        reserva_data_reserva: { startsWith: mes + '-' }, reserva_status: 1,
        reserva_tipo: { in: ['PENDENTE', 'CONFIRMADA'] },
      } } },
    };
    const [total, data] = await this.db.$transaction([
      this.db.areaComum.count({ where }),
      this.db.areaComum.findMany({ where, ...limites(q), orderBy: { id: 'desc' }, include: { _count: contagem } }),
    ]);
    return paginar(q, total, data.map(({ _count, ...area }) => _count ? { ...area, reservas_no_mes: _count.reservas } : area));
  }

  async area(id: number, ator: Ator) {
    const registro = await this.db.areaComum.findFirst({ where: {
      id, area_comum_status: ator.perfil === 'MORADOR' ? 1 : undefined,
    } });
    if (!registro) throw new NotFoundException('Área comum não encontrada.');
    return registro;
  }

  criarArea(dto: CriarArea) {
    return this.db.areaComum.create({ data: { ...dto, area_comum_nome: dto.area_comum_nome.trim(), area_comum_status: dto.area_comum_status ?? 1 } });
  }

  async alterarArea(id: number, dto: AlterarArea) {
    return this.db.$transaction(async (tx) => {
      await bloquearArea(tx, id);
      return tx.areaComum.update({ where: { id }, data: { ...dto, area_comum_nome: dto.area_comum_nome?.trim() } });
    });
  }

  async reservas(q: FiltroReserva, ator: Ator) {
    const busca = q.busca?.trim();
    const where: Prisma.ReservaWhereInput = {
      AND: escopoMorador(ator),
      reserva_morador_id: q.reserva_morador_id,
      area_comum_id: q.area_comum_id,
      reserva_status: q.reserva_status,
      reserva_tipo: q.reserva_tipo,
      OR: busca ? [
        { area: { area_comum_nome: { contains: busca } } },
        { morador_nome: { contains: busca } },
      ] : undefined,
    };
    const [total, linhas] = await this.db.$transaction([
      this.db.reserva.count({ where }),
      this.db.reserva.findMany({ where, include: comArea, ...limites(q), orderBy: { id: 'desc' } }),
    ]);
    return paginar(q, total, linhas.map(respostaReserva));
  }

  async reserva(id: number, ator: Ator) {
    const linha = await this.db.reserva.findFirst({ where: { id, ...escopoMorador(ator) }, include: comArea });
    if (!linha) throw new NotFoundException('Reserva não encontrada.');
    return respostaReserva(linha);
  }

  async criarReserva(dto: CriarReserva, ator: Ator) {
    const morador = ator.perfil === 'MORADOR';
    if (morador && ((dto.reserva_morador_id !== undefined && dto.reserva_morador_id !== ator.moradorId) ||
      (dto.reserva_tipo !== undefined && dto.reserva_tipo !== 'PENDENTE') || dto.reserva_status === 0)) {
      throw new ForbiddenException('Moradores só podem solicitar reservas pendentes em seu próprio nome.');
    }
    const moradorId = morador ? ator.moradorId : dto.reserva_morador_id;
    if (!moradorId) throw new BadRequestException('Informe o morador da reserva.');
    const data = {
      ...dto,
      reserva_tipo: dto.reserva_tipo ?? 'PENDENTE',
      reserva_status: dto.reserva_status ?? 1,
      reserva_morador_id: moradorId,
      morador_nome: morador ? null : dto.morador_nome?.trim() || null,
    };
    return this.db.$transaction(async (tx) => {
      const area = await bloquearArea(tx, data.area_comum_id);
      await conferirHorario(tx, data, Number(area.area_comum_status) === 1);
      return respostaReserva(await tx.reserva.create({ data, include: comArea }));
    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
  }

  async alterarReserva(id: number, dto: AlterarReserva, autorCancelamento?: Ator) {
    return this.db.$transaction(async (tx) => {
      // Serializa alterações da mesma reserva antes de descobrir sua área atual.
      const lock = await tx.$queryRaw<{ id: number }[]>`SELECT id FROM reserva WHERE id = ${id} FOR UPDATE`;
      if (!lock.length) throw new NotFoundException('Reserva não encontrada.');
      const atual = await tx.reserva.findUniqueOrThrow({ where: { id } });
      if (autorCancelamento?.perfil === 'MORADOR' && atual.reserva_morador_id !== autorCancelamento.moradorId) {
        throw new NotFoundException('Reserva não encontrada.');
      }
      const nova: Intervalo = {
        area_comum_id: dto.area_comum_id ?? atual.area_comum_id,
        reserva_data_reserva: dto.reserva_data_reserva ?? atual.reserva_data_reserva,
        reserva_horario_inicio: dto.reserva_horario_inicio ?? atual.reserva_horario_inicio,
        reserva_horario_fim: dto.reserva_horario_fim ?? atual.reserva_horario_fim,
        reserva_status: dto.reserva_status ?? atual.reserva_status,
        reserva_tipo: dto.reserva_tipo ?? atual.reserva_tipo,
      };
      // Ao transferir, proteger origem e destino sempre na mesma ordem. READ COMMITTED
      // faz a consulta de conflito enxergar a última gravação após a espera pelo lock.
      const ids = [...new Set([atual.area_comum_id, nova.area_comum_id])].sort((a, b) => a - b);
      let destinoAtivo = false;
      for (const areaId of ids) {
        const area = await bloquearArea(tx, areaId);
        if (areaId === nova.area_comum_id) destinoAtivo = Number(area.area_comum_status) === 1;
      }
      await conferirHorario(tx, nova, destinoAtivo, id);
      const data = { ...dto };
      if (dto.morador_nome !== undefined || (dto.reserva_morador_id !== undefined && dto.reserva_morador_id !== atual.reserva_morador_id)) {
        data.morador_nome = dto.morador_nome?.trim() || null;
      }
      return respostaReserva(await tx.reserva.update({ where: { id }, data, include: comArea }));
    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
  }
}
