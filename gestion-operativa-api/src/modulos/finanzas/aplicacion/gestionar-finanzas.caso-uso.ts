import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { FinanzasRepositorio } from '../infraestructura/finanzas.repositorio';
import { ContextoUsuario, UUID } from '@compartido/tipos/comunes';
import {
  CrearCategoriaFinancieraDto,
  CategoriaFinancieraResponseDto,
  CrearCuentaFinancieraDto,
  ActualizarCuentaFinancieraDto,
  CuentaFinancieraResponseDto,
  RegistrarMovimientoFinancieroDto,
  AnularMovimientoFinancieroDto,
  MovimientoFinancieroResponseDto,
  TransferenciaEntreCuentasDto,
  ResumenFinancieroDto,
} from '../presentacion/dtos/finanzas.dtos';
import * as crypto from 'crypto';

@Injectable()
export class GestionarCategoriasFinancierasCasoUso {
  constructor(private readonly repositorio: FinanzasRepositorio) {}

  async listar(orgId: UUID, usrId: UUID, tipo?: 'ingreso' | 'egreso'): Promise<CategoriaFinancieraResponseDto[]> {
    return this.repositorio.listarCategorias({ organizacionId: orgId, usuarioId: usrId }, tipo);
  }

  async crear(orgId: UUID, usrId: UUID, dto: CrearCategoriaFinancieraDto): Promise<CategoriaFinancieraResponseDto> {
    return this.repositorio.crearCategoria({ organizacionId: orgId, usuarioId: usrId }, dto);
  }
}

@Injectable()
export class GestionarCuentasFinancierasCasoUso {
  constructor(private readonly repositorio: FinanzasRepositorio) {}

  async listar(orgId: UUID, usrId: UUID): Promise<CuentaFinancieraResponseDto[]> {
    return this.repositorio.listarCuentas({ organizacionId: orgId, usuarioId: usrId });
  }

  async obtenerPorId(orgId: UUID, usrId: UUID, cuentaId: UUID): Promise<CuentaFinancieraResponseDto> {
    const cuenta = await this.repositorio.obtenerCuentaPorId({ organizacionId: orgId, usuarioId: usrId }, cuentaId);
    if (!cuenta) throw new NotFoundException('Cuenta financiera no encontrada');
    return cuenta;
  }

  async crear(orgId: UUID, usrId: UUID, dto: CrearCuentaFinancieraDto): Promise<CuentaFinancieraResponseDto> {
    return this.repositorio.crearCuenta({ organizacionId: orgId, usuarioId: usrId }, dto);
  }

  async actualizar(orgId: UUID, usrId: UUID, cuentaId: UUID, dto: ActualizarCuentaFinancieraDto): Promise<CuentaFinancieraResponseDto> {
    return this.repositorio.actualizarCuenta({ organizacionId: orgId, usuarioId: usrId }, cuentaId, dto);
  }
}

@Injectable()
export class GestionarMovimientosFinancierosCasoUso {
  constructor(private readonly repositorio: FinanzasRepositorio) {}

  async registrar(
    orgId: UUID,
    usrId: UUID,
    dto: RegistrarMovimientoFinancieroDto,
  ): Promise<MovimientoFinancieroResponseDto> {
    // Validar facturación y RUC
    if (dto.estadoFacturacion === 'facturado') {
      if (!dto.tipoComprobante || !dto.serieComprobante || !dto.numeroComprobante || !dto.rucEmisor) {
        throw new BadRequestException('Para comprobantes facturados es obligatorio indicar tipo, serie, número y RUC del emisor (11 dígitos)');
      }
      if (!/^[0-9]{11}$/.test(dto.rucEmisor)) {
        throw new BadRequestException('El RUC del emisor debe tener exactamente 11 dígitos numéricos');
      }
    }

    return this.repositorio.registrarMovimiento({ organizacionId: orgId, usuarioId: usrId }, dto);
  }

  async anular(
    orgId: UUID,
    usrId: UUID,
    movimientoId: UUID,
    dto: AnularMovimientoFinancieroDto,
  ): Promise<MovimientoFinancieroResponseDto> {
    if (!dto.motivoAnulacion || !dto.motivoAnulacion.trim()) {
      throw new BadRequestException('Se requiere un motivo explícito para la anulación del movimiento');
    }
    return this.repositorio.anularMovimiento({ organizacionId: orgId, usuarioId: usrId }, movimientoId, dto);
  }

