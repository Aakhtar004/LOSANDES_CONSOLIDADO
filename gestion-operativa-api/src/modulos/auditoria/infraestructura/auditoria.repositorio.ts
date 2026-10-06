import { Injectable } from '@nestjs/common';
import { DatabaseProvider } from '@infraestructura/base-datos/database.provider';
import { UUID, ResultadoPaginado } from '@compartido/tipos/comunes';
import { ConsultarAuditoriaDto } from '../presentacion/dtos/consultar-auditoria.dto';

export interface EventoAuditoriaItem {
  id: string;
  organizacionId: UUID | null;
  usuarioActorId: UUID | null;
  actorNombre?: string;
  actorCorreo?: string;
  actorTipo: string;
  actorTecnico: string | null;
  nombreTabla: string;
  registroId: UUID | null;
  operacion: string;
  modulo: string;
  entidadTipo: string;
  entidadClave: any;
  accion: string;
  resultado: string;
  fechaCambio: Date;
  solicitudId: string | null;
  camposModificados: string[];
  valoresAnteriores: any;
  valoresPosteriores: any;
  camposRedactados: string[];
}

@Injectable()
export class AuditoriaRepositorio {
  constructor(private readonly db: DatabaseProvider) {}

  async listarEventos(
    organizacionId: UUID,
    filtros: ConsultarAuditoriaDto,
  ): Promise<ResultadoPaginado<EventoAuditoriaItem>> {
    const pagina = filtros.pagina || 1;
    const limite = filtros.limite || 20;
    const offset = (pagina - 1) * limite;

    const condiciones: string[] = ['(a.organizacion_id = $1 OR a.organizacion_id IS NULL)'];
    const parametros: any[] = [organizacionId];
    let contador = 2;

    if (filtros.modulo) {
      condiciones.push(`a.modulo = $${contador}`);
      parametros.push(filtros.modulo);
      contador++;
    }

    if (filtros.entidadTipo) {
      condiciones.push(`(a.entidad_tipo = $${contador} OR a.nombre_tabla = $${contador})`);
      parametros.push(filtros.entidadTipo);
      contador++;
    }

    if (filtros.accion) {
      condiciones.push(`(a.accion = $${contador} OR a.operacion = $${contador})`);
      parametros.push(filtros.accion);
      contador++;
    }

    if (filtros.resultado) {
      condiciones.push(`a.resultado = $${contador}`);
      parametros.push(filtros.resultado);
      contador++;
    }

    if (filtros.fechaDesde) {
      condiciones.push(`a.fecha_cambio >= $${contador}::timestamptz`);
      parametros.push(filtros.fechaDesde);
      contador++;
    }

    if (filtros.fechaHasta) {
      condiciones.push(`a.fecha_cambio <= $${contador}::timestamptz`);
      parametros.push(filtros.fechaHasta);
      contador++;
    }

    if (filtros.busqueda) {
      condiciones.push(
        `(a.nombre_tabla ILIKE $${contador} OR u.nombre_completo ILIKE $${contador} OR u.correo ILIKE $${contador} OR a.solicitud_id ILIKE $${contador})`,
      );
      parametros.push(`%${filtros.busqueda}%`);
      contador++;
    }

    const where = condiciones.length > 0 ? `WHERE ${condiciones.join(' AND ')}` : '';

    const sqlTotal = `
      SELECT count(*) AS total
      FROM seguridad.eventos_auditoria a
      LEFT JOIN seguridad.usuarios u ON u.id = a.usuario_actor_id
      ${where}
    `;
    const resTotal = await this.db.ejecutarOperativo<{ total: string }>(sqlTotal, parametros);
    const total = parseInt(resTotal[0]?.total || '0', 10);

    const sqlDatos = `
      SELECT a.id::text, a.organizacion_id AS "organizacionId", a.usuario_actor_id AS "usuarioActorId",
             u.nombre_completo AS "actorNombre", u.correo AS "actorCorreo",
             a.actor_tipo AS "actorTipo", a.actor_tecnico AS "actorTecnico",
             a.nombre_tabla AS "nombreTabla", a.registro_id AS "registroId",
             a.operacion, a.modulo, a.entidad_tipo AS "entidadTipo", a.entidad_clave AS "entidadClave",
             a.accion, a.resultado, a.fecha_cambio AS "fechaCambio", a.solicitud_id AS "solicitudId",
             a.campos_modificados AS "camposModificados", a.valores_anteriores AS "valoresAnteriores",
             a.valores_posteriores AS "valoresPosteriores", a.campos_redactados AS "camposRedactados"
      FROM seguridad.eventos_auditoria a
      LEFT JOIN seguridad.usuarios u ON u.id = a.usuario_actor_id
      ${where}
      ORDER BY a.fecha_cambio DESC
      LIMIT $${contador} OFFSET $${contador + 1}
    `;

    const elementos = await this.db.ejecutarOperativo<EventoAuditoriaItem>(sqlDatos, [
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

  async obtenerEventoPorId(organizacionId: UUID, id: string): Promise<EventoAuditoriaItem | null> {
    const sql = `
      SELECT a.id::text, a.organizacion_id AS "organizacionId", a.usuario_actor_id AS "usuarioActorId",
             u.nombre_completo AS "actorNombre", u.correo AS "actorCorreo",
             a.actor_tipo AS "actorTipo", a.actor_tecnico AS "actorTecnico",
             a.nombre_tabla AS "nombreTabla", a.registro_id AS "registroId",
             a.operacion, a.modulo, a.entidad_tipo AS "entidadTipo", a.entidad_clave AS "entidadClave",
             a.accion, a.resultado, a.fecha_cambio AS "fechaCambio", a.solicitud_id AS "solicitudId",
             a.campos_modificados AS "camposModificados", a.valores_anteriores AS "valoresAnteriores",
             a.valores_posteriores AS "valoresPosteriores", a.campos_redactados AS "camposRedactados"
      FROM seguridad.eventos_auditoria a
      LEFT JOIN seguridad.usuarios u ON u.id = a.usuario_actor_id
      WHERE a.id = $1::bigint AND (a.organizacion_id = $2 OR a.organizacion_id IS NULL)
    `;
    const filas = await this.db.ejecutarOperativo<EventoAuditoriaItem>(sql, [id, organizacionId]);
    return filas[0] || null;
  }
}
