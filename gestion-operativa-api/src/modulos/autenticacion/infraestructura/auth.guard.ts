import { Injectable, CanActivate, ExecutionContext } from '@nestjs/common';
import { VerificarSesionCasoUso } from '../aplicacion/verificar-sesion.caso-uso';
import { ErrorNoAutorizado } from '@compartido/errores/errores';
import { ContextoUsuario } from '@compartido/tipos/comunes';
import * as crypto from 'crypto';

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly verificarSesion: VerificarSesionCasoUso) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();

    // Obtener token desde cookie o header Authorization Bearer
    let token: string | undefined = undefined;

    if (request.cookies && request.cookies['sesion_token']) {
      token = request.cookies['sesion_token'];
    } else if (request.headers.authorization) {
      const parts = request.headers.authorization.split(' ');
      if (parts.length === 2 && parts[0].toLowerCase() === 'bearer') {
        token = parts[1];
      }
    } else if (request.query && request.query.token) {
      token = String(request.query.token);
    }

    if (!token) {
      throw new ErrorNoAutorizado('No se encontró una sesión activa');
    }

    const { sesion, organizaciones } = await this.verificarSesion.ejecutar(token);

    if (organizaciones.length === 0) {
      throw new ErrorNoAutorizado('El usuario no pertenece a ninguna organización activa');
    }

    // Determinar organización activa
    const orgHeader = request.headers['x-organizacion-id'] as string;
    const orgSeleccionada = organizaciones.find((o) => o.organizacionId === orgHeader) || organizaciones[0];

    const contextoUsuario: ContextoUsuario = {
      usuarioId: sesion.usuarioId,
      organizacionId: orgSeleccionada.organizacionId,
      correo: sesion.correo,
      nombreCompleto: sesion.nombreCompleto,
      roles: orgSeleccionada.roles,
      permisos: orgSeleccionada.permisos,
      solicitudId: (request.headers['x-solicitud-id'] as string) || crypto.randomUUID(),
    };

    request.usuario = contextoUsuario;
    request.organizaciones = organizaciones;
    request.tokenSesion = token;

    return true;
  }
}
