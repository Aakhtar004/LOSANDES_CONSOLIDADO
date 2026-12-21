import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { ContextoTransaccionalService } from '@infraestructura/base-datos/contexto-transaccional.service';
import { ValidadorEspacialService } from '../dominio/validador-espacial.service';
import { ContextoUsuario, UUID } from '@compartido/tipos/comunes';
import {
  AREA_MICROCELDA_M2,
  MASCARA_COMPLETA_25,
  contarBits25,
} from '@modulos/inventarios/dominio/mascara-subceldas.util';
import {
  aplicarRetiroPoligono,
  areaPoligonoShoelace,
  calcularMascarasPerimetroPorCelda50,
  cols50DeAncho,
  construirPoligonoAlmacen,
  encontrarMayorRectanguloEnMatriz,
  obtenerMascaraZonaEnCelda50,
  rows50DeLargo,
} from '../dominio/geometria-almacen-10cm.util';

const CELDA_LADO_M = 0.5;
const CELDA_AREA_M2 = 0.25;

export interface RectanguloContinuoLibre {
  almacenId: UUID;
  almacenCodigo: string;
  almacenNombre: string;
  nivelEdificioId: UUID;
  pisoNumero: number;
  pisoNombre: string;
  zonaId: string;
  zonaNombre: string;
  filaInicio: number;
  colInicio: number;
  filas: number;
  columnas: number;
  anchoM: number;
  largoM: number;
  cuadrantes: number;
  superficieM2: number;
  codigoInicio: string;
  codigoFin: string;
  rotado?: boolean;
  porcentajeOcupacionZona?: number;
}

export interface FragmentacionEspacialDto {
  cantidadIslasLibres: number;
  mayorIslaCuadrantes: number;
  mayorIslaSuperficieM2: number;
  indiceFragmentacionPorcentaje: number;
}

export interface MetricasZonaEspacialDto {
  id: string;
  nombre: string;
  tipo: string;
  habilitadaParaEstiba: boolean;
  pisoNumero: number;
  nivelEdificioId: UUID;
  // Modelo Geométrico CAD
  anchoGeometricoM: number;
  largoGeometricoM: number;
  perimetroGeometricoM: number;
  superficieGeometricaM2: number;
  // Modelo Operativo (0.50 x 0.50 = 0.25 m2)
  cuadrantesTotales: number;
  superficieOperativaM2: number;
  diferenciaGeometricaOperativaM2: number;
  cuadrantesOcupados: number;
  superficieOcupadaM2: number;
  cuadrantesBloqueados: number;
  superficieBloqueadaM2: number;
  cuadrantesDisponibles: number;
  superficieLibreM2: number;
  superficieReservadaM2: number;
  microceldasTotales?: number;
  microceldasOcupadas?: number;
  microceldasBloqueadas?: number;
  microceldasDisponibles?: number;
  cuadrantesParcialesMicro?: number;
  porcentajeOcupacion: number;
  porcentajeDisponibilidad: number;
  fragmentacion: FragmentacionEspacialDto;
  mayorEspacioRectangularContinuo: RectanguloContinuoLibre | null;
  ingresosActivos: Array<{
    movimientoId: UUID;
    numeroIngreso: string;
    clienteNombre: string;
    producto: string;
    saldoDisponible: number;
    cuadrantes: number;
    microceldas?: number;
    superficieOperativaM2: number;
  }>;
  restricciones: string[];
}

export interface MetricasPisoEspacialDto {
  nivelEdificioId: UUID;
  codigo: string;
  nombre: string;
  pisoNumero: number;
  alturaMetros: number;
  cols: number;
  rows: number;
  superficieGeometricaTotalM2: number;
  superficieOperativaCuadriculadaM2: number;
  superficieHabilitadaEstibaM2: number;
  superficieHabilitadaEstibaGeometricaM2: number;
  superficieCirculacionManiobraM2: number;
  superficieServiciosM2: number;
  superficieOcupadaM2: number;
  superficieLibreM2: number;
  superficieBloqueadaM2: number;
  superficieReservadaM2: number;
  porcentajeOcupacion: number;
  porcentajeDisponibilidad: number;
  cuadrantesHabilitadosEstiba: number;
  cuadrantesOcupados: number;
  cuadrantesDisponibles: number;
  cuadrantesBloqueados: number;
  cuadrantesMacroTotales?: number;
  microceldasTotales?: number;
  microceldasHabilitadasEstiba?: number;
  microceldasOcupadas?: number;
  microceldasDisponibles?: number;
  cuadrantesParcialesMicro?: number;
  fragmentacion: FragmentacionEspacialDto;
  mayorEspacioRectangularContinuo: RectanguloContinuoLibre | null;
  zonas: MetricasZonaEspacialDto[];
}

export interface MetricasAlmacenEspacialDto {
  contextoCalculo: {
    almacenId: UUID;
    almacenCodigo: string;
    almacenNombre: string;
    pisoFiltroId?: UUID;
    versionPlanoId: UUID | null;
    numeroRevisionPlano: number;
    estadoPlano: string;
    fechaCalculoIso: string;
    ladoCeldaM: number;
    superficieCeldaM2: number;
    soportaPrecision10cm?: boolean;
    ladoMicroceldaM?: number;
    superficieMicroceldaM2?: number;
    incluidoEnComplejoUnico: boolean;
  };
  resumenAlmacen: {
    anchoMetros: number;
    largoMetros: number;
    cantidadPisos: number;
    superficieGeometricaTotalM2: number;
    superficieOperativaCuadriculadaM2: number;
    superficieHabilitadaEstibaM2: number;
    superficieHabilitadaEstibaGeometricaM2: number;
    superficieOcupadaM2: number;
    superficieLibreM2: number;
    superficieBloqueadaM2: number;
    superficieReservadaM2: number;
    porcentajeOcupacion: number;
    porcentajeDisponibilidad: number;
    cuadrantesHabilitadosEstiba: number;
    cuadrantesOcupados: number;
    cuadrantesDisponibles: number;
    cuadrantesBloqueados: number;
    cuadrantesMacroTotales?: number;
    microceldasTotales?: number;
    microceldasHabilitadasEstiba?: number;
    microceldasOcupadas?: number;
    microceldasDisponibles?: number;
    cuadrantesParcialesMicro?: number;
    fragmentacion: FragmentacionEspacialDto;
    mayorEspacioRectangularContinuo: RectanguloContinuoLibre | null;
  };
  pisos: MetricasPisoEspacialDto[];
}

export interface ParametrosBusquedaEspacioDto {
  almacenId: UUID;
  pisoIdONumero?: string;
  zonaIdONombre?: string;
  anchoMinimoM?: number;
  largoMinimoM?: number;
  superficieMinimaM2?: number;
  permitirRotacion?: boolean;
  limite?: number;
}

export interface ResultadoBusquedaEspacioDto {
  almacenId: UUID;
  almacenCodigo: string;
  almacenNombre: string;
  fechaCalculoIso: string;
  criterios: {
    anchoMinimoM?: number;
    largoMinimoM?: number;
    superficieMinimaM2?: number;
    permitirRotacion: boolean;
    pisoFiltro?: string;
    zonaFiltro?: string;
  };
  cumpleCriterios: boolean;
  motivoSinEspacioContinuo: string | null;
  superficieLibreTotalEvaluadaM2: number;
  mayorBloqueContinuoEncontradoM2: number;
  alternativas: RectanguloContinuoLibre[];
  zonasResumenDisponibilidad: Array<{
    zonaId: string;
    zonaNombre: string;
    pisoNumero: number;
    nivelEdificioId: UUID;
    superficieHabilitadaM2: number;
    superficieLibreM2: number;
    superficieOcupadaM2: number;
    porcentajeOcupacion: number;
    mayorBloqueContinuoM2: number;
  }>;
  advertenciasTecnicas: string[];
  reservaCreada: false;
}

interface CacheEntradaEspacial {
  firma: string;
  resultado: MetricasAlmacenEspacialDto;
  timestampMs: number;
}

@Injectable()
export class InteligenciaEspacialService {
  private readonly cachePorAlmacen = new Map<string, CacheEntradaEspacial>();

  constructor(
    private readonly transaccional: ContextoTransaccionalService,
    private readonly validador: ValidadorEspacialService,
  ) {}

  invalidarCacheAlmacen(organizacionId: UUID, almacenId?: UUID) {
    if (!almacenId) {
      for (const clave of this.cachePorAlmacen.keys()) {
        if (clave.startsWith(`${organizacionId}:`)) {
          this.cachePorAlmacen.delete(clave);
        }
      }
      return;
    }
    this.cachePorAlmacen.delete(`${organizacionId}:${almacenId}`);
  }

  private formatearCodigoCelda(fila: number, col: number): string {
    return `F${String(fila + 1).padStart(2, '0')}-C${String(col + 1).padStart(2, '0')}`;
  }

  private redondear(valor: number, decimales = 2): number {
    const factor = Math.pow(10, decimales);
    return Math.round((valor + Number.EPSILON) * factor) / factor;
  }

  /**
   * Calcula las métricas reales geométricas y operativas de un almacén y sus pisos/zonas.
   */
  async calcularMetricasAlmacen(
    contexto: Partial<ContextoUsuario>,
    almacenId: UUID,
    pisoFiltro?: string,
  ): Promise<MetricasAlmacenEspacialDto> {
    if (!contexto.organizacionId) {
      throw new BadRequestException('Organización no especificada en el contexto de cálculo.');
    }

    const completo = await this.obtenerOCalcularCompleto(contexto, almacenId);
    if (!pisoFiltro) {
      return completo;
    }

    const filtroNormalizado = pisoFiltro.trim().toLowerCase();
    const pisosFiltrados = completo.pisos.filter(
      (p) =>
        p.nivelEdificioId.toLowerCase() === filtroNormalizado ||
        String(p.pisoNumero) === filtroNormalizado ||
        p.codigo.toLowerCase() === filtroNormalizado,
    );

    if (pisosFiltrados.length === 0) {
      return completo;
    }

    const pisoUnico = pisosFiltrados[0];
    return {
      ...completo,
      contextoCalculo: {
        ...completo.contextoCalculo,
        pisoFiltroId: pisoUnico.nivelEdificioId,
      },
      pisos: pisosFiltrados,
    };
  }

