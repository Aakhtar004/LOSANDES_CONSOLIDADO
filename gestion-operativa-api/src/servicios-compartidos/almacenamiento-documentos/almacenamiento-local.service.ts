import { Injectable, Logger } from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import * as crypto from 'crypto';
import { DatabaseProvider } from '@infraestructura/base-datos/database.provider';
import { UUID, ContextoUsuario } from '@compartido/tipos/comunes';
import { ErrorDominio, ErrorEntidadNoEncontrada } from '@compartido/errores/errores';

@Injectable()
export class AlmacenamientoLocalService {
  private readonly logger = new Logger(AlmacenamientoLocalService.name);
  private readonly rutaBaseArchivos: string;

  constructor(private readonly db: DatabaseProvider) {
    this.rutaBaseArchivos =
      process.env.RUTA_ALMACENAMIENTO_LOCAL ||
      path.resolve(process.cwd(), '../Base_Datos_Gestion_Operativa_v06/datos/archivos');

    // Asegurar que la carpeta base exista
    if (!fs.existsSync(this.rutaBaseArchivos)) {
      fs.mkdirSync(this.rutaBaseArchivos, { recursive: true });
    }
  }

  async guardarArchivoPrivado(
    contexto: ContextoUsuario,
    contenedorId: string,
    nombreOriginal: string,
    tipoMime: string,
    buffer: Buffer,
  ): Promise<{ documentoId: UUID; versionId: UUID; huellaSha256: string; tamanoBytes: number }> {
    const CONTENEDORES_PERMITIDOS = [
      'comprobantes-financieros',
      'documentos-deposito',
      'evidencias-asistencia',
      'evidencias-acceso',
      'documentos-aduaneros',
      'archivo-documental',
    ];

    const contenedorLimpio = path.basename(contenedorId);
    if (!CONTENEDORES_PERMITIDOS.includes(contenedorLimpio)) {
      throw new ErrorDominio(`Contenedor de almacenamiento no permitido: ${contenedorId}`);
    }

    // Validar nombre y evitar directory traversal
    const nombreLimpio = path.basename(nombreOriginal);
    const huellaSha256 = crypto.createHash('sha256').update(buffer).digest('hex');
    const tamanoBytes = buffer.length;

    const carpetaContenedor = path.resolve(this.rutaBaseArchivos, contenedorLimpio);
    if (!carpetaContenedor.startsWith(path.resolve(this.rutaBaseArchivos))) {
      throw new ErrorDominio('Ruta de contenedor inválida');
    }

    if (!fs.existsSync(carpetaContenedor)) {
      fs.mkdirSync(carpetaContenedor, { recursive: true });
    }

    const claveObjeto = `${crypto.randomUUID()}-${nombreLimpio}`;
    const rutaFisica = path.resolve(carpetaContenedor, claveObjeto);
    if (!rutaFisica.startsWith(carpetaContenedor)) {
      throw new ErrorDominio('Ruta de archivo físico inválida');
    }

    // Escribir archivo atómicamente
    await fs.promises.writeFile(rutaFisica, buffer);

    const cliente = await this.db.obtenerClienteOperativo();
    try {
      await cliente.query('BEGIN');
      await cliente.query('SET LOCAL ROLE ejecucion_operativa');
      await cliente.query(`SELECT set_config('operacion.usuario_id', $1, true)`, [contexto.usuarioId]);
      await cliente.query(`SELECT set_config('operacion.organizacion_id', $2, true)`, [contexto.organizacionId]);

      // Determinar módulo correspondiente según contenedor
      const mapaModulos: Record<string, string> = {
        'comprobantes-financieros': 'M00',
        'documentos-deposito': 'M03',
        'evidencias-asistencia': 'M02',
        'evidencias-acceso': 'M04',
        'documentos-aduaneros': 'M05',
        'archivo-documental': 'M06',
      };
      const modulo = mapaModulos[contenedorId] || 'M06';

      // 1. Crear documento
      const resDoc = await cliente.query(
        `INSERT INTO operacion.documentos (
           organizacion_id, modulo, titulo, propietario_id, estado, usuario_creacion_id
         )
         VALUES ($1, $2, $3, $4, 'activo', $4)
         RETURNING id`,
        [contexto.organizacionId, modulo, nombreLimpio, contexto.usuarioId],
      );
      const documentoId = resDoc.rows[0].id;

      // 2. Crear versión del documento
      const resVer = await cliente.query(
        `INSERT INTO operacion.versiones_documentos (
           organizacion_id, usuario_creacion_id, documento_id, numero_version,
           proveedor_almacenamiento, contenedor_id, clave_objeto, nombre_original,
           tipo_mime, tamano_bytes, huella_sha256, estado
         )
         VALUES ($1, $2, $3, 1, 'local', $4, $5, $6, $7, $8, $9, 'cargado')
         RETURNING id`,
        [
          contexto.organizacionId,
          contexto.usuarioId,
          documentoId,
          contenedorId,
          claveObjeto,
          nombreLimpio,
          tipoMime,
          tamanoBytes,
          huellaSha256,
        ],
      );
      const versionId = resVer.rows[0].id;

      await cliente.query('COMMIT');

      return {
        documentoId,
        versionId,
        huellaSha256,
        tamanoBytes,
      };
    } catch (err) {
      await cliente.query('ROLLBACK');
      // Limpiar archivo huérfano si falló BD
      if (fs.existsSync(rutaFisica)) {
        await fs.promises.unlink(rutaFisica).catch(() => {});
      }
      throw err;
    } finally {
      cliente.release();
    }
  }

