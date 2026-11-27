import { Injectable, ForbiddenException } from '@nestjs/common';
import { ContextoTransaccionalService } from '@infraestructura/base-datos/contexto-transaccional.service';
import { ContextoUsuario, UUID } from '@compartido/tipos/comunes';
import {
  AREA_MICROCELDA_M2,
  MASCARA_COMPLETA_25,
  contarBits25,
} from '@modulos/inventarios/dominio/mascara-subceldas.util';
import {
  InteligenciaEspacialService,
  MetricasAlmacenEspacialDto,
  MetricasPisoEspacialDto,
  MetricasZonaEspacialDto,
  ResultadoBusquedaEspacioDto,
} from '@modulos/almacenes/aplicacion/inteligencia-espacial.service';

export interface AccionAsistenteLogistico {
  tipo: 'ver_mapa_m03' | 'enfocar_zona_m03' | 'abrir_expediente_m06' | 'abrir_pdf_m06';
  etiqueta: string;
  almacenId?: string;
  nivelEdificioId?: string;
  pisoNumero?: number;
  zonaId?: string;
  movimientoId?: string;
  expedienteId?: string;
  documentoId?: string;
  nombreArchivo?: string;
  versionArchivo?: string | number;
  tamanoBytes?: number;
  busqueda?: string;
}

@Injectable()
export class HerramientasAsistenteService {
  constructor(
    private readonly db: ContextoTransaccionalService,
    private readonly inteligenciaEspacial: InteligenciaEspacialService,
  ) {}

  private esRolPrivilegiado(contexto: ContextoUsuario): boolean {
    const roles = (contexto.roles || []).map((r) => r.toLowerCase());
    return (
      roles.includes('administracion') ||
      roles.includes('administrador') ||
      roles.includes('gerencia')
    );
  }

  tienePermisoModulo(contexto: ContextoUsuario, modulo: 'M03' | 'M06'): boolean {
    if (this.esRolPrivilegiado(contexto)) return true;
    return (contexto.permisos || []).some(
      (p) =>
        p.modulo.toUpperCase() === modulo ||
        (p.modulo === 'transversal' && (p.accion === 'configurar' || p.accion === 'consultar')),
    );
  }

  private asegurarPermisoModulo(contexto: ContextoUsuario, modulo: 'M03' | 'M06') {
    if (!this.tienePermisoModulo(contexto, modulo)) {
      throw new ForbiddenException(
        `No cuenta con permisos para consultar información del módulo ${modulo}.`,
      );
    }
  }

  private async resolverAlmacenTarget(
    contexto: ContextoUsuario,
    almacenCodigoOId?: string,
  ): Promise<{ id: UUID; codigo: string; nombre: string } | null> {
    return this.db.ejecutarConsultaSegura(contexto, async (cliente) => {
      const res = await cliente.query(
        `SELECT id, codigo, nombre
         FROM operacion.almacenes
         WHERE organizacion_id = $1 AND esta_activo = true
         ORDER BY (codigo = 'ALM-LOA-COMPLEJO') DESC, codigo ASC`,
        [contexto.organizacionId],
      );
      if (res.rows.length === 0) return null;

      if (almacenCodigoOId && almacenCodigoOId.trim()) {
        const q = almacenCodigoOId.trim().toLowerCase();
        const hit = res.rows.find(
          (a: any) =>
            a.id.toLowerCase() === q ||
            a.codigo.toLowerCase() === q ||
            a.nombre.toLowerCase().includes(q),
        );
        if (hit) return hit;
      }

      return res.rows[0];
    });
  }

