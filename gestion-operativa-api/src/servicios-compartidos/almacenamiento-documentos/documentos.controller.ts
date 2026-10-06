import {
  Controller,
  Post,
  Get,
  Param,
  UseInterceptors,
  UploadedFile,
  Body,
  Req,
  Res,
  UseGuards,
  Query,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Response } from 'express';
import { AuthGuard } from '@modulos/autenticacion/infraestructura/auth.guard';
import { AlmacenamientoLocalService } from './almacenamiento-local.service';
import { ContextoUsuario } from '@compartido/tipos/comunes';
import { ErrorDominio } from '@compartido/errores/errores';

@UseGuards(AuthGuard)
@Controller('documentos')
export class DocumentosController {
  constructor(private readonly almacenamientoService: AlmacenamientoLocalService) {}

  @Post('cargar')
  @UseInterceptors(
    FileInterceptor('archivo', {
      limits: { fileSize: 25 * 1024 * 1024 }, // 25 MB max
    }),
  )
  async cargarArchivo(
    @UploadedFile() archivo: Express.Multer.File,
    @Body('contenedorId') contenedorId: string,
    @Req() req: any,
  ) {
    if (!archivo) {
      throw new ErrorDominio('No se adjuntó ningún archivo para cargar');
    }
    const contenedor = contenedorId || 'documentos-deposito';
    const usuario = req.usuario as ContextoUsuario;

    return await this.almacenamientoService.guardarArchivoPrivado(
      usuario,
      contenedor,
      archivo.originalname,
      archivo.mimetype,
      archivo.buffer,
    );
  }

  @Get('versiones/:id/descargar')
  async descargarVersion(
    @Param('id') versionId: string,
    @Req() req: any,
    @Res() res: Response,
  ) {
    const usuario = req.usuario as ContextoUsuario;
    const { rutaFisica, nombreOriginal, tipoMime, tamanoBytes } =
      await this.almacenamientoService.obtenerArchivoParaDescarga(usuario, versionId);

    res.setHeader('Content-Type', tipoMime);
    res.setHeader('Content-Length', tamanoBytes.toString());
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${encodeURIComponent(nombreOriginal)}"`,
    );

    res.sendFile(rutaFisica);
  }
}
