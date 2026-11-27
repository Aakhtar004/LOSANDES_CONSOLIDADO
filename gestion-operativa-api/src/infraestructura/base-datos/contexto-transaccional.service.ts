import { Injectable, Logger } from '@nestjs/common';
import { DatabaseProvider } from './database.provider';
import { PoolClient } from 'pg';
import { ContextoUsuario } from '@compartido/tipos/comunes';

@Injectable()
export class ContextoTransaccionalService {
  private readonly logger = new Logger(ContextoTransaccionalService.name);

  constructor(private readonly db: DatabaseProvider) {}

  async soportaMascaraSubceldas(cliente?: PoolClient): Promise<boolean> {
    return this.db.soportaMascaraSubceldas(cliente);
  }

  async ejecutarEnTransaccion<T>(
    contexto: Partial<ContextoUsuario>,
    operacion: (cliente: PoolClient) => Promise<T>,
  ): Promise<T> {
    const cliente = await this.db.obtenerClienteOperativo();
    try {
      await cliente.query('BEGIN');
      await cliente.query('SET LOCAL ROLE ejecucion_operativa');

      if (contexto.usuarioId) {
        await cliente.query(`SELECT set_config('operacion.usuario_id', $1, true)`, [contexto.usuarioId]);
      }
      if (contexto.organizacionId) {
        await cliente.query(`SELECT set_config('operacion.organizacion_id', $1, true)`, [contexto.organizacionId]);
      }
      if (contexto.solicitudId) {
        await cliente.query(`SELECT set_config('operacion.solicitud_id', $1, true)`, [contexto.solicitudId]);
      }

      const resultado = await operacion(cliente);
      await cliente.query('COMMIT');
      return resultado;
    } catch (error) {
      await cliente.query('ROLLBACK');
      throw error;
    } finally {
      cliente.release();
    }
  }

  async ejecutarConsultaSegura<T>(
    contexto: Partial<ContextoUsuario>,
    consulta: (cliente: PoolClient) => Promise<T>,
  ): Promise<T> {
    const cliente = await this.db.obtenerClienteOperativo();
    try {
      await cliente.query('BEGIN READ ONLY');
      await cliente.query('SET LOCAL ROLE ejecucion_operativa');

      if (contexto.usuarioId) {
        await cliente.query(`SELECT set_config('operacion.usuario_id', $1, true)`, [contexto.usuarioId]);
      }
      if (contexto.organizacionId) {
        await cliente.query(`SELECT set_config('operacion.organizacion_id', $1, true)`, [contexto.organizacionId]);
      }
      if (contexto.solicitudId) {
        await cliente.query(`SELECT set_config('operacion.solicitud_id', $1, true)`, [contexto.solicitudId]);
      }

      const resultado = await consulta(cliente);
      await cliente.query('COMMIT');
      return resultado;
    } catch (error) {
      await cliente.query('ROLLBACK');
      throw error;
    } finally {
      cliente.release();
    }
  }
}
