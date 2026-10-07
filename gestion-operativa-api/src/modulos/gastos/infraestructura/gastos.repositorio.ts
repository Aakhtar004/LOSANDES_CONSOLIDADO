import { Injectable, NotFoundException, BadRequestException, ForbiddenException } from '@nestjs/common';
import { ContextoTransaccionalService } from '@infraestructura/base-datos/contexto-transaccional.service';
import { ContextoUsuario, UUID } from '@compartido/tipos/comunes';
import { PoolClient } from 'pg';
import {
  CrearCategoriaGastoDto,
  CrearGastoUsuarioDto,
  ActualizarGastoUsuarioDto,
  DecisionGastoDto,
  ContabilizarGastoDto,
  FiltroGastosDto,
} from '../presentacion/dtos/gastos.dtos';

export interface CategoriaGastoResponseDto {
  id: string;
  organizacionId: string;
  nombre: string;
  categoriaFinancieraId?: string;
  categoriaFinancieraNombre?: string;
  fechaCreacion: string;
  usuarioCreacionId: string;
  versionFila: number;
}

export interface DecisionGastoResponseDto {
  id: string;
  organizacionId: string;
  gastoId: string;
  decision: 'enviado' | 'aprobado' | 'rechazado' | 'contabilizado';
  motivo?: string;
  fechaCreacion: string;
  usuarioCreacionId: string;
  usuarioCreacionNombre?: string;
  versionFila: number;
}

export interface GastoUsuarioResponseDto {
  id: string;
  organizacionId: string;
  usuarioId: string;
  usuarioNombre?: string;
  usuarioCorreo?: string;
  categoriaId: string;
  categoriaNombre?: string;
  fechaGasto: string;
  importe: number;
  descripcion: string;
  comprobanteDocumentoId?: string;
  estado: 'borrador' | 'enviado' | 'aprobado' | 'rechazado' | 'contabilizado';
  movimientoFinancieroId?: string;
  cuentaFinancieraNombre?: string;
  fechaCreacion: string;
  usuarioCreacionId: string;
  versionFila: number;
  decisiones?: DecisionGastoResponseDto[];
}

export interface ResumenGastosResponseDto {
  totalBorrador: number;
  totalEnviado: number;
  totalAprobado: number;
  totalRechazado: number;
  totalContabilizado: number;
  montoTotalAprobado: number;
  montoTotalContabilizado: number;
}

@Injectable()
export class GastosRepositorio {
  constructor(private readonly transaccional: ContextoTransaccionalService) {}

  // ==========================================
  // 1. CATEGORÍAS DE GASTOS
  // ==========================================
  async crearCategoria(
    contexto: Partial<ContextoUsuario>,
    dto: CrearCategoriaGastoDto,
  ): Promise<CategoriaGastoResponseDto> {
    return await this.transaccional.ejecutarEnTransaccion(contexto, async (cliente) => {
      const sql = `
        INSERT INTO operacion.categorias_gastos (
          organizacion_id, nombre, categoria_financiera_id, usuario_creacion_id
        ) VALUES ($1, $2, $3, $4)
        RETURNING id, organizacion_id, nombre, categoria_financiera_id, fecha_creacion, usuario_creacion_id, version_fila
      `;
      const res = await cliente.query(sql, [
        contexto.organizacionId,
        dto.nombre.trim(),
        dto.categoriaFinancieraId || null,
        contexto.usuarioId,
      ]);
      const r = res.rows[0];
      return {
        id: r.id,
        organizacionId: r.organizacion_id,
        nombre: r.nombre,
        categoriaFinancieraId: r.categoria_financiera_id,
        fechaCreacion: r.fecha_creacion,
        usuarioCreacionId: r.usuario_creacion_id,
        versionFila: Number(r.version_fila),
      };
    });
  }

