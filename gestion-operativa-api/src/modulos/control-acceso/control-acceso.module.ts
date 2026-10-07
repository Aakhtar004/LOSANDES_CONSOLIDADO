import { Module } from '@nestjs/common';
import { ControlAccesoController } from './presentacion/control-acceso.controller';
import { ControlAccesoRepositorio } from './infraestructura/control-acceso.repositorio';
import { GestionarControlAccesoCasoUso } from './aplicacion/gestionar-control-acceso.caso-uso';
import { AutenticacionModule } from '@modulos/autenticacion/autenticacion.module';

@Module({
  imports: [AutenticacionModule],
  controllers: [ControlAccesoController],
  providers: [ControlAccesoRepositorio, GestionarControlAccesoCasoUso],
  exports: [ControlAccesoRepositorio, GestionarControlAccesoCasoUso],
})
export class ControlAccesoModule {}
