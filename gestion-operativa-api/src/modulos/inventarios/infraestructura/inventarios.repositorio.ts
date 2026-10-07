import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { ContextoTransaccionalService } from '@infraestructura/base-datos/contexto-transaccional.service';
import { ContextoUsuario, UUID } from '@compartido/tipos/comunes';
import {
  CrearCategoriaDto,
  CategoriaResponseDto,
  CrearUnidadMedidaDto,
  UnidadMedidaResponseDto,
  CrearPropietarioDto,
  PropietarioResponseDto,
  CrearProductoDto,
  ActualizarProductoDto,
  ProductoResponseDto,
  CrearPartidaDto,
  PartidaResponseDto,
  RegistrarMovimientoDto,
  MovimientoResponseDto,
  AsientoResponseDto,
  RegistrarBloqueoDto,
  LiberarBloqueoDto,
  BloqueoResponseDto,
  DisponibilidadInventarioDto,
} from '../presentacion/dtos/inventario.dtos';

@Injectable()
export class InventariosRepositorio {
  constructor(private readonly transaccional: ContextoTransaccionalService) {}

  // ==========================================
  // 1. CATEGORÍAS DE PRODUCTOS
  // ==========================================
  async listarCategorias(contexto: Partial<ContextoUsuario>): Promise<CategoriaResponseDto[]> {
    return await this.transaccional.ejecutarConsultaSegura(contexto, async (cliente) => {
      const sql = `
        SELECT id, nombre, fecha_creacion as "fechaCreacion", version_fila as "versionFila"
        FROM operacion.categorias_productos
        WHERE organizacion_id = $1
        ORDER BY nombre ASC
      `;
      const res = await cliente.query(sql, [contexto.organizacionId]);
      return res.rows;
    });
  }

  async crearCategoria(
    contexto: Partial<ContextoUsuario>,
    dto: CrearCategoriaDto,
  ): Promise<CategoriaResponseDto> {
    return await this.transaccional.ejecutarEnTransaccion(contexto, async (cliente) => {
      const sql = `
        INSERT INTO operacion.categorias_productos (organizacion_id, nombre, usuario_creacion_id)
        VALUES ($1, $2, $3)
        RETURNING id, nombre, fecha_creacion as "fechaCreacion", version_fila as "versionFila"
      `;
      const res = await cliente.query(sql, [contexto.organizacionId, dto.nombre.trim(), contexto.usuarioId]);
      return res.rows[0];
    });
  }

  // ==========================================
  // 2. UNIDADES DE MEDIDA
  // ==========================================
  async listarUnidadesMedida(contexto: Partial<ContextoUsuario>): Promise<UnidadMedidaResponseDto[]> {
    return await this.transaccional.ejecutarConsultaSegura(contexto, async (cliente) => {
      const sql = `
        SELECT id, codigo, nombre, decimales_permitidos as "decimalesPermitidos",
               fecha_creacion as "fechaCreacion", version_fila as "versionFila"
        FROM operacion.unidades_medida
        WHERE organizacion_id = $1
        ORDER BY nombre ASC
      `;
      const res = await cliente.query(sql, [contexto.organizacionId]);
      return res.rows;
    });
  }

  async crearUnidadMedida(
    contexto: Partial<ContextoUsuario>,
    dto: CrearUnidadMedidaDto,
  ): Promise<UnidadMedidaResponseDto> {
    return await this.transaccional.ejecutarEnTransaccion(contexto, async (cliente) => {
      const sql = `
        INSERT INTO operacion.unidades_medida (organizacion_id, codigo, nombre, decimales_permitidos, usuario_creacion_id)
        VALUES ($1, $2, $3, $4, $5)
        RETURNING id, codigo, nombre, decimales_permitidos as "decimalesPermitidos",
                  fecha_creacion as "fechaCreacion", version_fila as "versionFila"
      `;
      const res = await cliente.query(sql, [
        contexto.organizacionId,
        dto.codigo.trim().toUpperCase(),
        dto.nombre.trim(),
        dto.decimalesPermitidos,
        contexto.usuarioId,
      ]);
      return res.rows[0];
    });
  }

