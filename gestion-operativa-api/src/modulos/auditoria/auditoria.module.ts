import { Module } from '@nestjs/common';
import { AuditoriaController } from './presentacion/auditoria.controller';
import { AuditoriaRepositorio } from './infraestructura/auditoria.repositorio';
import { ConsultarAuditoriaCasoUso, ExportarAuditoriaCasoUso } from './aplicacion/consultar-auditoria.caso-uso';
import { AutenticacionModule } from '@modulos/autenticacion/autenticacion.module';

@Module({
  imports: [AutenticacionModule],
  controllers: [AuditoriaController],
  providers: [AuditoriaRepositorio, ConsultarAuditoriaCasoUso, ExportarAuditoriaCasoUso],
  exports: [AuditoriaRepositorio, ConsultarAuditoriaCasoUso],
})
export class AuditoriaModule {}