  private async obtenerOCalcularCompleto(
    contexto: Partial<ContextoUsuario>,
    almacenId: UUID,
  ): Promise<MetricasAlmacenEspacialDto> {
    return this.transaccional.ejecutarConsultaSegura(contexto, async (cliente) => {
      const claveCache = `${contexto.organizacionId}:${almacenId}`;

      // 1. Obtener almacén y firma de cambios reales para validez estricta de caché
      const almRes = await cliente.query(
        `SELECT a.id, a.codigo, a.nombre, COALESCE(a.forma, 'rectangular') AS forma,
                a.ancho_m::float AS "anchoM", a.largo_m::float AS "largoM",
                a.cantidad_pisos::int AS "cantidadPisos", a.vertices, a.version_fila AS "almVer",
                EXISTS (
                  SELECT 1 FROM operacion.almacenes ac
                  WHERE ac.organizacion_id = a.organizacion_id AND ac.codigo = 'ALM-LOA-COMPLEJO' AND ac.esta_activo = true
                ) AS "existeComplejo"
         FROM operacion.almacenes a
         WHERE a.organizacion_id = $1 AND a.id = $2 AND a.esta_activo = true
         LIMIT 1`,
        [contexto.organizacionId, almacenId],
      );

      if (almRes.rows.length === 0) {
        throw new NotFoundException(`No se encontró el almacén ${almacenId}.`);
      }
      const alm = almRes.rows[0];

      const planoRes = await cliente.query(
        `SELECT id, numero_revision AS "numeroRevision", estado, version_fila AS "planoVer",
                datos_malla AS "datosMalla"
         FROM operacion.versiones_planos
         WHERE organizacion_id = $1 AND almacen_id = $2
         ORDER BY (datos_malla IS NOT NULL AND datos_malla != '{}'::jsonb) DESC, numero_revision DESC
         LIMIT 1`,
        [contexto.organizacionId, almacenId],
      );
      const plano = planoRes.rows[0] || null;

      const soportaMascara = await this.transaccional.soportaMascaraSubceldas(cliente);

      const firmaRes = await cliente.query(
        soportaMascara
          ? `SELECT
               (SELECT COALESCE(COUNT(*), 0)::text || ':' || COALESCE(MAX(version_fila), 0)::text || ':' ||
                       md5(COALESCE(string_agg(
                         nivel_edificio_id::text || ':' || fila::text || ':' || columna::text || ':' || mascara_subceldas::text || ':' || movimiento_id::text,
                         '|' ORDER BY nivel_edificio_id, fila, columna, movimiento_id
                       ), ''))
                FROM operacion.asignaciones_cuadrantes_inventario
                WHERE organizacion_id = $1 AND almacen_id = $2 AND estado = 'activo') AS "sigAc",
               (SELECT COALESCE(COUNT(*), 0)::text
                FROM operacion.bloqueos_inventario
                WHERE organizacion_id = $1 AND fecha_liberacion IS NULL) AS "sigBloq"`
          : `SELECT
               (SELECT COALESCE(COUNT(*), 0)::text || ':' || COALESCE(MAX(version_fila), 0)::text
                FROM operacion.asignaciones_cuadrantes_inventario
                WHERE organizacion_id = $1 AND almacen_id = $2 AND estado = 'activo') AS "sigAc",
               (SELECT COALESCE(COUNT(*), 0)::text
                FROM operacion.bloqueos_inventario
                WHERE organizacion_id = $1 AND fecha_liberacion IS NULL) AS "sigBloq"`,
        [contexto.organizacionId, almacenId],
      );

      const firmaActual = [
        alm.almVer,
        plano?.id || 'sin-plano',
        plano?.numeroRevision || 0,
        plano?.planoVer || 0,
        firmaRes.rows[0]?.sigAc || '0:0',
        firmaRes.rows[0]?.sigBloq || '0',
      ].join('|');

      const cacheHit = this.cachePorAlmacen.get(claveCache);
      if (cacheHit && cacheHit.firma === firmaActual) {
        return cacheHit.resultado;
      }

      // 2. Cargar niveles activos (incluyendo retiro_m para precisión perimetral)
      const nivelesRes = await cliente.query(
        `SELECT id, codigo, nombre, COALESCE(piso_numero, 1)::int AS "pisoNumero",
                COALESCE(retiro_m, 0.0)::float AS "retiroMetros",
                COALESCE(altura_metros, 3.0)::float AS "alturaMetros",
                poligono
         FROM operacion.niveles_edificio
         WHERE organizacion_id = $1 AND almacen_id = $2 AND esta_activo = true
         ORDER BY piso_numero ASC, codigo ASC`,
        [contexto.organizacionId, almacenId],
      );
      const niveles = nivelesRes.rows;

      // 3. Cargar ocupaciones activas con saldo real > 0, máscara 10 cm y bloqueos
      const campoMascaraSql = soportaMascara
        ? `aci.mascara_subceldas::int AS "mascaraSubceldas",
           aci.resolucion_cm::int AS "resolucionCm",`
        : `${MASCARA_COMPLETA_25}::int AS "mascaraSubceldas",
           50::int AS "resolucionCm",`;

      const ocupRes = await cliente.query(
        `WITH saldos_partida AS (
           SELECT organizacion_id, partida_mercancia_id, COALESCE(SUM(cantidad), 0) AS saldo
           FROM operacion.asientos_inventario
           WHERE organizacion_id = $1
           GROUP BY organizacion_id, partida_mercancia_id
         ),
         bloqueos_activos AS (
           SELECT DISTINCT organizacion_id, partida_mercancia_id
           FROM operacion.bloqueos_inventario
           WHERE organizacion_id = $1 AND fecha_liberacion IS NULL
         )
         SELECT
           aci.nivel_edificio_id AS "nivelEdificioId",
           aci.fila::int AS fila,
           aci.columna::int AS columna,
           aci.codigo_cuadrante AS "codigoCuadrante",
           aci.movimiento_id AS "movimientoId",
           ${campoMascaraSql}
           COALESCE(ed.numero_ingreso_operativo, m.numero_ingreso, LEFT(m.id::text, 8)) AS "numeroIngreso",
           COALESCE(ed.cliente_nombre, m.cliente_nombre, 'Cliente') AS "clienteNombre",
           pr.nombre AS producto,
           COALESCE(sp.saldo, asi.cantidad)::float AS "saldoDisponible",
           (ba.partida_mercancia_id IS NOT NULL) AS "bloqueadoInventario"
         FROM operacion.asignaciones_cuadrantes_inventario aci
         JOIN operacion.movimientos_inventario m
           ON (m.organizacion_id, m.id) = (aci.organizacion_id, aci.movimiento_id)
         JOIN operacion.asientos_inventario asi
           ON (asi.organizacion_id, asi.movimiento_id) = (m.organizacion_id, m.id)
         JOIN operacion.partidas_mercancia pt
           ON (pt.organizacion_id, pt.id) = (asi.organizacion_id, asi.partida_mercancia_id)
         JOIN operacion.productos pr
           ON (pr.organizacion_id, pr.id) = (pt.organizacion_id, pt.producto_id)
         LEFT JOIN saldos_partida sp
           ON (sp.organizacion_id, sp.partida_mercancia_id) = (asi.organizacion_id, asi.partida_mercancia_id)
         LEFT JOIN bloqueos_activos ba
           ON (ba.organizacion_id, ba.partida_mercancia_id) = (asi.organizacion_id, asi.partida_mercancia_id)
         LEFT JOIN operacion.expedientes_documentales ed
           ON ed.organizacion_id = aci.organizacion_id
           AND ed.eliminado_en IS NULL
           AND (ed.id = aci.expediente_documental_id OR ed.movimiento_operativo_id = m.id)
         WHERE aci.organizacion_id = $1
           AND aci.almacen_id = $2
           AND aci.estado = 'activo'
           AND COALESCE(sp.saldo, asi.cantidad) > 0`,
        [contexto.organizacionId, almacenId],
      );

      const anchoM = Number(alm.anchoM || 20);
      const largoM = Number(alm.largoM || 13);
      const cols = cols50DeAncho(anchoM);
      const rows = rows50DeLargo(largoM);
      const totalCeldasGrid = cols * rows;
      const datosMallaGroups = plano?.datosMalla?.groups || {};
      const poligonoBaseAlm = construirPoligonoAlmacen(alm.forma, anchoM, largoM, alm.vertices);

      // Indexar ocupaciones por nivel y celda lineal conservando TODOS los movimientos coexistentes en microceldas disjuntas
      const ocupacionesPorNivel = new Map<
        string,
        Map<number, { mascaraTotal: number; bloqueadoInventario: boolean; ocupantes: any[] }>
      >();
      for (const row of ocupRes.rows) {
        if (row.fila < 0 || row.fila >= rows || row.columna < 0 || row.columna >= cols) continue;
        const ci = row.fila * cols + row.columna;
        let mapaNivel = ocupacionesPorNivel.get(row.nivelEdificioId);
        if (!mapaNivel) {
          mapaNivel = new Map();
          ocupacionesPorNivel.set(row.nivelEdificioId, mapaNivel);
        }
        const mascaraRow =
          Number(row.mascaraSubceldas || MASCARA_COMPLETA_25) & MASCARA_COMPLETA_25;
        let bucket = mapaNivel.get(ci);
        if (!bucket) {
          bucket = {
            mascaraTotal: mascaraRow,
            bloqueadoInventario: Boolean(row.bloqueadoInventario),
            ocupantes: [{ ...row, mascaraSubceldas: mascaraRow }],
          };
          mapaNivel.set(ci, bucket);
        } else {
          bucket.mascaraTotal = (bucket.mascaraTotal | mascaraRow) & MASCARA_COMPLETA_25;
          if (row.bloqueadoInventario) bucket.bloqueadoInventario = true;
          if (!bucket.ocupantes.some((o) => o.movimientoId === row.movimientoId)) {
            bucket.ocupantes.push({ ...row, mascaraSubceldas: mascaraRow });
          }
        }
      }

      const pisosResultado: MetricasPisoEspacialDto[] = [];

      for (const nivel of niveles) {
        const gruposPiso = this.obtenerGruposDeduplicadosPiso(
          datosMallaGroups,
          nivel.pisoNumero,
          nivel.id,
        );
        const ocupNivel = ocupacionesPorNivel.get(nivel.id) || new Map();

        // Determinar polígono real del piso (forma, vértices y retiro_m) y máscara exacta 10×10 cm
        const poligonoNivel: Array<{ x: number; y: number }> =
          Array.isArray(nivel.poligono) && nivel.poligono.length >= 3
            ? nivel.poligono
            : Number(nivel.retiroMetros || 0) > 0 && nivel.pisoNumero > 1
            ? aplicarRetiroPoligono(poligonoBaseAlm, Number(nivel.retiroMetros))
            : poligonoBaseAlm;
        const perimetroNivel = calcularMascarasPerimetroPorCelda50(anchoM, largoM, poligonoNivel);

        const zonasCalculadas: MetricasZonaEspacialDto[] = [];
        const celdasLibresEstibaPiso = new Uint8Array(totalCeldasGrid);
        const celdasEstibaPisoSet = new Set<number>();
        const celdasOcupadasEstibaPisoSet = new Map<number, number>();
        const celdasParcialesEstibaPisoSet = new Set<number>();
        const celdasBloqueadasPisoSet = new Set<number>();

        let superficieCirculacionManiobraM2 = 0;
        let superficieServiciosM2 = 0;
        let superficieHabilitadaEstibaGeometricaM2 = 0;
        let microEstibaHabilitadaTotalPiso = 0;
        let mayorRectanguloPiso: RectanguloContinuoLibre | null = null;

        for (const g of gruposPiso) {
          const rawCells: number[] = Array.isArray(g.cells) ? g.cells : [];
          const celdasUnicas = Array.from(
            new Set(rawCells.filter((ci) => Number.isInteger(ci) && ci >= 0 && ci < totalCeldasGrid)),
          );
          const cuadrantesTotales = celdasUnicas.length;
          let microTotalesZona = 0;
          const tieneSubceldasExplicitas = Boolean(
            g.subceldasPorCelda && typeof g.subceldasPorCelda === 'object' && Object.keys(g.subceldasPorCelda).length > 0,
          );
          for (const ci of celdasUnicas) {
            const pMask = perimetroNivel.mascaras[ci] ?? MASCARA_COMPLETA_25;
            microTotalesZona += contarBits25(obtenerMascaraZonaEnCelda50(g, ci, pMask));
          }
          // Preservar equivalencia exacta para zonas macro históricas completas
          const superficieOperativaM2 = tieneSubceldasExplicitas
            ? this.redondear(microTotalesZona * AREA_MICROCELDA_M2, 2)
            : this.redondear(
                microTotalesZona > 0 ? microTotalesZona * AREA_MICROCELDA_M2 : cuadrantesTotales * CELDA_AREA_M2,
                2,
              );

          // Calcular límites y dimensiones geométricas preservando decimales originales CAD
          let minR = Infinity;
          let maxR = -1;
          let minC = Infinity;
          let maxC = -1;
          for (const ci of celdasUnicas) {
            const r = Math.floor(ci / cols);
            const c = ci % cols;
            if (r < minR) minR = r;
            if (r > maxR) maxR = r;
            if (c < minC) minC = c;
            if (c > maxC) maxC = c;
          }

          const anchoGeom =
            typeof g.anchoGeometricoM === 'number' && g.anchoGeometricoM > 0
              ? Number(g.anchoGeometricoM)
              : maxC >= minC
              ? this.redondear((maxC - minC + 1) * CELDA_LADO_M, 3)
              : 0;
          const largoGeom =
            typeof g.largoGeometricoM === 'number' && g.largoGeometricoM > 0
              ? Number(g.largoGeometricoM)
              : maxR >= minR
              ? this.redondear((maxR - minR + 1) * CELDA_LADO_M, 3)
              : 0;
          const perimetroGeom = this.redondear(2 * (anchoGeom + largoGeom), 3);
          const supGeom =
            typeof g.superficieGeometricaM2 === 'number' && g.superficieGeometricaM2 > 0
              ? this.redondear(Number(g.superficieGeometricaM2), 3)
              : this.redondear(anchoGeom * largoGeom, 3);
          const difGeomOp = this.redondear(supGeom - superficieOperativaM2, 3);

          const tipoZona = String(g.type || 'pasillo');
          const habilitadaEstiba = tipoZona === 'estiba';
          const esBloqueoZona = tipoZona === 'bloqueada' || tipoZona === 'bloqueo';

          let ocupadosZona = 0;
          let bloqueadosZona = 0;
          let microOcupadasZona = 0;
          let microBloqueadasZona = 0;
          let cuadrantesParcialesZona = 0;
          const microTotalesZonaFinal = microTotalesZona;
          const celdasLibresZonaMask = new Uint8Array(totalCeldasGrid);
          const ingresosMap = new Map<string, any>();

          for (const ci of celdasUnicas) {
            const occ = ocupNivel.get(ci);
            const pMask = perimetroNivel.mascaras[ci] ?? MASCARA_COMPLETA_25;
            const zMask = obtenerMascaraZonaEnCelda50(g, ci, pMask);
            const bitsZona = contarBits25(zMask);
            if (bitsZona === 0) continue;

            if (esBloqueoZona) {
              bloqueadosZona++;
              microBloqueadasZona += bitsZona;
              celdasBloqueadasPisoSet.add(ci);
            } else if (occ && (occ.mascaraTotal & zMask) > 0) {
              const occEnZona = occ.mascaraTotal & zMask;
              const bitsCelda = contarBits25(occEnZona);
              const esParcial = occEnZona < zMask;
              if (occ.bloqueadoInventario) {
                bloqueadosZona++;
                microBloqueadasZona += Math.max(0, bitsZona - bitsCelda);
                celdasBloqueadasPisoSet.add(ci);
              }
              ocupadosZona++;
              microOcupadasZona += bitsCelda;
              if (esParcial) {
                cuadrantesParcialesZona++;
              }
              if (habilitadaEstiba) {
                celdasEstibaPisoSet.add(ci);
                microEstibaHabilitadaTotalPiso += bitsZona;
                const prevMask = celdasOcupadasEstibaPisoSet.get(ci) || 0;
                const combMask = (prevMask | occEnZona) & MASCARA_COMPLETA_25;
                celdasOcupadasEstibaPisoSet.set(ci, combMask);
                if (combMask < zMask) {
                  celdasParcialesEstibaPisoSet.add(ci);
                } else {
                  celdasParcialesEstibaPisoSet.delete(ci);
                }
              }
              for (const itemOcc of occ.ocupantes) {
                const bitsItem = contarBits25((itemOcc.mascaraSubceldas ?? MASCARA_COMPLETA_25) & zMask);
                if (bitsItem === 0) continue;
                const existente = ingresosMap.get(itemOcc.movimientoId);
                if (existente) {
                  existente.cuadrantes += 1;
                  existente.microceldas += bitsItem;
                  existente.superficieOperativaM2 = this.redondear(
                    existente.microceldas * AREA_MICROCELDA_M2,
                    2,
                  );
                } else {
                  ingresosMap.set(itemOcc.movimientoId, {
                    movimientoId: itemOcc.movimientoId,
                    numeroIngreso: itemOcc.numeroIngreso,
                    clienteNombre: itemOcc.clienteNombre,
                    producto: itemOcc.producto,
                    saldoDisponible: itemOcc.saldoDisponible,
                    cuadrantes: 1,
                    microceldas: bitsItem,
                    superficieOperativaM2: this.redondear(bitsItem * AREA_MICROCELDA_M2, 2),
                  });
                }
              }
            } else if (habilitadaEstiba) {
              celdasEstibaPisoSet.add(ci);
              microEstibaHabilitadaTotalPiso += bitsZona;
              if (zMask === MASCARA_COMPLETA_25) {
                celdasLibresEstibaPiso[ci] = 1;
                celdasLibresZonaMask[ci] = 1;
              }
            }
          }

          if (habilitadaEstiba) {
            superficieHabilitadaEstibaGeometricaM2 = this.redondear(
              superficieHabilitadaEstibaGeometricaM2 + supGeom,
              3,
            );
          } else if (tipoZona === 'pasillo' || tipoZona === 'maniobra' || tipoZona === 'rampa' || tipoZona === 'puerta') {
            superficieCirculacionManiobraM2 = this.redondear(
              superficieCirculacionManiobraM2 + superficieOperativaM2,
              2,
            );
          } else if (!esBloqueoZona) {
            superficieServiciosM2 = this.redondear(superficieServiciosM2 + superficieOperativaM2, 2);
          }

          const disponiblesZona = habilitadaEstiba
            ? Math.max(0, cuadrantesTotales - ocupadosZona - bloqueadosZona)
            : 0;
          const microDisponiblesZona = habilitadaEstiba
            ? Math.max(0, microTotalesZonaFinal - microOcupadasZona - microBloqueadasZona)
            : 0;
          const supOcupadaZona = this.redondear(microOcupadasZona * AREA_MICROCELDA_M2, 2);
          const supBloqueadaZona = this.redondear(microBloqueadasZona * AREA_MICROCELDA_M2, 2);
          const supLibreZona = this.redondear(microDisponiblesZona * AREA_MICROCELDA_M2, 2);
          const pctOcupZona =
            habilitadaEstiba && microTotalesZona > 0
              ? this.redondear((microOcupadasZona / microTotalesZona) * 100, 2)
              : 0;
          const pctDispZona =
            habilitadaEstiba && microTotalesZona > 0
              ? this.redondear((microDisponiblesZona / microTotalesZona) * 100, 2)
              : 0;

          let mayorRectZona: RectanguloContinuoLibre | null = null;
          let fragZona: FragmentacionEspacialDto = {
            cantidadIslasLibres: 0,
            mayorIslaCuadrantes: 0,
            mayorIslaSuperficieM2: 0,
            indiceFragmentacionPorcentaje: 0,
          };

          if (habilitadaEstiba && disponiblesZona > 0) {
            const best = this.encontrarMayorRectanguloLibre(celdasLibresZonaMask, rows, cols);
            if (best) {
              mayorRectZona = {
                almacenId,
                almacenCodigo: alm.codigo,
                almacenNombre: alm.nombre,
                nivelEdificioId: nivel.id,
                pisoNumero: nivel.pisoNumero,
                pisoNombre: nivel.nombre,
                zonaId: g.id,
                zonaNombre: g.name,
                filaInicio: best.filaInicio,
                colInicio: best.colInicio,
                filas: best.filas,
                columnas: best.columnas,
                anchoM: this.redondear(best.columnas * CELDA_LADO_M, 2),
                largoM: this.redondear(best.filas * CELDA_LADO_M, 2),
                cuadrantes: best.cuadrantes,
                superficieM2: this.redondear(best.cuadrantes * CELDA_AREA_M2, 2),
                codigoInicio: this.formatearCodigoCelda(best.filaInicio, best.colInicio),
                codigoFin: this.formatearCodigoCelda(
                  best.filaInicio + best.filas - 1,
                  best.colInicio + best.columnas - 1,
                ),
                porcentajeOcupacionZona: pctOcupZona,
              };
              if (!mayorRectanguloPiso || mayorRectZona.cuadrantes > mayorRectanguloPiso.cuadrantes) {
                mayorRectanguloPiso = mayorRectZona;
              }
            }
            fragZona = this.calcularFragmentacion(celdasLibresZonaMask, rows, cols, mayorRectZona?.cuadrantes || 0);
          }

          const restricciones: string[] = [];
          if (!habilitadaEstiba) {
            restricciones.push(`Zona de tipo «${tipoZona}» no habilitada para estiba de mercancías (RN-03).`);
          } else {
            restricciones.push(`Altura libre del nivel: ${nivel.alturaMetros.toFixed(2)} m.`);
            if (difGeomOp > 0.01) {
              restricciones.push(
                `Diferencia geométrica CAD vs malla 0,50 m: ${this.redondear(difGeomOp, 2)} m² (franja parcial no completa cuadrante).`,
              );
            }
          }
          if (bloqueadosZona > 0) {
            restricciones.push(`Contiene ${bloqueadosZona} cuadrante(s) con bloqueo activo.`);
          }

          zonasCalculadas.push({
            id: g.id,
            nombre: g.name || 'Zona sin nombre',
            tipo: tipoZona,
            habilitadaParaEstiba: habilitadaEstiba,
            pisoNumero: nivel.pisoNumero,
            nivelEdificioId: nivel.id,
            anchoGeometricoM: anchoGeom,
            largoGeometricoM: largoGeom,
            perimetroGeometricoM: perimetroGeom,
            superficieGeometricaM2: supGeom,
            cuadrantesTotales,
            superficieOperativaM2,
            diferenciaGeometricaOperativaM2: difGeomOp,
            cuadrantesOcupados: ocupadosZona,
            superficieOcupadaM2: supOcupadaZona,
            cuadrantesBloqueados: bloqueadosZona,
            superficieBloqueadaM2: supBloqueadaZona,
            cuadrantesDisponibles: disponiblesZona,
            superficieLibreM2: supLibreZona,
            superficieReservadaM2: 0,
            microceldasTotales: microTotalesZona,
            microceldasOcupadas: microOcupadasZona,
            microceldasBloqueadas: microBloqueadasZona,
            microceldasDisponibles: microDisponiblesZona,
            cuadrantesParcialesMicro: cuadrantesParcialesZona,
            porcentajeOcupacion: pctOcupZona,
            porcentajeDisponibilidad: pctDispZona,
            fragmentacion: fragZona,
            mayorEspacioRectangularContinuo: mayorRectZona,
            ingresosActivos: Array.from(ingresosMap.values()),
            restricciones,
          });
        }

        // Calcular superficie geométrica y operativa total del piso
        let supGeomPiso = 0;
        let supOpCuadriculadaPiso = 0;

          if (nivel.pisoNumero > 1 && (!Array.isArray(nivel.poligono) || nivel.poligono.length < 3) && Number(nivel.retiroMetros || 0) <= 0) {
          // Pisos superiores compuestos por plataformas parciales (ej. C-2A y C-2B)
          supGeomPiso = this.redondear(
            zonasCalculadas.reduce((acc, z) => acc + z.superficieGeometricaM2, 0),
            3,
          );
          supOpCuadriculadaPiso = this.redondear(
            zonasCalculadas.reduce((acc, z) => acc + z.superficieOperativaM2, 0),
            2,
          );
        } else {
          supGeomPiso = this.redondear(areaPoligonoShoelace(poligonoNivel), 3);
          if (supGeomPiso <= 0) {
            supGeomPiso = this.redondear(anchoM * largoM, 3);
          }
          // Superficie operativa exacta según microceldas completas de 10×10 cm dentro del polígono (nunca excede el área geométrica)
          supOpCuadriculadaPiso = this.redondear(perimetroNivel.totalMicroceldasValidas * AREA_MICROCELDA_M2, 2);
        }

        const cuadrantesHabPiso = celdasEstibaPisoSet.size;
        const cuadrantesOcupPiso = celdasOcupadasEstibaPisoSet.size;
        const cuadrantesBloqEstiba = Array.from(celdasBloqueadasPisoSet).filter((ci) =>
          celdasEstibaPisoSet.has(ci),
        ).length;
        const cuadrantesDispPiso = Math.max(0, cuadrantesHabPiso - cuadrantesOcupPiso - cuadrantesBloqEstiba);
        const cuadrantesBloqTotal = celdasBloqueadasPisoSet.size;

        const microTotalesPiso =
          nivel.pisoNumero > 1 && (!Array.isArray(nivel.poligono) || nivel.poligono.length < 3) && Number(nivel.retiroMetros || 0) <= 0
            ? Math.round(supOpCuadriculadaPiso / AREA_MICROCELDA_M2)
            : perimetroNivel.totalMicroceldasValidas;
        const microHabPiso = microEstibaHabilitadaTotalPiso;
        let microOcupPiso = 0;
        for (const mask of celdasOcupadasEstibaPisoSet.values()) {
          microOcupPiso += contarBits25(mask);
        }
        let microBloqEstiba = 0;
        for (const ci of celdasBloqueadasPisoSet) {
          if (!celdasEstibaPisoSet.has(ci)) continue;
          const occMask = celdasOcupadasEstibaPisoSet.get(ci) || 0;
          microBloqEstiba += Math.max(0, 25 - contarBits25(occMask));
        }
        const microDispPiso = Math.max(0, microHabPiso - microOcupPiso - microBloqEstiba);

        const supHabPiso = this.redondear(microHabPiso * AREA_MICROCELDA_M2, 2);
        const supOcupPiso = this.redondear(microOcupPiso * AREA_MICROCELDA_M2, 2);
        const supLibrePiso = this.redondear(microDispPiso * AREA_MICROCELDA_M2, 2);
        const supBloqPiso = this.redondear(
          (cuadrantesBloqTotal * 25 -
            Array.from(celdasBloqueadasPisoSet).reduce(
              (acc, ci) => acc + contarBits25(celdasOcupadasEstibaPisoSet.get(ci) || 0),
              0,
            )) *
            AREA_MICROCELDA_M2,
          2,
        );

        const pctOcupPiso =
          microHabPiso > 0 ? this.redondear((microOcupPiso / microHabPiso) * 100, 2) : 0;
        const pctDispPiso =
          microHabPiso > 0 ? this.redondear((microDispPiso / microHabPiso) * 100, 2) : 0;

        const fragPiso = this.calcularFragmentacion(
          celdasLibresEstibaPiso,
          rows,
          cols,
          mayorRectanguloPiso?.cuadrantes || 0,
        );

        pisosResultado.push({
          nivelEdificioId: nivel.id,
          codigo: nivel.codigo,
          nombre: nivel.nombre,
          pisoNumero: nivel.pisoNumero,
          alturaMetros: Number(nivel.alturaMetros || 3.0),
          cols,
          rows,
          superficieGeometricaTotalM2: supGeomPiso,
          superficieOperativaCuadriculadaM2: supOpCuadriculadaPiso,
          superficieHabilitadaEstibaM2: supHabPiso,
          superficieHabilitadaEstibaGeometricaM2: superficieHabilitadaEstibaGeometricaM2,
          superficieCirculacionManiobraM2,
          superficieServiciosM2,
          superficieOcupadaM2: supOcupPiso,
          superficieLibreM2: supLibrePiso,
          superficieBloqueadaM2: supBloqPiso,
          superficieReservadaM2: 0,
          porcentajeOcupacion: pctOcupPiso,
          porcentajeDisponibilidad: pctDispPiso,
          cuadrantesHabilitadosEstiba: cuadrantesHabPiso,
          cuadrantesOcupados: cuadrantesOcupPiso,
          cuadrantesDisponibles: cuadrantesDispPiso,
          cuadrantesBloqueados: cuadrantesBloqTotal,
          cuadrantesMacroTotales: Math.ceil(microTotalesPiso / 25),
          microceldasTotales: microTotalesPiso,
          microceldasHabilitadasEstiba: microHabPiso,
          microceldasOcupadas: microOcupPiso,
          microceldasDisponibles: microDispPiso,
          cuadrantesParcialesMicro: celdasParcialesEstibaPisoSet.size,
          fragmentacion: fragPiso,
          mayorEspacioRectangularContinuo: mayorRectanguloPiso,
          zonas: zonasCalculadas,
        });
      }

      // 4. Agregar resumen de almacén consolidado sumando pisos independientes (sin duplicar)
      const habCeldasAlm = pisosResultado.reduce((acc, p) => acc + p.cuadrantesHabilitadosEstiba, 0);
      const ocupCeldasAlm = pisosResultado.reduce((acc, p) => acc + p.cuadrantesOcupados, 0);
      const dispCeldasAlm = pisosResultado.reduce((acc, p) => acc + p.cuadrantesDisponibles, 0);
      const bloqCeldasAlm = pisosResultado.reduce((acc, p) => acc + p.cuadrantesBloqueados, 0);
      const macroCeldasAlm = pisosResultado.reduce((acc, p) => acc + (p.cuadrantesMacroTotales || 0), 0);
      const microTotalesAlm = pisosResultado.reduce((acc, p) => acc + (p.microceldasTotales || 0), 0);
      const microHabAlm = pisosResultado.reduce((acc, p) => acc + (p.microceldasHabilitadasEstiba || 0), 0);
      const microOcupAlm = pisosResultado.reduce((acc, p) => acc + (p.microceldasOcupadas || 0), 0);
      const microDispAlm = pisosResultado.reduce((acc, p) => acc + (p.microceldasDisponibles || 0), 0);
      const parcialesMicroAlm = pisosResultado.reduce((acc, p) => acc + (p.cuadrantesParcialesMicro || 0), 0);

      const supGeomTotalAlm = this.redondear(
        pisosResultado.reduce((acc, p) => acc + p.superficieGeometricaTotalM2, 0),
        3,
      );
      const supOpCuadriculadaAlm = this.redondear(
        pisosResultado.reduce((acc, p) => acc + p.superficieOperativaCuadriculadaM2, 0),
        2,
      );
      const supHabOpAlm = this.redondear(
        pisosResultado.reduce((acc, p) => acc + p.superficieHabilitadaEstibaM2, 0),
        2,
      );
      const supHabGeomAlm = this.redondear(
        pisosResultado.reduce((acc, p) => acc + p.superficieHabilitadaEstibaGeometricaM2, 0),
        3,
      );
      const supOcupAlm = this.redondear(
        pisosResultado.reduce((acc, p) => acc + p.superficieOcupadaM2, 0),
        2,
      );
      const supLibreAlm = this.redondear(
        pisosResultado.reduce((acc, p) => acc + p.superficieLibreM2, 0),
        2,
      );
      const supBloqAlm = this.redondear(
        pisosResultado.reduce((acc, p) => acc + p.superficieBloqueadaM2, 0),
        2,
      );

      const mayorRectAlm =
        pisosResultado
          .map((p) => p.mayorEspacioRectangularContinuo)
          .filter((r): r is RectanguloContinuoLibre => Boolean(r))
          .sort((a, b) => b.cuadrantes - a.cuadrantes)[0] || null;

      const totalIslasAlm = pisosResultado.reduce((acc, p) => acc + p.fragmentacion.cantidadIslasLibres, 0);
      const mayorIslaAlm = pisosResultado.reduce(
        (max, p) => Math.max(max, p.fragmentacion.mayorIslaCuadrantes),
        0,
      );
      const indiceFragAlm =
        dispCeldasAlm > 0 && mayorRectAlm
          ? this.redondear((1 - mayorRectAlm.cuadrantes / dispCeldasAlm) * 100, 2)
          : 0;

      const incluidoEnComplejoUnico =
        Boolean(alm.existeComplejo) &&
        ['ALM-LOA-A', 'ALM-LOA-B', 'ALM-LOA-C', 'ALM-LOA-D'].includes(String(alm.codigo));

      const resultadoFinal: MetricasAlmacenEspacialDto = {
        contextoCalculo: {
          almacenId: alm.id,
          almacenCodigo: alm.codigo,
          almacenNombre: alm.nombre,
          versionPlanoId: plano?.id || null,
          numeroRevisionPlano: Number(plano?.numeroRevision || 1),
          estadoPlano: String(plano?.estado || 'borrador'),
          fechaCalculoIso: new Date().toISOString(),
          ladoCeldaM: CELDA_LADO_M,
          superficieCeldaM2: CELDA_AREA_M2,
          soportaPrecision10cm: soportaMascara,
          ladoMicroceldaM: 0.1,
          superficieMicroceldaM2: AREA_MICROCELDA_M2,
          incluidoEnComplejoUnico,
        },
        resumenAlmacen: {
          anchoMetros: anchoM,
          largoMetros: largoM,
          cantidadPisos: pisosResultado.length,
          superficieGeometricaTotalM2: supGeomTotalAlm,
          superficieOperativaCuadriculadaM2: supOpCuadriculadaAlm,
          superficieHabilitadaEstibaM2: supHabOpAlm,
          superficieHabilitadaEstibaGeometricaM2: supHabGeomAlm,
          superficieOcupadaM2: supOcupAlm,
          superficieLibreM2: supLibreAlm,
          superficieBloqueadaM2: supBloqAlm,
          superficieReservadaM2: 0,
          porcentajeOcupacion:
            microHabAlm > 0 ? this.redondear((microOcupAlm / microHabAlm) * 100, 2) : 0,
          porcentajeDisponibilidad:
            microHabAlm > 0 ? this.redondear((microDispAlm / microHabAlm) * 100, 2) : 0,
          cuadrantesHabilitadosEstiba: habCeldasAlm,
          cuadrantesOcupados: ocupCeldasAlm,
          cuadrantesDisponibles: dispCeldasAlm,
          cuadrantesBloqueados: bloqCeldasAlm,
          cuadrantesMacroTotales: macroCeldasAlm,
          microceldasTotales: microTotalesAlm,
          microceldasHabilitadasEstiba: microHabAlm,
          microceldasOcupadas: microOcupAlm,
          microceldasDisponibles: microDispAlm,
          cuadrantesParcialesMicro: parcialesMicroAlm,
          fragmentacion: {
            cantidadIslasLibres: totalIslasAlm,
            mayorIslaCuadrantes: mayorIslaAlm,
            mayorIslaSuperficieM2: this.redondear(mayorIslaAlm * CELDA_AREA_M2, 2),
            indiceFragmentacionPorcentaje: Math.max(0, indiceFragAlm),
          },
          mayorEspacioRectangularContinuo: mayorRectAlm,
        },
        pisos: pisosResultado,
      };

      this.cachePorAlmacen.set(claveCache, {
        firma: firmaActual,
        resultado: resultadoFinal,
        timestampMs: Date.now(),
      });

      return resultadoFinal;
    });
  }