  // ==========================================
  // 3. PROPIETARIOS DE MERCANCÍA
  // ==========================================
  async listarPropietarios(contexto: Partial<ContextoUsuario>): Promise<PropietarioResponseDto[]> {
    return await this.transaccional.ejecutarConsultaSegura(contexto, async (cliente) => {
      const sql = `
        SELECT id, nombre, tipo_documento as "tipoDocumento", numero_documento as "numeroDocumento",
               fecha_creacion as "fechaCreacion", version_fila as "versionFila"
        FROM operacion.propietarios_mercancia
        WHERE organizacion_id = $1
        ORDER BY nombre ASC
      `;
      const res = await cliente.query(sql, [contexto.organizacionId]);
      return res.rows;
    });
  }

  async crearPropietario(
    contexto: Partial<ContextoUsuario>,
    dto: CrearPropietarioDto,
  ): Promise<PropietarioResponseDto> {
    return await this.transaccional.ejecutarEnTransaccion(contexto, async (cliente) => {
      const sql = `
        INSERT INTO operacion.propietarios_mercancia (organizacion_id, nombre, tipo_documento, numero_documento, usuario_creacion_id)
        VALUES ($1, $2, $3, $4, $5)
        RETURNING id, nombre, tipo_documento as "tipoDocumento", numero_documento as "numeroDocumento",
                  fecha_creacion as "fechaCreacion", version_fila as "versionFila"
      `;
      const res = await cliente.query(sql, [
        contexto.organizacionId,
        dto.nombre.trim(),
        dto.tipoDocumento?.trim() || null,
        dto.numeroDocumento?.trim() || null,
        contexto.usuarioId,
      ]);
      return res.rows[0];
    });
  }

  // ==========================================
  // 4. PRODUCTOS
  // ==========================================
  async listarProductos(contexto: Partial<ContextoUsuario>): Promise<ProductoResponseDto[]> {
    return await this.transaccional.ejecutarConsultaSegura(contexto, async (cliente) => {
      const sql = `
        SELECT p.id, p.codigo_producto as "codigoProducto", p.nombre,
               p.categoria_id as "categoriaId", c.nombre as "categoriaNombre",
               p.unidad_medida_id as "unidadMedidaId", u.codigo as "unidadMedidaCodigo",
               u.nombre as "unidadMedidaNombre", u.decimales_permitidos as "decimalesPermitidos",
               p.peso_unitario_kg as "pesoUnitarioKg", p.volumen_unitario_m3 as "volumenUnitarioM3",
               p.requiere_lote as "requiereLote", p.requiere_serie as "requiereSerie",
               p.esta_activo as "estaActivo", p.fecha_creacion as "fechaCreacion",
               p.version_fila as "versionFila"
        FROM operacion.productos p
        LEFT JOIN operacion.categorias_productos c ON (c.organizacion_id, c.id) = (p.organizacion_id, p.categoria_id)
        JOIN operacion.unidades_medida u ON (u.organizacion_id, u.id) = (p.organizacion_id, p.unidad_medida_id)
        WHERE p.organizacion_id = $1
        ORDER BY p.codigo_producto ASC
      `;
      const res = await cliente.query(sql, [contexto.organizacionId]);
      return res.rows;
    });
  }

