import {
  BadRequestException, Body, Controller, Delete, Get, NotFoundException,
  Param, ParseIntPipe, Patch, Post, Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Prisma } from '@prisma/client';
import { Sindico } from '../common/auth';
import { limites, paginar } from '../common/paging';
import { PrismaService } from '../prisma.service';
import { AlterarManutencaoDto, FiltroManutencao, ManutencaoDto } from './atendimento.dto';

const comOcorrencia = { ocorrencia: { select: { ocorrencia_titulo: true } } } as const;
type ManutencaoComOcorrencia = Prisma.ManutencaoGetPayload<{ include: typeof comOcorrencia }>;

function comRotulo({ ocorrencia, ...registro }: ManutencaoComOcorrencia) {
  return { ...registro, ocorrencia_label: ocorrencia.ocorrencia_titulo };
}

function validarDatas(solicitacao: string, conclusao: string | null | undefined) {
  if (conclusao && conclusao < solicitacao) {
    throw new BadRequestException('A data de conclusão deve ser igual ou posterior à solicitação.');
  }
}

async function verificarOcorrencia(tx: Prisma.TransactionClient, id: number) {
  const registro = await tx.ocorrencia.findFirst({ where: { id, ocorrencia_status: 1 }, select: { id: true } });
  if (!registro) throw new BadRequestException('Selecione uma ocorrência ativa.');
}

@ApiTags('Manutenções')
@ApiBearerAuth()
@Sindico()
@Controller('manutencao')
export class ManutencaoController {
  constructor(private readonly db: PrismaService) {}

  @Get()
  async listar(@Query() q: FiltroManutencao) {
    const where: Prisma.ManutencaoWhereInput = {
      ocorrencia_id: q.ocorrencia_id, manutencao_status: q.manutencao_status, manutencao_tipo: q.manutencao_tipo,
      OR: q.busca ? [
        { ocorrencia: { ocorrencia_titulo: { contains: q.busca } } },
        { manutencao_responsavel: { contains: q.busca } },
        { manutencao_descricao: { contains: q.busca } },
      ] : undefined,
    };
    const [total, itens] = await this.db.$transaction([
      this.db.manutencao.count({ where }),
      this.db.manutencao.findMany({ where, ...limites(q), orderBy: { id: 'desc' }, include: comOcorrencia }),
    ]);
    return paginar(q, total, itens.map(comRotulo));
  }

  @Get(':id')
  async obter(@Param('id', ParseIntPipe) id: number) {
    const registro = await this.db.manutencao.findUnique({ where: { id }, include: comOcorrencia });
    if (!registro) throw new NotFoundException('Manutenção não encontrada.');
    return comRotulo(registro);
  }

  @Post()
  criar(@Body() dto: ManutencaoDto) {
    validarDatas(dto.manutencao_data_solicitacao, dto.manutencao_data_conclusao);
    return this.db.$transaction(async (tx) => {
      await verificarOcorrencia(tx, dto.ocorrencia_id);
      const registro = await tx.manutencao.create({
        data: { ...dto, manutencao_tipo: dto.manutencao_tipo ?? 'PENDENTE', manutencao_status: dto.manutencao_status ?? 1 },
        include: comOcorrencia,
      });
      return comRotulo(registro);
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  }

  @Patch(':id')
  alterar(@Param('id', ParseIntPipe) id: number, @Body() dto: AlterarManutencaoDto) {
    return this.db.$transaction(async (tx) => {
      const atual = await tx.manutencao.findUnique({ where: { id } });
      if (!atual) throw new NotFoundException('Manutenção não encontrada.');
      if (dto.ocorrencia_id !== undefined && dto.ocorrencia_id !== atual.ocorrencia_id) {
        await verificarOcorrencia(tx, dto.ocorrencia_id);
      }
      validarDatas(
        dto.manutencao_data_solicitacao ?? atual.manutencao_data_solicitacao,
        dto.manutencao_data_conclusao === undefined ? atual.manutencao_data_conclusao : dto.manutencao_data_conclusao,
      );
      const registro = await tx.manutencao.update({ where: { id }, data: dto, include: comOcorrencia });
      return comRotulo(registro);
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  }

  @Delete(':id')
  async desativar(@Param('id', ParseIntPipe) id: number) {
    const registro = await this.db.manutencao.update({ where: { id }, data: { manutencao_status: 0 }, include: comOcorrencia });
    return comRotulo(registro);
  }
}
