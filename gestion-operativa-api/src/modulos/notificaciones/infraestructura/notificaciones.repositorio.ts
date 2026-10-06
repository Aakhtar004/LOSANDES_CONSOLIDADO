import { Injectable } from '@nestjs/common';
import { DatabaseProvider } from '@infraestructura/base-datos/database.provider';
import { UUID, ResultadoPaginado } from '@compartido/tipos/comunes';
import { ConsultarNotificacionesDto } from '../presentacion/dtos/notificaciones.dtos';

export interface NotificacionItem {
  id: UUID;
  entregaId: UUID;
  modulo: string;
  severidad: 'informativa' | 'advertencia' | 'error' | 'critica';
  titulo: string;
  mensaje: string;
  entidadTipo: string | null;
  entidadClave: any;
  rutaDestino: string | null;
  estaLeida: boolean;
  fechaLectura: Date | null;
  estaArchivada: boolean;
  fechaArchivo: Date | null;
  fechaEntrega: Date;
}

export interface EventoPendienteOutbox {
  id: UUID;
  organizacionId: UUID;
  eventoOrigenId: UUID | null;
  tipoEvento: string;
  modulo: string;
  severidad: string;
  titulo: string;
  mensaje: string;
  entidadTipo: string | null;
  entidadClave: any;
  rutaDestino: string | null;
  codigoDeduplicacion: string | null;
  intentos: number;
}

@Injectable()
export class NotificacionesRepositorio {
  constructor(private readonly db: DatabaseProvider) {}

  async contarNoLeidas(organizacionId: UUID, usuarioId: UUID): Promise<number> {
    const sql = `
      SELECT count(*) AS total
      FROM operacion.destinatarios_notificaciones d
      WHERE d.organizacion_id = $1
        AND d.usuario_id = $2
        AND d.esta_leida = false
        AND d.esta_archivada = false
    `;
    const res = await this.db.ejecutarOperativo<{ total: string }>(sql, [organizacionId, usuarioId]);
    return parseInt(res[0]?.total || '0', 10);
  }

  async listarNotificaciones(
    organizacionId: UUID,
    usuarioId: UUID,
    filtros: ConsultarNotificacionesDto,
  ): Promise<ResultadoPaginado<NotificacionItem>> {
    const pagina = filtros.pagina || 1;
    const limite = filtros.limite || 15;
    const offset = (pagina - 1) * limite;

    const condiciones: string[] = ['d.organizacion_id = $1', 'd.usuario_id = $2'];
    const parametros: any[] = [organizacionId, usuarioId];
    let contador = 3;

    if (filtros.modulo) {
      condiciones.push(`n.modulo = $${contador}`);
      parametros.push(filtros.modulo);
      contador++;
    }

    if (filtros.severidad) {
      condiciones.push(`n.severidad = $${contador}`);
      parametros.push(filtros.severidad);
      contador++;
    }

    if (filtros.soloNoLeidas) {
      condiciones.push(`d.esta_leida = false`);
    }

    if (!filtros.incluirArchivadas) {
      condiciones.push(`d.esta_archivada = false`);
    }

    const where = `WHERE ${condiciones.join(' AND ')}`;

    const sqlTotal = `
      SELECT count(*) AS total
      FROM operacion.destinatarios_notificaciones d
      JOIN operacion.notificaciones n ON (n.organizacion_id, n.id) = (d.organizacion_id, d.notificacion_id)
      ${where}
    `;
    const resTotal = await this.db.ejecutarOperativo<{ total: string }>(sqlTotal, parametros);
    const total = parseInt(resTotal[0]?.total || '0', 10);

    const sqlDatos = `
      SELECT n.id, d.id AS "entregaId", n.modulo, n.severidad, n.titulo, n.mensaje,
             n.entidad_tipo AS "entidadTipo", n.entidad_clave AS "entidadClave",
             n.ruta_destino AS "rutaDestino", d.esta_leida AS "estaLeida",
             d.fecha_lectura AS "fechaLectura", d.esta_archivada AS "estaArchivada",
             d.fecha_archivo AS "fechaArchivo", d.fecha_entrega AS "fechaEntrega"
      FROM operacion.destinatarios_notificaciones d
      JOIN operacion.notificaciones n ON (n.organizacion_id, n.id) = (d.organizacion_id, d.notificacion_id)
      ${where}
      ORDER BY d.fecha_entrega DESC
      LIMIT $${contador} OFFSET $${contador + 1}
    `;

    const elementos = await this.db.ejecutarOperativo<NotificacionItem>(sqlDatos, [
      ...parametros,
      limite,
      offset,
    ]);

    return {
      elementos,
      total,
      pagina,
      limite,
      totalPaginas: Math.ceil(total / limite),
    };
  }

