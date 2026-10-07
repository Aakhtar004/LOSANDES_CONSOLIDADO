import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsNumber,
  IsUUID,
  IsEnum,
  Min,
  IsDateString,
} from 'class-validator';
import { Type } from 'class-transformer';

export class CrearCategoriaGastoDto {
  @IsString()
  @IsNotEmpty()
  nombre!: string;

  @IsUUID('4')
  @IsOptional()
  categoriaFinancieraId?: string;
}

export class CrearGastoUsuarioDto {
  @IsUUID('4')
  @IsNotEmpty()
  categoriaId!: string;

  @IsDateString()
  @IsNotEmpty()
  fechaGasto!: string;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  @Type(() => Number)
  importe!: number;

  @IsString()
  @IsNotEmpty()
  descripcion!: string;

  @IsUUID('4')
  @IsOptional()
  comprobanteDocumentoId?: string;
}

export class ActualizarGastoUsuarioDto {
  @IsUUID('4')
  @IsOptional()
  categoriaId?: string;

  @IsDateString()
  @IsOptional()
  fechaGasto?: string;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  @IsOptional()
  @Type(() => Number)
  importe?: number;

  @IsString()
  @IsOptional()
  descripcion?: string;

  @IsUUID('4')
  @IsOptional()
  comprobanteDocumentoId?: string;
}

export class DecisionGastoDto {
  @IsString()
  @IsOptional()
  motivo?: string;
}

export class ContabilizarGastoDto {
  @IsUUID('4')
  @IsNotEmpty()
  cuentaFinancieraId!: string;

  @IsString()
  @IsOptional()
  motivo?: string;
}

export class FiltroGastosDto {
  @IsEnum(['borrador', 'enviado', 'aprobado', 'rechazado', 'contabilizado'])
  @IsOptional()
  estado?: 'borrador' | 'enviado' | 'aprobado' | 'rechazado' | 'contabilizado';

  @IsUUID('4')
  @IsOptional()
  usuarioId?: string;

  @IsUUID('4')
  @IsOptional()
  categoriaId?: string;

  @IsDateString()
  @IsOptional()
  fechaInicio?: string;

  @IsDateString()
  @IsOptional()
  fechaFin?: string;

  @IsNumber()
  @IsOptional()
  @Type(() => Number)
  limite?: number = 50;

  @IsNumber()
  @IsOptional()
  @Type(() => Number)
  desplazamiento?: number = 0;
}