  async obtenerArchivoParaDescarga(
    contexto: ContextoUsuario,
    identificador: UUID,
    numeroVersion?: number,
  ): Promise<{
    rutaFisica: string;
    nombreOriginal: string;
    tipoMime: string;
    tamanoBytes: number;
    numeroVersion: number;
    documentoId: string;
    versionId: string;
  }> {
    const cliente = await this.db.obtenerClienteOperativo();
    try {
      await cliente.query('BEGIN');
      await cliente.query('SET LOCAL ROLE ejecucion_operativa');
      await cliente.query(`SELECT set_config('operacion.usuario_id', $1, true)`, [contexto.usuarioId]);
      await cliente.query(`SELECT set_config('operacion.organizacion_id', $1, true)`, [contexto.organizacionId]);

      const condicionesVersion = numeroVersion
        ? 'AND v.numero_version = $3'
        : '';
      const params = numeroVersion
        ? [contexto.organizacionId, identificador, numeroVersion]
        : [contexto.organizacionId, identificador];

      const sql = `
        SELECT v.id AS "versionId",
               v.documento_id AS "documentoId",
               v.numero_version AS "numeroVersion",
               v.contenedor_id AS "contenedorId",
               v.clave_objeto AS "claveObjeto",
               v.tipo_mime AS "tipoMime",
               v.tamano_bytes AS "tamanoBytes",
               COALESCE(v.nombre_original, d.titulo, 'documento.pdf') AS "nombreOriginal"
        FROM operacion.versiones_documentos v
        JOIN operacion.documentos d ON (d.organizacion_id, d.id) = (v.organizacion_id, v.documento_id)
        LEFT JOIN operacion.adjuntos_expedientes_documentales adj ON adj.documento_id = d.id
        WHERE v.organizacion_id = $1
          AND (v.id = $2 OR v.documento_id = $2 OR adj.id = $2)
          ${condicionesVersion}
        ORDER BY v.numero_version DESC
        LIMIT 1
      `;
      const res = await cliente.query(sql, params);
      await cliente.query('COMMIT');

      if (!res.rows[0]) {
        throw new ErrorEntidadNoEncontrada('Documento o versión no encontrada');
      }

      const { versionId, documentoId, numeroVersion: numVer, contenedorId, claveObjeto, tipoMime, tamanoBytes, nombreOriginal } = res.rows[0];
      const rutaFisica = path.resolve(this.rutaBaseArchivos, path.basename(contenedorId), path.basename(claveObjeto));
      if (!rutaFisica.startsWith(path.resolve(this.rutaBaseArchivos))) {
        throw new ErrorDominio('Ruta de archivo físico no autorizada');
      }

      if (!fs.existsSync(rutaFisica)) {
        throw new ErrorDominio('El archivo físico no se encuentra disponible en almacenamiento');
      }

      return {
        versionId,
        documentoId,
        numeroVersion: parseInt(numVer, 10),
        rutaFisica,
        nombreOriginal,
        tipoMime,
        tamanoBytes: parseInt(tamanoBytes, 10),
      };
    } catch (err) {
      await cliente.query('ROLLBACK').catch(() => {});
      throw err;
    } finally {
      cliente.release();
    }
  }

  async listarVersionesDocumento(
    contexto: ContextoUsuario,
    identificador: UUID,
  ): Promise<any[]> {
    const cliente = await this.db.obtenerClienteOperativo();
    try {
      await cliente.query('BEGIN');
      await cliente.query('SET LOCAL ROLE ejecucion_operativa');
      await cliente.query(`SELECT set_config('operacion.usuario_id', $1, true)`, [contexto.usuarioId]);
      await cliente.query(`SELECT set_config('operacion.organizacion_id', $1, true)`, [contexto.organizacionId]);

      const sql = `
        SELECT v.id,
               v.documento_id AS "documentoId",
               v.numero_version AS "numeroVersion",
               v.nombre_original AS "nombreOriginal",
               v.tamano_bytes AS "tamanoBytes",
               v.tipo_mime AS "tipoMime",
               v.fecha_creacion AS "fechaCreacion",
               u.nombre_completo AS "usuarioCreacionNombre"
        FROM operacion.versiones_documentos v
        JOIN operacion.documentos d ON (d.organizacion_id, d.id) = (v.organizacion_id, v.documento_id)
        LEFT JOIN operacion.adjuntos_expedientes_documentales adj ON adj.documento_id = d.id
        LEFT JOIN seguridad.usuarios u ON u.id = v.usuario_creacion_id
        WHERE v.organizacion_id = $1
          AND (v.documento_id = $2 OR v.id = $2 OR adj.id = $2)
        ORDER BY v.numero_version DESC
      `;
      const res = await cliente.query(sql, [contexto.organizacionId, identificador]);
      await cliente.query('COMMIT');
      return res.rows;
    } catch (err) {
      await cliente.query('ROLLBACK').catch(() => {});
      throw err;
    } finally {
      cliente.release();
    }
  }

