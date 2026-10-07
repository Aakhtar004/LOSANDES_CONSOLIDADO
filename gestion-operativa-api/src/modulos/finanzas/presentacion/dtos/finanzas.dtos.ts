import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsUUID,
  IsNumber,
  IsBoolean,
  IsIn,
  IsDateString,
  Min,
  Matches,
} from 'class-validator';

// --- CATEGORÍAS FINANCIERAS ---
export class CrearCategoriaFinancieraDto {
  @IsString()
  @IsNotEmpty()
  nombre!: string;

  @IsString()
  @IsIn(['ingreso', 'egreso'])
  tipo!: 'ingreso' | 'egreso';
}

export class CategoriaFinancieraResponseDto {
  id!: string;
  nombre!: string;
  tipo!: 'ingreso' | 'egreso';
  fechaCreacion!: Date;
  versionFila!: number;
}

// --- CUENTAS FINANCIERAS ---
export class CrearCuentaFinancieraDto {
  @IsString()
  @IsNotEmpty()
  nombre!: string;

  @IsString()
  @IsOptional()
  moneda?: string = 'PEN';
}

export class ActualizarCuentaFinancieraDto {
  @IsString()
  @IsOptional()
  nombre?: string;

  @IsBoolean()
  @IsOptional()
  estaActivo?: boolean;
}

export class CuentaFinancieraResponseDto {
  id!: string;
  nombre!: string;
  moneda!: string;
  saldoActual!: number;
  totalIngresos!: number;
  totalEgresos!: number;
  estaActivo!: boolean;
  fechaCreacion!: Date;
  versionFila!: number;
}

// --- MOVIMIENTOS FINANCIEROS ---
export class RegistrarMovimientoFinancieroDto {
  @IsUUID()
  @IsNotEmpty()
  cuentaId!: string;

  @IsUUID()
  @IsNotEmpty()
  categoriaId!: string;

  @IsString()
  @IsIn(['ingreso', 'egreso'])
  tipo!: 'ingreso' | 'egreso';

  @IsNumber()
  @Min(0.01)
  importe!: number;

  @IsDateString()
  @IsNotEmpty()
  fechaMovimiento!: string;

  @IsString()
  @IsNotEmpty()
  descripcion!: string;

  @IsString()
  @IsIn(['no_facturado', 'facturado'])
  @IsOptional()
  estadoFacturacion?: 'no_facturado' | 'facturado' = 'no_facturado';

  @IsString()
  @IsOptional()
  tipoComprobante?: string;

  @IsString()
  @IsOptional()
  serieComprobante?: string;

  @IsString()
  @IsOptional()
  numeroComprobante?: string;

  @IsString()
  @IsOptional()
  @Matches(/^[0-9]{11}$/, { message: 'El RUC del emisor debe tener exactamente 11 dígitos numéricos' })
  rucEmisor?: string;

  @IsString()
  @IsOptional()
  contraparte?: string;

  @IsUUID()
  @IsOptional()
  documentoId?: string;

  @IsUUID()
  @IsNotEmpty()
  claveIdempotencia!: string;
}

export class AnularMovimientoFinancieroDto {
  @IsString()
  @IsNotEmpty()
  motivoAnulacion!: string;
}

export class MovimientoFinancieroResponseDto {
  id!: string;
  cuentaId!: string;
  cuentaNombre?: string;
  categoriaId!: string;
  categoriaNombre?: string;
  tipo!: 'ingreso' | 'egreso';
  importe!: number;
  moneda!: string;
  fechaMovimiento!: string;
  descripcion!: string;
  estadoFacturacion!: 'no_facturado' | 'facturado';
  tipoComprobante?: string | null;
  serieComprobante?: string | null;
  numeroComprobante?: string | null;
  rucEmisor?: string | null;
  contraparte?: string | null;
  documentoId?: string | null;
  claveIdempotencia!: string;
  estado!: 'contabilizado' | 'anulado';
  motivoAnulacion?: string | null;
  usuarioAnulacionId?: string | null;
  usuarioAnulacionNombre?: string | null;
  fechaAnulacion?: Date | null;
  fechaCreacion!: Date;
  usuarioCreacionId!: string;
  usuarioCreacionNombre?: string;
  versionFila!: number;
}

// --- TRANSFERENCIAS ENTRE CUENTAS ---
export class TransferenciaEntreCuentasDto {
  @IsUUID()
  @IsNotEmpty()
  cuentaOrigenId!: string;

  @IsUUID()
  @IsNotEmpty()
  cuentaDestinoId!: string;

  @IsUUID()
  @IsNotEmpty()
  categoriaEgresoId!: string;

  @IsUUID()
  @IsNotEmpty()
  categoriaIngresoId!: string;

  @IsNumber()
  @Min(0.01)
  importe!: number;

  @IsDateString()
  @IsNotEmpty()
  fechaMovimiento!: string;

  @IsString()
  @IsNotEmpty()
  descripcion!: string;
}

// --- RESUMEN Y BALANCE FINANCIERO ---
export class ResumenFinancieroDto {
  saldoTotalPEN!: number;
  totalIngresosMesPEN!: number;
  totalEgresosMesPEN!: number;
  resultadoNetoMesPEN!: number;
  cuentas!: CuentaFinancieraResponseDto[];
}
