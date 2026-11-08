import {
  Controller,
  Get,
  Post,
  Put,
  Patch,
  Body,
  Param,
  Query,
  UseGuards,
  Req,
} from '@nestjs/common';
import { AuthGuard } from '@modulos/autenticacion/infraestructura/auth.guard';
import { RolesGuard, PermisoRequerido } from '@modulos/autenticacion/infraestructura/roles.guard';
import { ContextoUsuario } from '@compartido/tipos/comunes';
import {
  GestionarMaestrosInventarioCasoUso,
  GestionarMovimientosInventarioCasoUso,
  GestionarBloqueosInventarioCasoUso,
  ConsultarExistenciasCasoUso,
} from '../aplicacion/gestionar-inventarios.caso-uso';
import {
  CrearCategoriaDto,
  CrearUnidadMedidaDto,
  CrearPropietarioDto,
  CrearProductoDto,
  ActualizarProductoDto,
  CrearPartidaDto,
  RegistrarMovimientoDto,
  RegistrarBloqueoDto,
  LiberarBloqueoDto,
  RegistrarIngresoDepositoDto,
  ReubicarMercanciaDepositoDto,
  RegistrarSalidaDepositoDto,
  ActualizarInformacionGeneralIngresoDto,
} from './dtos/inventario.dtos';

@Controller('inventario')
@UseGuards(AuthGuard, RolesGuard)
export class InventariosController {
  constructor(
    private readonly maestrosCasoUso: GestionarMaestrosInventarioCasoUso,
    private readonly movimientosCasoUso: GestionarMovimientosInventarioCasoUso,
    private readonly bloqueosCasoUso: GestionarBloqueosInventarioCasoUso,
    private readonly existenciasCasoUso: ConsultarExistenciasCasoUso,
  ) {}

  // ==========================================
  // MAESTROS: CATEGORÍAS
  // ==========================================
  @PermisoRequerido('M03', 'consultar')
  @Get('maestros/categorias')
  async listarCategorias(@Req() req: any) {
    const usuario = req.usuario as ContextoUsuario;
    return this.maestrosCasoUso.listarCategorias(usuario.organizacionId, usuario.usuarioId);
  }

  @PermisoRequerido('M03', 'escribir')
  @Post('maestros/categorias')
  async crearCategoria(@Req() req: any, @Body() dto: CrearCategoriaDto) {
    const usuario = req.usuario as ContextoUsuario;
    return this.maestrosCasoUso.crearCategoria(usuario.organizacionId, usuario.usuarioId, dto);
  }

  // ==========================================
  // MAESTROS: UNIDADES DE MEDIDA
  // ==========================================
  @PermisoRequerido('M03', 'consultar')
  @Get('maestros/unidades-medida')
  async listarUnidadesMedida(@Req() req: any) {
    const usuario = req.usuario as ContextoUsuario;
    return this.maestrosCasoUso.listarUnidadesMedida(usuario.organizacionId, usuario.usuarioId);
  }

  @PermisoRequerido('M03', 'escribir')
  @Post('maestros/unidades-medida')
  async crearUnidadMedida(@Req() req: any, @Body() dto: CrearUnidadMedidaDto) {
    const usuario = req.usuario as ContextoUsuario;
    return this.maestrosCasoUso.crearUnidadMedida(usuario.organizacionId, usuario.usuarioId, dto);
  }

  // ==========================================
  // MAESTROS: PROPIETARIOS
  // ==========================================
  @PermisoRequerido('M03', 'consultar')
  @Get('maestros/propietarios')
  async listarPropietarios(@Req() req: any) {
    const usuario = req.usuario as ContextoUsuario;
    return this.maestrosCasoUso.listarPropietarios(usuario.organizacionId, usuario.usuarioId);
  }

  @PermisoRequerido('M03', 'escribir')
  @Post('maestros/propietarios')
  async crearPropietario(@Req() req: any, @Body() dto: CrearPropietarioDto) {
    const usuario = req.usuario as ContextoUsuario;
    return this.maestrosCasoUso.crearPropietario(usuario.organizacionId, usuario.usuarioId, dto);
  }