  /**
   * Busca rectángulos continuos libres dentro de las zonas habilitadas para estiba.
   */
  async buscarEspaciosDisponibles(
    contexto: Partial<ContextoUsuario>,
    params: ParametrosBusquedaEspacioDto,
  ): Promise<ResultadoBusquedaEspacioDto> {
    if (!params.almacenId) {
      throw new BadRequestException('Debe especificar el almacén para buscar espacios disponibles.');
    }

    const permitirRotacion = params.permitirRotacion !== false;
    const limite = Math.min(20, Math.max(1, Number(params.limite || 8)));

    const metricas = await this.obtenerOCalcularCompleto(contexto, params.almacenId);

    const reqAnchoM = params.anchoMinimoM && params.anchoMinimoM > 0 ? Number(params.anchoMinimoM) : undefined;
    const reqLargoM = params.largoMinimoM && params.largoMinimoM > 0 ? Number(params.largoMinimoM) : undefined;
    const reqSupM2 =
      params.superficieMinimaM2 && params.superficieMinimaM2 > 0
        ? Number(params.superficieMinimaM2)
        : reqAnchoM && reqLargoM
        ? this.redondear(reqAnchoM * reqLargoM, 2)
        : undefined;

    const reqCols = reqAnchoM ? Math.ceil(reqAnchoM / CELDA_LADO_M) : undefined;
    const reqRows = reqLargoM ? Math.ceil(reqLargoM / CELDA_LADO_M) : undefined;
    const reqCeldas = reqSupM2 ? Math.ceil(reqSupM2 / CELDA_AREA_M2) : undefined;
    const busquedaSubmetrica =
      (reqAnchoM !== undefined && (reqAnchoM < CELDA_LADO_M || Math.abs(reqAnchoM * 2 - Math.round(reqAnchoM * 2)) > 0.01)) ||
      (reqLargoM !== undefined && (reqLargoM < CELDA_LADO_M || Math.abs(reqLargoM * 2 - Math.round(reqLargoM * 2)) > 0.01)) ||
      (reqSupM2 !== undefined && reqSupM2 < CELDA_AREA_M2);

    // Obtener datos_malla, máscaras de ocupación 10 cm y bloqueos activos
    const datosMallaInfo = await this.transaccional.ejecutarConsultaSegura(contexto, async (cliente) => {
      const soportaMascara = await this.transaccional.soportaMascaraSubceldas(cliente);
      const pRes = await cliente.query(
        `SELECT datos_malla AS "datosMalla"
         FROM operacion.versiones_planos
         WHERE organizacion_id = $1 AND almacen_id = $2
         ORDER BY (datos_malla IS NOT NULL AND datos_malla != '{}'::jsonb) DESC, numero_revision DESC
         LIMIT 1`,
        [contexto.organizacionId, params.almacenId],
      );
      const oRes = await cliente.query(
        `WITH saldos_partida AS (
           SELECT organizacion_id, partida_mercancia_id, COALESCE(SUM(cantidad), 0) AS saldo
           FROM operacion.asientos_inventario
           WHERE organizacion_id = $1
           GROUP BY organizacion_id, partida_mercancia_id
         ),
         bloqueos_activos AS (
           SELECT DISTINCT organizacion_id, partida_mercancia_id
           FROM operacion.bloqueos_inventario
           WHERE organizacion_id = $1 AND fecha_liberacion IS NULL
         )
         SELECT aci.nivel_edificio_id AS "nivelEdificioId", aci.fila::int AS fila, aci.columna::int AS columna,
                ${soportaMascara ? 'aci.mascara_subceldas::int' : `${MASCARA_COMPLETA_25}::int`} AS "mascaraSubceldas",
                (ba.partida_mercancia_id IS NOT NULL) AS "bloqueado"
         FROM operacion.asignaciones_cuadrantes_inventario aci
         JOIN operacion.asientos_inventario asi ON (asi.organizacion_id, asi.movimiento_id) = (aci.organizacion_id, aci.movimiento_id)
         LEFT JOIN saldos_partida sp ON (sp.organizacion_id, sp.partida_mercancia_id) = (asi.organizacion_id, asi.partida_mercancia_id)
         LEFT JOIN bloqueos_activos ba ON (ba.organizacion_id, ba.partida_mercancia_id) = (asi.organizacion_id, asi.partida_mercancia_id)
         WHERE aci.organizacion_id = $1 AND aci.almacen_id = $2 AND aci.estado = 'activo'
           AND COALESCE(sp.saldo, asi.cantidad) > 0`,
        [contexto.organizacionId, params.almacenId],
      );
      return {
        groups: pRes.rows[0]?.datosMalla?.groups || {},
        ocupados: oRes.rows,
      };
    });

    const ocupadosMaskPorNivel = new Map<string, Map<number, number>>();
    for (const piso of metricas.pisos) {
      const m = new Map<number, number>();
      for (const o of datosMallaInfo.ocupados) {
        if (o.nivelEdificioId === piso.nivelEdificioId) {
          const ci = o.fila * piso.cols + o.columna;
          const prev = m.get(ci) || 0;
          const maskAdd = o.bloqueado
            ? MASCARA_COMPLETA_25
            : Number(o.mascaraSubceldas ?? MASCARA_COMPLETA_25) & MASCARA_COMPLETA_25;
          m.set(ci, (prev | maskAdd) & MASCARA_COMPLETA_25);
        }
      }
      ocupadosMaskPorNivel.set(piso.nivelEdificioId, m);
    }

    const filtroPisoNorm = params.pisoIdONumero?.trim().toLowerCase();
    const filtroZonaNorm = params.zonaIdONombre?.trim().toLowerCase();

    const pisosEvaluar = metricas.pisos.filter((p) => {
      if (!filtroPisoNorm) return true;
      return (
        p.nivelEdificioId.toLowerCase() === filtroPisoNorm ||
        String(p.pisoNumero) === filtroPisoNorm ||
        p.codigo.toLowerCase() === filtroPisoNorm
      );
    });

    const alternativasEncontradas: RectanguloContinuoLibre[] = [];
    const resumenZonas: ResultadoBusquedaEspacioDto['zonasResumenDisponibilidad'] = [];
    let superficieLibreEvaluadaM2 = 0;
    let mayorBloqueContinuoEncontradoM2 = 0;
    const advertenciasTecnicas = new Set<string>([
      'Los resultados muestran disponibilidad espacial referencial y no crean reservas automáticas.',
      'Verifique peso por eje, accesibilidad desde pasillos/puertas y compatibilidad de producto antes de confirmar estiba.',
    ]);

    for (const piso of pisosEvaluar) {
      advertenciasTecnicas.add(
        `Nivel Piso ${piso.pisoNumero} (${piso.nombre}): altura libre declarada de ${piso.alturaMetros.toFixed(2)} m; carga máxima del suelo no registrada explícitamente en esquema.`,
      );
      const gruposPiso = this.obtenerGruposDeduplicadosPiso(
        datosMallaInfo.groups,
        piso.pisoNumero,
        piso.nivelEdificioId,
      );
      const ocupadosNivelMask = ocupadosMaskPorNivel.get(piso.nivelEdificioId) || new Map<number, number>();
      const totalCeldas = piso.rows * piso.cols;

      for (const zMeta of piso.zonas) {
        if (!zMeta.habilitadaParaEstiba) continue;
        if (filtroZonaNorm) {
          const coincide =
            zMeta.id.toLowerCase() === filtroZonaNorm ||
            zMeta.nombre.toLowerCase().includes(filtroZonaNorm);
          if (!coincide) continue;
        }

        superficieLibreEvaluadaM2 = this.redondear(superficieLibreEvaluadaM2 + zMeta.superficieLibreM2, 2);
        const mayorM2Zona = zMeta.mayorEspacioRectangularContinuo?.superficieM2 || 0;
        if (mayorM2Zona > mayorBloqueContinuoEncontradoM2) {
          mayorBloqueContinuoEncontradoM2 = mayorM2Zona;
        }

        resumenZonas.push({
          zonaId: zMeta.id,
          zonaNombre: zMeta.nombre,
          pisoNumero: piso.pisoNumero,
          nivelEdificioId: piso.nivelEdificioId,
          superficieHabilitadaM2: zMeta.superficieOperativaM2,
          superficieLibreM2: zMeta.superficieLibreM2,
          superficieOcupadaM2: zMeta.superficieOcupadaM2,
          porcentajeOcupacion: zMeta.porcentajeOcupacion,
          mayorBloqueContinuoM2: mayorM2Zona,
        });

        const grupoObj = gruposPiso.find((g) => g.id === zMeta.id);
        if (!grupoObj || !Array.isArray(grupoObj.cells)) continue;

        const maskLibres = new Uint8Array(totalCeldas);
        for (const ci of grupoObj.cells) {
          if (ci >= 0 && ci < totalCeldas) {
            const zMask = obtenerMascaraZonaEnCelda50(grupoObj, ci);
            const occMask = ocupadosNivelMask.get(ci) || 0;
            if (zMask === MASCARA_COMPLETA_25 && occMask === 0) {
              maskLibres[ci] = 1;
            }
          }
        }

        // Búsqueda submétrica de precisión 10×10 cm (incluyendo cuadrantes parcialmente ocupados)
        if (busquedaSubmetrica) {
          const cols10Z = piso.cols * 5;
          const rows10Z = piso.rows * 5;
          let minC = piso.cols;
          let minR = piso.rows;
          let maxC = -1;
          let maxR = -1;
          for (const ci of grupoObj.cells) {
            if (ci < 0 || ci >= totalCeldas) continue;
            const r = Math.floor(ci / piso.cols);
            const c = ci % piso.cols;
            if (c < minC) minC = c;
            if (c > maxC) maxC = c;
            if (r < minR) minR = r;
            if (r > maxR) maxR = r;
          }
          if (maxC >= minC && maxR >= minR) {
            const w10 = (maxC - minC + 1) * 5;
            const h10 = (maxR - minR + 1) * 5;
            const subMat = new Uint8Array(w10 * h10);
            for (const ci of grupoObj.cells) {
              if (ci < 0 || ci >= totalCeldas) continue;
              const zMask = obtenerMascaraZonaEnCelda50(grupoObj, ci);
              const libreMask = zMask & ~(ocupadosNivelMask.get(ci) || 0);
              if (libreMask === 0) continue;
              const r0 = (Math.floor(ci / piso.cols) - minR) * 5;
              const c0 = ((ci % piso.cols) - minC) * 5;
              for (let sr = 0; sr < 5; sr++) {
                for (let sc = 0; sc < 5; sc++) {
                  if ((libreMask & (1 << (sr * 5 + sc))) !== 0) {
                    subMat[(r0 + sr) * w10 + (c0 + sc)] = 1;
                  }
                }
              }
            }
            const reqC10 = reqAnchoM ? Math.ceil(Math.round(reqAnchoM * 100) / 10) : 1;
            const reqR10 = reqLargoM ? Math.ceil(Math.round(reqLargoM * 100) / 10) : 1;
            const reqArea10 = reqSupM2 ? Math.ceil(Math.round(reqSupM2 * 100)) : reqC10 * reqR10;
            const best10 = encontrarMayorRectanguloEnMatriz(subMat, w10, h10);
            const encajaNormal = best10.ancho >= reqC10 && best10.largo >= reqR10 && best10.area >= reqArea10;
            const encajaRot = permitirRotacion && best10.ancho >= reqR10 && best10.largo >= reqC10 && best10.area >= reqArea10;
            if (encajaNormal || encajaRot) {
              const filaIni50 = minR + Math.floor(best10.row / 5);
              const colIni50 = minC + Math.floor(best10.col / 5);
              const filaFin50 = minR + Math.floor((best10.row + best10.largo - 1) / 5);
              const colFin50 = minC + Math.floor((best10.col + best10.ancho - 1) / 5);
              alternativasEncontradas.push({
                almacenId: metricas.contextoCalculo.almacenId,
                almacenCodigo: metricas.contextoCalculo.almacenCodigo,
                almacenNombre: metricas.contextoCalculo.almacenNombre,
                nivelEdificioId: piso.nivelEdificioId,
                pisoNumero: piso.pisoNumero,
                pisoNombre: piso.nombre,
                zonaId: zMeta.id,
                zonaNombre: zMeta.nombre,
                filaInicio: filaIni50,
                colInicio: colIni50,
                filas: filaFin50 - filaIni50 + 1,
                columnas: colFin50 - colIni50 + 1,
                anchoM: this.redondear((encajaNormal ? reqC10 : best10.ancho) * 0.1, 2),
                largoM: this.redondear((encajaNormal ? reqR10 : best10.largo) * 0.1, 2),
                cuadrantes: Math.ceil(reqArea10 / 25),
                superficieM2: this.redondear(best10.area * AREA_MICROCELDA_M2, 2),
                codigoInicio: this.formatearCodigoCelda(filaIni50, colIni50),
                codigoFin: this.formatearCodigoCelda(filaFin50, colFin50),
                rotado: !encajaNormal && encajaRot,
                porcentajeOcupacionZona: zMeta.porcentajeOcupacion,
              });
            }
          }
          continue;
        }
        // Fin rama submétrica 10×10 cm (evita warning unused cols10Z)

        if (reqCols && reqRows) {
          const rectNormal = this.encontrarRectanguloDimensiones(
            maskLibres,
            piso.rows,
            piso.cols,
            reqRows,
            reqCols,
          );
          if (rectNormal) {
            alternativasEncontradas.push({
              almacenId: metricas.contextoCalculo.almacenId,
              almacenCodigo: metricas.contextoCalculo.almacenCodigo,
              almacenNombre: metricas.contextoCalculo.almacenNombre,
              nivelEdificioId: piso.nivelEdificioId,
              pisoNumero: piso.pisoNumero,
              pisoNombre: piso.nombre,
              zonaId: zMeta.id,
              zonaNombre: zMeta.nombre,
              filaInicio: rectNormal.filaInicio,
              colInicio: rectNormal.colInicio,
              filas: rectNormal.filas,
              columnas: rectNormal.columnas,
              anchoM: this.redondear(rectNormal.columnas * CELDA_LADO_M, 2),
              largoM: this.redondear(rectNormal.filas * CELDA_LADO_M, 2),
              cuadrantes: rectNormal.cuadrantes,
              superficieM2: this.redondear(rectNormal.cuadrantes * CELDA_AREA_M2, 2),
              codigoInicio: this.formatearCodigoCelda(rectNormal.filaInicio, rectNormal.colInicio),
              codigoFin: this.formatearCodigoCelda(
                rectNormal.filaInicio + rectNormal.filas - 1,
                rectNormal.colInicio + rectNormal.columnas - 1,
              ),
              rotado: false,
              porcentajeOcupacionZona: zMeta.porcentajeOcupacion,
            });
          } else if (permitirRotacion && reqCols !== reqRows) {
            const rectRotado = this.encontrarRectanguloDimensiones(
              maskLibres,
              piso.rows,
              piso.cols,
              reqCols,
              reqRows,
            );
            if (rectRotado) {
              alternativasEncontradas.push({
                almacenId: metricas.contextoCalculo.almacenId,
                almacenCodigo: metricas.contextoCalculo.almacenCodigo,
                almacenNombre: metricas.contextoCalculo.almacenNombre,
                nivelEdificioId: piso.nivelEdificioId,
                pisoNumero: piso.pisoNumero,
                pisoNombre: piso.nombre,
                zonaId: zMeta.id,
                zonaNombre: zMeta.nombre,
                filaInicio: rectRotado.filaInicio,
                colInicio: rectRotado.colInicio,
                filas: rectRotado.filas,
                columnas: rectRotado.columnas,
                anchoM: this.redondear(rectRotado.columnas * CELDA_LADO_M, 2),
                largoM: this.redondear(rectRotado.filas * CELDA_LADO_M, 2),
                cuadrantes: rectRotado.cuadrantes,
                superficieM2: this.redondear(rectRotado.cuadrantes * CELDA_AREA_M2, 2),
                codigoInicio: this.formatearCodigoCelda(rectRotado.filaInicio, rectRotado.colInicio),
                codigoFin: this.formatearCodigoCelda(
                  rectRotado.filaInicio + rectRotado.filas - 1,
                  rectRotado.colInicio + rectRotado.columnas - 1,
                ),
                rotado: true,
                porcentajeOcupacionZona: zMeta.porcentajeOcupacion,
              });
            }
          }
        } else if (reqCeldas) {
          if (zMeta.mayorEspacioRectangularContinuo && zMeta.mayorEspacioRectangularContinuo.cuadrantes >= reqCeldas) {
            // Intentar un rectángulo ajustado o el máximo disponible en la zona
            const rectSup =
              this.encontrarRectanguloPorSuperficieMinima(maskLibres, piso.rows, piso.cols, reqCeldas) ||
              zMeta.mayorEspacioRectangularContinuo;
            alternativasEncontradas.push({
              almacenId: metricas.contextoCalculo.almacenId,
              almacenCodigo: metricas.contextoCalculo.almacenCodigo,
              almacenNombre: metricas.contextoCalculo.almacenNombre,
              nivelEdificioId: piso.nivelEdificioId,
              pisoNumero: piso.pisoNumero,
              pisoNombre: piso.nombre,
              zonaId: zMeta.id,
              zonaNombre: zMeta.nombre,
              filaInicio: rectSup.filaInicio,
              colInicio: rectSup.colInicio,
              filas: rectSup.filas,
              columnas: rectSup.columnas,
              anchoM: this.redondear(rectSup.columnas * CELDA_LADO_M, 2),
              largoM: this.redondear(rectSup.filas * CELDA_LADO_M, 2),
              cuadrantes: rectSup.cuadrantes,
              superficieM2: this.redondear(rectSup.cuadrantes * CELDA_AREA_M2, 2),
              codigoInicio: this.formatearCodigoCelda(rectSup.filaInicio, rectSup.colInicio),
              codigoFin: this.formatearCodigoCelda(
                rectSup.filaInicio + rectSup.filas - 1,
                rectSup.colInicio + rectSup.columnas - 1,
              ),
              rotado: false,
              porcentajeOcupacionZona: zMeta.porcentajeOcupacion,
            });
          }
        } else if (zMeta.mayorEspacioRectangularContinuo) {
          alternativasEncontradas.push(zMeta.mayorEspacioRectangularContinuo);
        }
      }
    }

    // Ordenar alternativas: menor ocupación de zona o mayor superficie libre
    if (reqAnchoM || reqLargoM || reqSupM2) {
      alternativasEncontradas.sort((a, b) => {
        if (Boolean(a.rotado) !== Boolean(b.rotado)) return a.rotado ? 1 : -1;
        return (a.porcentajeOcupacionZona ?? 0) - (b.porcentajeOcupacionZona ?? 0);
      });
    } else {
      alternativasEncontradas.sort((a, b) => b.superficieM2 - a.superficieM2);
    }

    resumenZonas.sort((a, b) => a.porcentajeOcupacion - b.porcentajeOcupacion || b.superficieLibreM2 - a.superficieLibreM2);

    const cumpleCriterios = alternativasEncontradas.length > 0;
    let motivoSinEspacioContinuo: string | null = null;
    if (!cumpleCriterios) {
      if (superficieLibreEvaluadaM2 <= 0) {
        motivoSinEspacioContinuo = 'SIN_SUPERFICIE_LIBRE';
      } else if (reqSupM2 && superficieLibreEvaluadaM2 >= reqSupM2) {
        motivoSinEspacioContinuo = 'ESPACIO_FRAGMENTADO';
      } else {
        motivoSinEspacioContinuo = 'DIMENSIONES_EXCEDEN_CAPACIDAD_CONTINUA';
      }
    }

    return {
      almacenId: metricas.contextoCalculo.almacenId,
      almacenCodigo: metricas.contextoCalculo.almacenCodigo,
      almacenNombre: metricas.contextoCalculo.almacenNombre,
      fechaCalculoIso: new Date().toISOString(),
      criterios: {
        anchoMinimoM: reqAnchoM,
        largoMinimoM: reqLargoM,
        superficieMinimaM2: reqSupM2,
        permitirRotacion,
        pisoFiltro: params.pisoIdONumero,
        zonaFiltro: params.zonaIdONombre,
      },
      cumpleCriterios,
      motivoSinEspacioContinuo,
      superficieLibreTotalEvaluadaM2: superficieLibreEvaluadaM2,
      mayorBloqueContinuoEncontradoM2,
      alternativas: alternativasEncontradas.slice(0, limite),
      zonasResumenDisponibilidad: resumenZonas,
      advertenciasTecnicas: Array.from(advertenciasTecnicas),
      reservaCreada: false,
    };
  }

