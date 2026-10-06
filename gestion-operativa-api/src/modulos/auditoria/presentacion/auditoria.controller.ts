import {
  Controller,
  Get,
  Post,
  Param,
  Query,
  Req,
  Res,
  UseGuards,
  Header,
} from '@nestjs/common';
import { Response } from 'express';
import { AuthGuard } from '@modulos/autenticacion/infraestructura/auth.guard';
import { RolesGuard, PermisoRequerido } from '@modulos/autenticacion/infraestructura/roles.guard';
import { ConsultarAuditoriaCasoUso, ExportarAuditoriaCasoUso } from '../aplicacion/consultar-auditoria.caso-uso';
import { ConsultarAuditoriaDto, ExportarAuditoriaDto } from './dtos/consultar-auditoria.dto';
import { ContextoUsuario } from '@compartido/tipos/comunes';

@UseGuards(AuthGuard, RolesGuard)
@Controller('auditoria')
export class AuditoriaController {
  constructor(
    private readonly consultarAuditoriaCasoUso: ConsultarAuditoriaCasoUso,
    private readonly exportarAuditoriaCasoUso: ExportarAuditoriaCasoUso,
  ) {}

  @PermisoRequerido('transversal', 'consultar')
  @Get()
  async listar(@Req() req: any, @Query() filtros: ConsultarAuditoriaDto) {
    const usuario = req.usuario as ContextoUsuario;
    return await this.consultarAuditoriaCasoUso.ejecutar(usuario.organizacionId, filtros);
  }

  @PermisoRequerido('transversal', 'exportar')
  @Post('exportaciones')
  async exportar(
    @Req() req: any,
    @Query() filtros: ExportarAuditoriaDto,
    @Res() res: Response,
  ) {
    const usuario = req.usuario as ContextoUsuario;
    const resultado = await this.exportarAuditoriaCasoUso.ejecutar(usuario.organizacionId, filtros);

    res.setHeader('Content-Type', resultado.tipoMime);
    res.setHeader('Content-Disposition', `attachment; filename="${resultado.nombreArchivo}"`);
    res.send(resultado.contenido);
  }

  @PermisoRequerido('transversal', 'consultar')
  @Get(':id')
  async obtenerDetalle(@Req() req: any, @Param('id') id: string) {
    const usuario = req.usuario as ContextoUsuario;
    return await this.consultarAuditoriaCasoUso.obtenerPorId(usuario.organizacionId, id);
  }
}
