import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { ContextoUsuario } from '@compartido/tipos/comunes';
import {
  AsistenciaRepositorio,
  HorarioAsistenciaResponseDto,
  ExcepcionAsistenciaResponseDto,
  JornadaAsistenciaResponseDto,
  ResumenAsistenciaResponseDto,
} from '../infraestructura/asistencia.repositorio';
import {
  CrearHorarioDto,
  AsignarHorarioDto,
  CrearExcepcionDto,
  RegistrarEntradaDto,
  RegistrarSalidaDto,
  CorregirJornadaDto,
  FiltroJornadasDto,
} from '../presentacion/dtos/asistencia.dtos';

@Injectable()
export class GestionarAsistenciaCasoUso {
  constructor(private readonly repositorio: AsistenciaRepositorio) {}

  // ================= HORARIOS =================

  async crearHorario(
    contexto: Partial<ContextoUsuario>,
    dto: CrearHorarioDto,
  ): Promise<HorarioAsistenciaResponseDto> {
    return this.repositorio.crearHorario(contexto, dto);
  }

  async listarHorarios(contexto: Partial<ContextoUsuario>): Promise<HorarioAsistenciaResponseDto[]> {
    return this.repositorio.listarHorarios(contexto);
  }

  async asignarHorario(contexto: Partial<ContextoUsuario>, dto: AsignarHorarioDto): Promise<any> {
    return this.repositorio.asignarHorario(contexto, dto);
  }

  // ================= EXCEPCIONES =================

  async crearExcepcion(
    contexto: Partial<ContextoUsuario>,
    dto: CrearExcepcionDto,
  ): Promise<ExcepcionAsistenciaResponseDto> {
    return this.repositorio.crearExcepcion(contexto, dto);
  }

  async listarExcepciones(contexto: Partial<ContextoUsuario>): Promise<ExcepcionAsistenciaResponseDto[]> {
    return this.repositorio.listarExcepciones(contexto);
  }

  // ================= MARCACIONES =================

  async registrarEntrada(
    contexto: Partial<ContextoUsuario>,
    dto: RegistrarEntradaDto,
  ): Promise<JornadaAsistenciaResponseDto> {
    return this.repositorio.registrarEntrada(contexto, dto);
  }

  async registrarSalida(
    contexto: Partial<ContextoUsuario>,
    dto: RegistrarSalidaDto,
  ): Promise<JornadaAsistenciaResponseDto> {
    return this.repositorio.registrarSalida(contexto, dto);
  }

  async corregirJornada(
    contexto: Partial<ContextoUsuario>,
    jornadaId: string,
    dto: CorregirJornadaDto,
  ): Promise<JornadaAsistenciaResponseDto> {
    if (!dto.motivo || dto.motivo.trim().length < 3) {
      throw new BadRequestException('El motivo de la corrección es obligatorio (mínimo 3 caracteres)');
    }
    return this.repositorio.corregirJornada(contexto, jornadaId, dto);
  }

  // ================= CONSULTAS Y RESÚMENES =================

  async listarJornadas(
    contexto: Partial<ContextoUsuario>,
    filtro: FiltroJornadasDto,
  ): Promise<JornadaAsistenciaResponseDto[]> {
    return this.repositorio.listarJornadas(contexto, filtro);
  }

  async obtenerResumen(contexto: Partial<ContextoUsuario>): Promise<ResumenAsistenciaResponseDto> {
    return this.repositorio.obtenerResumen(contexto);
  }
}
