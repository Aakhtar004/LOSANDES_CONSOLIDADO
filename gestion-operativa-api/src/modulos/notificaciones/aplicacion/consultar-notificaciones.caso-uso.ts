import { Injectable } from '@nestjs/common';
import { NotificacionesRepositorio, NotificacionItem } from '../infraestructura/notificaciones.repositorio';
import { ConsultarNotificacionesDto } from '../presentacion/dtos/notificaciones.dtos';
import { UUID, ResultadoPaginado } from '@compartido/tipos/comunes';
import { ErrorEntidadNoEncontrada } from '@compartido/errores/errores';

@Injectable()
export class ConsultarNotificacionesCasoUso {
  constructor(private readonly repositorio: NotificacionesRepositorio) {}

  async ejecutar(
    organizacionId: UUID,
    usuarioId: UUID,
    filtros: ConsultarNotificacionesDto,
  ): Promise<ResultadoPaginado<NotificacionItem>> {
    return await this.repositorio.listarNotificaciones(organizacionId, usuarioId, filtros);
  }

  async contarNoLeidas(organizacionId: UUID, usuarioId: UUID): Promise<{ totalNoLeidas: number }> {
    const totalNoLeidas = await this.repositorio.contarNoLeidas(organizacionId, usuarioId);
    return { totalNoLeidas };
  }

  async obtenerPorId(
    organizacionId: UUID,
    usuarioId: UUID,
    notificacionId: UUID,
  ): Promise<NotificacionItem> {
    const notif = await this.repositorio.obtenerPorId(organizacionId, usuarioId, notificacionId);
    if (!notif) {
      throw new ErrorEntidadNoEncontrada('Notificación no encontrada o no autorizada');
    }
    return notif;
  }
}