  async listarCategorias(contexto: Partial<ContextoUsuario>): Promise<CategoriaGastoResponseDto[]> {
    return await this.transaccional.ejecutarConsultaSegura(contexto, async (cliente) => {
      const sql = `
        SELECT cg.id, cg.organizacion_id, cg.nombre, cg.categoria_financiera_id,
               cf.nombre AS categoria_financiera_nombre,
               cg.fecha_creacion, cg.usuario_creacion_id, cg.version_fila
        FROM operacion.categorias_gastos cg
        LEFT JOIN operacion.categorias_financieras cf ON cf.id = cg.categoria_financiera_id AND cf.organizacion_id = cg.organizacion_id
        WHERE cg.organizacion_id = $1
        ORDER BY cg.nombre ASC
      `;
      const res = await cliente.query(sql, [contexto.organizacionId]);
      return res.rows.map((r) => ({
        id: r.id,
        organizacionId: r.organizacion_id,
        nombre: r.nombre,
        categoriaFinancieraId: r.categoria_financiera_id,
        categoriaFinancieraNombre: r.categoria_financiera_nombre,
        fechaCreacion: r.fecha_creacion,
        usuarioCreacionId: r.usuario_creacion_id,
        versionFila: Number(r.version_fila),
      }));
    });
  }

  // ==========================================
  // 2. GASTOS DE USUARIOS (CRUD Y TRANSICIONES)
  // ==========================================
  async crearGasto(
    contexto: Partial<ContextoUsuario>,
    dto: CrearGastoUsuarioDto,
  ): Promise<GastoUsuarioResponseDto> {
    return await this.transaccional.ejecutarEnTransaccion(contexto, async (cliente) => {
      const sql = `
        INSERT INTO operacion.gastos_usuarios (
          organizacion_id, usuario_id, categoria_id, fecha_gasto,
          importe, descripcion, comprobante_documento_id, estado, usuario_creacion_id
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, 'borrador', $8)
        RETURNING *
      `;
      const res = await cliente.query(sql, [
        contexto.organizacionId,
        contexto.usuarioId,
        dto.categoriaId,
        dto.fechaGasto,
        dto.importe,
        dto.descripcion.trim(),
        dto.comprobanteDocumentoId || null,
        contexto.usuarioId,
      ]);
      return this.mapearGasto(res.rows[0]);
    });
  }

  async actualizarGasto(
    contexto: Partial<ContextoUsuario>,
    gastoId: string,
    dto: ActualizarGastoUsuarioDto,
  ): Promise<GastoUsuarioResponseDto> {
    return await this.transaccional.ejecutarEnTransaccion(contexto, async (cliente) => {
      const campos: string[] = [];
      const valores: any[] = [contexto.organizacionId, gastoId, contexto.usuarioId];
      let idx = 4;

      if (dto.categoriaId !== undefined) {
        campos.push(`categoria_id = $${idx++}`);
        valores.push(dto.categoriaId);
      }
      if (dto.fechaGasto !== undefined) {
        campos.push(`fecha_gasto = $${idx++}`);
        valores.push(dto.fechaGasto);
      }
      if (dto.importe !== undefined) {
        campos.push(`importe = $${idx++}`);
        valores.push(dto.importe);
      }
      if (dto.descripcion !== undefined) {
        campos.push(`descripcion = $${idx++}`);
        valores.push(dto.descripcion.trim());
      }
      if (dto.comprobanteDocumentoId !== undefined) {
        campos.push(`comprobante_documento_id = $${idx++}`);
        valores.push(dto.comprobanteDocumentoId || null);
      }

      if (campos.length === 0) {
        return this.obtenerGastoPorIdInterno(cliente, contexto.organizacionId!, gastoId);
      }

      const sql = `
        UPDATE operacion.gastos_usuarios
        SET ${campos.join(', ')}
        WHERE organizacion_id = $1 AND id = $2 AND usuario_id = $3 AND estado IN ('borrador', 'rechazado')
        RETURNING *
      `;
      const res = await cliente.query(sql, valores);
      if (res.rowCount === 0) {
        throw new BadRequestException('Gasto no encontrado o no está en estado editable (borrador/rechazado)');
      }
      return this.mapearGasto(res.rows[0]);
    });
  }

