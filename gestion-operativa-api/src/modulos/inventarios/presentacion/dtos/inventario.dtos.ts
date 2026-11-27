import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsUUID,
  IsInt,
  Min,
  Max,
  IsNumber,
  IsBoolean,
  IsIn,
  IsDateString,
  ValidateNested,
  IsArray,
  ArrayNotEmpty,
} from 'class-validator';
import { Type } from 'class-transformer';

// --- CATEGORÍAS ---
export class CrearCategoriaDto {
  @IsString()
  @IsNotEmpty()
  nombre!: string;
}

export class CategoriaResponseDto {
  id!: string;
  nombre!: string;
  fechaCreacion!: Date;
  versionFila!: number;
}

// --- UNIDADES DE MEDIDA ---
export class CrearUnidadMedidaDto {
  @IsString()
  @IsNotEmpty()
  codigo!: string;

  @IsString()
  @IsNotEmpty()
  nombre!: string;

  @IsInt()
  @Min(0)
  @Max(6)
  decimalesPermitidos!: number;
}

export class UnidadMedidaResponseDto {
  id!: string;
  codigo!: string;
  nombre!: string;
  decimalesPermitidos!: number;
  fechaCreacion!: Date;
  versionFila!: number;
}

// --- PROPIETARIOS DE MERCANCÍA ---
export class CrearPropietarioDto {
  @IsString()
  @IsNotEmpty()
  nombre!: string;

  @IsString()
  @IsOptional()
  tipoDocumento?: string;

  @IsString()
  @IsOptional()
  numeroDocumento?: string;
}

export class PropietarioResponseDto {
  id!: string;
  nombre!: string;
  tipoDocumento?: string | null;
  numeroDocumento?: string | null;
  fechaCreacion!: Date;
  versionFila!: number;
}

// --- PRODUCTOS ---
export class CrearProductoDto {
  @IsString()
  @IsNotEmpty()
  codigoProducto!: string;

  @IsString()
  @IsNotEmpty()
  nombre!: string;

  @IsUUID()
  @IsOptional()
  categoriaId?: string;

  @IsUUID()
  @IsNotEmpty()
  unidadMedidaId!: string;

  @IsNumber()
  @IsOptional()
  @Min(0.000001)
  pesoUnitarioKg?: number;

  @IsNumber()
  @IsOptional()
  @Min(0.000001)
  volumenUnitarioM3?: number;

  @IsBoolean()
  @IsOptional()
  requiereLote?: boolean;

  @IsBoolean()
  @IsOptional()
  requiereSerie?: boolean;
}

export class ActualizarProductoDto {
  @IsString()
  @IsOptional()
  nombre?: string;

  @IsUUID()
  @IsOptional()
  categoriaId?: string;

  @IsUUID()
  @IsOptional()
  unidadMedidaId?: string;

  @IsNumber()
  @IsOptional()
  @Min(0.000001)
  pesoUnitarioKg?: number;

  @IsNumber()
  @IsOptional()
  @Min(0.000001)
  volumenUnitarioM3?: number;

  @IsBoolean()
  @IsOptional()
  requiereLote?: boolean;

  @IsBoolean()
  @IsOptional()
  requiereSerie?: boolean;

  @IsBoolean()
  @IsOptional()
  estaActivo?: boolean;
}

export class ProductoResponseDto {
  id!: string;
  codigoProducto!: string;
  nombre!: string;
  categoriaId?: string | null;
  categoriaNombre?: string | null;
  unidadMedidaId!: string;
  unidadMedidaCodigo!: string;
  unidadMedidaNombre!: string;
  decimalesPermitidos!: number;
  pesoUnitarioKg?: number | null;
  volumenUnitarioM3?: number | null;
  requiereLote!: boolean;
  requiereSerie!: boolean;
  estaActivo!: boolean;
  fechaCreacion!: Date;
  versionFila!: number;
}

// --- PARTIDAS DE MERCANCÍA ---
export class CrearPartidaDto {
  @IsUUID()
  @IsNotEmpty()
  productoId!: string;

  @IsUUID()
  @IsOptional()
  propietarioId?: string;

  @IsString()
  @IsOptional()
  numeroLote?: string;

  @IsString()
  @IsOptional()
  numeroSerie?: string;

  @IsDateString()
  @IsOptional()
  fechaVencimiento?: string;
}

export class PartidaResponseDto {
  id!: string;
  productoId!: string;
  codigoProducto!: string;
  nombreProducto!: string;
  propietarioId?: string | null;
  nombrePropietario?: string | null;
  numeroLote?: string | null;
  numeroSerie?: string | null;
  fechaVencimiento?: string | null;
  fechaCreacion!: Date;
  versionFila!: number;
}

// --- MOVIMIENTOS Y ASIENTOS ---
export class RegistrarMovimientoDto {
  @IsString()
  @IsIn(['ingreso', 'salida', 'traslado', 'ajuste'])
  tipo!: 'ingreso' | 'salida' | 'traslado' | 'ajuste';