  async subirNuevaVersionDocumento(
    contexto: ContextoUsuario,
    identificador: UUID,
    nombreArchivo: string,
    tipoMime: string,
    buffer: Buffer,
    motivoCambio?: string,
  ): Promise<any> {
    const nombreLimpio = path.basename(nombreArchivo);
    const huellaSha256 = crypto.createHash('sha256').update(buffer).digest('hex');
    const tamanoBytes = buffer.length;

    const cliente = await this.db.obtenerClienteOperativo();
    try {
      await cliente.query('BEGIN');
      await cliente.query('SET LOCAL ROLE ejecucion_operativa');
      await cliente.query(`SELECT set_config('operacion.usuario_id', $1, true)`, [contexto.usuarioId]);
      await cliente.query(`SELECT set_config('operacion.organizacion_id', $1, true)`, [contexto.organizacionId]);

      // 1. Resolver documento_id y contenedor_id
      const sqlDoc = `
        SELECT d.id AS "documentoId",
               COALESCE(v.contenedor_id, 'archivo-documental') AS "contenedorId",
               COALESCE(MAX(v.numero_version), 0) AS "maxVersion"
        FROM operacion.documentos d
        LEFT JOIN operacion.versiones_documentos v ON (v.organizacion_id, v.documento_id) = (d.organizacion_id, d.id)
        LEFT JOIN operacion.adjuntos_expedientes_documentales adj ON adj.documento_id = d.id
        WHERE d.organizacion_id = $1
          AND (d.id = $2 OR v.id = $2 OR adj.id = $2)
        GROUP BY d.id, v.contenedor_id
        LIMIT 1
      `;
      const resDoc = await cliente.query(sqlDoc, [contexto.organizacionId, identificador]);
      if (resDoc.rows.length === 0) {
        throw new ErrorEntidadNoEncontrada('El documento no fue encontrado para versionar');
      }

      const { documentoId, contenedorId, maxVersion } = resDoc.rows[0];
      const siguienteVersion = parseInt(maxVersion, 10) + 1;

      // 2. Guardar archivo físico en disco
      const carpetaContenedor = path.join(this.rutaBaseArchivos, contenedorId);
      if (!fs.existsSync(carpetaContenedor)) {
        fs.mkdirSync(carpetaContenedor, { recursive: true });
      }
      const claveObjeto = `${crypto.randomUUID()}-${nombreLimpio}`;
      const rutaFisica = path.join(carpetaContenedor, claveObjeto);
      await fs.promises.writeFile(rutaFisica, buffer);

      // 3. Insertar versión en operacion.versiones_documentos
      const sqlNuevaVer = `
        INSERT INTO operacion.versiones_documentos (
          organizacion_id, usuario_creacion_id, documento_id, numero_version,
          contenedor_id, proveedor_almacenamiento, clave_objeto, nombre_original,
          tipo_mime, tamano_bytes, huella_sha256, estado
        ) VALUES ($1, $2, $3, $4, $5, 'local', $6, $7, $8, $9, $10, 'cargado')
        RETURNING id, numero_version AS "numeroVersion", nombre_original AS "nombreOriginal",
                  tamano_bytes AS "tamanoBytes", tipo_mime AS "tipoMime", fecha_creacion AS "fechaCreacion"
      `;
      const resVer = await cliente.query(sqlNuevaVer, [
        contexto.organizacionId,
        contexto.usuarioId,
        documentoId,
        siguienteVersion,
        contenedorId,
        claveObjeto,
        nombreLimpio,
        tipoMime,
        tamanoBytes,
        huellaSha256,
      ]);

      // 4. Actualizar relación en operacion.adjuntos_expedientes_documentales si existe
      await cliente.query(
        `UPDATE operacion.adjuntos_expedientes_documentales
         SET version_archivo = $1,
             tamano_bytes = $2,
             nombre_archivo = $3,
             ruta_objeto = $4,
             tipo_mime = $5,
             version_fila = version_fila + 1
         WHERE organizacion_id = $6 AND documento_id = $7`,
        [siguienteVersion, tamanoBytes, nombreLimpio, claveObjeto, tipoMime, contexto.organizacionId, documentoId],
      );

      await cliente.query('COMMIT');

      return {
        documentoId,
        version: resVer.rows[0],
      };
    } catch (err) {
      await cliente.query('ROLLBACK').catch(() => {});
      throw err;
    } finally {
      cliente.release();
    }
  }
}