  async registrarDecisionYTransicion(
    contexto: Partial<ContextoUsuario>,
    gastoId: string,
    nuevoEstado: 'enviado' | 'aprobado' | 'rechazado',
    motivo?: string,
  ): Promise<GastoUsuarioResponseDto> {
    return await this.transaccional.ejecutarEnTransaccion(contexto, async (cliente) => {
      // 1. Actualizar estado del gasto (trigger validar_transicion_gasto validará reglas de negocio)
      const sqlActualizar = `
        UPDATE operacion.gastos_usuarios
        SET estado = $1
        WHERE organizacion_id = $2 AND id = $3
        RETURNING *
      `;
      const res = await cliente.query(sqlActualizar, [nuevoEstado, contexto.organizacionId, gastoId]);
      if (res.rowCount === 0) {
        throw new NotFoundException(`Gasto ${gastoId} no encontrado`);
      }
      const gastoActualizado = res.rows[0];

      // 2. Registrar decisión inmutable en operacion.decisiones_gastos (para aprobaciones/rechazos)
      if (nuevoEstado === 'aprobado' || nuevoEstado === 'rechazado') {
        const sqlDecision = `
          INSERT INTO operacion.decisiones_gastos (
            organizacion_id, gasto_id, decision, motivo, usuario_creacion_id
          ) VALUES ($1, $2, $3, $4, $5)
        `;
        await cliente.query(sqlDecision, [
          contexto.organizacionId,
          gastoId,
          nuevoEstado,
          motivo?.trim() || null,
          contexto.usuarioId,
        ]);
      }

      // 3. Emitir evento Outbox para notificaciones
      const tipoEvento =
        nuevoEstado === 'enviado'
          ? 'gasto_enviado_revision'
          : nuevoEstado === 'aprobado'
            ? 'gasto_aprobado'
            : 'gasto_rechazado';

      const titulo =
        nuevoEstado === 'enviado'
          ? `Gasto enviado a revisión (S/. ${Number(gastoActualizado.importe).toFixed(2)})`
          : nuevoEstado === 'aprobado'
            ? `Gasto aprobado (S/. ${Number(gastoActualizado.importe).toFixed(2)})`
            : `Gasto rechazado (S/. ${Number(gastoActualizado.importe).toFixed(2)})`;

      const severidad = nuevoEstado === 'rechazado' ? 'advertencia' : 'informativa';

      const sqlOutbox = `
        INSERT INTO operacion.eventos_pendientes_notificacion (
          organizacion_id, tipo_evento, modulo, severidad, titulo, mensaje, entidad_tipo, entidad_clave, ruta_destino
        ) VALUES ($1, $2, 'M01', $3, $4, $5, 'gasto_usuario', $6, '/gastos-usuarios')
      `;
      await cliente.query(sqlOutbox, [
        contexto.organizacionId,
        tipoEvento,
        severidad,
        titulo,
        motivo?.trim() || `Transición de gasto a ${nuevoEstado}: ${gastoActualizado.descripcion}`,
        JSON.stringify({ gastoId, importe: Number(gastoActualizado.importe) }),
      ]);

      return this.mapearGasto(gastoActualizado);
    });
  }