  async obtenerProductoPorId(contexto: Partial<ContextoUsuario>, productoId: UUID): Promise<ProductoResponseDto | null> {
    return await this.transaccional.ejecutarConsultaSegura(contexto, async (cliente) => {
      const sql = `
        SELECT p.id, p.codigo_producto as "codigoProducto", p.nombre,
               p.categoria_id as "categoriaId", c.nombre as "categoriaNombre",
               p.unidad_medida_id as "unidadMedidaId", u.codigo as "unidadMedidaCodigo",
               u.nombre as "unidadMedidaNombre", u.decimales_permitidos as "decimalesPermitidos",
               p.peso_unitario_kg as "pesoUnitarioKg", p.volumen_unitario_m3 as "volumenUnitarioM3",
               p.requiere_lote as "requiereLote", p.requiere_serie as "requiereSerie",
               p.esta_activo as "estaActivo", p.fecha_creacion as "fechaCreacion",
               p.version_fila as "versionFila"
        FROM operacion.productos p
        LEFT JOIN operacion.categorias_productos c ON (c.organizacion_id, c.id) = (p.organizacion_id, p.categoria_id)
        JOIN operacion.unidades_medida u ON (u.organizacion_id, u.id) = (p.organizacion_id, p.unidad_medida_id)
        WHERE p.organizacion_id = $1 AND p.id = $2
      `;
      const res = await cliente.query(sql, [contexto.organizacionId, productoId]);
      return res.rows[0] || null;
    });
  }

  async crearProducto(
    contexto: Partial<ContextoUsuario>,
    dto: CrearProductoDto,
  ): Promise<ProductoResponseDto> {
    return await this.transaccional.ejecutarEnTransaccion(contexto, async (cliente) => {
      const sql = `
        INSERT INTO operacion.productos (
          organizacion_id, codigo_producto, nombre, categoria_id, unidad_medida_id,
          peso_unitario_kg, volumen_unitario_m3, requiere_lote, requiere_serie, usuario_creacion_id
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
        RETURNING id
      `;
      const res = await cliente.query(sql, [
        contexto.organizacionId,
        dto.codigoProducto.trim().toUpperCase(),
        dto.nombre.trim(),
        dto.categoriaId || null,
        dto.unidadMedidaId,
        dto.pesoUnitarioKg || null,
        dto.volumenUnitarioM3 || null,
        !!dto.requiereLote,
        !!dto.requiereSerie,
        contexto.usuarioId,
      ]);
      const id = res.rows[0].id;

      const sqlSel = `
        SELECT p.id, p.codigo_producto as "codigoProducto", p.nombre,
               p.categoria_id as "categoriaId", c.nombre as "categoriaNombre",
               p.unidad_medida_id as "unidadMedidaId", u.codigo as "unidadMedidaCodigo",
               u.nombre as "unidadMedidaNombre", u.decimales_permitidos as "decimalesPermitidos",
               p.peso_unitario_kg as "pesoUnitarioKg", p.volumen_unitario_m3 as "volumenUnitarioM3",
               p.requiere_lote as "requiereLote", p.requiere_serie as "requiereSerie",
               p.esta_activo as "estaActivo", p.fecha_creacion as "fechaCreacion",
               p.version_fila as "versionFila"
        FROM operacion.productos p
        LEFT JOIN operacion.categorias_productos c ON (c.organizacion_id, c.id) = (p.organizacion_id, p.categoria_id)
        JOIN operacion.unidades_medida u ON (u.organizacion_id, u.id) = (p.organizacion_id, p.unidad_medida_id)
        WHERE p.organizacion_id = $1 AND p.id = $2
      `;
      const resSel = await cliente.query(sqlSel, [contexto.organizacionId, id]);
      return resSel.rows[0];
    });
  }

