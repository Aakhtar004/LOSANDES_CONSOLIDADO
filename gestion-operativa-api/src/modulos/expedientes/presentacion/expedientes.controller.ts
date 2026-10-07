import {
  Controller,
  Get,
  Post,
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
import { GestionarExpedientesCasoUso } from '../aplicacion/gestionar-expedientes.caso-uso';
import {
  CrearExpedienteDto,
  ActualizarEstadoExpedienteDto,
  RegistrarActuacionDto,
  VincularBloqueoInventarioDto,
  VincularDocumentoDto,
  CrearPlazoExpedienteDto,
  CumplirPlazoDto,
} from './dtos/expedientes.dtos';

@Controller('expedientes')
@UseGuards(AuthGuard, RolesGuard)
export class ExpedientesController {
  constructor(private readonly casoUso: GestionarExpedientesCasoUso) {}

  @Get('resumen')
  @PermisoRequerido('M05', 'consultar')
  async obtenerResumen(@Req() req: any) {
    const contexto: ContextoUsuario = req.usuario;
    return this.casoUso.obtenerResumen(contexto);
  }

  @Get()
  @PermisoRequerido('M05', 'consultar')
  async listarExpedientes(
    @Req() req: any,
    @Query('estado') estado?: string,
    @Query('busqueda') busqueda?: string,
  ) {
    const contexto: ContextoUsuario = req.usuario;
    return this.casoUso.listarExpedientes(contexto, { estado, busqueda });
  }

  @Post()
  @PermisoRequerido('M05', 'escribir')
  async crearExpediente(@Req() req: any, @Body() dto: CrearExpedienteDto) {
    const contexto: ContextoUsuario = req.usuario;
    return this.casoUso.crearExpediente(contexto, dto);
  }

  @Get(':id')
  @PermisoRequerido('M05', 'consultar')
  async obtenerDetalle(@Req() req: any, @Param('id') id: string) {
    const contexto: ContextoUsuario = req.usuario;
    return this.casoUso.obtenerDetalle(contexto, id);
  }

  @Patch(':id/estado')
  @PermisoRequerido('M05', 'escribir')
  async actualizarEstado(
    @Req() req: any,
    @Param('id') id: string,
    @Body() dto: ActualizarEstadoExpedienteDto,
  ) {
    const contexto: ContextoUsuario = req.usuario;
    return this.casoUso.actualizarEstado(contexto, id, dto);
  }

  @Post(':id/actuaciones')
  @PermisoRequerido('M05', 'escribir')
  async registrarActuacion(
    @Req() req: any,
    @Param('id') id: string,
    @Body() dto: RegistrarActuacionDto,
  ) {
    const contexto: ContextoUsuario = req.usuario;
    return this.casoUso.registrarActuacion(contexto, id, dto);
  }

  @Post(':id/bloqueos')
  @PermisoRequerido('M05', 'escribir')
  async vincularBloqueo(
    @Req() req: any,
    @Param('id') id: string,
    @Body() dto: VincularBloqueoInventarioDto,
  ) {
    const contexto: ContextoUsuario = req.usuario;
    return this.casoUso.vincularBloqueo(contexto, id, dto);
  }

  @Post(':id/documentos')
  @PermisoRequerido('M05', 'escribir')
  async vincularDocumento(
    @Req() req: any,
    @Param('id') id: string,
    @Body() dto: VincularDocumentoDto,
  ) {
    const contexto: ContextoUsuario = req.usuario;
    return this.casoUso.vincularDocumento(contexto, id, dto);
  }

  @Post(':id/plazos')
  @PermisoRequerido('M05', 'escribir')
  async crearPlazo(
    @Req() req: any,
    @Param('id') id: string,
    @Body() dto: CrearPlazoExpedienteDto,
  ) {
    const contexto: ContextoUsuario = req.usuario;
    return this.casoUso.crearPlazo(contexto, id, dto);
  }

  @Patch('plazos/:plazoId/cumplir')
  @PermisoRequerido('M05', 'escribir')
  async cumplirPlazo(
    @Req() req: any,
    @Param('plazoId') plazoId: string,
    @Body() dto: CumplirPlazoDto,
  ) {
    const contexto: ContextoUsuario = req.usuario;
    return this.casoUso.cumplirPlazo(contexto, plazoId, dto);
  }
}
