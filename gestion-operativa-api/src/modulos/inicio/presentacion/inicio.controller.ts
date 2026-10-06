import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@modulos/autenticacion/infraestructura/auth.guard';
import { ObtenerResumenInicioCasoUso } from '../aplicacion/obtener-resumen.caso-uso';
import { ContextoUsuario } from '@compartido/tipos/comunes';

@UseGuards(AuthGuard)
@Controller('inicio')
export class InicioController {
  constructor(private readonly obtenerResumenCasoUso: ObtenerResumenInicioCasoUso) {}

  @Get('resumen')
  async obtenerResumen(@Req() req: any) {
    const usuario = req.usuario as ContextoUsuario;
    return await this.obtenerResumenCasoUso.ejecutar(usuario);
  }
}
