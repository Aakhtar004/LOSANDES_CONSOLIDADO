import { Injectable } from '@nestjs/common';
import { AutenticacionRepositorio } from '../infraestructura/autenticacion.repositorio';
import { UtilHash } from '@compartido/seguridad/hash.util';

@Injectable()
export class CerrarSesionCasoUso {
  constructor(private readonly repositorio: AutenticacionRepositorio) {}

  async ejecutar(tokenEnClaro: string, ipOrigen?: string, solicitudId?: string): Promise<void> {
    const hashToken = UtilHash.calcularHashToken(tokenEnClaro);
    const sesion = await this.repositorio.buscarSesionPorHashToken(hashToken);
    await this.repositorio.revocarSesion(hashToken);

    if (sesion) {
      await this.repositorio.registrarEventoSeguridad(
        'cierre_sesion',
        'exitoso',
        sesion.correo,
        sesion.usuarioId,
        ipOrigen,
        solicitudId,
      );
    }
  }
}
