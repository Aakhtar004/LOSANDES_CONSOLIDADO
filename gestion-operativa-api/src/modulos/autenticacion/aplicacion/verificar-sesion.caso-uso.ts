import { Injectable } from '@nestjs/common';
import { AutenticacionRepositorio, SesionFila, PerfilOrganizacionFila } from '../infraestructura/autenticacion.repositorio';
import { UtilHash } from '@compartido/seguridad/hash.util';
import { ErrorNoAutorizado } from '@compartido/errores/errores';

export interface PerfilSesionCompleto {
  sesion: SesionFila;
  organizaciones: PerfilOrganizacionFila[];
}

@Injectable()
export class VerificarSesionCasoUso {
  constructor(private readonly repositorio: AutenticacionRepositorio) {}

  async ejecutar(tokenEnClaro: string): Promise<PerfilSesionCompleto> {
    if (!tokenEnClaro) {
      throw new ErrorNoAutorizado('Token de sesión no proporcionado');
    }

    const hashToken = UtilHash.calcularHashToken(tokenEnClaro);
    const sesion = await this.repositorio.buscarSesionPorHashToken(hashToken);

    if (!sesion) {
      throw new ErrorNoAutorizado('Sesión inválida, expirada o revocada');
    }

    const organizaciones = await this.repositorio.obtenerOrganizacionesYRoles(sesion.usuarioId);

    return {
      sesion,
      organizaciones,
    };
  }
}
