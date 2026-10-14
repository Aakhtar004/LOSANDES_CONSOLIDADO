import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Response, Request } from 'express';
import {
  ErrorDominio,
  ErrorNoAutorizado,
  ErrorPermisoDenegado,
  ErrorEntidadNoEncontrada,
  ErrorConflictoConcurrencia,
  ErrorValidacion,
} from './errores';
import * as crypto from 'crypto';

@Catch()
export class FiltroExcepcionesGlobal implements ExceptionFilter {
  private readonly logger = new Logger(FiltroExcepcionesGlobal.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();
    const solicitudId = (request.headers['x-solicitud-id'] as string) || crypto.randomUUID();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let codigo = 'ERROR_INTERNO_SERVIDOR';
    let mensaje = 'Ocurrió un error interno procesando su solicitud';
    let erroresCampos: Record<string, string[]> | undefined = undefined;

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const res = exception.getResponse();
      if (typeof res === 'object' && res !== null) {
        const obj = res as Record<string, any>;
        mensaje = obj.message || exception.message;
        codigo = obj.error || 'HTTP_ERROR';
        if (Array.isArray(obj.message)) {
          mensaje = 'Error de validación en la solicitud';
          codigo = 'ERROR_VALIDACION';
          erroresCampos = { general: obj.message };
        }
      } else {
        mensaje = exception.message;
      }
    } else if (exception instanceof ErrorNoAutorizado) {
      status = HttpStatus.UNAUTHORIZED;
      codigo = exception.codigo;
      mensaje = exception.message;
    } else if (exception instanceof ErrorPermisoDenegado) {
      status = HttpStatus.FORBIDDEN;
      codigo = exception.codigo;
      mensaje = exception.message;
    } else if (exception instanceof ErrorEntidadNoEncontrada) {
      status = HttpStatus.NOT_FOUND;
      codigo = exception.codigo;
      mensaje = exception.message;
    } else if (exception instanceof ErrorConflictoConcurrencia) {
      status = HttpStatus.CONFLICT;
      codigo = exception.codigo;
      mensaje = exception.message;
    } else if (exception instanceof ErrorValidacion) {
      status = HttpStatus.UNPROCESSABLE_ENTITY;
      codigo = exception.codigo;
      mensaje = exception.message;
      erroresCampos = exception.erroresCampos;
    } else if (exception instanceof ErrorDominio) {
      status = HttpStatus.BAD_REQUEST;
      codigo = exception.codigo;
      mensaje = exception.message;
    } else if (exception instanceof Error) {
      const errCualquiera = exception as any;
      if (errCualquiera.code === '42501') {
        status = HttpStatus.FORBIDDEN;
        codigo = 'ACCESO_DENEGADO';
        mensaje = exception.message || 'Permisos insuficientes para realizar esta operación';
      } else if (errCualquiera.code === '23505') {
        status = HttpStatus.CONFLICT;
        codigo = 'CONFLICTO_UNICIDAD';
        mensaje = exception.message || 'Ya existe un registro con estos datos clave';
      } else if (
        errCualquiera.code === 'P0001' ||
        (errCualquiera.routine &&
          (exception.message.includes('Existencias') ||
            exception.message.includes('insuficiente') ||
            exception.message.includes('plano') ||
            exception.message.includes('geometria') ||
            exception.message.includes('borrador') ||
            exception.message.includes('partida') ||
            exception.message.includes('bloqueo') ||
            exception.message.includes('motivo') ||
            exception.message.includes('Ubicaciones') ||
            exception.message.includes('aprobacion') ||
            exception.message.includes('gasto') ||
            exception.message.includes('Transicion') ||
            exception.message.includes('serie')))
      ) {
        status = HttpStatus.BAD_REQUEST;
        codigo = 'ERROR_REGLA_NEGOCIO';
        mensaje = exception.message;
      } else if (errCualquiera.status === 413 || errCualquiera.type === 'entity.too.large') {
        status = HttpStatus.PAYLOAD_TOO_LARGE;
        codigo = 'TAMANO_PAYLOAD_EXCEDIDO';
        mensaje = 'El archivo o solicitud excede el límite máximo permitido (50 MB)';
      } else {
        this.logger.error(`Error no controlado: ${exception.message}`, exception.stack);
      }
    }

    response.status(status).json({
      codigo,
      mensaje,
      erroresCampos,
      solicitudId,
      timestamp: new Date().toISOString(),
    });
  }
}