  // ============================================================================
  // HERRAMIENTA 1: buscarIngresos
  // ============================================================================
  async buscarIngresos(
    contexto: ContextoUsuario,
    params: { termino: string; almacenId?: string; soloActivos?: boolean },
  ) {
    this.asegurarPermisoModulo(contexto, 'M03');
    const termino = (params.termino || '').trim();
    return this.db.ejecutarConsultaSegura(contexto, async (cliente) => {
      const soportaMascara = await this.db.soportaMascaraSubceldas(cliente);
      const patron = `%${termino}%`;
      const queryParams: any[] = [contexto.organizacionId, patron];
      let filtroAlmacen = '';
      if (params.almacenId) {
        queryParams.push(params.almacenId);
        filtroAlmacen = `AND EXISTS (
          SELECT 1 FROM operacion.asignaciones_cuadrantes_inventario ac_f
          WHERE ac_f.movimiento_id = m.id AND ac_f.almacen_id = $${queryParams.length}
        )`;
      }

      const campoMascaraAgg = soportaMascara
        ? `COALESCE(json_agg(mascara_subceldas) FILTER (WHERE estado = 'activo'), '[]'::json) AS mascaras_activas`
        : `'[]'::json AS mascaras_activas`;

      const sql = `
        WITH saldos AS (
          SELECT partida_mercancia_id, COALESCE(SUM(cantidad), 0)::numeric AS saldo
          FROM operacion.asientos_inventario
          WHERE organizacion_id = $1
          GROUP BY partida_mercancia_id
        ),
        cuad_stats AS (
          SELECT
            movimiento_id,
            MAX(almacen_id::text)::uuid AS almacen_id,
            MAX(nivel_edificio_id::text)::uuid AS nivel_edificio_id,
            COUNT(*) FILTER (WHERE estado = 'activo')::int AS celdas_activas,
            COUNT(*) FILTER (WHERE estado = 'liberado')::int AS celdas_liberadas,
            ${campoMascaraAgg}
          FROM operacion.asignaciones_cuadrantes_inventario
          WHERE organizacion_id = $1 AND estado IN ('activo', 'liberado')
          GROUP BY movimiento_id
        )
        SELECT
          m.id AS "movimientoId",
          COALESCE(ig.numero_ingreso_operativo, ed.numero_ingreso_operativo, ed.numero_documento, m.numero_ingreso, LEFT(m.id::text, 8)) AS "numeroIngreso",
          COALESCE(ig.cliente_nombre, ed.cliente_nombre, m.cliente_nombre, 'Sin cliente') AS "clienteNombre",
          pr.nombre AS "producto",
          um.codigo AS "unidad",
          asi.cantidad::numeric AS "cantidadOriginal",
          GREATEST(0, COALESCE(s.saldo, asi.cantidad))::numeric AS "saldoDisponible",
          COALESCE(cs.celdas_activas, 0) AS "celdasActivas",
          COALESCE(cs.celdas_liberadas, 0) AS "celdasLiberadas",
          COALESCE(cs.mascaras_activas, '[]'::json) AS "mascarasActivas",
          alm.id AS "almacenId",
          alm.codigo AS "almacenCodigo",
          alm.nombre AS "almacenNombre",
          ne.id AS "nivelEdificioId",
          ne.piso_numero AS "pisoNumero",
          COALESCE(m.expediente_documental_id, ed.id) AS "expedienteId",
          m.fecha_creacion AS "fechaIngreso"
        FROM operacion.movimientos_inventario m
        JOIN operacion.asientos_inventario asi
          ON (asi.organizacion_id, asi.movimiento_id) = (m.organizacion_id, m.id)
        JOIN operacion.partidas_mercancia pt
          ON (pt.organizacion_id, pt.id) = (asi.organizacion_id, asi.partida_mercancia_id)
        JOIN operacion.productos pr
          ON (pr.organizacion_id, pr.id) = (pt.organizacion_id, pt.producto_id)
        JOIN operacion.unidades_medida um
          ON (um.organizacion_id, um.id) = (pr.organizacion_id, pr.unidad_medida_id)
        LEFT JOIN saldos s ON s.partida_mercancia_id = asi.partida_mercancia_id
        LEFT JOIN cuad_stats cs ON cs.movimiento_id = m.id
        LEFT JOIN operacion.almacenes alm ON alm.id = cs.almacen_id
        LEFT JOIN operacion.niveles_edificio ne ON ne.id = cs.nivel_edificio_id
        LEFT JOIN LATERAL (
          SELECT * FROM operacion.expedientes_documentales ed_s
          WHERE ed_s.organizacion_id = m.organizacion_id
            AND ed_s.eliminado_en IS NULL
            AND (ed_s.id = m.expediente_documental_id OR ed_s.movimiento_operativo_id = m.id)
          LIMIT 1
        ) ed ON TRUE
        LEFT JOIN LATERAL (
          SELECT * FROM operacion.informacion_general_ingresos ig_s
          WHERE ig_s.organizacion_id = m.organizacion_id
            AND (ig_s.id = ed.informacion_general_id OR ig_s.movimiento_operativo_id = m.id)
          LIMIT 1
        ) ig ON TRUE
        WHERE m.organizacion_id = $1
          AND m.tipo = 'ingreso'
          ${filtroAlmacen}
          AND (
            $2 = '%%'
            OR COALESCE(ig.numero_ingreso_operativo, ed.numero_ingreso_operativo, ed.numero_documento, m.numero_ingreso, '') ILIKE $2
            OR COALESCE(ig.cliente_nombre, ed.cliente_nombre, m.cliente_nombre, '') ILIKE $2
            OR COALESCE(pr.nombre, '') ILIKE $2
            OR COALESCE(pt.numero_lote, '') ILIKE $2
            OR m.id::text ILIKE $2
          )
        ORDER BY m.fecha_creacion DESC
        LIMIT 12
      `;

      const res = await cliente.query(sql, queryParams);
      const filas = res.rows.map((r: any) => {
        const saldo = Number(r.saldoDisponible || 0);
        const orig = Number(r.cantidadOriginal || 0);
        const estadoLogistico =
          saldo <= 0
            ? 'salida_completa'
            : saldo < orig
            ? 'salida_parcial'
            : 'en_deposito';
        const mascaras: number[] = Array.isArray(r.mascarasActivas) ? r.mascarasActivas : [];
        const microActivas =
          mascaras.length > 0
            ? mascaras.reduce((acc, m) => acc + contarBits25(Number(m ?? MASCARA_COMPLETA_25)), 0)
            : Number(r.celdasActivas || 0) * 25;
        return {
          ...r,
          cantidadOriginal: orig,
          saldoDisponible: saldo,
          microceldasActivas: microActivas,
          superficieActivaM2: Number((microActivas * AREA_MICROCELDA_M2).toFixed(2)),
          estadoLogistico,
        };
      });

      return params.soloActivos ? filas.filter((f: any) => f.saldoDisponible > 0) : filas;
    });
  }

