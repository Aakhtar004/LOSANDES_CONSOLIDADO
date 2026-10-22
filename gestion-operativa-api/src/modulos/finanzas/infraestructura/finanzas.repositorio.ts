import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { ContextoTransaccionalService } from '@infraestructura/base-datos/contexto-transaccional.service';
import { ContextoUsuario, UUID } from '@compartido/tipos/comunes';
import { PoolClient } from 'pg';
import {
  CrearCategoriaFinancieraDto,
  CategoriaFinancieraResponseDto,
  CrearCuentaFinancieraDto,
  ActualizarCuentaFinancieraDto,
  CuentaFinancieraResponseDto,
  RegistrarMovimientoFinancieroDto,
  AnularMovimientoFinancieroDto,
  MovimientoFinancieroResponseDto,
  ResumenFinancieroDto,
  TransferenciaEntreCuentasDto,
} from '../presentacion/dtos/finanzas.dtos';

@Injectable()
export class FinanzasRepositorio {
  constructor(private readonly transaccional: ContextoTransaccionalService) {}

  // ==========================================
  // 1. CATEGORÍAS FINANCIERAS
  // ==========================================
  async listarCategorias(contexto: Partial<ContextoUsuario>, tipo?: 'ingreso' | 'egreso'): Promise<CategoriaFinancieraResponseDto[]> {
    return await this.transaccional.ejecutarConsultaSegura(contexto, async (cliente) => {
      const params: any[] = [contexto.organizacionId];
      let sql = `
        SELECT id, nombre, tipo, fecha_creacion as "fechaCreacion", version_fila as "versionFila"
        FROM operacion.categorias_financieras
        WHERE organizacion_id = $1
      `;
      if (tipo) {
        params.push(tipo);
        sql += ` AND tipo = $2`;
      }
      sql += ` ORDER BY tipo ASC, nombre ASC`;

      const res = await cliente.query(sql, params);
      return res.rows;
    });
  }

  async crearCategoria(
    contexto: Partial<ContextoUsuario>,
    dto: CrearCategoriaFinancieraDto,
  ): Promise<CategoriaFinancieraResponseDto> {
    return await this.transaccional.ejecutarEnTransaccion(contexto, async (cliente) => {
      const sql = `
        INSERT INTO operacion.categorias_financieras (organizacion_id, nombre, tipo, usuario_creacion_id)
        VALUES ($1, $2, $3, $4)
        RETURNING id, nombre, tipo, fecha_creacion as "fechaCreacion", version_fila as "versionFila"
      `;
      const res = await cliente.query(sql, [
        contexto.organizacionId,
        dto.nombre.trim(),
        dto.tipo,
        contexto.usuarioId,
      ]);
      return res.rows[0];
    });
  }

  // ==========================================
  // 2. CUENTAS FINANCIERAS Y SALDOS
  // ==========================================
  private async buscarCuentaCliente(cliente: PoolClient, orgId: UUID, cuentaId: UUID): Promise<CuentaFinancieraResponseDto | null> {
    const sql = `
      SELECT c.id, c.nombre, c.moneda, c.esta_activo as "estaActivo",
             c.fecha_creacion as "fechaCreacion", c.version_fila as "versionFila",
             COALESCE(SUM(CASE WHEN m.tipo = 'ingreso' AND m.estado = 'contabilizado' THEN m.importe ELSE 0 END), 0) as "totalIngresos",
             COALESCE(SUM(CASE WHEN m.tipo = 'egreso' AND m.estado = 'contabilizado' THEN m.importe ELSE 0 END), 0) as "totalEgresos",
             COALESCE(SUM(CASE WHEN m.estado = 'contabilizado' THEN (CASE WHEN m.tipo = 'ingreso' THEN m.importe ELSE -m.importe END) ELSE 0 END), 0) as "saldoActual"
      FROM operacion.cuentas_financieras c
      LEFT JOIN operacion.movimientos_financieros m ON (m.organizacion_id, m.cuenta_id) = (c.organizacion_id, c.id)
      WHERE c.organizacion_id = $1 AND c.id = $2
      GROUP BY c.id, c.nombre, c.moneda, c.esta_activo, c.fecha_creacion, c.version_fila
    `;
    const res = await cliente.query(sql, [orgId, cuentaId]);
    if (res.rows.length === 0) return null;
    const r = res.rows[0];
    return {
      ...r,
      saldoActual: Number(r.saldoActual),
      totalIngresos: Number(r.totalIngresos),
      totalEgresos: Number(r.totalEgresos),
    };
  }

