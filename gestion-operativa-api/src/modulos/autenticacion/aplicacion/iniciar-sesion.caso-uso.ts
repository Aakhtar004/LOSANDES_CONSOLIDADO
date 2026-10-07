import { Injectable } from '@nestjs/common';
import { AutenticacionRepositorio } from '../infraestructura/autenticacion.repositorio';
import { IniciarSesionDto } from '../presentacion/dtos/autenticacion.dtos';
import { UtilHash } from '@compartido/seguridad/hash.util';
import { ErrorNoAutorizado, ErrorDominio } from '@compartido/errores/errores';

export interface RespuestaInicioSesion {
  tokenSesion: string;
  usuario: {
    id: string;
    correo: string;
    nombreCompleto: string;
    requiereCambioContrasena: boolean;
    roles: string[];
    permisos: Array<{ modulo: string; accion: string; alcance: 'propios' | 'todos' }>;
  };
  organizaciones: Array<{
    organizacionId: string;
    razonSocial: string;
    ruc: string;
    nombreVisible: string;
    roles: string[];
    permisos: Array<{ modulo: string; accion: string; alcance: 'propios' | 'todos' }>;
  }>;
  organizacionActivaId: string;
}

@Injectable()
export class IniciarSesionCasoUso {
  constructor(private readonly repositorio: AutenticacionRepositorio) {}

  async ejecutar(
    dto: IniciarSesionDto,
    canal: 'web' | 'movil' = 'web',
    ipOrigen?: string,
    solicitudId?: string,
  ): Promise<RespuestaInicioSesion> {
    const usuario = await this.repositorio.buscarUsuarioPorCorreo(dto.correo);

    if (!usuario) {
      await this.repositorio.registrarEventoSeguridad(
        'inicio_sesion',
        'fallido',
        dto.correo,
        undefined,
        ipOrigen,
        solicitudId,
        'USUARIO_NO_EXISTE',
      );
      throw new ErrorNoAutorizado('Credenciales de acceso incorrectas');
    }

    if (!usuario.estaActivo) {
      await this.repositorio.registrarEventoSeguridad(
        'inicio_sesion',
        'fallido',
        dto.correo,
        usuario.id,
        ipOrigen,
        solicitudId,
        'USUARIO_INACTIVO',
      );
      throw new ErrorNoAutorizado('El usuario se encuentra inactivo');
    }

    if (usuario.fechaBloqueoHasta && new Date(usuario.fechaBloqueoHasta) > new Date()) {
      await this.repositorio.registrarEventoSeguridad(
        'inicio_sesion',
        'bloqueado',
        dto.correo,
        usuario.id,
        ipOrigen,
        solicitudId,
        'CUENTA_BLOQUEADA_TEMPORALMENTE',
      );
      const minutosRestantes = Math.ceil(
        (new Date(usuario.fechaBloqueoHasta).getTime() - Date.now()) / (60 * 1000),
      );
      throw new ErrorDominio(
        `Cuenta bloqueada por múltiples intentos fallidos. Intente nuevamente en ${minutosRestantes} minutos.`,
        'CUENTA_BLOQUEADA',
      );
    }

    const contrasenaValida = await UtilHash.verificarContrasena(usuario.hashContrasena, dto.contrasena);

    if (!contrasenaValida) {
      await this.repositorio.registrarIntentoFallido(usuario.id, usuario.intentosFallidos);
      await this.repositorio.registrarEventoSeguridad(
        'inicio_sesion',
        'fallido',
        dto.correo,
        usuario.id,
        ipOrigen,
        solicitudId,
        'CONTRASENA_INCORRECTA',
      );
      throw new ErrorNoAutorizado('Credenciales de acceso incorrectas');
    }

    // Reiniciar intentos fallidos
    await this.repositorio.reiniciarIntentosFallidos(usuario.id);

    // Obtener organizaciones del usuario
    const organizaciones = await this.repositorio.obtenerOrganizacionesYRoles(usuario.id);
    if (organizaciones.length === 0) {
      throw new ErrorNoAutorizado('El usuario no tiene organizaciones activas asignadas');
    }

    // Generar token de sesión seguro (32 bytes aleatorios y hash SHA-256)
    const { tokenEnClaro, hashToken } = UtilHash.generarTokenSesion();
    await this.repositorio.crearSesion(usuario.id, hashToken, canal, 24);

    await this.repositorio.registrarEventoSeguridad(
      'inicio_sesion',
      'exitoso',
      dto.correo,
      usuario.id,
      ipOrigen,
      solicitudId,
    );

    return {
      tokenSesion: tokenEnClaro,
      usuario: {
        id: usuario.id,
        correo: usuario.correo,
        nombreCompleto: usuario.nombreCompleto,
        requiereCambioContrasena: usuario.requiereCambio,
        roles: organizaciones[0]?.roles || [],
        permisos: organizaciones[0]?.permisos || [],
      },
      organizaciones,
      organizacionActivaId: organizaciones[0].organizacionId,
    };
  }
}