  // ============================================================================
  // HERRAMIENTA 2: buscarIngresosCliente
  // ============================================================================
  async buscarIngresosCliente(contexto: ContextoUsuario, params: { cliente: string }) {
    const todos = await this.buscarIngresos(contexto, { termino: params.cliente });
    return {
      clienteConsultado: params.cliente,
      activosEnDeposito: todos.filter((r: any) => r.saldoDisponible > 0),
      historicosSalidaCompleta: todos.filter((r: any) => r.saldoDisponible <= 0),
    };
  }

  // ============================================================================
  // HERRAMIENTA 3: obtenerUbicacionIngreso
  // ============================================================================
  async obtenerUbicacionIngreso(contexto: ContextoUsuario, params: { codigoOId: string }) {
    this.asegurarPermisoModulo(contexto, 'M03');
    const buscado = (params.codigoOId || '').trim();

    const ingresoBase = await this.db.ejecutarConsultaSegura(contexto, async (cliente) => {
      const res = await cliente.query(
        `SELECT
           m.id AS "movimientoId",
           COALESCE(ig.numero_ingreso_operativo, ed.numero_ingreso_operativo, ed.numero_documento, m.numero_ingreso, LEFT(m.id::text, 8)) AS "numeroIngreso",
           COALESCE(ig.cliente_nombre, ed.cliente_nombre, m.cliente_nombre, 'Sin cliente') AS "clienteNombre",
           pr.nombre AS "producto",
           um.codigo AS "unidad",
           asi.cantidad::numeric AS "cantidadOriginal",
           asi.partida_mercancia_id AS "partidaId",
           COALESCE(m.expediente_documental_id, ed.id) AS "expedienteId",
           (
             SELECT COALESCE(SUM(ai.cantidad), 0)::numeric
             FROM operacion.asientos_inventario ai
             WHERE ai.organizacion_id = m.organizacion_id AND ai.partida_mercancia_id = asi.partida_mercancia_id
           ) AS "saldoDisponible"
         FROM operacion.movimientos_inventario m
         JOIN operacion.asientos_inventario asi
           ON (asi.organizacion_id, asi.movimiento_id) = (m.organizacion_id, m.id)
         JOIN operacion.partidas_mercancia pt
           ON (pt.organizacion_id, pt.id) = (asi.organizacion_id, asi.partida_mercancia_id)
         JOIN operacion.productos pr
           ON (pr.organizacion_id, pr.id) = (pt.organizacion_id, pt.producto_id)
         JOIN operacion.unidades_medida um
           ON (um.organizacion_id, um.id) = (pr.organizacion_id, pr.unidad_medida_id)
         LEFT JOIN LATERAL (
           SELECT * FROM operacion.expedientes_documentales ed_s
           WHERE ed_s.organizacion_id = m.organizacion_id
             AND ed_s.eliminado_en IS NULL
             AND (ed_s.id = m.expediente_documental_id OR ed_s.movimiento_operativo_id = m.id)
           LIMIT 1
         ) ed ON TRUE
         LEFT JOIN LATERAL (
           SELECT * FROM operacion.informacion_general_ingresos ig_s
           WHERE ig_s.organizacion_id = m.organizacion_id
             AND (ig_s.id = ed.informacion_general_id OR ig_s.movimiento_operativo_id = m.id)
           LIMIT 1
         ) ig ON TRUE
         WHERE m.organizacion_id = $1
           AND m.tipo = 'ingreso'
           AND (
             m.id::text = $2
             OR UPPER(COALESCE(ig.numero_ingreso_operativo, ed.numero_ingreso_operativo, ed.numero_documento, m.numero_ingreso, '')) = UPPER($2)
             OR COALESCE(ig.numero_ingreso_operativo, ed.numero_ingreso_operativo, ed.numero_documento, m.numero_ingreso, '') ILIKE $3
           )
         ORDER BY m.fecha_creacion DESC
         LIMIT 1`,
        [contexto.organizacionId, buscado, `%${buscado}%`],
      );
      if (res.rows.length === 0) return null;
      const ing = res.rows[0];

      const soportaMascara = await this.db.soportaMascaraSubceldas(cliente);
      const campoMascara = soportaMascara
        ? `,
           ac.mascara_subceldas::int AS "mascaraSubceldas",
           ac.resolucion_cm::int AS "resolucionCm"`
        : `,
           ${MASCARA_COMPLETA_25}::int AS "mascaraSubceldas",
           50::int AS "resolucionCm"`;
      const cuadRes = await cliente.query(
        `SELECT
           ac.almacen_id AS "almacenId",
           alm.codigo AS "almacenCodigo",
           alm.nombre AS "almacenNombre",
           ac.nivel_edificio_id AS "nivelEdificioId",
           ne.piso_numero AS "pisoNumero",
           ne.nombre AS "pisoNombre",
           ac.fila::int AS fila,
           ac.columna::int AS columna,
           ac.codigo_cuadrante AS "codigoCuadrante",
           ac.estado,
           ac.fecha_modificacion AS "fechaModificacion"${campoMascara}
         FROM operacion.asignaciones_cuadrantes_inventario ac
         JOIN operacion.almacenes alm ON alm.id = ac.almacen_id
         JOIN operacion.niveles_edificio ne ON ne.id = ac.nivel_edificio_id
         WHERE ac.organizacion_id = $1 AND ac.movimiento_id = $2
         ORDER BY (ac.estado = 'activo') DESC, ac.fila ASC, ac.columna ASC`,
        [contexto.organizacionId, ing.movimientoId],
      );

      return { ...ing, cuadrantes: cuadRes.rows };
    });

    if (!ingresoBase) return null;

    const saldo = Math.max(0, Number(ingresoBase.saldoDisponible || 0));
    const activos = ingresoBase.cuadrantes.filter((c: any) => c.estado === 'activo');
    const liberados = ingresoBase.cuadrantes.filter((c: any) => c.estado === 'liberado');
    const esActivo = saldo > 0 && activos.length > 0;
    const referencia = activos[0] || liberados[0] || null;

    // Identificar zona exacta desde InteligenciaEspacialService
    let zonaDetectada: { id: string; nombre: string } | null = null;
    if (referencia?.almacenId) {
      try {
        const met = await this.inteligenciaEspacial.calcularMetricasAlmacen(
          contexto,
          referencia.almacenId,
          referencia.nivelEdificioId,
        );
        for (const p of met.pisos) {
          for (const z of p.zonas) {
            if (z.ingresosActivos.some((x) => x.movimientoId === ingresoBase.movimientoId)) {
              zonaDetectada = { id: z.id, nombre: z.nombre };
              break;
            }
          }
          if (zonaDetectada) break;
        }
      } catch {
        // Opcional
      }
    }

      const microActivos = activos.reduce(
        (acc: number, c: any) => acc + contarBits25(Number(c.mascaraSubceldas ?? MASCARA_COMPLETA_25)),
        0,
      );
      return {
        movimientoId: ingresoBase.movimientoId,
        numeroIngreso: ingresoBase.numeroIngreso,
        clienteNombre: ingresoBase.clienteNombre,
        producto: ingresoBase.producto,
        unidad: ingresoBase.unidad,
        cantidadOriginal: Number(ingresoBase.cantidadOriginal),
        saldoDisponible: saldo,
        expedienteId: ingresoBase.expedienteId,
        tieneUbicacionActiva: esActivo,
        estadoUbicacion: esActivo
          ? 'activo_en_deposito'
          : saldo <= 0
          ? 'historico_salida_completa_celdas_liberadas'
          : 'sin_celdas_activas',
        almacenId: referencia?.almacenId || null,
        almacenCodigo: referencia?.almacenCodigo || null,
        almacenNombre: referencia?.almacenNombre || null,
        nivelEdificioId: referencia?.nivelEdificioId || null,
        pisoNumero: referencia?.pisoNumero || null,
        pisoNombre: referencia?.pisoNombre || null,
        zonaId: zonaDetectada?.id || null,
        zonaNombre: zonaDetectada?.nombre || null,
        cuadrantesActivos: activos.map((c: any) => c.codigoCuadrante),
        cantidadCuadrantesActivos: activos.length,
        microceldasActivas: microActivos,
        superficieOcupadaActivaM2: Number((microActivos * AREA_MICROCELDA_M2).toFixed(2)),
        cuadrantesHistoricosLiberados: liberados.map((c: any) => c.codigoCuadrante),
        cantidadCuadrantesHistoricos: liberados.length,
      };
  }