  /**
   * Resumen consolidado multi-almacén evitando sumar dos veces áreas de almacenes
   * incluidos en ALM-LOA-COMPLEJO.
   */
  async obtenerResumenMultiAlmacen(contexto: Partial<ContextoUsuario>) {
    const almacenes = await this.transaccional.ejecutarConsultaSegura(contexto, async (cliente) => {
      const res = await cliente.query(
        `SELECT id, codigo, nombre
         FROM operacion.almacenes
         WHERE organizacion_id = $1 AND esta_activo = true
         ORDER BY codigo ASC`,
        [contexto.organizacionId],
      );
      return res.rows;
    });

    const detalles = await Promise.all(
      almacenes.map((a) => this.obtenerOCalcularCompleto(contexto, a.id)),
    );

    const consolidadosFisicos = detalles.filter((d) => !d.contextoCalculo.incluidoEnComplejoUnico);
    const totalEstibaHabilitadaM2 = this.redondear(
      consolidadosFisicos.reduce((acc, d) => acc + d.resumenAlmacen.superficieHabilitadaEstibaM2, 0),
      2,
    );
    const totalOcupadoM2 = this.redondear(
      consolidadosFisicos.reduce((acc, d) => acc + d.resumenAlmacen.superficieOcupadaM2, 0),
      2,
    );
    const totalLibreM2 = this.redondear(
      consolidadosFisicos.reduce((acc, d) => acc + d.resumenAlmacen.superficieLibreM2, 0),
      2,
    );

    return {
      fechaCalculoIso: new Date().toISOString(),
      totalesFisicosSinDuplicarComplejo: {
        superficieHabilitadaEstibaM2: totalEstibaHabilitadaM2,
        superficieOcupadaM2: totalOcupadoM2,
        superficieLibreM2: totalLibreM2,
        porcentajeOcupacion:
          totalEstibaHabilitadaM2 > 0
            ? this.redondear((totalOcupadoM2 / totalEstibaHabilitadaM2) * 100, 2)
            : 0,
      },
      almacenes: detalles.map((d) => ({
        almacenId: d.contextoCalculo.almacenId,
        codigo: d.contextoCalculo.almacenCodigo,
        nombre: d.contextoCalculo.almacenNombre,
        incluidoEnComplejoUnico: d.contextoCalculo.incluidoEnComplejoUnico,
        ...d.resumenAlmacen,
      })),
    };
  }

