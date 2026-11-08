import * as crypto from 'crypto';

export interface ResultadoCifradoCredencial {
  credencialCifrada: string;
  vectorInicializacion: string;
  etiquetaAutenticacion: string;
  mascaraVisible: string;
}

/**
 * Utilidad de cifrado autenticado AES-256-GCM para credenciales de proveedores externos de IA.
 * - La llave maestra se obtiene de la variable de entorno SGO_IA_MASTER_KEY o SGO_SECRET_KEY.
 * - Jamás expone la credencial completa en logs, DTOs ni respuestas de API.
 */
export class CifradoCredencialesUtil {
  private static obtenerLlaveMaestra(): Buffer {
    const fuenteEntorno =
      process.env.SGO_IA_MASTER_KEY ||
      process.env.SGO_SECRET_KEY ||
      process.env.JWT_SECRET ||
      'sgo-losandes-llave-maestra-desarrollo-local-v01-aes256gcm';
    return crypto.createHash('sha256').update(fuenteEntorno, 'utf8').digest();
  }

  static generarMascaraVisible(apiKey: string): string {
    const limpia = (apiKey || '').trim();
    if (!limpia) return '';
    if (limpia.length <= 4) {
      return '••••••••';
    }
    const ultimos4 = limpia.slice(-4);
    const prefijo = limpia.length >= 10 ? limpia.slice(0, 3) + '…' : '';
    return `${prefijo}••••••••${ultimos4}`;
  }

  static cifrarCredencial(apiKeyPlana: string): ResultadoCifradoCredencial {
    const limpia = (apiKeyPlana || '').trim();
    if (!limpia) {
      throw new Error('La credencial API key no puede estar vacía.');
    }

    const llave = this.obtenerLlaveMaestra();
    const iv = crypto.randomBytes(12); // 96 bits recomendados para AES-GCM
    const cipher = crypto.createCipheriv('aes-256-gcm', llave, iv);

    const cifrado = Buffer.concat([cipher.update(limpia, 'utf8'), cipher.final()]);
    const authTag = cipher.getAuthTag();

    return {
      credencialCifrada: cifrado.toString('base64'),
      vectorInicializacion: iv.toString('base64'),
      etiquetaAutenticacion: authTag.toString('base64'),
      mascaraVisible: this.generarMascaraVisible(limpia),
    };
  }

  static descifrarCredencial(
    credencialCifrada: string,
    vectorInicializacion: string,
    etiquetaAutenticacion: string,
  ): string {
    if (!credencialCifrada || !vectorInicializacion || !etiquetaAutenticacion) {
      throw new Error('Datos de credencial cifrada incompletos.');
    }

    const llave = this.obtenerLlaveMaestra();
    const iv = Buffer.from(vectorInicializacion, 'base64');
    const authTag = Buffer.from(etiquetaAutenticacion, 'base64');
    const textoCifrado = Buffer.from(credencialCifrada, 'base64');

    const decipher = crypto.createDecipheriv('aes-256-gcm', llave, iv);
    decipher.setAuthTag(authTag);

    const descifrado = Buffer.concat([decipher.update(textoCifrado), decipher.final()]);
    return descifrado.toString('utf8');
  }
}