  async listar(
    orgId: UUID,
    usrId: UUID,
    filtros?: {
      cuentaId?: string;
      categoriaId?: string;
      tipo?: string;
      estado?: string;
      fechaInicio?: string;
      fechaFin?: string;
    },
  ): Promise<MovimientoFinancieroResponseDto[]> {
    return this.repositorio.listarMovimientos({ organizacionId: orgId, usuarioId: usrId }, filtros);
  }

  async obtenerPorId(orgId: UUID, usrId: UUID, movimientoId: UUID): Promise<MovimientoFinancieroResponseDto> {
    const mov = await this.repositorio.obtenerMovimientoPorId({ organizacionId: orgId, usuarioId: usrId }, movimientoId);
    if (!mov) throw new NotFoundException('Movimiento financiero no encontrado');
    return mov;
  }

  async transferirEntreCuentas(
    orgId: UUID,
    usrId: UUID,
    dto: TransferenciaEntreCuentasDto,
  ): Promise<{ egreso: MovimientoFinancieroResponseDto; ingreso: MovimientoFinancieroResponseDto }> {
    if (dto.cuentaOrigenId === dto.cuentaDestinoId) {
      throw new BadRequestException('La cuenta de origen y destino deben ser distintas');
    }
    if (dto.importe <= 0) {
      throw new BadRequestException('El importe a transferir debe ser mayor a 0');
    }

    // Verificar saldo disponible en cuenta origen
    const cuentaOrigen = await this.repositorio.obtenerCuentaPorId({ organizacionId: orgId, usuarioId: usrId }, dto.cuentaOrigenId);
    if (!cuentaOrigen) throw new NotFoundException('Cuenta origen no encontrada');
    if (cuentaOrigen.saldoActual < dto.importe) {
      throw new BadRequestException(`Saldo insuficiente en cuenta origen (${cuentaOrigen.saldoActual.toFixed(2)} PEN)`);
    }

    const cuentaDestino = await this.repositorio.obtenerCuentaPorId({ organizacionId: orgId, usuarioId: usrId }, dto.cuentaDestinoId);
    if (!cuentaDestino) throw new NotFoundException('Cuenta destino no encontrada');

    // Generar claves de idempotencia vinculadas
    const claveEgreso = crypto.randomUUID();
    const claveIngreso = crypto.randomUUID();

    const egreso = await this.repositorio.registrarMovimiento({ organizacionId: orgId, usuarioId: usrId }, {
      cuentaId: dto.cuentaOrigenId,
      categoriaId: dto.categoriaEgresoId,
      tipo: 'egreso',
      importe: dto.importe,
      fechaMovimiento: dto.fechaMovimiento,
      descripcion: `Transferencia a ${cuentaDestino.nombre}: ${dto.descripcion}`,
      estadoFacturacion: 'no_facturado',
      contraparte: cuentaDestino.nombre,
      claveIdempotencia: claveEgreso,
    });

    const ingreso = await this.repositorio.registrarMovimiento({ organizacionId: orgId, usuarioId: usrId }, {
      cuentaId: dto.cuentaDestinoId,
      categoriaId: dto.categoriaIngresoId,
      tipo: 'ingreso',
      importe: dto.importe,
      fechaMovimiento: dto.fechaMovimiento,
      descripcion: `Transferencia recibida de ${cuentaOrigen.nombre}: ${dto.descripcion}`,
      estadoFacturacion: 'no_facturado',
      contraparte: cuentaOrigen.nombre,
      claveIdempotencia: claveIngreso,
    });

    return { egreso, ingreso };
  }
}

@Injectable()
export class ConsultarBalanceFinancieroCasoUso {
  constructor(private readonly repositorio: FinanzasRepositorio) {}

  async obtenerResumen(orgId: UUID, usrId: UUID): Promise<ResumenFinancieroDto> {
    return this.repositorio.obtenerResumenFinanciero({ organizacionId: orgId, usuarioId: usrId });
  }
}
