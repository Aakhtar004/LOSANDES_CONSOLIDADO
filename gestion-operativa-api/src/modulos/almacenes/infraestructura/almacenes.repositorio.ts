import { Injectable } from '@nestjs/common';
import { DatabaseProvider } from '@infraestructura/base-datos/database.provider';
import { ContextoTransaccionalService } from '@infraestructura/base-datos/contexto-transaccional.service';
import { UUID, ContextoUsuario } from '@compartido/tipos/comunes';

export interface AlmacenItem {
  id: UUID;
  organizacionId: UUID;
  codigo: string;
  nombre: string;
  direccion: string | null;
  estaActivo: boolean;
  fechaCreacion: Date;
  versionFila: number;
  contorno?: { x: number; y: number }[];
}

@Injectable()
export class AlmacenesRepositorio {
  constructor(
    private readonly db: DatabaseProvider,
    private readonly transaccional: ContextoTransaccionalService,
  ) {}

  async listarAlmacenes(contexto: ContextoUsuario): Promise<AlmacenItem[]> {
    return await this.transaccional.ejecutarConsultaSegura(contexto, async (cliente) => {
      const sql = `
        SELECT a.id, a.organizacion_id AS "organizacionId", a.codigo, a.nombre, a.direccion,
               a.esta_activo AS "estaActivo", a.fecha_creacion AS "fechaCreacion",
               a.version_fila AS "versionFila",
               np.contorno AS "contorno"
        FROM operacion.almacenes a
        LEFT JOIN LATERAL (
          SELECT np_sub.contorno
          FROM operacion.versiones_planos vp
          JOIN operacion.niveles_planos np_sub ON np_sub.version_plano_id = vp.id
          WHERE vp.almacen_id = a.id
          ORDER BY vp.numero_revision DESC
          LIMIT 1
        ) np ON TRUE
        WHERE a.organizacion_id = $1
        ORDER BY a.codigo ASC
      `;
      const res = await cliente.query(sql, [contexto.organizacionId]);
      return res.rows.map((row: any) => {
        let ancho = 30;
        let largo = 45;
        if (row.contorno && Array.isArray(row.contorno) && row.contorno.length > 0) {
          const xs = row.contorno.map((p: any) => Number(p.x) || 0);
          const ys = row.contorno.map((p: any) => Number(p.y) || 0);
          ancho = Math.max(10, Math.ceil(Math.max(...xs)));
          largo = Math.max(10, Math.ceil(Math.max(...ys)));
        }
        return {
          ...row,
          anchoMetros: ancho,
          largoMetros: largo,
        };
      });
    });
  }

  async buscarPorCodigo(contexto: ContextoUsuario, codigo: string): Promise<AlmacenItem | null> {
    return await this.transaccional.ejecutarConsultaSegura(contexto, async (cliente) => {
      const sql = `
        SELECT id, organizacion_id AS "organizacionId", codigo, nombre, direccion,
               esta_activo AS "estaActivo", fecha_creacion AS "fechaCreacion",
               version_fila AS "versionFila"
        FROM operacion.almacenes
        WHERE organizacion_id = $1 AND codigo = $2
      `;
      const res = await cliente.query(sql, [contexto.organizacionId, codigo]);
      return res.rows[0] || null;
    });
  }

  async crearAlmacen(
    contexto: ContextoUsuario,
    codigo: string,
    nombre: string,
    direccion?: string,
  ): Promise<AlmacenItem> {
    return await this.transaccional.ejecutarEnTransaccion(contexto, async (cliente) => {
      const sql = `
        INSERT INTO operacion.almacenes (
          organizacion_id, usuario_creacion_id, codigo, nombre, direccion
        )
        VALUES ($1, $2, $3, $4, $5)
        RETURNING id, organizacion_id AS "organizacionId", codigo, nombre, direccion,
                  esta_activo AS "estaActivo", fecha_creacion AS "fechaCreacion",
                  version_fila AS "versionFila"
      `;
      const res = await cliente.query(sql, [
        contexto.organizacionId,
        contexto.usuarioId,
        codigo.toUpperCase().trim(),
        nombre.trim(),
        direccion ? direccion.trim() : null,
      ]);
      return res.rows[0];
    });
  }
}
