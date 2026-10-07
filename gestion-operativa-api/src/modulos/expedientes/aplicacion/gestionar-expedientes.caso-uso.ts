import { Injectable, BadRequestException } from '@nestjs/common';
import { ContextoUsuario } from '@compartido/tipos/comunes';
import {
  ExpedientesRepositorio,
  ExpedienteAduanero,
  DetalleExpediente,
  ActuacionExpediente,
  BloqueoExpediente,
  DocumentoExpediente,
  PlazoExpediente,
} from '../infraestructura/expedientes.repositorio';
import {
  CrearExpedienteDto,
  ActualizarEstadoExpedienteDto,
  RegistrarActuacionDto,
  VincularBloqueoInventarioDto,
  VincularDocumentoDto,
  CrearPlazoExpedienteDto,
  CumplirPlazoDto,
} from '../presentacion/dtos/expedientes.dtos';

@Injectable()
export class GestionarExpedientesCasoUso {
  constructor(private readonly repositorio: ExpedientesRepositorio) {}

  async crearExpediente(
    contexto: ContextoUsuario,
    dto: CrearExpedienteDto,
  ): Promise<ExpedienteAduanero> {
    return this.repositorio.crearExpediente(contexto, dto);
  }

  async actualizarEstado(
    contexto: ContextoUsuario,
    expedienteId: string,
    dto: ActualizarEstadoExpedienteDto,
  ): Promise<ExpedienteAduanero> {
    return this.repositorio.actualizarEstado(contexto, expedienteId, dto);
  }

  async listarExpedientes(
    contexto: ContextoUsuario,
    filtros?: { estado?: string; busqueda?: string },
  ): Promise<ExpedienteAduanero[]> {
    return this.repositorio.listarExpedientes(contexto, filtros);
  }

  async obtenerDetalle(
    contexto: ContextoUsuario,
    expedienteId: string,
  ): Promise<DetalleExpediente> {
    return this.repositorio.obtenerDetalle(contexto, expedienteId);
  }

  async registrarActuacion(
    contexto: ContextoUsuario,
    expedienteId: string,
    dto: RegistrarActuacionDto,
  ): Promise<ActuacionExpediente> {
    return this.repositorio.registrarActuacion(contexto, expedienteId, dto);
  }

  async vincularBloqueo(
    contexto: ContextoUsuario,
    expedienteId: string,
    dto: VincularBloqueoInventarioDto,
  ): Promise<BloqueoExpediente> {
    return this.repositorio.vincularBloqueo(contexto, expedienteId, dto);
  }

  async vincularDocumento(
    contexto: ContextoUsuario,
    expedienteId: string,
    dto: VincularDocumentoDto,
  ): Promise<DocumentoExpediente> {
    return this.repositorio.vincularDocumento(contexto, expedienteId, dto);
  }

  async crearPlazo(
    contexto: ContextoUsuario,
    expedienteId: string,
    dto: CrearPlazoExpedienteDto,
  ): Promise<PlazoExpediente> {
    return this.repositorio.crearPlazo(contexto, expedienteId, dto);
  }

  async cumplirPlazo(
    contexto: ContextoUsuario,
    plazoId: string,
    dto?: CumplirPlazoDto,
  ): Promise<PlazoExpediente> {
    return this.repositorio.cumplirPlazo(contexto, plazoId, dto);
  }

  async obtenerResumen(contexto: ContextoUsuario) {
    return this.repositorio.obtenerResumen(contexto);
  }
}