  async listarCuentas(contexto: Partial<ContextoUsuario>): Promise<CuentaFinancieraResponseDto[]> {
    return await this.transaccional.ejecutarConsultaSegura(contexto, async (cliente) => {
      const sql = `
        SELECT c.id, c.nombre, c.moneda, c.esta_activo as "estaActivo",
               c.fecha_creacion as "fechaCreacion", c.version_fila as "versionFila",
               COALESCE(SUM(CASE WHEN m.tipo = 'ingreso' AND m.estado = 'contabilizado' THEN m.importe ELSE 0 END), 0) as "totalIngresos",
               COALESCE(SUM(CASE WHEN m.tipo = 'egreso' AND m.estado = 'contabilizado' THEN m.importe ELSE 0 END), 0) as "totalEgresos",
               COALESCE(SUM(CASE WHEN m.estado = 'contabilizado' THEN (CASE WHEN m.tipo = 'ingreso' THEN m.importe ELSE -m.importe END) ELSE 0 END), 0) as "saldoActual"
        FROM operacion.cuentas_financieras c
        LEFT JOIN operacion.movimientos_financieros m ON (m.organizacion_id, m.cuenta_id) = (c.organizacion_id, c.id)
        WHERE c.organizacion_id = $1
        GROUP BY c.id, c.nombre, c.moneda, c.esta_activo, c.fecha_creacion, c.version_fila
        ORDER BY c.nombre ASC
      `;
      const res = await cliente.query(sql, [contexto.organizacionId]);
      return res.rows.map((r: any) => ({
        ...r,
        saldoActual: Number(r.saldoActual),
        totalIngresos: Number(r.totalIngresos),
        totalEgresos: Number(r.totalEgresos),
      }));
    });
  }

  async obtenerCuentaPorId(contexto: Partial<ContextoUsuario>, cuentaId: UUID): Promise<CuentaFinancieraResponseDto | null> {
    return await this.transaccional.ejecutarConsultaSegura(contexto, async (cliente) => {
      return this.buscarCuentaCliente(cliente, contexto.organizacionId!, cuentaId);
    });
  }

  async crearCuenta(
    contexto: Partial<ContextoUsuario>,
    dto: CrearCuentaFinancieraDto,
  ): Promise<CuentaFinancieraResponseDto> {
    return await this.transaccional.ejecutarEnTransaccion(contexto, async (cliente) => {
      const sql = `
        INSERT INTO operacion.cuentas_financieras (organizacion_id, nombre, moneda, usuario_creacion_id)
        VALUES ($1, $2, $3, $4)
        RETURNING id
      `;
      const res = await cliente.query(sql, [
        contexto.organizacionId,
        dto.nombre.trim(),
        dto.moneda || 'PEN',
        contexto.usuarioId,
      ]);
      const nueva = await this.buscarCuentaCliente(cliente, contexto.organizacionId!, res.rows[0].id);
      return nueva!;
    });
  }

