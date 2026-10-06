import {
  Controller,
  Post,
  Get,
  Body,
  Req,
  Res,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { IniciarSesionCasoUso } from '../aplicacion/iniciar-sesion.caso-uso';
import { CerrarSesionCasoUso } from '../aplicacion/cerrar-sesion.caso-uso';
import { CambiarContrasenaCasoUso } from '../aplicacion/cambiar-contrasena.caso-uso';
import { InicializarAdminCasoUso } from '../aplicacion/inicializar-admin.caso-uso';
import { IniciarSesionDto, CambiarContrasenaDto, InicializarAdminDto } from './dtos/autenticacion.dtos';
import { AuthGuard } from '../infraestructura/auth.guard';
import { ContextoUsuario } from '@compartido/tipos/comunes';

@Controller('autenticacion')
export class AutenticacionController {
  constructor(
    private readonly iniciarSesionCasoUso: IniciarSesionCasoUso,
    private readonly cerrarSesionCasoUso: CerrarSesionCasoUso,
    private readonly cambiarContrasenaCasoUso: CambiarContrasenaCasoUso,
    private readonly inicializarAdminCasoUso: InicializarAdminCasoUso,
  ) {}

  @Get('estado-inicial')
  async estadoInicial() {
    return await this.inicializarAdminCasoUso.consultarEstadoInicial();
  }

  @Post('inicializar-administrador')
  async inicializarAdministrador(@Body() dto: InicializarAdminDto) {
    return await this.inicializarAdminCasoUso.ejecutar(dto);
  }

  @Post('iniciar-sesion')
  @HttpCode(HttpStatus.OK)
  async iniciarSesion(
    @Body() dto: IniciarSesionDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const ipOrigen = (req.headers['x-forwarded-for'] as string) || req.ip;
    const solicitudId = req.headers['x-solicitud-id'] as string;

    const resultado = await this.iniciarSesionCasoUso.ejecutar(dto, 'web', ipOrigen, solicitudId);

    // Configurar cookie segura HttpOnly
    res.cookie('sesion_token', resultado.tokenSesion, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      maxAge: 24 * 60 * 60 * 1000,
      path: '/',
    });

    return {
      token: resultado.tokenSesion,
      usuario: resultado.usuario,
      organizaciones: resultado.organizaciones,
      organizacionActivaId: resultado.organizacionActivaId,
    };
  }

  @Post('cerrar-sesion')
  @HttpCode(HttpStatus.OK)
  async cerrarSesion(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    let token = req.cookies?.['sesion_token'];
    if (!token && req.headers.authorization) {
      const parts = req.headers.authorization.split(' ');
      if (parts.length === 2) token = parts[1];
    }

    if (token) {
      const ipOrigen = (req.headers['x-forwarded-for'] as string) || req.ip;
      const solicitudId = req.headers['x-solicitud-id'] as string;
      await this.cerrarSesionCasoUso.ejecutar(token, ipOrigen, solicitudId);
    }

    res.clearCookie('sesion_token', { path: '/' });
    return { mensaje: 'Sesión finalizada correctamente' };
  }

  @UseGuards(AuthGuard)
  @Get('sesion')
  async obtenerSesion(@Req() req: any) {
    const usuario = req.usuario as ContextoUsuario;
    return {
      usuario: {
        id: usuario.usuarioId,
        correo: usuario.correo,
        nombreCompleto: usuario.nombreCompleto,
        roles: usuario.roles,
        permisos: usuario.permisos,
      },
      organizacionActivaId: usuario.organizacionId,
      organizaciones: req.organizaciones,
    };
  }

  @UseGuards(AuthGuard)
  @Post('cambiar-contrasena')
  @HttpCode(HttpStatus.OK)
  async cambiarContrasena(
    @Body() dto: CambiarContrasenaDto,
    @Req() req: any,
    @Res({ passthrough: true }) res: Response,
  ) {
    const usuario = req.usuario as ContextoUsuario;
    const ipOrigen = (req.headers['x-forwarded-for'] as string) || req.ip;
    const solicitudId = req.headers['x-solicitud-id'] as string;

    await this.cambiarContrasenaCasoUso.ejecutar(usuario.usuarioId, dto, ipOrigen, solicitudId);
    res.clearCookie('sesion_token', { path: '/' });

    return { mensaje: 'Contraseña actualizada correctamente. Por favor inicie sesión nuevamente.' };
  }
}
