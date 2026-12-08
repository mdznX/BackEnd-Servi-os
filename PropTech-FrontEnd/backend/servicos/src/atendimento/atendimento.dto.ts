import { applyDecorators } from '@nestjs/common';
import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsIn, IsInt, IsISO8601, IsNotEmpty, IsOptional, IsString, Matches, Max, MaxLength, Min, ValidateIf,
} from 'class-validator';
import { ListaQuery } from '../common/paging';

const TIPOS_OCORRENCIA = ['ABERTA', 'EM_ANDAMENTO', 'FINALIZADA'];
const TIPOS_MANUTENCAO = ['PENDENTE', 'EM_EXECUCAO', 'CONCLUIDA'];

function Texto(limite: number) {
  return applyDecorators(
    Transform(({ value }) => typeof value === 'string' ? value.trim() : value),
    IsString(), IsNotEmpty(), MaxLength(limite),
  );
}

function Inteiro() {
  return applyDecorators(
    Transform(({ value }) => typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value),
    IsInt(), Max(2_147_483_647),
  );
}

function DataCivil() {
  return applyDecorators(Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'Informe a data no formato AAAA-MM-DD.' }), IsISO8601({ strict: true }));
}

// Aceita ausência em PATCH, mas impede que um campo obrigatório no banco receba null.
const SePresente = () => ValidateIf((_obj, value) => value !== undefined);

export class OcorrenciaDto {
  @ApiProperty({ maxLength: 255 }) @Texto(255) ocorrencia_titulo!: string;
  @ApiProperty() @Texto(4000) ocorrencia_descricao!: string;
  @ApiPropertyOptional({ description: 'Obrigatório para síndico. Para morador, a API usa a identidade da sessão.' })
  @SePresente() @Inteiro() @Min(1) ocorrencia_morador_id?: number;
  @ApiPropertyOptional({ type: String, nullable: true }) @IsOptional() @Texto(160) morador_nome?: string | null;
  @ApiPropertyOptional({ enum: TIPOS_OCORRENCIA }) @SePresente() @IsIn(TIPOS_OCORRENCIA) ocorrencia_tipo?: string;
  @ApiPropertyOptional({ enum: [0, 1] }) @SePresente() @Inteiro() @IsIn([0, 1]) ocorrencia_status?: number;
}

export class AlterarOcorrenciaDto extends PartialType(OcorrenciaDto, { skipNullProperties: false }) {}

export class FiltroOcorrencia extends ListaQuery {
  @ApiPropertyOptional() @IsOptional() @Inteiro() @Min(1) ocorrencia_morador_id?: number;
  @ApiPropertyOptional({ enum: TIPOS_OCORRENCIA }) @IsOptional() @IsIn(TIPOS_OCORRENCIA) ocorrencia_tipo?: string;
  @ApiPropertyOptional({ enum: [0, 1] }) @IsOptional() @Inteiro() @IsIn([0, 1]) ocorrencia_status?: number;
}

export class ManutencaoDto {
  @ApiProperty() @Inteiro() @Min(1) ocorrencia_id!: number;
  @ApiProperty() @Texto(1000) manutencao_descricao!: string;
  @ApiProperty() @Texto(255) manutencao_responsavel!: string;
  @ApiProperty({ format: 'date' }) @DataCivil() manutencao_data_solicitacao!: string;
  @ApiPropertyOptional({ type: String, format: 'date', nullable: true }) @IsOptional() @DataCivil() manutencao_data_conclusao?: string | null;
  @ApiPropertyOptional({ enum: TIPOS_MANUTENCAO }) @SePresente() @IsIn(TIPOS_MANUTENCAO) manutencao_tipo?: string;
  @ApiPropertyOptional({ enum: [0, 1] }) @SePresente() @Inteiro() @IsIn([0, 1]) manutencao_status?: number;
}

export class AlterarManutencaoDto extends PartialType(ManutencaoDto, { skipNullProperties: false }) {}

export class FiltroManutencao extends ListaQuery {
  @ApiPropertyOptional() @IsOptional() @Inteiro() @Min(1) ocorrencia_id?: number;
  @ApiPropertyOptional({ enum: TIPOS_MANUTENCAO }) @IsOptional() @IsIn(TIPOS_MANUTENCAO) manutencao_tipo?: string;
  @ApiPropertyOptional({ enum: [0, 1] }) @IsOptional() @Inteiro() @IsIn([0, 1]) manutencao_status?: number;
}

export class AvisoDto {
  @ApiProperty() @Texto(255) avisos_titulo!: string;
  @ApiProperty() @Texto(4000) avisos_mensagem!: string;
  @ApiPropertyOptional({ type: String, format: 'date', nullable: true }) @IsOptional() @DataCivil() avisos_data_expiracao?: string | null;
  @ApiPropertyOptional({ enum: [0, 1] }) @SePresente() @Inteiro() @IsIn([0, 1]) avisos_status?: number;
}

export class AlterarAvisoDto extends PartialType(AvisoDto, { skipNullProperties: false }) {}

export class FiltroAviso extends ListaQuery {
  @ApiPropertyOptional({ enum: [0, 1] }) @IsOptional() @Inteiro() @IsIn([0, 1]) avisos_status?: number;
}
