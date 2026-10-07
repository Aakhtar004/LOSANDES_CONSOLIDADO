import { Injectable, BadRequestException } from '@nestjs/common';
import { ContextoUsuario } from '@compartido/tipos/comunes';
import {
  ControlAccesoRepositorio,
  PersonaAcceso,
  VehiculoAcceso,
  AutorizacionAcceso,
  VisitaDeposito,
} from '../infraestructura/control-acceso.repositorio';
import {
  CrearPersonaAccesoDto,
  CrearVehiculoDto,
  CrearAutorizacionAccesoDto,
  RegistrarIngresoVisitaDto,
  RegistrarSalidaVisitaDto,
} from '../presentacion/dtos/control-acceso.dtos';

@Injectable()
export class GestionarControlAccesoCasoUso {
  constructor(private readonly repositorio: ControlAccesoRepositorio) {}

  // Personas
  async crearPersona(
    contexto: ContextoUsuario,
    dto: CrearPersonaAccesoDto,
  ): Promise<PersonaAcceso> {
    return this.repositorio.crearPersona(contexto, dto);
  }

  async listarPersonas(
    contexto: ContextoUsuario,
    busqueda?: string,
  ): Promise<PersonaAcceso[]> {
    return this.repositorio.listarPersonas(contexto, busqueda);
  }

  // Vehículos
  async crearVehiculo(
    contexto: ContextoUsuario,
    dto: CrearVehiculoDto,
  ): Promise<VehiculoAcceso> {
    return this.repositorio.crearVehiculo(contexto, dto);
  }

  async listarVehiculos(
    contexto: ContextoUsuario,
    busqueda?: string,
  ): Promise<VehiculoAcceso[]> {
    return this.repositorio.listarVehiculos(contexto, busqueda);
  }

  // Autorizaciones
  async crearAutorizacion(
    contexto: ContextoUsuario,
    dto: CrearAutorizacionAccesoDto,
  ): Promise<AutorizacionAcceso> {
    if (!dto.personaId && !dto.vehiculoId) {
      throw new BadRequestException('Debe asociar al menos una persona o un vehículo a la autorización');
    }

    const inicio = new Date(dto.vigenteDesde);
    const fin = new Date(dto.vigenteHasta);
    if (fin <= inicio) {
      throw new BadRequestException('La fecha final de vigencia debe ser posterior a la fecha de inicio');
    }

    return this.repositorio.crearAutorizacion(contexto, dto);
  }

  async revocarAutorizacion(
    contexto: ContextoUsuario,
    autorizacionId: string,
  ): Promise<AutorizacionAcceso> {
    return this.repositorio.revocarAutorizacion(contexto, autorizacionId);
  }

  async listarAutorizaciones(
    contexto: ContextoUsuario,
    filtros?: {
      almacenId?: string;
      estado?: string;
      soloVigentes?: boolean;
    },
  ): Promise<AutorizacionAcceso[]> {
    return this.repositorio.listarAutorizaciones(contexto, filtros);
  }

  // Visitas / Garita
  async registrarIngreso(
    contexto: ContextoUsuario,
    dto: RegistrarIngresoVisitaDto,
  ): Promise<VisitaDeposito> {
    if (!dto.personaId && !dto.vehiculoId) {
      throw new BadRequestException('Debe indicar la persona o el vehículo que ingresa');
    }

    return this.repositorio.registrarIngreso(contexto, dto);
  }

  async registrarSalida(
    contexto: ContextoUsuario,
    visitaId: string,
    dto?: RegistrarSalidaVisitaDto,
  ): Promise<VisitaDeposito> {
    return this.repositorio.registrarSalida(
      contexto,
      visitaId,
      dto,
    );
  }

  async listarVisitas(
    contexto: ContextoUsuario,
    filtros?: {
      almacenId?: string;
      soloActivas?: boolean;
      fechaInicio?: string;
      fechaFin?: string;
      busqueda?: string;
    },
  ): Promise<VisitaDeposito[]> {
    return this.repositorio.listarVisitas(contexto, filtros);
  }

  async obtenerResumen(
    contexto: ContextoUsuario,
    almacenId?: string,
  ) {
    return this.repositorio.obtenerResumen(contexto, almacenId);
  }
}
