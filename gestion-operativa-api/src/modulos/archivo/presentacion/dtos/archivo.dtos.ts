import {
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  IsDateString,
  IsIn,
} from 'class-validator';

export class CrearUbicacionArchivoDto {
  @IsNotEmpty({ message: 'El código de ubicación es obligatorio' })
  @IsString()
  codigo!: string;

  @IsNotEmpty({ message: 'La descripción de la ubicación es obligatoria' })
  @IsString()
  descripcion!: string;
}

export class CrearRegistroArchivoDto {
  @IsNotEmpty({ message: 'El código del expediente físico es obligatorio' })
  @IsString()
  codigo!: string;

  @IsNotEmpty({ message: 'El título del expediente o carpeta es obligatorio' })
  @IsString()
  titulo!: string;

  @IsNotEmpty({ message: 'La clasificación documental es obligatoria' })
  @IsString()
  clasificacion!: string;

  @IsNotEmpty({ message: 'La fecha del documento es obligatoria' })
  @IsDateString({}, { message: 'Fecha del documento no válida' })
  fechaDocumento!: string;

  @IsOptional()
  @IsUUID('4', { message: 'El ID de ubicación física debe ser UUID' })
  ubicacionFisicaId?: string;

  @IsOptional()
  @IsDateString({}, { message: 'Fecha de retención/conservación no válida' })
  conservarHasta?: string;
}

export class RegistrarPrestamoDto {
  @IsNotEmpty({ message: 'El nombre del prestatario es obligatorio' })
  @IsString()
  nombrePrestatario!: string;

  @IsOptional()
  @IsUUID('4', { message: 'El ID del usuario prestatario debe ser UUID' })
  usuarioPrestatarioId?: string;

  @IsNotEmpty({ message: 'La fecha límite de devolución es obligatoria' })
  @IsDateString({}, { message: 'Fecha límite de devolución no válida' })
  fechaLimite!: string;

  @IsNotEmpty({ message: 'La finalidad del préstamo es obligatoria' })
  @IsString()
  finalidad!: string;
}

export class RegistrarDevolucionDto {
  @IsOptional()
  @IsString()
  observaciones?: string;
}

export class RegistrarTrasladoDto {
  @IsNotEmpty({ message: 'La nueva ubicación de destino es obligatoria' })
  @IsUUID('4', { message: 'El ID de ubicación destino debe ser UUID' })
  ubicacionDestinoId!: string;

  @IsNotEmpty({ message: 'La finalidad del traslado es obligatoria' })
  @IsString()
  finalidad!: string;
}

export class VincularDocumentoDigitalDto {
  @IsNotEmpty({ message: 'El ID de documento digital es obligatorio' })
  @IsUUID('4', { message: 'El ID de documento debe ser UUID' })
  documentoId!: string;
}
