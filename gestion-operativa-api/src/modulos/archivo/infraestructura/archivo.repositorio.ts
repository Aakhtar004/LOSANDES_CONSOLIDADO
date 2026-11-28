import { Injectable, NotFoundException, BadRequestException, ConflictException } from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import * as crypto from 'crypto';
import { ContextoTransaccionalService } from '@infraestructura/base-datos/contexto-transaccional.service';
import { ContextoUsuario } from '@compartido/tipos/comunes';
import {
  CrearUbicacionArchivoDto,
  CrearRegistroArchivoDto,
  RegistrarPrestamoDto,
  RegistrarDevolucionDto,
  RegistrarTrasladoDto,
  VincularDocumentoDigitalDto,
  CrearExpedienteDocumentalDto,
  ActualizarExpedienteDocumentalDto,
  EliminarExpedienteDocumentalDto,
  AdjuntarDocumentoPdfDto,
  AdjuntarDocumentoSalidaDto,
  ProcesarPdfIngresoDto,
} from '../presentacion/dtos/archivo.dtos';
import { ExtractorPdfDeclaracionService } from './extractor-pdf-declaracion.service';
import { IntegracionesIaService } from '@modulos/integraciones-ia/infraestructura/integraciones-ia.service';

export interface UbicacionArchivo {
  id: string;
  organizacionId: string;
  codigo: string;
  descripcion: string;
  fechaCreacion: string;
}

export interface RegistroArchivo {
  id: string;
  organizacionId: string;
  codigo: string;
  titulo: string;
  clasificacion: string;
  fechaDocumento: string;
  ubicacionFisicaId: string | null;
  ubicacionCodigo?: string;
  ubicacionDescripcion?: string;
  conservarHasta: string | null;
  estado: 'disponible' | 'en_prestamo' | 'archivado';
  fechaCreacion: string;
  usuarioCreacionId: string;
  versionFila: number;
}

export interface MovimientoArchivo {
  id: string;
  organizacionId: string;
  registroArchivoId: string;
  tipo: 'entrada' | 'salida' | 'devolucion' | 'traslado';
  fechaOperacion: string;
  destinatario: string | null;
  finalidad: string;
  ubicacionOrigenId: string | null;
  ubicacionOrigenCodigo?: string;
  ubicacionDestinoId: string | null;
  ubicacionDestinoCodigo?: string;
  fechaCreacion: string;
  usuarioCreacionId: string;
  creadorNombre?: string;
}

export interface PrestamoArchivo {
  id: string;
  organizacionId: string;
  registroArchivoId: string;
  movimientoSalidaId: string;
  movimientoDevolucionId: string | null;
  usuarioPrestatarioId: string | null;
  nombrePrestatario: string;
  fechaLimite: string;
  fechaDevolucion: string | null;
  estaDevuelto: boolean;
  estaVencido: boolean;
  fechaCreacion: string;
}

export interface DocumentoArchivo {
  id: string;
  organizacionId: string;
  registroArchivoId: string;
  documentoId: string;
  tituloDocumento?: string;
  nombreArchivo?: string;
  tamanoBytes?: number;
  tipoMime?: string;
  fechaCreacion: string;
}

export interface DetalleRegistroArchivo extends RegistroArchivo {
  movimientos: MovimientoArchivo[];
  prestamos: PrestamoArchivo[];
  documentos: DocumentoArchivo[];
}

@Injectable()
export class ArchivoRepositorio {
  constructor(
    private readonly db: ContextoTransaccionalService,
    private readonly extractorPdf: ExtractorPdfDeclaracionService,
    private readonly integracionesIa: IntegracionesIaService,
  ) {}

  // 1. UBICACIONES FISICAS
  async crearUbicacion(
    contexto: ContextoUsuario,
    dto: CrearUbicacionArchivoDto,
  ): Promise<UbicacionArchivo> {
    return this.db.ejecutarEnTransaccion(contexto, async (cliente) => {
      const sql = `
        INSERT INTO operacion.ubicaciones_archivo (
          organizacion_id,
          codigo,
          descripcion,
          usuario_creacion_id
        ) VALUES ($1, $2, $3, $4)
        RETURNING
          id,
          organizacion_id AS "organizacionId",
          codigo,
          descripcion,
          fecha_creacion AS "fechaCreacion"
      `;
      const res = await cliente.query(sql, [
        contexto.organizacionId,
        dto.codigo.toUpperCase().trim(),
        dto.descripcion.trim(),
        contexto.usuarioId,
      ]);
      return res.rows[0];
    });
  }

  async listarUbicaciones(contexto: ContextoUsuario): Promise<UbicacionArchivo[]> {
    return this.db.ejecutarEnTransaccion(contexto, async (cliente) => {
      const sql = `
        SELECT
          id,
          organizacion_id AS "organizacionId",
          codigo,
          descripcion,
          fecha_creacion AS "fechaCreacion"
        FROM operacion.ubicaciones_archivo
        WHERE organizacion_id = $1
        ORDER BY codigo ASC
      `;
      const res = await cliente.query(sql, [contexto.organizacionId]);
      return res.rows;
    });
  }

  // 2. REGISTROS DE ARCHIVO (EXPEDIENTES FISICOS)
  async crearRegistro(
    contexto: ContextoUsuario,
    dto: CrearRegistroArchivoDto,
  ): Promise<RegistroArchivo> {
    return this.db.ejecutarEnTransaccion(contexto, async (cliente) => {
      const sql = `
        INSERT INTO operacion.registros_archivo (
          organizacion_id,
          codigo,
          titulo,
          clasificacion,
          fecha_documento,
          ubicacion_fisica_id,
          conservar_hasta,
          estado,
          usuario_creacion_id
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, 'disponible', $8)
        RETURNING
          id,
          organizacion_id AS "organizacionId",
          codigo,
          titulo,
          clasificacion,
          fecha_documento AS "fechaDocumento",
          ubicacion_fisica_id AS "ubicacionFisicaId",
          conservar_hasta AS "conservarHasta",
          estado,
          fecha_creacion AS "fechaCreacion",
          usuario_creacion_id AS "usuarioCreacionId",
          version_fila AS "versionFila"
      `;
      const res = await cliente.query(sql, [
        contexto.organizacionId,
        dto.codigo.toUpperCase().trim(),
        dto.titulo.trim(),
        dto.clasificacion.trim(),
        dto.fechaDocumento,
        dto.ubicacionFisicaId || null,
        dto.conservarHasta || null,
        contexto.usuarioId,
      ]);

      const reg = res.rows[0];

      // Registrar movimiento inicial de ingreso/entrada al archivo
      await cliente.query(
        `INSERT INTO operacion.movimientos_archivo (
          organizacion_id,
          registro_archivo_id,
          tipo,
          fecha_operacion,
          finalidad,
          ubicacion_destino_id,
          usuario_creacion_id
        ) VALUES ($1, $2, 'entrada', now(), $3, $4, $5)`,
        [
          contexto.organizacionId,
          reg.id,
          'Ingreso inicial y catalogación de expediente físico',
          dto.ubicacionFisicaId || null,
          contexto.usuarioId,
        ],
      );

      return reg;
    });
  }

  async listarRegistros(
    contexto: ContextoUsuario,
    filtros?: {
      clasificacion?: string;
      estado?: string;
      ubicacionFisicaId?: string;
      busqueda?: string;
      anio?: string;
    },
  ): Promise<RegistroArchivo[]> {
    return this.db.ejecutarEnTransaccion(contexto, async (cliente) => {
      let sql = `
        SELECT
          r.id,
          r.organizacion_id AS "organizacionId",
          r.codigo,
          r.titulo,
          r.clasificacion,
          r.fecha_documento AS "fechaDocumento",
          r.ubicacion_fisica_id AS "ubicacionFisicaId",
          u.codigo AS "ubicacionCodigo",
          u.descripcion AS "ubicacionDescripcion",
          r.conservar_hasta AS "conservarHasta",
          r.estado,
          r.fecha_creacion AS "fechaCreacion",
          r.usuario_creacion_id AS "usuarioCreacionId",
          r.version_fila AS "versionFila"
        FROM operacion.registros_archivo r
        LEFT JOIN operacion.ubicaciones_archivo u ON u.id = r.ubicacion_fisica_id AND u.organizacion_id = r.organizacion_id
        WHERE r.organizacion_id = $1
      `;
      const params: any[] = [contexto.organizacionId];
      let paramIdx = 2;

      if (filtros?.clasificacion) {
        sql += ` AND r.clasificacion = $${paramIdx++}`;
        params.push(filtros.clasificacion);
      }

      if (filtros?.estado) {
        sql += ` AND r.estado = $${paramIdx++}`;
        params.push(filtros.estado);
      }

      if (filtros?.ubicacionFisicaId) {
        sql += ` AND r.ubicacion_fisica_id = $${paramIdx++}`;
        params.push(filtros.ubicacionFisicaId);
      }

      if (filtros?.anio) {
        sql += ` AND EXTRACT(YEAR FROM r.fecha_documento) = $${paramIdx++}`;
        params.push(filtros.anio);
      }

      if (filtros?.busqueda) {
        sql += ` AND (r.codigo ILIKE $${paramIdx} OR r.titulo ILIKE $${paramIdx} OR r.clasificacion ILIKE $${paramIdx})`;
        params.push(`%${filtros.busqueda}%`);
        paramIdx++;
      }

      sql += ` ORDER BY r.fecha_creacion DESC`;
      const res = await cliente.query(sql, params);
      return res.rows;
    });
  }

  async obtenerDetalle(
    contexto: ContextoUsuario,
    registroId: string,
  ): Promise<DetalleRegistroArchivo> {
    return this.db.ejecutarEnTransaccion(contexto, async (cliente) => {
      // 1. Registro cabecera
      const sqlReg = `
        SELECT
          r.id,
          r.organizacion_id AS "organizacionId",
          r.codigo,
          r.titulo,
          r.clasificacion,
          r.fecha_documento AS "fechaDocumento",
          r.ubicacion_fisica_id AS "ubicacionFisicaId",
          u.codigo AS "ubicacionCodigo",
          u.descripcion AS "ubicacionDescripcion",
          r.conservar_hasta AS "conservarHasta",
          r.estado,
          r.fecha_creacion AS "fechaCreacion",
          r.usuario_creacion_id AS "usuarioCreacionId",
          r.version_fila AS "versionFila"
        FROM operacion.registros_archivo r
        LEFT JOIN operacion.ubicaciones_archivo u ON u.id = r.ubicacion_fisica_id AND u.organizacion_id = r.organizacion_id
        WHERE r.organizacion_id = $1 AND r.id = $2
      `;
      const resReg = await cliente.query(sqlReg, [contexto.organizacionId, registroId]);
      if (resReg.rows.length === 0) {
        throw new NotFoundException('Registro de archivo no encontrado');
      }
      const reg = resReg.rows[0];

      // 2. Movimientos
      const sqlMov = `
        SELECT
          m.id,
          m.organizacion_id AS "organizacionId",
          m.registro_archivo_id AS "registroArchivoId",
          m.tipo,
          m.fecha_operacion AS "fechaOperacion",
          m.destinatario,
          m.finalidad,
          m.ubicacion_origen_id AS "ubicacionOrigenId",
          uo.codigo AS "ubicacionOrigenCodigo",
          m.ubicacion_destino_id AS "ubicacionDestinoId",
          ud.codigo AS "ubicacionDestinoCodigo",
          m.fecha_creacion AS "fechaCreacion",
          m.usuario_creacion_id AS "usuarioCreacionId",
          usr.nombre_completo AS "creadorNombre"
        FROM operacion.movimientos_archivo m
        LEFT JOIN operacion.ubicaciones_archivo uo ON uo.id = m.ubicacion_origen_id AND uo.organizacion_id = m.organizacion_id
        LEFT JOIN operacion.ubicaciones_archivo ud ON ud.id = m.ubicacion_destino_id AND ud.organizacion_id = m.organizacion_id
        LEFT JOIN seguridad.usuarios usr ON usr.id = m.usuario_creacion_id
        WHERE m.organizacion_id = $1 AND m.registro_archivo_id = $2
        ORDER BY m.fecha_operacion DESC, m.fecha_creacion DESC
      `;
      const resMov = await cliente.query(sqlMov, [contexto.organizacionId, registroId]);

      // 3. Préstamos
      const sqlPrest = `
        SELECT
          p.id,
          p.organizacion_id AS "organizacionId",
          p.registro_archivo_id AS "registroArchivoId",
          p.movimiento_salida_id AS "movimientoSalidaId",
          p.movimiento_devolucion_id AS "movimientoDevolucionId",
          p.usuario_prestatario_id AS "usuarioPrestatarioId",
          p.nombre_prestatario AS "nombrePrestatario",
          p.fecha_limite AS "fechaLimite",
          p.fecha_devolucion AS "fechaDevolucion",
          (p.fecha_devolucion IS NOT NULL) AS "estaDevuelto",
          (p.fecha_devolucion IS NULL AND now() > p.fecha_limite) AS "estaVencido",
          p.fecha_creacion AS "fechaCreacion"
        FROM operacion.prestamos_archivo p
        WHERE p.organizacion_id = $1 AND p.registro_archivo_id = $2
        ORDER BY p.fecha_creacion DESC
      `;
      const resPrest = await cliente.query(sqlPrest, [contexto.organizacionId, registroId]);

      // 4. Documentos digitales adjuntos
      const sqlDocs = `
        SELECT
          da.id,
          da.organizacion_id AS "organizacionId",
          da.registro_archivo_id AS "registroArchivoId",
          da.documento_id AS "documentoId",
          d.titulo AS "tituloDocumento",
          vd.nombre_original AS "nombreArchivo",
          vd.tamano_bytes AS "tamanoBytes",
          vd.tipo_mime AS "tipoMime",
          da.fecha_creacion AS "fechaCreacion"
        FROM operacion.documentos_archivo da
        JOIN operacion.documentos d ON d.id = da.documento_id AND d.organizacion_id = da.organizacion_id
        LEFT JOIN LATERAL (
          SELECT nombre_original, tamano_bytes, tipo_mime
          FROM operacion.versiones_documentos
          WHERE documento_id = d.id AND organizacion_id = d.organizacion_id
          ORDER BY numero_version DESC
          LIMIT 1
        ) vd ON true
        WHERE da.organizacion_id = $1 AND da.registro_archivo_id = $2
        ORDER BY da.fecha_creacion DESC
      `;
      const resDocs = await cliente.query(sqlDocs, [contexto.organizacionId, registroId]);

      return {
        ...reg,
        movimientos: resMov.rows,
        prestamos: resPrest.rows,
        documentos: resDocs.rows,
      };
    });
  }

