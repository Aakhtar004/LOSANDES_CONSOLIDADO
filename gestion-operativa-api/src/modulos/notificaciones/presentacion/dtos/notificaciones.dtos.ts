import { IsOptional, IsString, IsBoolean, IsInt, Min, Max } from 'class-validator';
import { Type } from 'class-transformer';

export class ConsultarNotificacionesDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  pagina?: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limite?: number = 15;

  @IsOptional()
  @IsString()
  modulo?: string;

  @IsOptional()
  @IsString()
  severidad?: string;

  @IsOptional()
  @Type(() => Boolean)
  @IsBoolean()
  soloNoLeidas?: boolean;

  @IsOptional()
  @Type(() => Boolean)
  @IsBoolean()
  incluirArchivadas?: boolean = false;
}

export class ActualizarLecturaDto {
  @IsBoolean()
  estaLeida: boolean;
}

export class ActualizarArchivoDto {
  @IsBoolean()
  estaArchivada: boolean;
}

export class MarcarTodasLeidasDto {
  @IsOptional()
  @IsString()
  fechaCorte?: string;
}
