import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { ContextoUsuario } from '@compartido/tipos/comunes';
import {
  GastosRepositorio,
  GastoUsuarioResponseDto,
  CategoriaGastoResponseDto,
  ResumenGastosResponseDto,
} from '../infraestructura/gastos.repositorio';
import {
  CrearCategoriaGastoDto,
  CrearGastoUsuarioDto,
  ActualizarGastoUsuarioDto,
  DecisionGastoDto,
  ContabilizarGastoDto,
  FiltroGastosDto,
} from '../presentacion/dtos/gastos.dtos';

@Injectable()
export class GestionarGastosCasoUso {
  constructor(private readonly repositorio: GastosRepositorio) {}

  async crearCategoria(
    contexto: Partial<ContextoUsuario>,
    dto: CrearCategoriaGastoDto,
  ): Promise<CategoriaGastoResponseDto> {
    return this.repositorio.crearCategoria(contexto, dto);
  }

  async listarCategorias(contexto: Partial<ContextoUsuario>): Promise<CategoriaGastoResponseDto[]> {
    return this.repositorio.listarCategorias(contexto);
  }

  async crearGasto(
    contexto: Partial<ContextoUsuario>,
    dto: CrearGastoUsuarioDto,
  ): Promise<GastoUsuarioResponseDto> {
    if (dto.importe <= 0) {
      throw new BadRequestException('El importe del gasto debe ser estrictamente positivo');
    }
    return this.repositorio.crearGasto(contexto, dto);
  }

  async actualizarGasto(
    contexto: Partial<ContextoUsuario>,
    gastoId: string,
    dto: ActualizarGastoUsuarioDto,
  ): Promise<GastoUsuarioResponseDto> {
    return this.repositorio.actualizarGasto(contexto, gastoId, dto);
  }

  async enviarGastoARevision(
    contexto: Partial<ContextoUsuario>,
    gastoId: string,
    dto?: DecisionGastoDto,
  ): Promise<GastoUsuarioResponseDto> {
    return this.repositorio.registrarDecisionYTransicion(
      contexto,
      gastoId,
      'enviado',
      dto?.motivo,
    );
  }

  async aprobarGasto(
    contexto: Partial<ContextoUsuario>,
    gastoId: string,
    dto?: DecisionGastoDto,
  ): Promise<GastoUsuarioResponseDto> {
    return this.repositorio.registrarDecisionYTransicion(
      contexto,
      gastoId,
      'aprobado',
      dto?.motivo,
    );
  }

  async rechazarGasto(
    contexto: Partial<ContextoUsuario>,
    gastoId: string,
    dto: DecisionGastoDto,
  ): Promise<GastoUsuarioResponseDto> {
    if (!dto.motivo || dto.motivo.trim().length < 3) {
      throw new BadRequestException('Debe indicar un motivo de rechazo claro (mínimo 3 caracteres)');
    }
    return this.repositorio.registrarDecisionYTransicion(
      contexto,
      gastoId,
      'rechazado',
      dto.motivo,
    );
  }

  async contabilizarGasto(
    contexto: Partial<ContextoUsuario>,
    gastoId: string,
    dto: ContabilizarGastoDto,
  ): Promise<GastoUsuarioResponseDto> {
    return this.repositorio.contabilizarGasto(
      contexto,
      gastoId,
      dto.cuentaFinancieraId,
      dto.motivo,
    );
  }

  async listarGastos(
    contexto: Partial<ContextoUsuario>,
    filtro: FiltroGastosDto,
  ): Promise<GastoUsuarioResponseDto[]> {
    return this.repositorio.listarGastos(contexto, filtro);
  }

  async obtenerGastoPorId(
    contexto: Partial<ContextoUsuario>,
    gastoId: string,
  ): Promise<GastoUsuarioResponseDto> {
    return this.repositorio.obtenerGastoPorId(contexto, gastoId);
  }

  async obtenerResumen(contexto: Partial<ContextoUsuario>): Promise<ResumenGastosResponseDto> {
    return this.repositorio.obtenerResumen(contexto);
  }
}