  // ==========================================
  // MAESTROS: PRODUCTOS
  // ==========================================
  @PermisoRequerido('M03', 'consultar')
  @Get('maestros/productos')
  async listarProductos(@Req() req: any) {
    const usuario = req.usuario as ContextoUsuario;
    return this.maestrosCasoUso.listarProductos(usuario.organizacionId, usuario.usuarioId);
  }

  @PermisoRequerido('M03', 'consultar')
  @Get('maestros/productos/:id')
  async obtenerProductoPorId(@Req() req: any, @Param('id') id: string) {
    const usuario = req.usuario as ContextoUsuario;
    return this.maestrosCasoUso.obtenerProductoPorId(usuario.organizacionId, usuario.usuarioId, id);
  }

  @PermisoRequerido('M03', 'escribir')
  @Post('maestros/productos')
  async crearProducto(@Req() req: any, @Body() dto: CrearProductoDto) {
    const usuario = req.usuario as ContextoUsuario;
    return this.maestrosCasoUso.crearProducto(usuario.organizacionId, usuario.usuarioId, dto);
  }

  @PermisoRequerido('M03', 'escribir')
  @Put('maestros/productos/:id')
  async actualizarProducto(@Req() req: any, @Param('id') id: string, @Body() dto: ActualizarProductoDto) {
    const usuario = req.usuario as ContextoUsuario;
    return this.maestrosCasoUso.actualizarProducto(usuario.organizacionId, usuario.usuarioId, id, dto);
  }

  // ==========================================
  // MAESTROS: PARTIDAS
  // ==========================================
  @PermisoRequerido('M03', 'consultar')
  @Get('maestros/partidas')
  async listarPartidas(@Req() req: any, @Query('productoId') productoId?: string) {
    const usuario = req.usuario as ContextoUsuario;
    return this.maestrosCasoUso.listarPartidas(usuario.organizacionId, usuario.usuarioId, productoId);
  }

  @PermisoRequerido('M03', 'escribir')
  @Post('maestros/partidas')
  async crearPartida(@Req() req: any, @Body() dto: CrearPartidaDto) {
    const usuario = req.usuario as ContextoUsuario;
    return this.maestrosCasoUso.crearPartida(usuario.organizacionId, usuario.usuarioId, dto);
  }

  // ==========================================
  // MOVIMIENTOS Y KARDEX
  // ==========================================
  @PermisoRequerido('M03', 'contabilizar')
  @Post('movimientos')
  async registrarMovimiento(@Req() req: any, @Body() dto: RegistrarMovimientoDto) {
    const usuario = req.usuario as ContextoUsuario;
    return this.movimientosCasoUso.registrarMovimiento(usuario.organizacionId, usuario.usuarioId, dto);
  }

  @PermisoRequerido('M03', 'consultar')
  @Get('movimientos')
  async listarMovimientos(
    @Req() req: any,
    @Query('tipo') tipo?: string,
    @Query('fechaInicio') fechaInicio?: string,
    @Query('fechaFin') fechaFin?: string,
  ) {
    const usuario = req.usuario as ContextoUsuario;
    return this.movimientosCasoUso.listarMovimientos(usuario.organizacionId, usuario.usuarioId, {
      tipo,
      fechaInicio,
      fechaFin,
    });
  }

  @PermisoRequerido('M03', 'consultar')
  @Get('movimientos/:id')
  async obtenerMovimientoDetalle(@Req() req: any, @Param('id') id: string) {
    const usuario = req.usuario as ContextoUsuario;
    return this.movimientosCasoUso.obtenerMovimientoDetalle(usuario.organizacionId, usuario.usuarioId, id);
  }

  // ==========================================
  // INGRESOS DE DEPÓSITO POR CUADRANTES (M03 V05)
  // ==========================================
  @PermisoRequerido('M03', 'contabilizar')
  @Post('ingresos-deposito')
  async registrarIngresoDeposito(@Req() req: any, @Body() dto: RegistrarIngresoDepositoDto) {
    const usuario = req.usuario as ContextoUsuario;
    return this.movimientosCasoUso.registrarIngresoDeposito(usuario.organizacionId, usuario.usuarioId, dto);
  }