  async actualizarCuenta(
    contexto: Partial<ContextoUsuario>,
    cuentaId: UUID,
    dto: ActualizarCuentaFinancieraDto,
  ): Promise<CuentaFinancieraResponseDto> {
    return await this.transaccional.ejecutarEnTransaccion(contexto, async (cliente) => {
      const campos: string[] = [];
      const valores: any[] = [contexto.organizacionId, cuentaId];
      let idx = 3;

      if (dto.nombre !== undefined) {
        campos.push(`nombre = $${idx++}`);
        valores.push(dto.nombre.trim());
      }
      if (dto.estaActivo !== undefined) {
        campos.push(`esta_activo = $${idx++}`);
        valores.push(dto.estaActivo);
      }

      if (campos.length > 0) {
        await cliente.query(
          `UPDATE operacion.cuentas_financieras SET ${campos.join(', ')} WHERE organizacion_id = $1 AND id = $2`,
          valores,
        );
      }

      const actualizada = await this.buscarCuentaCliente(cliente, contexto.organizacionId!, cuentaId);
      if (!actualizada) throw new NotFoundException('Cuenta financiera no encontrada');
      return actualizada;
    });
  }

  // ==========================================
  // 3. MOVIMIENTOS FINANCIEROS
  // ==========================================
  private async buscarMovimientoCliente(cliente: PoolClient, orgId: UUID, movimientoId: UUID): Promise<MovimientoFinancieroResponseDto | null> {
    const sql = `
      SELECT m.id, m.cuenta_id as "cuentaId", c.nombre as "cuentaNombre",
             m.categoria_id as "categoriaId", cat.nombre as "categoriaNombre",
             m.tipo, m.importe, m.moneda, m.fecha_movimiento as "fechaMovimiento",
             m.descripcion, m.estado_facturacion as "estadoFacturacion",
             m.tipo_comprobante as "tipoComprobante", m.serie_comprobante as "serieComprobante",
             m.numero_comprobante as "numeroComprobante", m.ruc_emisor as "rucEmisor",
             m.contraparte, m.documento_id as "documentoId", m.clave_idempotencia as "claveIdempotencia",
             m.estado, m.motivo_anulacion as "motivoAnulacion",
             m.usuario_anulacion_id as "usuarioAnulacionId", ua.nombre_completo as "usuarioAnulacionNombre",
             m.fecha_anulacion as "fechaAnulacion", m.fecha_creacion as "fechaCreacion",
             m.usuario_creacion_id as "usuarioCreacionId", uc.nombre_completo as "usuarioCreacionNombre",
             m.version_fila as "versionFila"
      FROM operacion.movimientos_financieros m
      JOIN operacion.cuentas_financieras c ON (c.organizacion_id, c.id) = (m.organizacion_id, m.cuenta_id)
      JOIN operacion.categorias_financieras cat ON (cat.organizacion_id, cat.id) = (m.organizacion_id, m.categoria_id)
      JOIN seguridad.usuarios uc ON uc.id = m.usuario_creacion_id
      LEFT JOIN seguridad.usuarios ua ON ua.id = m.usuario_anulacion_id
      WHERE m.organizacion_id = $1 AND m.id = $2
    `;
    const res = await cliente.query(sql, [orgId, movimientoId]);
    if (res.rows.length === 0) return null;
    const r = res.rows[0];
    return {
      ...r,
      importe: Number(r.importe),
    };
  }