  // 3. PRESTAMOS Y DEVOLUCIONES
  async registrarPrestamo(
    contexto: ContextoUsuario,
    registroId: string,
    dto: RegistrarPrestamoDto,
  ): Promise<PrestamoArchivo> {
    return this.db.ejecutarEnTransaccion(contexto, async (cliente) => {
      // Validar que el expediente esté disponible
      const reg = await cliente.query(
        `SELECT id, estado, ubicacion_fisica_id FROM operacion.registros_archivo WHERE organizacion_id = $1 AND id = $2 FOR UPDATE`,
        [contexto.organizacionId, registroId],
      );
      if (reg.rows.length === 0) {
        throw new NotFoundException('Registro de archivo no encontrado');
      }
      if (reg.rows[0].estado !== 'disponible') {
        throw new ConflictException(`El expediente no está disponible para préstamo (Estado actual: ${reg.rows[0].estado})`);
      }

      // 1. Insertar movimiento de salida
      const resMov = await cliente.query(
        `INSERT INTO operacion.movimientos_archivo (
          organizacion_id,
          registro_archivo_id,
          tipo,
          fecha_operacion,
          destinatario,
          finalidad,
          ubicacion_origen_id,
          usuario_creacion_id
        ) VALUES ($1, $2, 'salida', now(), $3, $4, $5, $6)
        RETURNING id`,
        [
          contexto.organizacionId,
          registroId,
          dto.nombrePrestatario.trim(),
          dto.finalidad.trim(),
          reg.rows[0].ubicacion_fisica_id,
          contexto.usuarioId,
        ],
      );
      const salidaId = resMov.rows[0].id;

      // 2. Insertar préstamo
      const resPrest = await cliente.query(
        `INSERT INTO operacion.prestamos_archivo (
          organizacion_id,
          registro_archivo_id,
          movimiento_salida_id,
          usuario_prestatario_id,
          nombre_prestatario,
          fecha_limite,
          usuario_creacion_id
        ) VALUES ($1, $2, $3, $4, $5, $6, $7)
        RETURNING
          id,
          organizacion_id AS "organizacionId",
          registro_archivo_id AS "registroArchivoId",
          movimiento_salida_id AS "movimientoSalidaId",
          movimiento_devolucion_id AS "movimientoDevolucionId",
          usuario_prestatario_id AS "usuarioPrestatarioId",
          nombre_prestatario AS "nombrePrestatario",
          fecha_limite AS "fechaLimite",
          fecha_devolucion AS "fechaDevolucion",
          false AS "estaDevuelto",
          (now() > fecha_limite) AS "estaVencido",
          fecha_creacion AS "fechaCreacion"`,
        [
          contexto.organizacionId,
          registroId,
          salidaId,
          dto.usuarioPrestatarioId || null,
          dto.nombrePrestatario.trim(),
          dto.fechaLimite,
          contexto.usuarioId,
        ],
      );

      // 3. Actualizar estado del registro a en_prestamo
      await cliente.query(
        `UPDATE operacion.registros_archivo SET estado = 'en_prestamo' WHERE organizacion_id = $1 AND id = $2`,
        [contexto.organizacionId, registroId],
      );

      return resPrest.rows[0];
    });
  }

  async registrarDevolucion(
    contexto: ContextoUsuario,
    prestamoId: string,
    dto?: RegistrarDevolucionDto,
  ): Promise<PrestamoArchivo> {
    return this.db.ejecutarEnTransaccion(contexto, async (cliente) => {
      // 1. Obtener préstamo
      const prest = await cliente.query(
        `SELECT id, registro_archivo_id, nombre_prestatario, fecha_devolucion
         FROM operacion.prestamos_archivo
         WHERE organizacion_id = $1 AND id = $2 FOR UPDATE`,
        [contexto.organizacionId, prestamoId],
      );
      if (prest.rows.length === 0) {
        throw new NotFoundException('Préstamo no encontrado');
      }
      if (prest.rows[0].fecha_devolucion !== null) {
        throw new BadRequestException('El préstamo ya ha sido devuelto anteriormente');
      }
      const regId = prest.rows[0].registro_archivo_id;

      // 2. Registrar movimiento de devolución
      const resMov = await cliente.query(
        `INSERT INTO operacion.movimientos_archivo (
          organizacion_id,
          registro_archivo_id,
          tipo,
          fecha_operacion,
          destinatario,
          finalidad,
          usuario_creacion_id
        ) VALUES ($1, $2, 'devolucion', now(), $3, $4, $5)
        RETURNING id`,
        [
          contexto.organizacionId,
          regId,
          prest.rows[0].nombre_prestatario,
          dto?.observaciones || 'Devolución conforme de expediente físico a custodia',
          contexto.usuarioId,
        ],
      );
      const devId = resMov.rows[0].id;

      // 3. Actualizar préstamo
      const resPrest = await cliente.query(
        `UPDATE operacion.prestamos_archivo
         SET
           fecha_devolucion = now(),
           movimiento_devolucion_id = $3
         WHERE organizacion_id = $1 AND id = $2
         RETURNING
          id,
          organizacion_id AS "organizacionId",
          registro_archivo_id AS "registroArchivoId",
          movimiento_salida_id AS "movimientoSalidaId",
          movimiento_devolucion_id AS "movimientoDevolucionId",
          usuario_prestatario_id AS "usuarioPrestatarioId",
          nombre_prestatario AS "nombrePrestatario",
          fecha_limite AS "fechaLimite",
          fecha_devolucion AS "fechaDevolucion",
          true AS "estaDevuelto",
          false AS "estaVencido",
          fecha_creacion AS "fechaCreacion"`,
        [contexto.organizacionId, prestamoId, devId],
      );

      // 4. Actualizar estado del registro a disponible
      await cliente.query(
        `UPDATE operacion.registros_archivo SET estado = 'disponible' WHERE organizacion_id = $1 AND id = $2`,
        [contexto.organizacionId, regId],
      );

      return resPrest.rows[0];
    });
  }

  // 4. TRASLADOS FISICOS
  async registrarTraslado(
    contexto: ContextoUsuario,
    registroId: string,
    dto: RegistrarTrasladoDto,
  ): Promise<RegistroArchivo> {
    return this.db.ejecutarEnTransaccion(contexto, async (cliente) => {
      const reg = await cliente.query(
        `SELECT id, ubicacion_fisica_id FROM operacion.registros_archivo WHERE organizacion_id = $1 AND id = $2 FOR UPDATE`,
        [contexto.organizacionId, registroId],
      );
      if (reg.rows.length === 0) {
        throw new NotFoundException('Registro de archivo no encontrado');
      }
      const ubicacionOrigen = reg.rows[0].ubicacion_fisica_id;

      // Movimiento traslado
      await cliente.query(
        `INSERT INTO operacion.movimientos_archivo (
          organizacion_id,
          registro_archivo_id,
          tipo,
          fecha_operacion,
          finalidad,
          ubicacion_origen_id,
          ubicacion_destino_id,
          usuario_creacion_id
        ) VALUES ($1, $2, 'traslado', now(), $3, $4, $5, $6)`,
        [
          contexto.organizacionId,
          registroId,
          dto.finalidad.trim(),
          ubicacionOrigen,
          dto.ubicacionDestinoId,
          contexto.usuarioId,
        ],
      );

      // Actualizar registro
      const res = await cliente.query(
        `UPDATE operacion.registros_archivo
         SET ubicacion_fisica_id = $3
         WHERE organizacion_id = $1 AND id = $2
         RETURNING
          id,
          organizacion_id AS "organizacionId",
          codigo,
          titulo,
          clasificacion,
          fecha_documento AS "fechaDocumento",
          ubicacion_fisica_id AS "ubicacionFisicaId",
          conservar_hasta AS "conservarHasta",
          estado,
          fecha_creacion AS "fechaCreacion",
          usuario_creacion_id AS "usuarioCreacionId",
          version_fila AS "versionFila"`,
        [contexto.organizacionId, registroId, dto.ubicacionDestinoId],
      );

      return res.rows[0];
    });
  }

  // 5. VINCULAR DOCUMENTO DIGITAL
  async vincularDocumento(
    contexto: ContextoUsuario,
    registroId: string,
    dto: VincularDocumentoDigitalDto,
  ): Promise<DocumentoArchivo> {
    return this.db.ejecutarEnTransaccion(contexto, async (cliente) => {
      const sql = `
        INSERT INTO operacion.documentos_archivo (
          organizacion_id,
          registro_archivo_id,
          documento_id,
          usuario_creacion_id
        ) VALUES ($1, $2, $3, $4)
        RETURNING
          id,
          organizacion_id AS "organizacionId",
          registro_archivo_id AS "registroArchivoId",
          documento_id AS "documentoId",
          fecha_creacion AS "fechaCreacion"
      `;
      const res = await cliente.query(sql, [
        contexto.organizacionId,
        registroId,
        dto.documentoId,
        contexto.usuarioId,
      ]);
      return res.rows[0];
    });
  }

  // 6. RESUMEN PANEL
  async obtenerResumen(contexto: ContextoUsuario): Promise<{
    totalRegistros: number;
    disponibles: number;
    enPrestamo: number;
    archivados: number;
    prestamosVencidos: number;
    totalUbicaciones: number;
  }> {
    return this.db.ejecutarEnTransaccion(contexto, async (cliente) => {
      const sql = `
        SELECT
          (SELECT COUNT(*) FROM operacion.registros_archivo WHERE organizacion_id = $1)::int AS "totalRegistros",
          (SELECT COUNT(*) FROM operacion.registros_archivo WHERE organizacion_id = $1 AND estado = 'disponible')::int AS "disponibles",
          (SELECT COUNT(*) FROM operacion.registros_archivo WHERE organizacion_id = $1 AND estado = 'en_prestamo')::int AS "enPrestamo",
          (SELECT COUNT(*) FROM operacion.registros_archivo WHERE organizacion_id = $1 AND estado = 'archivado')::int AS "archivados",
          (SELECT COUNT(*) FROM operacion.prestamos_archivo WHERE organizacion_id = $1 AND fecha_devolucion IS NULL AND now() > fecha_limite)::int AS "prestamosVencidos",
          (SELECT COUNT(*) FROM operacion.ubicaciones_archivo WHERE organizacion_id = $1)::int AS "totalUbicaciones"
      `;
      const res = await cliente.query(sql, [contexto.organizacionId]);
      return res.rows[0];
    });
  }

  // ============================================================================
  // 7. MÓDULO DE CONTROL DOCUMENTAL DE INGRESOS Y SALIDAS (M06)
  // ============================================================================

