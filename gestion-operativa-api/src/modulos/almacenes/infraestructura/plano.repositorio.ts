import { Injectable } from '@nestjs/common';
import { DatabaseProvider } from '@infraestructura/base-datos/database.provider';
import { ContextoTransaccionalService } from '@infraestructura/base-datos/contexto-transaccional.service';
import { UUID, ContextoUsuario } from '@compartido/tipos/comunes';
import {
  CrearNivelEdificioDto,
  CrearZonaDto,
  CrearEstanteriaDto,
  GenerarMatrizUbicacionesDto,
  SincronizarPlanoDto,
} from '../presentacion/dtos/plano.dtos';
import { InformeValidacionPlano } from '../dominio/validador-espacial.service';
import { ErrorDominio } from '@compartido/errores/errores';

export interface VersionPlanoItem {
  id: UUID;
  organizacionId: UUID;
  almacenId: UUID;
  numeroRevision: number;
  estado: 'borrador' | 'publicado' | 'archivado';
  observaciones: string | null;
  informeValidacion: InformeValidacionPlano | null;
  fechaPublicacion: Date | null;
  usuarioPublicacionId: UUID | null;
  fechaCreacion: Date;
  usuarioCreacionId: UUID;
  versionFila: string;
}

export interface NivelEdificioItem {
  id: UUID;
  organizacionId: UUID;
  almacenId: UUID;
  codigo: string;
  nombre: string;
  estaActivo: boolean;
  versionFila: string;
}

export interface NivelPlanoItem {
  id: UUID;
  organizacionId: UUID;
  versionPlanoId: UUID;
  nivelEdificioId: UUID;
  elevacionM: number;
  alturaLibreM: number;
  contorno: any[];
  cargaMaximaKg: number | null;
  versionFila: string;
}

export interface ZonaItem {
  id: UUID;
  organizacionId: UUID;
  almacenId: UUID;
  codigo: string;
  nombre: string;
  finalidad: string;
  estaActivo: boolean;
  versionFila: string;
}

export interface EstanteriaItem {
  id: UUID;
  organizacionId: UUID;
  almacenId: UUID;
  codigo: string;
  nombre: string;
  estaActivo: boolean;
  versionFila: string;
}

export interface UbicacionItem {
  id: UUID;
  organizacionId: UUID;
  almacenId: UUID;
  zonaId: UUID;
  estanteriaId: UUID | null;
  codigo: string;
  nivelEstanteria: number | null;
  pesoMaximoKg: number | null;
  volumenMaximoM3: number | null;
  estaActivo: boolean;
  versionFila: string;
}

export interface ElementoPlanoItem {
  id: UUID;
  organizacionId: UUID;
  versionPlanoId: UUID;
  nivelEdificioId: UUID;
  tipo: string;
  zonaId: UUID | null;
  ubicacionId: UUID | null;
  estanteriaId: UUID | null;
  etiqueta: string | null;
  poligono: any[];
  cotaZM: number;
  alturaM: number | null;
  rotacionGrados: number;
  apariencia: any;
  versionFila: string;
}

export interface PlanoCompletoDetalle {
  versionPlano: VersionPlanoItem;
  almacen: { id: UUID; codigo: string; nombre: string; direccion: string | null };
  nivelesEdificio: NivelEdificioItem[];
  nivelesPlano: NivelPlanoItem[];
  zonas: ZonaItem[];
  estanterias: EstanteriaItem[];
  ubicaciones: UbicacionItem[];
  elementos: ElementoPlanoItem[];
}

@Injectable()
export class PlanoRepositorio {
  constructor(
    private readonly db: DatabaseProvider,
    private readonly transaccional: ContextoTransaccionalService,
  ) {}

