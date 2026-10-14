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
    @Query('version') version: string | undefined,
    @Req() req: any,
    @Res() res: Response,
  ) {
    const usuario = req.usuario as ContextoUsuario;
    const numVer = version ? parseInt(version, 10) : undefined;
    const { rutaFisica, nombreOriginal, tipoMime, tamanoBytes } =
      await this.almacenamientoService.obtenerArchivoParaDescarga(usuario, versionId, numVer);

    res.setHeader('Content-Type', tipoMime);
    res.setHeader('Content-Length', tamanoBytes.toString());
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${encodeURIComponent(nombreOriginal)}"`,
    );

    res.sendFile(rutaFisica);
  }

  @Get('versiones/:id/visualizar')
  async visualizarVersion(
    @Param('id') versionId: string,
    @Query('version') version: string | undefined,
    @Req() req: any,
    @Res() res: Response,
  ) {
    const usuario = req.usuario as ContextoUsuario;
    const numVer = version ? parseInt(version, 10) : undefined;
    const { rutaFisica, nombreOriginal, tipoMime, tamanoBytes } =
      await this.almacenamientoService.obtenerArchivoParaDescarga(usuario, versionId, numVer);

    res.setHeader('Content-Type', tipoMime || 'application/pdf');
    res.setHeader('Content-Length', tamanoBytes.toString());
    res.setHeader(
      'Content-Disposition',
      `inline; filename="${encodeURIComponent(nombreOriginal)}"`,
    );

    res.sendFile(rutaFisica);
  }

  @Get(':id/versiones')
  async listarVersiones(
    @Param('id') documentoId: string,
    @Req() req: any,
  ) {
    const usuario = req.usuario as ContextoUsuario;
    return await this.almacenamientoService.listarVersionesDocumento(usuario, documentoId);
  }

  @Post(':id/versiones')
  async crearNuevaVersion(
    @Param('id') documentoId: string,
    @Body() body: { archivoBase64: string; nombreArchivo: string; tipoMime?: string; motivoCambio?: string },
    @Req() req: any,
  ) {
    if (!body.archivoBase64 || !body.nombreArchivo) {
      throw new ErrorDominio('El archivo en base64 y el nombre son obligatorios para versionar');
    }
    const cleanBase64 = body.archivoBase64.replace(/^data:[^;]+;base64,/, '');
    const buffer = Buffer.from(cleanBase64, 'base64');
    const usuario = req.usuario as ContextoUsuario;

    return await this.almacenamientoService.subirNuevaVersionDocumento(
      usuario,
      documentoId,
      body.nombreArchivo,
      body.tipoMime || 'application/pdf',
      buffer,
      body.motivoCambio,
    );
  }
}