  async registrarMovimiento(
    contexto: Partial<ContextoUsuario>,
    dto: RegistrarMovimientoFinancieroDto,
  ): Promise<MovimientoFinancieroResponseDto> {
    return await this.transaccional.ejecutarEnTransaccion(contexto, async (cliente) => {
      // Bloqueo de concurrencia a nivel de organización
      await cliente.query(`SELECT pg_advisory_xact_lock(hashtextextended($1::text, 0))`, [contexto.organizacionId]);

      // Verificar idempotencia
      const resExist = await cliente.query(
        `SELECT id FROM operacion.movimientos_financieros WHERE organizacion_id = $1 AND clave_idempotencia = $2`,
        [contexto.organizacionId, dto.claveIdempotencia],
      );
      if (resExist.rows.length > 0) {
        const movExist = await this.buscarMovimientoCliente(cliente, contexto.organizacionId!, resExist.rows[0].id);
        return movExist!;
      }

      const sql = `
        INSERT INTO operacion.movimientos_financieros (
          organizacion_id, cuenta_id, categoria_id, tipo, importe, moneda,
          fecha_movimiento, descripcion, estado_facturacion, tipo_comprobante,
          serie_comprobante, numero_comprobante, ruc_emisor, contraparte,
          documento_id, clave_idempotencia, usuario_creacion_id
        ) VALUES ($1, $2, $3, $4, $5, 'PEN', $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)
        RETURNING id
      `;

      const res = await cliente.query(sql, [
        contexto.organizacionId,
        dto.cuentaId,
        dto.categoriaId,
        dto.tipo,
        dto.importe,
        dto.fechaMovimiento,
        dto.descripcion.trim(),
        dto.estadoFacturacion || 'no_facturado',
        dto.tipoComprobante?.trim() || null,
        dto.serieComprobante?.trim() || null,
        dto.numeroComprobante?.trim() || null,
        dto.rucEmisor?.trim() || null,
        dto.contraparte?.trim() || null,
        dto.documentoId || null,
        dto.claveIdempotencia,
        contexto.usuarioId,
      ]);

      const nuevo = await this.buscarMovimientoCliente(cliente, contexto.organizacionId!, res.rows[0].id);
      return nuevo!;
    });
  }

  async anularMovimiento(
    contexto: Partial<ContextoUsuario>,
    movimientoId: UUID,
    dto: AnularMovimientoFinancieroDto,
  ): Promise<MovimientoFinancieroResponseDto> {
    return await this.transaccional.ejecutarEnTransaccion(contexto, async (cliente) => {
      const res = await cliente.query(
        `UPDATE operacion.movimientos_financieros
         SET estado = 'anulado',
             motivo_anulacion = $3,
             usuario_anulacion_id = $4,
             fecha_anulacion = now()
         WHERE organizacion_id = $1 AND id = $2 AND estado = 'contabilizado'
         RETURNING id`,
        [contexto.organizacionId, movimientoId, dto.motivoAnulacion.trim(), contexto.usuarioId],
      );

      if (res.rows.length === 0) {
        throw new BadRequestException('El movimiento financiero no existe o ya se encuentra anulado');
      }

      const anulado = await this.buscarMovimientoCliente(cliente, contexto.organizacionId!, movimientoId);
      return anulado!;
    });
  }

  async obtenerMovimientoPorId(
    contexto: Partial<ContextoUsuario>,
    movimientoId: UUID,
  ): Promise<MovimientoFinancieroResponseDto | null> {
    return await this.transaccional.ejecutarConsultaSegura(contexto, async (cliente) => {
      return this.buscarMovimientoCliente(cliente, contexto.organizacionId!, movimientoId);
    });
  }

