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
}
