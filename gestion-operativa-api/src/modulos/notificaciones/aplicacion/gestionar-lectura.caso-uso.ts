import { Injectable } from '@nestjs/common';
import { NotificacionesRepositorio } from '../infraestructura/notificaciones.repositorio';
import { UUID } from '@compartido/tipos/comunes';

@Injectable()
export class GestionarLecturaCasoUso {
  constructor(private readonly repositorio: NotificacionesRepositorio) {}

  async actualizarLectura(
    organizacionId: UUID,
    usuarioId: UUID,
    notificacionId: UUID,
    estaLeida: boolean,
  ): Promise<void> {
    await this.repositorio.actualizarEstadoLectura(organizacionId, usuarioId, notificacionId, estaLeida);
  }

  async marcarTodasLeidas(organizacionId: UUID, usuarioId: UUID, fechaCorte?: string): Promise<{ actualizadas: number }> {
    const fecha = fechaCorte ? new Date(fechaCorte) : undefined;
    const actualizadas = await this.repositorio.marcarTodasLeidas(organizacionId, usuarioId, fecha);
    return { actualizadas };
  }
}

@Injectable()
export class GestionarArchivoCasoUso {
  constructor(private readonly repositorio: NotificacionesRepositorio) {}

  async actualizarArchivo(
    organizacionId: UUID,
    usuarioId: UUID,
    notificacionId: UUID,
    estaArchivada: boolean,
  ): Promise<void> {
    await this.repositorio.actualizarEstadoArchivo(organizacionId, usuarioId, notificacionId, estaArchivada);
  }
}
