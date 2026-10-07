import { Injectable, NotFoundException, BadRequestException, ConflictException } from '@nestjs/common';
import { ContextoTransaccionalService } from '@infraestructura/base-datos/contexto-transaccional.service';
import { ContextoUsuario } from '@compartido/tipos/comunes';
import {
  CrearExpedienteDto,
  ActualizarEstadoExpedienteDto,
  RegistrarActuacionDto,
  VincularBloqueoInventarioDto,
  VincularDocumentoDto,
  CrearPlazoExpedienteDto,
  CumplirPlazoDto,
} from '../presentacion/dtos/expedientes.dtos';

export interface ExpedienteAduanero {
  id: string;
  organizacionId: string;
  numeroExpediente: string;
  autoridad: string;
  fechaApertura: string;
  resumen: string;
  estado: 'abierto' | 'en_revision' | 'liberado' | 'cerrado';
  usuarioResponsableId: string | null;
  responsableNombre?: string;
  fechaCierre: string | null;
  fechaCreacion: string;
  usuarioCreacionId: string;
  versionFila: number;
}

export interface ActuacionExpediente {
  id: string;
  organizacionId: string;
  expedienteId: string;
  tipoActuacion: string;
  descripcion: string;
  fechaOperacion: string;
  fechaCreacion: string;
  usuarioCreacionId: string;
  creadorNombre?: string;
  versionFila: number;
}

export interface BloqueoExpediente {
  id: string;
  organizacionId: string;
  expedienteId: string;
  bloqueoId: string;
  motivoBloqueo?: string;
  productoNombre?: string;
  codigoProducto?: string;
  cantidadBloqueada?: number;
  ubicacionCodigo?: string;
  estadoBloqueo?: string;
  fechaCreacion: string;
}

export interface DocumentoExpediente {
  id: string;
  organizacionId: string;
  expedienteId: string;
  documentoId: string;
  tituloDocumento?: string;
  nombreArchivo?: string;
  tamanoBytes?: number;
  tipoMime?: string;
  fechaCreacion: string;
}

export interface PlazoExpediente {
  id: string;
  organizacionId: string;
  expedienteId: string;
  titulo: string;
  fechaLimite: string;
  anticipacionAlertaMinutos: number;
  fechaCumplimiento: string | null;
  usuarioAsignadoId: string | null;
  asignadoNombre?: string;
  estaCumplido: boolean;
  estaVencido: boolean;
  fechaCreacion: string;
}

export interface DetalleExpediente extends ExpedienteAduanero {
  actuaciones: ActuacionExpediente[];
  bloqueos: BloqueoExpediente[];
  documentos: DocumentoExpediente[];
  plazos: PlazoExpediente[];
}

@Injectable()
export class ExpedientesRepositorio {
  constructor(private readonly db: ContextoTransaccionalService) {}

  // 1. EXPEDIENTES CRUD & BUSQUEDA
  async crearExpediente(
    contexto: ContextoUsuario,
    dto: CrearExpedienteDto,
  ): Promise<ExpedienteAduanero> {
    return this.db.ejecutarEnTransaccion(contexto, async (cliente) => {
      const sql = `
        INSERT INTO operacion.expedientes_aduaneros (
          organizacion_id,
          numero_expediente,
          autoridad,
          fecha_apertura,
          resumen,
          estado,
          usuario_responsable_id,
          usuario_creacion_id
        ) VALUES ($1, $2, $3, $4, $5, 'abierto', $6, $7)
        RETURNING
          id,
          organizacion_id AS "organizacionId",
          numero_expediente AS "numeroExpediente",
          autoridad,
          fecha_apertura AS "fechaApertura",
          resumen,
          estado,
          usuario_responsable_id AS "usuarioResponsableId",
          fecha_cierre AS "fechaCierre",
          fecha_creacion AS "fechaCreacion",
          usuario_creacion_id AS "usuarioCreacionId",
          version_fila AS "versionFila"
      `;
      const res = await cliente.query(sql, [
        contexto.organizacionId,
        dto.numeroExpediente.trim(),
        dto.autoridad.trim(),
        dto.fechaApertura,
        dto.resumen.trim(),
        dto.usuarioResponsableId || contexto.usuarioId,
        contexto.usuarioId,
      ]);

      const exp = res.rows[0];

      // Registrar actuación automática inicial de apertura
      await cliente.query(
        `INSERT INTO operacion.actuaciones_expedientes (
          organizacion_id,
          expediente_id,
          tipo_actuacion,
          descripcion,
          usuario_creacion_id
        ) VALUES ($1, $2, 'APERTURA', $3, $4)`,
        [
          contexto.organizacionId,
          exp.id,
          `Apertura del expediente aduanero ${exp.numeroExpediente} ante ${exp.autoridad}`,
          contexto.usuarioId,
        ],
      );

      return exp;
    });
  }

