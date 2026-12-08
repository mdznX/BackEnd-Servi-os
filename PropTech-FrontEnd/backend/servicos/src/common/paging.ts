import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

// O frontend pede até 500 itens para montar listas de seleção.
const MAX_PAGE_SIZE = 500;
const MAX_PAGE = Math.floor(2_147_483_647 / MAX_PAGE_SIZE) + 1;

export class ListaQuery {
  @ApiPropertyOptional({ default: 1, minimum: 1, maximum: MAX_PAGE })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_PAGE)
  page?: number;

  @ApiPropertyOptional({ default: 10, minimum: 1, maximum: MAX_PAGE_SIZE })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_PAGE_SIZE)
  pageSize?: number;

  @ApiPropertyOptional({ description: 'Texto para busca.', maxLength: 200 })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  busca?: string;
}

export function limites(query: ListaQuery) {
  const take = query.pageSize ?? 10;
  return { skip: ((query.page ?? 1) - 1) * take, take };
}

export function paginar<T>(query: ListaQuery, total: number, data: T[]) {
  const pageSize = limites(query).take;
  return {
    data,
    total,
    page: query.page ?? 1,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}