  async actualizarProducto(
    contexto: Partial<ContextoUsuario>,
    productoId: UUID,
    dto: ActualizarProductoDto,
  ): Promise<ProductoResponseDto> {
    return await this.transaccional.ejecutarEnTransaccion(contexto, async (cliente) => {
      const campos: string[] = [];
      const valores: any[] = [contexto.organizacionId, productoId];
      let idx = 3;

      if (dto.nombre !== undefined) {
        campos.push(`nombre = $${idx++}`);
        valores.push(dto.nombre.trim());
      }
      if (dto.categoriaId !== undefined) {
        campos.push(`categoria_id = $${idx++}`);
        valores.push(dto.categoriaId || null);
      }
      if (dto.unidadMedidaId !== undefined) {
        campos.push(`unidad_medida_id = $${idx++}`);
        valores.push(dto.unidadMedidaId);
      }
      if (dto.pesoUnitarioKg !== undefined) {
        campos.push(`peso_unitario_kg = $${idx++}`);
        valores.push(dto.pesoUnitarioKg || null);
      }
      if (dto.volumenUnitarioM3 !== undefined) {
        campos.push(`volumen_unitario_m3 = $${idx++}`);
        valores.push(dto.volumenUnitarioM3 || null);
      }
      if (dto.requiereLote !== undefined) {
        campos.push(`requiere_lote = $${idx++}`);
        valores.push(dto.requiereLote);
      }
      if (dto.requiereSerie !== undefined) {
        campos.push(`requiere_serie = $${idx++}`);
        valores.push(dto.requiereSerie);
      }
      if (dto.estaActivo !== undefined) {
        campos.push(`esta_activo = $${idx++}`);
        valores.push(dto.estaActivo);
      }

      if (campos.length > 0) {
        await cliente.query(
          `UPDATE operacion.productos SET ${campos.join(', ')} WHERE organizacion_id = $1 AND id = $2`,
          valores,
        );
      }

      const sqlSel = `
        SELECT p.id, p.codigo_producto as "codigoProducto", p.nombre,
               p.categoria_id as "categoriaId", c.nombre as "categoriaNombre",
               p.unidad_medida_id as "unidadMedidaId", u.codigo as "unidadMedidaCodigo",
               u.nombre as "unidadMedidaNombre", u.decimales_permitidos as "decimalesPermitidos",
               p.peso_unitario_kg as "pesoUnitarioKg", p.volumen_unitario_m3 as "volumenUnitarioM3",
               p.requiere_lote as "requiereLote", p.requiere_serie as "requiereSerie",
               p.esta_activo as "estaActivo", p.fecha_creacion as "fechaCreacion",
               p.version_fila as "versionFila"
        FROM operacion.productos p
        LEFT JOIN operacion.categorias_productos c ON (c.organizacion_id, c.id) = (p.organizacion_id, p.categoria_id)
        JOIN operacion.unidades_medida u ON (u.organizacion_id, u.id) = (p.organizacion_id, p.unidad_medida_id)
        WHERE p.organizacion_id = $1 AND p.id = $2
      `;
      const resSel = await cliente.query(sqlSel, [contexto.organizacionId, productoId]);
      if (resSel.rows.length === 0) throw new NotFoundException('Producto no encontrado');
      return resSel.rows[0];
    });
  }

  // ==========================================
  // 5. PARTIDAS DE MERCANCÍA
  // ==========================================
  async listarPartidas(contexto: Partial<ContextoUsuario>, productoId?: UUID): Promise<PartidaResponseDto[]> {
    return await this.transaccional.ejecutarConsultaSegura(contexto, async (cliente) => {
      const params: any[] = [contexto.organizacionId];
      let query = `
        SELECT pt.id, pt.producto_id as "productoId", pr.codigo_producto as "codigoProducto", pr.nombre as "nombreProducto",
               pt.propietario_id as "propietarioId", prop.nombre as "nombrePropietario",
               pt.numero_lote as "numeroLote", pt.numero_serie as "numeroSerie",
               pt.fecha_vencimiento as "fechaVencimiento", pt.fecha_creacion as "fechaCreacion",
               pt.version_fila as "versionFila"
        FROM operacion.partidas_mercancia pt
        JOIN operacion.productos pr ON (pr.organizacion_id, pr.id) = (pt.organizacion_id, pt.producto_id)
        LEFT JOIN operacion.propietarios_mercancia prop ON (prop.organizacion_id, prop.id) = (pt.organizacion_id, pt.propietario_id)
        WHERE pt.organizacion_id = $1
      `;
      if (productoId) {
        params.push(productoId);
        query += ` AND pt.producto_id = $2`;
      }
      query += ` ORDER BY pt.fecha_creacion DESC`;

      const res = await cliente.query(query, params);
      return res.rows;
    });
  }

