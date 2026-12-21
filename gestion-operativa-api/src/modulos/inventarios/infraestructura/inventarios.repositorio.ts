import * as fs from 'fs';
import * as path from 'path';
import * as crypto from 'crypto';
import { Injectable, BadRequestException, NotFoundException, ConflictException } from '@nestjs/common';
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
  RegistrarIngresoDepositoDto,
  IngresoDepositoResponseDto,
  CuadranteAsignadoDto,
  ReubicarMercanciaDepositoDto,
  RegistrarSalidaDepositoDto,
  ActualizarInformacionGeneralIngresoDto,
} from '../presentacion/dtos/inventario.dtos';
import {
  AREA_MICROCELDA_M2,
  MASCARA_COMPLETA_25,
  consolidarCuadrantesPorCoordenada,
  contarBits25,
  formatearSubceldasLista,
  mascaraASubceldas,
} from '../dominio/mascara-subceldas.util';
import {
  aplicarRetiroPoligono,
  calcularMascarasPerimetroPorCelda50,
  cols50DeAncho,
  construirPoligonoAlmacen,
  encontrarGrupoParaMicrocelda,
  obtenerGruposDeduplicadosDePiso,
  obtenerMascaraZonaEnCelda50,
  rows50DeLargo,
} from '@modulos/almacenes/dominio/geometria-almacen-10cm.util';