  async listarExpedientesDocumentales(
    contexto: ContextoUsuario,
    filtros: {
      tipoMovimiento?: string;
      estado?: string;
      cliente?: string;
      lugar?: string;
      almacenId?: string;
      anio?: number;
      fechaDesde?: string;
      fechaHasta?: string;
      busqueda?: string;
      estadoLogistico?: string;
      pagina?: number;
      limite?: number;
    },
  ): Promise<{
    items: any[];
    total: number;
    pagina: number;
    limite: number;
    kpis: { total: number; archivados: number; pendientes: number; traspasos: number };
  }> {
    return this.db.ejecutarEnTransaccion(contexto, async (cliente) => {
      const condiciones: string[] = ['ed.organizacion_id = $1', 'ed.eliminado_en IS NULL'];
      const params: any[] = [contexto.organizacionId];
      let pIdx = 2;

      if (filtros.tipoMovimiento) {
        condiciones.push(`ed.tipo_movimiento = $${pIdx++}`);
        params.push(filtros.tipoMovimiento);
      }
      if (filtros.estado) {
        condiciones.push(`ed.estado = $${pIdx++}`);
        params.push(filtros.estado);
      }
      if (filtros.cliente) {
        condiciones.push(`ed.cliente_nombre ILIKE $${pIdx++}`);
        params.push(`%${filtros.cliente}%`);
      }
      if (filtros.lugar) {
        condiciones.push(`ed.lugar ILIKE $${pIdx++}`);
        params.push(`%${filtros.lugar}%`);
      }
      if (filtros.almacenId) {
        condiciones.push(`ed.almacen_id = $${pIdx++}`);
        params.push(filtros.almacenId);
      }
      if (filtros.anio) {
        condiciones.push(`ed.anio = $${pIdx++}`);
        params.push(filtros.anio);
      }
      if (filtros.fechaDesde) {
        condiciones.push(`ed.fecha_documento >= $${pIdx++}`);
        params.push(filtros.fechaDesde);
      }
      if (filtros.fechaHasta) {
        condiciones.push(`ed.fecha_documento <= $${pIdx++}`);
        params.push(filtros.fechaHasta);
      }
      if (filtros.busqueda) {
        condiciones.push(
          `(ed.numero_documento ILIKE $${pIdx} OR ed.cliente_nombre ILIKE $${pIdx} OR ed.observaciones ILIKE $${pIdx} OR ed.procedencia ILIKE $${pIdx} OR COALESCE(ed.cliente_ruc, '') ILIKE $${pIdx} OR COALESCE(ed.numero_manifiesto, '') ILIKE $${pIdx})`,
        );
        params.push(`%${filtros.busqueda}%`);
        pIdx++;
      }

      const whereClause = condiciones.join(' AND ');

      // Filtro de Estado Logístico / Mercancía (determinado antes de paginación)
      let filtroLogisticoSql = '';
      if (filtros.estadoLogistico === 'salida_completa') {
        filtroLogisticoSql = `WHERE "estadoLogistico" = 'salida_completa'`;
      } else if (filtros.estadoLogistico === 'salida_parcial') {
        filtroLogisticoSql = `WHERE "estadoLogistico" = 'salida_parcial'`;
      } else if (filtros.estadoLogistico === 'en_deposito') {
        filtroLogisticoSql = `WHERE "estadoLogistico" = 'en_deposito'`;
      } else if (filtros.estadoLogistico === 'sin_ubicacion') {
        filtroLogisticoSql = `WHERE "estadoLogistico" = 'sin_ubicacion'`;
      } else if (filtros.estadoLogistico === 'todos') {
        filtroLogisticoSql = '';
      } else {
        // Por defecto 'activos': oculta los que ya tienen salida completa
        filtroLogisticoSql = `WHERE "estadoLogistico" != 'salida_completa'`;
      }

      const pagina = filtros.pagina && filtros.pagina > 0 ? Number(filtros.pagina) : 1;
      const limite = filtros.limite && filtros.limite > 0 ? Number(filtros.limite) : 25;
      const offset = (pagina - 1) * limite;

      // V08: Optimización de alto rendimiento para PostgreSQL con RLS.
      // 1) Las agregaciones de saldos, salidas y asignaciones se precomputan en CTEs MATERIALIZED
      //    indexadas por organizacion_id (O(1) lookups en vez de correlated subqueries por fila).
      // 2) Se calculan los KPIs y total general sin unir adjuntos ni versiones pesadas.
      // 3) La consulta de items pagina primero con LIMIT/OFFSET y enriquece únicamente las 25 filas visibles.
      const sqlKpis = `
        WITH saldos_partida AS MATERIALIZED (
          SELECT
            partida_mercancia_id,
            SUM(cantidad)::numeric AS saldo,
            COUNT(DISTINCT movimiento_id) FILTER (WHERE cantidad < 0)::int AS salidas_partida
          FROM operacion.asientos_inventario
          WHERE organizacion_id = $1
          GROUP BY partida_mercancia_id
        ),
        salidas_exp AS MATERIALIZED (
          SELECT
            expediente_documental_id,
            COUNT(*)::int AS salidas_directas
          FROM operacion.movimientos_inventario
          WHERE organizacion_id = $1
            AND tipo = 'salida'
            AND motivo NOT ILIKE '%anulad%'
            AND expediente_documental_id IS NOT NULL
          GROUP BY expediente_documental_id
        ),
        ingresos_exp AS MATERIALIZED (
          SELECT DISTINCT ON (COALESCE(m.expediente_documental_id, ed.id))
            COALESCE(m.expediente_documental_id, ed.id) AS exp_id,
            asi.partida_mercancia_id
          FROM operacion.movimientos_inventario m
          JOIN operacion.asientos_inventario asi
            ON asi.organizacion_id = m.organizacion_id
            AND asi.movimiento_id = m.id
            AND asi.cantidad > 0
          LEFT JOIN operacion.expedientes_documentales ed
            ON ed.organizacion_id = m.organizacion_id
            AND ed.movimiento_operativo_id = m.id
          WHERE m.organizacion_id = $1
            AND m.tipo = 'ingreso'
          ORDER BY COALESCE(m.expediente_documental_id, ed.id), m.fecha_creacion DESC
        ),
        cuadrantes_exp AS MATERIALIZED (
          SELECT
            COALESCE(aci.expediente_documental_id, ed.id) AS exp_id,
            COUNT(DISTINCT (aci.almacen_id, aci.nivel_edificio_id, aci.fila, aci.columna)) FILTER (WHERE aci.estado = 'activo')::int AS activos
          FROM operacion.asignaciones_cuadrantes_inventario aci
          LEFT JOIN operacion.expedientes_documentales ed
            ON ed.organizacion_id = aci.organizacion_id
            AND ed.movimiento_operativo_id = aci.movimiento_id
          WHERE aci.organizacion_id = $1
            AND aci.estado IN ('activo', 'liberado')
          GROUP BY 1
        ),
        base_expedientes AS (
          SELECT
            ed.id,
            ed.estado,
            ed.movimiento_operativo_id,
            COALESCE(ce.activos, 0) AS activos,
            sp.saldo,
            COALESCE(sp.salidas_partida, 0) + COALESCE(se.salidas_directas, 0) AS conteo_salidas
          FROM operacion.expedientes_documentales ed
          LEFT JOIN cuadrantes_exp ce ON ce.exp_id = ed.id
          LEFT JOIN ingresos_exp ie ON ie.exp_id = ed.id
          LEFT JOIN saldos_partida sp ON sp.partida_mercancia_id = ie.partida_mercancia_id
          LEFT JOIN salidas_exp se ON se.expediente_documental_id = ed.id
          WHERE ${whereClause}
        ),
        con_estado AS (
          SELECT
            be.*,
            CASE
              WHEN (be.activos > 0 OR be.movimiento_operativo_id IS NOT NULL) THEN
                CASE
                  WHEN be.conteo_salidas > 0 AND be.saldo IS NOT NULL AND be.saldo <= 0 THEN 'salida_completa'
                  WHEN be.conteo_salidas > 0 AND be.saldo IS NOT NULL AND be.saldo > 0 THEN 'salida_parcial'
                  ELSE 'en_deposito'
                END
              ELSE 'sin_ubicacion'
            END AS "estadoLogistico"
          FROM base_expedientes be
        )
        SELECT
          COUNT(*)::int AS "total",
          COUNT(*) FILTER (WHERE estado = 'archivado_fisico')::int AS "archivados",
          COUNT(*) FILTER (WHERE estado = 'pendiente')::int AS "pendientes",
          COUNT(*) FILTER (WHERE estado = 'traspaso')::int AS "traspasos"
        FROM con_estado
        ${filtroLogisticoSql}
      `;

      const resKpis = await cliente.query(sqlKpis, params);
      const kpis = resKpis.rows[0] || { total: 0, archivados: 0, pendientes: 0, traspasos: 0 };

      const limitParamIdx = pIdx++;
      const offsetParamIdx = pIdx++;

      const sqlItems = `
        WITH saldos_partida AS MATERIALIZED (
          SELECT
            partida_mercancia_id,
            SUM(cantidad)::numeric AS saldo,
            COUNT(DISTINCT movimiento_id) FILTER (WHERE cantidad < 0)::int AS salidas_partida
          FROM operacion.asientos_inventario
          WHERE organizacion_id = $1
          GROUP BY partida_mercancia_id
        ),
        salidas_exp AS MATERIALIZED (
          SELECT
            expediente_documental_id,
            COUNT(*)::int AS salidas_directas
          FROM operacion.movimientos_inventario
          WHERE organizacion_id = $1
            AND tipo = 'salida'
            AND motivo NOT ILIKE '%anulad%'
            AND expediente_documental_id IS NOT NULL
          GROUP BY expediente_documental_id
        ),
        ingresos_exp AS MATERIALIZED (
          SELECT DISTINCT ON (COALESCE(m.expediente_documental_id, ed.id))
            COALESCE(m.expediente_documental_id, ed.id) AS exp_id,
            asi.partida_mercancia_id,
            asi.cantidad::numeric AS cantidad_orig
          FROM operacion.movimientos_inventario m
          JOIN operacion.asientos_inventario asi
            ON asi.organizacion_id = m.organizacion_id
            AND asi.movimiento_id = m.id
            AND asi.cantidad > 0
          LEFT JOIN operacion.expedientes_documentales ed
            ON ed.organizacion_id = m.organizacion_id
            AND ed.movimiento_operativo_id = m.id
          WHERE m.organizacion_id = $1
            AND m.tipo = 'ingreso'
          ORDER BY COALESCE(m.expediente_documental_id, ed.id), m.fecha_creacion DESC
        ),
        cuadrantes_exp AS MATERIALIZED (
          SELECT
            COALESCE(aci.expediente_documental_id, ed.id) AS exp_id,
            COUNT(DISTINCT (aci.almacen_id, aci.nivel_edificio_id, aci.fila, aci.columna)) FILTER (WHERE aci.estado = 'activo')::int AS activos,
            COUNT(DISTINCT (aci.almacen_id, aci.nivel_edificio_id, aci.fila, aci.columna)) FILTER (WHERE aci.estado = 'liberado')::int AS liberados
          FROM operacion.asignaciones_cuadrantes_inventario aci
          LEFT JOIN operacion.expedientes_documentales ed
            ON ed.organizacion_id = aci.organizacion_id
            AND ed.movimiento_operativo_id = aci.movimiento_id
          WHERE aci.organizacion_id = $1
            AND aci.estado IN ('activo', 'liberado')
          GROUP BY 1
        ),
        base_expedientes AS (
          SELECT
            ed.*,
            COALESCE(ce.activos, 0) AS "cantidadCuadrantesAsignados",
            COALESCE(ce.liberados, 0) AS "cuadrantesHistoricosAsignados",
            ie.cantidad_orig AS "cantidadOriginal",
            sp.saldo AS "saldoActual",
            COALESCE(sp.salidas_partida, 0) + COALESCE(se.salidas_directas, 0) AS "conteoSalidas"
          FROM operacion.expedientes_documentales ed
          LEFT JOIN cuadrantes_exp ce ON ce.exp_id = ed.id
          LEFT JOIN ingresos_exp ie ON ie.exp_id = ed.id
          LEFT JOIN saldos_partida sp ON sp.partida_mercancia_id = ie.partida_mercancia_id
          LEFT JOIN salidas_exp se ON se.expediente_documental_id = ed.id
          WHERE ${whereClause}
        ),
        con_estado AS (
          SELECT
            be.*,
            CASE
              WHEN (be."cantidadCuadrantesAsignados" > 0 OR be.movimiento_operativo_id IS NOT NULL) THEN
                CASE
                  WHEN be."conteoSalidas" > 0 AND be."saldoActual" IS NOT NULL AND be."saldoActual" <= 0 THEN 'salida_completa'
                  WHEN be."conteoSalidas" > 0 AND be."saldoActual" IS NOT NULL AND be."saldoActual" > 0 THEN 'salida_parcial'
                  ELSE 'en_deposito'
                END
              ELSE 'sin_ubicacion'
            END AS "estadoLogistico"
          FROM base_expedientes be
        ),
        paginados AS MATERIALIZED (
          SELECT *
          FROM con_estado
          ${filtroLogisticoSql}
          ORDER BY fecha_documento DESC, fecha_creacion DESC
          LIMIT $${limitParamIdx} OFFSET $${offsetParamIdx}
        )
        SELECT
          p.id,
          p.organizacion_id AS "organizacionId",
          p.informacion_general_id AS "informacionGeneralId",
          p.tipo_movimiento AS "tipoMovimiento",
          p.numero_documento AS "numeroDocumento",
          COALESCE(p.numero_ingreso_operativo, p.numero_documento) AS "numeroIngresoOperativo",
          p.numero_manifiesto AS "numeroManifiesto",
          p.anio,
          p.cliente_id AS "clienteId",
          p.cliente_nombre AS "clienteNombre",
          p.cliente_ruc AS "clienteRuc",
          p.procedencia,
          p.lugar,
          p.via_transporte AS "viaTransporte",
          p.tipo_documento_transporte AS "tipoDocumentoTransporte",
          p.numero_documento_transporte AS "numeroDocumentoTransporte",
          p.forma_envio AS "formaEnvio",
          p.empresa_transportista AS "empresaTransportista",
          COALESCE(p.placas_transporte, '[]'::jsonb) AS "placasTransporte",
          p.deposito_franco_razon_social AS "depositoFrancoRazonSocial",
          p.deposito_franco_direccion AS "depositoFrancoDireccion",
          p.valor_fob_total AS "valorFobTotal",
          p.valor_seguro AS "valorSeguro",
          p.valor_flete AS "valorFlete",
          p.valor_cif_total AS "valorCifTotal",
          p.descripcion_general_mercancia AS "descripcionGeneralMercancia",
          p.origen_registro AS "origenRegistro",
          p.procesamiento_pdf_id AS "procesamientoPdfId",
          p.almacen_id AS "almacenId",
          COALESCE(alm.nombre, ub."almacenNombreUb") AS "almacenNombre",
          p.movimiento_operativo_id AS "movimientoOperativoId",
          p.fecha_documento AS "fechaDocumento",
          p.fecha_ingreso_deposito AS "fechaIngresoDeposito",
          p.numero_parte AS "numeroParte",
          p.total_partes AS "totalPartes",
          (LPAD(p.numero_parte::text, 2, '0') || '/' || LPAD(p.total_partes::text, 2, '0')) AS "parteFormateada",
          p.estado,
          p.motivo_pendiente AS "motivoPendiente",
          p.ubicacion_fisica AS "ubicacionFisica",
          p."cantidadCuadrantesAsignados",
          p."cuadrantesHistoricosAsignados",
          (
            SELECT json_agg(aci.codigo_cuadrante)
            FROM operacion.asignaciones_cuadrantes_inventario aci
            WHERE aci.organizacion_id = p.organizacion_id
              AND (aci.movimiento_id = p.movimiento_operativo_id OR aci.expediente_documental_id = p.id)
              AND aci.estado = 'activo'
          ) AS "cuadrantesAsignados",
          ub."almacenIdUbicado",
          ub."pisoNumeroUbicado",
          ub."nivelEdificioIdUbicado",
          p."saldoActual",
          p."cantidadOriginal",
          p."conteoSalidas",
          p.fecha_archivo_fisico AS "fechaArchivoFisico",
          p.observaciones,
          p.version_fila AS "versionFila",
          p.fecha_creacion AS "fechaCreacion",
          u.nombre_completo AS "usuarioCreacionNombre",
          (
            SELECT json_agg(json_build_object(
              'id', adj.id,
              'documentoId', adj.documento_id,
              'nombreArchivo', adj.nombre_archivo,
              'tamanoBytes', adj.tamano_bytes,
              'tipoMime', adj.tipo_mime,
              'versionArchivo', adj.version_archivo,
              'tipoAdjunto', adj.tipo_adjunto,
              'movimientoId', adj.movimiento_id,
              'numeroDocumentoSalida', adj.numero_documento_salida,
              'fechaDocumentoSalida', adj.fecha_documento_salida,
              'observaciones', adj.observaciones,
              'fechaCreacion', adj.fecha_creacion,
              'versiones', (
                SELECT COALESCE(json_agg(json_build_object(
                  'id', v.id,
                  'numeroVersion', v.numero_version,
                  'nombreOriginal', v.nombre_original,
                  'tamanoBytes', v.tamano_bytes,
                  'tipoMime', v.tipo_mime,
                  'fechaCreacion', v.fecha_creacion,
                  'usuarioCreacionNombre', uv.nombre_completo
                ) ORDER BY v.numero_version DESC), '[]'::json)
                FROM operacion.versiones_documentos v
                LEFT JOIN seguridad.usuarios uv ON uv.id = v.usuario_creacion_id
                WHERE v.documento_id = adj.documento_id
              )
            ))
            FROM operacion.adjuntos_expedientes_documentales adj
            WHERE adj.expediente_id = p.id
          ) AS "adjuntos",
          p."estadoLogistico"
        FROM paginados p
        LEFT JOIN operacion.almacenes alm ON alm.id = p.almacen_id
        LEFT JOIN seguridad.usuarios u ON u.id = p.usuario_creacion_id
        LEFT JOIN LATERAL (
          SELECT
            aci.almacen_id AS "almacenIdUbicado",
            alm_ub.nombre AS "almacenNombreUb",
            ne.piso_numero AS "pisoNumeroUbicado",
            aci.nivel_edificio_id AS "nivelEdificioIdUbicado"
          FROM operacion.asignaciones_cuadrantes_inventario aci
          JOIN operacion.almacenes alm_ub ON alm_ub.id = aci.almacen_id
          LEFT JOIN operacion.niveles_edificio ne ON ne.id = aci.nivel_edificio_id
          WHERE aci.organizacion_id = p.organizacion_id
            AND (aci.movimiento_id = p.movimiento_operativo_id OR aci.expediente_documental_id = p.id)
            AND aci.estado IN ('activo', 'liberado')
          ORDER BY (aci.estado = 'activo') DESC, aci.fecha_creacion DESC
          LIMIT 1
        ) ub ON TRUE
        ORDER BY p.fecha_documento DESC, p.fecha_creacion DESC
      `;

      const resItems = await cliente.query(sqlItems, [...params, limite, offset]);

      const itemsConEstado = resItems.rows.map((row: any) => ({
        ...row,
        saldoActual:
          row.saldoActual !== null && row.saldoActual !== undefined
            ? Number(row.saldoActual)
            : null,
        cantidadOriginal:
          row.cantidadOriginal !== null && row.cantidadOriginal !== undefined
            ? Number(row.cantidadOriginal)
            : null,
      }));

      return {
        items: itemsConEstado,
        total: kpis.total,
        pagina,
        limite,
        kpis,
      };
    });
  }