  async actualizarEstado(
    contexto: ContextoUsuario,
    expedienteId: string,
    dto: ActualizarEstadoExpedienteDto,
  ): Promise<ExpedienteAduanero> {
    return this.db.ejecutarEnTransaccion(contexto, async (cliente) => {
      const fechaCierre = dto.estado === 'cerrado' ? 'now()' : 'NULL';
      const sql = `
        UPDATE operacion.expedientes_aduaneros
        SET
          estado = $3,
          fecha_cierre = ${dto.estado === 'cerrado' ? 'now()' : 'NULL'}
        WHERE organizacion_id = $1 AND id = $2
        RETURNING
          id,
          organizacion_id AS "organizacionId",
          numero_expediente AS "numeroExpediente",
          autoridad,
          fecha_apertura AS "fechaApertura",
          resumen,
          estado,
          usuario_responsable_id AS "usuarioResponsableId",
          fecha_cierre AS "fechaCierre",
          fecha_creacion AS "fechaCreacion",
          usuario_creacion_id AS "usuarioCreacionId",
          version_fila AS "versionFila"
      `;
      const res = await cliente.query(sql, [
        contexto.organizacionId,
        expedienteId,
        dto.estado,
      ]);

      if (res.rows.length === 0) {
        throw new NotFoundException('Expediente no encontrado');
      }

      const exp = res.rows[0];

      // Registrar actuación histórica de transición de estado
      await cliente.query(
        `INSERT INTO operacion.actuaciones_expedientes (
          organizacion_id,
          expediente_id,
          tipo_actuacion,
          descripcion,
          usuario_creacion_id
        ) VALUES ($1, $2, 'CAMBIO_ESTADO', $3, $4)`,
        [
          contexto.organizacionId,
          exp.id,
          `Cambio de estado a "${dto.estado}". Motivo: ${dto.motivoCambio || 'Actualización de trámite'}`,
          contexto.usuarioId,
        ],
      );

      return exp;
    });
  }

  async listarExpedientes(
    contexto: ContextoUsuario,
    filtros?: {
      estado?: string;
      busqueda?: string;
    },
  ): Promise<ExpedienteAduanero[]> {
    return this.db.ejecutarEnTransaccion(contexto, async (cliente) => {
      let sql = `
        SELECT
          e.id,
          e.organizacion_id AS "organizacionId",
          e.numero_expediente AS "numeroExpediente",
          e.autoridad,
          e.fecha_apertura AS "fechaApertura",
          e.resumen,
          e.estado,
          e.usuario_responsable_id AS "usuarioResponsableId",
          u.nombre_completo AS "responsableNombre",
          e.fecha_cierre AS "fechaCierre",
          e.fecha_creacion AS "fechaCreacion",
          e.usuario_creacion_id AS "usuarioCreacionId",
          e.version_fila AS "versionFila"
        FROM operacion.expedientes_aduaneros e
        LEFT JOIN seguridad.usuarios u ON u.id = e.usuario_responsable_id
        WHERE e.organizacion_id = $1
      `;
      const params: any[] = [contexto.organizacionId];
      let paramIdx = 2;

      if (filtros?.estado) {
        sql += ` AND e.estado = $${paramIdx++}`;
        params.push(filtros.estado);
      }

      if (filtros?.busqueda) {
        sql += ` AND (e.numero_expediente ILIKE $${paramIdx} OR e.autoridad ILIKE $${paramIdx} OR e.resumen ILIKE $${paramIdx})`;
        params.push(`%${filtros.busqueda}%`);
        paramIdx++;
      }

      sql += ` ORDER BY e.fecha_creacion DESC`;
      const res = await cliente.query(sql, params);
      return res.rows;
    });
  }

