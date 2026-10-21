import { Injectable, OnModuleDestroy, Logger } from '@nestjs/common';
import { Pool, PoolClient } from 'pg';

@Injectable()
export class DatabaseProvider implements OnModuleDestroy {
  private readonly logger = new Logger(DatabaseProvider.name);
  public readonly poolAutenticacion: Pool;
  public readonly poolOperativo: Pool;

  constructor() {
    const host = process.env.BD_HOST || '127.0.0.1';
    const port = parseInt(process.env.BD_PUERTO || '5433', 10);
    const database = process.env.BD_NOMBRE || 'gestion_operativa';

    // Pool para autenticación (usa rol conexion_autenticacion)
    this.poolAutenticacion = new Pool({
      host,
      port,
      database,
      user: process.env.BD_USUARIO_AUTH || 'conexion_autenticacion',
      password: process.env.BD_CONTRASENA_AUTH || 'clave_autenticacion_local_2026',
      max: 10,
      idleTimeoutMillis: 30000,
    });

    // Pool para ejecución operativa (usa rol conexion_operativa)
    this.poolOperativo = new Pool({
      host,
      port,
      database,
      user: process.env.BD_USUARIO_OPERATIVO || 'conexion_operativa',
      password: process.env.BD_CONTRASENA_OPERATIVO || 'clave_operativa_local_2026',
      max: 20,
      idleTimeoutMillis: 30000,
    });

    this.logger.log(`Conectado a PostgreSQL 17 en ${host}:${port}/${database}`);
  }

  async ejecutarAutenticacion<T = any>(query: string, params?: any[]): Promise<T[]> {
    const client = await this.poolAutenticacion.connect();
    try {
      await client.query('SET ROLE ejecucion_autenticacion');
      const res = await client.query(query, params);
      return res.rows;
    } finally {
      await client.query('RESET ROLE').catch(() => {});
      client.release();
    }
  }

  async ejecutarOperativo<T = any>(query: string, params?: any[]): Promise<T[]> {
    const res = await this.poolOperativo.query(query, params);
    return res.rows;
  }

  async obtenerClienteOperativo(): Promise<PoolClient> {
    return await this.poolOperativo.connect();
  }

  async obtenerClienteAutenticacion(): Promise<PoolClient> {
    return await this.poolAutenticacion.connect();
  }

  async onModuleDestroy() {
    await this.poolAutenticacion.end();
    await this.poolOperativo.end();
  }
}
