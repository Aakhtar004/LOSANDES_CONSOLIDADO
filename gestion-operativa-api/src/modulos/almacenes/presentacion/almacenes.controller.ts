import { Controller, Get, Post, Body, Req, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@modulos/autenticacion/infraestructura/auth.guard';
import { RolesGuard, PermisoRequerido } from '@modulos/autenticacion/infraestructura/roles.guard';
import { ListarAlmacenesCasoUso, CrearAlmacenCasoUso } from '../aplicacion/listar-almacenes.caso-uso';
import { CrearAlmacenDto } from './dtos/almacen.dtos';
import { ContextoUsuario } from '@compartido/tipos/comunes';

@UseGuards(AuthGuard, RolesGuard)
@Controller('almacenes')
export class AlmacenesController {
  constructor(
    private readonly listarAlmacenesCasoUso: ListarAlmacenesCasoUso,
    private readonly crearAlmacenCasoUso: CrearAlmacenCasoUso,
  ) {}

  @PermisoRequerido('M03', 'consultar')
  @Get()
  async listar(@Req() req: any) {
    const usuario = req.usuario as ContextoUsuario;
    return await this.listarAlmacenesCasoUso.ejecutar(usuario.organizacionId);
  }

  @PermisoRequerido('M03', 'configurar')
  @Post()
  async crear(@Req() req: any, @Body() dto: CrearAlmacenDto) {
    const usuario = req.usuario as ContextoUsuario;
    return await this.crearAlmacenCasoUso.ejecutar(usuario, dto);
  }
}