  async obtenerDetalle(
    contexto: ContextoUsuario,
    expedienteId: string,
  ): Promise<DetalleExpediente> {
    return this.db.ejecutarEnTransaccion(contexto, async (cliente) => {
      // 1. Datos cabecera
      const sqlExp = `
        SELECT
          e.id,
          e.organizacion_id AS "organizacionId",
          e.numero_expediente AS "numeroExpediente",
          e.autoridad,
          e.fecha_apertura AS "fechaApertura",
          e.resumen,
          e.estado,
          e.usuario_responsable_id AS "usuarioResponsableId",
          u.nombre_completo AS "responsableNombre",
          e.fecha_cierre AS "fechaCierre",
          e.fecha_creacion AS "fechaCreacion",
          e.usuario_creacion_id AS "usuarioCreacionId",
          e.version_fila AS "versionFila"
        FROM operacion.expedientes_aduaneros e
        LEFT JOIN seguridad.usuarios u ON u.id = e.usuario_responsable_id
        WHERE e.organizacion_id = $1 AND e.id = $2
      `;
      const resExp = await cliente.query(sqlExp, [contexto.organizacionId, expedienteId]);
      if (resExp.rows.length === 0) {
        throw new NotFoundException('Expediente aduanero no encontrado');
      }
      const exp = resExp.rows[0];

      // 2. Actuaciones
      const sqlAct = `
        SELECT
          a.id,
          a.organizacion_id AS "organizacionId",
          a.expediente_id AS "expedienteId",
          a.tipo_actuacion AS "tipoActuacion",
          a.descripcion,
          a.fecha_operacion AS "fechaOperacion",
          a.fecha_creacion AS "fechaCreacion",
          a.usuario_creacion_id AS "usuarioCreacionId",
          u.nombre_completo AS "creadorNombre",
          a.version_fila AS "versionFila"
        FROM operacion.actuaciones_expedientes a
        LEFT JOIN seguridad.usuarios u ON u.id = a.usuario_creacion_id
        WHERE a.organizacion_id = $1 AND a.expediente_id = $2
        ORDER BY a.fecha_operacion DESC, a.fecha_creacion DESC
      `;
      const resAct = await cliente.query(sqlAct, [contexto.organizacionId, expedienteId]);

      // 3. Bloqueos de mercancía vinculados
      const sqlBloq = `
        SELECT
          be.id,
          be.organizacion_id AS "organizacionId",
          be.expediente_id AS "expedienteId",
          be.bloqueo_id AS "bloqueoId",
          b.motivo AS "motivoBloqueo",
          p.nombre AS "productoNombre",
          p.codigo_producto AS "codigoProducto",
          b.cantidad AS "cantidadBloqueada",
          u.codigo AS "ubicacionCodigo",
          CASE WHEN b.fecha_liberacion IS NULL THEN 'bloqueado' ELSE 'liberado' END AS "estadoBloqueo",
          be.fecha_creacion AS "fechaCreacion"
        FROM operacion.bloqueos_expedientes be
        JOIN operacion.bloqueos_inventario b ON b.id = be.bloqueo_id AND b.organizacion_id = be.organizacion_id
        LEFT JOIN operacion.partidas_mercancia par ON par.id = b.partida_mercancia_id AND par.organizacion_id = b.organizacion_id
        LEFT JOIN operacion.productos p ON p.id = par.producto_id AND p.organizacion_id = par.organizacion_id
        LEFT JOIN operacion.ubicaciones u ON u.id = b.ubicacion_id AND u.organizacion_id = b.organizacion_id
        WHERE be.organizacion_id = $1 AND be.expediente_id = $2
        ORDER BY be.fecha_creacion DESC
      `;
      const resBloq = await cliente.query(sqlBloq, [contexto.organizacionId, expedienteId]);

      // 4. Documentos adjuntos
      const sqlDocs = `
        SELECT
          de.id,
          de.organizacion_id AS "organizacionId",
          de.expediente_id AS "expedienteId",
          de.documento_id AS "documentoId",
          d.titulo AS "tituloDocumento",
          vd.nombre_original AS "nombreArchivo",
          vd.tamano_bytes AS "tamanoBytes",
          vd.tipo_mime AS "tipoMime",
          de.fecha_creacion AS "fechaCreacion"
        FROM operacion.documentos_expedientes de
        JOIN operacion.documentos d ON d.id = de.documento_id AND d.organizacion_id = de.organizacion_id
        LEFT JOIN LATERAL (
          SELECT nombre_original, tamano_bytes, tipo_mime
          FROM operacion.versiones_documentos
          WHERE documento_id = d.id AND organizacion_id = d.organizacion_id
          ORDER BY numero_version DESC
          LIMIT 1
        ) vd ON true
        WHERE de.organizacion_id = $1 AND de.expediente_id = $2
        ORDER BY de.fecha_creacion DESC
      `;
      const resDocs = await cliente.query(sqlDocs, [contexto.organizacionId, expedienteId]);

      // 5. Plazos
      const sqlPlazos = `
        SELECT
          p.id,
          p.organizacion_id AS "organizacionId",
          p.expediente_id AS "expedienteId",
          p.titulo,
          p.fecha_limite AS "fechaLimite",
          p.anticipacion_alerta_minutos AS "anticipacionAlertaMinutos",
          p.fecha_cumplimiento AS "fechaCumplimiento",
          p.usuario_asignado_id AS "usuarioAsignadoId",
          u.nombre_completo AS "asignadoNombre",
          (p.fecha_cumplimiento IS NOT NULL) AS "estaCumplido",
          (p.fecha_cumplimiento IS NULL AND now() > p.fecha_limite) AS "estaVencido",
          p.fecha_creacion AS "fechaCreacion"
        FROM operacion.plazos_expedientes p
        LEFT JOIN seguridad.usuarios u ON u.id = p.usuario_asignado_id
        WHERE p.organizacion_id = $1 AND p.expediente_id = $2
        ORDER BY p.fecha_limite ASC
      `;
      const resPlazos = await cliente.query(sqlPlazos, [contexto.organizacionId, expedienteId]);

      return {
        ...exp,
        actuaciones: resAct.rows,
        bloqueos: resBloq.rows,
        documentos: resDocs.rows,
        plazos: resPlazos.rows,
      };
    });
  }