  async obtenerPorId(
    organizacionId: UUID,
    usuarioId: UUID,
    notificacionId: UUID,
  ): Promise<NotificacionItem | null> {
    const sql = `
      SELECT n.id, d.id AS "entregaId", n.modulo, n.severidad, n.titulo, n.mensaje,
             n.entidad_tipo AS "entidadTipo", n.entidad_clave AS "entidadClave",
             n.ruta_destino AS "rutaDestino", d.esta_leida AS "estaLeida",
             d.fecha_lectura AS "fechaLectura", d.esta_archivada AS "estaArchivada",
             d.fecha_archivo AS "fechaArchivo", d.fecha_entrega AS "fechaEntrega"
      FROM operacion.destinatarios_notificaciones d
      JOIN operacion.notificaciones n ON (n.organizacion_id, n.id) = (d.organizacion_id, d.notificacion_id)
      WHERE d.organizacion_id = $1 AND d.usuario_id = $2 AND n.id = $3
    `;
    const filas = await this.db.ejecutarOperativo<NotificacionItem>(sql, [
      organizacionId,
      usuarioId,
      notificacionId,
    ]);
    return filas[0] || null;
  }

  async actualizarEstadoLectura(
    organizacionId: UUID,
    usuarioId: UUID,
    notificacionId: UUID,
    estaLeida: boolean,
  ): Promise<void> {
    const sql = `
      UPDATE operacion.destinatarios_notificaciones
      SET esta_leida = $1, fecha_lectura = CASE WHEN $1 THEN now() ELSE NULL END
      WHERE organizacion_id = $2 AND usuario_id = $3 AND notificacion_id = $4
    `;
    await this.db.ejecutarOperativo(sql, [estaLeida, organizacionId, usuarioId, notificacionId]);
  }

  async marcarTodasLeidas(organizacionId: UUID, usuarioId: UUID, fechaCorte?: Date): Promise<number> {
    const corte = fechaCorte || new Date();
    const sql = `
      UPDATE operacion.destinatarios_notificaciones
      SET esta_leida = true, fecha_lectura = now()
      WHERE organizacion_id = $1 AND usuario_id = $2 AND esta_leida = false AND fecha_entrega <= $3
    `;
    const res = await this.db.poolOperativo.query(sql, [organizacionId, usuarioId, corte]);
    return res.rowCount || 0;
  }

  async actualizarEstadoArchivo(
    organizacionId: UUID,
    usuarioId: UUID,
    notificacionId: UUID,
    estaArchivada: boolean,
  ): Promise<void> {
    const sql = `
      UPDATE operacion.destinatarios_notificaciones
      SET esta_archivada = $1, fecha_archivo = CASE WHEN $1 THEN now() ELSE NULL END
      WHERE organizacion_id = $2 AND usuario_id = $3 AND notificacion_id = $4
    `;
    await this.db.ejecutarOperativo(sql, [estaArchivada, organizacionId, usuarioId, notificacionId]);
  }