  // ============================================================================
  // HERRAMIENTA 4: obtenerSaldoIngreso
  // ============================================================================
  async obtenerSaldoIngreso(contexto: ContextoUsuario, params: { codigoOId: string }) {
    const ubicacion = await this.obtenerUbicacionIngreso(contexto, params);
    if (!ubicacion) return null;

    const extras = await this.db.ejecutarConsultaSegura(contexto, async (cliente) => {
      const bloqueosRes = await cliente.query(
        `SELECT COALESCE(SUM(bi.cantidad), 0)::numeric AS "cantidadBloqueada"
         FROM operacion.asientos_inventario asi
         JOIN operacion.bloqueos_inventario bi
           ON bi.organizacion_id = asi.organizacion_id
           AND bi.partida_mercancia_id = asi.partida_mercancia_id
           AND bi.fecha_liberacion IS NULL
         WHERE asi.organizacion_id = $1 AND asi.movimiento_id = $2`,
        [contexto.organizacionId, ubicacion.movimientoId],
      );
      return Number(bloqueosRes.rows[0]?.cantidadBloqueada || 0);
    });

    const saldo = ubicacion.saldoDisponible;
    const orig = ubicacion.cantidadOriginal;
    return {
      movimientoId: ubicacion.movimientoId,
      numeroIngreso: ubicacion.numeroIngreso,
      clienteNombre: ubicacion.clienteNombre,
      producto: ubicacion.producto,
      unidad: ubicacion.unidad,
      cantidadOriginal: orig,
      saldoDisponible: saldo,
      cantidadRetirada: Math.max(0, orig - saldo),
      cantidadBloqueada: extras,
      saldoLibreParaSalida: Math.max(0, saldo - extras),
      estadoSaldo: saldo <= 0 ? 'Agotado / Salida Completa' : saldo < orig ? 'Salida Parcial' : 'En Depósito',
    };
  }