  async contabilizarGasto(
    contexto: Partial<ContextoUsuario>,
    gastoId: string,
    cuentaFinancieraId: string,
    motivo?: string,
  ): Promise<GastoUsuarioResponseDto> {
    return await this.transaccional.ejecutarEnTransaccion(contexto, async (cliente) => {
      // 1. Obtener gasto aprobado
      const gasto = await this.obtenerGastoPorIdInterno(cliente, contexto.organizacionId!, gastoId);
      if (gasto.estado !== 'aprobado') {
        throw new BadRequestException('Solo se pueden contabilizar gastos que hayan sido previamente aprobados');
      }

      // 2. Obtener la categoría financiera vinculada o buscar una por defecto
      let categoriaFinancieraId: string | null = null;
      const resCatGasto = await cliente.query(
        `SELECT categoria_financiera_id FROM operacion.categorias_gastos WHERE id = $1 AND organizacion_id = $2`,
        [gasto.categoriaId, contexto.organizacionId],
      );
      if (resCatGasto.rows.length > 0 && resCatGasto.rows[0].categoria_financiera_id) {
        categoriaFinancieraId = resCatGasto.rows[0].categoria_financiera_id;
      } else {
        const resCatFin = await cliente.query(
          `SELECT id FROM operacion.categorias_financieras WHERE organizacion_id = $1 AND tipo = 'egreso' LIMIT 1`,
          [contexto.organizacionId],
        );
        if (resCatFin.rows.length > 0) {
          categoriaFinancieraId = resCatFin.rows[0].id;
        } else {
          const resNuevaCat = await cliente.query(
            `INSERT INTO operacion.categorias_financieras (organizacion_id, nombre, tipo, usuario_creacion_id)
             VALUES ($1, 'Rendición de Gastos de Personal', 'egreso', $2)
             RETURNING id`,
            [contexto.organizacionId, contexto.usuarioId],
          );
          categoriaFinancieraId = resNuevaCat.rows[0].id;
        }
      }

      // 3. Crear movimiento financiero de egreso vinculado
      const glosa = `Rendición Gasto Personal - ${gasto.descripcion}`;

      const sqlMov = `
        INSERT INTO operacion.movimientos_financieros (
          organizacion_id, cuenta_id, categoria_id, tipo,
          importe, moneda, fecha_movimiento, descripcion,
          estado_facturacion, clave_idempotencia, estado, usuario_creacion_id
        ) VALUES ($1, $2, $3, 'egreso', $4, 'PEN', $5, $6, 'no_facturado', gen_random_uuid(), 'contabilizado', $7)
        RETURNING id
      `;
      const resMov = await cliente.query(sqlMov, [
        contexto.organizacionId,
        cuentaFinancieraId,
        categoriaFinancieraId,
        gasto.importe,
        gasto.fechaGasto,
        glosa,
        contexto.usuarioId,
      ]);
      const movimientoFinancieroId = resMov.rows[0].id;

      // 4. Actualizar estado del gasto a 'contabilizado' asociando movimiento_financiero_id
      const sqlActualizar = `
        UPDATE operacion.gastos_usuarios
        SET estado = 'contabilizado',
            movimiento_financiero_id = $1
        WHERE organizacion_id = $2 AND id = $3
        RETURNING *
      `;
      const resGastoActualizado = await cliente.query(sqlActualizar, [
        movimientoFinancieroId,
        contexto.organizacionId,
        gastoId,
      ]);

      // 5. Registrar decisión inmutable
      const sqlDecision = `
        INSERT INTO operacion.decisiones_gastos (
          organizacion_id, gasto_id, decision, motivo, usuario_creacion_id
        ) VALUES ($1, $2, 'contabilizado', $3, $4)
      `;
      await cliente.query(sqlDecision, [
        contexto.organizacionId,
        gastoId,
        motivo?.trim() || `Contabilizado y desembolsado desde cuenta ID ${cuentaFinancieraId}`,
        contexto.usuarioId,
      ]);

      // 6. Emitir evento Outbox
      const tituloCont = `Gasto contabilizado y desembolsado (S/. ${Number(gasto.importe).toFixed(2)})`;
      const sqlOutboxCont = `
        INSERT INTO operacion.eventos_pendientes_notificacion (
          organizacion_id, tipo_evento, modulo, severidad, titulo, mensaje, entidad_tipo, entidad_clave, ruta_destino
        ) VALUES ($1, 'gasto_contabilizado', 'M01', 'informativa', $2, $3, 'gasto_usuario', $4, '/gastos-usuarios')
      `;
      await cliente.query(sqlOutboxCont, [
        contexto.organizacionId,
        tituloCont,
        `Gasto de personal contabilizado contra cuenta financiera ID ${cuentaFinancieraId}`,
        JSON.stringify({ gastoId, movimientoFinancieroId, importe: Number(gasto.importe) }),
      ]);

      return this.mapearGasto(resGastoActualizado.rows[0]);
    });
  }

