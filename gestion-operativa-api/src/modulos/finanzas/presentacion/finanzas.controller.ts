import {
  Controller,
  Get,
  Post,
  Put,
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
  GestionarCategoriasFinancierasCasoUso,
  GestionarCuentasFinancierasCasoUso,
  GestionarMovimientosFinancierosCasoUso,
  ConsultarBalanceFinancieroCasoUso,
} from '../aplicacion/gestionar-finanzas.caso-uso';
import {
  CrearCategoriaFinancieraDto,
  CrearCuentaFinancieraDto,
  ActualizarCuentaFinancieraDto,
  RegistrarMovimientoFinancieroDto,
  AnularMovimientoFinancieroDto,
  TransferenciaEntreCuentasDto,
} from './dtos/finanzas.dtos';

@Controller('finanzas')
@UseGuards(AuthGuard, RolesGuard)
export class FinanzasController {
  constructor(
    private readonly categoriasCasoUso: GestionarCategoriasFinancierasCasoUso,
    private readonly cuentasCasoUso: GestionarCuentasFinancierasCasoUso,
    private readonly movimientosCasoUso: GestionarMovimientosFinancierosCasoUso,
    private readonly balanceCasoUso: ConsultarBalanceFinancieroCasoUso,
  ) {}

  // ==========================================
  // CATEGORÍAS FINANCIERAS
  // ==========================================
  @PermisoRequerido('M00', 'consultar')
  @Get('categorias')
  async listarCategorias(@Req() req: any, @Query('tipo') tipo?: 'ingreso' | 'egreso') {
    const usuario = req.usuario as ContextoUsuario;
    return this.categoriasCasoUso.listar(usuario.organizacionId, usuario.usuarioId, tipo);
  }

  @PermisoRequerido('M00', 'escribir')
  @Post('categorias')
  async crearCategoria(@Req() req: any, @Body() dto: CrearCategoriaFinancieraDto) {
    const usuario = req.usuario as ContextoUsuario;
    return this.categoriasCasoUso.crear(usuario.organizacionId, usuario.usuarioId, dto);
  }

  // ==========================================
  // CUENTAS FINANCIERAS
  // ==========================================
  @PermisoRequerido('M00', 'consultar')
  @Get('cuentas')
  async listarCuentas(@Req() req: any) {
    const usuario = req.usuario as ContextoUsuario;
    return this.cuentasCasoUso.listar(usuario.organizacionId, usuario.usuarioId);
  }

  @PermisoRequerido('M00', 'consultar')
  @Get('cuentas/:id')
  async obtenerCuentaPorId(@Req() req: any, @Param('id') id: string) {
    const usuario = req.usuario as ContextoUsuario;
    return this.cuentasCasoUso.obtenerPorId(usuario.organizacionId, usuario.usuarioId, id);
  }

  @PermisoRequerido('M00', 'escribir')
  @Post('cuentas')
  async crearCuenta(@Req() req: any, @Body() dto: CrearCuentaFinancieraDto) {
    const usuario = req.usuario as ContextoUsuario;
    return this.cuentasCasoUso.crear(usuario.organizacionId, usuario.usuarioId, dto);
  }

  @PermisoRequerido('M00', 'escribir')
  @Put('cuentas/:id')
  async actualizarCuenta(@Req() req: any, @Param('id') id: string, @Body() dto: ActualizarCuentaFinancieraDto) {
    const usuario = req.usuario as ContextoUsuario;
    return this.cuentasCasoUso.actualizar(usuario.organizacionId, usuario.usuarioId, id, dto);
  }

  // ==========================================
  // MOVIMIENTOS FINANCIEROS
  // ==========================================
  @PermisoRequerido('M00', 'escribir')
  @Post('movimientos')
  async registrarMovimiento(@Req() req: any, @Body() dto: RegistrarMovimientoFinancieroDto) {
    const usuario = req.usuario as ContextoUsuario;
    return this.movimientosCasoUso.registrar(usuario.organizacionId, usuario.usuarioId, dto);
  }

  @PermisoRequerido('M00', 'consultar')
  @Get('movimientos')
  async listarMovimientos(
    @Req() req: any,
    @Query('cuentaId') cuentaId?: string,
    @Query('categoriaId') categoriaId?: string,
    @Query('tipo') tipo?: string,
    @Query('estado') estado?: string,
    @Query('fechaInicio') fechaInicio?: string,
    @Query('fechaFin') fechaFin?: string,
  ) {
    const usuario = req.usuario as ContextoUsuario;
    return this.movimientosCasoUso.listar(usuario.organizacionId, usuario.usuarioId, {
      cuentaId,
      categoriaId,
      tipo,
      estado,
      fechaInicio,
      fechaFin,
    });
  }

  @PermisoRequerido('M00', 'consultar')
  @Get('movimientos/:id')
  async obtenerMovimientoPorId(@Req() req: any, @Param('id') id: string) {
    const usuario = req.usuario as ContextoUsuario;
    return this.movimientosCasoUso.obtenerPorId(usuario.organizacionId, usuario.usuarioId, id);
  }

  @PermisoRequerido('M00', 'escribir')
  @Post('movimientos/:id/anular')
  async anularMovimiento(@Req() req: any, @Param('id') id: string, @Body() dto: AnularMovimientoFinancieroDto) {
    const usuario = req.usuario as ContextoUsuario;
    return this.movimientosCasoUso.anular(usuario.organizacionId, usuario.usuarioId, id, dto);
  }

  // ==========================================
  // TRANSFERENCIAS
  // ==========================================
  @PermisoRequerido('M00', 'escribir')
  @Post('transferencias')
  async transferir(@Req() req: any, @Body() dto: TransferenciaEntreCuentasDto) {
    const usuario = req.usuario as ContextoUsuario;
    return this.movimientosCasoUso.transferirEntreCuentas(usuario.organizacionId, usuario.usuarioId, dto);
  }

  // ==========================================
  // BALANCE Y RESUMEN
  // ==========================================
  @PermisoRequerido('M00', 'consultar')
  @Get('resumen')
  async obtenerResumen(@Req() req: any) {
    const usuario = req.usuario as ContextoUsuario;
    return this.balanceCasoUso.obtenerResumen(usuario.organizacionId, usuario.usuarioId);
  }
}
