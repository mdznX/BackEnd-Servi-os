import { Module } from '@nestjs/common';
import { AvisoController } from './aviso.controller';
import { ManutencaoController } from './manutencao.controller';
import { OcorrenciaController } from './ocorrencia.controller';

@Module({ controllers: [OcorrenciaController, ManutencaoController, AvisoController] })
export class AtendimentoModule {}