  // 1. Niveles de edificio
  async listarNivelesEdificio(contexto: ContextoUsuario, almacenId: UUID): Promise<NivelEdificioItem[]> {
    return await this.transaccional.ejecutarConsultaSegura(contexto, async (cliente) => {
      const sql = `
        SELECT id, organizacion_id AS "organizacionId", almacen_id AS "almacenId",
               codigo, nombre, esta_activo AS "estaActivo", version_fila AS "versionFila"
        FROM operacion.niveles_edificio
        WHERE organizacion_id = $1 AND almacen_id = $2 AND esta_activo = true
        ORDER BY codigo ASC
      `;
      const res = await cliente.query(sql, [contexto.organizacionId, almacenId]);
      return res.rows;
    });
  }

  async crearNivelEdificio(
    contexto: ContextoUsuario,
    almacenId: UUID,
    dto: CrearNivelEdificioDto,
  ): Promise<NivelEdificioItem> {
    return await this.transaccional.ejecutarEnTransaccion(contexto, async (cliente) => {
      const sql = `
        INSERT INTO operacion.niveles_edificio (
          organizacion_id, almacen_id, codigo, nombre, usuario_creacion_id
        )
        VALUES ($1, $2, $3, $4, $5)
        RETURNING id, organizacion_id AS "organizacionId", almacen_id AS "almacenId",
                  codigo, nombre, esta_activo AS "estaActivo", version_fila AS "versionFila"
      `;
      const res = await cliente.query(sql, [
        contexto.organizacionId,
        almacenId,
        dto.codigo.toUpperCase().trim(),
        dto.nombre.trim(),
        contexto.usuarioId,
      ]);
      return res.rows[0];
    });
  }

  // 2. Zonas
  async listarZonas(contexto: ContextoUsuario, almacenId: UUID): Promise<ZonaItem[]> {
    return await this.transaccional.ejecutarConsultaSegura(contexto, async (cliente) => {
      const sql = `
        SELECT id, organizacion_id AS "organizacionId", almacen_id AS "almacenId",
               codigo, nombre, finalidad, esta_activo AS "estaActivo", version_fila AS "versionFila"
        FROM operacion.zonas
        WHERE organizacion_id = $1 AND almacen_id = $2 AND esta_activo = true
        ORDER BY codigo ASC
      `;
      const res = await cliente.query(sql, [contexto.organizacionId, almacenId]);
      return res.rows;
    });
  }

  async crearZona(
    contexto: ContextoUsuario,
    almacenId: UUID,
    dto: CrearZonaDto,
  ): Promise<ZonaItem> {
    return await this.transaccional.ejecutarEnTransaccion(contexto, async (cliente) => {
      const sql = `
        INSERT INTO operacion.zonas (
          organizacion_id, almacen_id, codigo, nombre, finalidad, usuario_creacion_id
        )
        VALUES ($1, $2, $3, $4, $5, $6)
        RETURNING id, organizacion_id AS "organizacionId", almacen_id AS "almacenId",
                  codigo, nombre, finalidad, esta_activo AS "estaActivo", version_fila AS "versionFila"
      `;
      const res = await cliente.query(sql, [
        contexto.organizacionId,
        almacenId,
        dto.codigo.toUpperCase().trim(),
        dto.nombre.trim(),
        dto.finalidad,
        contexto.usuarioId,
      ]);
      return res.rows[0];
    });
  }

  // 3. Estanterías
  async listarEstanterias(contexto: ContextoUsuario, almacenId: UUID): Promise<EstanteriaItem[]> {
    return await this.transaccional.ejecutarConsultaSegura(contexto, async (cliente) => {
      const sql = `
        SELECT id, organizacion_id AS "organizacionId", almacen_id AS "almacenId",
               codigo, nombre, esta_activo AS "estaActivo", version_fila AS "versionFila"
        FROM operacion.estanterias
        WHERE organizacion_id = $1 AND almacen_id = $2 AND esta_activo = true
        ORDER BY codigo ASC
      `;
      const res = await cliente.query(sql, [contexto.organizacionId, almacenId]);
      return res.rows;
    });
  }

