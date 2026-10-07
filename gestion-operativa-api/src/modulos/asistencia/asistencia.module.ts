import { Module } from '@nestjs/common';
import { AsistenciaController } from './presentacion/asistencia.controller';
import { AsistenciaRepositorio } from './infraestructura/asistencia.repositorio';
import { GestionarAsistenciaCasoUso } from './aplicacion/gestionar-asistencia.caso-uso';
import { AutenticacionModule } from '@modulos/autenticacion/autenticacion.module';

@Module({
  imports: [AutenticacionModule],
  controllers: [AsistenciaController],
  providers: [AsistenciaRepositorio, GestionarAsistenciaCasoUso],
  exports: [AsistenciaRepositorio, GestionarAsistenciaCasoUso],
})
export class AsistenciaModule {}
