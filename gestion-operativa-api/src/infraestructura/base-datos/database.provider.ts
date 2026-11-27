import { Injectable, OnModuleDestroy, Logger } from '@nestjs/common';
import { Pool, PoolClient } from 'pg';

@Injectable()
export class DatabaseProvider implements OnModuleDestroy {
  private readonly logger = new Logger(DatabaseProvider.name);
  public readonly poolAutenticacion: Pool;
  public readonly poolOperativo: Pool;
  private cacheSoporteMascaraSubceldas: { valor: boolean; expiraMs: number } | null = null;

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

  async soportaMascaraSubceldas(cliente?: PoolClient): Promise<boolean> {
    const ahora = Date.now();
    if (this.cacheSoporteMascaraSubceldas) {
      if (this.cacheSoporteMascaraSubceldas.valor || ahora < this.cacheSoporteMascaraSubceldas.expiraMs) {
        return this.cacheSoporteMascaraSubceldas.valor;
      }
    }
    let propioCliente: PoolClient | null = null;
    try {
      const conn = cliente ?? (propioCliente = await this.poolOperativo.connect());
      const res = await conn.query(
        `SELECT EXISTS (
           SELECT 1
           FROM information_schema.columns
           WHERE table_schema = 'operacion'
             AND table_name = 'asignaciones_cuadrantes_inventario'
             AND column_name = 'mascara_subceldas'
         ) AS existe`,
      );
      const soporta = Boolean(res.rows[0]?.existe);
      this.cacheSoporteMascaraSubceldas = {
        valor: soporta,
        expiraMs: ahora + (soporta ? 24 * 60 * 60 * 1000 : 3000),
      };
      return soporta;
    } catch {
      return false;
    } finally {
      if (propioCliente) propioCliente.release();
    }
  }
}