  private obtenerGruposDeduplicadosPiso(
    groupsMap: Record<string, any[]>,
    pisoNumero: number,
    nivelId: UUID,
  ): any[] {
    const lista = [
      ...(Array.isArray(groupsMap[String(pisoNumero)]) ? groupsMap[String(pisoNumero)] : []),
      ...(Array.isArray(groupsMap[String(nivelId)]) ? groupsMap[String(nivelId)] : []),
    ];
    const mapa = new Map<string, any>();
    for (const g of lista) {
      if (g && g.id && !mapa.has(g.id)) {
        mapa.set(g.id, g);
      }
    }
    return Array.from(mapa.values());
  }

  /**
   * Algoritmo O(R * C) del histograma máximo 2D para encontrar el mayor rectángulo continuo de 1s.
   */
  private encontrarMayorRectanguloLibre(
    mask: Uint8Array,
    rows: number,
    cols: number,
  ): { filaInicio: number; colInicio: number; filas: number; columnas: number; cuadrantes: number } | null {
    const alturas = new Int32Array(cols);
    let mejor: {
      filaInicio: number;
      colInicio: number;
      filas: number;
      columnas: number;
      cuadrantes: number;
    } | null = null;

    for (let r = 0; r < rows; r++) {
      const base = r * cols;
      for (let c = 0; c < cols; c++) {
        alturas[c] = mask[base + c] === 1 ? alturas[c] + 1 : 0;
      }

      const stack: number[] = [];
      for (let c = 0; c <= cols; c++) {
        const hActual = c === cols ? 0 : alturas[c];
        while (stack.length > 0 && alturas[stack[stack.length - 1]] > hActual) {
          const topIdx = stack.pop()!;
          const h = alturas[topIdx];
          if (h === 0) continue;
          const colInicio = stack.length === 0 ? 0 : stack[stack.length - 1] + 1;
          const ancho = c - colInicio;
          const area = h * ancho;
          if (!mejor || area > mejor.cuadrantes) {
            mejor = {
              filaInicio: r - h + 1,
              colInicio,
              filas: h,
              columnas: ancho,
              cuadrantes: area,
            };
          }
        }
        stack.push(c);
      }
    }
    return mejor;
  }

