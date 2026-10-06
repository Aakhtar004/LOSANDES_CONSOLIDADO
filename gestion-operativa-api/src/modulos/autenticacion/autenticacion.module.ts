import { Module } from '@nestjs/common';
import { AutenticacionController } from './presentacion/autenticacion.controller';
import { AutenticacionRepositorio } from './infraestructura/autenticacion.repositorio';
import { IniciarSesionCasoUso } from './aplicacion/iniciar-sesion.caso-uso';
import { CerrarSesionCasoUso } from './aplicacion/cerrar-sesion.caso-uso';
import { CambiarContrasenaCasoUso } from './aplicacion/cambiar-contrasena.caso-uso';
import { VerificarSesionCasoUso } from './aplicacion/verificar-sesion.caso-uso';
import { InicializarAdminCasoUso } from './aplicacion/inicializar-admin.caso-uso';
import { AuthGuard } from './infraestructura/auth.guard';
import { RolesGuard } from './infraestructura/roles.guard';

@Module({
  controllers: [AutenticacionController],
  providers: [
    AutenticacionRepositorio,
    IniciarSesionCasoUso,
    CerrarSesionCasoUso,
    CambiarContrasenaCasoUso,
    VerificarSesionCasoUso,
    InicializarAdminCasoUso,
    AuthGuard,
    RolesGuard,
  ],
  exports: [AuthGuard, RolesGuard, VerificarSesionCasoUso, AutenticacionRepositorio],
})
export class AutenticacionModule {}
