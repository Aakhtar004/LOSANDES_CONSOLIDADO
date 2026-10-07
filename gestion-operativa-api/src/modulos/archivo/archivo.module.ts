import { Module } from '@nestjs/common';
import { ArchivoController } from './presentacion/archivo.controller';
import { ArchivoRepositorio } from './infraestructura/archivo.repositorio';
import { GestionarArchivoCasoUso } from './aplicacion/gestionar-archivo.caso-uso';
import { AutenticacionModule } from '@modulos/autenticacion/autenticacion.module';

@Module({
  imports: [AutenticacionModule],
  controllers: [ArchivoController],
  providers: [ArchivoRepositorio, GestionarArchivoCasoUso],
  exports: [ArchivoRepositorio, GestionarArchivoCasoUso],
})
export class ArchivoModule {}
