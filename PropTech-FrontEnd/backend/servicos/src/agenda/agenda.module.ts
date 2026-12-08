import { Module } from '@nestjs/common';
import { AreaController, ReservaController } from './agenda.controllers';
import { AgendaService } from './agenda.service';

@Module({ controllers: [AreaController, ReservaController], providers: [AgendaService] })
export class AgendaModule {}