  async crearEstanteria(
    contexto: ContextoUsuario,
    almacenId: UUID,
    dto: CrearEstanteriaDto,
  ): Promise<EstanteriaItem> {
    return await this.transaccional.ejecutarEnTransaccion(contexto, async (cliente) => {
      const sql = `
        INSERT INTO operacion.estanterias (
          organizacion_id, almacen_id, codigo, nombre, usuario_creacion_id
        )
        VALUES ($1, $2, $3, $4, $5)
        RETURNING id, organizacion_id AS "organizacionId", almacen_id AS "almacenId",
                  codigo, nombre, esta_activo AS "estaActivo", version_fila AS "versionFila"
      `;
      const res = await cliente.query(sql, [
        contexto.organizacionId,
        almacenId,
        dto.codigo.toUpperCase().trim(),
        dto.nombre.trim(),
        contexto.usuarioId,
      ]);
      return res.rows[0];
    });
  }

  // 4. Ubicaciones
  async listarUbicaciones(contexto: ContextoUsuario, almacenId: UUID): Promise<UbicacionItem[]> {
    return await this.transaccional.ejecutarConsultaSegura(contexto, async (cliente) => {
      const sql = `
        SELECT id, organizacion_id AS "organizacionId", almacen_id AS "almacenId",
               zona_id AS "zonaId", estanteria_id AS "estanteriaId", codigo,
               nivel_estanteria AS "nivelEstanteria", peso_maximo_kg AS "pesoMaximoKg",
               volumen_maximo_m3 AS "volumenMaximoM3", esta_activo AS "estaActivo",
               version_fila AS "versionFila"
        FROM operacion.ubicaciones
        WHERE organizacion_id = $1 AND almacen_id = $2 AND esta_activo = true
        ORDER BY codigo ASC
      `;
      const res = await cliente.query(sql, [contexto.organizacionId, almacenId]);
      return res.rows;
    });
  }

  async generarMatrizUbicaciones(
    contexto: ContextoUsuario,
    almacenId: UUID,
    dto: GenerarMatrizUbicacionesDto,
  ): Promise<UbicacionItem[]> {
    return await this.transaccional.ejecutarEnTransaccion(contexto, async (cliente) => {
      const creadas: UbicacionItem[] = [];

      for (let n = 1; n <= dto.numeroNiveles; n++) {
        for (let c = 1; c <= dto.numeroColumnas; c++) {
          const colStr = String(c).padStart(2, '0');
          const nivStr = String(n).padStart(2, '0');
          const codigo = `${dto.prefijoCodigo.toUpperCase().trim()}-N${nivStr}-C${colStr}`;

          const sql = `
            INSERT INTO operacion.ubicaciones (
              organizacion_id, almacen_id, zona_id, estanteria_id,
              codigo, nivel_estanteria, peso_maximo_kg, volumen_maximo_m3, usuario_creacion_id
            )
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
            ON CONFLICT (organizacion_id, almacen_id, codigo) DO UPDATE
            SET esta_activo = true
            RETURNING id, organizacion_id AS "organizacionId", almacen_id AS "almacenId",
                      zona_id AS "zonaId", estanteria_id AS "estanteriaId", codigo,
                      nivel_estanteria AS "nivelEstanteria", peso_maximo_kg AS "pesoMaximoKg",
                      volumen_maximo_m3 AS "volumenMaximoM3", esta_activo AS "estaActivo",
                      version_fila AS "versionFila"
          `;
          const res = await cliente.query(sql, [
            contexto.organizacionId,
            almacenId,
            dto.zonaId,
            dto.estanteriaId || null,
            codigo,
            n,
            dto.pesoMaximoKgPorUbicacion || null,
            dto.volumenMaximoM3PorUbicacion || null,
            contexto.usuarioId,
          ]);
          creadas.push(res.rows[0]);
        }
      }
      return creadas;
    });
  }

