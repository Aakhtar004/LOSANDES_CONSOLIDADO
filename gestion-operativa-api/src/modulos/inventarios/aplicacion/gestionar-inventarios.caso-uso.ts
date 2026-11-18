import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { InventariosRepositorio } from '../infraestructura/inventarios.repositorio';
import { InteligenciaEspacialService } from '@modulos/almacenes/aplicacion/inteligencia-espacial.service';
import { ContextoUsuario, UUID } from '@compartido/tipos/comunes';
import {
  CrearCategoriaDto,
  CategoriaResponseDto,
  CrearUnidadMedidaDto,
  UnidadMedidaResponseDto,
  CrearPropietarioDto,
  PropietarioResponseDto,
  CrearProductoDto,
  ActualizarProductoDto,
  ProductoResponseDto,
  CrearPartidaDto,
  PartidaResponseDto,
  RegistrarMovimientoDto,
  MovimientoResponseDto,
  RegistrarBloqueoDto,
  LiberarBloqueoDto,
  BloqueoResponseDto,
  DisponibilidadInventarioDto,
  RegistrarIngresoDepositoDto,
  IngresoDepositoResponseDto,
  ReubicarMercanciaDepositoDto,
  RegistrarSalidaDepositoDto,
  ActualizarInformacionGeneralIngresoDto,
} from '../presentacion/dtos/inventario.dtos';

@Injectable()
export class GestionarMaestrosInventarioCasoUso {
  constructor(private readonly repositorio: InventariosRepositorio) {}

  async listarCategorias(orgId: UUID, usrId: UUID): Promise<CategoriaResponseDto[]> {
    return this.repositorio.listarCategorias({ organizacionId: orgId, usuarioId: usrId });
  }

  async crearCategoria(orgId: UUID, usrId: UUID, dto: CrearCategoriaDto): Promise<CategoriaResponseDto> {
    return this.repositorio.crearCategoria({ organizacionId: orgId, usuarioId: usrId }, dto);
  }

  async listarUnidadesMedida(orgId: UUID, usrId: UUID): Promise<UnidadMedidaResponseDto[]> {
    return this.repositorio.listarUnidadesMedida({ organizacionId: orgId, usuarioId: usrId });
  }

  async crearUnidadMedida(orgId: UUID, usrId: UUID, dto: CrearUnidadMedidaDto): Promise<UnidadMedidaResponseDto> {
    return this.repositorio.crearUnidadMedida({ organizacionId: orgId, usuarioId: usrId }, dto);
  }

  async listarPropietarios(orgId: UUID, usrId: UUID): Promise<PropietarioResponseDto[]> {
    return this.repositorio.listarPropietarios({ organizacionId: orgId, usuarioId: usrId });
  }

  async crearPropietario(orgId: UUID, usrId: UUID, dto: CrearPropietarioDto): Promise<PropietarioResponseDto> {
    return this.repositorio.crearPropietario({ organizacionId: orgId, usuarioId: usrId }, dto);
  }

  async listarProductos(orgId: UUID, usrId: UUID): Promise<ProductoResponseDto[]> {
    return this.repositorio.listarProductos({ organizacionId: orgId, usuarioId: usrId });
  }

  async obtenerProductoPorId(orgId: UUID, usrId: UUID, id: UUID): Promise<ProductoResponseDto> {
    const prod = await this.repositorio.obtenerProductoPorId({ organizacionId: orgId, usuarioId: usrId }, id);
    if (!prod) throw new NotFoundException('Producto no encontrado');
    return prod;
  }

  async crearProducto(orgId: UUID, usrId: UUID, dto: CrearProductoDto): Promise<ProductoResponseDto> {
    return this.repositorio.crearProducto({ organizacionId: orgId, usuarioId: usrId }, dto);
  }

  async actualizarProducto(orgId: UUID, usrId: UUID, id: UUID, dto: ActualizarProductoDto): Promise<ProductoResponseDto> {
    return this.repositorio.actualizarProducto({ organizacionId: orgId, usuarioId: usrId }, id, dto);
  }

  async listarPartidas(orgId: UUID, usrId: UUID, productoId?: UUID): Promise<PartidaResponseDto[]> {
    return this.repositorio.listarPartidas({ organizacionId: orgId, usuarioId: usrId }, productoId);
  }

  async crearPartida(orgId: UUID, usrId: UUID, dto: CrearPartidaDto): Promise<PartidaResponseDto> {
    return this.repositorio.crearPartida({ organizacionId: orgId, usuarioId: usrId }, dto);
  }
}

@Injectable()
export class GestionarMovimientosInventarioCasoUso {
  constructor(
    private readonly repositorio: InventariosRepositorio,
    private readonly inteligenciaEspacial: InteligenciaEspacialService,
  ) {}

  async registrarMovimiento(
    orgId: UUID,
    usrId: UUID,
    dto: RegistrarMovimientoDto,
  ): Promise<MovimientoResponseDto> {
    // Validar concordancia de tipo y ubicaciones según reglas del dominio
    if (dto.tipo === 'ingreso' && (dto.ubicacionOrigenId || !dto.ubicacionDestinoId)) {
      throw new BadRequestException('Un ingreso no debe tener ubicación de origen y requiere ubicación de destino');
    }
    if (dto.tipo === 'salida' && (!dto.ubicacionOrigenId || dto.ubicacionDestinoId)) {
      throw new BadRequestException('Una salida requiere ubicación de origen y no debe tener ubicación de destino');
    }
    if (dto.tipo === 'traslado' && (!dto.ubicacionOrigenId || !dto.ubicacionDestinoId || dto.ubicacionOrigenId === dto.ubicacionDestinoId)) {
      throw new BadRequestException('Un traslado requiere ubicación de origen y destino diferentes');
    }
    if (dto.tipo === 'ajuste' && (!!dto.ubicacionOrigenId === !!dto.ubicacionDestinoId)) {
      throw new BadRequestException('Un ajuste requiere exactamente una ubicación (origen para ajuste negativo o destino para positivo)');
    }

    const movimientoId = await this.repositorio.registrarMovimiento({ organizacionId: orgId, usuarioId: usrId }, dto);
    const detalle = await this.repositorio.obtenerMovimientoDetalle({ organizacionId: orgId, usuarioId: usrId }, movimientoId);
    if (!detalle) throw new NotFoundException('Movimiento no encontrado');
    return detalle;
  }

