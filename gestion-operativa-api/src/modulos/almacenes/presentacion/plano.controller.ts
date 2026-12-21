import {
  Controller,
  Get,
  Post,
  Put,
  Body,
  Param,
  UseGuards,
  Req,
} from '@nestjs/common';
import { AuthGuard } from '@modulos/autenticacion/infraestructura/auth.guard';
import { RolesGuard, PermisoRequerido } from '@modulos/autenticacion/infraestructura/roles.guard';
import {
  ObtenerPlanoCompletoCasoUso,
  ListarVersionesPlanoCasoUso,
  CrearNuevaRevisionPlanoCasoUso,
  SincronizarPlanoCasoUso,
  ValidarPlanoCasoUso,
  PublicarPlanoCasoUso,
  GestionarEntidadesEspacialesCasoUso,
} from '../aplicacion/gestionar-plano.caso-uso';
import {
  CrearNivelEdificioDto,
  CrearZonaDto,
  CrearEstanteriaDto,
  GenerarMatrizUbicacionesDto,
  SincronizarPlanoDto,
  CrearVersionPlanoDto,
} from './dtos/plano.dtos';
import { ContextoUsuario, UUID } from '@compartido/tipos/comunes';

@Controller()
@UseGuards(AuthGuard, RolesGuard)
export class PlanoController {
  constructor(
    private readonly obtenerPlanoCasoUso: ObtenerPlanoCompletoCasoUso,
    private readonly listarVersionesCasoUso: ListarVersionesPlanoCasoUso,
    private readonly crearRevisionCasoUso: CrearNuevaRevisionPlanoCasoUso,
    private readonly sincronizarPlanoCasoUso: SincronizarPlanoCasoUso,
    private readonly validarPlanoCasoUso: ValidarPlanoCasoUso,
    private readonly publicarPlanoCasoUso: PublicarPlanoCasoUso,
    private readonly entidadesCasoUso: GestionarEntidadesEspacialesCasoUso,
  ) {}

  // 1. Versiones de Plano
  @PermisoRequerido('M03', 'consultar')
  @Get('almacenes/:almacenId/planos')
  async listarVersiones(@Req() req: any, @Param('almacenId') almacenId: UUID) {
    const contexto = req.usuario as ContextoUsuario;
    return await this.listarVersionesCasoUso.ejecutar(contexto, almacenId);
  }

  @PermisoRequerido('M03', 'configurar')
  @Post('almacenes/:almacenId/planos')
  async crearNuevaRevision(
    @Req() req: any,
    @Param('almacenId') almacenId: UUID,
    @Body() body: CrearVersionPlanoDto,
  ) {
    const contexto = req.usuario as ContextoUsuario;
    return await this.crearRevisionCasoUso.ejecutar(contexto, almacenId, body.observaciones);
  }

  // 2. Detalle, edición y publicación de plano
  @PermisoRequerido('M03', 'consultar')
  @Get('planos/:versionPlanoId')
  async obtenerPlanoCompleto(@Req() req: any, @Param('versionPlanoId') versionPlanoId: UUID) {
    const contexto = req.usuario as ContextoUsuario;
    return await this.obtenerPlanoCasoUso.ejecutar(contexto, versionPlanoId);
  }

  @PermisoRequerido('M03', 'configurar')
  @Put('planos/:versionPlanoId')
  async sincronizarPlano(
    @Req() req: any,
    @Param('versionPlanoId') versionPlanoId: UUID,
    @Body() dto: SincronizarPlanoDto,
  ) {
    const contexto = req.usuario as ContextoUsuario;
    return await this.sincronizarPlanoCasoUso.ejecutar(contexto, versionPlanoId, dto);
  }

  @PermisoRequerido('M03', 'consultar')
  @Post('planos/:versionPlanoId/validar')
  async validarPlano(@Req() req: any, @Param('versionPlanoId') versionPlanoId: UUID) {
    const contexto = req.usuario as ContextoUsuario;
    return await this.validarPlanoCasoUso.ejecutar(contexto, versionPlanoId);
  }

  @PermisoRequerido('M03', 'publicar')
  @Post('planos/:versionPlanoId/publicar')
  async publicarPlano(@Req() req: any, @Param('versionPlanoId') versionPlanoId: UUID) {
    const contexto = req.usuario as ContextoUsuario;
    return await this.publicarPlanoCasoUso.ejecutar(contexto, versionPlanoId);
  }

  // 3. Niveles de Edificio
  @PermisoRequerido('M03', 'consultar')
  @Get('almacenes/:almacenId/niveles')
  async listarNiveles(@Req() req: any, @Param('almacenId') almacenId: UUID) {
    const contexto = req.usuario as ContextoUsuario;
    return await this.entidadesCasoUso.listarNiveles(contexto, almacenId);
  }

  @PermisoRequerido('M03', 'configurar')
  @Post('almacenes/:almacenId/niveles')
  async crearNivel(
    @Req() req: any,
    @Param('almacenId') almacenId: UUID,
    @Body() dto: CrearNivelEdificioDto,
  ) {
    const contexto = req.usuario as ContextoUsuario;
    return await this.entidadesCasoUso.crearNivel(contexto, almacenId, dto);
  }

  // 4. Zonas
  @PermisoRequerido('M03', 'consultar')
  @Get('almacenes/:almacenId/zonas')
  async listarZonas(@Req() req: any, @Param('almacenId') almacenId: UUID) {
    const contexto = req.usuario as ContextoUsuario;
    return await this.entidadesCasoUso.listarZonas(contexto, almacenId);
  }

  @PermisoRequerido('M03', 'configurar')
  @Post('almacenes/:almacenId/zonas')
  async crearZona(
    @Req() req: any,
    @Param('almacenId') almacenId: UUID,
    @Body() dto: CrearZonaDto,
  ) {
    const contexto = req.usuario as ContextoUsuario;
    return await this.entidadesCasoUso.crearZona(contexto, almacenId, dto);
  }

  // 5. Estanterías
  @PermisoRequerido('M03', 'consultar')
  @Get('almacenes/:almacenId/estanterias')
  async listarEstanterias(@Req() req: any, @Param('almacenId') almacenId: UUID) {
    const contexto = req.usuario as ContextoUsuario;
    return await this.entidadesCasoUso.listarEstanterias(contexto, almacenId);
  }

  @PermisoRequerido('M03', 'configurar')
  @Post('almacenes/:almacenId/estanterias')
  async crearEstanteria(
    @Req() req: any,
    @Param('almacenId') almacenId: UUID,
    @Body() dto: CrearEstanteriaDto,
  ) {
    const contexto = req.usuario as ContextoUsuario;
    return await this.entidadesCasoUso.crearEstanteria(contexto, almacenId, dto);
  }

  // 6. Ubicaciones
  @PermisoRequerido('M03', 'consultar')
  @Get('almacenes/:almacenId/ubicaciones')
  async listarUbicaciones(@Req() req: any, @Param('almacenId') almacenId: UUID) {
    const contexto = req.usuario as ContextoUsuario;
    return await this.entidadesCasoUso.listarUbicaciones(contexto, almacenId);
  }

  @PermisoRequerido('M03', 'configurar')
  @Post('almacenes/:almacenId/ubicaciones/generar-matriz')
  async generarMatrizUbicaciones(
    @Req() req: any,
    @Param('almacenId') almacenId: UUID,
    @Body() dto: GenerarMatrizUbicacionesDto,
  ) {
    const contexto = req.usuario as ContextoUsuario;
    return await this.entidadesCasoUso.generarMatrizUbicaciones(contexto, almacenId, dto);
  }
}