  async listarMovimientos(
    contexto: Partial<ContextoUsuario>,
    filtros?: {
      cuentaId?: string;
      categoriaId?: string;
      tipo?: string;
      estado?: string;
      fechaInicio?: string;
      fechaFin?: string;
    },
  ): Promise<MovimientoFinancieroResponseDto[]> {
    return await this.transaccional.ejecutarConsultaSegura(contexto, async (cliente) => {
      const params: any[] = [contexto.organizacionId];
      let sql = `
        SELECT m.id, m.cuenta_id as "cuentaId", c.nombre as "cuentaNombre",
               m.categoria_id as "categoriaId", cat.nombre as "categoriaNombre",
               m.tipo, m.importe, m.moneda, m.fecha_movimiento as "fechaMovimiento",
               m.descripcion, m.estado_facturacion as "estadoFacturacion",
               m.tipo_comprobante as "tipoComprobante", m.serie_comprobante as "serieComprobante",
               m.numero_comprobante as "numeroComprobante", m.ruc_emisor as "rucEmisor",
               m.contraparte, m.documento_id as "documentoId", m.clave_idempotencia as "claveIdempotencia",
               m.estado, m.motivo_anulacion as "motivoAnulacion",
               m.usuario_anulacion_id as "usuarioAnulacionId", ua.nombre_completo as "usuarioAnulacionNombre",
               m.fecha_anulacion as "fechaAnulacion", m.fecha_creacion as "fechaCreacion",
               m.usuario_creacion_id as "usuarioCreacionId", uc.nombre_completo as "usuarioCreacionNombre",
               m.version_fila as "versionFila"
        FROM operacion.movimientos_financieros m
        JOIN operacion.cuentas_financieras c ON (c.organizacion_id, c.id) = (m.organizacion_id, m.cuenta_id)
        JOIN operacion.categorias_financieras cat ON (cat.organizacion_id, cat.id) = (m.organizacion_id, m.categoria_id)
        JOIN seguridad.usuarios uc ON uc.id = m.usuario_creacion_id
        LEFT JOIN seguridad.usuarios ua ON ua.id = m.usuario_anulacion_id
        WHERE m.organizacion_id = $1
      `;

      if (filtros?.cuentaId) {
        params.push(filtros.cuentaId);
        sql += ` AND m.cuenta_id = $${params.length}`;
      }
      if (filtros?.categoriaId) {
        params.push(filtros.categoriaId);
        sql += ` AND m.categoria_id = $${params.length}`;
      }
      if (filtros?.tipo) {
        params.push(filtros.tipo);
        sql += ` AND m.tipo = $${params.length}`;
      }
      if (filtros?.estado) {
        params.push(filtros.estado);
        sql += ` AND m.estado = $${params.length}`;
      }
      if (filtros?.fechaInicio) {
        params.push(filtros.fechaInicio);
        sql += ` AND m.fecha_movimiento >= $${params.length}`;
      }
      if (filtros?.fechaFin) {
        params.push(filtros.fechaFin);
        sql += ` AND m.fecha_movimiento <= $${params.length}`;
      }

      sql += ` ORDER BY m.fecha_movimiento DESC, m.fecha_creacion DESC LIMIT 200`;

      const res = await cliente.query(sql, params);
      return res.rows.map((r: any) => ({
        ...r,
        importe: Number(r.importe),
      }));
    });
  }