  // ============================================================================
  // 7.1 PROCESAMIENTO ASISTIDO DE PDF PARA INFORMACIÓN GENERAL (M06)
  // ============================================================================

  async procesarPdfIngresoBorrador(
    contexto: ContextoUsuario,
    dto: ProcesarPdfIngresoDto,
  ): Promise<any> {
    const cleanBase64 = (dto.archivoBase64 || '').replace(/^data:[^;]+;base64,/, '');
    const buffer = Buffer.from(cleanBase64, 'base64');

    // 1. Extracción estructurada local (cabeceras, datos generales, placas de todas las páginas)
    const extraccionLocal = await this.extractorPdf.inspeccionarYExtraerPdf(
      buffer,
      dto.nombreArchivo,
      dto.tipoMime || 'application/pdf',
    );

    let datosGenerales = extraccionLocal.datosGenerales;
    let advertencias = [...extraccionLocal.advertencias];
    const errores = [...extraccionLocal.errores];
    const trazabilidadCampos = { ...extraccionLocal.trazabilidadCampos };
    const modoExtraccion = dto.modoExtraccion || 'local';
    let proveedorIaUsado: string | null = null;
    let modeloIaUsado: string | null = null;

    // 2. Si el usuario solicitó modo IA, validar consentimiento expreso y consultar el adaptador multiproveedor
    if (modoExtraccion === 'ia') {
      const resultadoIa = await this.integracionesIa.ejecutarExtraccionGeneralConIa(contexto, {
        proveedorPreferido: dto.proveedorIa,
        modeloPreferido: dto.modeloIa,
        consentimientoExpreso: Boolean(dto.consentimientoIaExpreso),
        textoCabeceraResumen: extraccionLocal.textoCabeceraResumen,
        datosBaseLocales: extraccionLocal.datosGenerales,
      });

      proveedorIaUsado = resultadoIa.proveedor;
      modeloIaUsado = resultadoIa.modeloUtilizado;
      datosGenerales = {
        ...datosGenerales,
        ...resultadoIa.datosGenerales,
      };
      advertencias = [...advertencias, ...resultadoIa.advertenciasIa];

      Object.keys(trazabilidadCampos).forEach((k) => {
        trazabilidadCampos[k] = {
          ...trazabilidadCampos[k],
          metodo: 'ia_asistida',
        };
      });
    }

    // 3. Guardar archivo temporal para vista previa y posterior promoción al confirmar el expediente
    const rutaBase =
      process.env.RUTA_ALMACENAMIENTO_LOCAL ||
      path.resolve(process.cwd(), '../Base_Datos_Gestion_Operativa_v06/datos/archivos');
    const carpetaBorradores = path.join(rutaBase, 'borradores-pdf');
    if (!fs.existsSync(carpetaBorradores)) {
      fs.mkdirSync(carpetaBorradores, { recursive: true });
    }
    const nombreLimpio = path.basename(dto.nombreArchivo || 'declaracion.pdf');
    const claveTemporal = `${crypto.randomUUID()}-${nombreLimpio}`;
    const rutaTemporal = path.join(carpetaBorradores, claveTemporal);
    await fs.promises.writeFile(rutaTemporal, buffer);

    const estadoFinal =
      errores.length > 0
        ? 'fallido'
        : extraccionLocal.camposPendientes.length > 0
        ? 'requiere_revision'
        : 'listo_para_confirmar';

    return this.db.ejecutarEnTransaccion(contexto, async (cliente) => {
      const ins = await cliente.query(
        `INSERT INTO operacion.procesamientos_pdf_ingresos (
           organizacion_id, nombre_original, tipo_mime, tamano_bytes,
           huella_sha256, numero_paginas, ruta_temporal, modo_extraccion,
           proveedor_ia, modelo_ia, consentimiento_ia_otorgado, estado,
           tipo_documento_detectado, datos_extraidos, trazabilidad_campos,
           campos_pendientes, advertencias, errores, usuario_creacion_id
         ) VALUES (
           $1, $2, $3, $4,
           $5, $6, $7, $8,
           $9, $10, $11, $12,
           $13, $14::jsonb, $15::jsonb,
           $16::jsonb, $17::jsonb, $18::jsonb, $19
         )
         RETURNING id, fecha_creacion AS "fechaCreacion", expira_en AS "expiraEn"`,
        [
          contexto.organizacionId,
          nombreLimpio,
          dto.tipoMime || 'application/pdf',
          extraccionLocal.metadatosArchivo.tamanoBytes,
          extraccionLocal.metadatosArchivo.huellaSha256,
          extraccionLocal.metadatosArchivo.numeroPaginas,
          claveTemporal,
          modoExtraccion,
          proveedorIaUsado,
          modeloIaUsado,
          Boolean(dto.consentimientoIaExpreso),
          estadoFinal,
          extraccionLocal.tipoDocumentoDetectado,
          JSON.stringify(datosGenerales),
          JSON.stringify(trazabilidadCampos),
          JSON.stringify(extraccionLocal.camposPendientes),
          JSON.stringify(advertencias),
          JSON.stringify(errores),
          contexto.usuarioId,
        ],
      );

      if (errores.length > 0) {
        throw new BadRequestException(errores.join(' '));
      }

      return {
        procesamientoId: ins.rows[0].id,
        estado: estadoFinal,
        modoExtraccion,
        proveedorIa: proveedorIaUsado,
        modeloIa: modeloIaUsado,
        tipoDocumentoDetectado: extraccionLocal.tipoDocumentoDetectado,
        metadatosArchivo: extraccionLocal.metadatosArchivo,
        datosGenerales,
        trazabilidadCampos,
        camposPendientes: extraccionLocal.camposPendientes,
        advertencias,
        errores,
        fechaCreacion: ins.rows[0].fechaCreacion,
        expiraEn: ins.rows[0].expiraEn,
      };
    });
  }

  async obtenerProcesamientoPdf(contexto: ContextoUsuario, id: string): Promise<any> {
    return this.db.ejecutarEnTransaccion(contexto, async (cliente) => {
      const res = await cliente.query(
        `SELECT
           id AS "procesamientoId",
           nombre_original AS "nombreOriginal",
           tipo_mime AS "tipoMime",
           tamano_bytes AS "tamanoBytes",
           huella_sha256 AS "huellaSha256",
           numero_paginas AS "numeroPaginas",
           ruta_temporal AS "rutaTemporal",
           modo_extraccion AS "modoExtraccion",
           proveedor_ia AS "proveedorIa",
           modelo_ia AS "modeloIa",
           estado,
           tipo_documento_detectado AS "tipoDocumentoDetectado",
           datos_extraidos AS "datosGenerales",
           trazabilidad_campos AS "trazabilidadCampos",
           campos_pendientes AS "camposPendientes",
           advertencias,
           errores,
           expediente_confirmado_id AS "expedienteConfirmadoId",
           fecha_creacion AS "fechaCreacion",
           expira_en AS "expiraEn"
         FROM operacion.procesamientos_pdf_ingresos
         WHERE organizacion_id = $1 AND id = $2 LIMIT 1`,
        [contexto.organizacionId, id],
      );
      if (res.rows.length === 0) {
        throw new NotFoundException(`Procesamiento de PDF ${id} no encontrado.`);
      }
      return res.rows[0];
    });
  }

  async cancelarProcesamientoPdf(
    contexto: ContextoUsuario,
    id: string,
  ): Promise<{ cancelado: boolean; procesamientoId: string }> {
    return this.db.ejecutarEnTransaccion(contexto, async (cliente) => {
      const res = await cliente.query(
        `UPDATE operacion.procesamientos_pdf_ingresos
         SET estado = 'cancelado',
             usuario_modificacion_id = $3,
             fecha_modificacion = now()
         WHERE organizacion_id = $1 AND id = $2
         RETURNING ruta_temporal AS "rutaTemporal"`,
        [contexto.organizacionId, id, contexto.usuarioId],
      );
      if (res.rows.length === 0) {
        throw new NotFoundException(`Procesamiento de PDF ${id} no encontrado.`);
      }
      const claveTemporal = res.rows[0].rutaTemporal;
      if (claveTemporal) {
        const rutaBase =
          process.env.RUTA_ALMACENAMIENTO_LOCAL ||
          path.resolve(process.cwd(), '../Base_Datos_Gestion_Operativa_v06/datos/archivos');
        const rutaFisica = path.join(rutaBase, 'borradores-pdf', path.basename(claveTemporal));
        if (fs.existsSync(rutaFisica)) {
          try {
            await fs.promises.unlink(rutaFisica);
          } catch {
            // ignorar
          }
        }
      }
      return { cancelado: true, procesamientoId: id };
    });
  }