  // 5. Versiones de Plano
  async listarVersionesPlano(contexto: ContextoUsuario, almacenId: UUID): Promise<VersionPlanoItem[]> {
    return await this.transaccional.ejecutarConsultaSegura(contexto, async (cliente) => {
      const sql = `
        SELECT id, organizacion_id AS "organizacionId", almacen_id AS "almacenId",
               numero_revision AS "numeroRevision", estado, observaciones,
               informe_validacion AS "informeValidacion", fecha_publicacion AS "fechaPublicacion",
               usuario_publicacion_id AS "usuarioPublicacionId", fecha_creacion AS "fechaCreacion",
               usuario_creacion_id AS "usuarioCreacionId", version_fila AS "versionFila"
        FROM operacion.versiones_planos
        WHERE organizacion_id = $1 AND almacen_id = $2
        ORDER BY numero_revision DESC
      `;
      const res = await cliente.query(sql, [contexto.organizacionId, almacenId]);
      return res.rows;
    });
  }

  async obtenerPlanoPorId(contexto: ContextoUsuario, versionPlanoId: UUID): Promise<VersionPlanoItem | null> {
    return await this.transaccional.ejecutarConsultaSegura(contexto, async (cliente) => {
      const sql = `
        SELECT id, organizacion_id AS "organizacionId", almacen_id AS "almacenId",
               numero_revision AS "numeroRevision", estado, observaciones,
               informe_validacion AS "informeValidacion", fecha_publicacion AS "fechaPublicacion",
               usuario_publicacion_id AS "usuarioPublicacionId", fecha_creacion AS "fechaCreacion",
               usuario_creacion_id AS "usuarioCreacionId", version_fila AS "versionFila"
        FROM operacion.versiones_planos
        WHERE organizacion_id = $1 AND id = $2
      `;
      const res = await cliente.query(sql, [contexto.organizacionId, versionPlanoId]);
      return res.rows[0] || null;
    });
  }

  async crearNuevaRevision(
    contexto: ContextoUsuario,
    almacenId: UUID,
    observaciones?: string,
  ): Promise<VersionPlanoItem> {
    return await this.transaccional.ejecutarEnTransaccion(contexto, async (cliente) => {
      // Obtener el siguiente número de revisión
      const resRev = await cliente.query(
        `SELECT coalesce(max(numero_revision), 0) + 1 AS siguiente_revision
         FROM operacion.versiones_planos
         WHERE organizacion_id = $1 AND almacen_id = $2`,
        [contexto.organizacionId, almacenId],
      );
      const siguienteRevision = parseInt(resRev.rows[0].siguiente_revision, 10);

      // Crear la nueva versión como borrador
      const sqlInsert = `
        INSERT INTO operacion.versiones_planos (
          organizacion_id, almacen_id, numero_revision, estado, observaciones, usuario_creacion_id
        )
        VALUES ($1, $2, $3, 'borrador', $4, $5)
        RETURNING id, organizacion_id AS "organizacionId", almacen_id AS "almacenId",
                  numero_revision AS "numeroRevision", estado, observaciones,
                  informe_validacion AS "informeValidacion", fecha_publicacion AS "fechaPublicacion",
                  usuario_publicacion_id AS "usuarioPublicacionId", fecha_creacion AS "fechaCreacion",
                  usuario_creacion_id AS "usuarioCreacionId", version_fila AS "versionFila"
      `;
      const resPlano = await cliente.query(sqlInsert, [
        contexto.organizacionId,
        almacenId,
        siguienteRevision,
        observaciones || `Revisión inicial #${siguienteRevision}`,
        contexto.usuarioId,
      ]);
      const nuevoPlano = resPlano.rows[0];

      // Si existe un nivel de edificio previo, vincularlo; sino crearlo
      const nivelesEdificio = await cliente.query(
        `SELECT id FROM operacion.niveles_edificio WHERE organizacion_id = $1 AND almacen_id = $2 ORDER BY codigo ASC LIMIT 1`,
        [contexto.organizacionId, almacenId],
      );

      let nivelEdificioId = nivelesEdificio.rows[0]?.id;
      if (!nivelEdificioId) {
        const resNiv = await cliente.query(
          `INSERT INTO operacion.niveles_edificio (organizacion_id, almacen_id, codigo, nombre, usuario_creacion_id)
           VALUES ($1, $2, 'NIV-1', 'Planta General', $3)
           RETURNING id`,
          [contexto.organizacionId, almacenId, contexto.usuarioId],
        );
        nivelEdificioId = resNiv.rows[0].id;
      }

      // Crear nivel de plano con contorno inicial de 60m x 40m
      const contornoInicial = [
        { x: 0, y: 0 },
        { x: 60, y: 0 },
        { x: 60, y: 40 },
        { x: 0, y: 40 },
      ];

      await cliente.query(
        `INSERT INTO operacion.niveles_planos (
           organizacion_id, version_plano_id, nivel_edificio_id, elevacion_m, altura_libre_m, contorno, usuario_creacion_id
         )
         VALUES ($1, $2, $3, 0, 8.5, $4, $5)
         ON CONFLICT (organizacion_id, version_plano_id, nivel_edificio_id) DO NOTHING`,
        [contexto.organizacionId, nuevoPlano.id, nivelEdificioId, JSON.stringify(contornoInicial), contexto.usuarioId],
      );

      return nuevoPlano;
    });
  }

