import { Module } from '@nestjs/common';
import { ExpedientesController } from './presentacion/expedientes.controller';
import { ExpedientesRepositorio } from './infraestructura/expedientes.repositorio';
import { GestionarExpedientesCasoUso } from './aplicacion/gestionar-expedientes.caso-uso';
import { AutenticacionModule } from '@modulos/autenticacion/autenticacion.module';

@Module({
  imports: [AutenticacionModule],
  controllers: [ExpedientesController],
  providers: [ExpedientesRepositorio, GestionarExpedientesCasoUso],
  exports: [ExpedientesRepositorio, GestionarExpedientesCasoUso],
})
export class ExpedientesModule {}