const ES_UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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

  // ==========================================
  // 9. INGRESOS DE DEPÓSITO POR CUADRANTES (M03 V05)
  // ==========================================
  async registrarIngresoDeposito(
    contexto: Partial<ContextoUsuario>,
    dto: RegistrarIngresoDepositoDto,
  ): Promise<IngresoDepositoResponseDto> {
    return await this.transaccional.ejecutarEnTransaccion(contexto, async (cliente) => {
        // 1. Validar almacén
      const almRes = await cliente.query(
        `SELECT id, codigo, nombre, ancho_m, largo_m, vertices FROM operacion.almacenes WHERE organizacion_id = $1 AND id = $2 AND esta_activo = true`,
        [contexto.organizacionId, dto.almacenId],
      );
      if (almRes.rows.length === 0) {
        throw new BadRequestException('El almacén especificado no existe o no está activo.');
      }

      // 2. Resolver Nivel de Edificio (Piso)
      let nivelId = (dto.nivelEdificioId && ES_UUID_REGEX.test(dto.nivelEdificioId)) ? dto.nivelEdificioId : undefined;
      let pisoNum = (dto.pisoNumero && !isNaN(Number(dto.pisoNumero))) ? Number(dto.pisoNumero) : 1;

      if (!nivelId && dto.pisoNumero && typeof dto.pisoNumero === 'string' && ES_UUID_REGEX.test(dto.pisoNumero)) {
        nivelId = dto.pisoNumero;
      }
      if (!nivelId && dto.nivelEdificioId && !isNaN(Number(dto.nivelEdificioId))) {
        pisoNum = Number(dto.nivelEdificioId);
      }

      if (nivelId) {
        const nivelRes = await cliente.query(
          `SELECT id, piso_numero FROM operacion.niveles_edificio
           WHERE organizacion_id = $1 AND almacen_id = $2 AND id = $3 AND esta_activo = true`,
          [contexto.organizacionId, dto.almacenId, nivelId],
        );
        if (nivelRes.rows.length > 0) {
          pisoNum = nivelRes.rows[0].piso_numero;
        }
      } else {
        const nivelRes = await cliente.query(
          `SELECT id, piso_numero FROM operacion.niveles_edificio
           WHERE organizacion_id = $1 AND almacen_id = $2 AND piso_numero = $3 AND esta_activo = true
           LIMIT 1`,
          [contexto.organizacionId, dto.almacenId, pisoNum],
        );
        if (nivelRes.rows.length > 0) {
          nivelId = nivelRes.rows[0].id;
          pisoNum = nivelRes.rows[0].piso_numero;
        } else {
          const primerNivel = await cliente.query(
            `SELECT id, piso_numero FROM operacion.niveles_edificio
             WHERE organizacion_id = $1 AND almacen_id = $2 AND esta_activo = true
             ORDER BY piso_numero ASC LIMIT 1`,
            [contexto.organizacionId, dto.almacenId],
          );
          if (primerNivel.rows.length > 0) {
            nivelId = primerNivel.rows[0].id;
            pisoNum = primerNivel.rows[0].piso_numero;
          } else {
            // Crear nivel PB si no existe
            const nuevoNivel = await cliente.query(
              `INSERT INTO operacion.niveles_edificio (
                 organizacion_id, almacen_id, codigo, nombre, piso_numero, usuario_creacion_id
               ) VALUES ($1, $2, 'PB', 'Planta Baja', 1, $3) RETURNING id`,
              [contexto.organizacionId, dto.almacenId, contexto.usuarioId],
            );
            nivelId = nuevoNivel.rows[0].id;
            pisoNum = 1;
          }
        }
      }

      // Bloqueo compartido del almacén para impedir desactivación concurrente durante el ingreso (P34)
      const almLockRes = await cliente.query(
        `SELECT id, esta_activo FROM operacion.almacenes
         WHERE organizacion_id = $1 AND id = $2 FOR SHARE`,
        [contexto.organizacionId, dto.almacenId],
      );
      if (almLockRes.rows.length === 0 || !almLockRes.rows[0].esta_activo) {
        throw new ConflictException(
          'El almacén seleccionado no existe o se encuentra inactivo/archivado. No admite nuevos ingresos.',
        );
      }

      const soportaMascara = await this.transaccional.soportaMascaraSubceldas(cliente);
      const cuadrantesNormalizados = consolidarCuadrantesPorCoordenada(dto.cuadrantes);
      if (!soportaMascara && cuadrantesNormalizados.some((c) => c.mascaraSubceldas !== MASCARA_COMPLETA_25)) {
        throw new BadRequestException(
          'La base de datos activa opera únicamente a resolución de 50 cm (requiere migración 18 de microceldas 10 cm).',
        );
      }

      // 3. Validar obligatoriamente cuadrantes contra zona de estiba en Diseñador CAD (RN-01 a RN-06)
      const { zonaId: zonaValidadaId } = await this.validarCuadrantesEnZonaEstibaCad(
        cliente,
        contexto,
        dto.almacenId,
        pisoNum,
        nivelId,
        cuadrantesNormalizados,
      );
      const zonaId = zonaValidadaId;

      // 4. Resolver o crear Ubicación física activa en la zona
      let ubicacionId: string;
      const ubcRes = await cliente.query(
        `SELECT id FROM operacion.ubicaciones
         WHERE organizacion_id = $1 AND almacen_id = $2 AND zona_id = $3 AND esta_activo = true LIMIT 1`,
        [contexto.organizacionId, dto.almacenId, zonaId],
      );
      if (ubcRes.rows.length > 0) {
        ubicacionId = ubcRes.rows[0].id;
      } else {
        const codUbc = 'UB-' + (dto.cuadrantes[0]?.codigo || 'EST-01').slice(0, 10);
        const nuevaUbc = await cliente.query(
          `INSERT INTO operacion.ubicaciones (
             organizacion_id, almacen_id, zona_id, codigo, usuario_creacion_id
           ) VALUES ($1, $2, $3, $4, $5) RETURNING id`,
          [contexto.organizacionId, dto.almacenId, zonaId, codUbc, contexto.usuarioId],
        );
        ubicacionId = nuevaUbc.rows[0].id;
      }

      // 5. Asegurar Versión de Plano Publicada y elemento plano asociado para cumplir PostgreSQL trigger/check
      let versionPlanoId: string;
      const planoPubRes = await cliente.query(
        `SELECT id FROM operacion.versiones_planos
         WHERE organizacion_id = $1 AND almacen_id = $2 AND estado = 'publicado'
         ORDER BY numero_revision DESC LIMIT 1`,
        [contexto.organizacionId, dto.almacenId],
      );

      if (planoPubRes.rows.length > 0) {
        versionPlanoId = planoPubRes.rows[0].id;

        // Verificar si la ubicación ya existe como elemento en el plano publicado
        const elemPubRes = await cliente.query(
          `SELECT id FROM operacion.elementos_planos
           WHERE organizacion_id = $1 AND version_plano_id = $2 AND ubicacion_id = $3 LIMIT 1`,
          [contexto.organizacionId, versionPlanoId, ubicacionId],
        );

        if (elemPubRes.rows.length === 0) {
          // El plano publicado es inmutable (seguridad.proteger_geometria_publicada prohíbe INSERT en elementos_planos si estado<>'borrador').
          // Creamos una nueva revisión borrador para incorporar la ubicación y luego publicarla.
          await cliente.query(
            `UPDATE operacion.versiones_planos
             SET estado = 'archivado'
             WHERE organizacion_id = $1 AND almacen_id = $2 AND estado = 'publicado'`,
            [contexto.organizacionId, dto.almacenId],
          );

          const maxRevRes = await cliente.query(
            `SELECT COALESCE(MAX(numero_revision), 0) AS max_rev
             FROM operacion.versiones_planos
             WHERE organizacion_id = $1 AND almacen_id = $2`,
            [contexto.organizacionId, dto.almacenId],
          );
          const nextRev = Number(maxRevRes.rows[0]?.max_rev || 0) + 1;

          const mallaRecienteRes = await cliente.query(
            `SELECT datos_malla FROM operacion.versiones_planos
             WHERE organizacion_id = $1 AND almacen_id = $2
             ORDER BY (datos_malla IS NOT NULL AND datos_malla != '{}'::jsonb) DESC, numero_revision DESC
             LIMIT 1`,
            [contexto.organizacionId, dto.almacenId],
          );
          const mallaReciente = mallaRecienteRes.rows[0]?.datos_malla || {};
          await cliente.query(
            `UPDATE operacion.versiones_planos
             SET estado = 'archivado'
             WHERE organizacion_id = $1 AND almacen_id = $2 AND estado = 'borrador'`,
            [contexto.organizacionId, dto.almacenId],
          );
          const nuevaRevRes = await cliente.query(
            `INSERT INTO operacion.versiones_planos (
               organizacion_id, almacen_id, numero_revision, estado,
               usuario_creacion_id, datos_malla
             )
             VALUES ($1::uuid, $2::uuid, $3::int, 'borrador', $4::uuid, $5::jsonb)
             RETURNING id`,
            [contexto.organizacionId, dto.almacenId, nextRev, contexto.usuarioId, JSON.stringify(mallaReciente)],
          );
          const nuevaVersionId = nuevaRevRes.rows[0].id;

          // Copiar niveles_planos
          await cliente.query(
            `INSERT INTO operacion.niveles_planos (
               organizacion_id, version_plano_id, nivel_edificio_id, elevacion_m,
               altura_libre_m, contorno, usuario_creacion_id
             )
             SELECT organizacion_id, $2::uuid, nivel_edificio_id, elevacion_m,
                    altura_libre_m, contorno, $3::uuid
             FROM operacion.niveles_planos
             WHERE organizacion_id = $1::uuid AND version_plano_id = $4::uuid`,
            [contexto.organizacionId, nuevaVersionId, contexto.usuarioId, versionPlanoId],
          );

          // Copiar elementos_planos previos
          await cliente.query(
            `INSERT INTO operacion.elementos_planos (
               organizacion_id, version_plano_id, nivel_edificio_id, tipo,
               zona_id, ubicacion_id, estanteria_id, etiqueta, poligono,
               cota_z_m, altura_m, rotacion_grados, apariencia, usuario_creacion_id
             )
             SELECT organizacion_id, $2::uuid, nivel_edificio_id, tipo,
                    zona_id, ubicacion_id, estanteria_id, etiqueta, poligono,
                    cota_z_m, altura_m, rotacion_grados, apariencia, $3::uuid
             FROM operacion.elementos_planos
             WHERE organizacion_id = $1::uuid AND version_plano_id = $4::uuid`,
            [contexto.organizacionId, nuevaVersionId, contexto.usuarioId, versionPlanoId],
          );

          // Asegurar que exista nivel_plano en la nueva revisión para el nivel indicado
          const npRevRes = await cliente.query(
            `SELECT id FROM operacion.niveles_planos
             WHERE organizacion_id = $1 AND version_plano_id = $2 AND nivel_edificio_id = $3 LIMIT 1`,
            [contexto.organizacionId, nuevaVersionId, nivelId],
          );
          if (npRevRes.rows.length === 0) {
            const contornoBase =
              almRes.rows[0]?.vertices && Array.isArray(almRes.rows[0].vertices) && almRes.rows[0].vertices.length >= 3
                ? almRes.rows[0].vertices
                : [
                    { x: 0, y: 0 },
                    { x: Number(almRes.rows[0]?.ancho_m || 20), y: 0 },
                    { x: Number(almRes.rows[0]?.ancho_m || 20), y: Number(almRes.rows[0]?.largo_m || 20) },
                    { x: 0, y: Number(almRes.rows[0]?.largo_m || 20) },
                  ];
            await cliente.query(
              `INSERT INTO operacion.niveles_planos (
                 organizacion_id, version_plano_id, nivel_edificio_id,
                 elevacion_m, altura_libre_m, contorno, usuario_creacion_id
               ) VALUES ($1, $2, $3, 0.0, 6.0, $4, $5)`,
              [contexto.organizacionId, nuevaVersionId, nivelId, JSON.stringify(contornoBase), contexto.usuarioId],
            );
          }

          // Insertar la nueva ubicación en elementos_planos mientras está en borrador
          await cliente.query(
            `INSERT INTO operacion.elementos_planos (
               organizacion_id, version_plano_id, nivel_edificio_id, tipo, ubicacion_id,
               etiqueta, poligono, usuario_creacion_id
             ) VALUES ($1, $2, $3, 'ubicacion', $4, 'Ubicación General', '[[0,0],[1,0],[1,1],[0,1]]'::jsonb, $5)`,
            [contexto.organizacionId, nuevaVersionId, nivelId, ubicacionId, contexto.usuarioId],
          );

          // Publicar la nueva versión con informe de validación
          await cliente.query(
            `UPDATE operacion.versiones_planos
             SET estado = 'publicado',
                 informe_validacion = jsonb_build_object('resultado', 'valido', 'fechaValidacion', now()::text, 'errores', '[]'::jsonb),
                 fecha_publicacion = now(),
                 usuario_publicacion_id = $3
             WHERE organizacion_id = $1 AND id = $2`,
            [contexto.organizacionId, nuevaVersionId, contexto.usuarioId],
          );

          versionPlanoId = nuevaVersionId;
        }
      } else {
        // No hay versión publicada previa. Buscar borrador existente o crear uno nuevo.
        const borradorRes = await cliente.query(
          `SELECT id FROM operacion.versiones_planos
           WHERE organizacion_id = $1 AND almacen_id = $2 AND estado = 'borrador'
           ORDER BY numero_revision DESC LIMIT 1`,
          [contexto.organizacionId, dto.almacenId],
        );

        if (borradorRes.rows.length > 0) {
          versionPlanoId = borradorRes.rows[0].id;
        } else {
          const maxRevRes = await cliente.query(
            `SELECT COALESCE(MAX(numero_revision), 0) AS max_rev
             FROM operacion.versiones_planos
             WHERE organizacion_id = $1 AND almacen_id = $2`,
            [contexto.organizacionId, dto.almacenId],
          );
          const nextRev = Number(maxRevRes.rows[0]?.max_rev || 0) + 1;
          const nuevoPlano = await cliente.query(
            `INSERT INTO operacion.versiones_planos (
               organizacion_id, almacen_id, numero_revision, estado,
               usuario_creacion_id, datos_malla
             ) VALUES ($1, $2, $3, 'borrador', $4, '{"groups":{}}'::jsonb) RETURNING id`,
            [contexto.organizacionId, dto.almacenId, nextRev, contexto.usuarioId],
          );
          versionPlanoId = nuevoPlano.rows[0].id;
        }

        // Asegurar que exista nivel_plano en el borrador
        const npRes = await cliente.query(
          `SELECT id FROM operacion.niveles_planos
           WHERE organizacion_id = $1 AND version_plano_id = $2 AND nivel_edificio_id = $3 LIMIT 1`,
          [contexto.organizacionId, versionPlanoId, nivelId],
        );
        if (npRes.rows.length === 0) {
          const contornoBase =
            almRes.rows[0]?.vertices && Array.isArray(almRes.rows[0].vertices) && almRes.rows[0].vertices.length >= 3
              ? almRes.rows[0].vertices
              : [
                  { x: 0, y: 0 },
                  { x: Number(almRes.rows[0]?.ancho_m || 20), y: 0 },
                  { x: Number(almRes.rows[0]?.ancho_m || 20), y: Number(almRes.rows[0]?.largo_m || 20) },
                  { x: 0, y: Number(almRes.rows[0]?.largo_m || 20) },
                ];
          await cliente.query(
            `INSERT INTO operacion.niveles_planos (
               organizacion_id, version_plano_id, nivel_edificio_id,
               elevacion_m, altura_libre_m, contorno, usuario_creacion_id
             ) VALUES ($1, $2, $3, 0.0, 6.0, $4, $5)`,
            [contexto.organizacionId, versionPlanoId, nivelId, JSON.stringify(contornoBase), contexto.usuarioId],
          );
        }

        // Asegurar que la ubicación esté en operacion.elementos_planos MIENTRAS ESTÁ EN BORRADOR
        const elemRes = await cliente.query(
          `SELECT id FROM operacion.elementos_planos
           WHERE organizacion_id = $1 AND version_plano_id = $2 AND ubicacion_id = $3 LIMIT 1`,
          [contexto.organizacionId, versionPlanoId, ubicacionId],
        );
        if (elemRes.rows.length === 0) {
          await cliente.query(
            `INSERT INTO operacion.elementos_planos (
               organizacion_id, version_plano_id, nivel_edificio_id, tipo, ubicacion_id,
               etiqueta, poligono, usuario_creacion_id
             ) VALUES ($1, $2, $3, 'ubicacion', $4, 'Ubicación General', '[[0,0],[1,0],[1,1],[0,1]]'::jsonb, $5)`,
            [contexto.organizacionId, versionPlanoId, nivelId, ubicacionId, contexto.usuarioId],
          );
        }

        // Ahora que niveles_planos y elementos_planos están configurados en el borrador,
        // publicamos la versión con informe_validacion válido conforme a la regla del trigger PostgreSQL
        await cliente.query(
          `UPDATE operacion.versiones_planos
           SET estado = 'publicado',
               informe_validacion = jsonb_build_object('resultado', 'valido', 'fechaValidacion', now()::text, 'errores', '[]'::jsonb),
               fecha_publicacion = now(),
               usuario_publicacion_id = $3
           WHERE organizacion_id = $1 AND id = $2`,
          [contexto.organizacionId, versionPlanoId, contexto.usuarioId],
        );
      }

      // 6. Resolver o crear Producto
      let productoId: string;
      const prodRes = await cliente.query(
        `SELECT id FROM operacion.productos
         WHERE organizacion_id = $1 AND (LOWER(nombre) = LOWER($2) OR LOWER(codigo_producto) = LOWER($2)) AND esta_activo = true LIMIT 1`,
        [contexto.organizacionId, dto.producto.trim()],
      );
      if (prodRes.rows.length > 0) {
        productoId = prodRes.rows[0].id;
      } else {
        // Obtener o crear Unidad de Medida
        let umId: string;
        const umRes = await cliente.query(
          `SELECT id FROM operacion.unidades_medida WHERE organizacion_id = $1 AND (LOWER(codigo) = LOWER($2) OR LOWER(nombre) = LOWER($2)) LIMIT 1`,
          [contexto.organizacionId, (dto.unidad || 'UND').trim()],
        );
        if (umRes.rows.length > 0) {
          umId = umRes.rows[0].id;
        } else {
          const codUm = (dto.unidad || 'UND').trim().toUpperCase().slice(0, 10);
          const nomUm = (dto.unidad || 'Unidad').trim();
          const nuevaUm = await cliente.query(
            `INSERT INTO operacion.unidades_medida (
               organizacion_id, codigo, nombre, decimales_permitidos, usuario_creacion_id
             ) VALUES ($1, $2, $3, 0, $4) RETURNING id`,
            [contexto.organizacionId, codUm, nomUm, contexto.usuarioId],
          );
          umId = nuevaUm.rows[0].id;
        }

        // Obtener o crear Categoría
        let catId: string | null = null;
        const catRes = await cliente.query(
          `SELECT id FROM operacion.categorias_productos WHERE organizacion_id = $1 LIMIT 1`,
          [contexto.organizacionId],
        );
        if (catRes.rows.length > 0) {
          catId = catRes.rows[0].id;
        }

        const codigoProd = `PRD-${Math.floor(1000 + Math.random() * 9000)}`;
        const nuevoProd = await cliente.query(
          `INSERT INTO operacion.productos (
             organizacion_id, codigo_producto, nombre, unidad_medida_id, categoria_id, usuario_creacion_id
           ) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
          [contexto.organizacionId, codigoProd, dto.producto.trim(), umId, catId, contexto.usuarioId],
        );
        productoId = nuevoProd.rows[0].id;
      }

      // 7. Resolver o crear Partida de Mercancía
      let partidaId: string;
      const loteValor = dto.numeroIngreso.trim() + (dto.numeroManifiesto ? ' [' + dto.numeroManifiesto.trim() + ']' : '');
      const partRes = await cliente.query(
        `SELECT id FROM operacion.partidas_mercancia
         WHERE organizacion_id = $1 AND producto_id = $2 AND numero_lote = $3 LIMIT 1`,
        [contexto.organizacionId, productoId, loteValor],
      );
      if (partRes.rows.length > 0) {
        partidaId = partRes.rows[0].id;
      } else {
        const nuevaPart = await cliente.query(
          `INSERT INTO operacion.partidas_mercancia (
             organizacion_id, producto_id, numero_lote, usuario_creacion_id
           ) VALUES ($1, $2, $3, $4) RETURNING id`,
          [contexto.organizacionId, productoId, loteValor, contexto.usuarioId],
        );
        partidaId = nuevaPart.rows[0].id;
      }

      // 8. Registrar Movimiento transaccional en PostgreSQL
      const claveIdem = dto.claveIdempotencia || `${Date.now()}-${Math.random()}`;
      const motivoIngreso = `Ingreso N° ${dto.numeroIngreso.trim()} - ${dto.producto.trim()}${
        dto.numeroManifiesto ? ` - Manif: ${dto.numeroManifiesto.trim()}` : ''
      }`;

      // Llamar a la función atómica operacion.registrar_movimiento_inventario
      // Generar UUID para clave de idempotencia
      const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      const claveUuid = uuidRegex.test(claveIdem)
        ? claveIdem
        : (
            await cliente.query(`SELECT gen_random_uuid() AS id`)
          ).rows[0].id;

      // 8. Registrar movimiento de inventario de forma inmutable con metadatos completos
      const expedienteIdFinal =
        dto.expedienteDocumentalId && ES_UUID_REGEX.test(dto.expedienteDocumentalId)
          ? dto.expedienteDocumentalId
          : null;

      if (expedienteIdFinal) {
        const expCheckRes = await cliente.query(
          `SELECT ed.id, ed.movimiento_operativo_id,
             (
               SELECT COUNT(*)::int
               FROM operacion.movimientos_inventario ms
               JOIN operacion.asientos_inventario asis ON asis.movimiento_id = ms.id
               WHERE ms.organizacion_id = $1 AND ms.tipo = 'salida' AND ms.motivo NOT ILIKE '%anulad%'
                 AND (
                   ms.expediente_documental_id = ed.id
                   OR asis.partida_mercancia_id = (
                     SELECT asi2.partida_mercancia_id
                     FROM operacion.asientos_inventario asi2
                     JOIN operacion.movimientos_inventario m2 ON m2.id = asi2.movimiento_id
                     WHERE m2.organizacion_id = $1 AND m2.tipo = 'ingreso'
                       AND (m2.id = ed.movimiento_operativo_id OR m2.expediente_documental_id = ed.id)
                     LIMIT 1
                   )
                 )
             ) AS conteo_salidas,
             (
               SELECT COALESCE(SUM(asi3.cantidad), 0)::numeric
               FROM operacion.asientos_inventario asi3
               WHERE asi3.organizacion_id = $1
                 AND asi3.partida_mercancia_id = (
                   SELECT asi4.partida_mercancia_id
                   FROM operacion.asientos_inventario asi4
                   JOIN operacion.movimientos_inventario m4 ON m4.id = asi4.movimiento_id
                   WHERE m4.organizacion_id = $1 AND m4.tipo = 'ingreso'
                     AND (m4.id = ed.movimiento_operativo_id OR m4.expediente_documental_id = ed.id)
                   LIMIT 1
                 )
             ) AS saldo_actual
           FROM operacion.expedientes_documentales ed
           WHERE ed.organizacion_id = $1 AND ed.id = $2 AND ed.eliminado_en IS NULL
           LIMIT 1`,
          [contexto.organizacionId, expedienteIdFinal],
        );
        if (expCheckRes.rows.length > 0) {
          const st = expCheckRes.rows[0];
          if (st.movimiento_operativo_id && Number(st.conteo_salidas || 0) > 0 && Number(st.saldo_actual || 0) <= 0) {
            throw new BadRequestException(
              'No se permite volver a ocupar cuadrantes con un expediente que ya finalizó su ciclo operativo con salida completa (saldo 0).',
            );
          }
        }
      }

      const movRes = await cliente.query(
        `INSERT INTO operacion.movimientos_inventario (
           organizacion_id, tipo, motivo, clave_idempotencia, documento_id,
           usuario_creacion_id, expediente_documental_id, cliente_nombre,
           numero_ingreso, numero_manifiesto
         ) VALUES ($1, 'ingreso', $2, $3, NULL, seguridad.obtener_usuario_actual(), $4, $5, $6, $7)
         RETURNING id`,
        [
          contexto.organizacionId,
          motivoIngreso,
          claveUuid,
          expedienteIdFinal,
          dto.cliente?.trim() || 'Cliente General',
          dto.numeroIngreso.trim(),
          dto.numeroManifiesto?.trim() || null,
        ],
      );
      const movimientoId = movRes.rows[0].id;

      // Registrar asiento contable en asientos_inventario
      await cliente.query(
        `INSERT INTO operacion.asientos_inventario (
           organizacion_id, movimiento_id, partida_mercancia_id, ubicacion_id,
           cantidad, usuario_creacion_id
         ) VALUES ($1, $2, $3, $4, $5, seguridad.obtener_usuario_actual())`,
        [
          contexto.organizacionId,
          movimientoId,
          partidaId,
          ubicacionId,
          dto.cantidad,
        ],
      );

      // 9. Validar conflicto de celdas/microceldas ocupadas activas (TEC-02 + HAL-078 10cm)
      // Serializar concurrencia por coordenada física ordenada para evitar carreras READ COMMITTED y deadlocks
      await this.bloquearCeldasPorCoordenada(
        cliente,
        contexto.organizacionId,
        dto.almacenId,
        nivelId,
        cuadrantesNormalizados,
      );
      for (const celda of cuadrantesNormalizados) {
        if (soportaMascara) {
          const celdasOcupadas = await cliente.query(
            `SELECT codigo_cuadrante, movimiento_id, mascara_subceldas
             FROM operacion.asignaciones_cuadrantes_inventario
             WHERE organizacion_id = $1 AND almacen_id = $2 AND nivel_edificio_id = $3
               AND fila = $4 AND columna = $5 AND estado = 'activo'`,
            [contexto.organizacionId, dto.almacenId, nivelId, celda.fila, celda.columna],
          );
          for (const row of celdasOcupadas.rows) {
            if (row.movimiento_id === movimientoId) continue;
            const mascaraExistente = Number(row.mascara_subceldas ?? MASCARA_COMPLETA_25);
            const colision = mascaraExistente & celda.mascaraSubceldas;
            if (colision !== 0) {
              throw new ConflictException(
                `El cuadrante ${celda.codigo || row.codigo_cuadrante} (Fila ${celda.fila + 1}, Columna ${celda.columna + 1}) presenta solapamiento físico en microceldas (${formatearSubceldasLista(colision)}) con otra mercancía activa.`,
              );
            }
          }
        } else {
          const celdaOcupada = await cliente.query(
            `SELECT codigo_cuadrante, movimiento_id
             FROM operacion.asignaciones_cuadrantes_inventario
             WHERE organizacion_id = $1 AND almacen_id = $2 AND nivel_edificio_id = $3
               AND fila = $4 AND columna = $5 AND estado = 'activo'
             LIMIT 1`,
            [contexto.organizacionId, dto.almacenId, nivelId, celda.fila, celda.columna],
          );
          if (celdaOcupada.rows.length > 0 && celdaOcupada.rows[0].movimiento_id !== movimientoId) {
            throw new ConflictException(
              `El cuadrante ${celda.codigo || celdaOcupada.rows[0].codigo_cuadrante} (Fila ${celda.fila + 1}, Columna ${celda.columna + 1}) ya se encuentra ocupado por otra mercancía activa.`,
            );
          }
        }
      }

      // 10. Registrar asignaciones de cuadrantes/microceldas en operacion.asignaciones_cuadrantes_inventario
      try {
        for (const celda of cuadrantesNormalizados) {
          if (soportaMascara) {
            await cliente.query(
              `INSERT INTO operacion.asignaciones_cuadrantes_inventario (
                 organizacion_id, movimiento_id, almacen_id, nivel_edificio_id, zona_id,
                 fila, columna, codigo_cuadrante, estado, expediente_documental_id, usuario_creacion_id,
                 mascara_subceldas, resolucion_cm
               )
               VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'activo', $9, $10, $11, $12)
               ON CONFLICT (organizacion_id, almacen_id, nivel_edificio_id, fila, columna, movimiento_id) WHERE (estado = 'activo')
               DO UPDATE SET mascara_subceldas = EXCLUDED.mascara_subceldas,
                             resolucion_cm = EXCLUDED.resolucion_cm,
                             codigo_cuadrante = EXCLUDED.codigo_cuadrante,
                             expediente_documental_id = EXCLUDED.expediente_documental_id`,
              [
                contexto.organizacionId,
                movimientoId,
                dto.almacenId,
                nivelId,
                zonaId,
                celda.fila,
                celda.columna,
                celda.codigo,
                expedienteIdFinal,
                contexto.usuarioId,
                celda.mascaraSubceldas,
                celda.resolucionCm,
              ],
            );
          } else {
            await cliente.query(
              `INSERT INTO operacion.asignaciones_cuadrantes_inventario (
                 organizacion_id, movimiento_id, almacen_id, nivel_edificio_id, zona_id,
                 fila, columna, codigo_cuadrante, estado, expediente_documental_id, usuario_creacion_id
               )
               VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'activo', $9, $10)
               ON CONFLICT (organizacion_id, almacen_id, nivel_edificio_id, fila, columna) WHERE (estado = 'activo')
               DO UPDATE SET movimiento_id = EXCLUDED.movimiento_id,
                             codigo_cuadrante = EXCLUDED.codigo_cuadrante,
                             expediente_documental_id = EXCLUDED.expediente_documental_id`,
              [
                contexto.organizacionId,
                movimientoId,
                dto.almacenId,
                nivelId,
                zonaId,
                celda.fila,
                celda.columna,
                celda.codigo,
                expedienteIdFinal,
                contexto.usuarioId,
              ],
            );
          }
        }
      } catch (err: any) {
        if (this.esErrorSolapamientoSubceldas(err)) {
          throw new ConflictException(
            'Conflicto concurrente detectado: una o más microceldas/cuadrantes ya fueron ocupados por otra operación.',
          );
        }
        throw err;
      }

      // 11. Vincular expediente documental M06 y sincronizar Fuente Única de Información General (M03 <-> M06)
      let informacionGeneralId: string | null = null;
      if (dto.expedienteDocumentalId && ES_UUID_REGEX.test(dto.expedienteDocumentalId)) {
        const expUpd = await cliente.query(
          `UPDATE operacion.expedientes_documentales
           SET movimiento_operativo_id = $2,
               almacen_id = $3,
               numero_ingreso_operativo = COALESCE(numero_ingreso_operativo, $5),
               numero_manifiesto = COALESCE(numero_manifiesto, $6),
               fecha_modificacion = now()
           WHERE organizacion_id = $1 AND id = $4
           RETURNING informacion_general_id`,
          [
            contexto.organizacionId,
            movimientoId,
            dto.almacenId,
            dto.expedienteDocumentalId,
            dto.numeroIngreso.trim(),
            dto.numeroManifiesto?.trim() || null,
          ],
        );
        informacionGeneralId = expUpd.rows[0]?.informacion_general_id || null;
        if (informacionGeneralId) {
          await cliente.query(
            `UPDATE operacion.informacion_general_ingresos
             SET movimiento_operativo_id = $2,
                 numero_ingreso_operativo = COALESCE(numero_ingreso_operativo, $3),
                 numero_manifiesto = COALESCE(numero_manifiesto, $4),
                 fecha_modificacion = now()
             WHERE organizacion_id = $1 AND id = $5`,
            [
              contexto.organizacionId,
              movimientoId,
              dto.numeroIngreso.trim(),
              dto.numeroManifiesto?.trim() || null,
              informacionGeneralId,
            ],
          );
        }
      } else {
        // Ingreso iniciado directamente en M03: crear registro canónico de información general
        const fechaHoy = new Date().toISOString().slice(0, 10);
        const anioActual = new Date().getFullYear();
        const infoIns = await cliente.query(
          `INSERT INTO operacion.informacion_general_ingresos (
             organizacion_id, movimiento_operativo_id, tipo_movimiento,
             numero_declaracion, numero_ingreso_operativo, numero_manifiesto,
             anio, fecha_registro, cliente_nombre, procedencia, lugar_ingreso,
             descripcion_general_mercancia, origen_registro, usuario_creacion_id
           ) VALUES ($1, $2, 'ingreso', $3, $4, $5, $6, $7, $8, 'DEL EXTERIOR', 'DEPOSITO OPERATIVO', $9, 'sincronizado_m03', $10)
           RETURNING id`,
          [
            contexto.organizacionId,
            movimientoId,
            dto.numeroIngreso.trim(),
            dto.numeroIngreso.trim(),
            dto.numeroManifiesto?.trim() || null,
            anioActual,
            fechaHoy,
            dto.cliente?.trim() || 'Cliente General',
            dto.producto.trim(),
            contexto.usuarioId,
          ],
        );
        informacionGeneralId = infoIns.rows[0]?.id || null;
      }

      // 13. Obtener nombre del usuario que registra
      const usrRes = await cliente.query(
        `SELECT nombre_completo FROM seguridad.usuarios WHERE id = $1`,
        [contexto.usuarioId],
      );
      const usuarioNombre = usrRes.rows[0]?.nombre_completo || 'Usuario del Sistema';

      const microceldasActivas = cuadrantesNormalizados.reduce(
        (acc, c) => acc + contarBits25(c.mascaraSubceldas),
        0,
      );

      return {
        id: movimientoId,
        movimientoId,
        almacenId: dto.almacenId,
        nivelEdificioId: nivelId!,
        pisoNumero: pisoNum,
        numeroIngreso: dto.numeroIngreso.trim(),
        numeroManifiesto: dto.numeroManifiesto?.trim() || undefined,
        expedienteDocumentalId: dto.expedienteDocumentalId || undefined,
        producto: dto.producto.trim(),
        cantidad: Number(dto.cantidad),
        saldoDisponible: Number(dto.cantidad),
        unidad: dto.unidad || 'Bultos',
        cliente: dto.cliente?.trim() || 'Cliente General',
        tipoCarga: dto.tipoCarga || 'general',
        color: dto.color || '#3b82f6',
        cuadrantes: cuadrantesNormalizados,
        microceldasActivas,
        superficieOcupadaM2: Number((microceldasActivas * AREA_MICROCELDA_M2).toFixed(2)),
        fechaCreacion: new Date(),
        usuarioCreacionNombre: usuarioNombre,
      };
    });
  }

  async listarIngresosDeposito(
    contexto: Partial<ContextoUsuario>,
    almacenId: UUID,
    nivelEdificioId?: UUID,
  ): Promise<any[]> {
    return await this.transaccional.ejecutarConsultaSegura(contexto, async (cliente) => {
      const soportaMascara = await this.transaccional.soportaMascaraSubceldas(cliente);
      const params: any[] = [contexto.organizacionId, almacenId];
      let filtroNivelAc = '';
      if (nivelEdificioId) {
        params.push(nivelEdificioId);
        filtroNivelAc = `AND ac.nivel_edificio_id = $${params.length}`;
      }

      const camposMascaraJson = soportaMascara
        ? `,
              'mascaraSubceldas', ac.mascara_subceldas,
              'resolucionCm', ac.resolucion_cm`
        : '';

      // V08: Pre-agregar cuadrantes, saldos y salidas por CTE indexado antes de unir metadatos documentales
      const query = `
        WITH ac_agrupado AS (
          SELECT
            ac.movimiento_id,
            ac.nivel_edificio_id,
            json_agg(DISTINCT jsonb_build_object(
              'fila', ac.fila,
              'columna', ac.columna,
              'codigo', ac.codigo_cuadrante,
              'estado', ac.estado${camposMascaraJson}
            )) AS cuadrantes
          FROM operacion.asignaciones_cuadrantes_inventario ac
          WHERE ac.organizacion_id = $1
            AND ac.almacen_id = $2
            AND ac.estado IN ('activo', 'liberado')
            ${filtroNivelAc}
          GROUP BY ac.movimiento_id, ac.nivel_edificio_id
        ),
        saldos_org AS (
          SELECT
            ai_saldo.partida_mercancia_id,
            COALESCE(SUM(ai_saldo.cantidad), 0) AS saldo
          FROM operacion.asientos_inventario ai_saldo
          WHERE ai_saldo.organizacion_id = $1
          GROUP BY ai_saldo.partida_mercancia_id
        ),
        salidas_org AS (
          SELECT
            asi_c.partida_mercancia_id,
            COUNT(*)::int AS conteo
          FROM operacion.movimientos_inventario ms_c
          JOIN operacion.asientos_inventario asi_c
            ON asi_c.organizacion_id = ms_c.organizacion_id
            AND asi_c.movimiento_id = ms_c.id
          WHERE ms_c.organizacion_id = $1
            AND ms_c.tipo = 'salida'
          GROUP BY asi_c.partida_mercancia_id
        )
        SELECT
          m.id AS "movimientoId",
          m.fecha_creacion AS "fechaCreacion",
          m.motivo,
          COALESCE(ig.cliente_nombre, ed.cliente_nombre, m.cliente_nombre) AS "clienteNombre",
          COALESCE(ig.cliente_ruc, ed.cliente_ruc) AS "clienteRuc",
          COALESCE(ig.numero_ingreso_operativo, ed.numero_ingreso_operativo, ed.numero_documento, m.numero_ingreso) AS "numIngresoDirecto",
          COALESCE(ig.numero_declaracion, ed.numero_documento, m.numero_ingreso) AS "numeroDeclaracion",
          COALESCE(ig.numero_manifiesto, ed.numero_manifiesto, m.numero_manifiesto) AS "numManifiestoDirecto",
          COALESCE(ig.procedencia, ed.procedencia) AS "procedencia",
          COALESCE(ig.lugar_ingreso, ed.lugar) AS "lugarIngreso",
          COALESCE(ig.via_transporte, ed.via_transporte) AS "viaTransporte",
          COALESCE(ig.tipo_documento_transporte, ed.tipo_documento_transporte) AS "tipoDocumentoTransporte",
          COALESCE(ig.numero_documento_transporte, ed.numero_documento_transporte) AS "numeroDocumentoTransporte",
          COALESCE(ig.forma_envio, ed.forma_envio) AS "formaEnvio",
          COALESCE(ig.empresa_transportista, ed.empresa_transportista) AS "empresaTransportista",
          COALESCE(ig.placas_transporte, ed.placas_transporte, '[]'::jsonb) AS "placasTransporte",
          COALESCE(ig.fecha_registro, ed.fecha_documento) AS "fechaRegistro",
          COALESCE(ig.fecha_ingreso_deposito, ed.fecha_ingreso_deposito) AS "fechaIngresoDeposito",
          COALESCE(ig.observaciones_generales, ed.observaciones) AS "observacionesGenerales",
          COALESCE(ig.origen_registro, ed.origen_registro, 'manual') AS "origenRegistro",
          ig.id AS "informacionGeneralId",
          COALESCE(m.expediente_documental_id, ed.id) AS "expedienteDocumentalId",
          u.nombre_completo AS "usuarioCreacionNombre",
          ne.id AS "nivelEdificioId",
          ne.piso_numero AS "pisoNumero",
          asi.cantidad,
          asi.partida_mercancia_id AS "partidaId",
          COALESCE(so.saldo, 0) AS "saldoDisponible",
          COALESCE(sao.conteo, 0) AS "conteoSalidas",
          pr.nombre AS "producto",
          um.codigo AS "unidad",
          pt.numero_lote AS "lote",
          aca.cuadrantes AS "cuadrantes"
        FROM ac_agrupado aca
        JOIN operacion.movimientos_inventario m
          ON m.organizacion_id = $1 AND m.id = aca.movimiento_id AND m.tipo = 'ingreso'
        JOIN seguridad.usuarios u ON u.id = m.usuario_creacion_id
        JOIN operacion.asientos_inventario asi ON (asi.organizacion_id, asi.movimiento_id) = (m.organizacion_id, m.id)
        JOIN operacion.partidas_mercancia pt ON (pt.organizacion_id, pt.id) = (asi.organizacion_id, asi.partida_mercancia_id)
        JOIN operacion.productos pr ON (pr.organizacion_id, pr.id) = (pt.organizacion_id, pt.producto_id)
        JOIN operacion.unidades_medida um ON (um.organizacion_id, um.id) = (pr.organizacion_id, pr.unidad_medida_id)
        JOIN operacion.niveles_edificio ne ON (ne.organizacion_id, ne.id) = ($1, aca.nivel_edificio_id)
        LEFT JOIN saldos_org so ON so.partida_mercancia_id = asi.partida_mercancia_id
        LEFT JOIN salidas_org sao ON sao.partida_mercancia_id = asi.partida_mercancia_id
        LEFT JOIN LATERAL (
          SELECT ed_s.*
          FROM operacion.expedientes_documentales ed_s
          WHERE ed_s.organizacion_id = m.organizacion_id
            AND ed_s.eliminado_en IS NULL
            AND (ed_s.id = m.expediente_documental_id OR ed_s.movimiento_operativo_id = m.id)
          LIMIT 1
        ) ed ON TRUE
        LEFT JOIN LATERAL (
          SELECT ig_s.*
          FROM operacion.informacion_general_ingresos ig_s
          WHERE ig_s.organizacion_id = m.organizacion_id
            AND (ig_s.id = ed.informacion_general_id OR ig_s.movimiento_operativo_id = m.id)
          LIMIT 1
        ) ig ON TRUE
        ORDER BY m.fecha_creacion DESC
      `;

      const res = await cliente.query(query, params);

      // Resolver zona CAD real por piso y coordenadas para evitar fallback 'Zona de estiba' tras F5
      const almMetaRes = await cliente.query(
        `SELECT ancho_m::float AS "anchoM", largo_m::float AS "largoM"
         FROM operacion.almacenes WHERE organizacion_id = $1 AND id = $2`,
        [contexto.organizacionId, almacenId],
      );
      const colsAlm = almMetaRes.rows.length > 0 ? cols50DeAncho(Number(almMetaRes.rows[0].anchoM || 20)) : 40;
      const planoMetaRes = await cliente.query(
        `SELECT datos_malla FROM operacion.versiones_planos
         WHERE organizacion_id = $1 AND almacen_id = $2
         ORDER BY (datos_malla IS NOT NULL AND datos_malla != '{}'::jsonb) DESC, numero_revision DESC
         LIMIT 1`,
        [contexto.organizacionId, almacenId],
      );
      const groupsMeta = planoMetaRes.rows[0]?.datos_malla?.groups || {};

      const resolverZonaRow = (row: any, cuadrantesFinales: any[], cuadrantesLiberados: any[]) => {
        const ref = cuadrantesFinales[0] || cuadrantesLiberados[0];
        if (!ref) return { zonaId: undefined, zonaNombre: undefined };
        const gs = obtenerGruposDeduplicadosDePiso(groupsMeta, row.pisoNumero || 1, row.nivelEdificioId);
        const ci = Number(ref.fila) * colsAlm + Number(ref.columna);
        const maskRef = Number(ref.mascaraSubceldas ?? MASCARA_COMPLETA_25) & MASCARA_COMPLETA_25;
        for (const g of gs) {
          const mz = obtenerMascaraZonaEnCelda50(g, ci);
          if ((mz & maskRef) !== 0) {
            return { zonaId: g.id, zonaNombre: g.name };
          }
        }
        return { zonaId: undefined, zonaNombre: undefined };
      };

      return res.rows.map((row: any) => {
        const partes = (row.motivo || '').split(' - ');
        const numIngreso = row.numIngresoDirecto || (partes[0] ? partes[0].replace('Ingreso N° ', '').trim() : row.movimientoId.slice(0, 8));
        const saldoReal = row.saldoDisponible !== undefined && row.saldoDisponible !== null
          ? Number(row.saldoDisponible)
          : Number(row.cantidad);
        const conteoSalidas = Number(row.conteoSalidas || 0);
        const todosCuadrantes = (Array.isArray(row.cuadrantes) ? row.cuadrantes : []).map((c: any) => {
          const mascara =
            c.mascaraSubceldas !== undefined && c.mascaraSubceldas !== null
              ? Number(c.mascaraSubceldas)
              : MASCARA_COMPLETA_25;
          const resCm = Number(c.resolucionCm || (mascara < MASCARA_COMPLETA_25 ? 10 : 50));
          return {
            ...c,
            mascaraSubceldas: mascara,
            resolucionCm: resCm,
            ...(mascara < MASCARA_COMPLETA_25 || resCm === 10
              ? { subceldas: mascaraASubceldas(mascara) }
              : {}),
          };
        });
        const cuadrantesActivos = todosCuadrantes.filter((c: any) => c.estado === 'activo');
        const cuadrantesLiberados = todosCuadrantes.filter((c: any) => c.estado === 'liberado');
        const cuadrantesFinales =
          saldoReal > 0 && cuadrantesActivos.length > 0
            ? cuadrantesActivos
            : cuadrantesActivos.length > 0
              ? cuadrantesActivos
              : cuadrantesLiberados;
        const zonaInfo = resolverZonaRow(row, cuadrantesFinales, cuadrantesLiberados);
        const microceldasActivas =
          saldoReal > 0
            ? cuadrantesActivos.reduce(
                (acc: number, c: any) => acc + contarBits25(c.mascaraSubceldas ?? MASCARA_COMPLETA_25),
                0,
              )
            : 0;
        const superficieOcupadaM2 = Number((microceldasActivas * AREA_MICROCELDA_M2).toFixed(2));
        let estadoLogistico: 'sin_ubicacion' | 'en_deposito' | 'salida_parcial' | 'salida_completa' = 'en_deposito';
        if (saldoReal <= 0 && conteoSalidas > 0) {
          estadoLogistico = 'salida_completa';
        } else if (conteoSalidas > 0 && saldoReal > 0) {
          estadoLogistico = 'salida_parcial';
        } else {
          estadoLogistico = 'en_deposito';
        }
        return {
          id: row.movimientoId,
          movimientoId: row.movimientoId,
          informacionGeneralId: row.informacionGeneralId || undefined,
          almacenId,
          nivelEdificioId: row.nivelEdificioId,
          pisoNumero: row.pisoNumero || 1,
          zonaId: zonaInfo.zonaId,
          zonaNombre: zonaInfo.zonaNombre,
          numeroIngreso: numIngreso,
          numeroDeclaracion: row.numeroDeclaracion || numIngreso,
          numeroManifiesto: row.numManifiestoDirecto || row.lote || undefined,
          expedienteDocumentalId: row.expedienteDocumentalId || undefined,
          producto: row.producto,
          cantidad: Number(row.cantidad),
          saldoDisponible: Math.max(0, saldoReal),
          cantidadOriginal: Number(row.cantidad),
          estadoLogistico,
          conteoSalidas,
          soloLecturaHistorico: estadoLogistico === 'salida_completa' || saldoReal <= 0,
          unidad: row.unidad || 'Bultos',
          cliente: row.clienteNombre || 'Cliente Registrado',
          clienteRuc: row.clienteRuc || undefined,
          procedencia: row.procedencia || undefined,
          lugarIngreso: row.lugarIngreso || undefined,
          viaTransporte: row.viaTransporte || undefined,
          tipoDocumentoTransporte: row.tipoDocumentoTransporte || undefined,
          numeroDocumentoTransporte: row.numeroDocumentoTransporte || undefined,
          formaEnvio: row.formaEnvio || undefined,
          empresaTransportista: row.empresaTransportista || undefined,
          placasTransporte: Array.isArray(row.placasTransporte) ? row.placasTransporte : [],
          fechaRegistro: row.fechaRegistro || undefined,
          fechaIngresoDeposito: row.fechaIngresoDeposito || undefined,
          observacionesGenerales: row.observacionesGenerales || undefined,
          origenRegistro: row.origenRegistro || 'manual',
          tipoCarga: 'general',
          color: '#3b82f6',
          cuadrantes: cuadrantesFinales,
          cuadrantesHistoricos: cuadrantesLiberados,
          microceldasActivas,
          superficieOcupadaM2,
          fechaCreacion: row.fechaCreacion,
          usuarioCreacionNombre: row.usuarioCreacionNombre,
        };
      });
    });
  }

  /**
   * Actualiza la información general compartida de un ingreso desde M03,
   * reflejándose automáticamente en M06 y en la fuente única canónica (sin mutar el libro mayor inmutable).
   */
  async actualizarInformacionGeneralIngreso(
    contexto: Partial<ContextoUsuario>,
    movimientoId: UUID,
    dto: ActualizarInformacionGeneralIngresoDto,
  ): Promise<any> {
    return await this.transaccional.ejecutarEnTransaccion(contexto, async (cliente) => {
      const movRes = await cliente.query(
        `SELECT m.id, m.expediente_documental_id, m.cliente_nombre, m.numero_ingreso, m.numero_manifiesto,
                ed.id AS exp_id, ed.informacion_general_id AS exp_info_id
         FROM operacion.movimientos_inventario m
         LEFT JOIN operacion.expedientes_documentales ed
           ON ed.organizacion_id = m.organizacion_id
           AND (ed.id = m.expediente_documental_id OR ed.movimiento_operativo_id = m.id)
           AND ed.eliminado_en IS NULL
         WHERE m.organizacion_id = $1 AND m.id = $2
         LIMIT 1`,
        [contexto.organizacionId, movimientoId],
      );
      if (movRes.rows.length === 0) {
        throw new NotFoundException('Movimiento de ingreso no encontrado.');
      }
      const mov = movRes.rows[0];
      const expedienteId = mov.exp_id || mov.expediente_documental_id || null;

      const placasJson = dto.placasTransporte
        ? JSON.stringify(
            Array.from(
              new Set(
                dto.placasTransporte.map((p) => String(p || '').trim().toUpperCase()).filter(Boolean),
              ),
            ),
          )
        : null;

      // 1. Actualizar expediente documental en M06 si está vinculado
      if (expedienteId) {
        await cliente.query(
          `UPDATE operacion.expedientes_documentales
           SET numero_documento = COALESCE($3, numero_documento),
               numero_ingreso_operativo = COALESCE($4, numero_ingreso_operativo),
               numero_manifiesto = COALESCE($5, numero_manifiesto),
               cliente_nombre = COALESCE($6, cliente_nombre),
               cliente_ruc = COALESCE($7, cliente_ruc),
               procedencia = COALESCE($8, procedencia),
               lugar = COALESCE($9, lugar),
               via_transporte = COALESCE($10, via_transporte),
               tipo_documento_transporte = COALESCE($11, tipo_documento_transporte),
               numero_documento_transporte = COALESCE($12, numero_documento_transporte),
               forma_envio = COALESCE($13, forma_envio),
               empresa_transportista = COALESCE($14, empresa_transportista),
               placas_transporte = COALESCE($15::jsonb, placas_transporte),
               fecha_documento = COALESCE($16::date, fecha_documento),
               fecha_ingreso_deposito = COALESCE($17::date, fecha_ingreso_deposito),
               observaciones = COALESCE($18, observaciones),
               usuario_modificacion_id = $19,
               fecha_modificacion = now()
           WHERE organizacion_id = $1 AND id = $2`,
          [
            contexto.organizacionId,
            expedienteId,
            dto.numeroDeclaracion?.trim() || null,
            dto.numeroIngreso?.trim() || dto.numeroDeclaracion?.trim() || null,
            dto.numeroManifiesto?.trim() || null,
            dto.cliente?.trim() || null,
            dto.clienteRuc?.trim() || null,
            dto.procedencia?.trim() || null,
            dto.lugarIngreso?.trim() || null,
            dto.viaTransporte?.trim() || null,
            dto.tipoDocumentoTransporte?.trim() || null,
            dto.numeroDocumentoTransporte?.trim() || null,
            dto.formaEnvio?.trim() || null,
            dto.empresaTransportista?.trim() || null,
            placasJson,
            dto.fechaRegistro || null,
            dto.fechaIngresoDeposito || null,
            dto.observacionesGenerales !== undefined ? dto.observacionesGenerales : null,
            contexto.usuarioId,
          ],
        );
      }

      // 2. Actualizar o insertar en operacion.informacion_general_ingresos
      const infoRes = await cliente.query(
        `SELECT id FROM operacion.informacion_general_ingresos
         WHERE organizacion_id = $1
           AND (movimiento_operativo_id = $2 OR ($3::uuid IS NOT NULL AND expediente_documental_id = $3::uuid))
         LIMIT 1`,
        [contexto.organizacionId, movimientoId, expedienteId],
      );

      if (infoRes.rows.length > 0) {
        await cliente.query(
          `UPDATE operacion.informacion_general_ingresos
           SET numero_declaracion = COALESCE($3, numero_declaracion),
               numero_ingreso_operativo = COALESCE($4, numero_ingreso_operativo),
               numero_manifiesto = COALESCE($5, numero_manifiesto),
               cliente_nombre = COALESCE($6, cliente_nombre),
               cliente_ruc = COALESCE($7, cliente_ruc),
               procedencia = COALESCE($8, procedencia),
               lugar_ingreso = COALESCE($9, lugar_ingreso),
               via_transporte = COALESCE($10, via_transporte),
               tipo_documento_transporte = COALESCE($11, tipo_documento_transporte),
               numero_documento_transporte = COALESCE($12, numero_documento_transporte),
               forma_envio = COALESCE($13, forma_envio),
               empresa_transportista = COALESCE($14, empresa_transportista),
               placas_transporte = COALESCE($15::jsonb, placas_transporte),
               fecha_registro = COALESCE($16::date, fecha_registro),
               fecha_ingreso_deposito = COALESCE($17::date, fecha_ingreso_deposito),
               observaciones_generales = COALESCE($18, observaciones_generales),
               usuario_modificacion_id = $19,
               fecha_modificacion = now()
           WHERE organizacion_id = $1 AND id = $2`,
          [
            contexto.organizacionId,
            infoRes.rows[0].id,
            dto.numeroDeclaracion?.trim() || null,
            dto.numeroIngreso?.trim() || dto.numeroDeclaracion?.trim() || null,
            dto.numeroManifiesto?.trim() || null,
            dto.cliente?.trim() || null,
            dto.clienteRuc?.trim() || null,
            dto.procedencia?.trim() || null,
            dto.lugarIngreso?.trim() || null,
            dto.viaTransporte?.trim() || null,
            dto.tipoDocumentoTransporte?.trim() || null,
            dto.numeroDocumentoTransporte?.trim() || null,
            dto.formaEnvio?.trim() || null,
            dto.empresaTransportista?.trim() || null,
            placasJson,
            dto.fechaRegistro || null,
            dto.fechaIngresoDeposito || null,
            dto.observacionesGenerales !== undefined ? dto.observacionesGenerales : null,
            contexto.usuarioId,
          ],
        );
      } else {
        const fechaHoy = dto.fechaRegistro || new Date().toISOString().slice(0, 10);
        const anioActual = Number(fechaHoy.slice(0, 4)) || new Date().getFullYear();
        await cliente.query(
          `INSERT INTO operacion.informacion_general_ingresos (
             organizacion_id, expediente_documental_id, movimiento_operativo_id,
             tipo_movimiento, numero_declaracion, numero_ingreso_operativo,
             numero_manifiesto, anio, fecha_registro, fecha_ingreso_deposito,
             cliente_nombre, cliente_ruc, procedencia, lugar_ingreso,
             via_transporte, tipo_documento_transporte, numero_documento_transporte,
             forma_envio, empresa_transportista, placas_transporte,
             observaciones_generales, origen_registro, usuario_creacion_id
           ) VALUES (
             $1, $2, $3,
             'ingreso', $4, $5,
             $6, $7, $8::date, $9::date,
             $10, $11, $12, $13,
             $14, $15, $16,
             $17, $18, COALESCE($19::jsonb, '[]'::jsonb),
             $20, 'sincronizado_m03', $21
           )`,
          [
            contexto.organizacionId,
            expedienteId,
            movimientoId,
            dto.numeroDeclaracion?.trim() || dto.numeroIngreso?.trim() || mov.numero_ingreso || 'SIN-NUM',
            dto.numeroIngreso?.trim() || dto.numeroDeclaracion?.trim() || mov.numero_ingreso || 'SIN-NUM',
            dto.numeroManifiesto?.trim() || mov.numero_manifiesto || null,
            anioActual,
            fechaHoy,
            dto.fechaIngresoDeposito || null,
            dto.cliente?.trim() || mov.cliente_nombre || 'Cliente General',
            dto.clienteRuc?.trim() || null,
            dto.procedencia?.trim() || 'DEL EXTERIOR',
            dto.lugarIngreso?.trim() || 'DEPOSITO OPERATIVO',
            dto.viaTransporte?.trim() || null,
            dto.tipoDocumentoTransporte?.trim() || null,
            dto.numeroDocumentoTransporte?.trim() || null,
            dto.formaEnvio?.trim() || null,
            dto.empresaTransportista?.trim() || null,
            placasJson,
            dto.observacionesGenerales || null,
            contexto.usuarioId,
          ],
        );
      }

      return {
        actualizado: true,
        movimientoId,
        expedienteDocumentalId: expedienteId,
      };
    });
  }

  // ==========================================
  // REUBICACIÓN DE MERCANCÍA (W-09)
  // ==========================================
  async reubicarMercanciaDeposito(
    contexto: Partial<ContextoUsuario>,
    dto: ReubicarMercanciaDepositoDto,
  ): Promise<any> {
    return await this.transaccional.ejecutarEnTransaccion(contexto, async (cliente) => {
      // Bloqueo transaccional sin FOR UPDATE sobre tabla inmutable RLS (movimientos_inventario)
      await cliente.query(`SELECT pg_advisory_xact_lock(hashtext($1::text))`, [dto.movimientoOrigenId]);

      // 1. Obtener movimiento de origen y validar
      const movOrig = await cliente.query(
        `SELECT m.id, m.tipo, m.cliente_nombre, m.numero_ingreso, m.numero_manifiesto,
                m.expediente_documental_id, asi.partida_mercancia_id, asi.cantidad,
                asi.ubicacion_id
         FROM operacion.movimientos_inventario m
         JOIN operacion.asientos_inventario asi ON (asi.organizacion_id, asi.movimiento_id) = (m.organizacion_id, m.id)
         WHERE m.organizacion_id = $1 AND m.id = $2
         LIMIT 1`,
        [contexto.organizacionId, dto.movimientoOrigenId],
      );
      if (movOrig.rows.length === 0) {
        throw new NotFoundException('Movimiento de origen no encontrado.');
      }
      const origen = movOrig.rows[0];
      if (origen.tipo !== 'ingreso') {
        throw new BadRequestException('Solo se puede reubicar mercancía perteneciente a un ingreso válido.');
      }

      // 1.1. Validar saldo real disponible > 0 (prohibido reubicar después de Salida Completa)
      const saldoRes = await cliente.query(
        `SELECT COALESCE(SUM(cantidad), 0)::numeric AS saldo
         FROM operacion.asientos_inventario
         WHERE organizacion_id = $1 AND partida_mercancia_id = $2`,
        [contexto.organizacionId, origen.partida_mercancia_id],
      );
      const saldoActual = Number(saldoRes.rows[0]?.saldo || 0);
      if (saldoActual <= 0) {
        throw new BadRequestException(
          'No se permite reubicar mercancía porque el ingreso ya registra salida completa y su saldo disponible es 0.',
        );
      }

      // 2. Obtener asignaciones activas actuales
      const asigActuales = await cliente.query(
        `SELECT id, almacen_id, nivel_edificio_id, fila, columna, codigo_cuadrante
         FROM operacion.asignaciones_cuadrantes_inventario
         WHERE organizacion_id = $1 AND movimiento_id = $2 AND estado = 'activo'`,
        [contexto.organizacionId, dto.movimientoOrigenId],
      );
      if (asigActuales.rows.length === 0) {
        throw new BadRequestException('El movimiento de origen no tiene cuadrantes activos asignados para reubicar.');
      }

      // 3. Resolver Nivel y Piso Destino
      let nivelDestinoId =
        dto.nivelEdificioDestinoId && ES_UUID_REGEX.test(dto.nivelEdificioDestinoId)
          ? dto.nivelEdificioDestinoId
          : undefined;
      let pisoDestinoNum =
        dto.pisoDestinoNumero && !isNaN(Number(dto.pisoDestinoNumero))
          ? Number(dto.pisoDestinoNumero)
          : 1;

      if (!nivelDestinoId && dto.pisoDestinoNumero && typeof dto.pisoDestinoNumero === 'string' && ES_UUID_REGEX.test(dto.pisoDestinoNumero)) {
        nivelDestinoId = dto.pisoDestinoNumero;
      }
      if (!nivelDestinoId && dto.nivelEdificioDestinoId && !isNaN(Number(dto.nivelEdificioDestinoId))) {
        pisoDestinoNum = Number(dto.nivelEdificioDestinoId);
      }

      if (nivelDestinoId) {
        const nRes = await cliente.query(
          `SELECT id, piso_numero FROM operacion.niveles_edificio WHERE organizacion_id = $1 AND almacen_id = $2 AND id = $3 AND esta_activo = true`,
          [contexto.organizacionId, dto.almacenDestinoId, nivelDestinoId],
        );
        if (nRes.rows.length > 0) {
          pisoDestinoNum = nRes.rows[0].piso_numero;
        } else {
          throw new NotFoundException(`El nivel de destino ${nivelDestinoId} no existe o no está activo en el almacén.`);
        }
      } else {
        const nRes = await cliente.query(
          `SELECT id, piso_numero FROM operacion.niveles_edificio WHERE organizacion_id = $1 AND almacen_id = $2 AND piso_numero = $3 AND esta_activo = true LIMIT 1`,
          [contexto.organizacionId, dto.almacenDestinoId, pisoDestinoNum],
        );
        if (nRes.rows.length > 0) {
          nivelDestinoId = nRes.rows[0].id;
          pisoDestinoNum = nRes.rows[0].piso_numero;
        } else {
          throw new NotFoundException(`El piso ${pisoDestinoNum} no existe en el almacén de destino.`);
        }
      }

      // 3.1. Validar que vengan cuadrantes destino
      if (!dto.cuadrantesDestino || dto.cuadrantesDestino.length === 0) {
        throw new BadRequestException('Debe seleccionar al menos un cuadrante de destino.');
      }

      // Bloqueo compartido del almacén destino para impedir desactivación concurrente (P34)
      const almDestLockRes = await cliente.query(
        `SELECT id, esta_activo FROM operacion.almacenes
         WHERE organizacion_id = $1 AND id = $2 FOR SHARE`,
        [contexto.organizacionId, dto.almacenDestinoId],
      );
      if (almDestLockRes.rows.length === 0 || !almDestLockRes.rows[0].esta_activo) {
        throw new ConflictException(
          'El almacén de destino no existe o se encuentra inactivo/archivado.',
        );
      }

      const soportaMascara = await this.transaccional.soportaMascaraSubceldas(cliente);
      const destinosNormalizados = consolidarCuadrantesPorCoordenada(dto.cuadrantesDestino);
      if (!soportaMascara && destinosNormalizados.some((c) => c.mascaraSubceldas !== MASCARA_COMPLETA_25)) {
        throw new BadRequestException(
          'La base de datos activa opera únicamente a resolución de 50 cm (requiere migración 18 de microceldas 10 cm).',
        );
      }

      // 4. Validar conflicto en cuadrantes/microceldas destino (TEC-02 + HAL-078 10cm)
      // Serializar concurrencia por coordenada física ordenada en destino antes de leer estado activo
      await this.bloquearCeldasPorCoordenada(
        cliente,
        contexto.organizacionId,
        dto.almacenDestinoId,
        nivelDestinoId,
        destinosNormalizados,
      );
      for (const celda of destinosNormalizados) {
        if (soportaMascara) {
          const conflictos = await cliente.query(
            `SELECT codigo_cuadrante, movimiento_id, mascara_subceldas
             FROM operacion.asignaciones_cuadrantes_inventario
             WHERE organizacion_id = $1 AND almacen_id = $2 AND nivel_edificio_id = $3
               AND fila = $4 AND columna = $5 AND estado = 'activo'`,
            [contexto.organizacionId, dto.almacenDestinoId, nivelDestinoId, celda.fila, celda.columna],
          );
          for (const row of conflictos.rows) {
            if (row.movimiento_id === dto.movimientoOrigenId) continue;
            const mascaraExistente = Number(row.mascara_subceldas ?? MASCARA_COMPLETA_25);
            const colision = mascaraExistente & celda.mascaraSubceldas;
            if (colision !== 0) {
              throw new ConflictException(
                `El cuadrante de destino ${celda.codigo || row.codigo_cuadrante} presenta solapamiento en microceldas (${formatearSubceldasLista(colision)}) con otra mercancía activa.`,
              );
            }
          }
        } else {
          const conflicto = await cliente.query(
            `SELECT codigo_cuadrante, movimiento_id FROM operacion.asignaciones_cuadrantes_inventario
             WHERE organizacion_id = $1 AND almacen_id = $2 AND nivel_edificio_id = $3
               AND fila = $4 AND columna = $5 AND estado = 'activo' LIMIT 1`,
            [contexto.organizacionId, dto.almacenDestinoId, nivelDestinoId, celda.fila, celda.columna],
          );
          if (conflicto.rows.length > 0 && conflicto.rows[0].movimiento_id !== dto.movimientoOrigenId) {
            throw new ConflictException(
              `El cuadrante de destino ${celda.codigo || conflicto.rows[0].codigo_cuadrante} ya se encuentra ocupado por otra mercancía activa.`,
            );
          }
        }
      }

      // 5. Validar obligatoriamente cuadrantes destino contra zona de estiba en Diseñador CAD (RN-07)
      const { zonaId: zonaDestinoValidadaId } = await this.validarCuadrantesEnZonaEstibaCad(
        cliente,
        contexto,
        dto.almacenDestinoId,
        pisoDestinoNum,
        nivelDestinoId,
        destinosNormalizados,
      );
      const zonaDestinoId = zonaDestinoValidadaId;

      // 6. Marcar cuadrantes de origen como 'reubicado' (conservando su máscara histórica)
      await cliente.query(
        `UPDATE operacion.asignaciones_cuadrantes_inventario
         SET estado = 'reubicado', fecha_modificacion = now()
         WHERE organizacion_id = $1 AND movimiento_id = $2 AND estado = 'activo'`,
        [contexto.organizacionId, dto.movimientoOrigenId],
      );

      // 7. Insertar nuevas asignaciones activas en destino
      try {
        for (const celda of destinosNormalizados) {
          if (soportaMascara) {
            await cliente.query(
              `INSERT INTO operacion.asignaciones_cuadrantes_inventario (
                 organizacion_id, movimiento_id, almacen_id, nivel_edificio_id, zona_id,
                 fila, columna, codigo_cuadrante, estado, expediente_documental_id, usuario_creacion_id,
                 mascara_subceldas, resolucion_cm
               )
               VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'activo', $9, $10, $11, $12)`,
              [
                contexto.organizacionId,
                dto.movimientoOrigenId,
                dto.almacenDestinoId,
                nivelDestinoId,
                zonaDestinoId || null,
                celda.fila,
                celda.columna,
                celda.codigo,
                origen.expediente_documental_id || null,
                contexto.usuarioId,
                celda.mascaraSubceldas,
                celda.resolucionCm,
              ],
            );
          } else {
            await cliente.query(
              `INSERT INTO operacion.asignaciones_cuadrantes_inventario (
                 organizacion_id, movimiento_id, almacen_id, nivel_edificio_id, zona_id,
                 fila, columna, codigo_cuadrante, estado, expediente_documental_id, usuario_creacion_id
               )
               VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'activo', $9, $10)`,
              [
                contexto.organizacionId,
                dto.movimientoOrigenId,
                dto.almacenDestinoId,
                nivelDestinoId,
                zonaDestinoId || null,
                celda.fila,
                celda.columna,
                celda.codigo,
                origen.expediente_documental_id || null,
                contexto.usuarioId,
              ],
            );
          }
        }
      } catch (err: any) {
        if (this.esErrorSolapamientoSubceldas(err)) {
          throw new ConflictException(
            'Conflicto concurrente en destino: una o más microceldas/cuadrantes ya fueron ocupados.',
          );
        }
        throw err;
      }

      // 8. Actualizar almacén vinculado en expediente documental si está vinculado
      if (origen.expediente_documental_id) {
        await cliente.query(
          `UPDATE operacion.expedientes_documentales
           SET almacen_id = $2, fecha_modificacion = now()
           WHERE organizacion_id = $1 AND id = $3`,
          [contexto.organizacionId, dto.almacenDestinoId, origen.expediente_documental_id],
        );
      }

      const microceldasReubicadas = destinosNormalizados.reduce(
        (acc, c) => acc + contarBits25(c.mascaraSubceldas),
        0,
      );

      return {
        mensaje: 'Mercancía reubicada exitosamente.',
        movimientoId: dto.movimientoOrigenId,
        almacenDestinoId: dto.almacenDestinoId,
        pisoDestinoNumero: pisoDestinoNum,
        cuadrantesReubicados: destinosNormalizados,
        celdasReubicadas: destinosNormalizados.length,
        microceldasReubicadas,
        superficieReubicadaM2: Number((microceldasReubicadas * AREA_MICROCELDA_M2).toFixed(2)),
      };
    });
  }

  // ==========================================
  // SALIDA DE MERCANCÍA DEL DEPÓSITO (W-10)
  // ==========================================
  async registrarSalidaDeposito(
    contexto: Partial<ContextoUsuario>,
    dto: RegistrarSalidaDepositoDto,
  ): Promise<any> {
    return await this.transaccional.ejecutarEnTransaccion(contexto, async (cliente) => {
      if (!Number.isFinite(Number(dto.cantidadSalida)) || Number(dto.cantidadSalida) <= 0) {
        throw new BadRequestException('La cantidad a retirar debe ser mayor a 0.');
      }

      // Bloqueo transaccional sin FOR UPDATE sobre tabla inmutable RLS (movimientos_inventario)
      await cliente.query(`SELECT pg_advisory_xact_lock(hashtext($1::text))`, [dto.movimientoOrigenId]);

      // 1. Obtener movimiento de origen y validar
      const movOrig = await cliente.query(
        `SELECT m.id, m.tipo, m.cliente_nombre, m.numero_ingreso, m.numero_manifiesto,
                m.expediente_documental_id, m.informacion_general_id, asi.partida_mercancia_id, asi.cantidad, asi.ubicacion_id
         FROM operacion.movimientos_inventario m
         JOIN operacion.asientos_inventario asi ON (asi.organizacion_id, asi.movimiento_id) = (m.organizacion_id, m.id)
         WHERE m.organizacion_id = $1 AND m.id = $2
         LIMIT 1`,
        [contexto.organizacionId, dto.movimientoOrigenId],
      );
      if (movOrig.rows.length === 0) {
        throw new NotFoundException('Movimiento de origen no encontrado.');
      }
      const origen = movOrig.rows[0];
      if (origen.tipo !== 'ingreso') {
        throw new BadRequestException('Solo se puede registrar salida a partir de un movimiento de ingreso.');
      }

      // 2. Calcular saldo disponible actual de la partida
      const saldoRes = await cliente.query(
        `SELECT COALESCE(SUM(cantidad), 0)::numeric AS saldo
         FROM operacion.asientos_inventario
         WHERE organizacion_id = $1 AND partida_mercancia_id = $2`,
        [contexto.organizacionId, origen.partida_mercancia_id],
      );
      const saldoActual = Number(saldoRes.rows[0]?.saldo || 0);
      if (saldoActual <= 0) {
        throw new BadRequestException(
          'Este ingreso ya completó su salida física (saldo disponible 0). No admite nuevas salidas.',
        );
      }
      if (dto.cantidadSalida > saldoActual) {
        throw new BadRequestException(
          `La cantidad a retirar (${dto.cantidadSalida}) excede el saldo disponible actual (${saldoActual}).`,
        );
      }

      // 3. Registrar movimiento de salida
      const claveIdem = dto.claveIdempotencia || `${Date.now()}-${Math.random()}`;
      const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      const claveUuid = uuidRegex.test(claveIdem)
        ? claveIdem
        : (await cliente.query(`SELECT gen_random_uuid() AS id`)).rows[0].id;

      const numSalida = dto.numeroSalida?.trim() || `SAL-${Date.now().toString().slice(-6)}`;
      const motivoSalida = dto.motivo?.trim() || `Salida N° ${numSalida} de ${origen.numero_ingreso || 'Ingreso'}`;
      const docSalidaExpedienteId = dto.documentoSalidaId || origen.expediente_documental_id || null;

      // 3. Registrar movimiento de salida de forma inmutable con metadatos completos
      const salidaIns = await cliente.query(
        `INSERT INTO operacion.movimientos_inventario (
           organizacion_id, tipo, motivo, clave_idempotencia, documento_id,
           usuario_creacion_id, expediente_documental_id, cliente_nombre,
           numero_ingreso, numero_manifiesto, informacion_general_id
         ) VALUES ($1, 'salida', $2, $3, NULL, seguridad.obtener_usuario_actual(), $4, $5, $6, $7, $8)
         RETURNING id`,
        [
          contexto.organizacionId,
          motivoSalida,
          claveUuid,
          docSalidaExpedienteId,
          origen.cliente_nombre,
          numSalida,
          origen.numero_manifiesto || null,
          origen.informacion_general_id || null,
        ],
      );
      const salidaMovimientoId = salidaIns.rows[0].id;

      // 4. Registrar asiento contable negativo de salida en asientos_inventario
      const cantidadNegativa = -Math.abs(Number(dto.cantidadSalida));
      await cliente.query(
        `INSERT INTO operacion.asientos_inventario (
           organizacion_id, movimiento_id, partida_mercancia_id, ubicacion_id,
           cantidad, usuario_creacion_id
         ) VALUES ($1, $2, $3, $4, $5, seguridad.obtener_usuario_actual())`,
        [
          contexto.organizacionId,
          salidaMovimientoId,
          origen.partida_mercancia_id,
          origen.ubicacion_id,
          cantidadNegativa,
        ],
      );

      // 5. Liberar cuadrantes / microceldas según salida total o parcial
      const soportaMascara = await this.transaccional.soportaMascaraSubceldas(cliente);
      const nuevoSaldo = saldoActual - dto.cantidadSalida;
      const esTotal = dto.liberarTodo === true || nuevoSaldo <= 0.0001;
      let cuadrantesLiberados = 0;

      if (esTotal) {
        // Salida total: liberar TODOS los cuadrantes activos del movimiento preservando su máscara histórica
        const libRes = await cliente.query(
          `UPDATE operacion.asignaciones_cuadrantes_inventario
           SET estado = 'liberado',
               documento_salida_id = $3,
               fecha_modificacion = now()
           WHERE organizacion_id = $1 AND movimiento_id = $2 AND estado = 'activo'`,
          [contexto.organizacionId, dto.movimientoOrigenId, docSalidaExpedienteId],
        );
        cuadrantesLiberados = libRes.rowCount || 0;
      } else if (dto.cuadrantesLiberar && dto.cuadrantesLiberar.length > 0) {
        const coordsSubceldaExplicita = new Set<string>();
        for (const raw of dto.cuadrantesLiberar) {
          if (
            raw.mascaraSubceldas !== undefined ||
            (Array.isArray(raw.subceldas) && raw.subceldas.length > 0)
          ) {
            coordsSubceldaExplicita.add(`${raw.fila}-${raw.columna}`);
          }
        }
        const liberacionesNormalizadas = consolidarCuadrantesPorCoordenada(dto.cuadrantesLiberar);

        if (!soportaMascara && coordsSubceldaExplicita.size > 0 && liberacionesNormalizadas.some((c) => c.mascaraSubceldas !== MASCARA_COMPLETA_25)) {
          throw new BadRequestException(
            'La base de datos activa opera únicamente a resolución de 50 cm (requiere migración 18 para liberación parcial de 10 cm).',
          );
        }

        // Salida parcial con cuadrantes o microceldas específicas a liberar
        for (const c of liberacionesNormalizadas) {
          if (!soportaMascara) {
            const updRes = await cliente.query(
              `UPDATE operacion.asignaciones_cuadrantes_inventario
               SET estado = 'liberado',
                   documento_salida_id = $5,
                   fecha_modificacion = now()
               WHERE organizacion_id = $1 AND movimiento_id = $2
                 AND fila = $3 AND columna = $4 AND estado = 'activo'`,
              [contexto.organizacionId, dto.movimientoOrigenId, c.fila, c.columna, docSalidaExpedienteId],
            );
            if (!updRes.rowCount || updRes.rowCount === 0) {
              throw new BadRequestException(
                `El cuadrante Fila ${c.fila + 1}, Columna ${c.columna + 1} no pertenece al movimiento activo o ya fue liberado.`,
              );
            }
            cuadrantesLiberados += updRes.rowCount;
          } else {
            const actRes = await cliente.query(
              `SELECT id, almacen_id, nivel_edificio_id, zona_id, codigo_cuadrante,
                      expediente_documental_id, mascara_subceldas, resolucion_cm
               FROM operacion.asignaciones_cuadrantes_inventario
               WHERE organizacion_id = $1 AND movimiento_id = $2
                 AND fila = $3 AND columna = $4 AND estado = 'activo'
               LIMIT 1
               FOR UPDATE`,
              [contexto.organizacionId, dto.movimientoOrigenId, c.fila, c.columna],
            );
            if (actRes.rows.length === 0) {
              throw new BadRequestException(
                `El cuadrante Fila ${c.fila + 1}, Columna ${c.columna + 1} no pertenece al movimiento activo o ya fue liberado.`,
              );
            }
            const actRow = actRes.rows[0];
            const mascaraActual = Number(actRow.mascara_subceldas ?? MASCARA_COMPLETA_25);
            const esExplicitoSub = coordsSubceldaExplicita.has(`${c.fila}-${c.columna}`);
            const mascaraLiberar = esExplicitoSub ? c.mascaraSubceldas : mascaraActual;

            if (esExplicitoSub && (mascaraActual & mascaraLiberar) !== mascaraLiberar) {
              throw new BadRequestException(
                `Las microceldas solicitadas para liberar en ${c.codigo || actRow.codigo_cuadrante} no pertenecen por completo a este movimiento activo.`,
              );
            }

            const mascaraRestante = mascaraActual & ~mascaraLiberar;
            if (mascaraRestante === 0) {
              await cliente.query(
                `UPDATE operacion.asignaciones_cuadrantes_inventario
                 SET estado = 'liberado',
                     documento_salida_id = $3,
                     fecha_modificacion = now()
                 WHERE organizacion_id = $1 AND id = $2`,
                [contexto.organizacionId, actRow.id, docSalidaExpedienteId],
              );
              cuadrantesLiberados += 1;
            } else {
              await cliente.query(
                `UPDATE operacion.asignaciones_cuadrantes_inventario
                 SET mascara_subceldas = $3,
                     resolucion_cm = 10,
                     fecha_modificacion = now()
                 WHERE organizacion_id = $1 AND id = $2`,
                [contexto.organizacionId, actRow.id, mascaraRestante],
              );
              await cliente.query(
                `INSERT INTO operacion.asignaciones_cuadrantes_inventario (
                   organizacion_id, movimiento_id, almacen_id, nivel_edificio_id, zona_id,
                   fila, columna, codigo_cuadrante, estado, expediente_documental_id,
                   documento_salida_id, usuario_creacion_id, mascara_subceldas, resolucion_cm
                 )
                 VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'liberado', $9, $10, $11, $12, 10)`,
                [
                  contexto.organizacionId,
                  dto.movimientoOrigenId,
                  actRow.almacen_id,
                  actRow.nivel_edificio_id,
                  actRow.zona_id,
                  c.fila,
                  c.columna,
                  actRow.codigo_cuadrante,
                  actRow.expediente_documental_id,
                  docSalidaExpedienteId,
                  contexto.usuarioId,
                  mascaraLiberar,
                ],
              );
              cuadrantesLiberados += 1;
            }
          }
        }
      }

      // 6. Si se adjuntó documento PDF de salida, guardarlo y asociarlo al movimiento y expediente
      let documentoSalidaCreadoId: string | null = null;
      if (dto.archivoBase64Salida && dto.nombreArchivoSalida) {
        const cleanBase64 = dto.archivoBase64Salida.replace(/^data:[^;]+;base64,/, '');
        const buffer = Buffer.from(cleanBase64, 'base64');
        const tamanoBytes = buffer.length;
        const huellaSha256 = crypto.createHash('sha256').update(buffer).digest('hex');
        const nombreLimpio = path.basename(dto.nombreArchivoSalida);

        const rutaBase =
          process.env.RUTA_ALMACENAMIENTO_LOCAL ||
          path.resolve(process.cwd(), '../Base_Datos_Gestion_Operativa_v06/datos/archivos');
        const carpetaContenedor = path.join(rutaBase, 'archivo-documental');
        if (!fs.existsSync(carpetaContenedor)) {
          fs.mkdirSync(carpetaContenedor, { recursive: true });
        }

        const claveObjeto = `${crypto.randomUUID()}-${nombreLimpio}`;
        const rutaFisica = path.join(carpetaContenedor, claveObjeto);
        await fs.promises.writeFile(rutaFisica, buffer);

        // Crear registro en operacion.documentos
        const docRes = await cliente.query(
          `INSERT INTO operacion.documentos (
            organizacion_id, modulo, titulo, propietario_id, estado, usuario_creacion_id
          ) VALUES ($1, 'M03', $2, seguridad.obtener_usuario_actual(), 'activo', seguridad.obtener_usuario_actual())
          RETURNING id`,
          [contexto.organizacionId, nombreLimpio],
        );
        documentoSalidaCreadoId = docRes.rows[0].id;

        // Crear versión de documento
        await cliente.query(
          `INSERT INTO operacion.versiones_documentos (
            organizacion_id, usuario_creacion_id, documento_id, numero_version,
            contenedor_id, proveedor_almacenamiento, clave_objeto, nombre_original,
            tipo_mime, tamano_bytes, huella_sha256, estado
          ) VALUES ($1, seguridad.obtener_usuario_actual(), $2, 1, 'archivo-documental', 'local', $3, $4, 'application/pdf', $5, $6, 'cargado')`,
          [
            contexto.organizacionId,
            documentoSalidaCreadoId,
            claveObjeto,
            nombreLimpio,
            tamanoBytes,
            huellaSha256,
          ],
        );

        // Asociar a adjuntos de expediente si existe expediente asociado
        if (docSalidaExpedienteId) {
          await cliente.query(
            `INSERT INTO operacion.adjuntos_expedientes_documentales (
              organizacion_id, expediente_id, documento_id, nombre_archivo,
              tamano_bytes, tipo_mime, ruta_objeto, version_archivo, usuario_creacion_id,
              tipo_adjunto, movimiento_id, numero_documento_salida, fecha_documento_salida, observaciones
            ) VALUES ($1, $2, $3, $4, $5, 'application/pdf', $6, 1, seguridad.obtener_usuario_actual(),
              'salida', $7, $8, $9, $10)`,
            [
              contexto.organizacionId,
              docSalidaExpedienteId,
              documentoSalidaCreadoId,
              nombreLimpio,
              tamanoBytes,
              claveObjeto,
              salidaMovimientoId,
              dto.numeroDocumentoSalida || numSalida,
              dto.fechaDocumentoSalida || null,
              dto.observacionesDocumentoSalida || dto.motivo || null,
            ],
          );
        }

        // Vincular documento_id en movimientos_inventario de salida
        await cliente.query(
          `UPDATE operacion.movimientos_inventario
           SET documento_id = $3
           WHERE organizacion_id = $1 AND id = $2`,
          [contexto.organizacionId, salidaMovimientoId, documentoSalidaCreadoId],
        );
      }

      // 7. Actualizar timestamp en expediente documental M06 sin mutar estado documental (T-01, COR-08)
      if (origen.expediente_documental_id) {
        await cliente.query(
          `UPDATE operacion.expedientes_documentales
           SET fecha_modificacion = now()
           WHERE organizacion_id = $1 AND id = $2`,
          [contexto.organizacionId, origen.expediente_documental_id],
        );
      }

      return {
        mensaje: esTotal ? 'Salida total registrada y cuadrantes liberados.' : 'Salida parcial registrada.',
        movimientoSalidaId: salidaMovimientoId,
        documentoSalidaId: documentoSalidaCreadoId,
        saldoRestante: nuevoSaldo,
        cuadrantesLiberados,
        esSalidaTotal: esTotal,
      };
    });
  }

  /**
   * Validación arquitectónica de pertenencia de cuadrantes/microceldas (10×10 cm)
   * al perímetro físico del piso y a una única zona de estiba CAD válida (RN-01 a RN-07).
   */
  private async validarCuadrantesEnZonaEstibaCad(
    cliente: any,
    contexto: Partial<ContextoUsuario>,
    almacenId: string,
    pisoNumero: number,
    nivelEdificioId: string | undefined,
    cuadrantes: Array<{ fila: number; columna: number; codigo?: string; mascaraSubceldas?: number }>,
  ): Promise<{ zonaId: string; zonaNombre: string }> {
    const almRes = await cliente.query(
      `SELECT id, nombre, COALESCE(forma, 'rectangular') AS forma,
              ancho_m::float AS ancho_m, largo_m::float AS largo_m, vertices
       FROM operacion.almacenes
       WHERE organizacion_id = $1 AND id = $2 AND esta_activo = true`,
      [contexto.organizacionId, almacenId],
    );
    if (almRes.rows.length === 0) {
      throw new NotFoundException('Almacén no encontrado o inactivo.');
    }
    const alm = almRes.rows[0];
    const ancho = Number(alm.ancho_m || 20);
    const largo = Number(alm.largo_m || 13);
    const cols = cols50DeAncho(ancho);
    const rows = rows50DeLargo(largo);
    const polyBase = construirPoligonoAlmacen(alm.forma, ancho, largo, alm.vertices);

    let polyPiso = polyBase;
    if (nivelEdificioId) {
      const nRes = await cliente.query(
        `SELECT poligono, COALESCE(retiro_m, 0.0)::float AS retiro_m FROM operacion.niveles_edificio
         WHERE organizacion_id = $1 AND id = $2`,
        [contexto.organizacionId, nivelEdificioId],
      );
      if (nRes.rows.length > 0) {
        const nRow = nRes.rows[0];
        if (Array.isArray(nRow.poligono) && nRow.poligono.length >= 3) {
          polyPiso = nRow.poligono;
        } else if (Number(nRow.retiro_m || 0) > 0 && pisoNumero > 1) {
          polyPiso = aplicarRetiroPoligono(polyBase, Number(nRow.retiro_m));
        }
      }
    }
    const perimetro = calcularMascarasPerimetroPorCelda50(ancho, largo, polyPiso);

    const planoRes = await cliente.query(
      `SELECT id, datos_malla FROM operacion.versiones_planos
       WHERE organizacion_id = $1 AND almacen_id = $2
       ORDER BY (datos_malla IS NOT NULL AND datos_malla != '{}'::jsonb) DESC, numero_revision DESC
       LIMIT 1`,
      [contexto.organizacionId, almacenId],
    );

    const datosMalla = planoRes.rows[0]?.datos_malla;
    if (!datosMalla || !datosMalla.groups || typeof datosMalla.groups !== 'object') {
      throw new BadRequestException(
        `El almacén «${alm.nombre}» no dispone de zonas de estiba configuradas en el Diseñador CAD. Debe crear y guardar una zona de estiba antes de registrar o reubicar mercancía (RN-01, RN-02).`,
      );
    }

    const gruposPiso = obtenerGruposDeduplicadosDePiso(datosMalla.groups, pisoNumero, nivelEdificioId);
    if (gruposPiso.length === 0) {
      throw new BadRequestException(
        `El Piso ${pisoNumero} del almacén «${alm.nombre}» no tiene zonas de estiba configuradas en el Diseñador CAD (RN-02).`,
      );
    }

    let grupoEstibaSeleccionado: any = null;

    for (const celda of cuadrantes) {
      if (celda.fila < 0 || celda.fila >= rows || celda.columna < 0 || celda.columna >= cols) {
        throw new BadRequestException(
          `El cuadrante ${celda.codigo || `Fila ${celda.fila + 1}, Columna ${celda.columna + 1}`} está fuera de los límites de la cuadrícula del almacén (${cols} cols x ${rows} filas).`,
        );
      }

      const cellIndex = celda.fila * cols + celda.columna;
      const mascaraSol = Number(celda.mascaraSubceldas ?? MASCARA_COMPLETA_25) & MASCARA_COMPLETA_25;
      const mascaraPerimetro = perimetro.mascaras[cellIndex] ?? 0;

      if ((mascaraSol & ~mascaraPerimetro) !== 0 && mascaraSol !== MASCARA_COMPLETA_25) {
        throw new BadRequestException(
          `El cuadrante ${celda.codigo || `F${celda.fila + 1}-C${celda.columna + 1}`} incluye microceldas de 10 cm fuera del perímetro físico real del almacén (${ancho}×${largo} m).`,
        );
      }

      for (let subIdx = 0; subIdx < 25; subIdx++) {
        if ((mascaraSol & (1 << subIdx)) === 0) continue;
        const grupoBit =
          mascaraSol === MASCARA_COMPLETA_25
            ? encontrarGrupoParaMicrocelda(gruposPiso, cellIndex, subIdx)
            : encontrarGrupoParaMicrocelda(gruposPiso, cellIndex, subIdx, mascaraPerimetro);

        if (!grupoBit) {
          throw new BadRequestException(
            `El cuadrante ${celda.codigo || `Fila ${celda.fila + 1}, Columna ${celda.columna + 1}`} contiene microceldas que no pertenecen a ninguna zona válida configurada en el Diseñador CAD (RN-03).`,
          );
        }

        if (grupoBit.type !== 'estiba') {
          throw new BadRequestException(
            `El cuadrante ${celda.codigo || `Fila ${celda.fila + 1}, Columna ${celda.columna + 1}`} invade una zona de ${grupoBit.type} («${grupoBit.name}»). Solo se permite registrar o reubicar mercancía en zonas de estiba (RN-03).`,
          );
        }

        if (!grupoEstibaSeleccionado) {
          grupoEstibaSeleccionado = grupoBit;
        } else if (
          (grupoBit.id || grupoBit.name) !==
          (grupoEstibaSeleccionado.id || grupoEstibaSeleccionado.name)
        ) {
          throw new BadRequestException(
            `Todos los cuadrantes y microceldas seleccionados deben pertenecer a una misma zona de estiba. Se detectó mezcla entre «${grupoEstibaSeleccionado.name}» y «${grupoBit.name}» (RN-04).`,
          );
        }
      }
    }

    if (!grupoEstibaSeleccionado) {
      throw new BadRequestException('No se identificó una zona de estiba válida para los cuadrantes seleccionados.');
    }

    // 5. Resolver o persistir la zona correspondiente en operacion.zonas
    const codZona =
      'ZON-' +
      (grupoEstibaSeleccionado.id || 'EST').replace(/[^a-zA-Z0-9]/g, '').slice(0, 15).toUpperCase();
    const zonaRow = await cliente.query(
      `SELECT id FROM operacion.zonas
       WHERE organizacion_id = $1 AND almacen_id = $2
         AND (codigo = $3 OR LOWER(nombre) = LOWER($4))
         AND esta_activo = true
       LIMIT 1`,
      [contexto.organizacionId, almacenId, codZona, grupoEstibaSeleccionado.name],
    );

    let zonaIdFinal: string;
    if (zonaRow.rows.length > 0) {
      zonaIdFinal = zonaRow.rows[0].id;
    } else {
      const nuevaZona = await cliente.query(
        `INSERT INTO operacion.zonas (
           organizacion_id, almacen_id, codigo, nombre, finalidad, esta_activo, usuario_creacion_id
         ) VALUES ($1, $2, $3, $4, 'almacenamiento', true, $5)
         RETURNING id`,
        [contexto.organizacionId, almacenId, codZona, grupoEstibaSeleccionado.name, contexto.usuarioId],
      );
      zonaIdFinal = nuevaZona.rows[0].id;
    }

    return { zonaId: zonaIdFinal, zonaNombre: grupoEstibaSeleccionado.name };
  }

  /**
   * Serializa operaciones concurrentes sobre las mismas coordenadas físicas (fila, columna)
   * en orden determinístico para prevenir condiciones de carrera READ COMMITTED y deadlocks.
   */
  private async bloquearCeldasPorCoordenada(
    cliente: any,
    organizacionId: UUID | undefined,
    almacenId: string,
    nivelId: string,
    celdas: Array<{ fila: number; columna: number }>,
  ): Promise<void> {
    if (!organizacionId || !celdas || celdas.length === 0) return;
    const unicas = new Map<string, { fila: number; columna: number }>();
    for (const c of celdas) {
      const f = Number(c.fila);
      const col = Number(c.columna);
      if (!Number.isInteger(f) || !Number.isInteger(col)) continue;
      const key = `${f}:${col}`;
      if (!unicas.has(key)) unicas.set(key, { fila: f, columna: col });
    }
    const ordenadas = Array.from(unicas.values()).sort((a, b) =>
      a.fila !== b.fila ? a.fila - b.fila : a.columna - b.columna,
    );
    const prefijo = `${organizacionId}:${almacenId}:${nivelId}`;
    for (const c of ordenadas) {
      await cliente.query(
        `SELECT pg_advisory_xact_lock(hashtext($1::text), ($2::int * 10000 + $3::int))`,
        [prefijo, c.fila, c.columna],
      );
    }
  }

  /**
   * Detecta violaciones de unicidad o exclusión GiST (23505 / 23P01) sobre subceldas o cuadrantes activos.
   */
  private esErrorSolapamientoSubceldas(err: any): boolean {
    const code = err?.code;
    if (code !== '23505' && code !== '23P01') return false;
    const msg = String(err?.message || '');
    const constraint = String(err?.constraint || '');
    return (
      code === '23P01' ||
      msg.includes('CONFLICTO_SOLAPAMIENTO_SUBCELDAS') ||
      constraint.includes('asignaciones_cuadrantes')
    );
  }
}