  private encontrarRectanguloDimensiones(
    mask: Uint8Array,
    rows: number,
    cols: number,
    reqFilas: number,
    reqCols: number,
  ): { filaInicio: number; colInicio: number; filas: number; columnas: number; cuadrantes: number } | null {
    if (reqFilas <= 0 || reqCols <= 0 || reqFilas > rows || reqCols > cols) return null;
    const alturas = new Int32Array(cols);

    for (let r = 0; r < rows; r++) {
      const base = r * cols;
      let consecutivasValidas = 0;
      for (let c = 0; c < cols; c++) {
        alturas[c] = mask[base + c] === 1 ? alturas[c] + 1 : 0;
        if (alturas[c] >= reqFilas) {
          consecutivasValidas++;
          if (consecutivasValidas >= reqCols) {
            return {
              filaInicio: r - reqFilas + 1,
              colInicio: c - reqCols + 1,
              filas: reqFilas,
              columnas: reqCols,
              cuadrantes: reqFilas * reqCols,
            };
          }
        } else {
          consecutivasValidas = 0;
        }
      }
    }
    return null;
  }

  private encontrarRectanguloPorSuperficieMinima(
    mask: Uint8Array,
    rows: number,
    cols: number,
    minCeldas: number,
  ): { filaInicio: number; colInicio: number; filas: number; columnas: number; cuadrantes: number } | null {
    const alturas = new Int32Array(cols);
    let candidatoOptimo: {
      filaInicio: number;
      colInicio: number;
      filas: number;
      columnas: number;
      cuadrantes: number;
    } | null = null;

    for (let r = 0; r < rows; r++) {
      const base = r * cols;
      for (let c = 0; c < cols; c++) {
        alturas[c] = mask[base + c] === 1 ? alturas[c] + 1 : 0;
      }

      const stack: number[] = [];
      for (let c = 0; c <= cols; c++) {
        const hActual = c === cols ? 0 : alturas[c];
        while (stack.length > 0 && alturas[stack[stack.length - 1]] > hActual) {
          const topIdx = stack.pop()!;
          const h = alturas[topIdx];
          if (h === 0) continue;
          const colInicio = stack.length === 0 ? 0 : stack[stack.length - 1] + 1;
          const ancho = c - colInicio;
          const area = h * ancho;
          if (area >= minCeldas) {
            if (!candidatoOptimo || area > candidatoOptimo.cuadrantes) {
              candidatoOptimo = {
                filaInicio: r - h + 1,
                colInicio,
                filas: h,
                columnas: ancho,
                cuadrantes: area,
              };
            }
          }
        }
        stack.push(c);
      }
    }

    return candidatoOptimo;
  }