  // ============================================================================
  // HERRAMIENTA 5: obtenerHistorialIngreso
  // ============================================================================
  async obtenerHistorialIngreso(contexto: ContextoUsuario, params: { codigoOId: string }) {
    const ubicacion = await this.obtenerUbicacionIngreso(contexto, params);
    if (!ubicacion) return null;

    const eventos = await this.db.ejecutarConsultaSegura(contexto, async (cliente) => {
      const res = await cliente.query(
        `WITH partida_target AS (
           SELECT partida_mercancia_id
           FROM operacion.asientos_inventario
           WHERE organizacion_id = $1 AND movimiento_id = $2
           LIMIT 1
         )
         SELECT
           mv.id AS "movimientoId",
           mv.tipo,
           mv.fecha_operacion AS "fechaOperacion",
           mv.fecha_creacion AS "fechaCreacion",
           mv.motivo,
           ABS(ai.cantidad)::numeric AS "cantidadMovida",
           u.nombre_completo AS "responsable"
         FROM operacion.movimientos_inventario mv
         JOIN operacion.asientos_inventario ai
           ON (ai.organizacion_id, ai.movimiento_id) = (mv.organizacion_id, mv.id)
         JOIN partida_target pt ON pt.partida_mercancia_id = ai.partida_mercancia_id
         LEFT JOIN seguridad.usuarios u ON u.id = mv.usuario_creacion_id
         WHERE mv.organizacion_id = $1
         ORDER BY mv.fecha_creacion ASC`,
        [contexto.organizacionId, ubicacion.movimientoId],
      );
      return res.rows;
    });

    return {
      numeroIngreso: ubicacion.numeroIngreso,
      movimientoId: ubicacion.movimientoId,
      saldoActual: ubicacion.saldoDisponible,
      tieneUbicacionActiva: ubicacion.tieneUbicacionActiva,
      eventosCronologicos: eventos.map((e: any) => ({
        ...e,
        cantidadMovida: Number(e.cantidadMovida || 0),
      })),
    };
  }

