import { Injectable } from '@nestjs/common';
import { AutenticacionRepositorio } from '../infraestructura/autenticacion.repositorio';
import { CambiarContrasenaDto } from '../presentacion/dtos/autenticacion.dtos';
import { UtilHash } from '@compartido/seguridad/hash.util';
import { ErrorNoAutorizado, ErrorDominio } from '@compartido/errores/errores';
import { UUID } from '@compartido/tipos/comunes';

@Injectable()
export class CambiarContrasenaCasoUso {
  constructor(private readonly repositorio: AutenticacionRepositorio) {}

  async ejecutar(
    usuarioId: UUID,
    dto: CambiarContrasenaDto,
    ipOrigen?: string,
    solicitudId?: string,
  ): Promise<void> {
    const filas = await this.repositorio.buscarUsuarioPorCorreo('');
    // Buscar usuario por ID
    const usuarioAuth = await (async () => {
      const usuarios = await (this.repositorio as any).db.ejecutarAutenticacion(
        `SELECT u.id, u.correo, c.hash_contrasena AS "hashContrasena"
         FROM seguridad.usuarios u
         JOIN seguridad.credenciales_locales c ON c.usuario_id = u.id
         WHERE u.id = $1`,
        [usuarioId],
      );
      return usuarios[0];
    })();

    if (!usuarioAuth) {
      throw new ErrorNoAutorizado('Usuario no encontrado');
    }

    const validaActual = await UtilHash.verificarContrasena(usuarioAuth.hashContrasena, dto.contrasenaActual);
    if (!validaActual) {
      await this.repositorio.registrarEventoSeguridad(
        'cambio_contrasena',
        'fallido',
        usuarioAuth.correo,
        usuarioId,
        ipOrigen,
        solicitudId,
        'CONTRASENA_ACTUAL_INCORRECTA',
      );
      throw new ErrorDominio('La contraseña actual ingresada es incorrecta');
    }

    const nuevoHash = await UtilHash.hashearContrasena(dto.contrasenaNueva);
    await this.repositorio.actualizarContrasena(usuarioId, nuevoHash);

    // Revocar todas las sesiones anteriores para forzar nuevo inicio
    await this.repositorio.revocarTodasLasSesionesUsuario(usuarioId);

    await this.repositorio.registrarEventoSeguridad(
      'cambio_contrasena',
      'exitoso',
      usuarioAuth.correo,
      usuarioId,
      ipOrigen,
      solicitudId,
    );
  }
}