  async obtenerPartidaPorId(contexto: Partial<ContextoUsuario>, partidaId: UUID): Promise<PartidaResponseDto | null> {
    return await this.transaccional.ejecutarConsultaSegura(contexto, async (cliente) => {
      const sql = `
        SELECT pt.id, pt.producto_id as "productoId", pr.codigo_producto as "codigoProducto", pr.nombre as "nombreProducto",
               pt.propietario_id as "propietarioId", prop.nombre as "nombrePropietario",
               pt.numero_lote as "numeroLote", pt.numero_serie as "numeroSerie",
               pt.fecha_vencimiento as "fechaVencimiento", pt.fecha_creacion as "fechaCreacion",
               pt.version_fila as "versionFila"
        FROM operacion.partidas_mercancia pt
        JOIN operacion.productos pr ON (pr.organizacion_id, pr.id) = (pt.organizacion_id, pt.producto_id)
        LEFT JOIN operacion.propietarios_mercancia prop ON (prop.organizacion_id, prop.id) = (pt.organizacion_id, pt.propietario_id)
        WHERE pt.organizacion_id = $1 AND pt.id = $2
      `;
      const res = await cliente.query(sql, [contexto.organizacionId, partidaId]);
      return res.rows[0] || null;
    });
  }

  async crearPartida(
    contexto: Partial<ContextoUsuario>,
    dto: CrearPartidaDto,
  ): Promise<PartidaResponseDto> {
    return await this.transaccional.ejecutarEnTransaccion(contexto, async (cliente) => {
      const sql = `
        INSERT INTO operacion.partidas_mercancia (
          organizacion_id, producto_id, propietario_id, numero_lote, numero_serie,
          fecha_vencimiento, usuario_creacion_id
        ) VALUES ($1, $2, $3, $4, $5, $6, $7)
        RETURNING id
      `;
      const res = await cliente.query(sql, [
        contexto.organizacionId,
        dto.productoId,
        dto.propietarioId || null,
        dto.numeroLote?.trim() || null,
        dto.numeroSerie?.trim() || null,
        dto.fechaVencimiento || null,
        contexto.usuarioId,
      ]);
      const id = res.rows[0].id;

      const sqlSel = `
        SELECT pt.id, pt.producto_id as "productoId", pr.codigo_producto as "codigoProducto", pr.nombre as "nombreProducto",
               pt.propietario_id as "propietarioId", prop.nombre as "nombrePropietario",
               pt.numero_lote as "numeroLote", pt.numero_serie as "numeroSerie",
               pt.fecha_vencimiento as "fechaVencimiento", pt.fecha_creacion as "fechaCreacion",
               pt.version_fila as "versionFila"
        FROM operacion.partidas_mercancia pt
        JOIN operacion.productos pr ON (pr.organizacion_id, pr.id) = (pt.organizacion_id, pt.producto_id)
        LEFT JOIN operacion.propietarios_mercancia prop ON (prop.organizacion_id, prop.id) = (pt.organizacion_id, pt.propietario_id)
        WHERE pt.organizacion_id = $1 AND pt.id = $2
      `;
      const resSel = await cliente.query(sqlSel, [contexto.organizacionId, id]);
      return resSel.rows[0];
    });
  }

