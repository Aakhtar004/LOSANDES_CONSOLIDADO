import { Injectable, NotFoundException, BadRequestException, ConflictException } from '@nestjs/common';
import { ContextoTransaccionalService } from '@infraestructura/base-datos/contexto-transaccional.service';
import { ContextoUsuario } from '@compartido/tipos/comunes';
import {
  CrearUbicacionArchivoDto,
  CrearRegistroArchivoDto,
  RegistrarPrestamoDto,
  RegistrarDevolucionDto,
  RegistrarTrasladoDto,
  VincularDocumentoDigitalDto,
} from '../presentacion/dtos/archivo.dtos';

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
  constructor(private readonly db: ContextoTransaccionalService) {}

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
}
