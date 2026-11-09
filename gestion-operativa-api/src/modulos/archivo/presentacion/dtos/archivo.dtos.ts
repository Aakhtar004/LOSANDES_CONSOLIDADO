import {
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  IsDateString,
  IsIn,
  ValidateIf,
  IsInt,
  Min,
  Max,
  IsNumber,
  IsArray,
  IsBoolean,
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

export class ProcesarPdfIngresoDto {
  @IsNotEmpty({ message: 'El nombre del archivo PDF es obligatorio' })
  @IsString()
  nombreArchivo!: string;

  @IsNotEmpty({ message: 'El contenido del archivo PDF en Base64 es obligatorio' })
  @IsString()
  archivoBase64!: string;

  @IsOptional()
  @IsString()
  tipoMime?: string;

  @IsOptional()
  @IsIn(['local', 'ia'], { message: 'El modo de extracción debe ser local o ia' })
  modoExtraccion?: 'local' | 'ia';

  @IsOptional()
  @IsIn(['google', 'openai', 'anthropic'])
  proveedorIa?: 'google' | 'openai' | 'anthropic';

  @IsOptional()
  @IsString()
  modeloIa?: string;

  @IsOptional()
  @IsBoolean()
  consentimientoIaExpreso?: boolean;
}

export class CrearExpedienteDocumentalDto {
  @IsNotEmpty({ message: 'El tipo de movimiento es obligatorio' })
  @IsIn(['ingreso', 'salida'], { message: 'Tipo de movimiento debe ser ingreso o salida' })
  tipoMovimiento!: 'ingreso' | 'salida';

  @IsNotEmpty({ message: 'El número de documento es obligatorio' })
  @IsString()
  numeroDocumento!: string;

  @IsOptional()
  @IsString()
  numeroIngresoOperativo?: string;

  @IsOptional()
  @IsString()
  numeroManifiesto?: string;

  @IsNotEmpty({ message: 'El año es obligatorio' })
  @IsInt({ message: 'El año debe ser un número entero' })
  @Min(1980, { message: 'El año no puede ser anterior a 1980' })
  @Max(2100, { message: 'El año no es válido' })
  anio!: number;

  @IsOptional()
  @IsUUID('4', { message: 'El ID de cliente debe ser UUID' })
  clienteId?: string;

  @IsNotEmpty({ message: 'El nombre del cliente o empresa es obligatorio' })
  @IsString()
  clienteNombre!: string;

  @IsOptional()
  @IsString()
  clienteRuc?: string;

  @IsNotEmpty({ message: 'La procedencia es obligatoria' })
  @IsString()
  procedencia!: string;

  @IsNotEmpty({ message: 'El lugar es obligatorio' })
  @IsString()
  lugar!: string;

  @IsOptional()
  @IsString()
  viaTransporte?: string;

  @IsOptional()
  @IsString()
  tipoDocumentoTransporte?: string;

  @IsOptional()
  @IsString()
  numeroDocumentoTransporte?: string;

  @IsOptional()
  @IsString()
  formaEnvio?: string;

  @IsOptional()
  @IsString()
  empresaTransportista?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  placasTransporte?: string[];

  @IsOptional()
  @IsString()
  depositoFrancoRazonSocial?: string;

  @IsOptional()
  @IsString()
  depositoFrancoDireccion?: string;

  @IsOptional()
  @IsNumber()
  valorFobTotal?: number | null;

  @IsOptional()
  @IsNumber()
  valorSeguro?: number | null;

  @IsOptional()
  @IsNumber()
  valorFlete?: number | null;

  @IsOptional()
  @IsNumber()
  valorCifTotal?: number | null;

  @IsOptional()
  @IsString()
  descripcionGeneralMercancia?: string;

  @IsOptional()
  @IsIn(['manual', 'pdf_asistido', 'pdf_ia_asistido', 'sincronizado_m03'])
  origenRegistro?: 'manual' | 'pdf_asistido' | 'pdf_ia_asistido' | 'sincronizado_m03';

  @IsOptional()
  @ValidateIf((o) => o.procesamientoPdfId !== null && o.procesamientoPdfId !== undefined && o.procesamientoPdfId !== '')
  @IsUUID('4')
  procesamientoPdfId?: string;

  @IsOptional()
  @IsUUID('4', { message: 'El ID de almacén debe ser UUID' })
  almacenId?: string;

  @IsOptional()
  @IsUUID('4', { message: 'El ID de movimiento operativo debe ser UUID' })
  movimientoOperativoId?: string;

  @IsNotEmpty({ message: 'La fecha del documento es obligatoria' })
  @IsDateString({}, { message: 'Fecha de documento no válida' })
  fechaDocumento!: string;

  @IsOptional()
  @ValidateIf((o) => o.fechaIngresoDeposito !== null && o.fechaIngresoDeposito !== undefined && o.fechaIngresoDeposito !== '')
  @IsDateString({}, { message: 'Fecha de ingreso al depósito no válida' })
  fechaIngresoDeposito?: string | null;

  @IsNotEmpty({ message: 'El número de parte es obligatorio' })
  @IsInt({ message: 'El número de parte debe ser un número entero' })
  @Min(1, { message: 'El número de parte debe ser como mínimo 1' })
  numeroParte!: number;

  @IsNotEmpty({ message: 'El total de partes es obligatorio' })
  @IsInt({ message: 'El total de partes debe ser un número entero' })
  @Min(1, { message: 'El total de partes debe ser como mínimo 1' })
  totalPartes!: number;

  @IsNotEmpty({ message: 'El estado de la documentación es obligatorio' })
  @IsIn(['archivado_fisico', 'pendiente', 'traspaso'], { message: 'Estado documental no válido' })
  estado!: 'archivado_fisico' | 'pendiente' | 'traspaso';

  @IsOptional()
  @IsString()
  motivoPendiente?: string;

  @IsOptional()
  @IsString()
  ubicacionFisica?: string;

  @IsOptional()
  @IsDateString({}, { message: 'Fecha de archivo físico no válida' })
  fechaArchivoFisico?: string;

  @IsOptional()
  @IsString()
  observaciones?: string;

  // Adjunto PDF opcional en el mismo registro
  @IsOptional()
  @IsString()
  nombreArchivoAdjunto?: string;

  @IsOptional()
  @IsString()
  archivoBase64?: string;
}

export class ActualizarExpedienteDocumentalDto {
  @IsOptional()
  @IsIn(['ingreso', 'salida'])
  tipoMovimiento?: 'ingreso' | 'salida';

  @IsOptional()
  @IsString()
  numeroDocumento?: string;

  @IsOptional()
  @IsString()
  numeroIngresoOperativo?: string | null;

  @IsOptional()
  @IsString()
  numeroManifiesto?: string | null;

  @IsOptional()
  @IsInt()
  @Min(1980)
  @Max(2100)
  anio?: number;

  @IsOptional()
  @ValidateIf((o) => o.clienteId !== null && o.clienteId !== undefined && o.clienteId !== '')
  @IsUUID('4')
  clienteId?: string | null;

  @IsOptional()
  @IsString()
  clienteNombre?: string;

  @IsOptional()
  @IsString()
  clienteRuc?: string | null;

  @IsOptional()
  @IsString()
  procedencia?: string;

  @IsOptional()
  @IsString()
  lugar?: string;

  @IsOptional()
  @IsString()
  viaTransporte?: string | null;

  @IsOptional()
  @IsString()
  tipoDocumentoTransporte?: string | null;

  @IsOptional()
  @IsString()
  numeroDocumentoTransporte?: string | null;

  @IsOptional()
  @IsString()
  formaEnvio?: string | null;

  @IsOptional()
  @IsString()
  empresaTransportista?: string | null;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  placasTransporte?: string[];

  @IsOptional()
  @IsString()
  depositoFrancoRazonSocial?: string | null;

  @IsOptional()
  @IsString()
  depositoFrancoDireccion?: string | null;

  @IsOptional()
  @ValidateIf((o) => o.valorFobTotal !== null && o.valorFobTotal !== undefined)
  @IsNumber()
  valorFobTotal?: number | null;

  @IsOptional()
  @ValidateIf((o) => o.valorSeguro !== null && o.valorSeguro !== undefined)
  @IsNumber()
  valorSeguro?: number | null;

  @IsOptional()
  @ValidateIf((o) => o.valorFlete !== null && o.valorFlete !== undefined)
  @IsNumber()
  valorFlete?: number | null;

  @IsOptional()
  @ValidateIf((o) => o.valorCifTotal !== null && o.valorCifTotal !== undefined)
  @IsNumber()
  valorCifTotal?: number | null;

  @IsOptional()
  @IsString()
  descripcionGeneralMercancia?: string | null;

  @IsOptional()
  @ValidateIf((o) => o.almacenId !== null && o.almacenId !== undefined && o.almacenId !== '')
  @IsUUID('4')
  almacenId?: string | null;

  @IsOptional()
  @IsDateString()
  fechaDocumento?: string;

  @IsOptional()
  @ValidateIf((o) => o.fechaIngresoDeposito !== null && o.fechaIngresoDeposito !== undefined && o.fechaIngresoDeposito !== '')
  @IsDateString()
  fechaIngresoDeposito?: string | null;

  @IsOptional()
  @IsInt()
  @Min(1)
  numeroParte?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  totalPartes?: number;

  @IsOptional()
  @IsIn(['archivado_fisico', 'pendiente', 'traspaso'])
  estado?: 'archivado_fisico' | 'pendiente' | 'traspaso';

  @IsOptional()
  @IsString()
  motivoPendiente?: string;

  @IsOptional()
  @IsString()
  ubicacionFisica?: string;

  @IsOptional()
  @IsDateString()
  fechaArchivoFisico?: string;

  @IsOptional()
  @IsString()
  observaciones?: string;

  @IsNotEmpty({ message: 'El número de versión es obligatorio para control de concurrencia' })
  versionFila!: number;
}

export class EliminarExpedienteDocumentalDto {
  @IsNotEmpty({ message: 'El motivo de eliminación es obligatorio' })
  @IsString()
  motivoEliminacion!: string;
}

export class AdjuntarDocumentoPdfDto {
  @IsNotEmpty({ message: 'El nombre del archivo es obligatorio' })
  @IsString()
  nombreArchivo!: string;

  @IsNotEmpty({ message: 'El contenido en Base64 es obligatorio' })
  @IsString()
  archivoBase64!: string;

  @IsOptional()
  @IsString()
  tipoMime?: string;
}


export class AdjuntarDocumentoSalidaDto {
  @IsNotEmpty({ message: 'El nombre del archivo es obligatorio' })
  @IsString()
  nombreArchivo!: string;

  @IsNotEmpty({ message: 'El contenido en Base64 es obligatorio' })
  @IsString()
  archivoBase64!: string;

  @IsOptional()
  @IsString()
  tipoMime?: string;

  @IsOptional()
  @IsString()
  numeroDocumentoSalida?: string;

  @IsOptional()
  @IsDateString({}, { message: 'Fecha de documento de salida no válida' })
  fechaDocumentoSalida?: string;

  @IsOptional()
  @IsString()
  observaciones?: string;
}
