import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsNumber,
  IsUUID,
  IsEnum,
  Min,
  IsDateString,
  IsBoolean,
  IsArray,
  ArrayMinSize,
} from 'class-validator';
import { Type } from 'class-transformer';

export class CrearHorarioDto {
  @IsString()
  @IsNotEmpty()
  nombre!: string;

  @IsString()
  @IsOptional()
  zonaHoraria?: string = 'America/Lima';

  @IsString()
  @IsNotEmpty()
  horaInicio!: string; // '08:00:00'

  @IsString()
  @IsNotEmpty()
  horaFin!: string; // '17:00:00'

  @IsBoolean()
  @IsOptional()
  terminaDiaSiguiente?: boolean = false;

  @IsNumber()
  @Min(0)
  @Type(() => Number)
  toleranciaMinutos!: number; // 15

  @IsArray()
  @ArrayMinSize(1)
  @IsNumber({}, { each: true })
  diasSemana!: number[]; // [1, 2, 3, 4, 5, 6] (1=Lunes, 7=Domingo)
}

export class AsignarHorarioDto {
  @IsUUID('4')
  @IsNotEmpty()
  usuarioId!: string;

  @IsUUID('4')
  @IsNotEmpty()
  horarioId!: string;

  @IsDateString()
  @IsNotEmpty()
  fechaInicio!: string;

  @IsDateString()
  @IsOptional()
  fechaFin?: string;
}

export class CrearExcepcionDto {
  @IsUUID('4')
  @IsOptional()
  usuarioId?: string; // null para feriado general

  @IsDateString()
  @IsNotEmpty()
  fechaAplicacion!: string;

  @IsEnum(['feriado', 'permiso', 'justificado', 'dia_laborable'])
  @IsNotEmpty()
  tipo!: 'feriado' | 'permiso' | 'justificado' | 'dia_laborable';

  @IsString()
  @IsNotEmpty()
  motivo!: string;
}

export class RegistrarEntradaDto {
  @IsUUID('4')
  @IsOptional()
  usuarioId?: string; // Por defecto el usuario autenticado

  @IsDateString()
  @IsOptional()
  fechaLaboral?: string;

  @IsEnum(['manual', 'biometrico_mfa'])
  @IsOptional()
  metodo?: 'manual' | 'biometrico_mfa' = 'manual';

  @IsString()
  @IsOptional()
  claveIdempotencia?: string;

  @IsString()
  @IsOptional()
  notas?: string;
}

export class RegistrarSalidaDto {
  @IsUUID('4')
  @IsOptional()
  usuarioId?: string; // Por defecto el usuario autenticado

  @IsEnum(['manual', 'biometrico_mfa'])
  @IsOptional()
  metodo?: 'manual' | 'biometrico_mfa' = 'manual';

  @IsString()
  @IsOptional()
  claveIdempotencia?: string;

  @IsString()
  @IsOptional()
  notas?: string;
}

export class CorregirJornadaDto {
  @IsString()
  @IsNotEmpty()
  motivo!: string;

  @IsDateString()
  @IsOptional()
  nuevaFechaEntrada?: string;

  @IsDateString()
  @IsOptional()
  nuevaFechaSalida?: string;
}

export class FiltroJornadasDto {
  @IsUUID('4')
  @IsOptional()
  usuarioId?: string;

  @IsDateString()
  @IsOptional()
  fechaInicio?: string;

  @IsDateString()
  @IsOptional()
  fechaFin?: string;

  @IsBoolean()
  @IsOptional()
  @Type(() => Boolean)
  soloAbiertas?: boolean;

  @IsNumber()
  @IsOptional()
  @Type(() => Number)
  limite?: number = 50;

  @IsNumber()
  @IsOptional()
  @Type(() => Number)
  desplazamiento?: number = 0;
}
