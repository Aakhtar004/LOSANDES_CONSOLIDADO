import * as argon2 from 'argon2';
import * as crypto from 'crypto';

export class UtilHash {
  static async hashearContrasena(contrasena: string): Promise<string> {
    return argon2.hash(contrasena, {
      type: argon2.argon2id,
      memoryCost: 65536,
      timeCost: 3,
      parallelism: 1,
    });
  }

  static async verificarContrasena(hash: string, contrasena: string): Promise<boolean> {
    try {
      return await argon2.verify(hash, contrasena);
    } catch {
      return false;
    }
  }

  static generarTokenSesion(): { tokenEnClaro: string; hashToken: string } {
    const tokenEnClaro = crypto.randomBytes(32).toString('hex');
    const hashToken = crypto.createHash('sha256').update(tokenEnClaro).digest('hex');
    return { tokenEnClaro, hashToken };
  }

  static calcularHashToken(tokenEnClaro: string): string {
    return crypto.createHash('sha256').update(tokenEnClaro).digest('hex');
  }

  static calcularSha256Buffer(buffer: Buffer): string {
    return crypto.createHash('sha256').update(buffer).digest('hex');
  }
}