  // ==========================================
  // 6. MOVIMIENTOS Y ASIENTOS (KARDEX)
  // ==========================================
  async registrarMovimiento(
    contexto: Partial<ContextoUsuario>,
    dto: RegistrarMovimientoDto,
  ): Promise<UUID> {
    return await this.transaccional.ejecutarEnTransaccion(contexto, async (cliente) => {
      const sql = `
        SELECT operacion.registrar_movimiento_inventario(
          $1::uuid, $2::text, $3::uuid, $4::numeric, $5::uuid, $6::uuid, $7::text, $8::uuid, $9::uuid
        ) AS id
      `;
      const res = await cliente.query(sql, [
        contexto.organizacionId,
        dto.tipo,
        dto.partidaMercanciaId,
        dto.cantidad,
        dto.ubicacionOrigenId || null,
        dto.ubicacionDestinoId || null,
        dto.motivo.trim(),
        dto.claveIdempotencia,
        dto.documentoId || null,
      ]);
      return res.rows[0].id;
    });
  }

  async listarMovimientos(
    contexto: Partial<ContextoUsuario>,
    filtros?: { tipo?: string; fechaInicio?: string; fechaFin?: string },
  ): Promise<MovimientoResponseDto[]> {
    return await this.transaccional.ejecutarConsultaSegura(contexto, async (cliente) => {
      const params: any[] = [contexto.organizacionId];
      let query = `
        SELECT m.id, m.tipo, m.fecha_operacion as "fechaOperacion", m.clave_idempotencia as "claveIdempotencia",
               m.motivo, m.referencia, m.documento_id as "documentoId", m.fecha_creacion as "fechaCreacion",
               m.usuario_creacion_id as "usuarioCreacionId", u.nombre_completo as "usuarioCreacionNombre",
               m.version_fila as "versionFila"
        FROM operacion.movimientos_inventario m
        JOIN seguridad.usuarios u ON u.id = m.usuario_creacion_id
        WHERE m.organizacion_id = $1
      `;

      if (filtros?.tipo) {
        params.push(filtros.tipo);
        query += ` AND m.tipo = $${params.length}`;
      }
      if (filtros?.fechaInicio) {
        params.push(filtros.fechaInicio);
        query += ` AND m.fecha_operacion >= $${params.length}::timestamptz`;
      }
      if (filtros?.fechaFin) {
        params.push(filtros.fechaFin);
        query += ` AND m.fecha_operacion <= $${params.length}::timestamptz`;
      }

      query += ` ORDER BY m.fecha_operacion DESC, m.fecha_creacion DESC LIMIT 200`;

      const res = await cliente.query(query, params);
      return res.rows;
    });
  }

  async obtenerMovimientoDetalle(
    contexto: Partial<ContextoUsuario>,
    movimientoId: UUID,
  ): Promise<MovimientoResponseDto | null> {
    return await this.transaccional.ejecutarConsultaSegura(contexto, async (cliente) => {
      const resMov = await cliente.query(
        `SELECT m.id, m.tipo, m.fecha_operacion as "fechaOperacion", m.clave_idempotencia as "claveIdempotencia",
                m.motivo, m.referencia, m.documento_id as "documentoId", m.fecha_creacion as "fechaCreacion",
                m.usuario_creacion_id as "usuarioCreacionId", u.nombre_completo as "usuarioCreacionNombre",
                m.version_fila as "versionFila"
         FROM operacion.movimientos_inventario m
         JOIN seguridad.usuarios u ON u.id = m.usuario_creacion_id
         WHERE m.organizacion_id = $1 AND m.id = $2`,
        [contexto.organizacionId, movimientoId],
      );

      if (resMov.rows.length === 0) return null;
      const movimiento = resMov.rows[0];

      const resAsientos = await cliente.query(
        `SELECT a.id, a.movimiento_id as "movimientoId", a.partida_mercancia_id as "partidaMercanciaId",
                pr.codigo_producto as "codigoProducto", pr.nombre as "nombreProducto",
                a.ubicacion_id as "ubicacionId", ub.codigo as "codigoUbicacion",
                alm.nombre as "almacenNombre", a.cantidad, a.fecha_creacion as "fechaCreacion",
                a.version_fila as "versionFila"
         FROM operacion.asientos_inventario a
         JOIN operacion.partidas_mercancia pt ON (pt.organizacion_id, pt.id) = (a.organizacion_id, a.partida_mercancia_id)
         JOIN operacion.productos pr ON (pr.organizacion_id, pr.id) = (pt.organizacion_id, pt.producto_id)
         JOIN operacion.ubicaciones ub ON (ub.organizacion_id, ub.id) = (a.organizacion_id, a.ubicacion_id)
         JOIN operacion.almacenes alm ON (alm.organizacion_id, alm.id) = (ub.organizacion_id, ub.almacen_id)
         WHERE a.organizacion_id = $1 AND a.movimiento_id = $2
         ORDER BY a.fecha_creacion ASC`,
        [contexto.organizacionId, movimientoId],
      );

      movimiento.asientos = resAsientos.rows;
      return movimiento;
    });
  }