  @IsUUID()
  @IsNotEmpty()
  partidaMercanciaId!: string;

  @IsNumber()
  @Min(0.000001)
  cantidad!: number;

  @IsUUID()
  @IsOptional()
  ubicacionOrigenId?: string;

  @IsUUID()
  @IsOptional()
  ubicacionDestinoId?: string;

  @IsString()
  @IsNotEmpty()
  motivo!: string;

  @IsUUID()
  @IsNotEmpty()
  claveIdempotencia!: string;

  @IsString()
  @IsOptional()
  referencia?: string;

  @IsUUID()
  @IsOptional()
  documentoId?: string;
}

export class AsientoResponseDto {
  id!: string;
  movimientoId!: string;
  partidaMercanciaId!: string;
  codigoProducto?: string;
  nombreProducto?: string;
  ubicacionId!: string;
  codigoUbicacion?: string;
  almacenNombre?: string;
  cantidad!: number;
  fechaCreacion!: Date;
  versionFila!: number;
}

export class MovimientoResponseDto {
  id!: string;
  tipo!: 'ingreso' | 'salida' | 'traslado' | 'ajuste';
  fechaOperacion!: Date;
  claveIdempotencia!: string;
  motivo!: string;
  referencia?: string | null;
  documentoId?: string | null;
  fechaCreacion!: Date;
  usuarioCreacionId!: string;
  usuarioCreacionNombre?: string;
  versionFila!: number;
  asientos?: AsientoResponseDto[];
}

// --- BLOQUEOS DE INVENTARIO ---
export class RegistrarBloqueoDto {
  @IsUUID()
  @IsNotEmpty()
  partidaMercanciaId!: string;

  @IsUUID()
  @IsNotEmpty()
  ubicacionId!: string;

  @IsNumber()
  @Min(0.000001)
  cantidad!: number;

  @IsString()
  @IsNotEmpty()
  motivo!: string;
}

export class LiberarBloqueoDto {
  @IsString()
  @IsNotEmpty()
  motivoLiberacion!: string;
}

export class BloqueoResponseDto {
  id!: string;
  partidaMercanciaId!: string;
  productoId?: string;
  codigoProducto?: string;
  nombreProducto?: string;
  ubicacionId!: string;
  codigoUbicacion?: string;
  almacenId?: string;
  almacenNombre?: string;
  cantidad!: number;
  motivo!: string;
  fechaLiberacion?: Date | null;
  usuarioLiberacionId?: string | null;
  usuarioLiberacionNombre?: string | null;
  motivoLiberacion?: string | null;
  fechaCreacion!: Date;
  usuarioCreacionId!: string;
  usuarioCreacionNombre?: string;
  versionFila!: number;
  estaActivo!: boolean;
}

// --- DISPONIBILIDAD Y EXISTENCIAS ---
export class DisponibilidadInventarioDto {
  almacenId!: string;
  almacenNombre!: string;
  zonaId!: string;
  zonaCodigo!: string;
  zonaNombre!: string;
  ubicacionId!: string;
  ubicacionCodigo!: string;
  partidaMercanciaId!: string;
  productoId!: string;
  codigoProducto!: string;
  nombreProducto!: string;
  unidadMedidaCodigo!: string;
  propietarioId?: string | null;
  propietarioNombre?: string | null;
  numeroLote?: string | null;
  numeroSerie?: string | null;
  fechaVencimiento?: string | null;
  cantidadTotal!: number;
  cantidadBloqueada!: number;
  cantidadDisponible!: number;
}

// --- INGRESOS DE DEPÓSITO POR CUADRANTES (M03 V05) ---
export class SubceldaAsignadaDto {
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(4)
  subFila?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(4)
  subCol?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(24)
  subIndex?: number;
}

export class CuadranteAsignadoDto {
  @IsNumber()
  fila!: number;

  @IsNumber()
  columna!: number;

  @IsString()
  @IsNotEmpty()
  codigo!: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(33554431)
  mascaraSubceldas?: number;

  @IsOptional()
  @IsIn([10, 50])
  resolucionCm?: number;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SubceldaAsignadaDto)
  subceldas?: SubceldaAsignadaDto[];

  @IsOptional()
  @IsString()
  estado?: string;
}

export class RegistrarIngresoDepositoDto {
  @IsUUID()
  @IsNotEmpty()
  almacenId!: string;

  @IsString()
  @IsOptional()
  nivelEdificioId?: string;

  @IsOptional()
  pisoNumero?: number;

  @IsArray()
  @ArrayNotEmpty({ message: 'Debe especificar al menos un cuadrante de estiba' })
  @ValidateNested({ each: true })
  @Type(() => CuadranteAsignadoDto)
  cuadrantes!: CuadranteAsignadoDto[];

  @IsString()
  @IsNotEmpty()
  producto!: string;

