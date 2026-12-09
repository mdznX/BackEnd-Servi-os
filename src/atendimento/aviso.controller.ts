import { Body, Controller, Delete, Get, NotFoundException, Param, ParseIntPipe, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Prisma } from '@prisma/client';
import { Ator, Sindico, Usuario } from '../common/auth';
import { limites, paginar } from '../common/paging';
import { PrismaService } from '../prisma.service';
import { AlterarAvisoDto, AvisoDto, FiltroAviso } from './atendimento.dto';

import { avisosVigentes } from './avisos-vigentes';

function visiveis(ator: Ator) {
  return ator.perfil === 'SINDICO' ? {} : avisosVigentes();
}

@ApiTags('Avisos')
@ApiBearerAuth()
@Controller('avisos')
export class AvisoController {
  constructor(private readonly db: PrismaService) {}

  @Get()
  async listar(@Query() q: FiltroAviso, @Usuario() ator: Ator) {
    const where: Prisma.AvisoWhereInput = {
      AND: [visiveis(ator), { avisos_status: q.avisos_status }],
      OR: q.busca ? [{ avisos_titulo: { contains: q.busca } }, { avisos_mensagem: { contains: q.busca } }] : undefined,
    };
    const [total, itens] = await this.db.$transaction([
      this.db.aviso.count({ where }),
      this.db.aviso.findMany({ where, ...limites(q), orderBy: { id: 'desc' } }),
    ]);
    return paginar(q, total, itens);
  }

  @Get(':id')
  async obter(@Param('id', ParseIntPipe) id: number, @Usuario() ator: Ator) {
    const registro = await this.db.aviso.findFirst({ where: { id, ...visiveis(ator) } });
    if (!registro) throw new NotFoundException('Aviso não encontrado.');
    return registro;
  }

  @Sindico()
  @Post()
  publicar(@Body() dto: AvisoDto) {
    return this.db.aviso.create({ data: { ...dto, avisos_data_publicacao: new Date(), avisos_status: dto.avisos_status ?? 1 } });
  }

  @Sindico()
  @Patch(':id')
  alterar(@Param('id', ParseIntPipe) id: number, @Body() dto: AlterarAvisoDto) {
    return this.db.aviso.update({ where: { id }, data: dto });
  }

  @Sindico()
  @Delete(':id')
  desativar(@Param('id', ParseIntPipe) id: number) {
    return this.db.aviso.update({ where: { id }, data: { avisos_status: 0 } });
  }
}