  // 2. ACTUACIONES
  async registrarActuacion(
    contexto: ContextoUsuario,
    expedienteId: string,
    dto: RegistrarActuacionDto,
  ): Promise<ActuacionExpediente> {
    return this.db.ejecutarEnTransaccion(contexto, async (cliente) => {
      const sql = `
        INSERT INTO operacion.actuaciones_expedientes (
          organizacion_id,
          expediente_id,
          tipo_actuacion,
          descripcion,
          fecha_operacion,
          usuario_creacion_id
        ) VALUES ($1, $2, $3, $4, COALESCE($5, now()), $6)
        RETURNING
          id,
          organizacion_id AS "organizacionId",
          expediente_id AS "expedienteId",
          tipo_actuacion AS "tipoActuacion",
          descripcion,
          fecha_operacion AS "fechaOperacion",
          fecha_creacion AS "fechaCreacion",
          usuario_creacion_id AS "usuarioCreacionId",
          version_fila AS "versionFila"
      `;
      const res = await cliente.query(sql, [
        contexto.organizacionId,
        expedienteId,
        dto.tipoActuacion.trim(),
        dto.descripcion.trim(),
        dto.fechaOperacion || null,
        contexto.usuarioId,
      ]);
      return res.rows[0];
    });
  }

  // 3. VINCULAR BLOQUEO DE INVENTARIO
  async vincularBloqueo(
    contexto: ContextoUsuario,
    expedienteId: string,
    dto: VincularBloqueoInventarioDto,
  ): Promise<BloqueoExpediente> {
    return this.db.ejecutarEnTransaccion(contexto, async (cliente) => {
      const sql = `
        INSERT INTO operacion.bloqueos_expedientes (
          organizacion_id,
          expediente_id,
          bloqueo_id,
          usuario_creacion_id
        ) VALUES ($1, $2, $3, $4)
        RETURNING
          id,
          organizacion_id AS "organizacionId",
          expediente_id AS "expedienteId",
          bloqueo_id AS "bloqueoId",
          fecha_creacion AS "fechaCreacion"
      `;
      const res = await cliente.query(sql, [
        contexto.organizacionId,
        expedienteId,
        dto.bloqueoId,
        contexto.usuarioId,
      ]);

      // Actuación histórica
      await cliente.query(
        `INSERT INTO operacion.actuaciones_expedientes (
          organizacion_id,
          expediente_id,
          tipo_actuacion,
          descripcion,
          usuario_creacion_id
        ) VALUES ($1, $2, 'VINCULACION_MERCANCIA', $3, $4)`,
        [
          contexto.organizacionId,
          expedienteId,
          `Inmovilización y bloqueo de mercancía ID ${dto.bloqueoId} vinculado al expediente`,
          contexto.usuarioId,
        ],
      );

      return res.rows[0];
    });
  }

  // 4. VINCULAR DOCUMENTO
  async vincularDocumento(
    contexto: ContextoUsuario,
    expedienteId: string,
    dto: VincularDocumentoDto,
  ): Promise<DocumentoExpediente> {
    return this.db.ejecutarEnTransaccion(contexto, async (cliente) => {
      const sql = `
        INSERT INTO operacion.documentos_expedientes (
          organizacion_id,
          expediente_id,
          documento_id,
          usuario_creacion_id
        ) VALUES ($1, $2, $3, $4)
        RETURNING
          id,
          organizacion_id AS "organizacionId",
          expediente_id AS "expedienteId",
          documento_id AS "documentoId",
          fecha_creacion AS "fechaCreacion"
      `;
      const res = await cliente.query(sql, [
        contexto.organizacionId,
        expedienteId,
        dto.documentoId,
        contexto.usuarioId,
      ]);
      return res.rows[0];
    });
  }