  async transferirEntreCuentas(
    contexto: Partial<ContextoUsuario>,
    dto: TransferenciaEntreCuentasDto,
  ): Promise<{ egreso: MovimientoFinancieroResponseDto; ingreso: MovimientoFinancieroResponseDto }> {
    return await this.transaccional.ejecutarEnTransaccion(contexto, async (cliente) => {
      // Bloqueo de concurrencia a nivel de organización
      await cliente.query(`SELECT pg_advisory_xact_lock(hashtextextended($1::text, 0))`, [contexto.organizacionId]);

      // Bloquear cuentas en orden determinista de ID para evitar interbloqueos
      const [primeraId, segundaId] = [dto.cuentaOrigenId, dto.cuentaDestinoId].sort();
      const resCuentas = await cliente.query(
        `SELECT id, nombre, esta_activo as "estaActivo"
         FROM operacion.cuentas_financieras
         WHERE organizacion_id = $1 AND id IN ($2, $3)
         FOR UPDATE`,
        [contexto.organizacionId, primeraId, segundaId],
      );

      const cuentaOrigen = resCuentas.rows.find((c: any) => c.id === dto.cuentaOrigenId);
      const cuentaDestino = resCuentas.rows.find((c: any) => c.id === dto.cuentaDestinoId);

      if (!cuentaOrigen) throw new NotFoundException('Cuenta origen no encontrada');
      if (!cuentaDestino) throw new NotFoundException('Cuenta destino no encontrada');
      if (!cuentaOrigen.estaActivo) throw new BadRequestException('La cuenta de origen está inactiva');
      if (!cuentaDestino.estaActivo) throw new BadRequestException('La cuenta de destino está inactiva');

      const cuentaOrigenInfo = await this.buscarCuentaCliente(cliente, contexto.organizacionId!, dto.cuentaOrigenId);
      if (!cuentaOrigenInfo) throw new NotFoundException('Cuenta origen no encontrada');
      if (cuentaOrigenInfo.saldoActual < dto.importe) {
        throw new BadRequestException(`Saldo insuficiente en cuenta origen (${cuentaOrigenInfo.saldoActual.toFixed(2)} PEN)`);
      }

      const claveEgreso = crypto.randomUUID();
      const claveIngreso = crypto.randomUUID();

      const sqlInsert = `
        INSERT INTO operacion.movimientos_financieros (
          organizacion_id, cuenta_id, categoria_id, tipo, importe, moneda,
          fecha_movimiento, descripcion, estado_facturacion, tipo_comprobante,
          serie_comprobante, numero_comprobante, ruc_emisor, contraparte,
          documento_id, clave_idempotencia, usuario_creacion_id
        ) VALUES ($1, $2, $3, $4, $5, 'PEN', $6, $7, 'no_facturado', null, null, null, null, $8, null, $9, $10)
        RETURNING id
      `;

      const resEgreso = await cliente.query(sqlInsert, [
        contexto.organizacionId,
        dto.cuentaOrigenId,
        dto.categoriaEgresoId,
        'egreso',
        dto.importe,
        dto.fechaMovimiento,
        `Transferencia a ${cuentaDestino.nombre}: ${dto.descripcion.trim()}`,
        cuentaDestino.nombre,
        claveEgreso,
        contexto.usuarioId,
      ]);

      const resIngreso = await cliente.query(sqlInsert, [
        contexto.organizacionId,
        dto.cuentaDestinoId,
        dto.categoriaIngresoId,
        'ingreso',
        dto.importe,
        dto.fechaMovimiento,
        `Transferencia recibida de ${cuentaOrigen.nombre}: ${dto.descripcion.trim()}`,
        cuentaOrigen.nombre,
        claveIngreso,
        contexto.usuarioId,
      ]);

      const egreso = await this.buscarMovimientoCliente(cliente, contexto.organizacionId!, resEgreso.rows[0].id);
      const ingreso = await this.buscarMovimientoCliente(cliente, contexto.organizacionId!, resIngreso.rows[0].id);

      return { egreso: egreso!, ingreso: ingreso! };
    });
  }

  // ==========================================
  // 4. RESUMEN FINANCIERO Y BALANCES
  // ==========================================
  async obtenerResumenFinanciero(contexto: Partial<ContextoUsuario>): Promise<ResumenFinancieroDto> {
    const cuentas = await this.listarCuentas(contexto);
    const saldoTotal = cuentas.reduce((sum, c) => sum + c.saldoActual, 0);

    return await this.transaccional.ejecutarConsultaSegura(contexto, async (cliente) => {
      const sqlMes = `
        SELECT 
          COALESCE(SUM(CASE WHEN tipo = 'ingreso' THEN importe ELSE 0 END), 0) as "totalIngresosMes",
          COALESCE(SUM(CASE WHEN tipo = 'egreso' THEN importe ELSE 0 END), 0) as "totalEgresosMes"
        FROM operacion.movimientos_financieros
        WHERE organizacion_id = $1 
          AND estado = 'contabilizado'
          AND date_trunc('month', fecha_movimiento::date) = date_trunc('month', CURRENT_DATE)
      `;
      const resMes = await cliente.query(sqlMes, [contexto.organizacionId]);
      const totalIngresosMes = Number(resMes.rows[0]?.totalIngresosMes || 0);
      const totalEgresosMes = Number(resMes.rows[0]?.totalEgresosMes || 0);

      return {
        saldoTotalPEN: saldoTotal,
        totalIngresosMesPEN: totalIngresosMes,
        totalEgresosMesPEN: totalEgresosMes,
        resultadoNetoMesPEN: totalIngresosMes - totalEgresosMes,
        cuentas,
      };
    });
  }
}
