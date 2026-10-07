import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  UseGuards,
  Req,
} from '@nestjs/common';
import { AuthGuard } from '@modulos/autenticacion/infraestructura/auth.guard';
import { RolesGuard, PermisoRequerido } from '@modulos/autenticacion/infraestructura/roles.guard';
import { ContextoUsuario } from '@compartido/tipos/comunes';
import { GestionarArchivoCasoUso } from '../aplicacion/gestionar-archivo.caso-uso';
import {
  CrearUbicacionArchivoDto,
  CrearRegistroArchivoDto,
  RegistrarPrestamoDto,
  RegistrarDevolucionDto,
  RegistrarTrasladoDto,
  VincularDocumentoDigitalDto,
} from './dtos/archivo.dtos';

@Controller('archivo')
@UseGuards(AuthGuard, RolesGuard)
export class ArchivoController {
  constructor(private readonly casoUso: GestionarArchivoCasoUso) {}

  @Get('resumen')
  @PermisoRequerido('M06', 'consultar')
  async obtenerResumen(@Req() req: any) {
    const contexto: ContextoUsuario = req.usuario;
    return this.casoUso.obtenerResumen(contexto);
  }

  // Ubicaciones
  @Get('ubicaciones')
  @PermisoRequerido('M06', 'consultar')
  async listarUbicaciones(@Req() req: any) {
    const contexto: ContextoUsuario = req.usuario;
    return this.casoUso.listarUbicaciones(contexto);
  }

  @Post('ubicaciones')
  @PermisoRequerido('M06', 'escribir')
  async crearUbicacion(@Req() req: any, @Body() dto: CrearUbicacionArchivoDto) {
    const contexto: ContextoUsuario = req.usuario;
    return this.casoUso.crearUbicacion(contexto, dto);
  }

  // Registros de Archivo
  @Get('registros')
  @PermisoRequerido('M06', 'consultar')
  async listarRegistros(
    @Req() req: any,
    @Query('clasificacion') clasificacion?: string,
    @Query('estado') estado?: string,
    @Query('ubicacionFisicaId') ubicacionFisicaId?: string,
    @Query('busqueda') busqueda?: string,
    @Query('anio') anio?: string,
  ) {
    const contexto: ContextoUsuario = req.usuario;
    return this.casoUso.listarRegistros(contexto, {
      clasificacion,
      estado,
      ubicacionFisicaId,
      busqueda,
      anio,
    });
  }

  @Post('registros')
  @PermisoRequerido('M06', 'escribir')
  async crearRegistro(@Req() req: any, @Body() dto: CrearRegistroArchivoDto) {
    const contexto: ContextoUsuario = req.usuario;
    return this.casoUso.crearRegistro(contexto, dto);
  }

  @Get('registros/:id')
  @PermisoRequerido('M06', 'consultar')
  async obtenerDetalle(@Req() req: any, @Param('id') id: string) {
    const contexto: ContextoUsuario = req.usuario;
    return this.casoUso.obtenerDetalle(contexto, id);
  }

  // Préstamos
  @Post('registros/:id/prestamos')
  @PermisoRequerido('M06', 'escribir')
  async registrarPrestamo(
    @Req() req: any,
    @Param('id') id: string,
    @Body() dto: RegistrarPrestamoDto,
  ) {
    const contexto: ContextoUsuario = req.usuario;
    return this.casoUso.registrarPrestamo(contexto, id, dto);
  }

  @Post('prestamos/:prestamoId/devolucion')
  @PermisoRequerido('M06', 'escribir')
  async registrarDevolucion(
    @Req() req: any,
    @Param('prestamoId') prestamoId: string,
    @Body() dto: RegistrarDevolucionDto,
  ) {
    const contexto: ContextoUsuario = req.usuario;
    return this.casoUso.registrarDevolucion(contexto, prestamoId, dto);
  }

  // Traslados
  @Post('registros/:id/traslado')
  @PermisoRequerido('M06', 'escribir')
  async registrarTraslado(
    @Req() req: any,
    @Param('id') id: string,
    @Body() dto: RegistrarTrasladoDto,
  ) {
    const contexto: ContextoUsuario = req.usuario;
    return this.casoUso.registrarTraslado(contexto, id, dto);
  }

  // Documentos digitales
  @Post('registros/:id/documentos')
  @PermisoRequerido('M06', 'escribir')
  async vincularDocumento(
    @Req() req: any,
    @Param('id') id: string,
    @Body() dto: VincularDocumentoDigitalDto,
  ) {
    const contexto: ContextoUsuario = req.usuario;
    return this.casoUso.vincularDocumento(contexto, id, dto);
  }
}
