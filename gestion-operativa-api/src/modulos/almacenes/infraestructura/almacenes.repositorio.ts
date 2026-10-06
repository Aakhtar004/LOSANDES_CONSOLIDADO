import { Injectable } from '@nestjs/common';
import { DatabaseProvider } from '@infraestructura/base-datos/database.provider';
import { UUID } from '@compartido/tipos/comunes';

export interface AlmacenItem {
  id: UUID;
  organizacionId: UUID;
  codigo: string;
  nombre: string;
  direccion: string | null;
  estaActivo: boolean;
  fechaCreacion: Date;
  versionFila: number;
}

@Injectable()
export class AlmacenesRepositorio {
  constructor(private readonly db: DatabaseProvider) {}

  async listarAlmacenes(organizacionId: UUID): Promise<AlmacenItem[]> {
    const sql = `
      SELECT id, organizacion_id AS "organizacionId", codigo, nombre, direccion,
             esta_activo AS "estaActivo", fecha_creacion AS "fechaCreacion",
             version_fila AS "versionFila"
      FROM operacion.almacenes
      WHERE organizacion_id = $1
      ORDER BY codigo ASC
    `;
    return await this.db.ejecutarOperativo<AlmacenItem>(sql, [organizacionId]);
  }

  async buscarPorCodigo(organizacionId: UUID, codigo: string): Promise<AlmacenItem | null> {
    const sql = `
      SELECT id, organizacion_id AS "organizacionId", codigo, nombre, direccion,
             esta_activo AS "estaActivo", fecha_creacion AS "fechaCreacion",
             version_fila AS "versionFila"
      FROM operacion.almacenes
      WHERE organizacion_id = $1 AND codigo = $2
    `;
    const filas = await this.db.ejecutarOperativo<AlmacenItem>(sql, [organizacionId, codigo]);
    return filas[0] || null;
  }

  async crearAlmacen(
    organizacionId: UUID,
    usuarioId: UUID,
    codigo: string,
    nombre: string,
    direccion?: string,
  ): Promise<AlmacenItem> {
    const sql = `
      INSERT INTO operacion.almacenes (
        organizacion_id, usuario_creacion_id, codigo, nombre, direccion
      )
      VALUES ($1, $2, $3, $4, $5)
      RETURNING id, organizacion_id AS "organizacionId", codigo, nombre, direccion,
                esta_activo AS "estaActivo", fecha_creacion AS "fechaCreacion",
                version_fila AS "versionFila"
    `;
    const filas = await this.db.ejecutarOperativo<AlmacenItem>(sql, [
      organizacionId,
      usuarioId,
      codigo.toUpperCase().trim(),
      nombre.trim(),
      direccion ? direccion.trim() : null,
    ]);
    return filas[0];
  }
}