  // ==========================================
  // 7. BLOQUEOS Y RETENCIONES DE INVENTARIO
  // ==========================================
  async registrarBloqueo(
    contexto: Partial<ContextoUsuario>,
    dto: RegistrarBloqueoDto,
  ): Promise<UUID> {
    return await this.transaccional.ejecutarEnTransaccion(contexto, async (cliente) => {
      const sql = `
        SELECT operacion.registrar_bloqueo_inventario(
          $1::uuid, $2::uuid, $3::uuid, $4::numeric, $5::text
        ) AS id
      `;
      const res = await cliente.query(sql, [
        contexto.organizacionId,
        dto.partidaMercanciaId,
        dto.ubicacionId,
        dto.cantidad,
        dto.motivo.trim(),
      ]);
      return res.rows[0].id;
    });
  }

  async liberarBloqueo(
    contexto: Partial<ContextoUsuario>,
    bloqueoId: UUID,
    dto: LiberarBloqueoDto,
  ): Promise<void> {
    await this.transaccional.ejecutarEnTransaccion(contexto, async (cliente) => {
      await cliente.query(
        `SELECT operacion.liberar_bloqueo_inventario($1::uuid, $2::uuid, $3::text)`,
        [contexto.organizacionId, bloqueoId, dto.motivoLiberacion.trim()],
      );
    });
  }

  async listarBloqueos(
    contexto: Partial<ContextoUsuario>,
    soloActivos = false,
  ): Promise<BloqueoResponseDto[]> {
    return await this.transaccional.ejecutarConsultaSegura(contexto, async (cliente) => {
      const params: any[] = [contexto.organizacionId];
      let query = `
        SELECT b.id, b.partida_mercancia_id as "partidaMercanciaId",
               pr.id as "productoId", pr.codigo_producto as "codigoProducto", pr.nombre as "nombreProducto",
               b.ubicacion_id as "ubicacionId", ub.codigo as "codigoUbicacion",
               alm.id as "almacenId", alm.nombre as "almacenNombre",
               b.cantidad, b.motivo, b.fecha_liberacion as "fechaLiberacion",
               b.usuario_liberacion_id as "usuarioLiberacionId", ul.nombre_completo as "usuarioLiberacionNombre",
               b.motivo_liberacion as "motivoLiberacion", b.fecha_creacion as "fechaCreacion",
               b.usuario_creacion_id as "usuarioCreacionId", uc.nombre_completo as "usuarioCreacionNombre",
               b.version_fila as "versionFila",
               (b.fecha_liberacion IS NULL) as "estaActivo"
        FROM operacion.bloqueos_inventario b
        JOIN operacion.partidas_mercancia pt ON (pt.organizacion_id, pt.id) = (b.organizacion_id, b.partida_mercancia_id)
        JOIN operacion.productos pr ON (pr.organizacion_id, pr.id) = (pt.organizacion_id, pt.producto_id)
        JOIN operacion.ubicaciones ub ON (ub.organizacion_id, ub.id) = (b.organizacion_id, b.ubicacion_id)
        JOIN operacion.almacenes alm ON (alm.organizacion_id, alm.id) = (ub.organizacion_id, ub.almacen_id)
        JOIN seguridad.usuarios uc ON uc.id = b.usuario_creacion_id
        LEFT JOIN seguridad.usuarios ul ON ul.id = b.usuario_liberacion_id
        WHERE b.organizacion_id = $1
      `;

      if (soloActivos) {
        query += ` AND b.fecha_liberacion IS NULL`;
      }

      query += ` ORDER BY b.fecha_creacion DESC LIMIT 200`;

      const res = await cliente.query(query, params);
      return res.rows;
    });
  }