  // ============================================================================
  // HERRAMIENTA 6: obtenerCapacidadAlmacen
  // ============================================================================
  async obtenerCapacidadAlmacen(
    contexto: ContextoUsuario,
    params: { almacenCodigoOId?: string },
  ): Promise<{ almacen: MetricasAlmacenEspacialDto | null; resumenTodos?: any }> {
    this.asegurarPermisoModulo(contexto, 'M03');
    const target = await this.resolverAlmacenTarget(contexto, params.almacenCodigoOId);
    if (!target) return { almacen: null };
    const met = await this.inteligenciaEspacial.calcularMetricasAlmacen(contexto, target.id);
    const resumen = await this.inteligenciaEspacial.obtenerResumenMultiAlmacen(contexto);
    return { almacen: met, resumenTodos: resumen };
  }

  // ============================================================================
  // HERRAMIENTA 7: obtenerCapacidadPiso
  // ============================================================================
  async obtenerCapacidadPiso(
    contexto: ContextoUsuario,
    params: { almacenCodigoOId?: string; numeroPiso?: number; nivelEdificioId?: string },
  ): Promise<{
    almacenCodigo: string;
    almacenNombre: string;
    almacenId: string;
    piso: MetricasPisoEspacialDto | null;
    pisosDisponibles: Array<{ pisoNumero: number; nombre: string }>;
  }> {
    this.asegurarPermisoModulo(contexto, 'M03');
    const target = await this.resolverAlmacenTarget(contexto, params.almacenCodigoOId);
    if (!target) {
      return { almacenCodigo: '', almacenNombre: '', almacenId: '', piso: null, pisosDisponibles: [] };
    }
    const met = await this.inteligenciaEspacial.calcularMetricasAlmacen(contexto, target.id);
    const piso = params.nivelEdificioId
      ? met.pisos.find((p) => p.nivelEdificioId === params.nivelEdificioId) || null
      : params.numeroPiso !== undefined
        ? met.pisos.find((p) => p.pisoNumero === params.numeroPiso) || null
        : met.pisos[0] || null;
    return {
      almacenId: target.id,
      almacenCodigo: target.codigo,
      almacenNombre: target.nombre,
      piso,
      pisosDisponibles: met.pisos.map((p) => ({ pisoNumero: p.pisoNumero, nombre: p.nombre })),
    };
  }

