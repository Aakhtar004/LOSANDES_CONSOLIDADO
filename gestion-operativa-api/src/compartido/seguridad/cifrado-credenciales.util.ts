import * as crypto from 'crypto';
import * as fs from 'fs';
import * as path from 'path';

export interface ResultadoCifradoCredencial {
  credencialCifrada: string;
  vectorInicializacion: string;
  etiquetaAutenticacion: string;
  mascaraVisible: string;
}

/**
 * Utilidad de cifrado autenticado AES-256-GCM para credenciales de proveedores externos de IA.
 * - Exige llave maestra criptográfica mediante SGO_IA_MASTER_KEY (>=16 caracteres) o archivo de
 *   secreto local fuera de control de versiones (SGO_IA_MASTER_KEY_FILE o secretos/llave-maestra-ia.txt).
 * - No utiliza llaves fijas hardcodeadas ni sustituye secretos con JWT_SECRET.
 * - Soporta rotación controlada mediante SGO_IA_PREVIOUS_MASTER_KEY y método recifrarCredencial().
 * - Jamás expone la credencial completa en logs, DTOs ni respuestas de API.
 */
export class CifradoCredencialesUtil {
  private static readonly RUTA_ARCHIVO_SECRETO_DEFECTO = path.resolve(
    process.cwd(),
    '../Base_Datos_Gestion_Operativa_v06/secretos/llave-maestra-ia.txt',
  );

  private static derivarLlave256(secretoCrudo: string): Buffer {
    return crypto.createHash('sha256').update(secretoCrudo, 'utf8').digest();
  }

  private static resolverSecretoDesdeArchivo(): string | null {
    const candidatos = [
      process.env.SGO_IA_MASTER_KEY_FILE,
      this.RUTA_ARCHIVO_SECRETO_DEFECTO,
      path.resolve(process.cwd(), 'Base_Datos_Gestion_Operativa_v06/secretos/llave-maestra-ia.txt'),
    ].filter((v): v is string => Boolean(v && v.trim()));

    for (const ruta of candidatos) {
      try {
        if (fs.existsSync(ruta)) {
          const contenido = fs.readFileSync(ruta, 'utf8').trim();
          if (contenido.length >= 16) {
            return contenido;
          }
        }
      } catch {
        // Ignorar errores de acceso a un candidato no presente
      }
    }
    return null;
  }

  private static obtenerLlaveMaestra(): Buffer {
    const desdeEntorno = process.env.SGO_IA_MASTER_KEY?.trim();
    if (desdeEntorno && desdeEntorno.length >= 16) {
      return this.derivarLlave256(desdeEntorno);
    }

    const desdeArchivo = this.resolverSecretoDesdeArchivo();
    if (desdeArchivo) {
      return this.derivarLlave256(desdeArchivo);
    }

    throw new Error(
      'Configuración criptográfica incompleta: defina SGO_IA_MASTER_KEY o el archivo de llave maestra en secretos/llave-maestra-ia.txt',
    );
  }

  private static obtenerLlavePreviaAutorizada(): Buffer | null {
    const previa = process.env.SGO_IA_PREVIOUS_MASTER_KEY?.trim();
    if (previa && previa.length >= 16) {
      return this.derivarLlave256(previa);
    }
    return null;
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

  private static descifrarConLlave(
    llave: Buffer,
    credencialCifrada: string,
    vectorInicializacion: string,
    etiquetaAutenticacion: string,
  ): string {
    const iv = Buffer.from(vectorInicializacion, 'base64');
    const authTag = Buffer.from(etiquetaAutenticacion, 'base64');
    const textoCifrado = Buffer.from(credencialCifrada, 'base64');

    const decipher = crypto.createDecipheriv('aes-256-gcm', llave, iv);
    decipher.setAuthTag(authTag);

    const descifrado = Buffer.concat([decipher.update(textoCifrado), decipher.final()]);
    return descifrado.toString('utf8');
  }

  static descifrarCredencial(
    credencialCifrada: string,
    vectorInicializacion: string,
    etiquetaAutenticacion: string,
  ): string {
    if (!credencialCifrada || !vectorInicializacion || !etiquetaAutenticacion) {
      throw new Error('Datos de credencial cifrada incompletos.');
    }

    const llavePrimaria = this.obtenerLlaveMaestra();
    try {
      return this.descifrarConLlave(
        llavePrimaria,
        credencialCifrada,
        vectorInicializacion,
        etiquetaAutenticacion,
      );
    } catch (errorPrimario) {
      const llavePrevia = this.obtenerLlavePreviaAutorizada();
      if (llavePrevia) {
        return this.descifrarConLlave(
          llavePrevia,
          credencialCifrada,
          vectorInicializacion,
          etiquetaAutenticacion,
        );
      }
      throw new Error(
        'No fue posible descifrar la credencial con la llave maestra vigente. Si rotó la llave, configure SGO_IA_PREVIOUS_MASTER_KEY o vuelva a registrar la API key.',
      );
    }
  }

  static descifrarYReCifrarSiEsNecesario(
    credencialCifrada: string,
    vectorInicializacion: string,
    etiquetaAutenticacion: string,
  ): { apiKeyPlana: string; requiereReCifrado: boolean; nuevoCifrado?: ResultadoCifradoCredencial } {
    if (!credencialCifrada || !vectorInicializacion || !etiquetaAutenticacion) {
      throw new Error('Datos de credencial cifrada incompletos.');
    }

    const llavePrimaria = this.obtenerLlaveMaestra();
    try {
      const plana = this.descifrarConLlave(
        llavePrimaria,
        credencialCifrada,
        vectorInicializacion,
        etiquetaAutenticacion,
      );
      return { apiKeyPlana: plana, requiereReCifrado: false };
    } catch {
      const llavePrevia = this.obtenerLlavePreviaAutorizada();
      if (!llavePrevia) {
        throw new Error(
          'No fue posible descifrar la credencial con la llave maestra vigente. Configure SGO_IA_PREVIOUS_MASTER_KEY para migración controlada o re-ingrese la clave.',
        );
      }
      const plana = this.descifrarConLlave(
        llavePrevia,
        credencialCifrada,
        vectorInicializacion,
        etiquetaAutenticacion,
      );
      return {
        apiKeyPlana: plana,
        requiereReCifrado: true,
        nuevoCifrado: this.cifrarCredencial(plana),
      };
    }
  }
}
