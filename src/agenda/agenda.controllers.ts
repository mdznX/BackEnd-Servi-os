import { Body, Controller, Delete, Get, Param, ParseIntPipe, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Ator, Sindico, Usuario } from '../common/auth';
import { AlterarArea, AlterarReserva, CriarArea, CriarReserva, FiltroArea, FiltroReserva } from './agenda.dto';
import { AgendaService } from './agenda.service';

@ApiTags('Áreas comuns')
@ApiBearerAuth()
@Controller('area_comum')
export class AreaController {
  constructor(private readonly agenda: AgendaService) {}

  @Get()
  listar(@Query() q: FiltroArea, @Usuario() ator: Ator) {
    return this.agenda.areas(q, ator);
  }

  @Get(':id')
  obter(@Param('id', ParseIntPipe) id: number, @Usuario() ator: Ator) {
    return this.agenda.area(id, ator);
  }

  @Post()
  @Sindico()
  criar(@Body() dto: CriarArea) {
    return this.agenda.criarArea(dto);
  }

  @Patch(':id')
  @Sindico()
  alterar(@Param('id', ParseIntPipe) id: number, @Body() dto: AlterarArea) {
    return this.agenda.alterarArea(id, dto);
  }

  @Delete(':id')
  @Sindico()
  @ApiOperation({ summary: 'Inativar área comum e impedir novas reservas' })
  inativar(@Param('id', ParseIntPipe) id: number) {
    return this.agenda.alterarArea(id, { area_comum_status: 0 });
  }
}

@ApiTags('Reservas')
@ApiBearerAuth()
@Controller('reserva')
export class ReservaController {
  constructor(private readonly agenda: AgendaService) {}

  @Get()
  listar(@Query() q: FiltroReserva, @Usuario() ator: Ator) {
    return this.agenda.reservas(q, ator);
  }

  @Get(':id')
  obter(@Param('id', ParseIntPipe) id: number, @Usuario() ator: Ator) {
    return this.agenda.reserva(id, ator);
  }

  @Post()
  criar(@Body() dto: CriarReserva, @Usuario() ator: Ator) {
    return this.agenda.criarReserva(dto, ator);
  }

  @Patch(':id')
  @Sindico()
  alterar(@Param('id', ParseIntPipe) id: number, @Body() dto: AlterarReserva) {
    return this.agenda.alterarReserva(id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Cancelar reserva e liberar o horário. Morador só cancela a própria reserva.' })
  cancelar(@Param('id', ParseIntPipe) id: number, @Usuario() ator: Ator) {
    return this.agenda.alterarReserva(id, { reserva_status: 0, reserva_tipo: 'CANCELADA' }, ator);
  }
}