  async crearExpedienteDocumental(
    contexto: ContextoUsuario,
    dto: CrearExpedienteDocumentalDto,
  ): Promise<any> {
    if (dto.tipoMovimiento !== 'ingreso') {
      throw new BadRequestException(
        'La creación principal de expedientes en M06 está permitida únicamente para Ingresos de Mercancía. Las salidas deben originarse desde una operación válida de depósito (M03) sobre un ingreso existente.',
      );
    }
    if (dto.numeroParte > dto.totalPartes) {
      throw new BadRequestException('El número de parte no puede ser superior al total de partes');
    }
    if (dto.estado === 'pendiente' && (!dto.motivoPendiente || dto.motivoPendiente.trim() === '')) {
      throw new BadRequestException('El motivo es obligatorio cuando el estado de documentación está pendiente');
    }
    if (dto.estado === 'archivado_fisico' && (!dto.ubicacionFisica || dto.ubicacionFisica.trim() === '')) {
      throw new BadRequestException('Debe especificar la ubicación física (estante, caja o posición) cuando el estado es archivado físico');
    }

    return this.db.ejecutarEnTransaccion(contexto, async (cliente) => {
      // 1. Validar no duplicidad
      const checkSql = `
        SELECT id FROM operacion.expedientes_documentales
        WHERE organizacion_id = $1
          AND tipo_movimiento = $2
          AND numero_documento = $3
          AND anio = $4
          AND COALESCE(almacen_id, '00000000-0000-0000-0000-000000000000'::uuid) = COALESCE($5, '00000000-0000-0000-0000-000000000000'::uuid)
          AND numero_parte = $6
          AND eliminado_en IS NULL
      `;
      const existe = await cliente.query(checkSql, [
        contexto.organizacionId,
        dto.tipoMovimiento,
        dto.numeroDocumento,
        dto.anio,
        dto.almacenId || null,
        dto.numeroParte,
      ]);
      if (existe.rows.length > 0) {
        throw new ConflictException(
          `Ya existe un expediente registrado con el número ${dto.numeroDocumento} (${dto.tipoMovimiento}) para el año ${dto.anio} y parte ${dto.numeroParte}`,
        );
      }

      const fechaArchivoFisico =
        dto.estado === 'archivado_fisico'
          ? dto.fechaArchivoFisico || new Date().toISOString()
          : null;

      const placasNormalizadas = Array.isArray(dto.placasTransporte)
        ? Array.from(
            new Set(
              dto.placasTransporte
                .map((p) => String(p || '').trim().toUpperCase())
                .filter((p) => p.length > 0),
            ),
          )
        : [];

      const numeroIngresoOpFinal =
        dto.numeroIngresoOperativo?.trim() || dto.numeroDocumento.trim();
      const numeroManifiestoFinal =
        dto.numeroManifiesto?.trim() ||
        (dto.numeroDocumentoTransporte
          ? dto.tipoDocumentoTransporte
            ? `${dto.tipoDocumentoTransporte.trim()} - ${dto.numeroDocumentoTransporte.trim()}`
            : dto.numeroDocumentoTransporte.trim()
          : null);

      const origenRegistroFinal =
        dto.origenRegistro ||
        (dto.procesamientoPdfId ? 'pdf_asistido' : 'manual');

      // 2. Crear registro canónico en operacion.informacion_general_ingresos (Fuente Única M03-M06)
      const infoGenRes = await cliente.query(
        `INSERT INTO operacion.informacion_general_ingresos (
           organizacion_id, tipo_movimiento, numero_declaracion,
           numero_ingreso_operativo, numero_manifiesto, anio,
           fecha_registro, fecha_ingreso_deposito, cliente_id,
           cliente_nombre, cliente_ruc, procedencia, lugar_ingreso,
           via_transporte, tipo_documento_transporte, numero_documento_transporte,
           forma_envio, empresa_transportista, placas_transporte,
           deposito_franco_razon_social, deposito_franco_direccion,
           valor_fob_total, valor_seguro, valor_flete, valor_cif_total,
           descripcion_general_mercancia, observaciones_generales,
           origen_registro, usuario_creacion_id
         ) VALUES (
           $1, $2, $3,
           $4, $5, $6,
           $7, $8, $9,
           $10, $11, $12, $13,
           $14, $15, $16,
           $17, $18, $19::jsonb,
           $20, $21,
           $22, $23, $24, $25,
           $26, $27,
           $28, $29
         ) RETURNING id`,
        [
          contexto.organizacionId,
          dto.tipoMovimiento,
          dto.numeroDocumento.trim(),
          numeroIngresoOpFinal,
          numeroManifiestoFinal,
          dto.anio,
          dto.fechaDocumento,
          dto.fechaIngresoDeposito || null,
          dto.clienteId || null,
          dto.clienteNombre.trim(),
          dto.clienteRuc?.trim() || null,
          dto.procedencia.trim(),
          dto.lugar.trim(),
          dto.viaTransporte?.trim() || null,
          dto.tipoDocumentoTransporte?.trim() || null,
          dto.numeroDocumentoTransporte?.trim() || null,
          dto.formaEnvio?.trim() || null,
          dto.empresaTransportista?.trim() || null,
          JSON.stringify(placasNormalizadas),
          dto.depositoFrancoRazonSocial?.trim() || null,
          dto.depositoFrancoDireccion?.trim() || null,
          dto.valorFobTotal !== undefined && dto.valorFobTotal !== null ? Number(dto.valorFobTotal) : null,
          dto.valorSeguro !== undefined && dto.valorSeguro !== null ? Number(dto.valorSeguro) : null,
          dto.valorFlete !== undefined && dto.valorFlete !== null ? Number(dto.valorFlete) : null,
          dto.valorCifTotal !== undefined && dto.valorCifTotal !== null ? Number(dto.valorCifTotal) : null,
          dto.descripcionGeneralMercancia?.trim() || null,
          dto.observaciones?.trim() || null,
          origenRegistroFinal,
          contexto.usuarioId,
        ],
      );
      const informacionGeneralId = infoGenRes.rows[0].id;

      // 3. Crear expediente documental en M06 vinculado a la fuente única
      const sql = `
        INSERT INTO operacion.expedientes_documentales (
          organizacion_id,
          informacion_general_id,
          tipo_movimiento,
          numero_documento,
          numero_ingreso_operativo,
          numero_manifiesto,
          anio,
          cliente_id,
          cliente_nombre,
          cliente_ruc,
          procedencia,
          lugar,
          via_transporte,
          tipo_documento_transporte,
          numero_documento_transporte,
          forma_envio,
          empresa_transportista,
          placas_transporte,
          deposito_franco_razon_social,
          deposito_franco_direccion,
          valor_fob_total,
          valor_seguro,
          valor_flete,
          valor_cif_total,
          descripcion_general_mercancia,
          origen_registro,
          procesamiento_pdf_id,
          almacen_id,
          movimiento_operativo_id,
          fecha_documento,
          fecha_ingreso_deposito,
          numero_parte,
          total_partes,
          estado,
          motivo_pendiente,
          ubicacion_fisica,
          fecha_archivo_fisico,
          observaciones,
          usuario_creacion_id
        ) VALUES (
          $1, $2, $3, $4, $5, $6, $7, $8, $9, $10,
          $11, $12, $13, $14, $15, $16, $17, $18::jsonb, $19, $20,
          $21, $22, $23, $24, $25, $26, $27, $28, $29, $30,
          $31, $32, $33, $34, $35, $36, $37, $38, $39
        )
        RETURNING
          id,
          organizacion_id AS "organizacionId",
          informacion_general_id AS "informacionGeneralId",
          tipo_movimiento AS "tipoMovimiento",
          numero_documento AS "numeroDocumento",
          numero_ingreso_operativo AS "numeroIngresoOperativo",
          numero_manifiesto AS "numeroManifiesto",
          anio,
          cliente_id AS "clienteId",
          cliente_nombre AS "clienteNombre",
          cliente_ruc AS "clienteRuc",
          procedencia,
          lugar,
          via_transporte AS "viaTransporte",
          tipo_documento_transporte AS "tipoDocumentoTransporte",
          numero_documento_transporte AS "numeroDocumentoTransporte",
          forma_envio AS "formaEnvio",
          empresa_transportista AS "empresaTransportista",
          placas_transporte AS "placasTransporte",
          deposito_franco_razon_social AS "depositoFrancoRazonSocial",
          deposito_franco_direccion AS "depositoFrancoDireccion",
          valor_fob_total AS "valorFobTotal",
          valor_seguro AS "valorSeguro",
          valor_flete AS "valorFlete",
          valor_cif_total AS "valorCifTotal",
          descripcion_general_mercancia AS "descripcionGeneralMercancia",
          origen_registro AS "origenRegistro",
          procesamiento_pdf_id AS "procesamientoPdfId",
          almacen_id AS "almacenId",
          movimiento_operativo_id AS "movimientoOperativoId",
          fecha_documento AS "fechaDocumento",
          fecha_ingreso_deposito AS "fechaIngresoDeposito",
          numero_parte AS "numeroParte",
          total_partes AS "totalPartes",
          estado,
          motivo_pendiente AS "motivoPendiente",
          ubicacion_fisica AS "ubicacionFisica",
          fecha_archivo_fisico AS "fechaArchivoFisico",
          observaciones,
          version_fila AS "versionFila",
          fecha_creacion AS "fechaCreacion"
      `;

      const res = await cliente.query(sql, [
        contexto.organizacionId,
        informacionGeneralId,
        dto.tipoMovimiento,
        dto.numeroDocumento.trim(),
        numeroIngresoOpFinal,
        numeroManifiestoFinal,
        dto.anio,
        dto.clienteId || null,
        dto.clienteNombre.trim(),
        dto.clienteRuc?.trim() || null,
        dto.procedencia.trim(),
        dto.lugar.trim(),
        dto.viaTransporte?.trim() || null,
        dto.tipoDocumentoTransporte?.trim() || null,
        dto.numeroDocumentoTransporte?.trim() || null,
        dto.formaEnvio?.trim() || null,
        dto.empresaTransportista?.trim() || null,
        JSON.stringify(placasNormalizadas),
        dto.depositoFrancoRazonSocial?.trim() || null,
        dto.depositoFrancoDireccion?.trim() || null,
        dto.valorFobTotal !== undefined && dto.valorFobTotal !== null ? Number(dto.valorFobTotal) : null,
        dto.valorSeguro !== undefined && dto.valorSeguro !== null ? Number(dto.valorSeguro) : null,
        dto.valorFlete !== undefined && dto.valorFlete !== null ? Number(dto.valorFlete) : null,
        dto.valorCifTotal !== undefined && dto.valorCifTotal !== null ? Number(dto.valorCifTotal) : null,
        dto.descripcionGeneralMercancia?.trim() || null,
        origenRegistroFinal,
        dto.procesamientoPdfId || null,
        dto.almacenId || null,
        dto.movimientoOperativoId || null,
        dto.fechaDocumento,
        dto.fechaIngresoDeposito || null,
        dto.numeroParte,
        dto.totalPartes,
        dto.estado,
        dto.estado === 'pendiente' ? dto.motivoPendiente : null,
        dto.estado === 'archivado_fisico' ? dto.ubicacionFisica : null,
        fechaArchivoFisico,
        dto.observaciones || null,
        contexto.usuarioId,
      ]);

      const expediente = res.rows[0];

      await cliente.query(
        `UPDATE operacion.informacion_general_ingresos
         SET expediente_documental_id = $2,
             movimiento_operativo_id = $3
         WHERE organizacion_id = $1 AND id = $4`,
        [
          contexto.organizacionId,
          expediente.id,
          dto.movimientoOperativoId || null,
          informacionGeneralId,
        ],
      );

      // 4. Si incluye archivo PDF digital en base64, guardarlo como adjunto oficial
      if (dto.archivoBase64 && dto.nombreArchivoAdjunto) {
        const adj = await this.guardarAdjuntoInterno(
          cliente,
          contexto,
          expediente.id,
          dto.nombreArchivoAdjunto,
          dto.archivoBase64,
          'application/pdf',
          { tipoAdjunto: 'ingreso' },
        );
        if (dto.procesamientoPdfId) {
          await cliente.query(
            `UPDATE operacion.procesamientos_pdf_ingresos
             SET estado = 'confirmado',
                 expediente_confirmado_id = $3,
                 documento_adjunto_id = $4,
                 usuario_modificacion_id = $5,
                 fecha_modificacion = now()
             WHERE organizacion_id = $1 AND id = $2`,
            [
              contexto.organizacionId,
              dto.procesamientoPdfId,
              expediente.id,
              adj.documentoId,
              contexto.usuarioId,
            ],
          );
        }
      } else if (dto.procesamientoPdfId) {
        // Promover automáticamente el archivo PDF desde el borrador de extracción al expediente confirmado
        const procRes = await cliente.query(
          `SELECT nombre_original, tipo_mime, ruta_temporal
           FROM operacion.procesamientos_pdf_ingresos
           WHERE organizacion_id = $1 AND id = $2 LIMIT 1`,
          [contexto.organizacionId, dto.procesamientoPdfId],
        );
        if (procRes.rows.length > 0 && procRes.rows[0].ruta_temporal) {
          const proc = procRes.rows[0];
          const rutaBase =
            process.env.RUTA_ALMACENAMIENTO_LOCAL ||
            path.resolve(process.cwd(), '../Base_Datos_Gestion_Operativa_v06/datos/archivos');
          const rutaBorrador = path.join(rutaBase, 'borradores-pdf', path.basename(proc.ruta_temporal));
          if (fs.existsSync(rutaBorrador)) {
            const bufPdf = await fs.promises.readFile(rutaBorrador);
            const adj = await this.guardarAdjuntoInterno(
              cliente,
              contexto,
              expediente.id,
              proc.nombre_original || 'declaracion.pdf',
              bufPdf.toString('base64'),
              proc.tipo_mime || 'application/pdf',
              { tipoAdjunto: 'ingreso' },
            );
            await cliente.query(
              `UPDATE operacion.procesamientos_pdf_ingresos
               SET estado = 'confirmado',
                   expediente_confirmado_id = $3,
                   documento_adjunto_id = $4,
                   usuario_modificacion_id = $5,
                   fecha_modificacion = now()
               WHERE organizacion_id = $1 AND id = $2`,
              [
                contexto.organizacionId,
                dto.procesamientoPdfId,
                expediente.id,
                adj.documentoId,
                contexto.usuarioId,
              ],
            );
          }
        }
      }

      return expediente;
    });
  }