  /**
   * Calcula islas conectadas de espacio libre mediante BFS para cuantificar fragmentación física.
   */
  private calcularFragmentacion(
    mask: Uint8Array,
    rows: number,
    cols: number,
    mayorRectCeldas: number,
  ): FragmentacionEspacialDto {
    const total = rows * cols;
    const visitado = new Uint8Array(total);
    let totalLibres = 0;
    let islas = 0;
    let mayorIsla = 0;
    const cola = new Int32Array(total);

    for (let i = 0; i < total; i++) {
      if (mask[i] !== 1) continue;
      totalLibres++;
      if (visitado[i]) continue;

      islas++;
      let head = 0;
      let tail = 0;
      cola[tail++] = i;
      visitado[i] = 1;
      let tamanoIsla = 0;

      while (head < tail) {
        const curr = cola[head++];
        tamanoIsla++;
        const r = Math.floor(curr / cols);
        const c = curr % cols;

        if (r > 0) {
          const n = curr - cols;
          if (mask[n] === 1 && !visitado[n]) {
            visitado[n] = 1;
            cola[tail++] = n;
          }
        }
        if (r + 1 < rows) {
          const n = curr + cols;
          if (mask[n] === 1 && !visitado[n]) {
            visitado[n] = 1;
            cola[tail++] = n;
          }
        }
        if (c > 0) {
          const n = curr - 1;
          if (mask[n] === 1 && !visitado[n]) {
            visitado[n] = 1;
            cola[tail++] = n;
          }
        }
        if (c + 1 < cols) {
          const n = curr + 1;
          if (mask[n] === 1 && !visitado[n]) {
            visitado[n] = 1;
            cola[tail++] = n;
          }
        }
      }

      if (tamanoIsla > mayorIsla) {
        mayorIsla = tamanoIsla;
      }
    }

    const indice =
      totalLibres > 0 ? this.redondear((1 - mayorRectCeldas / totalLibres) * 100, 2) : 0;

    return {
      cantidadIslasLibres: islas,
      mayorIslaCuadrantes: mayorIsla,
      mayorIslaSuperficieM2: this.redondear(mayorIsla * CELDA_AREA_M2, 2),
      indiceFragmentacionPorcentaje: Math.max(0, indice),
    };
  }

