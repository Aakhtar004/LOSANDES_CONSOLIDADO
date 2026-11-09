import { Injectable, BadRequestException } from '@nestjs/common';
import { ContextoUsuario } from '@compartido/tipos/comunes';
import {
  ArchivoRepositorio,
  UbicacionArchivo,
  RegistroArchivo,
  DetalleRegistroArchivo,
  PrestamoArchivo,
  DocumentoArchivo,
} from '../infraestructura/archivo.repositorio';
import {
  CrearUbicacionArchivoDto,
  CrearRegistroArchivoDto,
  RegistrarPrestamoDto,
  RegistrarDevolucionDto,
  RegistrarTrasladoDto,
  VincularDocumentoDigitalDto,
} from '../presentacion/dtos/archivo.dtos';

@Injectable()
export class GestionarArchivoCasoUso {
  constructor(private readonly repositorio: ArchivoRepositorio) {}

  async crearUbicacion(
    contexto: ContextoUsuario,
    dto: CrearUbicacionArchivoDto,
  ): Promise<UbicacionArchivo> {
    return this.repositorio.crearUbicacion(contexto, dto);
  }

  async listarUbicaciones(contexto: ContextoUsuario): Promise<UbicacionArchivo[]> {
    return this.repositorio.listarUbicaciones(contexto);
  }

  async crearRegistro(
    contexto: ContextoUsuario,
    dto: CrearRegistroArchivoDto,
  ): Promise<RegistroArchivo> {
    return this.repositorio.crearRegistro(contexto, dto);
  }

  async listarRegistros(
    contexto: ContextoUsuario,
    filtros?: {
      clasificacion?: string;
      estado?: string;
      ubicacionFisicaId?: string;
      busqueda?: string;
      anio?: string;
    },
  ): Promise<RegistroArchivo[]> {
    return this.repositorio.listarRegistros(contexto, filtros);
  }

  async obtenerDetalle(
    contexto: ContextoUsuario,
    registroId: string,
  ): Promise<DetalleRegistroArchivo> {
    return this.repositorio.obtenerDetalle(contexto, registroId);
  }

  async registrarPrestamo(
    contexto: ContextoUsuario,
    registroId: string,
    dto: RegistrarPrestamoDto,
  ): Promise<PrestamoArchivo> {
    return this.repositorio.registrarPrestamo(contexto, registroId, dto);
  }

  async registrarDevolucion(
    contexto: ContextoUsuario,
    prestamoId: string,
    dto?: RegistrarDevolucionDto,
  ): Promise<PrestamoArchivo> {
    return this.repositorio.registrarDevolucion(contexto, prestamoId, dto);
  }

  async registrarTraslado(
    contexto: ContextoUsuario,
    registroId: string,
    dto: RegistrarTrasladoDto,
  ): Promise<RegistroArchivo> {
    return this.repositorio.registrarTraslado(contexto, registroId, dto);
  }

  async vincularDocumento(
    contexto: ContextoUsuario,
    registroId: string,
    dto: VincularDocumentoDigitalDto,
  ): Promise<DocumentoArchivo> {
    return this.repositorio.vincularDocumento(contexto, registroId, dto);
  }

  async obtenerResumen(contexto: ContextoUsuario) {
    return this.repositorio.obtenerResumen(contexto);
  }

  // ============================================================================
  // MÓDULO DE CONTROL DOCUMENTAL DE INGRESOS Y SALIDAS
  // ============================================================================

  async listarExpedientesDocumentales(
    contexto: ContextoUsuario,
    filtros: any,
  ) {
    return this.repositorio.listarExpedientesDocumentales(contexto, filtros);
  }

  async crearExpedienteDocumental(
    contexto: ContextoUsuario,
    dto: any,
  ) {
    return this.repositorio.crearExpedienteDocumental(contexto, dto);
  }

  async obtenerExpedienteDocumental(
    contexto: ContextoUsuario,
    id: string,
  ) {
    return this.repositorio.obtenerExpedienteDocumental(contexto, id);
  }

  async actualizarExpedienteDocumental(
    contexto: ContextoUsuario,
    id: string,
    dto: any,
  ) {
    return this.repositorio.actualizarExpedienteDocumental(contexto, id, dto);
  }

  async eliminarExpedienteDocumental(
    contexto: ContextoUsuario,
    id: string,
    dto: any,
  ) {
    return this.repositorio.eliminarExpedienteDocumental(contexto, id, dto);
  }

  async restaurarExpedienteDocumental(
    contexto: ContextoUsuario,
    id: string,
  ) {
    return this.repositorio.restaurarExpedienteDocumental(contexto, id);
  }

  async adjuntarDocumentoPdf(
    contexto: ContextoUsuario,
    expedienteId: string,
    dto: any,
  ) {
    return this.repositorio.adjuntarDocumentoPdf(contexto, expedienteId, dto);
  }

  async adjuntarDocumentoSalida(
    contexto: ContextoUsuario,
    expedienteId: string,
    movimientoId: string,
    dto: any,
  ) {
    return this.repositorio.adjuntarDocumentoSalida(contexto, expedienteId, movimientoId, dto);
  }

  async exportarExpedientesDocumentalesCsv(
    contexto: ContextoUsuario,
    filtros: any,
  ) {
    return this.repositorio.exportarExpedientesDocumentalesCsv(contexto, filtros);
  }

  async procesarPdfIngresoBorrador(contexto: ContextoUsuario, dto: any) {
    return this.repositorio.procesarPdfIngresoBorrador(contexto, dto);
  }

  async obtenerProcesamientoPdf(contexto: ContextoUsuario, id: string) {
    return this.repositorio.obtenerProcesamientoPdf(contexto, id);
  }

  async cancelarProcesamientoPdf(contexto: ContextoUsuario, id: string) {
    return this.repositorio.cancelarProcesamientoPdf(contexto, id);
  }
}