  // ============================================================================
  // HERRAMIENTA 8: obtenerCapacidadZona
  // ============================================================================
  async obtenerCapacidadZona(
    contexto: ContextoUsuario,
    params: { almacenCodigoOId?: string; zonaCodigoONombre: string },
  ): Promise<{
    almacenId: string;
    almacenCodigo: string;
    almacenNombre: string;
    zonas: MetricasZonaEspacialDto[];
  }> {
    this.asegurarPermisoModulo(contexto, 'M03');
    const target = await this.resolverAlmacenTarget(contexto, params.almacenCodigoOId);
    if (!target) return { almacenId: '', almacenCodigo: '', almacenNombre: '', zonas: [] };

    const met = await this.inteligenciaEspacial.calcularMetricasAlmacen(contexto, target.id);
    const q = (params.zonaCodigoONombre || '').trim().toLowerCase();
    const todas = met.pisos.flatMap((p) => p.zonas);
    const tokens = q
      .replace(/sup\./g, 'superior')
      .split(/\s+/)
      .filter((t) => t.length >= 2 && !['de', 'la', 'el', 'zona'].includes(t));
    const coincidencias = q
      ? todas.filter((z) => {
          const zn = z.nombre.toLowerCase();
          if (z.id.toLowerCase() === q || zn.includes(q)) return true;
          if (q === 'sc' && zn.includes('sc')) return true;
          return tokens.length > 0 && tokens.every((t) => zn.includes(t));
        })
      : todas;

    return {
      almacenId: target.id,
      almacenCodigo: target.codigo,
      almacenNombre: target.nombre,
      zonas: coincidencias,
    };
  }

  // ============================================================================
  // HERRAMIENTA 9: buscarEspaciosDisponibles
  // ============================================================================
  async buscarEspaciosDisponibles(
    contexto: ContextoUsuario,
    params: {
      almacenCodigoOId?: string;
      pisoIdONumero?: string;
      zonaIdONombre?: string;
      anchoMinimoM?: number;
      largoMinimoM?: number;
      superficieMinimaM2?: number;
      cantidadCeldas?: number;
      permitirRotacion?: boolean;
    },
  ): Promise<ResultadoBusquedaEspacioDto | null> {
    this.asegurarPermisoModulo(contexto, 'M03');
    const target = await this.resolverAlmacenTarget(contexto, params.almacenCodigoOId);
    if (!target) return null;

    const superficieMin =
      params.superficieMinimaM2 ||
      (params.cantidadCeldas ? Number((params.cantidadCeldas * 0.25).toFixed(2)) : undefined);

    return this.inteligenciaEspacial.buscarEspaciosDisponibles(contexto, {
      almacenId: target.id,
      pisoIdONumero: params.pisoIdONumero,
      zonaIdONombre: params.zonaIdONombre,
      anchoMinimoM: params.anchoMinimoM,
      largoMinimoM: params.largoMinimoM,
      superficieMinimaM2: superficieMin,
      permitirRotacion: params.permitirRotacion ?? true,
      limite: 6,
    });
  }

