import { Module } from '@nestjs/common';
import { ArchivoController } from './presentacion/archivo.controller';
import { ArchivoRepositorio } from './infraestructura/archivo.repositorio';
import { GestionarArchivoCasoUso } from './aplicacion/gestionar-archivo.caso-uso';
import { ExtractorPdfDeclaracionService } from './infraestructura/extractor-pdf-declaracion.service';
import { AutenticacionModule } from '@modulos/autenticacion/autenticacion.module';
import { IntegracionesIaModule } from '@modulos/integraciones-ia/integraciones-ia.module';

@Module({
  imports: [AutenticacionModule, IntegracionesIaModule],
  controllers: [ArchivoController],
  providers: [ArchivoRepositorio, GestionarArchivoCasoUso, ExtractorPdfDeclaracionService],
  exports: [ArchivoRepositorio, GestionarArchivoCasoUso, ExtractorPdfDeclaracionService],
})
export class ArchivoModule {}