  async obtenerExpedienteDocumental(contexto: ContextoUsuario, id: string): Promise<any> {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id || '')) {
      throw new NotFoundException(`Expediente con ID ${id} no encontrado`);
    }
    return this.db.ejecutarEnTransaccion(contexto, async (cliente) => {
      const sql = `
        SELECT
          ed.id,
          ed.organizacion_id AS "organizacionId",
          ed.informacion_general_id AS "informacionGeneralId",
          ed.tipo_movimiento AS "tipoMovimiento",
          ed.numero_documento AS "numeroDocumento",
          COALESCE(ed.numero_ingreso_operativo, ed.numero_documento) AS "numeroIngresoOperativo",
          ed.numero_manifiesto AS "numeroManifiesto",
          ed.anio,
          ed.cliente_id AS "clienteId",
          ed.cliente_nombre AS "clienteNombre",
          ed.cliente_ruc AS "clienteRuc",
          ed.procedencia,
          ed.lugar,
          ed.via_transporte AS "viaTransporte",
          ed.tipo_documento_transporte AS "tipoDocumentoTransporte",
          ed.numero_documento_transporte AS "numeroDocumentoTransporte",
          ed.forma_envio AS "formaEnvio",
          ed.empresa_transportista AS "empresaTransportista",
          COALESCE(ed.placas_transporte, '[]'::jsonb) AS "placasTransporte",
          ed.deposito_franco_razon_social AS "depositoFrancoRazonSocial",
          ed.deposito_franco_direccion AS "depositoFrancoDireccion",
          ed.valor_fob_total AS "valorFobTotal",
          ed.valor_seguro AS "valorSeguro",
          ed.valor_flete AS "valorFlete",
          ed.valor_cif_total AS "valorCifTotal",
          ed.descripcion_general_mercancia AS "descripcionGeneralMercancia",
          ed.origen_registro AS "origenRegistro",
          ed.procesamiento_pdf_id AS "procesamientoPdfId",
          ed.almacen_id AS "almacenId",
          COALESCE(alm.nombre, (
            SELECT alm_ub.nombre
            FROM operacion.asignaciones_cuadrantes_inventario aci_alm
            JOIN operacion.almacenes alm_ub ON alm_ub.id = aci_alm.almacen_id
            WHERE (aci_alm.movimiento_id = ed.movimiento_operativo_id OR aci_alm.expediente_documental_id = ed.id)
              AND aci_alm.estado IN ('activo', 'liberado')
            ORDER BY (aci_alm.estado = 'activo') DESC, aci_alm.fecha_creacion DESC
            LIMIT 1
          )) AS "almacenNombre",
          ed.movimiento_operativo_id AS "movimientoOperativoId",
          ed.fecha_documento AS "fechaDocumento",
          ed.fecha_ingreso_deposito AS "fechaIngresoDeposito",
          ed.numero_parte AS "numeroParte",
          ed.total_partes AS "totalPartes",
          (LPAD(ed.numero_parte::text, 2, '0') || '/' || LPAD(ed.total_partes::text, 2, '0')) AS "parteFormateada",
          ed.estado,
          ed.motivo_pendiente AS "motivoPendiente",
          ed.ubicacion_fisica AS "ubicacionFisica",
          COALESCE((
            SELECT COUNT(DISTINCT (aci.almacen_id, aci.nivel_edificio_id, aci.fila, aci.columna))::int
            FROM operacion.asignaciones_cuadrantes_inventario aci
            WHERE (aci.movimiento_id = ed.movimiento_operativo_id OR aci.expediente_documental_id = ed.id)
              AND aci.estado = 'activo'
          ), 0) AS "cantidadCuadrantesAsignados",
          COALESCE((
            SELECT COUNT(DISTINCT (aci_h.almacen_id, aci_h.nivel_edificio_id, aci_h.fila, aci_h.columna))::int
            FROM operacion.asignaciones_cuadrantes_inventario aci_h
            WHERE (aci_h.movimiento_id = ed.movimiento_operativo_id OR aci_h.expediente_documental_id = ed.id)
              AND aci_h.estado = 'liberado'
          ), 0) AS "cuadrantesHistoricosAsignados",
          (
            SELECT json_agg(DISTINCT aci.codigo_cuadrante)
            FROM operacion.asignaciones_cuadrantes_inventario aci
            WHERE (aci.movimiento_id = ed.movimiento_operativo_id OR aci.expediente_documental_id = ed.id)
              AND aci.estado = 'activo'
          ) AS "cuadrantesAsignados",
          (
            SELECT aci.almacen_id
            FROM operacion.asignaciones_cuadrantes_inventario aci
            WHERE (aci.movimiento_id = ed.movimiento_operativo_id OR aci.expediente_documental_id = ed.id)
              AND aci.estado IN ('activo', 'liberado')
            ORDER BY (aci.estado = 'activo') DESC, aci.fecha_creacion DESC
            LIMIT 1
          ) AS "almacenIdUbicado",
          (
            SELECT ne.piso_numero
            FROM operacion.asignaciones_cuadrantes_inventario aci
            JOIN operacion.niveles_edificio ne ON ne.id = aci.nivel_edificio_id
            WHERE (aci.movimiento_id = ed.movimiento_operativo_id OR aci.expediente_documental_id = ed.id)
              AND aci.estado IN ('activo', 'liberado')
            ORDER BY (aci.estado = 'activo') DESC, aci.fecha_creacion DESC
            LIMIT 1
          ) AS "pisoNumeroUbicado",
          (
            SELECT aci.nivel_edificio_id
            FROM operacion.asignaciones_cuadrantes_inventario aci
            WHERE (aci.movimiento_id = ed.movimiento_operativo_id OR aci.expediente_documental_id = ed.id)
              AND aci.estado IN ('activo', 'liberado')
            ORDER BY (aci.estado = 'activo') DESC, aci.fecha_creacion DESC
            LIMIT 1
          ) AS "nivelEdificioIdUbicado",
          (
            SELECT COALESCE(SUM(asi_calc.cantidad), 0)::numeric
            FROM operacion.asientos_inventario asi_calc
            WHERE asi_calc.organizacion_id = ed.organizacion_id
              AND asi_calc.partida_mercancia_id = (
                SELECT asi_p.partida_mercancia_id
                FROM operacion.asientos_inventario asi_p
                JOIN operacion.movimientos_inventario m_p ON m_p.id = asi_p.movimiento_id
                WHERE (m_p.id = ed.movimiento_operativo_id OR m_p.expediente_documental_id = ed.id)
                  AND m_p.tipo = 'ingreso'
                LIMIT 1
              )
          ) AS "saldoActual",
          (
            SELECT asi_orig.cantidad::numeric
            FROM operacion.asientos_inventario asi_orig
            JOIN operacion.movimientos_inventario m_orig ON m_orig.id = asi_orig.movimiento_id
            WHERE (m_orig.id = ed.movimiento_operativo_id OR m_orig.expediente_documental_id = ed.id)
              AND m_orig.tipo = 'ingreso'
            LIMIT 1
          ) AS "cantidadOriginal",
          (
            SELECT COUNT(*)::int
            FROM operacion.movimientos_inventario ms_cont
            WHERE ms_cont.organizacion_id = ed.organizacion_id
              AND ms_cont.tipo = 'salida'
              AND (
                ms_cont.expediente_documental_id = ed.id
                OR ms_cont.id IN (
                  SELECT asi_s.movimiento_id FROM operacion.asientos_inventario asi_s
                  WHERE asi_s.partida_mercancia_id = (
                    SELECT asi_pm.partida_mercancia_id FROM operacion.asientos_inventario asi_pm
                    JOIN operacion.movimientos_inventario m_pm ON m_pm.id = asi_pm.movimiento_id
                    WHERE (m_pm.id = ed.movimiento_operativo_id OR m_pm.expediente_documental_id = ed.id)
                      AND m_pm.tipo = 'ingreso' LIMIT 1
                  ) AND asi_s.cantidad < 0
                )
              )
          ) AS "conteoSalidas",
          ed.fecha_archivo_fisico AS "fechaArchivoFisico",
          ed.observaciones,
          ed.version_fila AS "versionFila",
          ed.fecha_creacion AS "fechaCreacion",
          u.nombre_completo AS "usuarioCreacionNombre",
          ed.fecha_modificacion AS "fechaModificacion",
          um.nombre_completo AS "usuarioModificacionNombre",
          (
            SELECT json_agg(json_build_object(
              'id', adj.id,
              'documentoId', adj.documento_id,
              'nombreArchivo', adj.nombre_archivo,
              'tamanoBytes', adj.tamano_bytes,
              'tipoMime', adj.tipo_mime,
              'rutaObjeto', adj.ruta_objeto,
              'versionArchivo', adj.version_archivo,
              'fechaCreacion', adj.fecha_creacion,
              'usuarioCreacionNombre', uc.nombre_completo,
              'versiones', (
                SELECT COALESCE(json_agg(json_build_object(
                  'id', v.id,
                  'numeroVersion', v.numero_version,
                  'nombreOriginal', v.nombre_original,
                  'tamanoBytes', v.tamano_bytes,
                  'tipoMime', v.tipo_mime,
                  'fechaCreacion', v.fecha_creacion,
                  'usuarioCreacionNombre', uv.nombre_completo
                ) ORDER BY v.numero_version DESC), '[]'::json)
                FROM operacion.versiones_documentos v
                LEFT JOIN seguridad.usuarios uv ON uv.id = v.usuario_creacion_id
                WHERE v.documento_id = adj.documento_id
              )
            ))
            FROM operacion.adjuntos_expedientes_documentales adj
            LEFT JOIN seguridad.usuarios uc ON uc.id = adj.usuario_creacion_id
            WHERE adj.expediente_id = ed.id
          ) AS "adjuntos"
        FROM operacion.expedientes_documentales ed
        LEFT JOIN operacion.almacenes alm ON alm.id = ed.almacen_id
        LEFT JOIN seguridad.usuarios u ON u.id = ed.usuario_creacion_id
        LEFT JOIN seguridad.usuarios um ON um.id = ed.usuario_modificacion_id
        WHERE ed.organizacion_id = $1 AND ed.id = $2 AND ed.eliminado_en IS NULL
      `;
      const res = await cliente.query(sql, [contexto.organizacionId, id]);
      if (res.rows.length === 0) {
        throw new NotFoundException(`Expediente con ID ${id} no encontrado`);
      }
      const exp = res.rows[0];

      // Enriquecer con cálculo de estados logísticos, saldos e historial de salidas
      const movIngresoRes = await cliente.query(
        `SELECT m.id AS "movimientoId", m.fecha_creacion AS "fechaIngreso",
                asi.partida_mercancia_id AS "partidaId", asi.cantidad AS "cantidadIngreso"
         FROM operacion.movimientos_inventario m
         JOIN operacion.asientos_inventario asi ON (asi.organizacion_id, asi.movimiento_id) = (m.organizacion_id, m.id)
         WHERE m.organizacion_id = $1
           AND (m.id = $2 OR m.expediente_documental_id = $3)
           AND m.tipo = 'ingreso'
         LIMIT 1`,
        [contexto.organizacionId, exp.movimientoOperativoId || null, exp.id],
      );

      let saldoActual: number | null = null;
      let cantidadOriginal: number | null = null;
      let salidasRows: any[] = [];

      if (movIngresoRes.rows.length > 0) {
        const movIng = movIngresoRes.rows[0];
        cantidadOriginal = Number(movIng.cantidadIngreso);

        const saldoRes = await cliente.query(
          `SELECT COALESCE(SUM(cantidad), 0)::numeric AS saldo
           FROM operacion.asientos_inventario
           WHERE organizacion_id = $1 AND partida_mercancia_id = $2`,
          [contexto.organizacionId, movIng.partidaId],
        );
        saldoActual = Math.max(0, Number(saldoRes.rows[0]?.saldo || 0));

        // Obtener salidas físicas asociadas a la partida
        const salidasRes = await cliente.query(
          `SELECT
             ms.id AS "movimientoId",
             ms.fecha_operacion AS "fechaOperacion",
             ms.fecha_creacion AS "fechaCreacion",
             ms.motivo,
             ms.numero_ingreso AS "numeroSalida",
             ABS(asi_sal.cantidad)::numeric AS "cantidadRetirada",
             us.nombre_completo AS "usuarioNombre"
           FROM operacion.movimientos_inventario ms
           JOIN operacion.asientos_inventario asi_sal ON (asi_sal.organizacion_id, asi_sal.movimiento_id) = (ms.organizacion_id, ms.id)
           LEFT JOIN seguridad.usuarios us ON us.id = ms.usuario_creacion_id
           WHERE ms.organizacion_id = $1
             AND asi_sal.partida_mercancia_id = $2
             AND ms.tipo = 'salida'
           ORDER BY ms.fecha_creacion ASC`,
          [contexto.organizacionId, movIng.partidaId],
        );
        salidasRows = salidasRes.rows;
      }

      // Procesar historial de salidas con saldos sucesivos y documentos
      let saldoAcumulado = cantidadOriginal !== null ? cantidadOriginal : 0;
      const historialSalidas = [];

      for (const sal of salidasRows) {
        const cantRet = Number(sal.cantidadRetirada);
        saldoAcumulado = Math.max(0, saldoAcumulado - cantRet);

        // Buscar adjunto de salida vinculado
        const adjSalRes = await cliente.query(
          `SELECT
             adj.id,
             adj.documento_id AS "documentoId",
             adj.nombre_archivo AS "nombreArchivo",
             adj.tamano_bytes AS "tamanoBytes",
             adj.tipo_mime AS "tipoMime",
             adj.version_archivo AS "versionArchivo",
             adj.numero_documento_salida AS "numeroDocumentoSalida",
             adj.fecha_documento_salida AS "fechaDocumentoSalida",
             adj.observaciones,
             adj.fecha_creacion AS "fechaCreacion",
             (
               SELECT COALESCE(json_agg(json_build_object(
                 'id', v.id,
                 'numeroVersion', v.numero_version,
                 'nombreOriginal', v.nombre_original,
                 'tamanoBytes', v.tamano_bytes,
                 'tipoMime', v.tipo_mime,
                 'fechaCreacion', v.fecha_creacion
               ) ORDER BY v.numero_version DESC), '[]'::json)
               FROM operacion.versiones_documentos v
               WHERE v.documento_id = adj.documento_id
             ) AS "versiones"
           FROM operacion.adjuntos_expedientes_documentales adj
           WHERE adj.organizacion_id = $1
             AND (adj.movimiento_id = $2 OR (adj.expediente_id = $3 AND adj.tipo_adjunto = 'salida' AND adj.numero_documento_salida = $4))
           LIMIT 1`,
          [contexto.organizacionId, sal.movimientoId, exp.id, sal.numeroSalida],
        );

        const docSalida = adjSalRes.rows.length > 0 ? adjSalRes.rows[0] : null;

        // Cuadrantes liberados por esta salida
        const cuadLibRes = await cliente.query(
          `SELECT fila, columna, codigo_cuadrante AS "codigo"
           FROM operacion.asignaciones_cuadrantes_inventario
           WHERE organizacion_id = $1
             AND (movimiento_id = $2 OR documento_salida_id = $3)
             AND estado = 'liberado'`,
          [contexto.organizacionId, sal.movimientoId, exp.id],
        );

        historialSalidas.push({
          movimientoId: sal.movimientoId,
          fechaOperacion: sal.fechaOperacion || sal.fechaCreacion,
          fechaCreacion: sal.fechaCreacion,
          motivo: sal.motivo,
          numeroSalida: sal.numeroSalida,
          cantidadRetirada: cantRet,
          saldoResultante: saldoAcumulado,
          usuarioNombre: sal.usuarioNombre,
          cuadrantesLiberados: cuadLibRes.rows,
          documentoSalida: docSalida,
          documentoSalidaPendiente: !docSalida,
        });
      }

      // Determinar estado logístico
      const tieneUbicacionOCuadrantes =
        (exp.cantidadCuadrantesAsignados && exp.cantidadCuadrantesAsignados > 0) ||
        movIngresoRes.rows.length > 0;

      let estadoLogistico: 'sin_ubicacion' | 'en_deposito' | 'salida_parcial' | 'salida_completa' = 'sin_ubicacion';
      if (tieneUbicacionOCuadrantes) {
        if (historialSalidas.length === 0) {
          estadoLogistico = 'en_deposito';
        } else if (saldoActual !== null && saldoActual > 0) {
          estadoLogistico = 'salida_parcial';
        } else {
          estadoLogistico = 'salida_completa';
        }
      }

      // Clasificar adjuntos: documento de ingreso original vs documentos de salida
      const todosAdjuntos = Array.isArray(exp.adjuntos) ? exp.adjuntos : [];
      const documentoIngreso =
        todosAdjuntos.find((a: any) => a.tipoAdjunto === 'ingreso') ||
        todosAdjuntos[0] ||
        null;
      const documentosSalida = todosAdjuntos.filter((a: any) => a.tipoAdjunto === 'salida');

      return {
        ...exp,
        estadoLogistico,
        saldoActual,
        cantidadOriginalIngresada: cantidadOriginal,
        documentoIngreso,
        documentosSalida,
        historialSalidas,
      };
    });
  }

  async actualizarExpedienteDocumental(
    contexto: ContextoUsuario,
    id: string,
    dto: ActualizarExpedienteDocumentalDto,
  ): Promise<any> {
    return this.db.ejecutarEnTransaccion(contexto, async (cliente) => {
      // 1. Obtener registro actual y validar concurrencia optimista
      const actualRes = await cliente.query(
        `SELECT * FROM operacion.expedientes_documentales
         WHERE organizacion_id = $1 AND id = $2 AND eliminado_en IS NULL`,
        [contexto.organizacionId, id],
      );
      if (actualRes.rows.length === 0) {
        throw new NotFoundException(`Expediente con ID ${id} no encontrado`);
      }
      const actual = actualRes.rows[0];
      if (Number(actual.version_fila) !== Number(dto.versionFila)) {
        throw new ConflictException(
          'El expediente fue modificado simultáneamente por otro usuario. Por favor recarga los datos.',
        );
      }

      if (
        dto.tipoMovimiento &&
        actual.tipo_movimiento === 'ingreso' &&
        dto.tipoMovimiento !== 'ingreso'
      ) {
        throw new BadRequestException(
          'Un expediente de ingreso no puede cambiar su tipo de movimiento a salida. Las salidas de mercancía se registran exclusivamente desde Depósito (M03).',
        );
      }

      const numParte = dto.numeroParte !== undefined ? dto.numeroParte : actual.numero_parte;
      const totPartes = dto.totalPartes !== undefined ? dto.totalPartes : actual.total_partes;
      if (numParte > totPartes) {
        throw new BadRequestException('El número de parte no puede ser superior al total de partes');
      }

      const nuevoEstado = dto.estado || actual.estado;
      if (nuevoEstado === 'pendiente' && (!dto.motivoPendiente || dto.motivoPendiente.trim() === '')) {
        throw new BadRequestException('El motivo es obligatorio cuando el estado de documentación está pendiente');
      }

      const motivoPendienteFinal = nuevoEstado === 'pendiente' ? dto.motivoPendiente : null;
      const ubicacionFisicaFinal = nuevoEstado === 'archivado_fisico' ? dto.ubicacionFisica : null;
      const fechaArchivoFisicoFinal =
        nuevoEstado === 'archivado_fisico'
          ? dto.fechaArchivoFisico || new Date().toISOString()
          : null;

      const clienteIdFinal =
        dto.clienteId !== undefined ? (dto.clienteId ? dto.clienteId : null) : actual.cliente_id;
      const almacenIdFinal =
        dto.almacenId !== undefined ? (dto.almacenId ? dto.almacenId : null) : actual.almacen_id;
      const observacionesFinal =
        dto.observaciones !== undefined ? (dto.observaciones ? dto.observaciones : null) : actual.observaciones;

      const numIngresoOpFinal =
        dto.numeroIngresoOperativo !== undefined
          ? dto.numeroIngresoOperativo
          : actual.numero_ingreso_operativo || dto.numeroDocumento || actual.numero_documento;
      const numManifiestoFinal =
        dto.numeroManifiesto !== undefined ? dto.numeroManifiesto : actual.numero_manifiesto;
      const fechaIngresoDepFinal =
        dto.fechaIngresoDeposito !== undefined
          ? dto.fechaIngresoDeposito || null
          : actual.fecha_ingreso_deposito;
      const clienteRucFinal =
        dto.clienteRuc !== undefined ? dto.clienteRuc : actual.cliente_ruc;
      const viaTransporteFinal =
        dto.viaTransporte !== undefined ? dto.viaTransporte : actual.via_transporte;
      const tipoDocTranspFinal =
        dto.tipoDocumentoTransporte !== undefined
          ? dto.tipoDocumentoTransporte
          : actual.tipo_documento_transporte;
      const numDocTranspFinal =
        dto.numeroDocumentoTransporte !== undefined
          ? dto.numeroDocumentoTransporte
          : actual.numero_documento_transporte;
      const formaEnvioFinal =
        dto.formaEnvio !== undefined ? dto.formaEnvio : actual.forma_envio;
      const empTranspFinal =
        dto.empresaTransportista !== undefined
          ? dto.empresaTransportista
          : actual.empresa_transportista;
      const placasFinal =
        dto.placasTransporte !== undefined
          ? Array.from(
              new Set(
                dto.placasTransporte
                  .map((p) => String(p || '').trim().toUpperCase())
                  .filter(Boolean),
              ),
            )
          : Array.isArray(actual.placas_transporte)
          ? actual.placas_transporte
          : [];
      const depFrancoRazonFinal =
        dto.depositoFrancoRazonSocial !== undefined
          ? dto.depositoFrancoRazonSocial
          : actual.deposito_franco_razon_social;
      const depFrancoDirFinal =
        dto.depositoFrancoDireccion !== undefined
          ? dto.depositoFrancoDireccion
          : actual.deposito_franco_direccion;
      const fobFinal =
        dto.valorFobTotal !== undefined ? dto.valorFobTotal : actual.valor_fob_total;
      const seguroFinal =
        dto.valorSeguro !== undefined ? dto.valorSeguro : actual.valor_seguro;
      const fleteFinal =
        dto.valorFlete !== undefined ? dto.valorFlete : actual.valor_flete;
      const cifFinal =
        dto.valorCifTotal !== undefined ? dto.valorCifTotal : actual.valor_cif_total;
      const descGeneralFinal =
        dto.descripcionGeneralMercancia !== undefined
          ? dto.descripcionGeneralMercancia
          : actual.descripcion_general_mercancia;

      const sql = `
        UPDATE operacion.expedientes_documentales
        SET
          tipo_movimiento = COALESCE($1, tipo_movimiento),
          numero_documento = COALESCE($2, numero_documento),
          anio = COALESCE($3, anio),
          cliente_id = $4,
          cliente_nombre = COALESCE($5, cliente_nombre),
          procedencia = COALESCE($6, procedencia),
          lugar = COALESCE($7, lugar),
          almacen_id = $8,
          fecha_documento = COALESCE($9, fecha_documento),
          numero_parte = COALESCE($10, numero_parte),
          total_partes = COALESCE($11, total_partes),
          estado = $12,
          motivo_pendiente = $13,
          ubicacion_fisica = $14,
          fecha_archivo_fisico = $15,
          observaciones = $16,
          usuario_modificacion_id = $17,
          numero_ingreso_operativo = $20,
          numero_manifiesto = $21,
          fecha_ingreso_deposito = $22,
          cliente_ruc = $23,
          via_transporte = $24,
          tipo_documento_transporte = $25,
          numero_documento_transporte = $26,
          forma_envio = $27,
          empresa_transportista = $28,
          placas_transporte = $29::jsonb,
          deposito_franco_razon_social = $30,
          deposito_franco_direccion = $31,
          valor_fob_total = $32,
          valor_seguro = $33,
          valor_flete = $34,
          valor_cif_total = $35,
          descripcion_general_mercancia = $36,
          fecha_modificacion = now()
        WHERE organizacion_id = $18 AND id = $19 AND eliminado_en IS NULL
        RETURNING
          id,
          informacion_general_id AS "informacionGeneralId",
          tipo_movimiento AS "tipoMovimiento",
          numero_documento AS "numeroDocumento",
          numero_ingreso_operativo AS "numeroIngresoOperativo",
          numero_manifiesto AS "numeroManifiesto",
          anio,
          cliente_nombre AS "clienteNombre",
          cliente_ruc AS "clienteRuc",
          procedencia,
          lugar,
          via_transporte AS "viaTransporte",
          tipo_documento_transporte AS "tipoDocumentoTransporte",
          numero_documento_transporte AS "numeroDocumentoTransporte",
          forma_envio AS "formaEnvio",
          empresa_transportista AS "empresaTransportista",
          placas_transporte AS "placasTransporte",
          deposito_franco_razon_social AS "depositoFrancoRazonSocial",
          deposito_franco_direccion AS "depositoFrancoDireccion",
          valor_fob_total AS "valorFobTotal",
          valor_seguro AS "valorSeguro",
          valor_flete AS "valorFlete",
          valor_cif_total AS "valorCifTotal",
          descripcion_general_mercancia AS "descripcionGeneralMercancia",
          fecha_ingreso_deposito AS "fechaIngresoDeposito",
          almacen_id AS "almacenId",
          estado,
          motivo_pendiente AS "motivoPendiente",
          ubicacion_fisica AS "ubicacionFisica",
          observaciones,
          version_fila AS "versionFila"
      `;

      const res = await cliente.query(sql, [
        dto.tipoMovimiento || null,
        dto.numeroDocumento || null,
        dto.anio || null,
        clienteIdFinal,
        dto.clienteNombre || null,
        dto.procedencia || null,
        dto.lugar || null,
        almacenIdFinal,
        dto.fechaDocumento || null,
        dto.numeroParte || null,
        dto.totalPartes || null,
        nuevoEstado,
        motivoPendienteFinal,
        ubicacionFisicaFinal,
        fechaArchivoFisicoFinal,
        observacionesFinal,
        contexto.usuarioId,
        contexto.organizacionId,
        id,
        numIngresoOpFinal,
        numManifiestoFinal,
        fechaIngresoDepFinal,
        clienteRucFinal,
        viaTransporteFinal,
        tipoDocTranspFinal,
        numDocTranspFinal,
        formaEnvioFinal,
        empTranspFinal,
        JSON.stringify(placasFinal),
        depFrancoRazonFinal,
        depFrancoDirFinal,
        fobFinal,
        seguroFinal,
        fleteFinal,
        cifFinal,
        descGeneralFinal,
      ]);

      const actualizado = res.rows[0];

      // 2. Sincronizar con la fuente única compartida M03-M06 (operacion.informacion_general_ingresos)
      if (actual.informacion_general_id) {
        await cliente.query(
          `UPDATE operacion.informacion_general_ingresos
           SET tipo_movimiento = COALESCE($3, tipo_movimiento),
               numero_declaracion = COALESCE($4, numero_declaracion),
               numero_ingreso_operativo = $5,
               numero_manifiesto = $6,
               anio = COALESCE($7, anio),
               fecha_registro = COALESCE($8, fecha_registro),
               fecha_ingreso_deposito = $9,
               cliente_id = $10,
               cliente_nombre = COALESCE($11, cliente_nombre),
               cliente_ruc = $12,
               procedencia = COALESCE($13, procedencia),
               lugar_ingreso = COALESCE($14, lugar_ingreso),
               via_transporte = $15,
               tipo_documento_transporte = $16,
               numero_documento_transporte = $17,
               forma_envio = $18,
               empresa_transportista = $19,
               placas_transporte = $20::jsonb,
               deposito_franco_razon_social = $21,
               deposito_franco_direccion = $22,
               valor_fob_total = $23,
               valor_seguro = $24,
               valor_flete = $25,
               valor_cif_total = $26,
               descripcion_general_mercancia = $27,
               observaciones_generales = $28,
               usuario_modificacion_id = $29,
               fecha_modificacion = now()
           WHERE organizacion_id = $1 AND id = $2`,
          [
            contexto.organizacionId,
            actual.informacion_general_id,
            dto.tipoMovimiento || null,
            dto.numeroDocumento || null,
            numIngresoOpFinal,
            numManifiestoFinal,
            dto.anio || null,
            dto.fechaDocumento || null,
            fechaIngresoDepFinal,
            clienteIdFinal,
            dto.clienteNombre || null,
            clienteRucFinal,
            dto.procedencia || null,
            dto.lugar || null,
            viaTransporteFinal,
            tipoDocTranspFinal,
            numDocTranspFinal,
            formaEnvioFinal,
            empTranspFinal,
            JSON.stringify(placasFinal),
            depFrancoRazonFinal,
            depFrancoDirFinal,
            fobFinal,
            seguroFinal,
            fleteFinal,
            cifFinal,
            descGeneralFinal,
            observacionesFinal,
            contexto.usuarioId,
          ],
        );
      }

      return actualizado;
    });
  }

  async eliminarExpedienteDocumental(
    contexto: ContextoUsuario,
    id: string,
    dto: EliminarExpedienteDocumentalDto,
  ): Promise<{ mensaje: string; id: string }> {
    return this.db.ejecutarEnTransaccion(contexto, async (cliente) => {
      // Validar que no tenga mercancía física activa asignada en M03
      const checkStock = await cliente.query(
        `SELECT COUNT(*) AS total
         FROM operacion.asignaciones_cuadrantes_inventario
         WHERE organizacion_id = $1 AND expediente_documental_id = $2 AND estado = 'activo'`,
        [contexto.organizacionId, id],
      );
      if (Number(checkStock.rows[0]?.total || 0) > 0) {
        throw new ConflictException(
          'No se puede eliminar el expediente porque tiene mercancía física activa estibada en el depósito (M03). Realice la salida de la mercancía antes de eliminar el expediente.',
        );
      }

      const sql = `
        UPDATE operacion.expedientes_documentales
        SET
          eliminado_en = now(),
          usuario_eliminacion_id = $1,
          motivo_eliminacion = $2
        WHERE organizacion_id = $3 AND id = $4 AND eliminado_en IS NULL
        RETURNING id
      `;
      const res = await cliente.query(sql, [
        contexto.usuarioId,
        dto.motivoEliminacion,
        contexto.organizacionId,
        id,
      ]);
      if (res.rows.length === 0) {
        throw new NotFoundException(`Expediente con ID ${id} no encontrado para eliminar`);
      }
      return { mensaje: 'Expediente eliminado lógicamente de forma segura', id };
    });
  }

  async restaurarExpedienteDocumental(
    contexto: ContextoUsuario,
    id: string,
  ): Promise<{ mensaje: string; id: string }> {
    return this.db.ejecutarEnTransaccion(contexto, async (cliente) => {
      const sql = `
        UPDATE operacion.expedientes_documentales
        SET
          eliminado_en = NULL,
          usuario_eliminacion_id = NULL,
          motivo_eliminacion = NULL
        WHERE organizacion_id = $1 AND id = $2 AND eliminado_en IS NOT NULL
        RETURNING id
      `;
      const res = await cliente.query(sql, [contexto.organizacionId, id]);
      if (res.rows.length === 0) {
        throw new NotFoundException(`Expediente eliminado con ID ${id} no encontrado`);
      }
      return { mensaje: 'Expediente restaurado correctamente', id };
    });
  }

  async adjuntarDocumentoPdf(
    contexto: ContextoUsuario,
    expedienteId: string,
    dto: AdjuntarDocumentoPdfDto,
  ): Promise<any> {
    return this.db.ejecutarEnTransaccion(contexto, async (cliente) => {
      // Verificar que el expediente exista
      const expRes = await cliente.query(
        `SELECT id FROM operacion.expedientes_documentales WHERE organizacion_id = $1 AND id = $2 AND eliminado_en IS NULL`,
        [contexto.organizacionId, expedienteId],
      );
      if (expRes.rows.length === 0) {
        throw new NotFoundException(`Expediente ${expedienteId} no encontrado`);
      }

      return this.guardarAdjuntoInterno(
        cliente,
        contexto,
        expedienteId,
        dto.nombreArchivo,
        dto.archivoBase64,
        dto.tipoMime || 'application/pdf',
      );
    });
  }

  async guardarAdjuntoInterno(
    cliente: any,
    contexto: ContextoUsuario,
    expedienteId: string,
    nombreArchivo: string,
    base64Data: string,
    tipoMime: string,
    opciones?: {
      tipoAdjunto?: 'ingreso' | 'salida' | 'anexo';
      movimientoId?: string | null;
      numeroDocumentoSalida?: string | null;
      fechaDocumentoSalida?: string | null;
      observaciones?: string | null;
    },
  ): Promise<any> {
    const cleanBase64 = base64Data.replace(/^data:[^;]+;base64,/, '');
    const buffer = Buffer.from(cleanBase64, 'base64');
    const tamanoBytes = buffer.length;
    const huellaSha256 = crypto.createHash('sha256').update(buffer).digest('hex');
    const nombreLimpio = path.basename(nombreArchivo);

    const rutaBase =
      process.env.RUTA_ALMACENAMIENTO_LOCAL ||
      path.resolve(process.cwd(), '../Base_Datos_Gestion_Operativa_v06/datos/archivos');
    const carpetaContenedor = path.join(rutaBase, 'archivo-documental');
    if (!fs.existsSync(carpetaContenedor)) {
      fs.mkdirSync(carpetaContenedor, { recursive: true });
    }

    const claveObjeto = `${crypto.randomUUID()}-${nombreLimpio}`;
    const rutaFisica = path.join(carpetaContenedor, claveObjeto);
    await fs.promises.writeFile(rutaFisica, buffer);

    // 1. Crear documento en operacion.documentos
    const docRes = await cliente.query(
      `INSERT INTO operacion.documentos (
        organizacion_id, modulo, titulo, propietario_id, estado, usuario_creacion_id
      ) VALUES ($1, 'M06', $2, $3, 'activo', $3)
      RETURNING id`,
      [contexto.organizacionId, nombreLimpio, contexto.usuarioId],
    );
    const documentoId = docRes.rows[0].id;

    // 2. Crear versión del documento
    await cliente.query(
      `INSERT INTO operacion.versiones_documentos (
        organizacion_id, usuario_creacion_id, documento_id, numero_version,
        contenedor_id, proveedor_almacenamiento, clave_objeto, nombre_original,
        tipo_mime, tamano_bytes, huella_sha256, estado
      ) VALUES ($1, $2, $3, 1, 'archivo-documental', 'local', $4, $5, $6, $7, $8, 'cargado')`,
      [
        contexto.organizacionId,
        contexto.usuarioId,
        documentoId,
        claveObjeto,
        nombreLimpio,
        tipoMime,
        tamanoBytes,
        huellaSha256,
      ],
    );

    // 3. Crear relación en operacion.adjuntos_expedientes_documentales
    const tipoAdjunto = opciones?.tipoAdjunto || 'ingreso';
    const movimientoId = opciones?.movimientoId || null;
    const numeroDocSalida = opciones?.numeroDocumentoSalida || null;
    const fechaDocSalida = opciones?.fechaDocumentoSalida || null;
    const observacionesAdj = opciones?.observaciones || null;

    const adjRes = await cliente.query(
      `INSERT INTO operacion.adjuntos_expedientes_documentales (
        organizacion_id, expediente_id, documento_id, nombre_archivo,
        tamano_bytes, tipo_mime, ruta_objeto, version_archivo, usuario_creacion_id,
        tipo_adjunto, movimiento_id, numero_documento_salida, fecha_documento_salida, observaciones
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, 1, $8, $9, $10, $11, $12, $13)
      RETURNING
        id,
        documento_id AS "documentoId",
        nombre_archivo AS "nombreArchivo",
        tamano_bytes AS "tamanoBytes",
        tipo_mime AS "tipoMime",
        version_archivo AS "versionArchivo",
        tipo_adjunto AS "tipoAdjunto",
        movimiento_id AS "movimientoId",
        numero_documento_salida AS "numeroDocumentoSalida",
        fecha_documento_salida AS "fechaDocumentoSalida",
        observaciones,
        fecha_creacion AS "fechaCreacion"`,
      [
        contexto.organizacionId,
        expedienteId,
        documentoId,
        nombreLimpio,
        tamanoBytes,
        tipoMime,
        claveObjeto,
        contexto.usuarioId,
        tipoAdjunto,
        movimientoId,
        numeroDocSalida,
        fechaDocSalida,
        observacionesAdj,
      ],
    );

    return adjRes.rows[0];
  }

  async exportarExpedientesDocumentalesCsv(
    contexto: ContextoUsuario,
    filtros: any,
  ): Promise<string> {
    const listado = await this.listarExpedientesDocumentales(contexto, {
      ...filtros,
      pagina: 1,
      limite: 100000, // Exportar todo el conjunto filtrado
    });

    const encabezados = [
      'Tipo Movimiento',
      'N° Documento',
      'Año',
      'Cliente / Empresa',
      'Procedencia',
      'Lugar',
      'Almacén',
      'Fecha Documento',
      'Parte',
      'Estado Documentación',
      'Motivo Pendiente',
      'Ubicación Física',
      'Fecha Archivo Físico',
      'Observaciones',
      'Fecha Creación',
      'Responsable',
    ];

    const escapeCsv = (campo: any) => {
      if (campo === null || campo === undefined) return '""';
      const str = String(campo).replace(/"/g, '""');
      return `"${str}"`;
    };

    const filas = listado.items.map((item) => [
      escapeCsv(item.tipoMovimiento.toUpperCase()),
      escapeCsv(item.numeroDocumento),
      escapeCsv(item.anio),
      escapeCsv(item.clienteNombre),
      escapeCsv(item.procedencia),
      escapeCsv(item.lugar),
      escapeCsv(item.almacenNombre || 'No asignado'),
      escapeCsv(item.fechaDocumento),
      escapeCsv(item.parteFormateada),
      escapeCsv(
        item.estado === 'archivado_fisico'
          ? 'Archivado en Físico'
          : item.estado === 'pendiente'
          ? 'Pendiente'
          : 'Traspaso',
      ),
      escapeCsv(item.motivoPendiente || ''),
      escapeCsv(item.ubicacionFisica || ''),
      escapeCsv(item.fechaArchivoFisico || ''),
      escapeCsv(item.observaciones || ''),
      escapeCsv(item.fechaCreacion),
      escapeCsv(item.usuarioCreacionNombre || ''),
    ]);

    // UTF-8 BOM (\uFEFF) para compatibilidad perfecta con Excel en español
    return (
      '\uFEFF' +
      encabezados.join(';') +
      '\r\n' +
      filas.map((f) => f.join(';')).join('\r\n')
    );
  }

  async adjuntarDocumentoSalida(
    contexto: ContextoUsuario,
    expedienteId: string,
    movimientoId: string,
    dto: AdjuntarDocumentoSalidaDto,
  ): Promise<any> {
    return this.db.ejecutarEnTransaccion(contexto, async (cliente) => {
      // 1. Validar existencia del expediente
      const expRes = await cliente.query(
        `SELECT id, numero_documento FROM operacion.expedientes_documentales
         WHERE organizacion_id = $1 AND id = $2 AND eliminado_en IS NULL`,
        [contexto.organizacionId, expedienteId],
      );
      if (expRes.rows.length === 0) {
        throw new NotFoundException(`Expediente ${expedienteId} no encontrado`);
      }

      // 2. Validar existencia del movimiento de salida
      const movRes = await cliente.query(
        `SELECT id, tipo, numero_ingreso FROM operacion.movimientos_inventario
         WHERE organizacion_id = $1 AND id = $2 AND tipo = 'salida'`,
        [contexto.organizacionId, movimientoId],
      );
      if (movRes.rows.length === 0) {
        throw new NotFoundException(`Movimiento de salida ${movimientoId} no encontrado`);
      }

      // 3. Guardar adjunto vinculado específicamente a este movimiento de salida
      const adjunto = await this.guardarAdjuntoInterno(
        cliente,
        contexto,
        expedienteId,
        dto.nombreArchivo,
        dto.archivoBase64,
        dto.tipoMime || 'application/pdf',
        {
          tipoAdjunto: 'salida',
          movimientoId,
          numeroDocumentoSalida: dto.numeroDocumentoSalida || movRes.rows[0].numero_ingreso || null,
          fechaDocumentoSalida: dto.fechaDocumentoSalida || null,
          observaciones: dto.observaciones || null,
        },
      );

      // 4. Actualizar documento_id en el movimiento de salida
      await cliente.query(
        `UPDATE operacion.movimientos_inventario
         SET documento_id = $3
         WHERE organizacion_id = $1 AND id = $2`,
        [contexto.organizacionId, movimientoId, adjunto.documentoId],
      );

      return {
        mensaje: 'Documento de salida adjuntado exitosamente',
        adjunto,
      };
    });
  }

}