  /**
   * Conversión matemática bidireccional entre cuadrículas de 0.50 m y 0.10 m (10 cm)
   * 1 cuadrante de 0.50 x 0.50 m (0.25 m²) equivale exactamente a un bloque de 5 x 5 (25 microceldas de 0.10 m).
   */
  convertirCuadrante50a10(col50: number, row50: number): {
    minCol10: number;
    maxCol10: number;
    minRow10: number;
    maxRow10: number;
    totalSubceldas: number;
  } {
    const factor = 5; // 0.50 m / 0.10 m = 5
    const minCol10 = col50 * factor;
    const maxCol10 = minCol10 + factor - 1;
    const minRow10 = row50 * factor;
    const maxRow10 = minRow10 + factor - 1;
    return {
      minCol10,
      maxCol10,
      minRow10,
      maxRow10,
      totalSubceldas: factor * factor, // 25
    };
  }

  convertirCuadrante10a50(col10: number, row10: number): {
    col50: number;
    row50: number;
    subCol: number;
    subRow: number;
  } {
    const factor = 5;
    const col50 = Math.floor(col10 / factor);
    const row50 = Math.floor(row10 / factor);
    return {
      col50,
      row50,
      subCol: col10 % factor,
      subRow: row10 % factor,
    };
  }
}