  // ==========================================
  // 3. CONSULTAS Y RESÚMENES
  // ==========================================
  async listarGastos(
    contexto: Partial<ContextoUsuario>,
    filtros: FiltroGastosDto,
  ): Promise<GastoUsuarioResponseDto[]> {
    return await this.transaccional.ejecutarConsultaSegura(contexto, async (cliente) => {
      const condiciones: string[] = ['gu.organizacion_id = $1'];
      const params: any[] = [contexto.organizacionId];
      let idx = 2;

      if (filtros.estado) {
        condiciones.push(`gu.estado = $${idx++}`);
        params.push(filtros.estado);
      }
      if (filtros.usuarioId) {
        condiciones.push(`gu.usuario_id = $${idx++}`);
        params.push(filtros.usuarioId);
      }
      if (filtros.categoriaId) {
        condiciones.push(`gu.categoria_id = $${idx++}`);
        params.push(filtros.categoriaId);
      }
      if (filtros.fechaInicio) {
        condiciones.push(`gu.fecha_gasto >= $${idx++}`);
        params.push(filtros.fechaInicio);
      }
      if (filtros.fechaFin) {
        condiciones.push(`gu.fecha_gasto <= $${idx++}`);
        params.push(filtros.fechaFin);
      }

      const limite = Math.min(filtros.limite || 50, 100);
      const offset = filtros.desplazamiento || 0;

      const sql = `
        SELECT gu.*,
               cg.nombre AS categoria_nombre,
               u.nombre_completo AS usuario_nombre,
               u.correo AS usuario_correo,
               cf.nombre AS cuenta_financiera_nombre,
               mf.id AS movimiento_id
        FROM operacion.gastos_usuarios gu
        LEFT JOIN operacion.categorias_gastos cg ON cg.id = gu.categoria_id AND cg.organizacion_id = gu.organizacion_id
        LEFT JOIN seguridad.usuarios u ON u.id = gu.usuario_id
        LEFT JOIN operacion.movimientos_financieros mf ON mf.id = gu.movimiento_financiero_id AND mf.organizacion_id = gu.organizacion_id
        LEFT JOIN operacion.cuentas_financieras cf ON cf.id = mf.cuenta_id AND cf.organizacion_id = gu.organizacion_id
        WHERE ${condiciones.join(' AND ')}
        ORDER BY gu.fecha_creacion DESC
        LIMIT $${idx++} OFFSET $${idx++}
      `;
      params.push(limite, offset);

      const res = await cliente.query(sql, params);
      return res.rows.map((r) => this.mapearGasto(r));
    });
  }

  async obtenerGastoPorId(
    contexto: Partial<ContextoUsuario>,
    gastoId: string,
  ): Promise<GastoUsuarioResponseDto> {
    return await this.transaccional.ejecutarConsultaSegura(contexto, async (cliente) => {
      const gasto = await this.obtenerGastoPorIdInterno(cliente, contexto.organizacionId!, gastoId);
      const sqlDecisiones = `
        SELECT dg.*, u.nombre_completo AS usuario_creacion_nombre
        FROM operacion.decisiones_gastos dg
        LEFT JOIN seguridad.usuarios u ON u.id = dg.usuario_creacion_id
        WHERE dg.organizacion_id = $1 AND dg.gasto_id = $2
        ORDER BY dg.fecha_creacion ASC
      `;
      const resDec = await cliente.query(sqlDecisiones, [contexto.organizacionId, gastoId]);
      gasto.decisiones = resDec.rows.map((d) => ({
        id: d.id,
        organizacionId: d.organizacion_id,
        gastoId: d.gasto_id,
        decision: d.decision,
        motivo: d.motivo,
        fechaCreacion: d.fecha_creacion,
        usuarioCreacionId: d.usuario_creacion_id,
        usuarioCreacionNombre: d.usuario_creacion_nombre,
        versionFila: Number(d.version_fila),
      }));
      return gasto;
    });
  }

