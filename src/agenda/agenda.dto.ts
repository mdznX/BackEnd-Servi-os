import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsDateString, IsIn, IsInt, IsOptional, IsString, Matches, Max, MaxLength, Min, ValidateIf } from 'class-validator';
import { ListaQuery } from '../common/paging';

const tipos = ['PENDENTE', 'CONFIRMADA', 'CANCELADA'];
const horario = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
const dataCivil = /^\d{4}-\d{2}-\d{2}$/;
const numero = () => Transform(({ value }) => typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value);
const seInformado = () => ValidateIf((_obj, valor) => valor !== undefined);

export class CriarArea {
  @ApiProperty() @IsString() @Matches(/\S/) @MaxLength(160)
  area_comum_nome!: string;

  @ApiPropertyOptional({ nullable: true }) @IsOptional() @IsString() @MaxLength(1000)
  area_comum_descricao?: string | null;

  @ApiProperty() @numero() @IsInt() @Min(1) @Max(2147483647)
  area_comum_capacidade!: number;

  @ApiPropertyOptional({ enum: [0, 1] }) @seInformado() @numero() @IsIn([0, 1])
  area_comum_status?: number;
}

export class AlterarArea extends PartialType(CriarArea, { skipNullProperties: false }) {}

export class FiltroArea extends ListaQuery {
  @ApiPropertyOptional({ enum: [0, 1] }) @seInformado() @numero() @IsIn([0, 1])
  area_comum_status?: number;
}

export class CriarReserva {
  @ApiProperty() @numero() @IsInt() @Min(1) @Max(2147483647)
  area_comum_id!: number;

  @ApiPropertyOptional({ description: 'O síndico informa o morador. No portal, o vínculo vem do token.' })
  @seInformado() @numero() @IsInt() @Min(1) @Max(2147483647)
  reserva_morador_id?: number;

  @ApiPropertyOptional({ nullable: true }) @IsOptional() @IsString() @MaxLength(160)
  morador_nome?: string | null;

  @ApiProperty({ example: '2027-05-09' }) @Matches(dataCivil) @IsDateString({ strict: true })
  reserva_data_reserva!: string;

  @ApiProperty({ example: '18:00' }) @Matches(horario)
  reserva_horario_inicio!: string;

  @ApiProperty({ example: '20:30' }) @Matches(horario)
  reserva_horario_fim!: string;

  @ApiPropertyOptional({ enum: tipos }) @seInformado() @IsIn(tipos)
  reserva_tipo?: string;

  @ApiPropertyOptional({ enum: [0, 1] }) @seInformado() @numero() @IsIn([0, 1])
  reserva_status?: number;
}

export class AlterarReserva extends PartialType(CriarReserva, { skipNullProperties: false }) {}

export class FiltroReserva extends ListaQuery {
  @ApiPropertyOptional() @seInformado() @numero() @IsInt() @Min(1) @Max(2147483647)
  area_comum_id?: number;

  @ApiPropertyOptional() @seInformado() @numero() @IsInt() @Min(1) @Max(2147483647)
  reserva_morador_id?: number;

  @ApiPropertyOptional({ enum: tipos }) @seInformado() @IsIn(tipos)
  reserva_tipo?: string;

  @ApiPropertyOptional({ enum: [0, 1] }) @seInformado() @numero() @IsIn([0, 1])
  reserva_status?: number;
}
