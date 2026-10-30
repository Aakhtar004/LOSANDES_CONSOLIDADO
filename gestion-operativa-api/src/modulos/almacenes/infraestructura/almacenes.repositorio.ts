import { Injectable, BadRequestException } from '@nestjs/common';
import { DatabaseProvider } from '@infraestructura/base-datos/database.provider';
import { ContextoTransaccionalService } from '@infraestructura/base-datos/contexto-transaccional.service';
import { UUID, ContextoUsuario } from '@compartido/tipos/comunes';
import { ActualizarAlmacenDto, CrearPisoDto, ActualizarPisoDto } from '../presentacion/dtos/almacen.dtos';
import { ErrorDominio } from '@compartido/errores/errores';

export interface AlmacenItem {
  id: UUID;
  organizacionId: UUID;
  codigo: string;
  nombre: string;
  direccion: string | null;
  forma: string;
  anchoMetros: number;
  largoMetros: number;
  cantidadPisos: number;
  vertices: { x: number; y: number }[];
  estaActivo: boolean;
  fechaCreacion: Date;
  versionFila: number;
  contorno?: { x: number; y: number }[];
}

export interface PisoItem {
  id: UUID;
  almacenId: UUID;
  codigo: string;
  nombre: string;
  pisoNumero: number;
  retiroMetros: number;
  poligono: { x: number; y: number }[] | null;
  estaActivo: boolean;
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
               COALESCE(a.forma, 'rectangular') AS "forma",
               COALESCE(a.ancho_m, 20.0)::float AS "anchoMetros",
               COALESCE(a.largo_m, 13.0)::float AS "largoMetros",
               COALESCE(a.cantidad_pisos, 1)::int AS "cantidadPisos",
               COALESCE(a.vertices, '[]'::jsonb) AS "vertices",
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
        WHERE a.organizacion_id = $1 AND a.esta_activo = true
        ORDER BY a.codigo ASC
      `;
      const res = await cliente.query(sql, [contexto.organizacionId]);
      return res.rows.map((row: any) => ({
        ...row,
        vertices: Array.isArray(row.vertices) ? row.vertices : [],
      }));
    });
  }

  async buscarPorId(contexto: ContextoUsuario, almacenId: UUID): Promise<AlmacenItem | null> {
    return await this.transaccional.ejecutarConsultaSegura(contexto, async (cliente) => {
      const sql = `
        SELECT a.id, a.organizacion_id AS "organizacionId", a.codigo, a.nombre, a.direccion,
               COALESCE(a.forma, 'rectangular') AS "forma",
               COALESCE(a.ancho_m, 20.0)::float AS "anchoMetros",
               COALESCE(a.largo_m, 13.0)::float AS "largoMetros",
               COALESCE(a.cantidad_pisos, 1)::int AS "cantidadPisos",
               COALESCE(a.vertices, '[]'::jsonb) AS "vertices",
               a.esta_activo AS "estaActivo", a.fecha_creacion AS "fechaCreacion",
               a.version_fila AS "versionFila"
        FROM operacion.almacenes a
        WHERE a.organizacion_id = $1 AND a.id = $2
      `;
      const res = await cliente.query(sql, [contexto.organizacionId, almacenId]);
      if (res.rows.length === 0) return null;
      const row = res.rows[0];
      return {
        ...row,
        vertices: Array.isArray(row.vertices) ? row.vertices : [],
      };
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

  async actualizarAlmacen(
    contexto: ContextoUsuario,
    almacenId: UUID,
    dto: ActualizarAlmacenDto,
  ): Promise<AlmacenItem> {
    return await this.transaccional.ejecutarEnTransaccion(contexto, async (cliente) => {
      const actual = await this.buscarPorId(contexto, almacenId);
      if (!actual) {
        throw new ErrorDominio('El almacén especificado no existe.');
      }

      // Validar si intenta cambiar forma, dimensiones o vértices
      const cambioGeometria =
        (dto.forma && dto.forma !== actual.forma) ||
        (dto.anchoMetros && dto.anchoMetros !== actual.anchoMetros) ||
        (dto.largoMetros && dto.largoMetros !== actual.largoMetros) ||
        (dto.vertices && JSON.stringify(dto.vertices) !== JSON.stringify(actual.vertices));

      if (cambioGeometria) {
        const checkZonas = await cliente.query(
          `SELECT COUNT(*)::int as total FROM operacion.zonas WHERE organizacion_id = $1 AND almacen_id = $2 AND esta_activo = true`,
          [contexto.organizacionId, almacenId],
        );
        const checkMovs = await cliente.query(
          `SELECT COUNT(*)::int as total FROM operacion.asignaciones_cuadrantes_inventario WHERE organizacion_id = $1 AND almacen_id = $2`,
          [contexto.organizacionId, almacenId],
        );
        if (checkZonas.rows[0].total > 0 || checkMovs.rows[0].total > 0) {
          throw new ErrorDominio(
            'Bloqueo de seguridad: No se pueden alterar las dimensiones, forma ni contorno de un almacén que ya contiene zonas configuradas o inventario registrado.',
          );
        }
      }

      const sql = `
        UPDATE operacion.almacenes
        SET nombre = COALESCE($3, nombre),
            direccion = COALESCE($4, direccion),
            forma = COALESCE($5, forma),
            ancho_m = COALESCE($6, ancho_m),
            largo_m = COALESCE($7, largo_m),
            cantidad_pisos = COALESCE($8, cantidad_pisos),
            vertices = COALESCE($9, vertices)
        WHERE organizacion_id = $1 AND id = $2
        RETURNING id, organizacion_id AS "organizacionId", codigo, nombre, direccion,
                  forma, ancho_m::float AS "anchoMetros", largo_m::float AS "largoMetros",
                  cantidad_pisos::int AS "cantidadPisos", vertices,
                  esta_activo AS "estaActivo", fecha_creacion AS "fechaCreacion",
                  version_fila AS "versionFila"
      `;
      const res = await cliente.query(sql, [
        contexto.organizacionId,
        almacenId,
        dto.nombre?.trim() || null,
        dto.direccion !== undefined ? dto.direccion?.trim() || null : null,
        dto.forma || null,
        dto.anchoMetros || null,
        dto.largoMetros || null,
        dto.cantidadPisos || null,
        dto.vertices ? JSON.stringify(dto.vertices) : null,
      ]);

      return res.rows[0];
    });
  }

  async eliminarAlmacen(contexto: ContextoUsuario, almacenId: UUID): Promise<{ id: UUID; mensaje: string }> {
    return await this.transaccional.ejecutarEnTransaccion(contexto, async (cliente) => {
      const checkZonas = await cliente.query(
        `SELECT COUNT(*)::int as total FROM operacion.zonas WHERE organizacion_id = $1 AND almacen_id = $2 AND esta_activo = true`,
        [contexto.organizacionId, almacenId],
      );
      const checkMovs = await cliente.query(
        `SELECT COUNT(*)::int as total FROM operacion.asignaciones_cuadrantes_inventario WHERE organizacion_id = $1 AND almacen_id = $2`,
        [contexto.organizacionId, almacenId],
      );
      if (checkZonas.rows[0].total > 0 || checkMovs.rows[0].total > 0) {
        throw new ErrorDominio(
          'No se puede eliminar un almacén que cuenta con zonas o movimientos de mercancía registrados.',
        );
      }

      await cliente.query(
        `UPDATE operacion.almacenes SET esta_activo = false WHERE organizacion_id = $1 AND id = $2`,
        [contexto.organizacionId, almacenId],
      );

      return { id: almacenId, mensaje: 'Almacén deshabilitado correctamente.' };
    });
  }

  // ==========================================
  // GESTIÓN DE PISOS (NIVELES)
  // ==========================================
  async listarPisos(contexto: ContextoUsuario, almacenId: UUID): Promise<PisoItem[]> {
    return await this.transaccional.ejecutarConsultaSegura(contexto, async (cliente) => {
      const sql = `
        SELECT id, almacen_id AS "almacenId", codigo, nombre,
               COALESCE(piso_numero, 1)::int AS "pisoNumero",
               COALESCE(retiro_m, 0.0)::float AS "retiroMetros",
               COALESCE(altura_metros, 3.0)::float AS "alturaMetros",
               poligono, esta_activo AS "estaActivo"
        FROM operacion.niveles_edificio
        WHERE organizacion_id = $1 AND almacen_id = $2 AND esta_activo = true
        ORDER BY piso_numero ASC, codigo ASC
      `;
      const res = await cliente.query(sql, [contexto.organizacionId, almacenId]);
      return res.rows;
    });
  }

  async crearPiso(
    contexto: ContextoUsuario,
    almacenId: UUID,
    dto: CrearPisoDto,
  ): Promise<PisoItem> {
    return await this.transaccional.ejecutarEnTransaccion(contexto, async (cliente) => {
      const totalPisosRes = await cliente.query(
        `SELECT COUNT(*)::int AS total, MAX(piso_numero)::int AS max_piso FROM operacion.niveles_edificio WHERE organizacion_id = $1 AND almacen_id = $2 AND esta_activo = true`,
        [contexto.organizacionId, almacenId],
      );
      const maxPiso = totalPisosRes.rows[0].max_piso || 0;
      const siguienteNumero = dto.pisoNumero || (maxPiso + 1);
      const codigoPiso = dto.codigo || (siguienteNumero === 1 ? 'PB' : `P${siguienteNumero}`);
      const altura = dto.alturaMetros && dto.alturaMetros > 0 ? dto.alturaMetros : 3.0;

      const sql = `
        INSERT INTO operacion.niveles_edificio (
          organizacion_id, almacen_id, codigo, nombre, piso_numero, retiro_m, altura_metros, poligono, usuario_creacion_id
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
        RETURNING id, almacen_id AS "almacenId", codigo, nombre,
                  piso_numero AS "pisoNumero", retiro_m::float AS "retiroMetros",
                  COALESCE(altura_metros, 3.0)::float AS "alturaMetros",
                  poligono, esta_activo AS "estaActivo"
      `;
      const res = await cliente.query(sql, [
        contexto.organizacionId,
        almacenId,
        codigoPiso,
        dto.nombre.trim(),
        siguienteNumero,
        dto.retiroMetros || 0.0,
        altura,
        dto.poligono ? JSON.stringify(dto.poligono) : null,
        contexto.usuarioId,
      ]);

      // Sincronizar columna cantidad_pisos en operacion.almacenes
      await cliente.query(
        `UPDATE operacion.almacenes SET cantidad_pisos = (
           SELECT COUNT(*)::int FROM operacion.niveles_edificio WHERE organizacion_id = $1 AND almacen_id = $2 AND esta_activo = true
         ) WHERE organizacion_id = $1 AND id = $2`,
        [contexto.organizacionId, almacenId],
      );

      return res.rows[0];
    });
  }

  async actualizarPiso(
    contexto: ContextoUsuario,
    almacenId: UUID,
    pisoId: UUID,
    dto: ActualizarPisoDto,
  ): Promise<PisoItem> {
    return await this.transaccional.ejecutarEnTransaccion(contexto, async (cliente) => {
      let targetPisoId = pisoId;
      const esUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(pisoId);
      if (!esUuid) {
        const num = parseInt(pisoId, 10);
        const resNum = await cliente.query(
          `SELECT id FROM operacion.niveles_edificio WHERE organizacion_id = $1 AND almacen_id = $2 AND piso_numero = $3 AND esta_activo = true LIMIT 1`,
          [contexto.organizacionId, almacenId, isNaN(num) ? 1 : num],
        );
        if (resNum.rows.length > 0) {
          targetPisoId = resNum.rows[0].id;
        }
      }

      const sql = `
        UPDATE operacion.niveles_edificio
        SET nombre = COALESCE($4, nombre),
            retiro_m = COALESCE($5, retiro_m),
            altura_metros = COALESCE($6, altura_metros),
            poligono = COALESCE($7, poligono)
        WHERE organizacion_id = $1 AND almacen_id = $2 AND id = $3
        RETURNING id, almacen_id AS "almacenId", codigo, nombre,
                  piso_numero AS "pisoNumero", retiro_m::float AS "retiroMetros",
                  COALESCE(altura_metros, 3.0)::float AS "alturaMetros",
                  poligono, esta_activo AS "estaActivo"
      `;
      const res = await cliente.query(sql, [
        contexto.organizacionId,
        almacenId,
        targetPisoId,
        dto.nombre?.trim() || null,
        dto.retiroMetros !== undefined ? dto.retiroMetros : null,
        dto.alturaMetros !== undefined ? dto.alturaMetros : null,
        dto.poligono ? JSON.stringify(dto.poligono) : null,
      ]);
      if (res.rows.length === 0) {
        throw new ErrorDominio('No se encontró el piso a actualizar.');
      }
      return res.rows[0];
    });
  }

  async eliminarPiso(
    contexto: ContextoUsuario,
    almacenId: UUID,
    pisoId: UUID,
  ): Promise<{ id: UUID; mensaje: string }> {
    return await this.transaccional.ejecutarEnTransaccion(contexto, async (cliente) => {
      let targetPisoId = pisoId;
      const esUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(pisoId);
      if (!esUuid) {
        const num = parseInt(pisoId, 10);
        const resNum = await cliente.query(
          `SELECT id FROM operacion.niveles_edificio WHERE organizacion_id = $1 AND almacen_id = $2 AND piso_numero = $3 AND esta_activo = true LIMIT 1`,
          [contexto.organizacionId, almacenId, isNaN(num) ? 1 : num],
        );
        if (resNum.rows.length > 0) {
          targetPisoId = resNum.rows[0].id;
        }
      }

      const countRes = await cliente.query(
        `SELECT COUNT(*)::int AS total FROM operacion.niveles_edificio WHERE organizacion_id = $1 AND almacen_id = $2 AND esta_activo = true`,
        [contexto.organizacionId, almacenId],
      );
      if (countRes.rows[0].total <= 1) {
        throw new ErrorDominio('No se puede eliminar el único piso del almacén.');
      }

      const asignacionesRes = await cliente.query(
        `SELECT COUNT(*)::int AS total FROM operacion.asignaciones_cuadrantes_inventario WHERE organizacion_id = $1 AND nivel_edificio_id = $2 AND estado = 'activo'`,
        [contexto.organizacionId, targetPisoId],
      );
      if (asignacionesRes.rows[0].total > 0) {
        throw new ErrorDominio('No se puede eliminar un piso con mercancía activa asignada en sus cuadrantes.');
      }

      await cliente.query(
        `UPDATE operacion.niveles_edificio SET esta_activo = false WHERE organizacion_id = $1 AND almacen_id = $2 AND id = $3`,
        [contexto.organizacionId, almacenId, targetPisoId],
      );

      await cliente.query(
        `UPDATE operacion.almacenes SET cantidad_pisos = (
           SELECT COUNT(*)::int FROM operacion.niveles_edificio WHERE organizacion_id = $1 AND almacen_id = $2 AND esta_activo = true
         ) WHERE organizacion_id = $1 AND id = $2`,
        [contexto.organizacionId, almacenId],
      );

      return { id: pisoId, mensaje: 'Piso eliminado correctamente.' };
    });
  }

  // ==========================================
  // PERSISTENCIA DE CUADRANTES CAD POR PISO
  // ==========================================
  async obtenerCuadrantesCad(contexto: ContextoUsuario, almacenId: UUID): Promise<any> {
    return await this.transaccional.ejecutarConsultaSegura(contexto, async (cliente) => {
      const sql = `
        SELECT datos_malla AS "datosMalla"
        FROM operacion.versiones_planos
        WHERE organizacion_id = $1 AND almacen_id = $2
        ORDER BY (datos_malla IS NOT NULL AND datos_malla != '{}'::jsonb) DESC, numero_revision DESC
        LIMIT 1
      `;
      const res = await cliente.query(sql, [contexto.organizacionId, almacenId]);
      return res.rows[0]?.datosMalla || { groups: {} };
    });
  }

  async guardarCuadrantesCad(contexto: ContextoUsuario, almacenId: UUID, datosMalla: any): Promise<any> {
    return await this.transaccional.ejecutarEnTransaccion(contexto, async (cliente) => {
      // Validar RN-08: Protección estricta de zonas ocupadas
      const ocupacionesActivas = await cliente.query(
        `SELECT aci.fila, aci.columna, aci.codigo_cuadrante, ne.piso_numero, ne.id AS nivel_id, m.numero_ingreso
         FROM operacion.asignaciones_cuadrantes_inventario aci
         JOIN operacion.niveles_edificio ne ON ne.id = aci.nivel_edificio_id
         JOIN operacion.movimientos_inventario m ON m.id = aci.movimiento_id
         WHERE aci.organizacion_id = $1 AND aci.almacen_id = $2 AND aci.estado = 'activo'`,
        [contexto.organizacionId, almacenId],
      );

      if (ocupacionesActivas.rows.length > 0) {
        const almRes = await cliente.query(
          `SELECT ancho_m FROM operacion.almacenes WHERE organizacion_id = $1 AND id = $2`,
          [contexto.organizacionId, almacenId],
        );
        const ancho = Number(almRes.rows[0]?.ancho_m || 20);
        const cols = Math.round(ancho / 0.5);
        const nuevosGrupos = datosMalla?.groups || {};

        for (const ocupacion of ocupacionesActivas.rows) {
          const pisoKey = String(ocupacion.piso_numero);
          const gruposPiso = nuevosGrupos[pisoKey] || nuevosGrupos[ocupacion.nivel_id] || [];
          const cellIndex = ocupacion.fila * cols + ocupacion.columna;

          const grupoContenedor = gruposPiso.find(
            (g: any) => Array.isArray(g.cells) && g.cells.includes(cellIndex),
          );

          if (!grupoContenedor) {
            throw new BadRequestException(
              `No se puede eliminar la zona que contiene el cuadrante ${ocupacion.codigo_cuadrante} (Piso ${ocupacion.piso_numero}) porque contiene mercancía activa registrada (${ocupacion.numero_ingreso || 'Ingreso'}). (RN-08)`,
            );
          }

          if (grupoContenedor.type !== 'estiba') {
            throw new BadRequestException(
              `No se puede cambiar a «${grupoContenedor.type}» la zona que contiene el cuadrante ${ocupacion.codigo_cuadrante} (Piso ${ocupacion.piso_numero}) porque contiene mercancía activa registrada (${ocupacion.numero_ingreso || 'Ingreso'}). Solamente puede ser de tipo estiba. (RN-08)`,
            );
          }
        }
      }

      // Sincronizar zonas CAD con operacion.zonas
      if (datosMalla?.groups && typeof datosMalla.groups === 'object') {
        const codigosActivos: string[] = [];
        for (const pisoKey of Object.keys(datosMalla.groups)) {
          const grupos = datosMalla.groups[pisoKey];
          if (Array.isArray(grupos)) {
            for (const g of grupos) {
              if (g && g.name) {
                const codZona = 'ZON-' + (g.id || 'EST').replace(/[^a-zA-Z0-9]/g, '').slice(0, 15).toUpperCase();
                codigosActivos.push(codZona);
                const finalidad = g.type === 'estiba' ? 'almacenamiento' : 'circulacion';
                await cliente.query(
                  `INSERT INTO operacion.zonas (
                     organizacion_id, almacen_id, codigo, nombre, finalidad, esta_activo, usuario_creacion_id
                   ) VALUES ($1, $2, $3, $4, $5, true, $6)
                   ON CONFLICT (organizacion_id, almacen_id, codigo)
                   DO UPDATE SET nombre = EXCLUDED.nombre, finalidad = EXCLUDED.finalidad, esta_activo = true`,
                  [contexto.organizacionId, almacenId, codZona, g.name, finalidad, contexto.usuarioId],
                );
              }
            }
          }
        }
        // Desactivar zonas que ya no existen en el plano CAD
        if (codigosActivos.length > 0) {
          await cliente.query(
            `UPDATE operacion.zonas
             SET esta_activo = false
             WHERE organizacion_id = $1 AND almacen_id = $2 AND codigo != ALL($3)`,
            [contexto.organizacionId, almacenId, codigosActivos],
          );
        } else {
          await cliente.query(
            `UPDATE operacion.zonas
             SET esta_activo = false
             WHERE organizacion_id = $1 AND almacen_id = $2`,
            [contexto.organizacionId, almacenId],
          );
        }
      }

      // 1. Buscar si hay una versión activa en estado 'borrador'
      const borradorRes = await cliente.query(
        `SELECT id, numero_revision FROM operacion.versiones_planos
         WHERE organizacion_id = $1 AND almacen_id = $2 AND estado = 'borrador'
         ORDER BY numero_revision DESC LIMIT 1`,
        [contexto.organizacionId, almacenId],
      );

      let versionId: UUID;
      if (borradorRes.rows.length > 0) {
        // Actualizar el borrador existente
        versionId = borradorRes.rows[0].id;
        await cliente.query(
          `UPDATE operacion.versiones_planos
           SET datos_malla = $3
           WHERE organizacion_id = $1 AND id = $2`,
          [contexto.organizacionId, versionId, JSON.stringify(datosMalla)],
        );
      } else {
        // No hay borrador abierto (el plano publicado es inmutable).
        // Calculamos la siguiente revisión para crear un nuevo borrador.
        const maxRevRes = await cliente.query(
          `SELECT COALESCE(MAX(numero_revision), 0) AS max_rev
           FROM operacion.versiones_planos
           WHERE organizacion_id = $1 AND almacen_id = $2`,
          [contexto.organizacionId, almacenId],
        );
        const nextRev = Number(maxRevRes.rows[0]?.max_rev || 0) + 1;

        const insertRes = await cliente.query(
          `INSERT INTO operacion.versiones_planos (
             organizacion_id, almacen_id, numero_revision, estado, usuario_creacion_id, datos_malla
           )
           VALUES ($1, $2, $3, 'borrador', $4, $5)
           RETURNING id`,
          [contexto.organizacionId, almacenId, nextRev, contexto.usuarioId, JSON.stringify(datosMalla)],
        );
        versionId = insertRes.rows[0].id;

        // Copiar niveles_planos de la última versión existente para que la nueva revisión no quede sin niveles
        const ultimaVersion = await cliente.query(
          `SELECT id FROM operacion.versiones_planos
           WHERE organizacion_id = $1 AND almacen_id = $2 AND id <> $3
           ORDER BY numero_revision DESC LIMIT 1`,
          [contexto.organizacionId, almacenId, versionId],
        );
        if (ultimaVersion.rows.length > 0) {
          await cliente.query(
            `INSERT INTO operacion.niveles_planos (
               organizacion_id, version_plano_id, nivel_edificio_id, elevacion_m,
               altura_libre_m, contorno, usuario_creacion_id
             )
             SELECT organizacion_id, $2, nivel_edificio_id, elevacion_m,
                    altura_libre_m, contorno, $3
             FROM operacion.niveles_planos
             WHERE organizacion_id = $1 AND version_plano_id = $4`,
            [contexto.organizacionId, versionId, contexto.usuarioId, ultimaVersion.rows[0].id],
          );
        }
      }

      return { versionPlanoId: versionId, datosMalla };
    });
  }
}
