import {
  Controller,
  Get,
  Post,
  Put,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@modulos/autenticacion/infraestructura/auth.guard';
import { RolesGuard, PermisoRequerido } from '@modulos/autenticacion/infraestructura/roles.guard';
import {
  ListarAlmacenesCasoUso,
  CrearAlmacenCasoUso,
  ActualizarAlmacenCasoUso,
  EliminarAlmacenCasoUso,
  GestionarPisosCasoUso,
  GestionarCuadrantesCadCasoUso,
} from '../aplicacion/listar-almacenes.caso-uso';
import { InteligenciaEspacialService } from '../aplicacion/inteligencia-espacial.service';
import {
  CrearAlmacenDto,
  ActualizarAlmacenDto,
  CambiarEstadoAlmacenDto,
  CrearPisoDto,
  ActualizarPisoDto,
  GuardarCuadrantesCadDto,
  BuscarEspaciosDisponiblesDto,
} from './dtos/almacen.dtos';
import { ContextoUsuario, UUID } from '@compartido/tipos/comunes';

@UseGuards(AuthGuard, RolesGuard)
@Controller('almacenes')
export class AlmacenesController {
  constructor(
    private readonly listarAlmacenesCasoUso: ListarAlmacenesCasoUso,
    private readonly crearAlmacenCasoUso: CrearAlmacenCasoUso,
    private readonly actualizarAlmacenCasoUso: ActualizarAlmacenCasoUso,
    private readonly eliminarAlmacenCasoUso: EliminarAlmacenCasoUso,
    private readonly gestionarPisosCasoUso: GestionarPisosCasoUso,
    private readonly gestionarCuadrantesCadCasoUso: GestionarCuadrantesCadCasoUso,
    private readonly inteligenciaEspacial: InteligenciaEspacialService,
  ) {}

  // ==========================================
  // ALMACENES E INTELIGENCIA ESPACIAL V09 / HAL-085
  // ==========================================
  @PermisoRequerido('M03', 'consultar')
  @Get('metricas-resumen')
  async obtenerResumenMetricas(@Req() req: any) {
    const usuario = req.usuario as ContextoUsuario;
    return await this.inteligenciaEspacial.obtenerResumenMultiAlmacen(usuario);
  }

  @PermisoRequerido('M03', 'consultar')
  @Get(':id/metricas-espaciales')
  async obtenerMetricasEspaciales(
    @Req() req: any,
    @Param('id') id: UUID,
    @Query('piso') piso?: string,
  ) {
    const usuario = req.usuario as ContextoUsuario;
    return await this.inteligenciaEspacial.calcularMetricasAlmacen(usuario, id, piso);
  }

  @PermisoRequerido('M03', 'consultar')
  @Post(':id/buscar-espacios-disponibles')
  async buscarEspaciosDisponibles(
    @Req() req: any,
    @Param('id') id: UUID,
    @Body() dto: BuscarEspaciosDisponiblesDto,
  ) {
    const usuario = req.usuario as ContextoUsuario;
    return await this.inteligenciaEspacial.buscarEspaciosDisponibles(usuario, {
      almacenId: id,
      ...dto,
    });
  }

  @PermisoRequerido('M03', 'consultar')
  @Get()
  async listar(@Req() req: any, @Query('incluirInactivos') incluirInactivos?: string) {
    const usuario = req.usuario as ContextoUsuario;
    const todos = incluirInactivos === 'true' || incluirInactivos === '1';
    return await this.listarAlmacenesCasoUso.ejecutar(usuario, todos);
  }

  @PermisoRequerido('M03', 'consultar')
  @Get(':id/detalle')
  async obtenerDetalle(@Req() req: any, @Param('id') id: UUID) {
    const usuario = req.usuario as ContextoUsuario;
    return await this.listarAlmacenesCasoUso.obtenerDetalle(usuario, id);
  }

  @PermisoRequerido('M03', 'configurar')
  @Post()
  async crear(@Req() req: any, @Body() dto: CrearAlmacenDto) {
    const usuario = req.usuario as ContextoUsuario;
    return await this.crearAlmacenCasoUso.ejecutar(usuario, dto);
  }

  @PermisoRequerido('M03', 'configurar')
  @Put(':id')
  async actualizar(
    @Req() req: any,
    @Param('id') id: UUID,
    @Body() dto: ActualizarAlmacenDto,
  ) {
    const usuario = req.usuario as ContextoUsuario;
    return await this.actualizarAlmacenCasoUso.ejecutar(usuario, id, dto);
  }

  @PermisoRequerido('M03', 'configurar')
  @Patch(':id/estado')
  async cambiarEstado(
    @Req() req: any,
    @Param('id') id: UUID,
    @Body() dto: CambiarEstadoAlmacenDto,
  ) {
    const usuario = req.usuario as ContextoUsuario;
    return await this.actualizarAlmacenCasoUso.cambiarEstado(usuario, id, dto);
  }

  @PermisoRequerido('M03', 'configurar')
  @Delete(':id')
  async eliminar(@Req() req: any, @Param('id') id: UUID) {
    const usuario = req.usuario as ContextoUsuario;
    return await this.eliminarAlmacenCasoUso.ejecutar(usuario, id);
  }

  // ==========================================
  // PISOS DEL ALMACÉN
  // ==========================================
  @PermisoRequerido('M03', 'consultar')
  @Get(':id/pisos')
  async listarPisos(@Req() req: any, @Param('id') id: UUID) {
    const usuario = req.usuario as ContextoUsuario;
    return await this.gestionarPisosCasoUso.listar(usuario, id);
  }

  @PermisoRequerido('M03', 'configurar')
  @Post(':id/pisos')
  async crearPiso(
    @Req() req: any,
    @Param('id') id: UUID,
    @Body() dto: CrearPisoDto,
  ) {
    const usuario = req.usuario as ContextoUsuario;
    return await this.gestionarPisosCasoUso.crear(usuario, id, dto);
  }

  @PermisoRequerido('M03', 'configurar')
  @Put(':id/pisos/:pisoId')
  async actualizarPiso(
    @Req() req: any,
    @Param('id') id: UUID,
    @Param('pisoId') pisoId: UUID,
    @Body() dto: ActualizarPisoDto,
  ) {
    const usuario = req.usuario as ContextoUsuario;
    return await this.gestionarPisosCasoUso.actualizar(usuario, id, pisoId, dto);
  }

  @PermisoRequerido('M03', 'configurar')
  @Delete(':id/pisos/:pisoId')
  async eliminarPiso(
    @Req() req: any,
    @Param('id') id: UUID,
    @Param('pisoId') pisoId: UUID,
  ) {
    const usuario = req.usuario as ContextoUsuario;
    return await this.gestionarPisosCasoUso.eliminar(usuario, id, pisoId);
  }

  // ==========================================
  // CUADRANTES CAD POR PISO
  // ==========================================
  @PermisoRequerido('M03', 'consultar')
  @Get(':id/cuadrantes')
  async obtenerCuadrantesCad(@Req() req: any, @Param('id') id: UUID) {
    const usuario = req.usuario as ContextoUsuario;
    return await this.gestionarCuadrantesCadCasoUso.obtener(usuario, id);
  }

  @PermisoRequerido('M03', 'configurar')
  @Put(':id/cuadrantes')
  async guardarCuadrantesCad(
    @Req() req: any,
    @Param('id') id: UUID,
    @Body() dto: GuardarCuadrantesCadDto,
  ) {
    const usuario = req.usuario as ContextoUsuario;
    return await this.gestionarCuadrantesCadCasoUso.guardar(usuario, id, dto);
  }
}