  // 6. Obtener plano completo estructurado
  async obtenerPlanoCompleto(contexto: ContextoUsuario, versionPlanoId: UUID): Promise<PlanoCompletoDetalle | null> {
    const versionPlano = await this.obtenerPlanoPorId(contexto, versionPlanoId);
    if (!versionPlano) return null;

    return await this.transaccional.ejecutarConsultaSegura(contexto, async (cliente) => {
      const almacenRes = await cliente.query(
        `SELECT id, codigo, nombre, direccion FROM operacion.almacenes WHERE organizacion_id = $1 AND id = $2`,
        [contexto.organizacionId, versionPlano.almacenId],
      );
      const almacen = almacenRes.rows[0];

      const nivelesEdificioRes = await cliente.query(
        `SELECT id, organizacion_id AS "organizacionId", almacen_id AS "almacenId",
                codigo, nombre, esta_activo AS "estaActivo", version_fila AS "versionFila"
         FROM operacion.niveles_edificio
         WHERE organizacion_id = $1 AND almacen_id = $2 AND esta_activo = true
         ORDER BY codigo ASC`,
        [contexto.organizacionId, versionPlano.almacenId],
      );

      const nivelesPlanoRes = await cliente.query(
        `SELECT id, organizacion_id AS "organizacionId", version_plano_id AS "versionPlanoId",
                nivel_edificio_id AS "nivelEdificioId", elevacion_m AS "elevacionM",
                altura_libre_m AS "alturaLibreM", contorno, carga_maxima_kg AS "cargaMaximaKg",
                version_fila AS "versionFila"
         FROM operacion.niveles_planos
         WHERE organizacion_id = $1 AND version_plano_id = $2`,
        [contexto.organizacionId, versionPlanoId],
      );

      const zonasRes = await cliente.query(
        `SELECT id, organizacion_id AS "organizacionId", almacen_id AS "almacenId",
                codigo, nombre, finalidad, esta_activo AS "estaActivo", version_fila AS "versionFila"
         FROM operacion.zonas
         WHERE organizacion_id = $1 AND almacen_id = $2 AND esta_activo = true
         ORDER BY codigo ASC`,
        [contexto.organizacionId, versionPlano.almacenId],
      );

      const estanteriasRes = await cliente.query(
        `SELECT id, organizacion_id AS "organizacionId", almacen_id AS "almacenId",
                codigo, nombre, esta_activo AS "estaActivo", version_fila AS "versionFila"
         FROM operacion.estanterias
         WHERE organizacion_id = $1 AND almacen_id = $2 AND esta_activo = true
         ORDER BY codigo ASC`,
        [contexto.organizacionId, versionPlano.almacenId],
      );

      const ubicacionesRes = await cliente.query(
        `SELECT id, organizacion_id AS "organizacionId", almacen_id AS "almacenId",
                zona_id AS "zonaId", estanteria_id AS "estanteriaId", codigo,
                nivel_estanteria AS "nivelEstanteria", peso_maximo_kg AS "pesoMaximoKg",
                volumen_maximo_m3 AS "volumenMaximoM3", esta_activo AS "estaActivo",
                version_fila AS "versionFila"
         FROM operacion.ubicaciones
         WHERE organizacion_id = $1 AND almacen_id = $2 AND esta_activo = true
         ORDER BY codigo ASC`,
        [contexto.organizacionId, versionPlano.almacenId],
      );

      const elementosRes = await cliente.query(
        `SELECT id, organizacion_id AS "organizacionId", version_plano_id AS "versionPlanoId",
                nivel_edificio_id AS "nivelEdificioId", tipo, zona_id AS "zonaId",
                ubicacion_id AS "ubicacionId", estanteria_id AS "estanteriaId",
                etiqueta, poligono, cota_z_m AS "cotaZM", altura_m AS "alturaM",
                rotacion_grados AS "rotacionGrados", apariencia, version_fila AS "versionFila"
         FROM operacion.elementos_planos
         WHERE organizacion_id = $1 AND version_plano_id = $2
         ORDER BY fecha_creacion ASC`,
        [contexto.organizacionId, versionPlanoId],
      );

      return {
        versionPlano,
        almacen,
        nivelesEdificio: nivelesEdificioRes.rows,
        nivelesPlano: nivelesPlanoRes.rows,
        zonas: zonasRes.rows,
        estanterias: estanteriasRes.rows,
        ubicaciones: ubicacionesRes.rows,
        elementos: elementosRes.rows,
      };
    });
  }

