import {
  Controller,
  Get,
  Patch,
  Post,
  Param,
  Query,
  Body,
  Req,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { AuthGuard } from '@modulos/autenticacion/infraestructura/auth.guard';
import { ConsultarNotificacionesCasoUso } from '../aplicacion/consultar-notificaciones.caso-uso';
import { GestionarLecturaCasoUso, GestionarArchivoCasoUso } from '../aplicacion/gestionar-lectura.caso-uso';
import {
  ConsultarNotificacionesDto,
  ActualizarLecturaDto,
  ActualizarArchivoDto,
  MarcarTodasLeidasDto,
} from './dtos/notificaciones.dtos';
import { ContextoUsuario } from '@compartido/tipos/comunes';

@UseGuards(AuthGuard)
@Controller('notificaciones')
export class NotificacionesController {
  constructor(
    private readonly consultarNotificacionesCasoUso: ConsultarNotificacionesCasoUso,
    private readonly gestionarLecturaCasoUso: GestionarLecturaCasoUso,
    private readonly gestionarArchivoCasoUso: GestionarArchivoCasoUso,
  ) {}

  @Get('no-leidas/contador')
  async contadorNoLeidas(@Req() req: any) {
    const usuario = req.usuario as ContextoUsuario;
    return await this.consultarNotificacionesCasoUso.contarNoLeidas(
      usuario.organizacionId,
      usuario.usuarioId,
    );
  }

  @Get()
  async listar(@Req() req: any, @Query() filtros: ConsultarNotificacionesDto) {
    const usuario = req.usuario as ContextoUsuario;
    return await this.consultarNotificacionesCasoUso.ejecutar(
      usuario.organizacionId,
      usuario.usuarioId,
      filtros,
    );
  }

  @Get(':id')
  async obtenerDetalle(@Req() req: any, @Param('id') id: string) {
    const usuario = req.usuario as ContextoUsuario;
    return await this.consultarNotificacionesCasoUso.obtenerPorId(
      usuario.organizacionId,
      usuario.usuarioId,
      id,
    );
  }

  @Patch(':id/lectura')
  @HttpCode(HttpStatus.OK)
  async actualizarLectura(
    @Req() req: any,
    @Param('id') id: string,
    @Body() dto: ActualizarLecturaDto,
  ) {
    const usuario = req.usuario as ContextoUsuario;
    await this.gestionarLecturaCasoUso.actualizarLectura(
      usuario.organizacionId,
      usuario.usuarioId,
      id,
      dto.estaLeida,
    );
    return { mensaje: 'Estado de lectura actualizado' };
  }

  @Post('marcar-leidas')
  @HttpCode(HttpStatus.OK)
  async marcarTodasLeidas(@Req() req: any, @Body() dto: MarcarTodasLeidasDto) {
    const usuario = req.usuario as ContextoUsuario;
    return await this.gestionarLecturaCasoUso.marcarTodasLeidas(
      usuario.organizacionId,
      usuario.usuarioId,
      dto.fechaCorte,
    );
  }

  @Patch(':id/archivo')
  @HttpCode(HttpStatus.OK)
  async actualizarArchivo(
    @Req() req: any,
    @Param('id') id: string,
    @Body() dto: ActualizarArchivoDto,
  ) {
    const usuario = req.usuario as ContextoUsuario;
    await this.gestionarArchivoCasoUso.actualizarArchivo(
      usuario.organizacionId,
      usuario.usuarioId,
      id,
      dto.estaArchivada,
    );
    return { mensaje: 'Estado de archivo actualizado' };
  }
}
