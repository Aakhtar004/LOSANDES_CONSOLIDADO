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
    // Validar nombre y evitar directory traversal
    const nombreLimpio = path.basename(nombreOriginal);
    const huellaSha256 = crypto.createHash('sha256').update(buffer).digest('hex');
    const tamanoBytes = buffer.length;

    const carpetaContenedor = path.join(this.rutaBaseArchivos, contenedorId);
    if (!fs.existsSync(carpetaContenedor)) {
      fs.mkdirSync(carpetaContenedor, { recursive: true });
    }

    const claveObjeto = `${crypto.randomUUID()}-${nombreLimpio}`;
    const rutaFisica = path.join(carpetaContenedor, claveObjeto);

    // Escribir archivo atómicamente
    await fs.promises.writeFile(rutaFisica, buffer);

    const cliente = await this.db.obtenerClienteOperativo();
    try {
      await cliente.query('BEGIN');
      await cliente.query('SET LOCAL ROLE ejecucion_operativa');
      await cliente.query(`SELECT set_config('operacion.usuario_id', $1, true)`, [contexto.usuarioId]);
      await cliente.query(`SELECT set_config('operacion.organizacion_id', $2, true)`, [contexto.organizacionId]);

      // 1. Crear documento
      const resDoc = await cliente.query(
        `INSERT INTO operacion.documentos (
           organizacion_id, usuario_creacion_id, nombre_original, tipo_documento
         )
         VALUES ($1, $2, $3, $4)
         RETURNING id`,
        [contexto.organizacionId, contexto.usuarioId, nombreLimpio, contenedorId],
      );
      const documentoId = resDoc.rows[0].id;

      // 2. Crear versión del documento
      const resVer = await cliente.query(
        `INSERT INTO operacion.versiones_documentos (
           organizacion_id, usuario_creacion_id, documento_id, numero_version,
           proveedor_almacenamiento, contenedor_id, clave_objeto, tipo_mime,
           tamano_bytes, huella_sha256, estado_analisis
         )
         VALUES ($1, $2, $3, 1, 'local', $4, $5, $6, $7, $8, 'limpio')
         RETURNING id`,
        [
          contexto.organizacionId,
          contexto.usuarioId,
          documentoId,
          contenedorId,
          claveObjeto,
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
    versionId: UUID,
  ): Promise<{ rutaFisica: string; nombreOriginal: string; tipoMime: string; tamanoBytes: number }> {
    const sql = `
      SELECT v.contenedor_id AS "contenedorId", v.clave_objeto AS "claveObjeto",
             v.tipo_mime AS "tipoMime", v.tamano_bytes AS "tamanoBytes",
             d.nombre_original AS "nombreOriginal"
      FROM operacion.versiones_documentos v
      JOIN operacion.documentos d ON (d.organizacion_id, d.id) = (v.organizacion_id, v.documento_id)
      WHERE v.organizacion_id = $1 AND v.id = $2
    `;
    const filas = await this.db.ejecutarOperativo<any>(sql, [contexto.organizacionId, versionId]);
    if (!filas[0]) {
      throw new ErrorEntidadNoEncontrada('Documento o versión no encontrada');
    }

    const { contenedorId, claveObjeto, tipoMime, tamanoBytes, nombreOriginal } = filas[0];
    const rutaFisica = path.join(this.rutaBaseArchivos, contenedorId, claveObjeto);

    if (!fs.existsSync(rutaFisica)) {
      throw new ErrorDominio('El archivo físico no se encuentra disponible en almacenamiento');
    }

    return {
      rutaFisica,
      nombreOriginal,
      tipoMime,
      tamanoBytes: parseInt(tamanoBytes, 10),
    };
  }
}
