import { Injectable, BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { DatabaseProvider } from '@infraestructura/base-datos/database.provider';
import { ContextoTransaccionalService } from '@infraestructura/base-datos/contexto-transaccional.service';
import { UUID, ContextoUsuario } from '@compartido/tipos/comunes';
import {
  ActualizarAlmacenDto,
  CrearPisoDto,
  ActualizarPisoDto,
  CambiarEstadoAlmacenDto,
} from '../presentacion/dtos/almacen.dtos';
import { ErrorDominio } from '@compartido/errores/errores';
import {
  MASCARA_CELDA_COMPLETA,
  Punto2D,
  aplicarRetiroPoligono,
  areaPoligonoShoelace,
  calcularMascarasPerimetroPorCelda50,
  cols10FisicasDeAncho,
  cols50DeAncho,
  construirPoligonoAlmacen,
  contarBits25,
  normalizarFormaAlmacen,
  obtenerGruposDeduplicadosDePiso,
  obtenerMascaraZonaEnCelda50,
  redondearM,
  rows10FisicasDeLargo,
  rows50DeLargo,
  validarPoligonoSimple,
} from '../dominio/geometria-almacen-10cm.util';

export interface DependenciasAlmacen {
  asignacionesActivasCount: number;
  asignacionesHistoricasCount: number;
  kardexSaldoPositivo: boolean;
  saldoTotalUnidades: number;
  bloqueosActivosCount: number;
  movimientosHistoricosCount: number;
  zonasActivasCount: number;
  zonasCadCount: number;
  estanteriasActivasCount: number;
  expedientesVinculadosCount: number;
  accesosVinculadosCount: number;
  visitasAbiertasCount: number;
  pisosActivosCount: number;
  tieneStockActivo: boolean;
  tieneOperacionesAbiertas: boolean;
  tieneHistorialInventario: boolean;
  puedeEliminarLimpiamente: boolean;
  puedeDesactivarConHistorial: boolean;
  puedeEditarGeometria: boolean;
}

export interface AlmacenItem {
  id: UUID;
  organizacionId: UUID;
  codigo: string;
  nombre: string;
  direccion: string | null;
  forma: string;
  anchoMetros: number;
  largoMetros: number;
  alturaMetros?: number;
  cantidadPisos: number;
  vertices: Punto2D[];
  estaActivo: boolean;
  fechaCreacion: Date;
  versionFila: number;
  contorno?: Punto2D[];
  superficieGeometricaM2?: number;
  superficieOcupadaM2?: number;
  superficieDisponibleM2?: number;
  porcentajeOcupacion?: number;
  zonasCount?: number;
  pisosActivosCount?: number;
  dependencias?: DependenciasAlmacen;
}

export interface PisoItem {
  id: UUID;
  almacenId: UUID;
  codigo: string;
  nombre: string;
  pisoNumero: number;
  retiroMetros: number;
  alturaMetros: number;
  poligono: Punto2D[] | null;
  estaActivo: boolean;
}

export interface DetalleAlmacenCompleto {
  almacen: AlmacenItem;
  pisos: PisoItem[];
  zonasPorPiso: Record<string, Array<{
    id: string;
    name: string;
    type: string;
    celdasMacro: number;
    microceldas: number;
    superficieOperativaM2: number;
    superficieGeometricaM2: number;
  }>>;
  dependencias: DependenciasAlmacen;
}

@Injectable()
export class AlmacenesRepositorio {
  constructor(
    private readonly db: DatabaseProvider,
    private readonly transaccional: ContextoTransaccionalService,
  ) {}

  private async calcularDependenciasTx(cliente: any, organizacionId: UUID, almacenId: UUID): Promise<DependenciasAlmacen> {
    const res = await cliente.query(
      `SELECT
         (SELECT COUNT(*)::int FROM operacion.asignaciones_cuadrantes_inventario
          WHERE organizacion_id = $1 AND almacen_id = $2 AND estado = 'activo') AS asignaciones_activas,
         (SELECT COUNT(*)::int FROM operacion.asignaciones_cuadrantes_inventario
          WHERE organizacion_id = $1 AND almacen_id = $2) AS asignaciones_totales,
         (SELECT COUNT(*)::int FROM operacion.zonas
          WHERE organizacion_id = $1 AND almacen_id = $2 AND esta_activo = true) AS zonas_activas,
         (SELECT COUNT(*)::int FROM operacion.estanterias
          WHERE organizacion_id = $1 AND almacen_id = $2 AND esta_activo = true) AS estanterias_activas,
         (SELECT COUNT(*)::int FROM operacion.niveles_edificio
          WHERE organizacion_id = $1 AND almacen_id = $2 AND esta_activo = true) AS pisos_activos,
         (SELECT COUNT(*)::int FROM operacion.expedientes_documentales
          WHERE organizacion_id = $1 AND almacen_id = $2 AND eliminado_en IS NULL) AS expedientes_vinculados,
         (SELECT COUNT(*)::int FROM operacion.autorizaciones_acceso
          WHERE organizacion_id = $1 AND almacen_id = $2) AS accesos_vinculados,
         (SELECT COUNT(*)::int FROM operacion.visitas_deposito
          WHERE organizacion_id = $1 AND almacen_id = $2 AND fecha_salida IS NULL) AS visitas_abiertas,
         (SELECT COALESCE(SUM(s.saldo), 0)::float FROM (
            SELECT ai.partida_mercancia_id, COALESCE(SUM(ai.cantidad), 0) AS saldo
            FROM operacion.asientos_inventario ai
            JOIN operacion.ubicaciones u ON u.organizacion_id = ai.organizacion_id AND u.id = ai.ubicacion_id
            WHERE ai.organizacion_id = $1 AND u.almacen_id = $2
            GROUP BY ai.partida_mercancia_id
            HAVING COALESCE(SUM(ai.cantidad), 0) > 0
         ) s) AS saldo_kardex_positivo,
         (SELECT COUNT(DISTINCT ai.movimiento_id)::int
          FROM operacion.asientos_inventario ai
          JOIN operacion.ubicaciones u ON u.organizacion_id = ai.organizacion_id AND u.id = ai.ubicacion_id
          WHERE ai.organizacion_id = $1 AND u.almacen_id = $2) AS movimientos_kardex,
         (SELECT COUNT(*)::int
          FROM operacion.bloqueos_inventario bi
          JOIN operacion.ubicaciones u ON u.organizacion_id = bi.organizacion_id AND u.id = bi.ubicacion_id
          WHERE bi.organizacion_id = $1 AND u.almacen_id = $2 AND bi.fecha_liberacion IS NULL) AS bloqueos_activos,
         (SELECT datos_malla FROM operacion.versiones_planos
          WHERE organizacion_id = $1 AND almacen_id = $2
          ORDER BY (datos_malla IS NOT NULL AND datos_malla != '{}'::jsonb) DESC, numero_revision DESC
          LIMIT 1) AS datos_malla`,
      [organizacionId, almacenId],
    );
    const r = res.rows[0] || {};
    let zonasCadCount = 0;
    const groups = r.datos_malla?.groups;
    if (groups && typeof groups === 'object') {
      const vistos = new Set<string>();
      for (const k of Object.keys(groups)) {
        if (Array.isArray(groups[k])) {
          for (const g of groups[k]) {
            if (g && (g.id || g.name)) vistos.add(String(g.id || g.name));
          }
        }
      }
      zonasCadCount = vistos.size;
    }

    const asignacionesActivasCount = Number(r.asignaciones_activas || 0);
    const asignacionesHistoricasCount = Number(r.asignaciones_totales || 0);
    const saldoTotalUnidades = Number(r.saldo_kardex_positivo || 0);
    const kardexSaldoPositivo = saldoTotalUnidades > 0;
    const bloqueosActivosCount = Number(r.bloqueos_activos || 0);
    const movimientosHistoricosCount = Math.max(Number(r.movimientos_kardex || 0), asignacionesHistoricasCount);
    const zonasActivasCount = Number(r.zonas_activas || 0);
    const estanteriasActivasCount = Number(r.estanterias_activas || 0);
    const expedientesVinculadosCount = Number(r.expedientes_vinculados || 0);
    const accesosVinculadosCount = Number(r.accesos_vinculados || 0);
    const visitasAbiertasCount = Number(r.visitas_abiertas || 0);
    const pisosActivosCount = Number(r.pisos_activos || 0);

    const tieneStockActivo = asignacionesActivasCount > 0 || kardexSaldoPositivo;
    const tieneOperacionesAbiertas = bloqueosActivosCount > 0 || visitasAbiertasCount > 0;
    const tieneHistorialInventario =
      movimientosHistoricosCount > 0 ||
      asignacionesHistoricasCount > 0 ||
      expedientesVinculadosCount > 0 ||
      accesosVinculadosCount > 0;

    const puedeEliminarLimpiamente =
      !tieneStockActivo &&
      !tieneOperacionesAbiertas &&
      !tieneHistorialInventario &&
      zonasActivasCount === 0 &&
      zonasCadCount === 0 &&
      estanteriasActivasCount === 0;

    const puedeDesactivarConHistorial = !tieneStockActivo && !tieneOperacionesAbiertas;
    const puedeEditarGeometria =
      !tieneStockActivo &&
      !tieneOperacionesAbiertas &&
      !tieneHistorialInventario &&
      zonasActivasCount === 0 &&
      zonasCadCount === 0;

    return {
      asignacionesActivasCount,
      asignacionesHistoricasCount,
      kardexSaldoPositivo,
      saldoTotalUnidades,
      bloqueosActivosCount,
      movimientosHistoricosCount,
      zonasActivasCount,
      zonasCadCount,
      estanteriasActivasCount,
      expedientesVinculadosCount,
      accesosVinculadosCount,
      visitasAbiertasCount,
      pisosActivosCount,
      tieneStockActivo,
      tieneOperacionesAbiertas,
      tieneHistorialInventario,
      puedeEliminarLimpiamente,
      puedeDesactivarConHistorial,
      puedeEditarGeometria,
    };
  }

  async listarAlmacenes(contexto: ContextoUsuario, incluirInactivos = false): Promise<AlmacenItem[]> {
    return await this.transaccional.ejecutarConsultaSegura(contexto, async (cliente) => {
      const soportaMascara = await this.transaccional.soportaMascaraSubceldas(cliente);
      const filtroActivo = incluirInactivos ? '' : 'AND a.esta_activo = true';
      const sql = `
        SELECT a.id, a.organizacion_id AS "organizacionId", a.codigo, a.nombre, a.direccion,
               COALESCE(a.forma, 'rectangular') AS "forma",
               COALESCE(a.ancho_m, 20.0)::float AS "anchoMetros",
               COALESCE(a.largo_m, 13.0)::float AS "largoMetros",
               COALESCE(pb.altura_metros, 3.0)::float AS "alturaMetros",
               COALESCE(a.cantidad_pisos, 1)::int AS "cantidadPisos",
               COALESCE(a.vertices, '[]'::jsonb) AS "vertices",
               a.esta_activo AS "estaActivo", a.fecha_creacion AS "fechaCreacion",
               a.version_fila AS "versionFila",
               np.contorno AS "contorno",
               (SELECT COUNT(*)::int FROM operacion.niveles_edificio ne2
                WHERE ne2.organizacion_id = a.organizacion_id AND ne2.almacen_id = a.id AND ne2.esta_activo = true) AS "pisosActivosCount",
               (SELECT COUNT(*)::int FROM operacion.zonas z
                WHERE z.organizacion_id = a.organizacion_id AND z.almacen_id = a.id AND z.esta_activo = true) AS "zonasCount",
               (SELECT datos_malla FROM operacion.versiones_planos vp2
                WHERE vp2.organizacion_id = a.organizacion_id AND vp2.almacen_id = a.id
                ORDER BY (datos_malla IS NOT NULL AND datos_malla != '{}'::jsonb) DESC, numero_revision DESC LIMIT 1) AS "datosMalla",
               (SELECT ${soportaMascara
                 ? `COALESCE(SUM(bit_count(aci.mascara_subceldas::bit(25))::int), 0)::int`
                 : `COALESCE(COUNT(*) * 25, 0)::int`}
                FROM operacion.asignaciones_cuadrantes_inventario aci
                WHERE aci.organizacion_id = a.organizacion_id AND aci.almacen_id = a.id AND aci.estado = 'activo') AS "microOcupadas"
        FROM operacion.almacenes a
        LEFT JOIN LATERAL (
          SELECT altura_metros FROM operacion.niveles_edificio ne
          WHERE ne.organizacion_id = a.organizacion_id AND ne.almacen_id = a.id AND ne.esta_activo = true
          ORDER BY ne.piso_numero ASC LIMIT 1
        ) pb ON TRUE
        LEFT JOIN LATERAL (
          SELECT np_sub.contorno
          FROM operacion.versiones_planos vp
          JOIN operacion.niveles_planos np_sub ON np_sub.version_plano_id = vp.id
          JOIN operacion.niveles_edificio ne_p ON ne_p.id = np_sub.nivel_edificio_id
          WHERE vp.almacen_id = a.id
          ORDER BY vp.numero_revision DESC, ne_p.piso_numero ASC
          LIMIT 1
        ) np ON TRUE
        WHERE a.organizacion_id = $1 ${filtroActivo}
        ORDER BY a.esta_activo DESC, a.codigo ASC
      `;
      const res = await cliente.query(sql, [contexto.organizacionId]);

      const salida: AlmacenItem[] = [];
      for (const row of res.rows) {
        const vertices = Array.isArray(row.vertices) ? row.vertices : [];
        const poly = construirPoligonoAlmacen(row.forma, row.anchoMetros, row.largoMetros, vertices);
        const supGeom = redondearM(areaPoligonoShoelace(poly), 2);
        const supOcup = redondearM(Number(row.microOcupadas || 0) * 0.01, 2);

        let microEstiba = 0;
        const groups = row.datosMalla?.groups || {};
        const maskPerimetro = calcularMascarasPerimetroPorCelda50(row.anchoMetros, row.largoMetros, poly);
        if (groups && typeof groups === 'object') {
          const vistos = new Set<string>();
          for (const k of Object.keys(groups)) {
            if (!Array.isArray(groups[k])) continue;
            for (const g of groups[k]) {
              if (!g || g.type !== 'estiba') continue;
              const gid = `${k}:${g.id || g.name}`;
              if (vistos.has(gid)) continue;
              vistos.add(gid);
              const celdas = Array.isArray(g.cells) ? g.cells : [];
              for (const ci of celdas) {
                if (typeof ci !== 'number' || ci < 0) continue;
                const pMask = ci < maskPerimetro.mascaras.length ? maskPerimetro.mascaras[ci] : MASCARA_CELDA_COMPLETA;
                microEstiba += contarBits25(obtenerMascaraZonaEnCelda50(g, ci, pMask));
              }
            }
          }
        }
        const supEstiba = redondearM(microEstiba * 0.01, 2);
        const baseDisp = supEstiba > 0 ? supEstiba : supGeom;
        const supDisp = redondearM(Math.max(0, baseDisp - supOcup), 2);
        const pctOcup = baseDisp > 0 ? redondearM(Math.min(100, (supOcup / baseDisp) * 100), 1) : 0;

        const { datosMalla: _dm, microOcupadas: _mo, ...cleanRow } = row;
        const item: AlmacenItem = {
          ...cleanRow,
          vertices: vertices.length >= 3 ? vertices : poly,
          contorno: Array.isArray(row.contorno) && row.contorno.length >= 3 ? row.contorno : poly,
          superficieGeometricaM2: supGeom,
          superficieOcupadaM2: supOcup,
          superficieDisponibleM2: supDisp,
          porcentajeOcupacion: pctOcup,
          zonasCount: Number(row.zonasCount || 0),
          pisosActivosCount: Number(row.pisosActivosCount || row.cantidadPisos || 1),
        };
        if (incluirInactivos) {
          item.dependencias = await this.calcularDependenciasTx(cliente, contexto.organizacionId, row.id);
        }
        salida.push(item);
      }
      return salida;
    });
  }

  async obtenerDetalleAlmacen(contexto: ContextoUsuario, almacenId: UUID): Promise<DetalleAlmacenCompleto> {
    return await this.transaccional.ejecutarConsultaSegura(contexto, async (cliente) => {
      const almRes = await cliente.query(
        `SELECT a.id, a.organizacion_id AS "organizacionId", a.codigo, a.nombre, a.direccion,
                COALESCE(a.forma, 'rectangular') AS "forma",
                COALESCE(a.ancho_m, 20.0)::float AS "anchoMetros",
                COALESCE(a.largo_m, 13.0)::float AS "largoMetros",
                COALESCE(a.cantidad_pisos, 1)::int AS "cantidadPisos",
                COALESCE(a.vertices, '[]'::jsonb) AS "vertices",
                a.esta_activo AS "estaActivo", a.fecha_creacion AS "fechaCreacion",
                a.version_fila AS "versionFila"
         FROM operacion.almacenes a
         WHERE a.organizacion_id = $1 AND a.id = $2`,
        [contexto.organizacionId, almacenId],
      );
      if (almRes.rows.length === 0) {
        throw new NotFoundException('El almacén solicitado no existe.');
      }
      const row = almRes.rows[0];
      const vertices = Array.isArray(row.vertices) ? row.vertices : [];
      const poly = construirPoligonoAlmacen(row.forma, row.anchoMetros, row.largoMetros, vertices);
      const maskPerimetro = calcularMascarasPerimetroPorCelda50(row.anchoMetros, row.largoMetros, poly);

      const pisosRes = await cliente.query(
        `SELECT id, almacen_id AS "almacenId", codigo, nombre,
                COALESCE(piso_numero, 1)::int AS "pisoNumero",
                COALESCE(retiro_m, 0.0)::float AS "retiroMetros",
                COALESCE(altura_metros, 3.0)::float AS "alturaMetros",
                poligono, esta_activo AS "estaActivo"
         FROM operacion.niveles_edificio
         WHERE organizacion_id = $1 AND almacen_id = $2 AND esta_activo = true
         ORDER BY piso_numero ASC, codigo ASC`,
        [contexto.organizacionId, almacenId],
      );
      const pisos: PisoItem[] = pisosRes.rows;

      const planoRes = await cliente.query(
        `SELECT datos_malla FROM operacion.versiones_planos
         WHERE organizacion_id = $1 AND almacen_id = $2
         ORDER BY (datos_malla IS NOT NULL AND datos_malla != '{}'::jsonb) DESC, numero_revision DESC
         LIMIT 1`,
        [contexto.organizacionId, almacenId],
      );
      const groups = planoRes.rows[0]?.datos_malla?.groups || {};
      const zonasPorPiso: DetalleAlmacenCompleto['zonasPorPiso'] = {};
      for (const p of pisos) {
        const gs = obtenerGruposDeduplicadosDePiso(groups, p.pisoNumero, p.id);
        zonasPorPiso[String(p.pisoNumero)] = gs.map((g) => {
          const celdas = Array.isArray(g.cells) ? g.cells : [];
          let micro = 0;
          for (const ci of celdas) {
            const pm = ci >= 0 && ci < maskPerimetro.mascaras.length ? maskPerimetro.mascaras[ci] : MASCARA_CELDA_COMPLETA;
            micro += contarBits25(obtenerMascaraZonaEnCelda50(g, ci, pm));
          }
          const supOp = redondearM(micro * 0.01, 2);
          return {
            id: g.id,
            name: g.name,
            type: g.type,
            celdasMacro: celdas.length,
            microceldas: micro,
            superficieOperativaM2: supOp,
            superficieGeometricaM2:
              typeof g.superficieGeometricaM2 === 'number' && g.superficieGeometricaM2 > 0
                ? redondearM(g.superficieGeometricaM2, 2)
                : supOp,
          };
        });
      }

      const dependencias = await this.calcularDependenciasTx(cliente, contexto.organizacionId, almacenId);
      return {
        almacen: {
          ...row,
          alturaMetros: pisos[0]?.alturaMetros ?? 3.0,
          vertices: vertices.length >= 3 ? vertices : poly,
          contorno: poly,
          superficieGeometricaM2: redondearM(areaPoligonoShoelace(poly), 2),
          pisosActivosCount: pisos.length,
          dependencias,
        },
        pisos,
        zonasPorPiso,
        dependencias,
      };
    });
  }

  async buscarPorId(contexto: ContextoUsuario, almacenId: UUID): Promise<AlmacenItem | null> {
    return await this.transaccional.ejecutarConsultaSegura(contexto, async (cliente) => {
      const sql = `
        SELECT a.id, a.organizacion_id AS "organizacionId", a.codigo, a.nombre, a.direccion,
               COALESCE(a.forma, 'rectangular') AS "forma",
               COALESCE(a.ancho_m, 20.0)::float AS "anchoMetros",
               COALESCE(a.largo_m, 13.0)::float AS "largoMetros",
               COALESCE(a.cantidad_pisos, 1)::int AS "cantidadPisos",
               COALESCE(a.vertices, '[]'::jsonb) AS "vertices",
               a.esta_activo AS "estaActivo", a.fecha_creacion AS "fechaCreacion",
               a.version_fila AS "versionFila"
        FROM operacion.almacenes a
        WHERE a.organizacion_id = $1 AND a.id = $2
      `;
      const res = await cliente.query(sql, [contexto.organizacionId, almacenId]);
      if (res.rows.length === 0) return null;
      const row = res.rows[0];
      return {
        ...row,
        vertices: Array.isArray(row.vertices) ? row.vertices : [],
      };
    });
  }

  async buscarPorCodigo(contexto: ContextoUsuario, codigo: string): Promise<AlmacenItem | null> {
    return await this.transaccional.ejecutarConsultaSegura(contexto, async (cliente) => {
      const sql = `
        SELECT id, organizacion_id AS "organizacionId", codigo, nombre, direccion,
               esta_activo AS "estaActivo", fecha_creacion AS "fechaCreacion",
               version_fila AS "versionFila"
        FROM operacion.almacenes
        WHERE organizacion_id = $1 AND codigo = $2
      `;
      const res = await cliente.query(sql, [contexto.organizacionId, codigo]);
      return res.rows[0] || null;
    });
  }

  async actualizarAlmacen(
    contexto: ContextoUsuario,
    almacenId: UUID,
    dto: ActualizarAlmacenDto,
  ): Promise<AlmacenItem> {
    return await this.transaccional.ejecutarEnTransaccion(contexto, async (cliente) => {
      const lockRes = await cliente.query(
        `SELECT id, organizacion_id AS "organizacionId", codigo, nombre, direccion,
                COALESCE(forma, 'rectangular') AS "forma",
                COALESCE(ancho_m, 20.0)::float AS "anchoMetros",
                COALESCE(largo_m, 13.0)::float AS "largoMetros",
                COALESCE(cantidad_pisos, 1)::int AS "cantidadPisos",
                COALESCE(vertices, '[]'::jsonb) AS "vertices",
                esta_activo AS "estaActivo", fecha_creacion AS "fechaCreacion",
                version_fila AS "versionFila"
         FROM operacion.almacenes
         WHERE organizacion_id = $1 AND id = $2
         FOR UPDATE`,
        [contexto.organizacionId, almacenId],
      );
      if (lockRes.rows.length === 0) {
        throw new NotFoundException('El almacén especificado no existe.');
      }
      const actual = lockRes.rows[0];
      const verticesActuales: Punto2D[] = Array.isArray(actual.vertices) ? actual.vertices : [];

      const formaObjetivo = dto.forma ? normalizarFormaAlmacen(dto.forma) : normalizarFormaAlmacen(actual.forma);
      const anchoObjetivo = dto.anchoMetros !== undefined ? redondearM(Number(dto.anchoMetros), 2) : Number(actual.anchoMetros);
      const largoObjetivo = dto.largoMetros !== undefined ? redondearM(Number(dto.largoMetros), 2) : Number(actual.largoMetros);

      const cambioDimensionesOForma =
        formaObjetivo !== normalizarFormaAlmacen(actual.forma) ||
        Math.abs(anchoObjetivo - Number(actual.anchoMetros)) > 0.001 ||
        Math.abs(largoObjetivo - Number(actual.largoMetros)) > 0.001;

      const cambioVertices =
        Array.isArray(dto.vertices) &&
        JSON.stringify(dto.vertices.map((v) => ({ x: redondearM(v.x, 3), y: redondearM(v.y, 3) }))) !==
          JSON.stringify(verticesActuales.map((v) => ({ x: redondearM(v.x, 3), y: redondearM(v.y, 3) })));

      const cambioGeometria = cambioDimensionesOForma || cambioVertices || Boolean(dto.parametrosForma);
      let poligonoFinal = verticesActuales;

      if (cambioGeometria) {
        const deps = await this.calcularDependenciasTx(cliente, contexto.organizacionId, almacenId);
        const verticesCandidatos =
          dto.vertices && dto.vertices.length >= 3
            ? dto.vertices
            : formaObjetivo === 'poligono'
            ? verticesActuales
            : undefined;

        const polyRaw = construirPoligonoAlmacen(
          formaObjetivo,
          anchoObjetivo,
          largoObjetivo,
          verticesCandidatos,
          dto.parametrosForma,
        );
        const valPoly = validarPoligonoSimple(polyRaw, {
          longitudMinSegmentoM: 0.1,
          anchoMaxM: anchoObjetivo,
          largoMaxM: largoObjetivo,
        });
        if (!valPoly.valido) {
          throw new BadRequestException(`Perímetro inválido: ${valPoly.error}`);
        }
        poligonoFinal = valPoly.vertices;

        const colsCambio =
          cols50DeAncho(anchoObjetivo) !== cols50DeAncho(Number(actual.anchoMetros)) ||
          rows50DeLargo(largoObjetivo) !== rows50DeLargo(Number(actual.largoMetros));

        if (deps.tieneStockActivo || deps.tieneOperacionesAbiertas || (deps.tieneHistorialInventario && colsCambio)) {
          const detalles: string[] = [];
          if (deps.asignacionesActivasCount > 0) detalles.push(`${deps.asignacionesActivasCount} asignación(es) de cuadrantes con mercancía activa`);
          if (deps.kardexSaldoPositivo) detalles.push(`saldo activo en Kardex (${deps.saldoTotalUnidades} unidades)`);
          if (deps.bloqueosActivosCount > 0) detalles.push(`${deps.bloqueosActivosCount} bloqueo(s) de inventario abierto(s)`);
          if (deps.tieneHistorialInventario && colsCambio) detalles.push(`${deps.movimientosHistoricosCount} movimiento(s) históricos ligados a la cuadrícula actual`);
          throw new ConflictException(
            `No se puede modificar la geometría del almacén ${actual.codigo} porque presenta dependencias protegidas: ${detalles.join(', ')}.`,
          );
        }

        if (deps.zonasActivasCount > 0 || deps.zonasCadCount > 0) {
          throw new ConflictException(
            `Bloqueo de seguridad: no se pueden alterar las dimensiones, forma ni contorno del almacén ${actual.codigo} mientras tenga ${Math.max(deps.zonasActivasCount, deps.zonasCadCount)} zona(s) configurada(s).`,
          );
        }
      }

      // Validar sincronización real de niveles al cambiar cantidadPisos
      const pisosRes = await cliente.query(
        `SELECT id, codigo, nombre, piso_numero AS "pisoNumero", retiro_m::float AS "retiroMetros", altura_metros::float AS "alturaMetros"
         FROM operacion.niveles_edificio
         WHERE organizacion_id = $1 AND almacen_id = $2 AND esta_activo = true
         ORDER BY piso_numero ASC`,
        [contexto.organizacionId, almacenId],
      );
      const pisosActuales = pisosRes.rows;
      const pisosObjetivo = dto.cantidadPisos !== undefined ? Number(dto.cantidadPisos) : pisosActuales.length || 1;

      if (dto.cantidadPisos !== undefined && pisosObjetivo !== pisosActuales.length) {
        if (pisosObjetivo < 1 || pisosObjetivo > 10 || !Number.isInteger(pisosObjetivo)) {
          throw new BadRequestException('La cantidad de pisos debe ser un entero entre 1 y 10.');
        }
        if (pisosObjetivo < pisosActuales.length) {
          const aDesactivar = pisosActuales.slice(pisosObjetivo);
          for (const piso of aDesactivar) {
            const actRes = await cliente.query(
              `SELECT COUNT(*)::int AS total FROM operacion.asignaciones_cuadrantes_inventario
               WHERE organizacion_id = $1 AND nivel_edificio_id = $2 AND estado = 'activo'`,
              [contexto.organizacionId, piso.id],
            );
            if (actRes.rows[0].total > 0) {
              throw new ConflictException(
                `No se puede reducir la cantidad de pisos porque el Piso ${piso.pisoNumero} (${piso.nombre}) contiene mercancía activa.`,
              );
            }
          }
          for (const piso of aDesactivar) {
            const sufijo = `__HIST_${String(piso.id).replace(/[^a-zA-Z0-9]/g, '').slice(0, 8)}`;
            await cliente.query(
              `UPDATE operacion.niveles_edificio
               SET esta_activo = false, codigo = LEFT(codigo || $4, 30)
               WHERE organizacion_id = $1 AND almacen_id = $2 AND id = $3`,
              [contexto.organizacionId, almacenId, piso.id, sufijo],
            );
          }
        } else {
          let maxPiso = pisosActuales.reduce((m: number, p: any) => Math.max(m, Number(p.pisoNumero)), 0);
          const faltantes = pisosObjetivo - pisosActuales.length;
          const alturaBase = Number(dto.alturaMetros || pisosActuales[0]?.alturaMetros || 3.0);
          for (let i = 0; i < faltantes; i++) {
            maxPiso++;
            const codigoP = maxPiso === 1 ? 'PB' : `P${maxPiso}`;
            const nombreP = maxPiso === 1 ? 'Planta Baja' : `Piso ${maxPiso}`;
            const polyNivel = poligonoFinal.length >= 3 ? poligonoFinal : construirPoligonoAlmacen(formaObjetivo, anchoObjetivo, largoObjetivo);
            await cliente.query(
              `INSERT INTO operacion.niveles_edificio (
                 organizacion_id, almacen_id, codigo, nombre, piso_numero, retiro_m, altura_metros, poligono, usuario_creacion_id
               ) VALUES ($1, $2, $3, $4, $5, 0.0, $6, $7, $8)`,
              [
                contexto.organizacionId,
                almacenId,
                codigoP,
                nombreP,
                maxPiso,
                alturaBase,
                JSON.stringify(polyNivel),
                contexto.usuarioId,
              ],
            );
          }
        }
      }

      const direccionFinal =
        dto.direccion !== undefined ? (dto.direccion.trim() === '' ? null : dto.direccion.trim()) : actual.direccion;
      const nombreFinal = dto.nombre !== undefined ? dto.nombre.trim() : actual.nombre;

      const sql = `
        UPDATE operacion.almacenes
        SET nombre = $3,
            direccion = $4,
            forma = $5,
            ancho_m = $6,
            largo_m = $7,
            cantidad_pisos = $8,
            vertices = $9
        WHERE organizacion_id = $1 AND id = $2
        RETURNING id, organizacion_id AS "organizacionId", codigo, nombre, direccion,
                  forma, ancho_m::float AS "anchoMetros", largo_m::float AS "largoMetros",
                  cantidad_pisos::int AS "cantidadPisos", vertices,
                  esta_activo AS "estaActivo", fecha_creacion AS "fechaCreacion",
                  version_fila AS "versionFila"
      `;
      const res = await cliente.query(sql, [
        contexto.organizacionId,
        almacenId,
        nombreFinal,
        direccionFinal,
        formaObjetivo,
        anchoObjetivo,
        largoObjetivo,
        pisosObjetivo,
        JSON.stringify(poligonoFinal),
      ]);

      // Actualizar altura de Planta Baja si se envió explícitamente
      if (dto.alturaMetros !== undefined) {
        await cliente.query(
          `UPDATE operacion.niveles_edificio
           SET altura_metros = $3
           WHERE organizacion_id = $1 AND almacen_id = $2 AND piso_numero = 1 AND esta_activo = true`,
          [contexto.organizacionId, almacenId, Number(dto.alturaMetros)],
        );
      }

      // Sincronizar polígonos de niveles_edificio y niveles_planos cuando cambió geometría
      if (cambioGeometria && poligonoFinal.length >= 3) {
        const nivelesPost = await cliente.query(
          `SELECT id, piso_numero AS "pisoNumero", retiro_m::float AS "retiroMetros", altura_metros::float AS "alturaMetros"
           FROM operacion.niveles_edificio
           WHERE organizacion_id = $1 AND almacen_id = $2 AND esta_activo = true
           ORDER BY piso_numero ASC`,
          [contexto.organizacionId, almacenId],
        );

        let borradorRes = await cliente.query(
          `SELECT id FROM operacion.versiones_planos
           WHERE organizacion_id = $1 AND almacen_id = $2 AND estado = 'borrador'
           ORDER BY numero_revision DESC LIMIT 1`,
          [contexto.organizacionId, almacenId],
        );
        let versionBorradorId: string | null = borradorRes.rows[0]?.id || null;
        if (!versionBorradorId) {
          const maxRev = await cliente.query(
            `SELECT COALESCE(MAX(numero_revision), 0)::int AS max_rev FROM operacion.versiones_planos WHERE organizacion_id = $1 AND almacen_id = $2`,
            [contexto.organizacionId, almacenId],
          );
          const insVer = await cliente.query(
            `INSERT INTO operacion.versiones_planos (organizacion_id, almacen_id, numero_revision, estado, observaciones, usuario_creacion_id, datos_malla)
             VALUES ($1, $2, $3, 'borrador', 'Actualización geométrica de almacén', $4, '{"groups":{}}'::jsonb)
             RETURNING id`,
            [contexto.organizacionId, almacenId, maxRev.rows[0].max_rev + 1, contexto.usuarioId],
          );
          versionBorradorId = insVer.rows[0].id;
        }

        let elevAcumulada = 0;
        for (const np of nivelesPost.rows) {
          const polyPiso = Number(np.pisoNumero) === 1 || Number(np.retiroMetros) <= 0
            ? poligonoFinal
            : aplicarRetiroPoligono(poligonoFinal, Number(np.retiroMetros));
          if (polyPiso.length < 3) {
            throw new BadRequestException(
              `Las nuevas dimensiones dejan inválido el retiro perimetral (${np.retiroMetros} m) del Piso ${np.pisoNumero}.`,
            );
          }
          await cliente.query(
            `UPDATE operacion.niveles_edificio SET poligono = $3 WHERE organizacion_id = $1 AND id = $2`,
            [contexto.organizacionId, np.id, JSON.stringify(polyPiso)],
          );
          await cliente.query(
            `INSERT INTO operacion.niveles_planos (organizacion_id, version_plano_id, nivel_edificio_id, elevacion_m, altura_libre_m, contorno, usuario_creacion_id)
             VALUES ($1, $2, $3, $4, $5, $6, $7)
             ON CONFLICT (organizacion_id, version_plano_id, nivel_edificio_id)
             DO UPDATE SET contorno = EXCLUDED.contorno, elevacion_m = EXCLUDED.elevacion_m, altura_libre_m = EXCLUDED.altura_libre_m`,
            [
              contexto.organizacionId,
              versionBorradorId,
              np.id,
              elevAcumulada,
              Math.max(0.5, Number(np.alturaMetros || 3.0)),
              JSON.stringify(polyPiso),
              contexto.usuarioId,
            ],
          );
          elevAcumulada += Number(np.alturaMetros || 3.0);
        }
      }

      const row = res.rows[0];
      return {
        ...row,
        vertices: poligonoFinal,
        contorno: poligonoFinal,
        superficieGeometricaM2: redondearM(areaPoligonoShoelace(poligonoFinal), 2),
      };
    });
  }

  async cambiarEstadoAlmacen(
    contexto: ContextoUsuario,
    almacenId: UUID,
    dto: CambiarEstadoAlmacenDto,
  ): Promise<{ id: UUID; estaActivo: boolean; mensaje: string; dependencias: DependenciasAlmacen }> {
    return await this.transaccional.ejecutarEnTransaccion(contexto, async (cliente) => {
      const lockRes = await cliente.query(
        `SELECT id, codigo, nombre, forma, ancho_m::float AS "anchoMetros", largo_m::float AS "largoMetros",
                vertices, esta_activo AS "estaActivo"
         FROM operacion.almacenes
         WHERE organizacion_id = $1 AND id = $2
         FOR UPDATE`,
        [contexto.organizacionId, almacenId],
      );
      if (lockRes.rows.length === 0) {
        throw new NotFoundException('El almacén especificado no existe.');
      }
      const alm = lockRes.rows[0];
      const deps = await this.calcularDependenciasTx(cliente, contexto.organizacionId, almacenId);

      if (!dto.estaActivo) {
        if (deps.tieneStockActivo || deps.tieneOperacionesAbiertas) {
          const razones: string[] = [];
          if (deps.asignacionesActivasCount > 0) razones.push(`${deps.asignacionesActivasCount} asignación(es) activa(s) en cuadrantes`);
          if (deps.kardexSaldoPositivo) razones.push(`saldo activo en Kardex (${deps.saldoTotalUnidades})`);
          if (deps.bloqueosActivosCount > 0) razones.push(`${deps.bloqueosActivosCount} bloqueo(s) abierto(s)`);
          if (deps.visitasAbiertasCount > 0) razones.push(`${deps.visitasAbiertasCount} visita(s) abierta(s) en garita`);
          throw new ConflictException(
            `No se puede desactivar ni archivar el almacén ${alm.codigo} porque mantiene operaciones o mercancía activa: ${razones.join(', ')}.`,
          );
        }

        if ((deps.tieneHistorialInventario || deps.zonasActivasCount > 0 || deps.zonasCadCount > 0) && !dto.confirmarConHistorial) {
          throw new ConflictException(
            `El almacén ${alm.codigo} no tiene stock activo, pero conserva historial o zonas (${deps.movimientosHistoricosCount} movimiento(s), ${deps.expedientesVinculadosCount} expediente(s), ${Math.max(deps.zonasActivasCount, deps.zonasCadCount)} zona(s)). Confirme el archivado preservando historial.`,
          );
        }

        await cliente.query(
          `UPDATE operacion.almacenes SET esta_activo = false WHERE organizacion_id = $1 AND id = $2`,
          [contexto.organizacionId, almacenId],
        );

        await cliente.query(
          `INSERT INTO operacion.eventos_pendientes_notificacion (
             organizacion_id, tipo_evento, modulo, severidad, titulo, mensaje,
             entidad_tipo, entidad_clave, ruta_destino
           ) VALUES ($1, 'almacen_desactivado', 'M03', 'advertencia', 'Almacén Desactivado', $2, 'almacenes', $3, '/inventario-deposito')`,
          [
            contexto.organizacionId,
            `Se desactivó/archivó el almacén ${alm.codigo} - ${alm.nombre}. ${dto.motivo ? 'Motivo: ' + dto.motivo.trim() : 'Historial preservado.'}`,
            JSON.stringify({ id: almacenId, codigo: alm.codigo }),
          ],
        );

        return {
          id: almacenId,
          estaActivo: false,
          mensaje: deps.tieneHistorialInventario
            ? `Almacén ${alm.codigo} archivado correctamente. Todo su historial, movimientos y documentos han sido preservados.`
            : `Almacén ${alm.codigo} desactivado correctamente.`,
          dependencias: deps,
        };
      } else {
        // Reactivar validando geometría y existencia de pisos activos
        const poly = construirPoligonoAlmacen(alm.forma, alm.anchoMetros, alm.largoMetros, alm.vertices);
        const val = validarPoligonoSimple(poly, { longitudMinSegmentoM: 0.01 });
        if (!val.valido) {
          throw new ConflictException(
            `No se puede reactivar el almacén ${alm.codigo}: su geometría registrada es inválida (${val.error}).`,
          );
        }
        if (deps.pisosActivosCount < 1) {
          throw new ConflictException(
            `No se puede reactivar el almacén ${alm.codigo}: no cuenta con pisos activos configurados.`,
          );
        }

        await cliente.query(
          `UPDATE operacion.almacenes SET esta_activo = true WHERE organizacion_id = $1 AND id = $2`,
          [contexto.organizacionId, almacenId],
        );

        return {
          id: almacenId,
          estaActivo: true,
          mensaje: `Almacén ${alm.codigo} reactivado y disponible para operación.`,
          dependencias: deps,
        };
      }
    });
  }

  async eliminarAlmacen(contexto: ContextoUsuario, almacenId: UUID): Promise<{ id: UUID; mensaje: string }> {
    return await this.transaccional.ejecutarEnTransaccion(contexto, async (cliente) => {
      const lockRes = await cliente.query(
        `SELECT id, codigo, nombre FROM operacion.almacenes WHERE organizacion_id = $1 AND id = $2 FOR UPDATE`,
        [contexto.organizacionId, almacenId],
      );
      if (lockRes.rows.length === 0) {
        throw new NotFoundException('El almacén especificado no existe.');
      }
      const alm = lockRes.rows[0];
      const deps = await this.calcularDependenciasTx(cliente, contexto.organizacionId, almacenId);

      if (!deps.puedeEliminarLimpiamente) {
        const motivos: string[] = [];
        if (deps.tieneStockActivo) motivos.push(`${deps.asignacionesActivasCount} asignación(es) de mercancía activa`);
        if (deps.tieneOperacionesAbiertas) motivos.push('bloqueos o visitas abiertas');
        if (deps.movimientosHistoricosCount > 0) motivos.push(`${deps.movimientosHistoricosCount} movimiento(s) históricos`);
        if (deps.expedientesVinculadosCount > 0) motivos.push(`${deps.expedientesVinculadosCount} expediente(s) M06`);
        if (deps.accesosVinculadosCount > 0) motivos.push(`${deps.accesosVinculadosCount} registro(s) de acceso M04`);
        if (Math.max(deps.zonasActivasCount, deps.zonasCadCount) > 0) {
          motivos.push(`${Math.max(deps.zonasActivasCount, deps.zonasCadCount)} zona(s) configurada(s)`);
        }
        throw new ConflictException(
          `No se puede eliminar lógicamente el almacén ${alm.codigo} porque tiene dependencias: ${motivos.join(', ')}. ${
            deps.puedeDesactivarConHistorial
              ? 'Puede archivarlo preservando su historial desde la acción «Archivar».'
              : 'Primero libere o reubique la mercancía activa y cierre las operaciones abiertas.'
          }`,
        );
      }

      await cliente.query(
        `UPDATE operacion.almacenes SET esta_activo = false WHERE organizacion_id = $1 AND id = $2`,
        [contexto.organizacionId, almacenId],
      );

      return { id: almacenId, mensaje: `Almacén ${alm.codigo} eliminado lógicamente correctamente.` };
    });
  }

  // ==========================================
  // GESTIÓN DE PISOS (NIVELES)
  // ==========================================
  async listarPisos(contexto: ContextoUsuario, almacenId: UUID): Promise<PisoItem[]> {
    return await this.transaccional.ejecutarConsultaSegura(contexto, async (cliente) => {
      const sql = `
        SELECT id, almacen_id AS "almacenId", codigo, nombre,
               COALESCE(piso_numero, 1)::int AS "pisoNumero",
               COALESCE(retiro_m, 0.0)::float AS "retiroMetros",
               COALESCE(altura_metros, 3.0)::float AS "alturaMetros",
               poligono, esta_activo AS "estaActivo"
        FROM operacion.niveles_edificio
        WHERE organizacion_id = $1 AND almacen_id = $2 AND esta_activo = true
        ORDER BY piso_numero ASC, codigo ASC
      `;
      const res = await cliente.query(sql, [contexto.organizacionId, almacenId]);
      return res.rows;
    });
  }

  async crearPiso(
    contexto: ContextoUsuario,
    almacenId: UUID,
    dto: CrearPisoDto,
  ): Promise<PisoItem> {
    return await this.transaccional.ejecutarEnTransaccion(contexto, async (cliente) => {
      const almRes = await cliente.query(
        `SELECT id, forma, ancho_m::float AS "anchoMetros", largo_m::float AS "largoMetros", vertices
         FROM operacion.almacenes WHERE organizacion_id = $1 AND id = $2 FOR UPDATE`,
        [contexto.organizacionId, almacenId],
      );
      if (almRes.rows.length === 0) {
        throw new NotFoundException('El almacén no existe.');
      }
      const alm = almRes.rows[0];

      const totalPisosRes = await cliente.query(
        `SELECT COUNT(*)::int AS total, COALESCE(MAX(piso_numero), 0)::int AS max_piso
         FROM operacion.niveles_edificio
         WHERE organizacion_id = $1 AND almacen_id = $2 AND esta_activo = true`,
        [contexto.organizacionId, almacenId],
      );
      const totalActivos = Number(totalPisosRes.rows[0].total || 0);
      if (totalActivos >= 10) {
        throw new BadRequestException('No se pueden registrar más de 10 pisos activos por almacén.');
      }
      const maxPiso = Number(totalPisosRes.rows[0].max_piso || 0);
      const siguienteNumero = dto.pisoNumero || maxPiso + 1;

      const dupNum = await cliente.query(
        `SELECT id FROM operacion.niveles_edificio
         WHERE organizacion_id = $1 AND almacen_id = $2 AND piso_numero = $3 AND esta_activo = true LIMIT 1`,
        [contexto.organizacionId, almacenId, siguienteNumero],
      );
      if (dupNum.rows.length > 0) {
        throw new ConflictException(`Ya existe un piso activo con el número ${siguienteNumero}.`);
      }

      let codigoPiso = (dto.codigo?.trim().toUpperCase()) || (siguienteNumero === 1 ? 'PB' : `P${siguienteNumero}`);
      // Evitar colisión UNIQUE (organizacion_id, almacen_id, codigo) contra pisos inactivos históricos
      const dupCod = await cliente.query(
        `SELECT id, esta_activo FROM operacion.niveles_edificio
         WHERE organizacion_id = $1 AND almacen_id = $2 AND codigo = $3 LIMIT 1`,
        [contexto.organizacionId, almacenId, codigoPiso],
      );
      if (dupCod.rows.length > 0) {
        if (dupCod.rows[0].esta_activo) {
          throw new ConflictException(`Ya existe un piso activo con el código ${codigoPiso}.`);
        }
        codigoPiso = `${codigoPiso}_${Date.now().toString(36).slice(-4).toUpperCase()}`;
      }

      const retiro = siguienteNumero === 1 ? 0 : redondearM(Number(dto.retiroMetros || 0), 2);
      const altura = dto.alturaMetros && dto.alturaMetros > 0 ? redondearM(Number(dto.alturaMetros), 2) : 3.0;
      const polyBase = construirPoligonoAlmacen(alm.forma, alm.anchoMetros, alm.largoMetros, alm.vertices);
      let polyNivel: Punto2D[] | null = dto.poligono && dto.poligono.length >= 3 ? dto.poligono : null;
      if (!polyNivel) {
        polyNivel = retiro > 0 ? aplicarRetiroPoligono(polyBase, retiro) : polyBase;
      }
      if (polyNivel.length < 3) {
        throw new BadRequestException(
          `El retiro perimetral de ${retiro} m es demasiado grande para las dimensiones ${alm.anchoMetros} × ${alm.largoMetros} m.`,
        );
      }

      const sql = `
        INSERT INTO operacion.niveles_edificio (
          organizacion_id, almacen_id, codigo, nombre, piso_numero, retiro_m, altura_metros, poligono, usuario_creacion_id
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
        RETURNING id, almacen_id AS "almacenId", codigo, nombre,
                  piso_numero AS "pisoNumero", retiro_m::float AS "retiroMetros",
                  COALESCE(altura_metros, 3.0)::float AS "alturaMetros",
                  poligono, esta_activo AS "estaActivo"
      `;
      const res = await cliente.query(sql, [
        contexto.organizacionId,
        almacenId,
        codigoPiso,
        dto.nombre.trim(),
        siguienteNumero,
        retiro,
        altura,
        JSON.stringify(polyNivel),
        contexto.usuarioId,
      ]);

      await cliente.query(
        `UPDATE operacion.almacenes SET cantidad_pisos = (
           SELECT COUNT(*)::int FROM operacion.niveles_edificio WHERE organizacion_id = $1 AND almacen_id = $2 AND esta_activo = true
         ) WHERE organizacion_id = $1 AND id = $2`,
        [contexto.organizacionId, almacenId],
      );

      return res.rows[0];
    });
  }

  async actualizarPiso(
    contexto: ContextoUsuario,
    almacenId: UUID,
    pisoId: UUID,
    dto: ActualizarPisoDto,
  ): Promise<PisoItem> {
    return await this.transaccional.ejecutarEnTransaccion(contexto, async (cliente) => {
      const almRes = await cliente.query(
        `SELECT forma, ancho_m::float AS "anchoMetros", largo_m::float AS "largoMetros", vertices
         FROM operacion.almacenes WHERE organizacion_id = $1 AND id = $2`,
        [contexto.organizacionId, almacenId],
      );
      if (almRes.rows.length === 0) throw new NotFoundException('Almacén no encontrado.');
      const alm = almRes.rows[0];

      let targetPisoId = pisoId;
      const esUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(pisoId);
      if (!esUuid) {
        const num = parseInt(pisoId, 10);
        const resNum = await cliente.query(
          `SELECT id FROM operacion.niveles_edificio WHERE organizacion_id = $1 AND almacen_id = $2 AND piso_numero = $3 AND esta_activo = true LIMIT 1`,
          [contexto.organizacionId, almacenId, isNaN(num) ? 1 : num],
        );
        if (resNum.rows.length > 0) targetPisoId = resNum.rows[0].id;
      }

      const pisoActualRes = await cliente.query(
        `SELECT id, piso_numero AS "pisoNumero", retiro_m::float AS "retiroMetros", poligono
         FROM operacion.niveles_edificio
         WHERE organizacion_id = $1 AND almacen_id = $2 AND id = $3 FOR UPDATE`,
        [contexto.organizacionId, almacenId, targetPisoId],
      );
      if (pisoActualRes.rows.length === 0) {
        throw new NotFoundException('No se encontró el piso a actualizar.');
      }
      const pisoActual = pisoActualRes.rows[0];
      const esPlantaBaja = Number(pisoActual.pisoNumero) === 1;

      if (esPlantaBaja && dto.retiroMetros !== undefined && dto.retiroMetros > 0) {
        throw new BadRequestException('La Planta Baja (Piso 1) no admite retiro perimetral mayor a 0 m.');
      }

      const retiroFinal = esPlantaBaja
        ? 0
        : dto.retiroMetros !== undefined
        ? redondearM(Number(dto.retiroMetros), 2)
        : Number(pisoActual.retiroMetros || 0);

      let polyUpdate: Punto2D[] | null = null;
      if (dto.poligono && dto.poligono.length >= 3) {
        const val = validarPoligonoSimple(dto.poligono, {
          longitudMinSegmentoM: 0.1,
          anchoMaxM: alm.anchoMetros,
          largoMaxM: alm.largoMetros,
        });
        if (!val.valido) throw new BadRequestException(`Polígono de piso inválido: ${val.error}`);
        polyUpdate = val.vertices;
      } else if (dto.retiroMetros !== undefined && Math.abs(retiroFinal - Number(pisoActual.retiroMetros || 0)) > 0.001) {
        const polyBase = construirPoligonoAlmacen(alm.forma, alm.anchoMetros, alm.largoMetros, alm.vertices);
        const polyCalc = retiroFinal > 0 ? aplicarRetiroPoligono(polyBase, retiroFinal) : polyBase;
        if (polyCalc.length < 3) {
          throw new BadRequestException(
            `El retiro de ${retiroFinal} m excede el espacio físico del almacén (${alm.anchoMetros} × ${alm.largoMetros} m).`,
          );
        }
        // Si el retiro aumenta, verificar que ninguna microcelda con mercancía activa quede fuera
        if (retiroFinal > Number(pisoActual.retiroMetros || 0)) {
          const soportaMascara = await this.transaccional.soportaMascaraSubceldas(cliente);
          const occRes = await cliente.query(
            `SELECT fila, columna, codigo_cuadrante, ${soportaMascara ? 'mascara_subceldas' : `${MASCARA_CELDA_COMPLETA} AS mascara_subceldas`}
             FROM operacion.asignaciones_cuadrantes_inventario
             WHERE organizacion_id = $1 AND nivel_edificio_id = $2 AND estado = 'activo'`,
            [contexto.organizacionId, targetPisoId],
          );
          if (occRes.rows.length > 0) {
            const pMask = calcularMascarasPerimetroPorCelda50(alm.anchoMetros, alm.largoMetros, polyCalc);
            for (const o of occRes.rows) {
              const ci = o.fila * pMask.cols50 + o.columna;
              const allowed = ci >= 0 && ci < pMask.mascaras.length ? pMask.mascaras[ci] : 0;
              const used = Number(o.mascara_subceldas ?? MASCARA_CELDA_COMPLETA) & MASCARA_CELDA_COMPLETA;
              if ((used & ~allowed) !== 0) {
                throw new ConflictException(
                  `No se puede aplicar un retiro de ${retiroFinal} m en el Piso ${pisoActual.pisoNumero} porque dejaría mercancía activa fuera del perímetro (${o.codigo_cuadrante}).`,
                );
              }
            }
          }
        }
        polyUpdate = polyCalc;
      }

      const sql = `
        UPDATE operacion.niveles_edificio
        SET nombre = COALESCE($4, nombre),
            retiro_m = $5,
            altura_metros = COALESCE($6, altura_metros),
            poligono = COALESCE($7, poligono)
        WHERE organizacion_id = $1 AND almacen_id = $2 AND id = $3
        RETURNING id, almacen_id AS "almacenId", codigo, nombre,
                  piso_numero AS "pisoNumero", retiro_m::float AS "retiroMetros",
                  COALESCE(altura_metros, 3.0)::float AS "alturaMetros",
                  poligono, esta_activo AS "estaActivo"
      `;
      const res = await cliente.query(sql, [
        contexto.organizacionId,
        almacenId,
        targetPisoId,
        dto.nombre?.trim() || null,
        retiroFinal,
        dto.alturaMetros !== undefined ? dto.alturaMetros : null,
        polyUpdate ? JSON.stringify(polyUpdate) : null,
      ]);
      return res.rows[0];
    });
  }

  async eliminarPiso(
    contexto: ContextoUsuario,
    almacenId: UUID,
    pisoId: UUID,
  ): Promise<{ id: UUID; mensaje: string }> {
    return await this.transaccional.ejecutarEnTransaccion(contexto, async (cliente) => {
      let targetPisoId = pisoId;
      const esUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(pisoId);
      if (!esUuid) {
        const num = parseInt(pisoId, 10);
        const resNum = await cliente.query(
          `SELECT id FROM operacion.niveles_edificio WHERE organizacion_id = $1 AND almacen_id = $2 AND piso_numero = $3 AND esta_activo = true LIMIT 1`,
          [contexto.organizacionId, almacenId, isNaN(num) ? 1 : num],
        );
        if (resNum.rows.length > 0) targetPisoId = resNum.rows[0].id;
      }

      const pisoRes = await cliente.query(
        `SELECT id, codigo, nombre, piso_numero AS "pisoNumero"
         FROM operacion.niveles_edificio
         WHERE organizacion_id = $1 AND almacen_id = $2 AND id = $3 AND esta_activo = true FOR UPDATE`,
        [contexto.organizacionId, almacenId, targetPisoId],
      );
      if (pisoRes.rows.length === 0) {
        throw new NotFoundException('El piso no existe o ya fue desactivado.');
      }
      const piso = pisoRes.rows[0];

      const countRes = await cliente.query(
        `SELECT COUNT(*)::int AS total FROM operacion.niveles_edificio
         WHERE organizacion_id = $1 AND almacen_id = $2 AND esta_activo = true`,
        [contexto.organizacionId, almacenId],
      );
      if (countRes.rows[0].total <= 1) {
        throw new BadRequestException('No se puede eliminar el único piso válido del almacén.');
      }
      if (Number(piso.pisoNumero) === 1) {
        throw new BadRequestException('No se puede eliminar la Planta Baja (Piso 1) mientras existan pisos superiores activos.');
      }

      const asignacionesRes = await cliente.query(
        `SELECT COUNT(*)::int AS total FROM operacion.asignaciones_cuadrantes_inventario
         WHERE organizacion_id = $1 AND nivel_edificio_id = $2 AND estado = 'activo'`,
        [contexto.organizacionId, targetPisoId],
      );
      if (asignacionesRes.rows[0].total > 0) {
        throw new ConflictException('No se puede eliminar un piso con mercancía activa asignada en sus cuadrantes.');
      }

      const sufijo = `__HIST_${String(targetPisoId).replace(/[^a-zA-Z0-9]/g, '').slice(0, 8)}`;
      await cliente.query(
        `UPDATE operacion.niveles_edificio
         SET esta_activo = false, codigo = LEFT(codigo || $4, 30)
         WHERE organizacion_id = $1 AND almacen_id = $2 AND id = $3`,
        [contexto.organizacionId, almacenId, targetPisoId, sufijo],
      );

      // Limpiar entradas de ese piso en el borrador activo de datos_malla si no tiene historial activo
      const borradorRes = await cliente.query(
        `SELECT id, datos_malla FROM operacion.versiones_planos
         WHERE organizacion_id = $1 AND almacen_id = $2 AND estado = 'borrador'
         ORDER BY numero_revision DESC LIMIT 1`,
        [contexto.organizacionId, almacenId],
      );
      if (borradorRes.rows.length > 0) {
        const dm = borradorRes.rows[0].datos_malla || { groups: {} };
        if (dm.groups && typeof dm.groups === 'object') {
          delete dm.groups[String(piso.pisoNumero)];
          delete dm.groups[targetPisoId];
          await cliente.query(
            `UPDATE operacion.versiones_planos SET datos_malla = $3 WHERE organizacion_id = $1 AND id = $2`,
            [contexto.organizacionId, borradorRes.rows[0].id, JSON.stringify(dm)],
          );
        }
      }

      await cliente.query(
        `UPDATE operacion.almacenes SET cantidad_pisos = (
           SELECT COUNT(*)::int FROM operacion.niveles_edificio WHERE organizacion_id = $1 AND almacen_id = $2 AND esta_activo = true
         ) WHERE organizacion_id = $1 AND id = $2`,
        [contexto.organizacionId, almacenId],
      );

      return { id: targetPisoId, mensaje: `Piso ${piso.pisoNumero} (${piso.nombre}) desactivado correctamente.` };
    });
  }

  // ==========================================
  // PERSISTENCIA DE CUADRANTES CAD POR PISO (10 CM + 50 CM)
  // ==========================================
  async obtenerCuadrantesCad(contexto: ContextoUsuario, almacenId: UUID): Promise<any> {
    return await this.transaccional.ejecutarConsultaSegura(contexto, async (cliente) => {
      const sql = `
        SELECT datos_malla AS "datosMalla"
        FROM operacion.versiones_planos
        WHERE organizacion_id = $1 AND almacen_id = $2
        ORDER BY (datos_malla IS NOT NULL AND datos_malla != '{}'::jsonb) DESC, numero_revision DESC
        LIMIT 1
      `;
      const res = await cliente.query(sql, [contexto.organizacionId, almacenId]);
      return res.rows[0]?.datosMalla || { groups: {} };
    });
  }

  async guardarCuadrantesCad(contexto: ContextoUsuario, almacenId: UUID, datosMalla: any): Promise<any> {
    return await this.transaccional.ejecutarEnTransaccion(contexto, async (cliente) => {
      if (!datosMalla || typeof datosMalla !== 'object' || !datosMalla.groups || typeof datosMalla.groups !== 'object') {
        throw new BadRequestException('Estructura de datosMalla inválida: se requiere objeto «groups».');
      }

      const almRes = await cliente.query(
        `SELECT id, codigo, forma, ancho_m::float AS "anchoMetros", largo_m::float AS "largoMetros", vertices
         FROM operacion.almacenes WHERE organizacion_id = $1 AND id = $2 FOR UPDATE`,
        [contexto.organizacionId, almacenId],
      );
      if (almRes.rows.length === 0) throw new NotFoundException('Almacén no encontrado.');
      const alm = almRes.rows[0];
      const ancho = Number(alm.anchoMetros || 20);
      const largo = Number(alm.largoMetros || 13);
      const polyAlm = construirPoligonoAlmacen(alm.forma, ancho, largo, alm.vertices);
      const cols = cols50DeAncho(ancho);
      const rows = rows50DeLargo(largo);
      const totalCeldas = cols * rows;
      const cols10F = cols10FisicasDeAncho(ancho);
      const rows10F = rows10FisicasDeLargo(largo);
      const maskPerimetroAlm = calcularMascarasPerimetroPorCelda50(ancho, largo, polyAlm);

      const nivelesRes = await cliente.query(
        `SELECT id, piso_numero AS "pisoNumero", poligono FROM operacion.niveles_edificio
         WHERE organizacion_id = $1 AND almacen_id = $2 AND esta_activo = true`,
        [contexto.organizacionId, almacenId],
      );
      const maskPerimetroPorNivel = new Map<string, Int32Array>();
      for (const n of nivelesRes.rows) {
        const polyNivel =
          Array.isArray(n.poligono) && n.poligono.length >= 3
            ? n.poligono
            : polyAlm;
        const pMask = calcularMascarasPerimetroPorCelda50(ancho, largo, polyNivel).mascaras;
        maskPerimetroPorNivel.set(String(n.pisoNumero), pMask);
        maskPerimetroPorNivel.set(n.id, pMask);
      }

      const nuevosGrupos = datosMalla.groups;

      // 1. Validar estructura, no-solapamiento de microceldas entre zonas del mismo piso y límites físicos
      for (const pisoKey of Object.keys(nuevosGrupos)) {
        const gruposPiso = nuevosGrupos[pisoKey];
        if (!Array.isArray(gruposPiso)) continue;
        // Evitar validar dos veces el mismo piso si existen alias; se valida por clave
        const pMaskArr = maskPerimetroPorNivel.get(pisoKey) || maskPerimetroAlm.mascaras;
        const ocupacionZonas = new Map<number, { mask: number; name: string }>();

        for (const g of gruposPiso) {
          if (!g || typeof g !== 'object') continue;
          const cells: number[] = Array.isArray(g.cells) ? g.cells : [];
          for (const ci of cells) {
            if (!Number.isInteger(ci) || ci < 0 || ci >= totalCeldas) {
              throw new BadRequestException(
                `La zona «${g.name || g.id}» contiene una celda fuera de rango (${ci}) para el almacén de ${ancho}×${largo} m (${cols10F}×${rows10F} posiciones de 10 cm).`,
              );
            }
            const maskZona = obtenerMascaraZonaEnCelda50(g, ci);
            if (maskZona === 0) continue;
            // Verificar no-solapamiento con otra zona dentro de este mismo pisoKey
            const previa = ocupacionZonas.get(ci);
            if (previa && (previa.mask & maskZona) !== 0 && previa.name !== g.name) {
              throw new BadRequestException(
                `Solapamiento geométrico detectado en cuadrante macro ${ci} entre «${previa.name}» y «${g.name}».`,
              );
            }
            ocupacionZonas.set(ci, {
              mask: ((previa?.mask || 0) | maskZona) & MASCARA_CELDA_COMPLETA,
              name: g.name || g.id,
            });
            // Nota: para zonas nuevas con subceldasPorCelda, exigir que los bits estén dentro del perímetro real
            if (g.subceldasPorCelda && typeof g.subceldasPorCelda === 'object' && g.subceldasPorCelda[String(ci)] !== undefined) {
              const pAllowed = pMaskArr[ci] ?? 0;
              if ((maskZona & ~pAllowed) !== 0) {
                const r = Math.floor(ci / cols);
                const c = ci % cols;
                throw new BadRequestException(
                  `La zona «${g.name || g.id}» incluye microceldas de 10 cm fuera del perímetro físico en F${String(r + 1).padStart(2, '0')}-C${String(c + 1).padStart(2, '0')}.`,
                );
              }
            }
          }
        }
      }

      // 2. Validar RN-08 BIT A BIT (10×10 cm): protección estricta de microceldas ocupadas
      const soportaMascara = await this.transaccional.soportaMascaraSubceldas(cliente);
      const ocupacionesActivas = await cliente.query(
        `SELECT aci.fila, aci.columna, aci.codigo_cuadrante, ne.piso_numero, ne.id AS nivel_id, m.numero_ingreso,
                ${soportaMascara ? 'aci.mascara_subceldas::int AS mascara_subceldas' : `${MASCARA_CELDA_COMPLETA}::int AS mascara_subceldas`}
         FROM operacion.asignaciones_cuadrantes_inventario aci
         JOIN operacion.niveles_edificio ne ON ne.id = aci.nivel_edificio_id
         JOIN operacion.movimientos_inventario m ON m.id = aci.movimiento_id
         WHERE aci.organizacion_id = $1 AND aci.almacen_id = $2 AND aci.estado = 'activo'`,
        [contexto.organizacionId, almacenId],
      );

      if (ocupacionesActivas.rows.length > 0) {
        for (const ocupacion of ocupacionesActivas.rows) {
          const gruposPiso = obtenerGruposDeduplicadosDePiso(
            nuevosGrupos,
            ocupacion.piso_numero,
            ocupacion.nivel_id,
          );
          const cellIndex = ocupacion.fila * cols + ocupacion.columna;
          const mascaraOcupada = Number(ocupacion.mascara_subceldas ?? MASCARA_CELDA_COMPLETA) & MASCARA_CELDA_COMPLETA;

          // Verificar cada bit ocupado contra zonas de estiba
          let bitsCubiertosPorEstiba = 0;
          let tipoNoEstibaEncontrado: string | null = null;
          for (const g of gruposPiso) {
            const mZona = obtenerMascaraZonaEnCelda50(g, cellIndex);
            const overlap = mZona & mascaraOcupada;
            if (overlap !== 0) {
              if (g.type === 'estiba') {
                bitsCubiertosPorEstiba |= overlap;
              } else {
                tipoNoEstibaEncontrado = g.type;
              }
            }
          }

          if (tipoNoEstibaEncontrado) {
            throw new BadRequestException(
              `No se puede cambiar a «${tipoNoEstibaEncontrado}» la zona/microcelda del cuadrante ${ocupacion.codigo_cuadrante} (Piso ${ocupacion.piso_numero}) porque contiene mercancía activa registrada (${ocupacion.numero_ingreso || 'Ingreso'}). Solamente puede ser de tipo estiba. (RN-08)`,
            );
          }

          if ((mascaraOcupada & ~bitsCubiertosPorEstiba) !== 0) {
            throw new BadRequestException(
              `No se puede eliminar ni reducir la zona que contiene el cuadrante ${ocupacion.codigo_cuadrante} (Piso ${ocupacion.piso_numero}) porque contiene mercancía activa registrada (${ocupacion.numero_ingreso || 'Ingreso'}). (RN-08)`,
            );
          }
        }
      }

      // 3. Sincronizar zonas CAD con operacion.zonas (evitando colisión de prefijo entre pisos)
      const codigosActivosSet = new Set<string>();
      for (const pisoKey of Object.keys(nuevosGrupos)) {
        const grupos = nuevosGrupos[pisoKey];
        if (!Array.isArray(grupos)) continue;
        for (const g of grupos) {
          if (g && g.name) {
            const cleanId = String(g.id || 'EST').replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
            const codZona = 'ZON-' + cleanId.slice(0, 15);
            if (codigosActivosSet.has(codZona)) continue;
            codigosActivosSet.add(codZona);
            const finalidad = g.type === 'estiba' ? 'almacenamiento' : 'circulacion';
            await cliente.query(
              `INSERT INTO operacion.zonas (
                 organizacion_id, almacen_id, codigo, nombre, finalidad, esta_activo, usuario_creacion_id
               ) VALUES ($1, $2, $3, $4, $5, true, $6)
               ON CONFLICT (organizacion_id, almacen_id, codigo)
               DO UPDATE SET nombre = EXCLUDED.nombre, finalidad = EXCLUDED.finalidad, esta_activo = true`,
              [contexto.organizacionId, almacenId, codZona, g.name, finalidad, contexto.usuarioId],
            );
          }
        }
      }
      const codigosActivos = Array.from(codigosActivosSet);
      if (codigosActivos.length > 0) {
        await cliente.query(
          `UPDATE operacion.zonas SET esta_activo = false
           WHERE organizacion_id = $1 AND almacen_id = $2 AND codigo != ALL($3)`,
          [contexto.organizacionId, almacenId, codigosActivos],
        );
      } else {
        await cliente.query(
          `UPDATE operacion.zonas SET esta_activo = false
           WHERE organizacion_id = $1 AND almacen_id = $2`,
          [contexto.organizacionId, almacenId],
        );
      }

      // 4. Persistir en borrador activo o abrir nueva revisión
      const borradorRes = await cliente.query(
        `SELECT id FROM operacion.versiones_planos
         WHERE organizacion_id = $1 AND almacen_id = $2 AND estado = 'borrador'
         ORDER BY numero_revision DESC LIMIT 1`,
        [contexto.organizacionId, almacenId],
      );

      let versionId: UUID;
      if (borradorRes.rows.length > 0) {
        versionId = borradorRes.rows[0].id;
        await cliente.query(
          `UPDATE operacion.versiones_planos SET datos_malla = $3
           WHERE organizacion_id = $1 AND id = $2`,
          [contexto.organizacionId, versionId, JSON.stringify(datosMalla)],
        );
      } else {
        const maxRevRes = await cliente.query(
          `SELECT COALESCE(MAX(numero_revision), 0)::int AS max_rev
           FROM operacion.versiones_planos WHERE organizacion_id = $1 AND almacen_id = $2`,
          [contexto.organizacionId, almacenId],
        );
        const nextRev = Number(maxRevRes.rows[0]?.max_rev || 0) + 1;

        const insertRes = await cliente.query(
          `INSERT INTO operacion.versiones_planos (
             organizacion_id, almacen_id, numero_revision, estado, usuario_creacion_id, datos_malla
           ) VALUES ($1, $2, $3, 'borrador', $4, $5) RETURNING id`,
          [contexto.organizacionId, almacenId, nextRev, contexto.usuarioId, JSON.stringify(datosMalla)],
        );
        versionId = insertRes.rows[0].id;

        const ultimaVersion = await cliente.query(
          `SELECT id FROM operacion.versiones_planos
           WHERE organizacion_id = $1 AND almacen_id = $2 AND id <> $3
           ORDER BY numero_revision DESC LIMIT 1`,
          [contexto.organizacionId, almacenId, versionId],
        );
        if (ultimaVersion.rows.length > 0) {
          await cliente.query(
            `INSERT INTO operacion.niveles_planos (
               organizacion_id, version_plano_id, nivel_edificio_id, elevacion_m,
               altura_libre_m, contorno, usuario_creacion_id
             )
             SELECT organizacion_id, $2, nivel_edificio_id, elevacion_m,
                    altura_libre_m, contorno, $3
             FROM operacion.niveles_planos
             WHERE organizacion_id = $1 AND version_plano_id = $4`,
            [contexto.organizacionId, versionId, contexto.usuarioId, ultimaVersion.rows[0].id],
          );
        }
      }

      return { versionPlanoId: versionId, datosMalla };
    });
  }
}