  // ============================================================================
  // HERRAMIENTA 10: consultarExpediente (M06)
  // ============================================================================
  async consultarExpediente(
    contexto: ContextoUsuario,
    params: { numeroDocumentoOIngreso: string },
  ) {
    this.asegurarPermisoModulo(contexto, 'M06');
    const q = (params.numeroDocumentoOIngreso || '').trim();
    return this.db.ejecutarConsultaSegura(contexto, async (cliente) => {
      const res = await cliente.query(
        `SELECT
           ed.id AS "expedienteId",
           ed.tipo_movimiento AS "tipoMovimiento",
           ed.numero_documento AS "numeroDocumento",
           COALESCE(ed.numero_ingreso_operativo, ed.numero_documento) AS "numeroIngresoOperativo",
           ed.anio,
           ed.cliente_nombre AS "clienteNombre",
           ed.cliente_ruc AS "clienteRuc",
           ed.procedencia,
           ed.estado AS "estadoDocumental",
           ed.ubicacion_fisica AS "ubicacionFisicaArchivo",
           ed.fecha_documento AS "fechaDocumento",
           ed.almacen_id AS "almacenId",
           alm.nombre AS "almacenNombre",
           ed.movimiento_operativo_id AS "movimientoOperativoId"
         FROM operacion.expedientes_documentales ed
         LEFT JOIN operacion.almacenes alm ON alm.id = ed.almacen_id
         WHERE ed.organizacion_id = $1
           AND ed.eliminado_en IS NULL
           AND (
             ed.id::text = $2
             OR UPPER(ed.numero_documento) = UPPER($2)
             OR UPPER(COALESCE(ed.numero_ingreso_operativo, '')) = UPPER($2)
             OR ed.numero_documento ILIKE $3
             OR COALESCE(ed.numero_ingreso_operativo, '') ILIKE $3
             OR ed.cliente_nombre ILIKE $3
           )
         ORDER BY ed.fecha_creacion DESC
         LIMIT 5`,
        [contexto.organizacionId, q, `%${q}%`],
      );
      return res.rows;
    });
  }

  // ============================================================================
  // HERRAMIENTA 11: consultarDocumentosIngreso (M06 PDFs + Salidas)
  // ============================================================================
  async consultarDocumentosIngreso(
    contexto: ContextoUsuario,
    params: { numeroDocumentoOIngreso: string },
  ) {
    const expedientes = await this.consultarExpediente(contexto, params);
    if (expedientes.length === 0) return { encontrado: false, expedientes: [], adjuntos: [] };

    const principal = expedientes[0];
    const adjuntos = await this.db.ejecutarConsultaSegura(contexto, async (cliente) => {
      const res = await cliente.query(
        `SELECT
           adj.id AS "adjuntoId",
           adj.documento_id AS "documentoId",
           adj.nombre_archivo AS "nombreArchivo",
           adj.tamano_bytes AS "tamanoBytes",
           adj.version_archivo AS "versionArchivo",
           adj.fecha_creacion AS "fechaCreacion",
           (
             SELECT COALESCE(MAX(v.numero_version), 1)::int
             FROM operacion.versiones_documentos v
             WHERE v.documento_id = adj.documento_id
           ) AS "totalVersiones"
         FROM operacion.adjuntos_expedientes_documentales adj
         WHERE adj.expediente_id = $1
         ORDER BY adj.fecha_creacion DESC`,
        [principal.expedienteId],
      );
      return res.rows;
    });

    return {
      encontrado: true,
      expediente: principal,
      adjuntos,
    };
  }
}