  async obtenerEventosOutboxPendientes(limite: number = 20): Promise<EventoPendienteOutbox[]> {
    const sql = `
      SELECT id, organizacion_id AS "organizacionId", evento_origen_id AS "eventoOrigenId",
             tipo_evento AS "tipoEvento", modulo, severidad, titulo, mensaje,
             entidad_tipo AS "entidadTipo", entidad_clave AS "entidadClave",
             ruta_destino AS "rutaDestino", codigo_deduplicacion AS "codigoDeduplicacion", intentos
      FROM operacion.eventos_pendientes_notificacion
      WHERE estado = 'pendiente' AND proximo_intento <= now()
      ORDER BY fecha_creacion ASC
      LIMIT $1
    `;
    return await this.db.ejecutarOperativo<EventoPendienteOutbox>(sql, [limite]);
  }

  async despacharEventoOutbox(
    evento: EventoPendienteOutbox,
    destinatariosUsuariosIds: UUID[],
  ): Promise<void> {
    const cliente = await this.db.obtenerClienteOperativo();
    try {
      await cliente.query('BEGIN');
      await cliente.query('SET LOCAL ROLE ejecucion_operativa');
      await cliente.query(`SELECT set_config('operacion.organizacion_id', $1, true)`, [evento.organizacionId]);

      // 1. Insertar notificación persistente inmutable
      const resNotif = await cliente.query(
        `INSERT INTO operacion.notificaciones (
           id, organizacion_id, evento_origen_id, modulo, severidad, titulo, mensaje,
           entidad_tipo, entidad_clave, ruta_destino, codigo_deduplicacion
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
         ON CONFLICT (organizacion_id, id) DO NOTHING
         RETURNING id`,
        [
          evento.id,
          evento.organizacionId,
          evento.eventoOrigenId,
          evento.modulo,
          evento.severidad,
          evento.titulo,
          evento.mensaje,
          evento.entidadTipo,
          evento.entidadClave ? JSON.stringify(evento.entidadClave) : null,
          evento.rutaDestino,
          evento.codigoDeduplicacion,
        ],
      );

      // 2. Insertar destinatarios individuales
      for (const usuarioId of destinatariosUsuariosIds) {
        await cliente.query(
          `INSERT INTO operacion.destinatarios_notificaciones (
             organizacion_id, notificacion_id, usuario_id
           )
           VALUES ($1, $2, $3)
           ON CONFLICT (organizacion_id, notificacion_id, usuario_id) DO NOTHING`,
          [evento.organizacionId, evento.id, usuarioId],
        );
      }

      // 3. Marcar evento outbox como completado
      await cliente.query(
        `UPDATE operacion.eventos_pendientes_notificacion
         SET estado = 'completado', fecha_procesado = now()
         WHERE id = $1`,
        [evento.id],
      );

      await cliente.query('COMMIT');
    } catch (error) {
      await cliente.query('ROLLBACK');
      // Incrementar intentos y programar reintento
      await this.db.ejecutarOperativo(
        `UPDATE operacion.eventos_pendientes_notificacion
         SET intentos = intentos + 1,
             proximo_intento = now() + ((intentos + 1) * interval '30 seconds'),
             estado = CASE WHEN intentos >= 5 THEN 'fallido' ELSE 'pendiente' END
         WHERE id = $1`,
        [evento.id],
      );
      throw error;
    } finally {
      cliente.release();
    }
  }

  async obtenerUsuariosDestinatariosModulo(organizacionId: UUID, modulo: string): Promise<UUID[]> {
    const sql = `
      SELECT DISTINCT m.usuario_id
      FROM seguridad.membresias m
      JOIN seguridad.roles_membresias rm ON (rm.organizacion_id, rm.usuario_id) = (m.organizacion_id, m.usuario_id)
      JOIN seguridad.permisos_roles pr ON (pr.organizacion_id, pr.rol_id) = (rm.organizacion_id, rm.rol_id)
      WHERE m.organizacion_id = $1
        AND m.esta_activo = true
        AND (pr.modulo = $2 OR pr.modulo = 'transversal')
        AND pr.accion IN ('consultar', 'escribir', 'configurar')
    `;
    const filas = await this.db.ejecutarOperativo<{ usuario_id: UUID }>(sql, [organizacionId, modulo]);
    return filas.map((f) => f.usuario_id);
  }
}
