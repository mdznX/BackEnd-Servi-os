import {
  BadRequestException, Body, Controller, Delete, ForbiddenException, Get, NotFoundException,
  Param, ParseIntPipe, Patch, Post, Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Prisma } from '@prisma/client';
import { Ator, Sindico, Usuario } from '../common/auth';
import { limites, paginar } from '../common/paging';
import { PrismaService } from '../prisma.service';
import { AlterarOcorrenciaDto, FiltroOcorrencia, OcorrenciaDto } from './atendimento.dto';

function dono(ator: Ator): number | undefined {
  if (ator.perfil === 'SINDICO') return undefined;
  if (!ator.moradorId) throw new ForbiddenException('Conta sem morador vinculado.');
  return ator.moradorId;
}

function comNome<T extends { morador_nome: string | null; ocorrencia_morador_id: number }>(registro: T) {
  return { ...registro, morador_nome: registro.morador_nome ?? `Morador #${registro.ocorrencia_morador_id}` };
}

@ApiTags('Ocorrências')
@ApiBearerAuth()
@Controller('ocorrencia')
export class OcorrenciaController {
  constructor(private readonly db: PrismaService) {}

  @Get()
  async listar(@Query() q: FiltroOcorrencia, @Usuario() ator: Ator) {
    const where: Prisma.OcorrenciaWhereInput = {
      ocorrencia_morador_id: dono(ator) ?? q.ocorrencia_morador_id,
      ocorrencia_tipo: q.ocorrencia_tipo,
      // Moradores só visualizam ocorrências ativas por padrão (ocorrências
      // desativadas pelo síndico ficam ocultas). Síndicos gerenciam todos os
      // registros e podem filtrar por status quando desejarem.
      ocorrencia_status:
        q.ocorrencia_status !== undefined
          ? q.ocorrencia_status
          : ator.perfil === 'MORADOR'
            ? 1
            : undefined,
      OR: q.busca ? [
        { ocorrencia_titulo: { contains: q.busca } },
        { morador_nome: { contains: q.busca } },
      ] : undefined,
    };
    const [total, itens] = await this.db.$transaction([
      this.db.ocorrencia.count({ where }),
      this.db.ocorrencia.findMany({ where, ...limites(q), orderBy: { id: 'desc' } }),
    ]);
    return paginar(q, total, itens.map(comNome));
  }

  @Get(':id')
  async obter(@Param('id', ParseIntPipe) id: number, @Usuario() ator: Ator) {
    const registro = await this.db.ocorrencia.findFirst({ where: { id, ocorrencia_morador_id: dono(ator) } });
    if (!registro) throw new NotFoundException('Ocorrência não encontrada.');
    return comNome(registro);
  }

  @Post()
  async criar(@Body() dto: OcorrenciaDto, @Usuario() ator: Ator) {
    const moradorDaSessao = dono(ator);
    if (moradorDaSessao !== undefined && (
      (dto.ocorrencia_morador_id !== undefined && dto.ocorrencia_morador_id !== moradorDaSessao)
      || (dto.ocorrencia_tipo !== undefined && dto.ocorrencia_tipo !== 'ABERTA')
      || (dto.ocorrencia_status !== undefined && dto.ocorrencia_status !== 1)
    )) {
      throw new ForbiddenException('O morador só pode abrir uma ocorrência em seu próprio nome.');
    }
    const moradorId = moradorDaSessao ?? dto.ocorrencia_morador_id;
    if (moradorId === undefined) throw new BadRequestException('Informe o morador da ocorrência.');
    const registro = await this.db.ocorrencia.create({
      data: {
        ...dto, ocorrencia_morador_id: moradorId,
        morador_nome: ator.perfil === 'SINDICO' ? dto.morador_nome : null,
        ocorrencia_data_ocorrencia: new Date(),
        ocorrencia_tipo: dto.ocorrencia_tipo ?? 'ABERTA',
        ocorrencia_status: dto.ocorrencia_status ?? 1,
      },
    });
    return comNome(registro);
  }

  @Sindico()
  @Patch(':id')
  async alterar(@Param('id', ParseIntPipe) id: number, @Body() dto: AlterarOcorrenciaDto) {
    const registro = await this.db.ocorrencia.update({ where: { id }, data: {
      ...dto,
      morador_nome: dto.ocorrencia_morador_id !== undefined ? dto.morador_nome ?? null : dto.morador_nome,
    } });
    return comNome(registro);
  }

  @Sindico()
  @Delete(':id')
  async desativar(@Param('id', ParseIntPipe) id: number) {
    return comNome(await this.db.ocorrencia.update({ where: { id }, data: { ocorrencia_status: 0 } }));
  }
}