  // 5. PLAZOS
  async crearPlazo(
    contexto: ContextoUsuario,
    expedienteId: string,
    dto: CrearPlazoExpedienteDto,
  ): Promise<PlazoExpediente> {
    return this.db.ejecutarEnTransaccion(contexto, async (cliente) => {
      const sql = `
        INSERT INTO operacion.plazos_expedientes (
          organizacion_id,
          expediente_id,
          titulo,
          fecha_limite,
          anticipacion_alerta_minutos,
          usuario_asignado_id,
          usuario_creacion_id
        ) VALUES ($1, $2, $3, $4, $5, $6, $7)
        RETURNING
          id,
          organizacion_id AS "organizacionId",
          expediente_id AS "expedienteId",
          titulo,
          fecha_limite AS "fechaLimite",
          anticipacion_alerta_minutos AS "anticipacionAlertaMinutos",
          fecha_cumplimiento AS "fechaCumplimiento",
          usuario_asignado_id AS "usuarioAsignadoId",
          false AS "estaCumplido",
          (now() > fecha_limite) AS "estaVencido",
          fecha_creacion AS "fechaCreacion"
      `;
      const res = await cliente.query(sql, [
        contexto.organizacionId,
        expedienteId,
        dto.titulo.trim(),
        dto.fechaLimite,
        dto.anticipacionAlertaMinutos,
        dto.usuarioAsignadoId || null,
        contexto.usuarioId,
      ]);
      return res.rows[0];
    });
  }

  async cumplirPlazo(
    contexto: ContextoUsuario,
    plazoId: string,
    dto?: CumplirPlazoDto,
  ): Promise<PlazoExpediente> {
    return this.db.ejecutarEnTransaccion(contexto, async (cliente) => {
      const sql = `
        UPDATE operacion.plazos_expedientes
        SET fecha_cumplimiento = COALESCE($3, now())
        WHERE organizacion_id = $1 AND id = $2 AND fecha_cumplimiento IS NULL
        RETURNING
          id,
          organizacion_id AS "organizacionId",
          expediente_id AS "expedienteId",
          titulo,
          fecha_limite AS "fechaLimite",
          anticipacion_alerta_minutos AS "anticipacionAlertaMinutos",
          fecha_cumplimiento AS "fechaCumplimiento",
          usuario_asignado_id AS "usuarioAsignadoId",
          true AS "estaCumplido",
          false AS "estaVencido",
          fecha_creacion AS "fechaCreacion"
      `;
      const res = await cliente.query(sql, [
        contexto.organizacionId,
        plazoId,
        dto?.fechaCumplimiento || null,
      ]);

      if (res.rows.length === 0) {
        throw new BadRequestException('Plazo no encontrado o ya marcado como cumplido');
      }

      return res.rows[0];
    });
  }

  // 6. RESUMEN PANEL
  async obtenerResumen(contexto: ContextoUsuario): Promise<{
    totalAbiertos: number;
    totalEnRevision: number;
    totalLiberados: number;
    totalCerrados: number;
    plazosPendientes: number;
    plazosVencidos: number;
  }> {
    return this.db.ejecutarEnTransaccion(contexto, async (cliente) => {
      const sql = `
        SELECT
          (SELECT COUNT(*) FROM operacion.expedientes_aduaneros WHERE organizacion_id = $1 AND estado = 'abierto')::int AS "totalAbiertos",
          (SELECT COUNT(*) FROM operacion.expedientes_aduaneros WHERE organizacion_id = $1 AND estado = 'en_revision')::int AS "totalEnRevision",
          (SELECT COUNT(*) FROM operacion.expedientes_aduaneros WHERE organizacion_id = $1 AND estado = 'liberado')::int AS "totalLiberados",
          (SELECT COUNT(*) FROM operacion.expedientes_aduaneros WHERE organizacion_id = $1 AND estado = 'cerrado')::int AS "totalCerrados",
          (SELECT COUNT(*) FROM operacion.plazos_expedientes WHERE organizacion_id = $1 AND fecha_cumplimiento IS NULL AND now() <= fecha_limite)::int AS "plazosPendientes",
          (SELECT COUNT(*) FROM operacion.plazos_expedientes WHERE organizacion_id = $1 AND fecha_cumplimiento IS NULL AND now() > fecha_limite)::int AS "plazosVencidos"
      `;
      const res = await cliente.query(sql, [contexto.organizacionId]);
      return res.rows[0];
    });
  }
}
