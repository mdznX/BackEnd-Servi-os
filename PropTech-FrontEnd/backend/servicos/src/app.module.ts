import { Controller, Get, Module, ServiceUnavailableException } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { APP_FILTER } from '@nestjs/core';
import { AgendaModule } from './agenda/agenda.module';
import { avisosVigentes } from './atendimento/avisos-vigentes';
import { AtendimentoModule } from './atendimento/atendimento.module';
import { Publico, Sindico } from './common/auth';
import { PrismaErrorsFilter } from './common/prisma-errors.filter';
import { PrismaModule, PrismaService } from './prisma.service';

@ApiTags('Serviços')
@Controller()
class ServicosController {
  constructor(private readonly db: PrismaService) {}

  @Publico()
  @Get('health')
  @ApiOperation({ summary: 'Verificar a API e a conexão com o MySQL' })
  async saude() {
    try {
      await this.db.$queryRaw`SELECT 1`;
      return { status: 'ok' };
    } catch {
      throw new ServiceUnavailableException('Banco de Serviços indisponível.');
    }
  }

  @Sindico()
  @ApiBearerAuth()
  @Get('resumo')
  @ApiOperation({ summary: 'Totais da visão geral do síndico' })
  async resumo() {
    const [areasAtivas, reservasAtivas, ocorrenciasAbertas, avisosAtivos] = await this.db.$transaction([
      this.db.areaComum.count({ where: { area_comum_status: 1 } }),
      this.db.reserva.count({ where: { reserva_status: 1, reserva_tipo: { not: 'CANCELADA' } } }),
      this.db.ocorrencia.count({ where: { ocorrencia_status: 1, ocorrencia_tipo: { not: 'FINALIZADA' } } }),
      this.db.aviso.count({ where: avisosVigentes() }),
    ]);
    return { areasAtivas, reservasAtivas, ocorrenciasAbertas, avisosAtivos };
  }
}

@Module({
  imports: [PrismaModule, AgendaModule, AtendimentoModule],
  controllers: [ServicosController],
  providers: [{ provide: APP_FILTER, useClass: PrismaErrorsFilter }],
})
export class AppModule {}
