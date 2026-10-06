import { Injectable } from '@nestjs/common';
import { AutenticacionRepositorio } from '../infraestructura/autenticacion.repositorio';
import { InicializarAdminDto } from '../presentacion/dtos/autenticacion.dtos';
import { UtilHash } from '@compartido/seguridad/hash.util';
import { ErrorDominio } from '@compartido/errores/errores';
import * as crypto from 'crypto';

@Injectable()
export class InicializarAdminCasoUso {
  constructor(private readonly repositorio: AutenticacionRepositorio) {}

  async ejecutar(dto: InicializarAdminDto): Promise<{ mensaje: string; organizacionId: string; usuarioId: string }> {
    const yaExiste = await this.repositorio.verificarSiHayUsuarios();
    if (yaExiste) {
      throw new ErrorDominio('La administración inicial ya ha sido configurada previamente');
    }

    const usuarioId = crypto.randomUUID();
    const organizacionId = crypto.randomUUID();
    const rolId = crypto.randomUUID();

    const hashContrasena = await UtilHash.hashearContrasena(dto.contrasena);

    await this.repositorio.inicializarAdmin(
      usuarioId,
      dto.correo,
      dto.nombreCompleto,
      hashContrasena,
      organizacionId,
      dto.razonSocial,
      dto.ruc,
      rolId,
    );

    return {
      mensaje: 'Administrador real y organización inicial creados exitosamente',
      organizacionId,
      usuarioId,
    };
  }

  async consultarEstadoInicial(): Promise<{ inicializado: boolean }> {
    const inicializado = await this.repositorio.verificarSiHayUsuarios();
    return { inicializado };
  }
}
