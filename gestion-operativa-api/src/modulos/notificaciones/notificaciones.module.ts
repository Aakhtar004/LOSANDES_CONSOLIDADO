import { Module } from '@nestjs/common';
import { NotificacionesController } from './presentacion/notificaciones.controller';
import { NotificacionesRepositorio } from './infraestructura/notificaciones.repositorio';
import { ConsultarNotificacionesCasoUso } from './aplicacion/consultar-notificaciones.caso-uso';
import { GestionarLecturaCasoUso, GestionarArchivoCasoUso } from './aplicacion/gestionar-lectura.caso-uso';
import { ProcesadorOutboxService } from './aplicacion/procesador-outbox.service';
import { AutenticacionModule } from '@modulos/autenticacion/autenticacion.module';

@Module({
  imports: [AutenticacionModule],
  controllers: [NotificacionesController],
  providers: [
    NotificacionesRepositorio,
    ConsultarNotificacionesCasoUso,
    GestionarLecturaCasoUso,
    GestionarArchivoCasoUso,
    ProcesadorOutboxService,
  ],
  exports: [NotificacionesRepositorio, ConsultarNotificacionesCasoUso],
})
export class NotificacionesModule {}