  async obtenerResumen(contexto: Partial<ContextoUsuario>): Promise<ResumenGastosResponseDto> {
    return await this.transaccional.ejecutarConsultaSegura(contexto, async (cliente) => {
      const sql = `
        SELECT
          COUNT(*) FILTER (WHERE estado = 'borrador') AS total_borrador,
          COUNT(*) FILTER (WHERE estado = 'enviado') AS total_enviado,
          COUNT(*) FILTER (WHERE estado = 'aprobado') AS total_aprobado,
          COUNT(*) FILTER (WHERE estado = 'rechazado') AS total_rechazado,
          COUNT(*) FILTER (WHERE estado = 'contabilizado') AS total_contabilizado,
          COALESCE(SUM(importe) FILTER (WHERE estado = 'aprobado'), 0) AS monto_total_aprobado,
          COALESCE(SUM(importe) FILTER (WHERE estado = 'contabilizado'), 0) AS monto_total_contabilizado
        FROM operacion.gastos_usuarios
        WHERE organizacion_id = $1
      `;
      const res = await cliente.query(sql, [contexto.organizacionId]);
      const r = res.rows[0];
      return {
        totalBorrador: Number(r.total_borrador || 0),
        totalEnviado: Number(r.total_enviado || 0),
        totalAprobado: Number(r.total_aprobado || 0),
        totalRechazado: Number(r.total_rechazado || 0),
        totalContabilizado: Number(r.total_contabilizado || 0),
        montoTotalAprobado: Number(r.monto_total_aprobado || 0),
        montoTotalContabilizado: Number(r.monto_total_contabilizado || 0),
      };
    });
  }

  private async obtenerGastoPorIdInterno(
    cliente: PoolClient,
    organizacionId: string,
    gastoId: string,
  ): Promise<GastoUsuarioResponseDto> {
    const sql = `
      SELECT gu.*,
             cg.nombre AS categoria_nombre,
             u.nombre_completo AS usuario_nombre,
             u.correo AS usuario_correo,
             cf.nombre AS cuenta_financiera_nombre,
             mf.id AS movimiento_id
      FROM operacion.gastos_usuarios gu
      LEFT JOIN operacion.categorias_gastos cg ON cg.id = gu.categoria_id AND cg.organizacion_id = gu.organizacion_id
      LEFT JOIN seguridad.usuarios u ON u.id = gu.usuario_id
      LEFT JOIN operacion.movimientos_financieros mf ON mf.id = gu.movimiento_financiero_id AND mf.organizacion_id = gu.organizacion_id
      LEFT JOIN operacion.cuentas_financieras cf ON cf.id = mf.cuenta_id AND cf.organizacion_id = gu.organizacion_id
      WHERE gu.organizacion_id = $1 AND gu.id = $2
    `;
    const res = await cliente.query(sql, [organizacionId, gastoId]);
    if (res.rowCount === 0) {
      throw new NotFoundException(`Gasto ${gastoId} no encontrado`);
    }
    return this.mapearGasto(res.rows[0]);
  }

  private mapearGasto(r: any): GastoUsuarioResponseDto {
    return {
      id: r.id,
      organizacionId: r.organizacion_id,
      usuarioId: r.usuario_id,
      usuarioNombre: r.usuario_nombre,
      usuarioCorreo: r.usuario_correo,
      categoriaId: r.categoria_id,
      categoriaNombre: r.categoria_nombre,
      fechaGasto: r.fecha_gasto ? new Date(r.fecha_gasto).toISOString().split('T')[0] : r.fecha_gasto,
      importe: Number(r.importe),
      descripcion: r.descripcion,
      comprobanteDocumentoId: r.comprobante_documento_id,
      estado: r.estado,
      movimientoFinancieroId: r.movimiento_financiero_id,
      cuentaFinancieraNombre: r.cuenta_financiera_nombre,
      fechaCreacion: r.fecha_creacion,
      usuarioCreacionId: r.usuario_creacion_id,
      versionFila: Number(r.version_fila),
    };
  }
}