  // 7. Sincronizar elementos y niveles del plano en borrador
  async sincronizarPlano(
    contexto: ContextoUsuario,
    versionPlanoId: UUID,
    dto: SincronizarPlanoDto,
  ): Promise<PlanoCompletoDetalle> {
    const plano = await this.obtenerPlanoPorId(contexto, versionPlanoId);
    if (!plano) {
      throw new ErrorDominio('No se encontró la versión de plano especificada');
    }
    if (plano.estado !== 'borrador') {
      throw new ErrorDominio('No se pueden modificar planos publicados o archivados');
    }

    await this.transaccional.ejecutarEnTransaccion(contexto, async (cliente) => {
      // 1. Actualizar niveles de plano
      for (const np of dto.nivelesPlanos) {
        await cliente.query(
          `INSERT INTO operacion.niveles_planos (
             organizacion_id, version_plano_id, nivel_edificio_id,
             elevacion_m, altura_libre_m, contorno, carga_maxima_kg, usuario_creacion_id
           )
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
           ON CONFLICT (organizacion_id, version_plano_id, nivel_edificio_id) DO UPDATE
           SET elevacion_m = EXCLUDED.elevacion_m,
               altura_libre_m = EXCLUDED.altura_libre_m,
               contorno = EXCLUDED.contorno,
               carga_maxima_kg = EXCLUDED.carga_maxima_kg`,
          [
            contexto.organizacionId,
            versionPlanoId,
            np.nivelEdificioId,
            np.elevacionM,
            np.alturaLibreM,
            JSON.stringify(np.contorno),
            np.cargaMaximaKg || null,
            contexto.usuarioId,
          ],
        );
      }

      // 2. Limpiar elementos existentes del plano para re-inserción atómica
      await cliente.query(
        `DELETE FROM operacion.elementos_planos
         WHERE organizacion_id = $1 AND version_plano_id = $2`,
        [contexto.organizacionId, versionPlanoId],
      );

      // 3. Insertar nuevos elementos
      for (const el of dto.elementos) {
        await cliente.query(
          `INSERT INTO operacion.elementos_planos (
             organizacion_id, version_plano_id, nivel_edificio_id, tipo,
             zona_id, ubicacion_id, estanteria_id, etiqueta, poligono,
             cota_z_m, altura_m, rotacion_grados, apariencia, usuario_creacion_id
           )
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)`,
          [
            contexto.organizacionId,
            versionPlanoId,
            el.nivelEdificioId,
            el.tipo,
            el.zonaId || null,
            el.ubicacionId || null,
            el.estanteriaId || null,
            el.etiqueta || null,
            JSON.stringify(el.poligono),
            el.cotaZM || 0,
            el.alturaM || null,
            el.rotacionGrados || 0,
            JSON.stringify(el.apariencia || {}),
            contexto.usuarioId,
          ],
        );
      }

      // 4. Actualizar observaciones si fueron provistas
      if (dto.observaciones !== undefined) {
        await cliente.query(
          `UPDATE operacion.versiones_planos
           SET observaciones = $1
           WHERE organizacion_id = $2 AND id = $3`,
          [dto.observaciones, contexto.organizacionId, versionPlanoId],
        );
      }
    });

    const completo = await this.obtenerPlanoCompleto(contexto, versionPlanoId);
    if (!completo) throw new ErrorDominio('Error cargando el plano actualizado');
    return completo;
  }