  @IsNumber()
  @Min(0.0001)
  cantidad!: number;

  @IsString()
  @IsOptional()
  unidad?: string;

  @IsString()
  @IsOptional()
  cliente?: string;

  @IsString()
  @IsNotEmpty()
  numeroIngreso!: string;

  @IsString()
  @IsOptional()
  numeroManifiesto?: string;

  @IsString()
  @IsOptional()
  expedienteDocumentalId?: string;

  @IsString()
  @IsOptional()
  zonaId?: string;

  @IsString()
  @IsOptional()
  tipoCarga?: string;

  @IsString()
  @IsOptional()
  color?: string;

  @IsString()
  @IsOptional()
  claveIdempotencia?: string;
}

export class IngresoDepositoResponseDto {
  id!: string;
  movimientoId!: string;
  almacenId!: string;
  nivelEdificioId!: string;
  pisoNumero!: number;
  numeroIngreso!: string;
  numeroManifiesto?: string;
  expedienteDocumentalId?: string;
  producto!: string;
  cantidad!: number;
  saldoDisponible?: number;
  unidad!: string;
  cliente!: string;
  tipoCarga!: string;
  color!: string;
  cuadrantes!: CuadranteAsignadoDto[];
  microceldasActivas?: number;
  superficieOcupadaM2?: number;
  fechaCreacion!: Date;
  usuarioCreacionNombre!: string;
}

export class ReubicarMercanciaDepositoDto {
  @IsUUID()
  @IsNotEmpty()
  movimientoOrigenId!: string;

  @IsUUID()
  @IsNotEmpty()
  almacenDestinoId!: string;

  @IsOptional()
  pisoDestinoNumero?: number;

  @IsOptional()
  @IsString()
  nivelEdificioDestinoId?: string;

  @IsOptional()
  @IsString()
  zonaDestinoId?: string;

  @IsArray()
  @ArrayNotEmpty({ message: 'Debe especificar al menos un cuadrante de destino' })
  @ValidateNested({ each: true })
  @Type(() => CuadranteAsignadoDto)
  cuadrantesDestino!: CuadranteAsignadoDto[];

  @IsOptional()
  @IsNumber()
  @Min(0.0001)
  cantidadReubicar?: number;

  @IsOptional()
  @IsString()
  motivo?: string;

  @IsOptional()
  @IsString()
  claveIdempotencia?: string;
}

export class RegistrarSalidaDepositoDto {
  @IsUUID()
  @IsNotEmpty()
  movimientoOrigenId!: string;

  @IsNumber()
  @Min(0.0001)
  cantidadSalida!: number;

  @IsOptional()
  @IsBoolean()
  liberarTodo?: boolean;

  @IsOptional()
  @IsString()
  numeroSalida?: string;

  @IsOptional()
  @IsString()
  motivo?: string;

  @IsOptional()
  @IsString()
  documentoSalidaId?: string;

  @IsOptional()
  @IsString()
  nombreArchivoSalida?: string;

  @IsOptional()
  @IsString()
  archivoBase64Salida?: string;

  @IsOptional()
  @IsString()
  numeroDocumentoSalida?: string;

  @IsOptional()
  @IsString()
  fechaDocumentoSalida?: string;

  @IsOptional()
  @IsString()
  observacionesDocumentoSalida?: string;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CuadranteAsignadoDto)
  cuadrantesLiberar?: CuadranteAsignadoDto[];

  @IsOptional()
  @IsString()
  claveIdempotencia?: string;
}


// --- UNIFICACIÓN DE INFORMACIÓN GENERAL DE INGRESOS (M03 <-> M06) ---
export class ActualizarInformacionGeneralIngresoDto {
  @IsString()
  @IsOptional()
  numeroDeclaracion?: string;

  @IsString()
  @IsOptional()
  numeroIngreso?: string;

  @IsString()
  @IsOptional()
  numeroManifiesto?: string;

  @IsString()
  @IsOptional()
  cliente?: string;

  @IsString()
  @IsOptional()
  clienteRuc?: string;

  @IsString()
  @IsOptional()
  procedencia?: string;

  @IsString()
  @IsOptional()
  lugarIngreso?: string;

  @IsString()
  @IsOptional()
  viaTransporte?: string;

  @IsString()
  @IsOptional()
  tipoDocumentoTransporte?: string;

  @IsString()
  @IsOptional()
  numeroDocumentoTransporte?: string;

  @IsString()
  @IsOptional()
  formaEnvio?: string;

  @IsString()
  @IsOptional()
  empresaTransportista?: string;

  @IsArray()
  @IsOptional()
  @IsString({ each: true })
  placasTransporte?: string[];

  @IsString()
  @IsOptional()
  fechaRegistro?: string;

  @IsString()
  @IsOptional()
  fechaIngresoDeposito?: string;

  @IsString()
  @IsOptional()
  observacionesGenerales?: string;
}
