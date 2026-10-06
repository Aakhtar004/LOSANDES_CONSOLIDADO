import { IsOptional, IsString, IsInt, Min, Max } from 'class-validator';
import { Type } from 'class-transformer';

export class ConsultarAuditoriaDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  pagina?: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limite?: number = 20;

  @IsOptional()
  @IsString()
  modulo?: string;

  @IsOptional()
  @IsString()
  entidadTipo?: string;

  @IsOptional()
  @IsString()
  accion?: string;

  @IsOptional()
  @IsString()
  resultado?: string;

  @IsOptional()
  @IsString()
  fechaDesde?: string;

  @IsOptional()
  @IsString()
  fechaHasta?: string;

  @IsOptional()
  @IsString()
  busqueda?: string;
}

export class ExportarAuditoriaDto extends ConsultarAuditoriaDto {
  @IsOptional()
  @IsString()
  formato?: 'csv' | 'json' = 'csv';
}