  async listarMovimientos(
    orgId: UUID,
    usrId: UUID,
    filtros?: { tipo?: string; fechaInicio?: string; fechaFin?: string },
  ): Promise<MovimientoResponseDto[]> {
    return this.repositorio.listarMovimientos({ organizacionId: orgId, usuarioId: usrId }, filtros);
  }

  async obtenerMovimientoDetalle(
    orgId: UUID,
    usrId: UUID,
    movimientoId: UUID,
  ): Promise<MovimientoResponseDto> {
    const detalle = await this.repositorio.obtenerMovimientoDetalle({ organizacionId: orgId, usuarioId: usrId }, movimientoId);
    if (!detalle) throw new NotFoundException('Movimiento no encontrado');
    return detalle;
  }

  async registrarIngresoDeposito(
    orgId: UUID,
    usrId: UUID,
    dto: RegistrarIngresoDepositoDto,
  ): Promise<IngresoDepositoResponseDto> {
    const res = await this.repositorio.registrarIngresoDeposito({ organizacionId: orgId, usuarioId: usrId }, dto);
    this.inteligenciaEspacial.invalidarCacheAlmacen(orgId, dto.almacenId);
    return res;
  }

  async listarIngresosDeposito(
    orgId: UUID,
    usrId: UUID,
    almacenId: UUID,
    nivelEdificioId?: UUID,
  ): Promise<IngresoDepositoResponseDto[]> {
    return this.repositorio.listarIngresosDeposito({ organizacionId: orgId, usuarioId: usrId }, almacenId, nivelEdificioId);
  }

  async reubicarMercanciaDeposito(
    orgId: UUID,
    usrId: UUID,
    dto: ReubicarMercanciaDepositoDto,
  ): Promise<{ movimientoId: string; celdasReubicadas: number; expedienteActualizado?: boolean }> {
    const res = await this.repositorio.reubicarMercanciaDeposito({ organizacionId: orgId, usuarioId: usrId }, dto);
    this.inteligenciaEspacial.invalidarCacheAlmacen(orgId);
    return res;
  }

  async registrarSalidaDeposito(
    orgId: UUID,
    usrId: UUID,
    dto: RegistrarSalidaDepositoDto,
  ): Promise<{ salidaId: string; saldoRestante: number; celdasLiberadas: number; estadoExpediente?: string }> {
    const res = await this.repositorio.registrarSalidaDeposito({ organizacionId: orgId, usuarioId: usrId }, dto);
    this.inteligenciaEspacial.invalidarCacheAlmacen(orgId);
    return res;
  }

  async actualizarInformacionGeneralIngreso(
    orgId: UUID,
    usrId: UUID,
    movimientoId: UUID,
    dto: ActualizarInformacionGeneralIngresoDto,
  ) {
    return this.repositorio.actualizarInformacionGeneralIngreso({ organizacionId: orgId, usuarioId: usrId }, movimientoId, dto);
  }
}

@Injectable()
export class GestionarBloqueosInventarioCasoUso {
  constructor(
    private readonly repositorio: InventariosRepositorio,
    private readonly inteligenciaEspacial: InteligenciaEspacialService,
  ) {}

  async registrarBloqueo(
    orgId: UUID,
    usrId: UUID,
    dto: RegistrarBloqueoDto,
  ): Promise<{ id: string }> {
    const id = await this.repositorio.registrarBloqueo({ organizacionId: orgId, usuarioId: usrId }, dto);
    this.inteligenciaEspacial.invalidarCacheAlmacen(orgId);
    return { id };
  }

  async liberarBloqueo(
    orgId: UUID,
    usrId: UUID,
    bloqueoId: UUID,
    dto: LiberarBloqueoDto,
  ): Promise<{ mensaje: string }> {
    await this.repositorio.liberarBloqueo({ organizacionId: orgId, usuarioId: usrId }, bloqueoId, dto);
    this.inteligenciaEspacial.invalidarCacheAlmacen(orgId);
    return { mensaje: 'Bloqueo liberado exitosamente' };
  }

  async listarBloqueos(
    orgId: UUID,
    usrId: UUID,
    soloActivos?: boolean,
  ): Promise<BloqueoResponseDto[]> {
    return this.repositorio.listarBloqueos({ organizacionId: orgId, usuarioId: usrId }, soloActivos);
  }
}

@Injectable()
export class ConsultarExistenciasCasoUso {
  constructor(private readonly repositorio: InventariosRepositorio) {}

  async consultarDisponibilidad(
    orgId: UUID,
    usrId: UUID,
    filtros?: {
      almacenId?: string;
      productoId?: string;
      soloConDisponibilidad?: boolean;
    },
  ): Promise<DisponibilidadInventarioDto[]> {
    return this.repositorio.consultarDisponibilidad({ organizacionId: orgId, usuarioId: usrId }, filtros);
  }
}