  // 8. Publicar plano
  async publicarPlano(
    contexto: ContextoUsuario,
    versionPlanoId: UUID,
    informeValidacion: InformeValidacionPlano,
  ): Promise<VersionPlanoItem> {
    return await this.transaccional.ejecutarEnTransaccion(contexto, async (cliente) => {
      // Obtener plano para conocer el almacén
      const resPlano = await cliente.query(
        `SELECT id, almacen_id, estado, numero_revision
         FROM operacion.versiones_planos
         WHERE organizacion_id = $1 AND id = $2`,
        [contexto.organizacionId, versionPlanoId],
      );
      if (resPlano.rows.length === 0) throw new ErrorDominio('Versión de plano no encontrada');
      const planoActual = resPlano.rows[0];

      // Archivar plano publicado anterior si existe
      await cliente.query(
        `UPDATE operacion.versiones_planos
         SET estado = 'archivado'
         WHERE organizacion_id = $1 AND almacen_id = $2 AND estado = 'publicado'`,
        [contexto.organizacionId, planoActual.almacen_id],
      );

      // Publicar el nuevo plano
      const sqlPub = `
        UPDATE operacion.versiones_planos
        SET estado = 'publicado',
            informe_validacion = $1,
            fecha_publicacion = now(),
            usuario_publicacion_id = $2
        WHERE organizacion_id = $3 AND id = $4
        RETURNING id, organizacion_id AS "organizacionId", almacen_id AS "almacenId",
                  numero_revision AS "numeroRevision", estado, observaciones,
                  informe_validacion AS "informeValidacion", fecha_publicacion AS "fechaPublicacion",
                  usuario_publicacion_id AS "usuarioPublicacionId", fecha_creacion AS "fechaCreacion",
                  usuario_creacion_id AS "usuarioCreacionId", version_fila AS "versionFila"
      `;
      const resPublicado = await cliente.query(sqlPub, [
        JSON.stringify(informeValidacion),
        contexto.usuarioId,
        contexto.organizacionId,
        versionPlanoId,
      ]);

      // Emitir notificación outbox de plano publicado
      await cliente.query(
        `INSERT INTO operacion.eventos_pendientes_notificacion (
           organizacion_id, tipo_evento, modulo, severidad, titulo, mensaje,
           entidad_tipo, entidad_clave, ruta_destino
         )
         VALUES ($1, 'plano_publicado', 'M03', 'informativa', 'Plano de Depósito Publicado',
                 $2, 'versiones_planos', $3, '/inventario-deposito')`,
        [
          contexto.organizacionId,
          `Se publicó formalmente la revisión #${planoActual.numero_revision} del plano del depósito`,
          JSON.stringify({ id: versionPlanoId, revision: planoActual.numero_revision }),
        ],
      );

      return resPublicado.rows[0];
    });
  }
}