  @PermisoRequerido('M03', 'consultar')
  @Get('ingresos-deposito')
  async listarIngresosDeposito(
    @Req() req: any,
    @Query('almacenId') almacenId: string,
    @Query('nivelEdificioId') nivelEdificioId?: string,
  ) {
    const usuario = req.usuario as ContextoUsuario;
    return this.movimientosCasoUso.listarIngresosDeposito(
      usuario.organizacionId,
      usuario.usuarioId,
      almacenId,
      nivelEdificioId,
    );
  }

  @PermisoRequerido('M03', 'contabilizar')
  @Post('reubicaciones-deposito')
  async reubicarMercanciaDeposito(@Req() req: any, @Body() dto: ReubicarMercanciaDepositoDto) {
    const usuario = req.usuario as ContextoUsuario;
    return this.movimientosCasoUso.reubicarMercanciaDeposito(usuario.organizacionId, usuario.usuarioId, dto);
  }

  @PermisoRequerido('M03', 'contabilizar')
  @Post('salidas-deposito')
  async registrarSalidaDeposito(@Req() req: any, @Body() dto: RegistrarSalidaDepositoDto) {
    const usuario = req.usuario as ContextoUsuario;
    return this.movimientosCasoUso.registrarSalidaDeposito(usuario.organizacionId, usuario.usuarioId, dto);
  }

  @PermisoRequerido('M03', 'escribir')
  @Patch('ingresos-deposito/:movimientoId/informacion-general')
  async actualizarInformacionGeneralIngreso(
    @Req() req: any,
    @Param('movimientoId') movimientoId: string,
    @Body() dto: ActualizarInformacionGeneralIngresoDto,
  ) {
    const usuario = req.usuario as ContextoUsuario;
    return this.movimientosCasoUso.actualizarInformacionGeneralIngreso(
      usuario.organizacionId,
      usuario.usuarioId,
      movimientoId,
      dto,
    );
  }


  // ==========================================
  // BLOQUEOS Y LIBERACIONES
  // ==========================================
  @PermisoRequerido('M03', 'contabilizar')
  @Post('bloqueos')
  async registrarBloqueo(@Req() req: any, @Body() dto: RegistrarBloqueoDto) {
    const usuario = req.usuario as ContextoUsuario;
    return this.bloqueosCasoUso.registrarBloqueo(usuario.organizacionId, usuario.usuarioId, dto);
  }

  @PermisoRequerido('M03', 'contabilizar')
  @Post('bloqueos/:id/liberar')
  async liberarBloqueo(@Req() req: any, @Param('id') id: string, @Body() dto: LiberarBloqueoDto) {
    const usuario = req.usuario as ContextoUsuario;
    return this.bloqueosCasoUso.liberarBloqueo(usuario.organizacionId, usuario.usuarioId, id, dto);
  }

  @PermisoRequerido('M03', 'consultar')
  @Get('bloqueos')
  async listarBloqueos(@Req() req: any, @Query('soloActivos') soloActivos?: string) {
    const usuario = req.usuario as ContextoUsuario;
    return this.bloqueosCasoUso.listarBloqueos(usuario.organizacionId, usuario.usuarioId, soloActivos === 'true');
  }

  // ==========================================
  // DISPONIBILIDAD Y EXISTENCIAS
  // ==========================================
  @PermisoRequerido('M03', 'consultar')
  @Get('existencias/disponibilidad')
  async consultarDisponibilidad(
    @Req() req: any,
    @Query('almacenId') almacenId?: string,
    @Query('productoId') productoId?: string,
    @Query('soloConDisponibilidad') soloConDisponibilidad?: string,
  ) {
    const usuario = req.usuario as ContextoUsuario;
    return this.existenciasCasoUso.consultarDisponibilidad(usuario.organizacionId, usuario.usuarioId, {
      almacenId,
      productoId,
      soloConDisponibilidad: soloConDisponibilidad === 'true',
    });
  }
}
