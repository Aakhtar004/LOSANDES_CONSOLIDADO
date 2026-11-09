import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  Req,
  Res,
} from '@nestjs/common';
import { Response } from 'express';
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
  CrearExpedienteDocumentalDto,
  ActualizarExpedienteDocumentalDto,
  EliminarExpedienteDocumentalDto,
  AdjuntarDocumentoPdfDto,
  AdjuntarDocumentoSalidaDto,
  ProcesarPdfIngresoDto,
} from './dtos/archivo.dtos';
import * as fs from 'fs';
import * as path from 'path';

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

  // ============================================================================
  // MÓDULO DE CONTROL DOCUMENTAL DE INGRESOS Y SALIDAS (M06)
  // ============================================================================

  @Get('expedientes-documentales')
  @PermisoRequerido('M06', 'consultar')
  async listarExpedientesDocumentales(
    @Req() req: any,
    @Query('tipoMovimiento') tipoMovimiento?: string,
    @Query('estado') estado?: string,
    @Query('cliente') cliente?: string,
    @Query('lugar') lugar?: string,
    @Query('almacenId') almacenId?: string,
    @Query('anio') anio?: string,
    @Query('fechaDesde') fechaDesde?: string,
    @Query('fechaHasta') fechaHasta?: string,
    @Query('busqueda') busqueda?: string,
    @Query('estadoLogistico') estadoLogistico?: string,
    @Query('pagina') pagina?: string,
    @Query('limite') limite?: string,
  ) {
    const contexto: ContextoUsuario = req.usuario;
    return this.casoUso.listarExpedientesDocumentales(contexto, {
      tipoMovimiento,
      estado,
      cliente,
      lugar,
      almacenId,
      anio: anio ? parseInt(anio, 10) : undefined,
      fechaDesde,
      fechaHasta,
      busqueda,
      estadoLogistico,
      pagina: pagina ? parseInt(pagina, 10) : 1,
      limite: limite ? parseInt(limite, 10) : 25,
    });
  }

  @Post('expedientes-documentales')
  @PermisoRequerido('M06', 'escribir')
  async crearExpedienteDocumental(
    @Req() req: any,
    @Body() dto: CrearExpedienteDocumentalDto,
  ) {
    const contexto: ContextoUsuario = req.usuario;
    return this.casoUso.crearExpedienteDocumental(contexto, dto);
  }

  @Get('expedientes-documentales/exportar')
  @PermisoRequerido('M06', 'consultar')
  async exportarExpedientesDocumentales(
    @Req() req: any,
    @Res() res: Response,
    @Query('tipoMovimiento') tipoMovimiento?: string,
    @Query('estado') estado?: string,
    @Query('cliente') cliente?: string,
    @Query('lugar') lugar?: string,
    @Query('almacenId') almacenId?: string,
    @Query('anio') anio?: string,
    @Query('fechaDesde') fechaDesde?: string,
    @Query('fechaHasta') fechaHasta?: string,
    @Query('busqueda') busqueda?: string,
    @Query('estadoLogistico') estadoLogistico?: string,
  ) {
    const contexto: ContextoUsuario = req.usuario;
    const csvContent = await this.casoUso.exportarExpedientesDocumentalesCsv(contexto, {
      tipoMovimiento,
      estado,
      cliente,
      lugar,
      almacenId,
      anio: anio ? parseInt(anio, 10) : undefined,
      fechaDesde,
      fechaHasta,
      busqueda,
      estadoLogistico,
    });

    const timestamp = new Date().toISOString().slice(0, 10);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="control_documental_ingresos_salidas_${timestamp}.csv"`,
    );
    res.send(csvContent);
  }

  @Get('expedientes-documentales/:id')
  @PermisoRequerido('M06', 'consultar')
  async obtenerDetalleExpedienteDocumental(
    @Req() req: any,
    @Param('id') id: string,
  ) {
    const contexto: ContextoUsuario = req.usuario;
    return this.casoUso.obtenerExpedienteDocumental(contexto, id);
  }

  @Patch('expedientes-documentales/:id')
  @PermisoRequerido('M06', 'escribir')
  async actualizarExpedienteDocumental(
    @Req() req: any,
    @Param('id') id: string,
    @Body() dto: ActualizarExpedienteDocumentalDto,
  ) {
    const contexto: ContextoUsuario = req.usuario;
    return this.casoUso.actualizarExpedienteDocumental(contexto, id, dto);
  }

  @Delete('expedientes-documentales/:id')
  @PermisoRequerido('M06', 'escribir')
  async eliminarExpedienteDocumental(
    @Req() req: any,
    @Param('id') id: string,
    @Body() dto: EliminarExpedienteDocumentalDto,
  ) {
    const contexto: ContextoUsuario = req.usuario;
    return this.casoUso.eliminarExpedienteDocumental(contexto, id, dto);
  }

  @Post('expedientes-documentales/:id/restaurar')
  @PermisoRequerido('M06', 'escribir')
  async restaurarExpedienteDocumental(
    @Req() req: any,
    @Param('id') id: string,
  ) {
    const contexto: ContextoUsuario = req.usuario;
    return this.casoUso.restaurarExpedienteDocumental(contexto, id);
  }

  @Post('expedientes-documentales/:id/adjuntos')
  @PermisoRequerido('M06', 'escribir')
  async adjuntarDocumentoPdf(
    @Req() req: any,
    @Param('id') id: string,
    @Body() dto: AdjuntarDocumentoPdfDto,
  ) {
    const contexto: ContextoUsuario = req.usuario;
    return this.casoUso.adjuntarDocumentoPdf(contexto, id, dto);
  }

  @Post('expedientes-documentales/:id/salidas/:movimientoId/adjuntos')
  @PermisoRequerido('M06', 'escribir')
  async adjuntarDocumentoSalida(
    @Req() req: any,
    @Param('id') id: string,
    @Param('movimientoId') movimientoId: string,
    @Body() dto: AdjuntarDocumentoSalidaDto,
  ) {
    const contexto: ContextoUsuario = req.usuario;
    return this.casoUso.adjuntarDocumentoSalida(contexto, id, movimientoId, dto);
  }

  // ============================================================================
  // EXTRACCIÓN ASISTIDA Y VISTA PREVIA DE PDF (BORRADORES M06)
  // ============================================================================

  @Post('procesamientos-pdf')
  @PermisoRequerido('M06', 'escribir')
  async procesarPdfIngreso(
    @Req() req: any,
    @Body() dto: ProcesarPdfIngresoDto,
  ) {
    const contexto: ContextoUsuario = req.usuario;
    return this.casoUso.procesarPdfIngresoBorrador(contexto, dto);
  }

  @Get('procesamientos-pdf/:id')
  @PermisoRequerido('M06', 'consultar')
  async obtenerProcesamientoPdf(
    @Req() req: any,
    @Param('id') id: string,
  ) {
    const contexto: ContextoUsuario = req.usuario;
    return this.casoUso.obtenerProcesamientoPdf(contexto, id);
  }

  @Get('procesamientos-pdf/:id/visualizar')
  @PermisoRequerido('M06', 'consultar')
  async visualizarProcesamientoPdf(
    @Req() req: any,
    @Param('id') id: string,
    @Res() res: Response,
  ) {
    const contexto: ContextoUsuario = req.usuario;
    const proc = await this.casoUso.obtenerProcesamientoPdf(contexto, id);
    const rutaBase =
      process.env.RUTA_ALMACENAMIENTO_LOCAL ||
      path.resolve(process.cwd(), '../Base_Datos_Gestion_Operativa_v06/datos/archivos');
    const rutaFisica = path.join(rutaBase, 'borradores-pdf', path.basename(proc.rutaTemporal || ''));
    if (!fs.existsSync(rutaFisica)) {
      res.status(404).json({ message: 'El archivo PDF temporal del borrador ya no se encuentra disponible.' });
      return;
    }
    res.setHeader('Content-Type', proc.tipoMime || 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `inline; filename="${encodeURIComponent(proc.nombreOriginal || 'declaracion.pdf')}"`,
    );
    fs.createReadStream(rutaFisica).pipe(res);
  }

  @Post('procesamientos-pdf/:id/cancelar')
  @PermisoRequerido('M06', 'escribir')
  async cancelarProcesamientoPdf(
    @Req() req: any,
    @Param('id') id: string,
  ) {
    const contexto: ContextoUsuario = req.usuario;
    return this.casoUso.cancelarProcesamientoPdf(contexto, id);
  }
}
