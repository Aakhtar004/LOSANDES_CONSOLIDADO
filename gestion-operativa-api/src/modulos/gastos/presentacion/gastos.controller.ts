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
import { GestionarGastosCasoUso } from '../aplicacion/gestionar-gastos.caso-uso';
import {
  CrearCategoriaGastoDto,
  CrearGastoUsuarioDto,
  ActualizarGastoUsuarioDto,
  DecisionGastoDto,
  ContabilizarGastoDto,
  FiltroGastosDto,
} from './dtos/gastos.dtos';

@Controller('gastos')
@UseGuards(AuthGuard, RolesGuard)
export class GastosController {
  constructor(private readonly casoUso: GestionarGastosCasoUso) {}

  // ================= CATEGORÍAS =================

  @Get('categorias')
  @PermisoRequerido('M01', 'consultar')
  async listarCategorias(@Req() req: { usuario: ContextoUsuario }) {
    return await this.casoUso.listarCategorias(req.usuario);
  }

  @Post('categorias')
  @PermisoRequerido('M01', 'escribir')
  async crearCategoria(
    @Req() req: { usuario: ContextoUsuario },
    @Body() dto: CrearCategoriaGastoDto,
  ) {
    return await this.casoUso.crearCategoria(req.usuario, dto);
  }

  // ================= RESUMEN / MÉTRICAS =================

  @Get('resumen')
  @PermisoRequerido('M01', 'consultar')
  async obtenerResumen(@Req() req: { usuario: ContextoUsuario }) {
    return await this.casoUso.obtenerResumen(req.usuario);
  }

  // ================= GASTOS OPERATIVOS =================

  @Get()
  @PermisoRequerido('M01', 'consultar')
  async listarGastos(
    @Req() req: { usuario: ContextoUsuario },
    @Query() filtro: FiltroGastosDto,
  ) {
    return await this.casoUso.listarGastos(req.usuario, filtro);
  }

  @Get(':id')
  @PermisoRequerido('M01', 'consultar')
  async obtenerGastoPorId(@Req() req: { usuario: ContextoUsuario }, @Param('id') id: string) {
    return await this.casoUso.obtenerGastoPorId(req.usuario, id);
  }

  @Post()
  @PermisoRequerido('M01', 'escribir')
  async crearGasto(
    @Req() req: { usuario: ContextoUsuario },
    @Body() dto: CrearGastoUsuarioDto,
  ) {
    return await this.casoUso.crearGasto(req.usuario, dto);
  }

  @Put(':id')
  @PermisoRequerido('M01', 'escribir')
  async actualizarGasto(
    @Req() req: { usuario: ContextoUsuario },
    @Param('id') id: string,
    @Body() dto: ActualizarGastoUsuarioDto,
  ) {
    return await this.casoUso.actualizarGasto(req.usuario, id, dto);
  }

  @Post(':id/enviar')
  @PermisoRequerido('M01', 'escribir')
  async enviarGasto(
    @Req() req: { usuario: ContextoUsuario },
    @Param('id') id: string,
    @Body() dto: DecisionGastoDto,
  ) {
    return await this.casoUso.enviarGastoARevision(req.usuario, id, dto);
  }

  @Post(':id/aprobar')
  @PermisoRequerido('M01', 'aprobar')
  async aprobarGasto(
    @Req() req: { usuario: ContextoUsuario },
    @Param('id') id: string,
    @Body() dto: DecisionGastoDto,
  ) {
    return await this.casoUso.aprobarGasto(req.usuario, id, dto);
  }

  @Post(':id/rechazar')
  @PermisoRequerido('M01', 'aprobar')
  async rechazarGasto(
    @Req() req: { usuario: ContextoUsuario },
    @Param('id') id: string,
    @Body() dto: DecisionGastoDto,
  ) {
    return await this.casoUso.rechazarGasto(req.usuario, id, dto);
  }

  @Post(':id/contabilizar')
  @PermisoRequerido('M00', 'contabilizar')
  async contabilizarGasto(
    @Req() req: { usuario: ContextoUsuario },
    @Param('id') id: string,
    @Body() dto: ContabilizarGastoDto,
  ) {
    return await this.casoUso.contabilizarGasto(req.usuario, id, dto);
  }
}
