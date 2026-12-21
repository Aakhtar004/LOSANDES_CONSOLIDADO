import { Injectable, CanActivate, ExecutionContext, SetMetadata, CustomDecorator } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ErrorPermisoDenegado } from '@compartido/errores/errores';
import { ContextoUsuario } from '@compartido/tipos/comunes';

export interface PermisoExigido {
  modulo: string;
  accion: string;
}

export const CLAVE_PERMISOS = 'permisos_exigidos';
export const PermisoRequerido = (modulo: string, accion: string): CustomDecorator<string> =>
  SetMetadata(CLAVE_PERMISOS, { modulo, accion });

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const permiso = this.reflector.getAllAndOverride<PermisoExigido | undefined>(CLAVE_PERMISOS, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!permiso) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const usuario = request.usuario as ContextoUsuario;

    if (!usuario || !usuario.permisos) {
      throw new ErrorPermisoDenegado('Acceso denegado: falta contexto de autorización');
    }

    // Administracion siempre tiene pase
    if (usuario.roles.includes('Administracion')) {
      return true;
    }

    const ACCIONES_SENSIBLES = ['aprobar', 'contabilizar', 'anular', 'publicar', 'configurar'];

    // Verificar permiso explícito
    const tiene = usuario.permisos.some((p) => {
      const moduloCoincide = p.modulo === permiso.modulo || p.modulo === 'transversal';
      if (!moduloCoincide) return false;
      if (p.accion === permiso.accion) return true;
      if (ACCIONES_SENSIBLES.includes(permiso.accion)) {
        // Acciones sensibles exigen permiso exacto o 'configurar'
        return p.accion === 'configurar';
      }
      return p.accion === 'escribir' || p.accion === 'configurar';
    });

    if (!tiene) {
      throw new ErrorPermisoDenegado(
        `Permiso denegado: se requiere '${permiso.accion}' en módulo '${permiso.modulo}'`,
      );
    }

    return true;
  }
}