  // ==========================================
  // 8. DISPONIBILIDAD Y EXISTENCIAS MULTIDIMENSIONALES
  // ==========================================
  async consultarDisponibilidad(
    contexto: Partial<ContextoUsuario>,
    filtros?: {
      almacenId?: string;
      productoId?: string;
      soloConDisponibilidad?: boolean;
    },
  ): Promise<DisponibilidadInventarioDto[]> {
    return await this.transaccional.ejecutarConsultaSegura(contexto, async (cliente) => {
      const params: any[] = [contexto.organizacionId];
      let query = `
        SELECT alm.id as "almacenId", alm.nombre as "almacenNombre",
               zn.id as "zonaId", zn.codigo as "zonaCodigo", zn.nombre as "zonaNombre",
               ub.id as "ubicacionId", ub.codigo as "ubicacionCodigo",
               disp.partida_mercancia_id as "partidaMercanciaId",
               pr.id as "productoId", pr.codigo_producto as "codigoProducto", pr.nombre as "nombreProducto",
               um.codigo as "unidadMedidaCodigo",
               prop.id as "propietarioId", prop.nombre as "propietarioNombre",
               pt.numero_lote as "numeroLote", pt.numero_serie as "numeroSerie",
               pt.fecha_vencimiento as "fechaVencimiento",
               disp.cantidad as "cantidadTotal",
               disp.cantidad_bloqueada as "cantidadBloqueada",
               disp.cantidad_disponible as "cantidadDisponible"
        FROM operacion.disponibilidad_inventario disp
        JOIN operacion.ubicaciones ub ON (ub.organizacion_id, ub.id) = (disp.organizacion_id, disp.ubicacion_id)
        JOIN operacion.zonas zn ON (zn.organizacion_id, zn.id) = (ub.organizacion_id, ub.zona_id)
        JOIN operacion.almacenes alm ON (alm.organizacion_id, alm.id) = (ub.organizacion_id, ub.almacen_id)
        JOIN operacion.partidas_mercancia pt ON (pt.organizacion_id, pt.id) = (disp.organizacion_id, disp.partida_mercancia_id)
        JOIN operacion.productos pr ON (pr.organizacion_id, pr.id) = (pt.organizacion_id, pt.producto_id)
        JOIN operacion.unidades_medida um ON (um.organizacion_id, um.id) = (pr.organizacion_id, pr.unidad_medida_id)
        LEFT JOIN operacion.propietarios_mercancia prop ON (prop.organizacion_id, prop.id) = (pt.organizacion_id, pt.propietario_id)
        WHERE disp.organizacion_id = $1
      `;

      if (filtros?.almacenId) {
        params.push(filtros.almacenId);
        query += ` AND alm.id = $${params.length}`;
      }
      if (filtros?.productoId) {
        params.push(filtros.productoId);
        query += ` AND pr.id = $${params.length}`;
      }
      if (filtros?.soloConDisponibilidad) {
        query += ` AND disp.cantidad_disponible > 0`;
      }

      query += ` ORDER BY alm.nombre ASC, ub.codigo ASC, pr.codigo_producto ASC`;

      const res = await cliente.query(query, params);
      return res.rows;
    });
  }
}
