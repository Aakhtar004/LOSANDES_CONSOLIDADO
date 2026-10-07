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
import { GestionarAsistenciaCasoUso } from '../aplicacion/gestionar-asistencia.caso-uso';
import {
  CrearHorarioDto,
  AsignarHorarioDto,
  CrearExcepcionDto,
  RegistrarEntradaDto,
  RegistrarSalidaDto,
  CorregirJornadaDto,
  FiltroJornadasDto,
} from './dtos/asistencia.dtos';

@Controller('asistencia')
@UseGuards(AuthGuard, RolesGuard)
export class AsistenciaController {
  constructor(private readonly casoUso: GestionarAsistenciaCasoUso) {}

  // ================= HORARIOS =================

  @Get('horarios')
  @PermisoRequerido('M02', 'consultar')
  async listarHorarios(@Req() req: { usuario: ContextoUsuario }) {
    return await this.casoUso.listarHorarios(req.usuario);
  }

  @Post('horarios')
  @PermisoRequerido('M02', 'configurar')
  async crearHorario(
    @Req() req: { usuario: ContextoUsuario },
    @Body() dto: CrearHorarioDto,
  ) {
    return await this.casoUso.crearHorario(req.usuario, dto);
  }

  @Post('horarios/asignar')
  @PermisoRequerido('M02', 'configurar')
  async asignarHorario(
    @Req() req: { usuario: ContextoUsuario },
    @Body() dto: AsignarHorarioDto,
  ) {
    return await this.casoUso.asignarHorario(req.usuario, dto);
  }

  // ================= EXCEPCIONES =================

  @Get('excepciones')
  @PermisoRequerido('M02', 'consultar')
  async listarExcepciones(@Req() req: { usuario: ContextoUsuario }) {
    return await this.casoUso.listarExcepciones(req.usuario);
  }

  @Post('excepciones')
  @PermisoRequerido('M02', 'configurar')
  async crearExcepcion(
    @Req() req: { usuario: ContextoUsuario },
    @Body() dto: CrearExcepcionDto,
  ) {
    return await this.casoUso.crearExcepcion(req.usuario, dto);
  }

  // ================= MARCACIONES =================

  @Post('marcaciones/entrada')
  @PermisoRequerido('M02', 'escribir')
  async registrarEntrada(
    @Req() req: { usuario: ContextoUsuario },
    @Body() dto: RegistrarEntradaDto,
  ) {
    return await this.casoUso.registrarEntrada(req.usuario, dto);
  }

  @Post('marcaciones/salida')
  @PermisoRequerido('M02', 'escribir')
  async registrarSalida(
    @Req() req: { usuario: ContextoUsuario },
    @Body() dto: RegistrarSalidaDto,
  ) {
    return await this.casoUso.registrarSalida(req.usuario, dto);
  }

  @Post('jornadas/:id/corregir')
  @PermisoRequerido('M02', 'aprobar')
  async corregirJornada(
    @Req() req: { usuario: ContextoUsuario },
    @Param('id') id: string,
    @Body() dto: CorregirJornadaDto,
  ) {
    return await this.casoUso.corregirJornada(req.usuario, id, dto);
  }

  // ================= CONSULTAS Y RESÚMENES =================

  @Get('jornadas')
  @PermisoRequerido('M02', 'consultar')
  async listarJornadas(
    @Req() req: { usuario: ContextoUsuario },
    @Query() filtro: FiltroJornadasDto,
  ) {
    return await this.casoUso.listarJornadas(req.usuario, filtro);
  }

  @Get('resumen')
  @PermisoRequerido('M02', 'consultar')
  async obtenerResumen(@Req() req: { usuario: ContextoUsuario }) {
    return await this.casoUso.obtenerResumen(req.usuario);
  }
}
