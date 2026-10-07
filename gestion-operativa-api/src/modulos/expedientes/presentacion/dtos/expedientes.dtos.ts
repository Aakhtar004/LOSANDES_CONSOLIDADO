import {
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  IsDateString,
  IsIn,
  IsInt,
  Min,
} from 'class-validator';

export class CrearExpedienteDto {
  @IsNotEmpty({ message: 'El número de expediente es obligatorio' })
  @IsString()
  numeroExpediente!: string;

  @IsNotEmpty({ message: 'La autoridad aduanera es obligatoria' })
  @IsString()
  autoridad!: string;

  @IsNotEmpty({ message: 'La fecha de apertura es obligatoria' })
  @IsDateString({}, { message: 'Fecha de apertura no válida' })
  fechaApertura!: string;

  @IsNotEmpty({ message: 'El resumen o asunto es obligatorio' })
  @IsString()
  resumen!: string;

  @IsOptional()
  @IsUUID('4', { message: 'El ID de responsable debe ser UUID' })
  usuarioResponsableId?: string;
}

export class ActualizarEstadoExpedienteDto {
  @IsNotEmpty({ message: 'El nuevo estado es obligatorio' })
  @IsIn(['abierto', 'en_revision', 'liberado', 'cerrado'], {
    message: 'Estado no válido (abierto, en_revision, liberado, cerrado)',
  })
  estado!: 'abierto' | 'en_revision' | 'liberado' | 'cerrado';

  @IsOptional()
  @IsString()
  motivoCambio?: string;
}

export class RegistrarActuacionDto {
  @IsNotEmpty({ message: 'El tipo de actuación es obligatorio' })
  @IsString()
  tipoActuacion!: string;

  @IsNotEmpty({ message: 'La descripción de la actuación es obligatoria' })
  @IsString()
  descripcion!: string;

  @IsOptional()
  @IsDateString({}, { message: 'Fecha de operación no válida' })
  fechaOperacion?: string;
}

export class VincularBloqueoInventarioDto {
  @IsNotEmpty({ message: 'El ID de bloqueo de inventario es obligatorio' })
  @IsUUID('4', { message: 'El ID de bloqueo debe ser UUID' })
  bloqueoId!: string;
}

export class VincularDocumentoDto {
  @IsNotEmpty({ message: 'El ID de documento es obligatorio' })
  @IsUUID('4', { message: 'El ID de documento debe ser UUID' })
  documentoId!: string;
}

export class CrearPlazoExpedienteDto {
  @IsNotEmpty({ message: 'El título del plazo es obligatorio' })
  @IsString()
  titulo!: string;

  @IsNotEmpty({ message: 'La fecha límite es obligatoria' })
  @IsDateString({}, { message: 'Fecha límite no válida' })
  fechaLimite!: string;

  @IsNotEmpty({ message: 'Los minutos de anticipación para alerta son obligatorios' })
  @IsInt()
  @Min(0, { message: 'Los minutos de anticipación no pueden ser negativos' })
  anticipacionAlertaMinutos!: number;

  @IsOptional()
  @IsUUID('4', { message: 'El ID del usuario asignado debe ser UUID' })
  usuarioAsignadoId?: string;
}

export class CumplirPlazoDto {
  @IsOptional()
  @IsDateString({}, { message: 'Fecha de cumplimiento no válida' })
  fechaCumplimiento?: string;
}
