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
import { GestionarControlAccesoCasoUso } from '../aplicacion/gestionar-control-acceso.caso-uso';
import {
  CrearPersonaAccesoDto,
  CrearVehiculoDto,
  CrearAutorizacionAccesoDto,
  RegistrarIngresoVisitaDto,
  RegistrarSalidaVisitaDto,
} from './dtos/control-acceso.dtos';

@Controller('control-acceso')
@UseGuards(AuthGuard, RolesGuard)
export class ControlAccesoController {
  constructor(private readonly casoUso: GestionarControlAccesoCasoUso) {}

  @Get('resumen')
  @PermisoRequerido('M04', 'consultar')
  async obtenerResumen(@Req() req: any, @Query('almacenId') almacenId?: string) {
    const contexto: ContextoUsuario = req.usuario;
    return this.casoUso.obtenerResumen(contexto, almacenId);
  }

  // Personas
  @Get('personas')
  @PermisoRequerido('M04', 'consultar')
  async listarPersonas(@Req() req: any, @Query('busqueda') busqueda?: string) {
    const contexto: ContextoUsuario = req.usuario;
    return this.casoUso.listarPersonas(contexto, busqueda);
  }

  @Post('personas')
  @PermisoRequerido('M04', 'escribir')
  async crearPersona(@Req() req: any, @Body() dto: CrearPersonaAccesoDto) {
    const contexto: ContextoUsuario = req.usuario;
    return this.casoUso.crearPersona(contexto, dto);
  }

  // Vehículos
  @Get('vehiculos')
  @PermisoRequerido('M04', 'consultar')
  async listarVehiculos(@Req() req: any, @Query('busqueda') busqueda?: string) {
    const contexto: ContextoUsuario = req.usuario;
    return this.casoUso.listarVehiculos(contexto, busqueda);
  }

  @Post('vehiculos')
  @PermisoRequerido('M04', 'escribir')
  async crearVehiculo(@Req() req: any, @Body() dto: CrearVehiculoDto) {
    const contexto: ContextoUsuario = req.usuario;
    return this.casoUso.crearVehiculo(contexto, dto);
  }

  // Autorizaciones
  @Get('autorizaciones')
  @PermisoRequerido('M04', 'consultar')
  async listarAutorizaciones(
    @Req() req: any,
    @Query('almacenId') almacenId?: string,
    @Query('estado') estado?: string,
    @Query('soloVigentes') soloVigentes?: string,
  ) {
    const contexto: ContextoUsuario = req.usuario;
    return this.casoUso.listarAutorizaciones(contexto, {
      almacenId,
      estado,
      soloVigentes: soloVigentes === 'true',
    });
  }

  @Post('autorizaciones')
  @PermisoRequerido('M04', 'escribir')
  async crearAutorizacion(
    @Req() req: any,
    @Body() dto: CrearAutorizacionAccesoDto,
  ) {
    const contexto: ContextoUsuario = req.usuario;
    return this.casoUso.crearAutorizacion(contexto, dto);
  }

  @Patch('autorizaciones/:id/revocar')
  @PermisoRequerido('M04', 'escribir')
  async revocarAutorizacion(@Req() req: any, @Param('id') id: string) {
    const contexto: ContextoUsuario = req.usuario;
    return this.casoUso.revocarAutorizacion(contexto, id);
  }

  // Visitas / Garita
  @Get('visitas')
  @PermisoRequerido('M04', 'consultar')
  async listarVisitas(
    @Req() req: any,
    @Query('almacenId') almacenId?: string,
    @Query('soloActivas') soloActivas?: string,
    @Query('fechaInicio') fechaInicio?: string,
    @Query('fechaFin') fechaFin?: string,
    @Query('busqueda') busqueda?: string,
  ) {
    const contexto: ContextoUsuario = req.usuario;
    return this.casoUso.listarVisitas(contexto, {
      almacenId,
      soloActivas: soloActivas === 'true',
      fechaInicio,
      fechaFin,
      busqueda,
    });
  }

  @Post('visitas/ingreso')
  @PermisoRequerido('M04', 'escribir')
  async registrarIngreso(
    @Req() req: any,
    @Body() dto: RegistrarIngresoVisitaDto,
  ) {
    const contexto: ContextoUsuario = req.usuario;
    return this.casoUso.registrarIngreso(contexto, dto);
  }

  @Post('visitas/:id/salida')
  @PermisoRequerido('M04', 'escribir')
  async registrarSalida(
    @Req() req: any,
    @Param('id') id: string,
    @Body() dto: RegistrarSalidaVisitaDto,
  ) {
    const contexto: ContextoUsuario = req.usuario;
    return this.casoUso.registrarSalida(contexto, id, dto);
  }
}
