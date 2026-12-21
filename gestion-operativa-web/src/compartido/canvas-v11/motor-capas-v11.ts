/**
 * HAL-076 / HAL-078 / HAL-078.2: MotorCapasV11 (Motor Único Operativo y CAD)
 * Arquitectura optimizada con caché LRU multi-piso (<= 1.1 MP), mosaicos espaciales 32×32 por viewport (> 1.1 MP),
 * topología de bordes precalculada independiente de escala, agregación visual LOD,
 * Run-Length Batching 2D y ocupación submétrica 10×10 cm (bitmask 25 bits).
 * Sistema de Gestión Operativa — Los Andes de América
 */

import { MotorGeometria10cm, ViewportTransform } from './motor-geometria-10cm';
import { CanvasRenderScheduler } from './canvas-render-scheduler';
import { BatchingOcupacionesV11, ESTADO_CELDA, InstruccionDibujoRect } from './batching-ocupaciones-v11';
import { SpatialTileManager } from './spatial-tile-manager';
import { LodAdaptativoV11, ModoOcupacionVisual } from './lod-adaptativo-v11';
import { contarBits25, MASCARA_COMPLETA_25, ResultadoValidacionBloque10cm } from './marcador-submetrico-10cm';

const TILE_MACRO_SIZE = 32; // 32×32 macroceldas (16×16 m) por mosaico M03/CAD
const CACHE_PANORAMA_MAX_PX = 1_100_000; // Hasta Vista General (<= 1.1 MP); > 1.1 MP usa mosaicos 32×32 por viewport
const MAX_PANORAMA_LRU = 8;
const MAX_TOPOLOGIA_LRU = 12;

export interface LimiteCeldaVis {
  minCol: number;
  maxCol: number;
  minRow: number;
  maxRow: number;
}

export interface ZonaCadRender {
  id: string;
  nombre: string;
  tipo: string;
  colInicio: number;
  colFin: number;
  rowInicio: number;
  rowFin: number;
  color: string;
  strokeColor?: string;
}

export interface GrupoM03Render {
  id: string;
  name: string;
  type: string;
  cells: number[];
  subceldasPorCelda?: Record<string, number>;
  xInicioM?: number;
  yInicioM?: number;
  anchoGeometricoM?: number;
  largoGeometricoM?: number;
}

export interface PaletaZonaRender {
  color: string;
  light: string;
}

export interface LimiteGrupoRender {
  minr: number;
  maxr: number;
  minc: number;
  maxc: number;
}

export interface MetricTelemetryV11 {
  fps: number;
  frameTimeMs: number;
  tiempoReconstruccionCapaMs?: number;
  drawCallsEfectivas: number;
  celdasLogicasVisibles: number;
  macroceldasVisibles?: number;
  totalMacroAlmacen?: number;
  totalMicroAlmacen?: number;
  scalePxPorMetro?: number;
  tilesVisibles: number;
  tilesEnCache?: number;
  cacheHitRatio: number;
  cacheHits?: number;
  cacheMisses?: number;
  cacheSinMuestras?: boolean;
  memoriaAproxMb: number;
  isIdle: boolean;
  nivelLod: number;
  modoLodOcupacion?: ModoOcupacionVisual;
  batchingActivo: boolean;
  dirtyRenderingActivo: boolean;
  tilingActivo: boolean;
  errorAnclajePx?: number;
}

export interface ParamsEscenaOperativaM03 {
  almacenId: string;
  nivelActivo: string;
  wPx: number;
  hPx: number;
  size: number;
  padPx: number;
  cols: number;
  rows: number;
  total: number;
  scrollLeft: number;
  scrollTop: number;
  viewW: number;
  viewH: number;
  ghostActivo: boolean;
  ghostAlpha: number;
  gruposNivelActual: GrupoM03Render[];
  gruposPorPiso: Record<string, any[]>;
  limitesPorGrupo: Map<string, LimiteGrupoRender>;
  mapeoGruposPorCelda: (GrupoM03Render | null | undefined)[];
  celdasPermitidasNivel: Uint8Array;
  mapaMascaraOcupacionNivel: Map<number, number>;
  palette: Record<string, PaletaZonaRender>;
  modoMapaOp: 'ocupacion' | 'disponibilidad' | 'mediciones';
  modoHerramientaOp: 'select' | 'rect' | 'pan' | 'micro10';
  celdasSeleccionadasOp: Set<number>;
  rectSeleccionOp: { filaInicio: number; colInicio: number; filaFin: number; colFin: number } | null;
  selecciones10: Set<number>;
  previewValidacion10: ResultadoValidacionBloque10cm | null;
  medicionOp: { filaInicio: number; colInicio: number; filaFin: number; colFin: number } | null;
  metricasPisoZonas: Array<{
    mayorEspacioRectangularContinuo?: {
      cuadrantes: number;
      colInicio: number;
      filaInicio: number;
      columnas: number;
      filas: number;
    } | null;
  }>;
  espacioCandidatoEnfocado: {
    nivelEdificioId?: string;
    pisoNumero?: number;
    colInicio: number;
    filaInicio: number;
    columnas: number;
    filas: number;
    anchoM: number;
    largoM: number;
    superficieM2: number;
  } | null;
  pisoNumeroActivo: number;
  datosBalizaGps: {
    esHistorico: boolean;
    zona: { id: string; cells: number[] } | null;
    coords: Array<{ fila: number; columna: number; mascaraSubceldas?: number }>;
  } | null;
  modoSalidaLienzoPrincipal: boolean;
  ingresoParaSalida: {
    cuadrantesDetalle?: Array<{ fila: number; columna: number; mascaraSubceldas?: number }>;
  } | null;
  esSalidaTotal: boolean;
  celdasSeleccionadasSalida: Array<{ fila: number; columna: number; mascaraSubceldas?: number }>;
  zonaSeleccionadaId: string | null;
  zonaEnfocadaTemporal: string | null;
  errAnclajePx?: number;
  drawGhost: (bctx: CanvasRenderingContext2D, vis?: LimiteCeldaVis) => void;
  traceClip: (tctx: CanvasRenderingContext2D) => void;
  drawZoneLabels: (lctx: CanvasRenderingContext2D, focusedZoneId: string | null) => void;
  drawMeasureRect: (mctx: CanvasRenderingContext2D) => void;
  drawOutline: (octx: CanvasRenderingContext2D) => void;
}

export interface ParamsEscenaCadM03 {
  almacenId: string;
  nivelActivo: string;
  wPx: number;
  hPx: number;
  sz: number;
  cols: number;
  rows: number;
  total: number;
  scrollLeft?: number;
  scrollTop?: number;
  viewW?: number;
  viewH?: number;
  ghostActivo: boolean;
  ghostAlpha: number;
  gruposNivelActual: GrupoM03Render[];
  gruposPorPiso: Record<string, any[]>;
  limitesPorGrupo: Map<string, LimiteGrupoRender>;
  mapeoGruposPorCelda: (GrupoM03Render | null | undefined)[];
  celdasPermitidasNivel: Uint8Array;
  capasOcultas: Set<string>;
  palette: Record<string, PaletaZonaRender>;
  grupoActivoId: string | null;
  zonaEnfocadaTemporal: string | null;
  celdasSeleccionadasCad: Set<number>;
  medicionCad: { filaInicio: number; colInicio: number; filaFin: number; colFin: number } | null;
  drawGhost: (bctx: CanvasRenderingContext2D, vis?: LimiteCeldaVis) => void;
  traceClip: (tctx: CanvasRenderingContext2D) => void;
  drawZoneLabels: (lctx: CanvasRenderingContext2D) => void;
  drawMeasureRect: (mctx: CanvasRenderingContext2D) => void;
  drawOutline: (octx: CanvasRenderingContext2D) => void;
}

interface CacheBasePanorama {
  key: string;
  canvas: HTMLCanvasElement;
}

/**
 * Geometría de bordes precalculada en coordenadas de celda (independiente de zoom/escala).
 * Cada entrada en `segmentos` guarda 8 enteros empaquetados por segmento:
 * [c0, r0, c1, r1, ox0, oy0, ox1, oy1], donde:
 * - x = c * size + ox, y = r * size + oy.
 */
interface TopologiaPiso {
  key: string;
  segmentosPorColor: Map<string, number[]>;
}

interface FirmaOcupacionMemo {
  cols: number;
  tileSize: number;
  globalSig: string;
  porTile: Map<string, string>;
}

function fnv1aStep(h: number, val: number): number {
  h ^= val >>> 0;
  return Math.imul(h, 16777619) >>> 0;
}

function fnv1aStr(h: number, str: string): number {
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h;
}

export class MotorCapasV11 {
  readonly geometria: MotorGeometria10cm;
  readonly scheduler: CanvasRenderScheduler;
  readonly batching: BatchingOcupacionesV11;
  readonly tileManager: SpatialTileManager;
  readonly lod: LodAdaptativoV11;

  private viewport: ViewportTransform = {
    scale: 32,
    panX: 0,
    panY: 0,
    dpr: 1,
    viewportW: 800,
    viewportH: 600,
  };

  public enableBatching: boolean = true;
  public enableDirtyRendering: boolean = true;
  public enableTiling: boolean = true;
  public enableCulling: boolean = true;

  private zonas: ZonaCadRender[] = [];
  private seleccionados: Set<number> = new Set();
  private lastDrawCalls: number = 0;
  private lastRenderDurationMs: number = 0;
  private lastRebuildDurationMs: number = 0;
  private lastAnchorErrorPx: number = 0;
  private lastTilesVisible: number = 0;
  private lastOccLodMode: ModoOcupacionVisual = 'micro_con_borde';

  // Cachés LRU multi-piso para vista panorámica compacta (<= 1.1 MP)
  private cachePanoramaOpLru: Map<string, CacheBasePanorama> = new Map();
  private cachePanoramaCadLru: Map<string, CacheBasePanorama> = new Map();
  // Caché LRU de topología geométrica independiente de zoom (evita recorrer 16,756×4 celdas en cada zoom)
  private topologiaLru: Map<string, TopologiaPiso> = new Map();
  // Canvas reutilizable cuando !this.enableTiling (modo diagnóstico A/B)
  private scratchNoCacheCanvas: HTMLCanvasElement | null = null;
  // Estado pintado actualmente en cada lienzo DOM para pan incremental (sin re-subir 20 MP a Skia en onScroll)
  private ultimoCanvasOpRef: HTMLCanvasElement | null = null;
  private canvasOpPintadoFirma: string = '';
  private tilesPintadosOp: Map<string, string> = new Map();
  private ultimoCanvasCadRef: HTMLCanvasElement | null = null;
  private canvasCadPintadoFirma: string = '';
  private tilesPintadosCad: Map<string, string> = new Map();

  // WeakMaps de firmas determinísticas por contenido (O(1) en frames estacionarios, hit 100% entre pisos)
  private memoGruposSig = new WeakMap<GrupoM03Render[], string>();
  private memoUint8Sig = new WeakMap<Uint8Array, string>();
  private memoOcultasSig = new WeakMap<Set<string>, string>();
  private memoOcupSig = new WeakMap<Map<number, number>, FirmaOcupacionMemo>();

  constructor(anchoMetros: number, largoMetros: number) {
    this.geometria = new MotorGeometria10cm(anchoMetros, largoMetros);
    this.batching = new BatchingOcupacionesV11(this.geometria.cols10, this.geometria.rows10);
    // 32x32 macroceldas por mosaico M03, 256 slots y tope de 128 MiB para conservar Piso 1 y Piso 2 calientes a 150%
    this.tileManager = new SpatialTileManager(TILE_MACRO_SIZE, 256, 128 * 1024 * 1024);
    this.lod = new LodAdaptativoV11();
    this.scheduler = new CanvasRenderScheduler(() => {
      // Callback del scheduler interno
    });
  }

  private firmarGruposNivel(grupos: GrupoM03Render[]): string {
    const cached = this.memoGruposSig.get(grupos);
    if (cached !== undefined) return cached;
    let h1 = 2166136261;
    let h2 = 0x9e3779b9;
    h1 = fnv1aStep(h1, grupos.length);
    for (let gi = 0; gi < grupos.length; gi++) {
      const g = grupos[gi];
      h1 = fnv1aStr(h1, g.id);
      h1 = fnv1aStr(h1, g.type);
      h1 = fnv1aStep(h1, g.cells.length);
      h1 = fnv1aStep(h1, Math.round((g.xInicioM || 0) * 100));
      h1 = fnv1aStep(h1, Math.round((g.yInicioM || 0) * 100));
      h1 = fnv1aStep(h1, Math.round((g.anchoGeometricoM || 0) * 100));
      h1 = fnv1aStep(h1, Math.round((g.largoGeometricoM || 0) * 100));
      const cells = g.cells;
      for (let ci = 0; ci < cells.length; ci++) {
        const v = cells[ci];
        h1 = fnv1aStep(h1, v);
        h2 = (h2 ^ Math.imul(v + 1, 2654435761)) >>> 0;
      }
      if (g.subceldasPorCelda) {
        const subKeys = Object.keys(g.subceldasPorCelda).sort();
        h1 = fnv1aStep(h1, subKeys.length);
        for (let si = 0; si < subKeys.length; si++) {
          const sk = subKeys[si];
          const sm = g.subceldasPorCelda[sk] | 0;
          h1 = fnv1aStr(h1, sk);
          h1 = fnv1aStep(h1, sm);
          h2 = (h2 ^ Math.imul(sm + 17, 1597334677)) >>> 0;
        }
      }
    }
    const sig = `${grupos.length}:${h1.toString(36)}_${h2.toString(36)}`;
    this.memoGruposSig.set(grupos, sig);
    return sig;
  }

  private firmarUint8(arr: Uint8Array): string {
    const cached = this.memoUint8Sig.get(arr);
    if (cached !== undefined) return cached;
    let h1 = 2166136261;
    for (let i = 0; i < arr.length; i++) {
      h1 = fnv1aStep(h1, arr[i]);
    }
    const sig = `${arr.length}:${h1.toString(36)}`;
    this.memoUint8Sig.set(arr, sig);
    return sig;
  }

  private firmarCapasOcultas(ocultas: Set<string>): string {
    const cached = this.memoOcultasSig.get(ocultas);
    if (cached !== undefined) return cached;
    if (ocultas.size === 0) {
      this.memoOcultasSig.set(ocultas, '0');
      return '0';
    }
    const sig = Array.from(ocultas).sort().join(',');
    this.memoOcultasSig.set(ocultas, sig);
    return sig;
  }

  private firmarOcupacionPiso(mapa: Map<number, number>, cols: number, tileSize: number): FirmaOcupacionMemo {
    const cached = this.memoOcupSig.get(mapa);
    if (cached && cached.cols === cols && cached.tileSize === tileSize) {
      return cached;
    }
    const acc1Tile = new Map<string, number>();
    const acc2Tile = new Map<string, number>();
    const countTile = new Map<string, number>();
    let g1 = 0;
    let g2 = 0;

    for (const [idx, mask] of mapa.entries()) {
      const m = mask & MASCARA_COMPLETA_25;
      if (m === 0) continue;
      // Mezcla conmutativa dual 64-bit sobre (idx, mask) para ser independiente del orden de inserción
      const hA = Math.imul((idx + 1) ^ 0x45d9f3b, (m + 0x27d4eb2f) | 1) >>> 0;
      const hB = Math.imul((idx + 0x9e3779b9) >>> 0, (m ^ 0x85ebca6b) | 1) >>> 0;
      g1 = (g1 ^ hA) >>> 0;
      g2 = (g2 + hB) >>> 0;

      const r = Math.floor(idx / cols);
      const c = idx % cols;
      const tk = `${Math.floor(c / tileSize)}_${Math.floor(r / tileSize)}`;
      acc1Tile.set(tk, ((acc1Tile.get(tk) || 0) ^ hA) >>> 0);
      acc2Tile.set(tk, ((acc2Tile.get(tk) || 0) + hB) >>> 0);
      countTile.set(tk, (countTile.get(tk) || 0) + 1);
    }

    const porTile = new Map<string, string>();
    for (const [tk, cnt] of countTile.entries()) {
      porTile.set(tk, `${cnt}:${(acc1Tile.get(tk) || 0).toString(36)}_${(acc2Tile.get(tk) || 0).toString(36)}`);
    }

    const res: FirmaOcupacionMemo = {
      cols,
      tileSize,
      globalSig: mapa.size === 0 ? '0' : `${mapa.size}:${g1.toString(36)}_${g2.toString(36)}`,
      porTile,
    };
    this.memoOcupSig.set(mapa, res);
    return res;
  }

  private obtenerTopologiaPiso(
    escena: 'op' | 'cad',
    almacenId: string,
    nivelActivo: string,
    cols: number,
    rows: number,
    total: number,
    sigGrupos: string,
    sigPerm: string,
    sigOcultas: string,
    mapeoGruposPorCelda: (GrupoM03Render | null | undefined)[],
    gruposNivelActual: GrupoM03Render[],
    palette: Record<string, PaletaZonaRender>,
    capasOcultas: Set<string> | null,
  ): TopologiaPiso {
    const key = `${escena}|${almacenId}|${nivelActivo}|${cols}x${rows}|z${sigGrupos}|p${sigPerm}|c${sigOcultas}`;
    const cached = this.topologiaLru.get(key);
    if (cached) {
      this.topologiaLru.delete(key);
      this.topologiaLru.set(key, cached);
      return cached;
    }

    const segmentosPorColor = new Map<string, number[]>();
    const defaultStroke = escena === 'op' ? '#607085' : '#2b68eb';
    const agregarSeg = (hex: string, x0: number, y0: number, x1: number, y1: number, ox0: number, oy0: number, ox1: number, oy1: number) => {
      let segs = segmentosPorColor.get(hex);
      if (!segs) {
        segs = [];
        segmentosPorColor.set(hex, segs);
      }
      segs.push(x0, y0, x1, y1, ox0, oy0, ox1, oy1);
    };

    // HAL-087: Detectar si algún grupo visible posee máscaras parciales de 10×10 cm.
    // Si existen, extraer contornos exteriores exactos a 10 cm con fusión RLE de tramos
    // para que los bordes coincidan pixel a pixel con el relleno de las zonas.
    let tieneSubceldasParciales = false;
    for (let gi = 0; gi < gruposNivelActual.length; gi++) {
      const g = gruposNivelActual[gi];
      if (!g || (capasOcultas && capasOcultas.has(g.id)) || !g.subceldasPorCelda) continue;
      for (const k in g.subceldasPorCelda) {
        const mask = g.subceldasPorCelda[k] & MASCARA_COMPLETA_25;
        if (mask > 0 && mask !== MASCARA_COMPLETA_25) {
          tieneSubceldasParciales = true;
          break;
        }
      }
      if (tieneSubceldasParciales) break;
    }

    if (tieneSubceldasParciales) {
      const cols10 = cols * 5;
      const rows10 = rows * 5;
      const owner10 = new Int16Array(cols10 * rows10);
      owner10.fill(-1);
      const coloresGrupo: string[] = new Array(gruposNivelActual.length);

      for (let gi = 0; gi < gruposNivelActual.length; gi++) {
        const g = gruposNivelActual[gi];
        coloresGrupo[gi] = palette[g.type]?.color || defaultStroke;
        if (!g || (capasOcultas && capasOcultas.has(g.id))) continue;
        const subMap = g.subceldasPorCelda;
        for (let k = 0; k < g.cells.length; k++) {
          const ci = g.cells[k];
          if (ci < 0 || ci >= total) continue;
          const cr = Math.floor(ci / cols);
          const cc = ci - cr * cols;
          const r10Base = cr * 5;
          const c10Base = cc * 5;
          const rawMask = subMap ? subMap[String(ci)] : undefined;
          const mask = rawMask === undefined ? MASCARA_COMPLETA_25 : (rawMask & MASCARA_COMPLETA_25);
          if (mask === 0) continue;
          if (mask === MASCARA_COMPLETA_25) {
            for (let sr = 0; sr < 5; sr++) {
              const rowOff = (r10Base + sr) * cols10 + c10Base;
              for (let sc = 0; sc < 5; sc++) {
                if (owner10[rowOff + sc] === -1) owner10[rowOff + sc] = gi;
              }
            }
          } else {
            for (let bit = 0; bit < 25; bit++) {
              if ((mask & (1 << bit)) === 0) continue;
              const sr = Math.floor(bit / 5);
              const sc = bit - sr * 5;
              const idx10 = (r10Base + sr) * cols10 + (c10Base + sc);
              if (owner10[idx10] === -1) owner10[idx10] = gi;
            }
          }
        }
      }

      // Barrido horizontal con fusión RLE (bordes superior e inferior en unidades macro: 1 micro = 0.2)
      for (let r10 = 0; r10 < rows10; r10++) {
        const rowOff = r10 * cols10;
        const yTop = r10 * 0.2;
        const yBot = (r10 + 1) * 0.2;
        let runTopOwner = -1;
        let runTopStart = 0;
        let runBotOwner = -1;
        let runBotStart = 0;
        for (let c10 = 0; c10 <= cols10; c10++) {
          let curTop = -1;
          let curBot = -1;
          if (c10 < cols10) {
            const o = owner10[rowOff + c10];
            if (o !== -1) {
              if (r10 === 0 || owner10[rowOff - cols10 + c10] !== o) curTop = o;
              if (r10 === rows10 - 1 || owner10[rowOff + cols10 + c10] !== o) curBot = o;
            }
          }
          if (curTop !== runTopOwner) {
            if (runTopOwner !== -1) {
              agregarSeg(coloresGrupo[runTopOwner], runTopStart * 0.2, yTop, c10 * 0.2, yTop, 0, 1, 0, 1);
            }
            runTopOwner = curTop;
            runTopStart = c10;
          }
          if (curBot !== runBotOwner) {
            if (runBotOwner !== -1) {
              agregarSeg(coloresGrupo[runBotOwner], runBotStart * 0.2, yBot, c10 * 0.2, yBot, 0, -1, 0, -1);
            }
            runBotOwner = curBot;
            runBotStart = c10;
          }
        }
      }

      // Barrido vertical con fusión RLE (bordes izquierdo y derecho en unidades macro)
      for (let c10 = 0; c10 < cols10; c10++) {
        const xLeft = c10 * 0.2;
        const xRight = (c10 + 1) * 0.2;
        let runLeftOwner = -1;
        let runLeftStart = 0;
        let runRightOwner = -1;
        let runRightStart = 0;
        for (let r10 = 0; r10 <= rows10; r10++) {
          let curLeft = -1;
          let curRight = -1;
          if (r10 < rows10) {
            const idx10 = r10 * cols10 + c10;
            const o = owner10[idx10];
            if (o !== -1) {
              if (c10 === 0 || owner10[idx10 - 1] !== o) curLeft = o;
              if (c10 === cols10 - 1 || owner10[idx10 + 1] !== o) curRight = o;
            }
          }
          if (curLeft !== runLeftOwner) {
            if (runLeftOwner !== -1) {
              agregarSeg(coloresGrupo[runLeftOwner], xLeft, runLeftStart * 0.2, xLeft, r10 * 0.2, 1, 0, 1, 0);
            }
            runLeftOwner = curLeft;
            runLeftStart = r10;
          }
          if (curRight !== runRightOwner) {
            if (runRightOwner !== -1) {
              agregarSeg(coloresGrupo[runRightOwner], xRight, runRightStart * 0.2, xRight, r10 * 0.2, -1, 0, -1, 0);
            }
            runRightOwner = curRight;
            runRightStart = r10;
          }
        }
      }
    } else {
      // Ruta rápida para pisos puros de 50×50 cm (ej. ALM-LOA-COMPLEJO, A/B/C/D históricos)
      for (let i = 0; i < total; i++) {
        const g = mapeoGruposPorCelda[i];
        if (!g || (capasOcultas && capasOcultas.has(g.id))) continue;
        const r = Math.floor(i / cols);
        const c = i % cols;
        const strokeHex = palette[g.type]?.color || defaultStroke;

        if (r === 0 || mapeoGruposPorCelda[i - cols]?.id !== g.id) {
          agregarSeg(strokeHex, c, r, c + 1, r, 0, 1, 0, 1);
        }
        if (c === cols - 1 || mapeoGruposPorCelda[i + 1]?.id !== g.id) {
          agregarSeg(strokeHex, c + 1, r, c + 1, r + 1, -1, 0, -1, 0);
        }
        if (r === rows - 1 || mapeoGruposPorCelda[i + cols]?.id !== g.id) {
          agregarSeg(strokeHex, c, r + 1, c + 1, r + 1, 0, -1, 0, -1);
        }
        if (c === 0 || mapeoGruposPorCelda[i - 1]?.id !== g.id) {
          agregarSeg(strokeHex, c, r, c, r + 1, 1, 0, 1, 0);
        }
      }
    }

    if (this.topologiaLru.size >= MAX_TOPOLOGIA_LRU) {
      const oldestKey = this.topologiaLru.keys().next().value as string | undefined;
      if (oldestKey) this.topologiaLru.delete(oldestKey);
    }
    const entry: TopologiaPiso = { key, segmentosPorColor };
    this.topologiaLru.set(key, entry);
    return entry;
  }

  private obtenerPanoramaLru(map: Map<string, CacheBasePanorama>, key: string): HTMLCanvasElement | null {
    const entry = map.get(key);
    if (!entry) return null;
    map.delete(key);
    map.set(key, entry);
    return entry.canvas;
  }

  private guardarPanoramaLru(map: Map<string, CacheBasePanorama>, key: string, canvas: HTMLCanvasElement) {
    const existing = map.get(key);
    if (existing) {
      map.delete(key);
      if (existing.canvas !== canvas) {
        existing.canvas.width = 0;
        existing.canvas.height = 0;
      }
    }
    while (map.size >= MAX_PANORAMA_LRU) {
      const oldestKey = map.keys().next().value as string | undefined;
      if (!oldestKey) break;
      const evicted = map.get(oldestKey);
      map.delete(oldestKey);
      if (evicted) {
        evicted.canvas.width = 0;
        evicted.canvas.height = 0;
      }
    }
    map.set(key, { key, canvas });
  }

  setZonas(zonas: ZonaCadRender[]) {
    this.zonas = zonas;
    this.scheduler.invalidate('zones');
  }

  setViewport(vp: Partial<ViewportTransform>) {
    this.viewport = { ...this.viewport, ...vp };
    this.scheduler.invalidate('all');
  }

  setOcupacion(col10: number, row10: number, ocupado: boolean) {
    this.batching.setEstado(col10, row10, ocupado ? ESTADO_CELDA.OCUPADO_10CM : ESTADO_CELDA.LIBRE);
    this.tileManager.invalidarCelda(col10, row10);
    this.scheduler.invalidate('occupancy');
  }

  setOcupacionCuadrante50(col50: number, row50: number, ocupado: boolean) {
    this.batching.setCuadrante50Completo(col50, row50, ocupado ? ESTADO_CELDA.OCUPADO_50CM : ESTADO_CELDA.LIBRE);
    this.tileManager.invalidarCelda(col50 * 5, row50 * 5);
    this.scheduler.invalidate('occupancy');
  }

  setSeleccion(indices10: number[]) {
    this.seleccionados = new Set(indices10);
    this.scheduler.invalidate('selection');
  }

  limpiarCacheBase() {
    for (const entry of this.cachePanoramaOpLru.values()) {
      entry.canvas.width = 0;
      entry.canvas.height = 0;
    }
    for (const entry of this.cachePanoramaCadLru.values()) {
      entry.canvas.width = 0;
      entry.canvas.height = 0;
    }
    this.cachePanoramaOpLru.clear();
    this.cachePanoramaCadLru.clear();
    this.topologiaLru.clear();
    this.canvasOpPintadoFirma = '';
    this.tilesPintadosOp.clear();
    this.canvasCadPintadoFirma = '';
    this.tilesPintadosCad.clear();
    this.tileManager.limpiarTodo();
  }

  /**
   * Rasteriza una región de celdas `[c0..c1] x [r0..r1]` (Capas 1b-4 para M03 Operativo)
   * usando halo de 1 celda para eliminar costuras y topología precalculada de bordes.
   * Si `mostrarSubMalla10` está activo, incluye las sub-líneas 10 cm en la textura cacheada.
   */
  private rasterizarRegionOperativa(
    bctx: CanvasRenderingContext2D,
    p: ParamsEscenaOperativaM03,
    topologia: TopologiaPiso,
    modoOcup: ModoOcupacionVisual,
    mostrarSubMalla10: boolean,
    c0: number,
    c1: number,
    r0: number,
    r1: number,
    oxPx: number,
    oyPx: number,
    regW: number,
    regH: number,
  ): number {
    let calls = 0;
    const { size, cols, rows, palette } = p;
    const hc0 = Math.max(0, c0 - 1);
    const hc1 = Math.min(cols - 1, c1 + 1);
    const hr0 = Math.max(0, r0 - 1);
    const hr1 = Math.min(rows - 1, r1 + 1);

    bctx.save();
    bctx.translate(-oxPx, -oyPx);
    bctx.save();
    p.traceClip(bctx);
    bctx.clip();

    bctx.fillStyle = 'rgba(255, 255, 255, 0.70)';
    bctx.fillRect(oxPx, oyPx, regW, regH);
    calls++;

    const celdasParciales: number[] = [];
    // HAL-085: pre-mapear zonas con máscara submétrica 10×10 cm por cuadrante macro
    const zonasSubceldasOp = new Map<number, Array<{ mask: number; fill: string }>>();
    for (const zone of p.gruposNivelActual) {
      if (!zone.subceldasPorCelda) continue;
      const fillZ = palette[zone.type]?.light || '#edf1f8';
      for (const k of Object.keys(zone.subceldasPorCelda)) {
        const ci = Number(k);
        const r = Math.floor(ci / cols);
        const c = ci % cols;
        if (c < hc0 || c > hc1 || r < hr0 || r > hr1) continue;
        const m = Number(zone.subceldasPorCelda[k]) & MASCARA_COMPLETA_25;
        if (m === 0 || m === MASCARA_COMPLETA_25) continue;
        let arr = zonasSubceldasOp.get(ci);
        if (!arr) {
          arr = [];
          zonasSubceldasOp.set(ci, arr);
        }
        arr.push({ mask: m, fill: fillZ });
      }
    }

    for (let r = hr0; r <= hr1; r++) {
      const rowOffset = r * cols;
      let currentFill: string | null = null;
      let runStartCol = -1;
      let runLength = 0;

      const flushRun = () => {
        if (currentFill !== null && runLength > 0) {
          bctx.fillStyle = currentFill;
          bctx.fillRect(runStartCol * size + 0.3, r * size + 0.3, runLength * size - 0.6, size - 0.6);
          calls++;
        }
      };

      for (let c = hc0; c <= hc1; c++) {
        const idx = rowOffset + c;
        const g = p.mapeoGruposPorCelda[idx];
        const mask = p.mapaMascaraOcupacionNivel.get(idx) || 0;
        const permitido = p.celdasPermitidasNivel[idx] === 1;
        const tieneSubZonas = zonasSubceldasOp.has(idx);
        let fill: string | null = null;

        if (!permitido && !tieneSubZonas) {
          fill = 'rgba(255, 255, 255, 0.08)';
        } else if ((mask & MASCARA_COMPLETA_25) === MASCARA_COMPLETA_25) {
          fill = '#efb151';
        } else {
          if (mask > 0) {
            celdasParciales.push(idx);
          }
          if (!tieneSubZonas && g) {
            fill = palette[g.type]?.light || '#edf1f8';
          }
        }

        if (this.enableBatching) {
          if (fill === currentFill) {
            runLength++;
          } else {
            flushRun();
            currentFill = fill;
            runStartCol = c;
            runLength = 1;
          }
        } else if (fill !== null) {
          bctx.fillStyle = fill;
          bctx.fillRect(c * size + 0.3, r * size + 0.3, size - 0.6, size - 0.6);
          calls++;
        }
      }
      if (this.enableBatching) {
        flushRun();
      }
    }

    // HAL-085: Pintar subceldas 10×10 cm de zonas CAD parciales en cuadrantes compartidos (antes de ocupación ámbar)
    if (zonasSubceldasOp.size > 0) {
      const microPx = size / 5;
      for (const [ci, entries] of zonasSubceldasOp.entries()) {
        const r = Math.floor(ci / cols);
        const c = ci % cols;
        const bx = c * size;
        const by = r * size;
        for (const ent of entries) {
          bctx.fillStyle = ent.fill;
          for (let sr = 0; sr < 5; sr++) {
            let run = 0;
            let scStart = -1;
            for (let sc = 0; sc < 5; sc++) {
              const on = (ent.mask & (1 << (sr * 5 + sc))) !== 0;
              if (on) {
                if (run === 0) scStart = sc;
                run++;
              } else if (run > 0) {
                bctx.fillRect(bx + scStart * microPx, by + sr * microPx, run * microPx, microPx);
                calls++;
                run = 0;
              }
            }
            if (run > 0) {
              bctx.fillRect(bx + scStart * microPx, by + sr * microPx, run * microPx, microPx);
              calls++;
            }
          }
        }
      }
    }

    // Ocupación parcial 10×10 cm: agregación visual LOD en vista panorámica o microceldas exactas en zoom operativo
    if (celdasParciales.length > 0) {
      if (modoOcup === 'agregado_lod') {
        for (const idx of celdasParciales) {
          const r = Math.floor(idx / cols);
          const c = idx % cols;
          const mask = p.mapaMascaraOcupacionNivel.get(idx) || 0;
          const bits = contarBits25(mask);
          const alpha = Math.min(0.95, Math.max(0.45, bits / 25));
          bctx.fillStyle = `rgba(239, 177, 81, ${alpha.toFixed(2)})`;
          bctx.fillRect(c * size + 0.3, r * size + 0.3, size - 0.6, size - 0.6);
          calls++;
        }
      } else {
        const microPx = size / 5;
        const dibujarBordeMicro = modoOcup === 'micro_con_borde';
        bctx.fillStyle = '#efb151';
        if (dibujarBordeMicro) {
          bctx.strokeStyle = '#b45309';
          bctx.lineWidth = 0.65;
        }
        for (const idx of celdasParciales) {
          const r = Math.floor(idx / cols);
          const c = idx % cols;
          const mask = p.mapaMascaraOcupacionNivel.get(idx) || 0;
          const baseX = c * size;
          const baseY = r * size;
          for (let bitIdx = 0; bitIdx < 25; bitIdx++) {
            if ((mask & (1 << bitIdx)) === 0) continue;
            const subRow = Math.floor(bitIdx / 5);
            const subCol = bitIdx % 5;
            const mx = baseX + subCol * microPx;
            const my = baseY + subRow * microPx;
            bctx.fillRect(
              mx + 0.25,
              my + 0.25,
              Math.max(1.2, microPx - 0.5),
              Math.max(1.2, microPx - 0.5),
            );
            calls++;
            if (dibujarBordeMicro) {
              bctx.strokeRect(
                mx + 0.35,
                my + 0.35,
                Math.max(1, microPx - 0.7),
                Math.max(1, microPx - 0.7),
              );
              calls++;
            }
          }
        }
      }
    }

    // CAPA 3a: Cuadrícula adaptativa acotada al rango visible/mosaico
    bctx.strokeStyle = '#d6e0f0';
    bctx.lineWidth = 0.65;
    bctx.beginPath();
    const stepGrid = size < 4 ? 10 : size < 7 ? 2 : 1;
    const gridMinC = Math.max(0, Math.floor(hc0 / stepGrid) * stepGrid);
    const gridMaxC = Math.min(cols, Math.ceil((hc1 + 1) / stepGrid) * stepGrid);
    const gridMinR = Math.max(0, Math.floor(hr0 / stepGrid) * stepGrid);
    const gridMaxR = Math.min(rows, Math.ceil((hr1 + 1) / stepGrid) * stepGrid);
    const gXStart = gridMinC * size;
    const gXEnd = gridMaxC * size;
    const gYStart = gridMinR * size;
    const gYEnd = gridMaxR * size;

    for (let c = gridMinC; c <= gridMaxC; c += stepGrid) {
      const gx = c * size;
      bctx.moveTo(gx, gYStart);
      bctx.lineTo(gx, gYEnd);
    }
    for (let r = gridMinR; r <= gridMaxR; r += stepGrid) {
      const gy = r * size;
      bctx.moveTo(gXStart, gy);
      bctx.lineTo(gXEnd, gy);
    }
    bctx.stroke();
    calls++;

    // CAPA 3b: Sub-malla neutra 10 cm pre-rasterizada dentro del mosaico (sin costo al hacer pan)
    if (mostrarSubMalla10) {
      const microPx = size / 5;
      const minC10 = hc0 * 5;
      const maxC10 = (hc1 + 1) * 5;
      const minR10 = hr0 * 5;
      const maxR10 = (hr1 + 1) * 5;
      const xStart = minC10 * microPx;
      const xEnd = maxC10 * microPx;
      const yStart = minR10 * microPx;
      const yEnd = maxR10 * microPx;

      bctx.save();
      bctx.strokeStyle = 'rgba(100, 116, 139, 0.16)';
      bctx.lineWidth = 0.45;
      bctx.setLineDash([2, 2]);
      bctx.beginPath();
      for (let c = minC10; c <= maxC10; c++) {
        if (c % 5 === 0) continue;
        const gx = c * microPx;
        bctx.moveTo(gx, yStart);
        bctx.lineTo(gx, yEnd);
      }
      for (let r = minR10; r <= maxR10; r++) {
        if (r % 5 === 0) continue;
        const gy = r * microPx;
        bctx.moveTo(xStart, gy);
        bctx.lineTo(xEnd, gy);
      }
      bctx.stroke();
      bctx.restore();
      calls++;
    }

    // CAPA 4b: Bordes de zonas filtrados por región usando topología precalculada
    bctx.lineWidth = 2;
    for (const [colorHex, segs] of topologia.segmentosPorColor.entries()) {
      const p2d = new Path2D();
      let anySeg = false;
      for (let k = 0; k < segs.length; k += 8) {
        const sc0 = segs[k];
        const sr0 = segs[k + 1];
        const sc1 = segs[k + 2];
        const sr1 = segs[k + 3];
        if (sc1 < hc0 || sc0 > hc1 + 1 || sr1 < hr0 || sr0 > hr1 + 1) continue;
        p2d.moveTo(sc0 * size + segs[k + 4], sr0 * size + segs[k + 5]);
        p2d.lineTo(sc1 * size + segs[k + 6], sr1 * size + segs[k + 7]);
        anySeg = true;
      }
      if (anySeg) {
        bctx.strokeStyle = colorHex;
        bctx.stroke(p2d);
        calls++;
      }
    }

    // HAL-087: Se retira CAPA 4c (strokeRect discontinuo por metadatos continuos) porque
    // duplicaba y desplazaba los contornos respecto al borde real de la malla (CAPA 4b).
    // Los datos geométricos continuos (xInicioM, anchoGeometricoM, superficieGeometricaM2)
    // permanecen intactos en PostgreSQL e InteligenciaEspacialService.

    bctx.restore();
    bctx.restore();
    return calls;
  }

  /**
   * Renderizador unificado de 8 capas explícitas para el Mapa Operativo M03 (#v4MapCanvas).
   */
  renderEscenaOperativaM03(ctx: CanvasRenderingContext2D, p: ParamsEscenaOperativaM03): MetricTelemetryV11 {
    const tStart = typeof performance !== 'undefined' ? performance.now() : 0;
    let drawCalls = 0;
    let rebuildDurationMs = 0;
    let visibleTilesCount = 1;

    const { size, cols, rows, total, wPx, hPx, padPx } = p;
    this.lod.determinarLod(size / 16);
    const modoOcup = this.lod.modoOcupacionVisual(size);
    this.lastOccLodMode = modoOcup;

    const microPx = size / 5;
    const mostrarSubMalla10 =
      (size >= 30 || (p.modoHerramientaOp === 'micro10' && size >= 14)) && microPx >= 2.6;

    const sigGrupos = this.firmarGruposNivel(p.gruposNivelActual);
    const sigPerm = this.firmarUint8(p.celdasPermitidasNivel);
    const ocupSig = this.firmarOcupacionPiso(p.mapaMascaraOcupacionNivel, cols, TILE_MACRO_SIZE);
    const topologia = this.obtenerTopologiaPiso(
      'op',
      p.almacenId,
      p.nivelActivo,
      cols,
      rows,
      total,
      sigGrupos,
      sigPerm,
      '0',
      p.mapeoGruposPorCelda,
      p.gruposNivelActual,
      p.palette,
      null,
    );

    const sLeft = Math.max(0, p.scrollLeft - padPx);
    const sTop = Math.max(0, p.scrollTop - padPx);
    const visMinC = Math.max(0, Math.floor(sLeft / size));
    const visMaxC = Math.min(cols - 1, Math.ceil((sLeft + p.viewW) / size));
    const visMinR = Math.max(0, Math.floor(sTop / size));
    const visMaxR = Math.min(rows - 1, Math.ceil((sTop + p.viewH) / size));

    const totalPix = wPx * hPx;
    const ovSigOp = `${p.modoMapaOp}|g${p.ghostActivo ? p.ghostAlpha : 0}|s${p.celdasSeleccionadasOp.size}|r${p.rectSeleccionOp ? 1 : 0}|m10${p.selecciones10.size}_${p.previewValidacion10 ? `${p.previewValidacion10.bloque.col10Inicio}_${p.previewValidacion10.bloque.row10Inicio}_${p.previewValidacion10.valido ? 1 : 0}` : 0}|med${p.medicionOp ? 1 : 0}|cand${p.espacioCandidatoEnfocado ? 1 : 0}|gps${p.datosBalizaGps?.coords.length || 0}|sal${p.modoSalidaLienzoPrincipal ? p.celdasSeleccionadasSalida.length + (p.esSalidaTotal ? 1000 : 0) : 0}|z${p.zonaSeleccionadaId || ''}|zf${p.zonaEnfocadaTemporal || ''}`;
    const sizeKey = Math.round(size * 1000);
    const sceneSigOp = `op|${p.almacenId}|${p.nivelActivo}|${wPx}x${hPx}|sz${sizeKey}|b${this.enableBatching ? 1 : 0}|m${modoOcup}|m10${mostrarSubMalla10 ? 1 : 0}|zg${sigGrupos}|sp${sigPerm}|og${ocupSig.globalSig}|ov${ovSigOp}`;

    let clipSoloScrollFaltantes = false;

    if (!this.enableTiling) {
      this.canvasOpPintadoFirma = '';
      this.tilesPintadosOp.clear();
      this.ultimoCanvasOpRef = ctx.canvas;
      ctx.clearRect(0, 0, wPx, hPx);

      if (p.ghostActivo) {
        ctx.save();
        ctx.translate(padPx, padPx);
        p.drawGhost(ctx, this.enableCulling ? { minCol: visMinC, maxCol: visMaxC, minRow: visMinR, maxRow: visMaxR } : undefined);
        ctx.restore();
        drawCalls += 2;
      }

      this.tileManager.registrarMissExterno();
      const tb0 = typeof performance !== 'undefined' ? performance.now() : 0;
      if (!this.scratchNoCacheCanvas) {
        this.scratchNoCacheCanvas = document.createElement('canvas');
      }
      const off = this.scratchNoCacheCanvas;
      if (off.width !== wPx) off.width = wPx;
      if (off.height !== hPx) off.height = hPx;
      const bctx = off.getContext('2d');
      if (bctx) {
        bctx.clearRect(0, 0, wPx, hPx);
        bctx.save();
        bctx.translate(padPx, padPx);
        drawCalls += this.rasterizarRegionOperativa(
          bctx, p, topologia, modoOcup, mostrarSubMalla10, 0, cols - 1, 0, rows - 1, 0, 0, cols * size, rows * size,
        );
        bctx.restore();
        ctx.drawImage(off, 0, 0);
        drawCalls++;
      }
      rebuildDurationMs = Math.max(0, (typeof performance !== 'undefined' ? performance.now() : 0) - tb0);
      this.tileManager.registrarReconstruccion(rebuildDurationMs);
      visibleTilesCount = 1;
    } else if (totalPix <= CACHE_PANORAMA_MAX_PX) {
      this.canvasOpPintadoFirma = '';
      this.tilesPintadosOp.clear();
      this.ultimoCanvasOpRef = ctx.canvas;
      ctx.clearRect(0, 0, wPx, hPx);

      if (p.ghostActivo) {
        ctx.save();
        ctx.translate(padPx, padPx);
        p.drawGhost(ctx, this.enableCulling ? { minCol: visMinC, maxCol: visMaxC, minRow: visMinR, maxRow: visMaxR } : undefined);
        ctx.restore();
        drawCalls += 2;
      }

      const panoKey = `op|${p.almacenId}|${p.nivelActivo}|${wPx}x${hPx}|sz${Math.round(size * 100)}|b${this.enableBatching ? 1 : 0}|m${modoOcup}|m10${mostrarSubMalla10 ? 1 : 0}|z${sigGrupos}|p${sigPerm}|o${ocupSig.globalSig}`;
      let cachedCvs = this.obtenerPanoramaLru(this.cachePanoramaOpLru, panoKey);
      if (cachedCvs) {
        this.tileManager.registrarHitExterno();
      } else {
        this.tileManager.registrarMissExterno();
        const tb0 = typeof performance !== 'undefined' ? performance.now() : 0;
        const off = document.createElement('canvas');
        off.width = wPx;
        off.height = hPx;
        const bctx = off.getContext('2d');
        if (bctx) {
          bctx.clearRect(0, 0, wPx, hPx);
          bctx.save();
          bctx.translate(padPx, padPx);
          drawCalls += this.rasterizarRegionOperativa(
            bctx, p, topologia, modoOcup, mostrarSubMalla10, 0, cols - 1, 0, rows - 1, 0, 0, cols * size, rows * size,
          );
          bctx.restore();
          this.guardarPanoramaLru(this.cachePanoramaOpLru, panoKey, off);
          cachedCvs = off;
        }
        rebuildDurationMs = Math.max(0, (typeof performance !== 'undefined' ? performance.now() : 0) - tb0);
        this.tileManager.registrarReconstruccion(rebuildDurationMs);
      }
      if (cachedCvs) {
        ctx.drawImage(cachedCvs, 0, 0);
        drawCalls++;
      }
      visibleTilesCount = 1;
    } else {
      // RAMA B (> 1.1 MP): Mosaicos espaciales 32×32 + detección incremental de solo-scroll (0 subidas Skia en pan repetido)
      const numTilesX = Math.ceil(cols / TILE_MACRO_SIZE);
      const numTilesY = Math.ceil(rows / TILE_MACRO_SIZE);
      const minTx = this.enableCulling ? Math.max(0, Math.floor(visMinC / TILE_MACRO_SIZE)) : 0;
      const maxTx = this.enableCulling ? Math.min(numTilesX - 1, Math.floor(visMaxC / TILE_MACRO_SIZE)) : numTilesX - 1;
      const minTy = this.enableCulling ? Math.max(0, Math.floor(visMinR / TILE_MACRO_SIZE)) : 0;
      const maxTy = this.enableCulling ? Math.min(numTilesY - 1, Math.floor(visMaxR / TILE_MACRO_SIZE)) : numTilesY - 1;

      visibleTilesCount = Math.max(0, (maxTx - minTx + 1) * (maxTy - minTy + 1));
      const revTile = `${sizeKey}_b${this.enableBatching ? 1 : 0}_${modoOcup}_m10${mostrarSubMalla10 ? 1 : 0}`;
      const zKey = `${sigGrupos}_${sigPerm}`;

      const esSoloScroll =
        this.enableDirtyRendering &&
        ctx.canvas === this.ultimoCanvasOpRef &&
        sceneSigOp === this.canvasOpPintadoFirma &&
        this.tilesPintadosOp.size > 0;

      interface TileRef {
        tx: number;
        ty: number;
        c0: number;
        c1: number;
        r0: number;
        r1: number;
        ix0: number;
        iy0: number;
        tileW: number;
        tileH: number;
        tileKey: string;
      }

      const tilesVisibles: TileRef[] = [];
      const faltantes: TileRef[] = [];

      for (let ty = minTy; ty <= maxTy; ty++) {
        const r0 = ty * TILE_MACRO_SIZE;
        const r1 = Math.min(rows - 1, r0 + TILE_MACRO_SIZE - 1);
        const iy0 = Math.round(r0 * size);
        const iy1 = Math.round((r1 + 1) * size);
        const tileH = Math.max(1, iy1 - iy0);

        for (let tx = minTx; tx <= maxTx; tx++) {
          const c0 = tx * TILE_MACRO_SIZE;
          const c1 = Math.min(cols - 1, c0 + TILE_MACRO_SIZE - 1);
          const ix0 = Math.round(c0 * size);
          const ix1 = Math.round((c1 + 1) * size);
          const tileW = Math.max(1, ix1 - ix0);

          const tileKey = this.tileManager.generarClaveTile({
            escena: 'op',
            almacenId: p.almacenId,
            pisoId: p.nivelActivo,
            revision: revTile,
            lod: this.lod.getNivelActual(),
            tileX: tx,
            tileY: ty,
            versionOcupacion: ocupSig.porTile.get(`${tx}_${ty}`) || '0',
            versionZonas: zKey,
          });
          const tr: TileRef = { tx, ty, c0, c1, r0, r1, ix0, iy0, tileW, tileH, tileKey };
          tilesVisibles.push(tr);
          if (!esSoloScroll || this.tilesPintadosOp.get(`${tx}_${ty}`) !== tileKey) {
            faltantes.push(tr);
          }
        }
      }

      // En paneo puro donde todos los tiles visibles ya están pintados en el lienzo DOM, evitar tocar ctx (0 ms GPU/Skia)
      if (esSoloScroll && faltantes.length === 0) {
        for (const tv of tilesVisibles) {
          this.tileManager.obtenerTile(tv.tileKey);
        }
        this.lastTilesVisible = visibleTilesCount;
        this.lastRebuildDurationMs = 0;
        const durIdleScroll = Math.max(
          0.02,
          (typeof performance !== 'undefined' ? performance.now() : 0) - tStart,
        );
        this.scheduler.registrarFrameExterno(durIdleScroll);
        return this.registrarTelemetriaExterna(0, durIdleScroll, p.errAnclajePx);
      }

      if (esSoloScroll) {
        clipSoloScrollFaltantes = true;
        ctx.save();
        ctx.beginPath();
        for (const f of faltantes) {
          const fx = padPx + f.ix0;
          const fy = padPx + f.iy0;
          ctx.clearRect(fx, fy, f.tileW, f.tileH);
          ctx.rect(fx, fy, f.tileW, f.tileH);
        }
        ctx.clip();
      } else {
        this.ultimoCanvasOpRef = ctx.canvas;
        this.canvasOpPintadoFirma = sceneSigOp;
        this.tilesPintadosOp.clear();
        ctx.clearRect(0, 0, wPx, hPx);
      }

      if (p.ghostActivo) {
        ctx.save();
        ctx.translate(padPx, padPx);
        p.drawGhost(ctx, this.enableCulling ? { minCol: visMinC, maxCol: visMaxC, minRow: visMinR, maxRow: visMaxR } : undefined);
        ctx.restore();
        drawCalls += 2;
      }

      const listaPintar = esSoloScroll ? faltantes : tilesVisibles;
      for (const f of listaPintar) {
        const tileHit = this.tileManager.obtenerTile(f.tileKey);
        if (tileHit) {
          ctx.drawImage(tileHit.canvas, padPx + f.ix0, padPx + f.iy0);
          drawCalls++;
        } else {
          const tb0 = typeof performance !== 'undefined' ? performance.now() : 0;
          const { canvas: tc, ctx: bctx } = this.tileManager.adquirirCanvas(f.tileW, f.tileH);
          drawCalls += this.rasterizarRegionOperativa(
            bctx, p, topologia, modoOcup, mostrarSubMalla10, f.c0, f.c1, f.r0, f.r1, f.ix0, f.iy0, f.tileW, f.tileH,
          );
          this.tileManager.almacenarTile(f.tileKey, f.tx, f.ty, tc, bctx, {
            escena: 'op',
            almacenId: p.almacenId,
            pisoId: p.nivelActivo,
          });
          rebuildDurationMs += Math.max(0, (typeof performance !== 'undefined' ? performance.now() : 0) - tb0);
          ctx.drawImage(tc, padPx + f.ix0, padPx + f.iy0);
          drawCalls++;
        }
        this.tilesPintadosOp.set(`${f.tx}_${f.ty}`, f.tileKey);
      }
      if (rebuildDurationMs > 0) {
        this.tileManager.registrarReconstruccion(rebuildDurationMs);
      }
    }

    this.lastTilesVisible = visibleTilesCount;
    this.lastRebuildDurationMs = rebuildDurationMs;

    ctx.save();
    ctx.translate(padPx, padPx);
    ctx.save();
    p.traceClip(ctx);
    ctx.clip();

    // CAPA 5a: Modo disponibilidad con Viewport Culling
    const cCullMin = this.enableCulling ? Math.max(0, visMinC - 1) : 0;
    const cCullMax = this.enableCulling ? Math.min(cols - 1, visMaxC + 1) : cols - 1;
    const rCullMin = this.enableCulling ? Math.max(0, visMinR - 1) : 0;
    const rCullMax = this.enableCulling ? Math.min(rows - 1, visMaxR + 1) : rows - 1;

    if (p.modoMapaOp === 'disponibilidad') {
      ctx.fillStyle = 'rgba(16, 185, 129, 0.24)';
      for (const z of p.gruposNivelActual) {
        if (z.type !== 'estiba') continue;
        for (const ci of z.cells) {
          const r = Math.floor(ci / cols);
          const c = ci % cols;
          if (c < cCullMin || c > cCullMax || r < rCullMin || r > rCullMax) continue;
          const mask = p.mapaMascaraOcupacionNivel.get(ci) || 0;
          if (mask === 0) {
            ctx.fillRect(c * size + 0.4, r * size + 0.4, size - 0.8, size - 0.8);
            drawCalls++;
          } else if (mask < MASCARA_COMPLETA_25) {
            if (modoOcup === 'agregado_lod') {
              ctx.fillRect(c * size + 0.4, r * size + 0.4, size - 0.8, size - 0.8);
              drawCalls++;
            } else {
              for (let bitIdx = 0; bitIdx < 25; bitIdx++) {
                if ((mask & (1 << bitIdx)) !== 0) continue;
                const sr = Math.floor(bitIdx / 5);
                const sc = bitIdx % 5;
                ctx.fillRect(c * size + sc * microPx + 0.2, r * size + sr * microPx + 0.2, microPx - 0.4, microPx - 0.4);
                drawCalls++;
              }
            }
          }
        }
      }

      ctx.fillStyle = 'rgba(148, 163, 184, 0.22)';
      for (const z of p.gruposNivelActual) {
        if (z.type === 'estiba') continue;
        for (const ci of z.cells) {
          const r = Math.floor(ci / cols);
          const c = ci % cols;
          if (c < cCullMin || c > cCullMax || r < rCullMin || r > rCullMax) continue;
          ctx.fillRect(c * size + 0.4, r * size + 0.4, size - 0.8, size - 0.8);
          drawCalls++;
        }
      }

      for (const zMeta of p.metricasPisoZonas || []) {
        const mr = zMeta.mayorEspacioRectangularContinuo;
        if (mr && mr.cuadrantes > 0) {
          ctx.save();
          ctx.strokeStyle = '#059669';
          ctx.lineWidth = 2;
          ctx.setLineDash([5, 3]);
          ctx.strokeRect(
            mr.colInicio * size + 1.5,
            mr.filaInicio * size + 1.5,
            mr.columnas * size - 3,
            mr.filas * size - 3,
          );
          ctx.restore();
          drawCalls++;
        }
      }

      if (
        p.espacioCandidatoEnfocado &&
        (!p.espacioCandidatoEnfocado.nivelEdificioId ||
          String(p.espacioCandidatoEnfocado.nivelEdificioId) === String(p.nivelActivo) ||
          Number(p.espacioCandidatoEnfocado.pisoNumero) === Number(p.pisoNumeroActivo))
      ) {
        const cand = p.espacioCandidatoEnfocado;
        const cx = cand.colInicio * size;
        const cy = cand.filaInicio * size;
        const cw = cand.columnas * size;
        const ch = cand.filas * size;
        ctx.save();
        ctx.fillStyle = 'rgba(16, 185, 129, 0.44)';
        ctx.fillRect(cx + 1, cy + 1, Math.max(2, cw - 2), Math.max(2, ch - 2));
        ctx.strokeStyle = '#047857';
        ctx.lineWidth = 3.2;
        ctx.strokeRect(cx + 1.5, cy + 1.5, Math.max(2, cw - 3), Math.max(2, ch - 3));
        const tag = `${cand.anchoM}×${cand.largoM} m (${cand.superficieM2} m²)`;
        ctx.font = '700 11px Inter, system-ui, sans-serif';
        const tw = ctx.measureText(tag).width + 14;
        ctx.fillStyle = '#065f46';
        ctx.beginPath();
        ctx.roundRect(cx + cw / 2 - tw / 2, cy + ch / 2 - 11, tw, 22, 6);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(tag, cx + cw / 2, cy + ch / 2);
        ctx.restore();
        drawCalls += 4;
      }
    }

    // CAPA 5b: Selecciones activas (50 cm, rectángulo operativo, marcado 10 cm, salida parcial)
    if (p.celdasSeleccionadasOp.size > 0) {
      ctx.fillStyle = '#2467e9';
      ctx.strokeStyle = '#113d99';
      ctx.lineWidth = 1.6;
      for (const i of Array.from(p.celdasSeleccionadasOp)) {
        const r = Math.floor(i / cols);
        const c = i % cols;
        if (c < cCullMin || c > cCullMax || r < rCullMin || r > rCullMax) continue;
        const x = c * size;
        const y = r * size;
        ctx.fillRect(x + 0.3, y + 0.3, size - 0.6, size - 0.6);
        ctx.strokeRect(x + 1, y + 1, size - 2, size - 2);
        drawCalls += 2;
      }
    }

    if (p.rectSeleccionOp) {
      const rMin = Math.min(p.rectSeleccionOp.filaInicio, p.rectSeleccionOp.filaFin);
      const rMax = Math.max(p.rectSeleccionOp.filaInicio, p.rectSeleccionOp.filaFin);
      const cMin = Math.min(p.rectSeleccionOp.colInicio, p.rectSeleccionOp.colFin);
      const cMax = Math.max(p.rectSeleccionOp.colInicio, p.rectSeleccionOp.colFin);
      const rx = cMin * size;
      const ry = rMin * size;
      const rw = (cMax - cMin + 1) * size;
      const rh = (rMax - rMin + 1) * size;
      ctx.save();
      ctx.fillStyle = 'rgba(37, 99, 235, 0.16)';
      ctx.fillRect(rx, ry, rw, rh);
      ctx.strokeStyle = '#1d4ed8';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 3]);
      ctx.strokeRect(rx + 1, ry + 1, Math.max(1, rw - 2), Math.max(1, rh - 2));
      ctx.restore();
      drawCalls += 2;
    }

    if (p.selecciones10.size > 0 || p.previewValidacion10 !== null) {
      drawCalls += this.renderPrecision10cmOverlay(ctx, {
        cellSize50Px: size,
        padPx: 0,
        scrollLeft: sLeft,
        scrollTop: sTop,
        viewW: p.viewW,
        viewH: p.viewH,
        cols50: cols,
        rows50: rows,
        mostrarMicroGrid: false,
        selecciones10: p.selecciones10,
        previewValidacion: p.previewValidacion10,
      });
    }

    if (p.modoSalidaLienzoPrincipal && p.ingresoParaSalida) {
      for (const cd of p.ingresoParaSalida.cuadrantesDetalle || []) {
        const r = Number(cd.fila);
        const c = Number(cd.columna);
        const selItem = p.celdasSeleccionadasSalida.find(
          (sel) => Number(sel.fila) === r && Number(sel.columna) === c,
        );
        const maskLote = Number(cd.mascaraSubceldas ?? MASCARA_COMPLETA_25);
        const maskSel = p.esSalidaTotal ? maskLote : Number(selItem?.mascaraSubceldas ?? (selItem ? maskLote : 0));

        if ((maskLote & MASCARA_COMPLETA_25) === MASCARA_COMPLETA_25 && (maskSel === 0 || maskSel === maskLote)) {
          const x = c * size;
          const y = r * size;
          const marcada = p.esSalidaTotal || Boolean(selItem);
          ctx.fillStyle = marcada ? '#2563eb' : '#ea580c';
          ctx.fillRect(x + 0.6, y + 0.6, size - 1.2, size - 1.2);
          ctx.strokeStyle = marcada ? '#1d4ed8' : '#c2410c';
          ctx.lineWidth = 3;
          ctx.strokeRect(x + 1.2, y + 1.2, size - 2.4, size - 2.4);
          drawCalls += 2;
        } else {
          for (let bitIdx = 0; bitIdx < 25; bitIdx++) {
            const bit = 1 << bitIdx;
            if ((maskLote & bit) === 0) continue;
            const sr = Math.floor(bitIdx / 5);
            const sc = bitIdx % 5;
            const mx = c * size + sc * microPx;
            const my = r * size + sr * microPx;
            const marcada = (maskSel & bit) !== 0;
            ctx.fillStyle = marcada ? '#2563eb' : '#ea580c';
            ctx.fillRect(mx + 0.3, my + 0.3, Math.max(1.5, microPx - 0.6), Math.max(1.5, microPx - 0.6));
            drawCalls++;
          }
        }
      }
    }

    // CAPA 6: Localización temporal GPS (#2563eb / #1d4ed8) y foco de zona
    if (p.datosBalizaGps?.zona) {
      ctx.fillStyle = 'rgba(37, 99, 235, 0.12)';
      for (const ci of p.datosBalizaGps.zona.cells) {
        if ((p.mapaMascaraOcupacionNivel.get(ci) || 0) > 0) continue;
        const r = Math.floor(ci / cols);
        const c = ci % cols;
        if (c < cCullMin || c > cCullMax || r < rCullMin || r > rCullMax) continue;
        ctx.fillRect(c * size + 0.3, r * size + 0.3, size - 0.6, size - 0.6);
        drawCalls++;
      }
    }

    if (p.datosBalizaGps && p.datosBalizaGps.coords.length > 0) {
      for (const coord of p.datosBalizaGps.coords) {
        const mask = Number(coord.mascaraSubceldas ?? MASCARA_COMPLETA_25);
        const esCompleta = (mask & MASCARA_COMPLETA_25) === MASCARA_COMPLETA_25;
        if (esCompleta) {
          const x = coord.columna * size;
          const y = coord.fila * size;
          if (p.datosBalizaGps.esHistorico) {
            ctx.fillStyle = 'rgba(59, 130, 246, 0.22)';
            ctx.fillRect(x + 0.6, y + 0.6, size - 1.2, size - 1.2);
            ctx.save();
            ctx.strokeStyle = '#1d4ed8';
            ctx.lineWidth = 2;
            ctx.setLineDash([4, 3]);
            ctx.strokeRect(x + 1.5, y + 1.5, size - 3, size - 3);
            ctx.restore();
          } else {
            ctx.fillStyle = '#2563eb';
            ctx.fillRect(x + 0.6, y + 0.6, size - 1.2, size - 1.2);
            ctx.strokeStyle = '#1e3a8a';
            ctx.lineWidth = 2.5;
            ctx.strokeRect(x + 1.2, y + 1.2, size - 2.4, size - 2.4);
          }
          drawCalls += 2;
        } else {
          for (let bitIdx = 0; bitIdx < 25; bitIdx++) {
            if ((mask & (1 << bitIdx)) === 0) continue;
            const sr = Math.floor(bitIdx / 5);
            const sc = bitIdx % 5;
            const mx = coord.columna * size + sc * microPx;
            const my = coord.fila * size + sr * microPx;
            ctx.fillStyle = p.datosBalizaGps.esHistorico ? 'rgba(59, 130, 246, 0.35)' : '#2563eb';
            ctx.fillRect(mx + 0.3, my + 0.3, Math.max(1.5, microPx - 0.6), Math.max(1.5, microPx - 0.6));
            ctx.strokeStyle = '#1e3a8a';
            ctx.lineWidth = 1.2;
            ctx.strokeRect(mx + 0.3, my + 0.3, Math.max(1.5, microPx - 0.6), Math.max(1.5, microPx - 0.6));
            drawCalls += 2;
          }
        }
      }
    }

    const zonaEnfocadaBorderId = p.zonaEnfocadaTemporal ?? p.datosBalizaGps?.zona?.id ?? null;
    if (zonaEnfocadaBorderId) {
      const zObj = p.gruposNivelActual.find((z) => z.id === zonaEnfocadaBorderId);
      if (zObj) {
        ctx.strokeStyle = '#1d4ed8';
        ctx.lineWidth = 4;
        ctx.beginPath();
        for (const i of zObj.cells) {
          const r = Math.floor(i / cols);
          const c = i % cols;
          const x = c * size;
          const y = r * size;
          if (!r || p.mapeoGruposPorCelda[i - cols]?.id !== zObj.id) {
            ctx.moveTo(x, y + 1);
            ctx.lineTo(x + size, y + 1);
          }
          if (c === cols - 1 || p.mapeoGruposPorCelda[i + 1]?.id !== zObj.id) {
            ctx.moveTo(x + size - 1, y);
            ctx.lineTo(x + size - 1, y + size);
          }
          if (r === rows - 1 || p.mapeoGruposPorCelda[i + cols]?.id !== zObj.id) {
            ctx.moveTo(x, y + size - 1);
            ctx.lineTo(x + size, y + size - 1);
          }
          if (!c || p.mapeoGruposPorCelda[i - 1]?.id !== zObj.id) {
            ctx.moveTo(x + 1, y);
            ctx.lineTo(x + 1, y + size);
          }
        }
        ctx.stroke();
        drawCalls++;
      }
    }

    // CAPA 7: Etiquetas compartidas anticolisión y herramienta de medición CAD solo lectura
    if (p.modoMapaOp === 'mediciones' && p.medicionOp) {
      p.drawMeasureRect(ctx);
      drawCalls += 3;
    }
    p.drawZoneLabels(ctx, zonaEnfocadaBorderId);
    drawCalls += Math.max(1, Math.min(24, p.gruposNivelActual.length));

    ctx.restore();

    // CAPA 8: Perímetro exterior negro #14243c con sombra nítida
    p.drawOutline(ctx);
    drawCalls++;
    ctx.restore();
    if (clipSoloScrollFaltantes) {
      ctx.restore();
    }

    const duracionMs = Math.max(
      0.05,
      (typeof performance !== 'undefined' ? performance.now() : 0) - tStart,
    );
    this.scheduler.registrarFrameExterno(duracionMs);
    return this.registrarTelemetriaExterna(drawCalls, duracionMs, p.errAnclajePx);
  }

  /**
   * Rasteriza una región de celdas `[c0..c1] x [r0..r1]` para el Diseñador CAD (#floorCanvas).
   */
  private rasterizarRegionCad(
    bctx: CanvasRenderingContext2D,
    p: ParamsEscenaCadM03,
    topologia: TopologiaPiso,
    c0: number,
    c1: number,
    r0: number,
    r1: number,
    oxPx: number,
    oyPx: number,
    regW: number,
    regH: number,
  ): number {
    let calls = 0;
    const { sz, cols, rows, palette } = p;
    const hc0 = Math.max(0, c0 - 1);
    const hc1 = Math.min(cols - 1, c1 + 1);
    const hr0 = Math.max(0, r0 - 1);
    const hr1 = Math.min(rows - 1, r1 + 1);

    bctx.save();
    bctx.translate(-oxPx, -oyPx);
    bctx.save();
    p.traceClip(bctx);
    bctx.clip();

    bctx.fillStyle = 'rgba(250,252,255,.66)';
    bctx.fillRect(oxPx, oyPx, regW, regH);
    calls++;

    // HAL-085: pre-mapear zonas con máscara submétrica 10×10 cm en Diseñador CAD
    const zonasSubceldasCad = new Map<number, Array<{ mask: number; fill: string }>>();
    for (const gz of p.gruposNivelActual) {
      if (p.capasOcultas.has(gz.id) || !gz.subceldasPorCelda) continue;
      const fillZ = palette[gz.type]?.light || '#eaf0fa';
      for (const k of Object.keys(gz.subceldasPorCelda)) {
        const ci = Number(k);
        const r = Math.floor(ci / cols);
        const c = ci % cols;
        if (c < hc0 || c > hc1 || r < hr0 || r > hr1) continue;
        const m = Number(gz.subceldasPorCelda[k]) & MASCARA_COMPLETA_25;
        if (m === 0 || m === MASCARA_COMPLETA_25) continue;
        let arr = zonasSubceldasCad.get(ci);
        if (!arr) {
          arr = [];
          zonasSubceldasCad.set(ci, arr);
        }
        arr.push({ mask: m, fill: fillZ });
      }
    }

    for (let r = hr0; r <= hr1; r++) {
      const rowOffset = r * cols;
      let currentFill: string | null = null;
      let runStartCol = -1;
      let runLength = 0;

      const flushRun = () => {
        if (currentFill !== null && runLength > 0) {
          bctx.fillStyle = currentFill;
          bctx.fillRect(runStartCol * sz + 0.4, r * sz + 0.4, runLength * sz - 0.8, sz - 0.8);
          calls++;
        }
      };

      for (let c = hc0; c <= hc1; c++) {
        const idx = rowOffset + c;
        const g = p.mapeoGruposPorCelda[idx];
        const hide = g && p.capasOcultas.has(g.id);
        const permitido = p.celdasPermitidasNivel[idx] === 1;
        const tieneSubZonas = zonasSubceldasCad.has(idx);
        let fill: string | null = null;

        if (!permitido && !tieneSubZonas) {
          fill = 'rgba(245,248,255,.08)';
        } else if (!tieneSubZonas && g && !hide) {
          fill = palette[g.type]?.light || '#eaf0fa';
        }

        if (this.enableBatching) {
          if (fill === currentFill) {
            runLength++;
          } else {
            flushRun();
            currentFill = fill;
            runStartCol = c;
            runLength = 1;
          }
        } else if (fill !== null) {
          bctx.fillStyle = fill;
          bctx.fillRect(c * sz + 0.4, r * sz + 0.4, sz - 0.8, sz - 0.8);
          calls++;
        }
      }
      if (this.enableBatching) {
        flushRun();
      }
    }

    if (zonasSubceldasCad.size > 0) {
      const microPx = sz / 5;
      for (const [ci, entries] of zonasSubceldasCad.entries()) {
        const r = Math.floor(ci / cols);
        const c = ci % cols;
        const bx = c * sz;
        const by = r * sz;
        for (const ent of entries) {
          bctx.fillStyle = ent.fill;
          for (let sr = 0; sr < 5; sr++) {
            let run = 0;
            let scStart = -1;
            for (let sc = 0; sc < 5; sc++) {
              const on = (ent.mask & (1 << (sr * 5 + sc))) !== 0;
              if (on) {
                if (run === 0) scStart = sc;
                run++;
              } else if (run > 0) {
                bctx.fillRect(bx + scStart * microPx, by + sr * microPx, run * microPx, microPx);
                calls++;
                run = 0;
              }
            }
            if (run > 0) {
              bctx.fillRect(bx + scStart * microPx, by + sr * microPx, run * microPx, microPx);
              calls++;
            }
          }
        }
      }
    }

    bctx.strokeStyle = '#dde6f4';
    bctx.lineWidth = 0.7;
    bctx.beginPath();
    const stepGridCad = sz < 4 ? 10 : sz < 7 ? 2 : 1;
    const gridMinC = Math.max(0, Math.floor(hc0 / stepGridCad) * stepGridCad);
    const gridMaxC = Math.min(cols, Math.ceil((hc1 + 1) / stepGridCad) * stepGridCad);
    const gridMinR = Math.max(0, Math.floor(hr0 / stepGridCad) * stepGridCad);
    const gridMaxR = Math.min(rows, Math.ceil((hr1 + 1) / stepGridCad) * stepGridCad);
    const gXStart = gridMinC * sz;
    const gXEnd = gridMaxC * sz;
    const gYStart = gridMinR * sz;
    const gYEnd = gridMaxR * sz;

    for (let c = gridMinC; c <= gridMaxC; c += stepGridCad) {
      const gx = c * sz;
      bctx.moveTo(gx, gYStart);
      bctx.lineTo(gx, gYEnd);
    }
    for (let r = gridMinR; r <= gridMaxR; r += stepGridCad) {
      const gy = r * sz;
      bctx.moveTo(gXStart, gy);
      bctx.lineTo(gXEnd, gy);
    }
    bctx.stroke();
    calls++;

    bctx.lineWidth = 2.5;
    for (const [colorHex, segs] of topologia.segmentosPorColor.entries()) {
      const p2d = new Path2D();
      let anySeg = false;
      for (let k = 0; k < segs.length; k += 8) {
        const sc0 = segs[k];
        const sr0 = segs[k + 1];
        const sc1 = segs[k + 2];
        const sr1 = segs[k + 3];
        if (sc1 < hc0 || sc0 > hc1 + 1 || sr1 < hr0 || sr0 > hr1 + 1) continue;
        p2d.moveTo(sc0 * sz + segs[k + 4], sr0 * sz + segs[k + 5]);
        p2d.lineTo(sc1 * sz + segs[k + 6], sr1 * sz + segs[k + 7]);
        anySeg = true;
      }
      if (anySeg) {
        bctx.strokeStyle = colorHex;
        bctx.stroke(p2d);
        calls++;
      }
    }

    // HAL-087: Retirado strokeRect discontinuo redundante/desplazado en CAD (misma causa raíz que CAPA 4c).

    bctx.restore();
    bctx.restore();
    return calls;
  }

  /**
   * Renderizador unificado de 8 capas para el Diseñador CAD (#floorCanvas).
   */
  renderEscenaCadM03(ctx: CanvasRenderingContext2D, p: ParamsEscenaCadM03): MetricTelemetryV11 {
    const tStart = typeof performance !== 'undefined' ? performance.now() : 0;
    let drawCalls = 0;
    let rebuildDurationMs = 0;
    let visibleTilesCount = 1;

    const { sz, cols, rows, total, wPx, hPx } = p;
    this.lod.determinarLod(sz / 16);
    this.lastOccLodMode = this.lod.modoOcupacionVisual(sz);

    const sigGrupos = this.firmarGruposNivel(p.gruposNivelActual);
    const sigPerm = this.firmarUint8(p.celdasPermitidasNivel);
    const sigOcultas = this.firmarCapasOcultas(p.capasOcultas);
    const topologia = this.obtenerTopologiaPiso(
      'cad',
      p.almacenId,
      p.nivelActivo,
      cols,
      rows,
      total,
      sigGrupos,
      sigPerm,
      sigOcultas,
      p.mapeoGruposPorCelda,
      p.gruposNivelActual,
      p.palette,
      p.capasOcultas,
    );

    const sLeft = Math.max(0, p.scrollLeft || 0);
    const sTop = Math.max(0, p.scrollTop || 0);
    const viewW = p.viewW && p.viewW > 0 ? p.viewW : wPx;
    const viewH = p.viewH && p.viewH > 0 ? p.viewH : hPx;
    const visMinC = Math.max(0, Math.floor(sLeft / sz));
    const visMaxC = Math.min(cols - 1, Math.ceil((sLeft + viewW) / sz));
    const visMinR = Math.max(0, Math.floor(sTop / sz));
    const visMaxR = Math.min(rows - 1, Math.ceil((sTop + viewH) / sz));

    ctx.clearRect(0, 0, wPx, hPx);

    if (p.ghostActivo) {
      p.drawGhost(ctx, this.enableCulling ? { minCol: visMinC, maxCol: visMaxC, minRow: visMinR, maxRow: visMaxR } : undefined);
      drawCalls += 2;
    }

    const totalPix = wPx * hPx;
    if (!this.enableTiling) {
      this.tileManager.registrarMissExterno();
      const tb0 = typeof performance !== 'undefined' ? performance.now() : 0;
      if (!this.scratchNoCacheCanvas) {
        this.scratchNoCacheCanvas = document.createElement('canvas');
      }
      const off = this.scratchNoCacheCanvas;
      if (off.width !== wPx) off.width = wPx;
      if (off.height !== hPx) off.height = hPx;
      const bctx = off.getContext('2d');
      if (bctx) {
        bctx.clearRect(0, 0, wPx, hPx);
        drawCalls += this.rasterizarRegionCad(
          bctx, p, topologia, 0, cols - 1, 0, rows - 1, 0, 0, wPx, hPx,
        );
        ctx.drawImage(off, 0, 0);
        drawCalls++;
      }
      rebuildDurationMs = Math.max(0, (typeof performance !== 'undefined' ? performance.now() : 0) - tb0);
      this.tileManager.registrarReconstruccion(rebuildDurationMs);
      visibleTilesCount = 1;
    } else if (totalPix <= CACHE_PANORAMA_MAX_PX) {
      const panoKey = `cad|${p.almacenId}|${p.nivelActivo}|${wPx}x${hPx}|sz${Math.round(sz * 100)}|b${this.enableBatching ? 1 : 0}|z${sigGrupos}|p${sigPerm}|c${sigOcultas}`;
      let cachedCvs = this.obtenerPanoramaLru(this.cachePanoramaCadLru, panoKey);
      if (cachedCvs) {
        this.tileManager.registrarHitExterno();
      } else {
        this.tileManager.registrarMissExterno();
        const tb0 = typeof performance !== 'undefined' ? performance.now() : 0;
        const off = document.createElement('canvas');
        off.width = wPx;
        off.height = hPx;
        const bctx = off.getContext('2d');
        if (bctx) {
          bctx.clearRect(0, 0, wPx, hPx);
          drawCalls += this.rasterizarRegionCad(
            bctx, p, topologia, 0, cols - 1, 0, rows - 1, 0, 0, wPx, hPx,
          );
          this.guardarPanoramaLru(this.cachePanoramaCadLru, panoKey, off);
          cachedCvs = off;
        }
        rebuildDurationMs = Math.max(0, (typeof performance !== 'undefined' ? performance.now() : 0) - tb0);
        this.tileManager.registrarReconstruccion(rebuildDurationMs);
      }
      if (cachedCvs) {
        ctx.drawImage(cachedCvs, 0, 0);
        drawCalls++;
      }
      visibleTilesCount = 1;
    } else {
      const numTilesX = Math.ceil(cols / TILE_MACRO_SIZE);
      const numTilesY = Math.ceil(rows / TILE_MACRO_SIZE);
      const minTx = this.enableCulling ? Math.max(0, Math.floor(visMinC / TILE_MACRO_SIZE)) : 0;
      const maxTx = this.enableCulling ? Math.min(numTilesX - 1, Math.floor(visMaxC / TILE_MACRO_SIZE)) : numTilesX - 1;
      const minTy = this.enableCulling ? Math.max(0, Math.floor(visMinR / TILE_MACRO_SIZE)) : 0;
      const maxTy = this.enableCulling ? Math.min(numTilesY - 1, Math.floor(visMaxR / TILE_MACRO_SIZE)) : numTilesY - 1;

      visibleTilesCount = Math.max(0, (maxTx - minTx + 1) * (maxTy - minTy + 1));
      const szKey = Math.round(sz * 1000);
      const revTile = `${szKey}_b${this.enableBatching ? 1 : 0}_c${sigOcultas}`;
      const zKey = `${sigGrupos}_${sigPerm}`;

      for (let ty = minTy; ty <= maxTy; ty++) {
        const r0 = ty * TILE_MACRO_SIZE;
        const r1 = Math.min(rows - 1, r0 + TILE_MACRO_SIZE - 1);
        const iy0 = Math.round(r0 * sz);
        const iy1 = Math.round((r1 + 1) * sz);
        const tileH = Math.max(1, iy1 - iy0);

        for (let tx = minTx; tx <= maxTx; tx++) {
          const c0 = tx * TILE_MACRO_SIZE;
          const c1 = Math.min(cols - 1, c0 + TILE_MACRO_SIZE - 1);
          const ix0 = Math.round(c0 * sz);
          const ix1 = Math.round((c1 + 1) * sz);
          const tileW = Math.max(1, ix1 - ix0);

          const tileKey = this.tileManager.generarClaveTile({
            escena: 'cad',
            almacenId: p.almacenId,
            pisoId: p.nivelActivo,
            revision: revTile,
            lod: this.lod.getNivelActual(),
            tileX: tx,
            tileY: ty,
            versionOcupacion: '0',
            versionZonas: zKey,
          });

          const tileHit = this.tileManager.obtenerTile(tileKey);
          if (tileHit) {
            ctx.drawImage(tileHit.canvas, ix0, iy0);
            drawCalls++;
          } else {
            const tb0 = typeof performance !== 'undefined' ? performance.now() : 0;
            const { canvas: tc, ctx: bctx } = this.tileManager.adquirirCanvas(tileW, tileH);
            drawCalls += this.rasterizarRegionCad(
              bctx, p, topologia, c0, c1, r0, r1, ix0, iy0, tileW, tileH,
            );
            this.tileManager.almacenarTile(tileKey, tx, ty, tc, bctx, {
              escena: 'cad',
              almacenId: p.almacenId,
              pisoId: p.nivelActivo,
            });
            rebuildDurationMs += Math.max(0, (typeof performance !== 'undefined' ? performance.now() : 0) - tb0);
            ctx.drawImage(tc, ix0, iy0);
            drawCalls++;
          }
        }
      }
      if (rebuildDurationMs > 0) {
        this.tileManager.registrarReconstruccion(rebuildDurationMs);
      }
    }

    this.lastTilesVisible = visibleTilesCount;
    this.lastRebuildDurationMs = rebuildDurationMs;

    ctx.save();
    p.traceClip(ctx);
    ctx.clip();

    p.drawZoneLabels(ctx);
    drawCalls += Math.max(1, Math.min(24, p.gruposNivelActual.length));

    const cCullMin = this.enableCulling ? Math.max(0, visMinC - 1) : 0;
    const cCullMax = this.enableCulling ? Math.min(cols - 1, visMaxC + 1) : cols - 1;
    const rCullMin = this.enableCulling ? Math.max(0, visMinR - 1) : 0;
    const rCullMax = this.enableCulling ? Math.min(rows - 1, visMaxR + 1) : rows - 1;

    if (p.grupoActivoId) {
      const g = p.gruposNivelActual.find((x) => x.id === p.grupoActivoId);
      if (g && !p.capasOcultas.has(g.id)) {
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = '#19263b';
        ctx.setLineDash([5, 4]);
        for (const ci of g.cells) {
          const r = Math.floor(ci / cols);
          const c = ci % cols;
          if (c < cCullMin || c > cCullMax || r < rCullMin || r > rCullMax) continue;
          ctx.strokeRect(c * sz + 3, r * sz + 3, sz - 6, sz - 6);
          drawCalls++;
        }
        ctx.setLineDash([]);
      }
    }

    p.celdasSeleccionadasCad.forEach((i) => {
      const r = Math.floor(i / cols);
      const c = i % cols;
      if (c < cCullMin || c > cCullMax || r < rCullMin || r > rCullMax) return;
      const x = c * sz;
      const y = r * sz;
      ctx.fillStyle = 'rgba(39,101,232,.24)';
      ctx.fillRect(x + 2, y + 2, sz - 4, sz - 4);
      ctx.strokeStyle = '#234fbc';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 2, y + 2, sz - 4, sz - 4);
      drawCalls += 2;
    });

    if (p.medicionCad) {
      p.drawMeasureRect(ctx);
      drawCalls += 3;
    }

    ctx.restore();
    p.drawOutline(ctx);
    drawCalls++;

    const duracionMs = Math.max(
      0.05,
      (typeof performance !== 'undefined' ? performance.now() : 0) - tStart,
    );
    this.scheduler.registrarFrameExterno(duracionMs);
    return this.registrarTelemetriaExterna(drawCalls, duracionMs);
  }

  /**
   * Renderizado standalone (tests unitarios o vista directa de zonas)
   */
  render(ctx: CanvasRenderingContext2D) {
    const tStart = performance.now();
    let drawCalls = 0;

    const { viewportW, viewportH, scale, panX, panY, dpr } = this.viewport;
    const lodConfig = this.lod.determinarLod(scale / 32);

    ctx.clearRect(0, 0, viewportW, viewportH);
    ctx.save();

    const almPixelW = this.geometria.anchoMetros * scale;
    const almPixelH = this.geometria.largoMetros * scale;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(panX, panY, almPixelW, almPixelH);
    ctx.strokeStyle = '#14243c';
    ctx.lineWidth = Math.max(1, 2 * dpr);
    ctx.strokeRect(panX, panY, almPixelW, almPixelH);
    drawCalls += 2;

    for (const z of this.zonas) {
      const zX = panX + z.colInicio * 0.5 * scale;
      const zY = panY + z.rowInicio * 0.5 * scale;
      const zW = (z.colFin - z.colInicio + 1) * 0.5 * scale;
      const zH = (z.rowFin - z.rowInicio + 1) * 0.5 * scale;

      ctx.fillStyle = z.color || '#dbe7ff';
      ctx.fillRect(zX, zY, zW, zH);
      ctx.strokeStyle = z.strokeColor || '#2b68eb';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(zX, zY, zW, zH);
      drawCalls += 2;
    }

    const microcellPx = scale * 0.1;
    const culling = this.geometria.obtenerRangoVisibleMicroceldas(this.viewport);

    ctx.strokeStyle = lodConfig.colorHex;
    ctx.lineWidth = 0.65;
    if (lodConfig.estiloLinea === 'punteada') {
      ctx.setLineDash([2, 2]);
    } else {
      ctx.setLineDash([]);
    }

    if (culling.maxCol10 >= culling.minCol10 && culling.maxRow10 >= culling.minRow10) {
      ctx.beginPath();
      const step = lodConfig.pasoCeldas10cm;
      const startCol = Math.floor(culling.minCol10 / step) * step;
      for (let c = startCol; c <= culling.maxCol10; c += step) {
        const x = panX + c * microcellPx;
        ctx.moveTo(x, panY + culling.minRow10 * microcellPx);
        ctx.lineTo(x, panY + (culling.maxRow10 + 1) * microcellPx);
      }
      const startRow = Math.floor(culling.minRow10 / step) * step;
      for (let r = startRow; r <= culling.maxRow10; r += step) {
        const y = panY + r * microcellPx;
        ctx.moveTo(panX + culling.minCol10 * microcellPx, y);
        ctx.lineTo(panX + (culling.maxCol10 + 1) * microcellPx, y);
      }
      ctx.stroke();
      drawCalls++;
    }
    ctx.setLineDash([]);

    let instrucciones: InstruccionDibujoRect[] = [];
    if (this.enableBatching && culling.maxCol10 >= culling.minCol10 && culling.maxRow10 >= culling.minRow10) {
      instrucciones = this.batching.generarInstrucciones2D(
        microcellPx,
        panX,
        panY,
        culling.minCol10,
        culling.maxCol10,
        culling.minRow10,
        culling.maxRow10,
      );
    }

    for (const inst of instrucciones) {
      ctx.fillStyle = inst.fillStyle;
      ctx.fillRect(inst.x, inst.y, inst.w, inst.h);
      drawCalls++;
    }

    if (this.seleccionados.size > 0) {
      ctx.fillStyle = 'rgba(37, 99, 235, 0.42)';
      ctx.strokeStyle = '#1d4ed8';
      ctx.lineWidth = 1.5;
      for (const idx of Array.from(this.seleccionados)) {
        const col10 = idx % this.geometria.cols10;
        const row10 = Math.floor(idx / this.geometria.cols10);
        if (
          col10 >= culling.minCol10 &&
          col10 <= culling.maxCol10 &&
          row10 >= culling.minRow10 &&
          row10 <= culling.maxRow10
        ) {
          const sX = panX + col10 * microcellPx;
          const sY = panY + row10 * microcellPx;
          ctx.fillRect(sX, sY, microcellPx, microcellPx);
          ctx.strokeRect(sX, sY, microcellPx, microcellPx);
          drawCalls += 2;
        }
      }
    }

    ctx.restore();

    const tEnd = performance.now();
    this.lastRenderDurationMs = Math.max(0.05, tEnd - tStart);
    this.lastDrawCalls = drawCalls;
    this.scheduler.registrarFrameExterno(this.lastRenderDurationMs);
  }

  /**
   * HAL-077 / HAL-078: Renderiza la capa de precisión de 10 cm (selecciones submétricas confirmadas y preview atómico 1×1..5×5).
   */
  renderPrecision10cmOverlay(
    ctx: CanvasRenderingContext2D,
    params: {
      cellSize50Px: number;
      padPx: number;
      scrollLeft: number;
      scrollTop: number;
      viewW: number;
      viewH: number;
      cols50: number;
      rows50: number;
      mostrarMicroGrid: boolean;
      selecciones10: Set<number>;
      previewValidacion: ResultadoValidacionBloque10cm | null;
    },
  ): number {
    let calls = 0;
    const microPx = params.cellSize50Px / 5;
    if (microPx <= 0.5) return calls;

    const cols10 = params.cols50 * 5;
    const rows10 = params.rows50 * 5;

    const minC10 = Math.max(0, Math.floor((params.scrollLeft - params.padPx) / microPx) - 1);
    const maxC10 = Math.min(cols10 - 1, Math.ceil((params.scrollLeft + params.viewW - params.padPx) / microPx) + 1);
    const minR10 = Math.max(0, Math.floor((params.scrollTop - params.padPx) / microPx) - 1);
    const maxR10 = Math.min(rows10 - 1, Math.ceil((params.scrollTop + params.viewH - params.padPx) / microPx) + 1);

    if (params.mostrarMicroGrid && microPx >= 2.8 && maxC10 >= minC10 && maxR10 >= minR10) {
      ctx.save();
      ctx.strokeStyle = 'rgba(100, 116, 139, 0.16)';
      ctx.lineWidth = 0.45;
      ctx.setLineDash([2, 2]);
      ctx.beginPath();
      const xStart = minC10 * microPx;
      const xEnd = (maxC10 + 1) * microPx;
      const yStart = minR10 * microPx;
      const yEnd = (maxR10 + 1) * microPx;
      for (let c = minC10; c <= maxC10 + 1; c++) {
        if (c % 5 === 0) continue;
        const gx = c * microPx;
        ctx.moveTo(gx, yStart);
        ctx.lineTo(gx, yEnd);
      }
      for (let r = minR10; r <= maxR10 + 1; r++) {
        if (r % 5 === 0) continue;
        const gy = r * microPx;
        ctx.moveTo(xStart, gy);
        ctx.lineTo(xEnd, gy);
      }
      ctx.stroke();
      ctx.restore();
      calls++;
    }

    if (params.selecciones10.size > 0) {
      ctx.save();
      ctx.fillStyle = 'rgba(37, 99, 235, 0.44)';
      ctx.strokeStyle = '#1d4ed8';
      ctx.lineWidth = 1;
      for (const idx10 of Array.from(params.selecciones10)) {
        const c10 = idx10 % cols10;
        const r10 = Math.floor(idx10 / cols10);
        if (c10 < minC10 || c10 > maxC10 || r10 < minR10 || r10 > maxR10) continue;
        const px = c10 * microPx;
        const py = r10 * microPx;
        ctx.fillRect(px + 0.3, py + 0.3, Math.max(1, microPx - 0.6), Math.max(1, microPx - 0.6));
        if (microPx >= 4) {
          ctx.strokeRect(px + 0.4, py + 0.4, Math.max(1, microPx - 0.8), Math.max(1, microPx - 0.8));
          calls += 2;
        } else {
          calls++;
        }
      }
      ctx.restore();
    }

    const pv = params.previewValidacion;
    if (pv) {
      const { bloque, valido, indicesConflicto } = pv;
      const bx = bloque.col10Inicio * microPx;
      const by = bloque.row10Inicio * microPx;
      const bw = bloque.anchoMicro * microPx;
      const bh = bloque.largoMicro * microPx;

      ctx.save();
      if (valido) {
        ctx.fillStyle = 'rgba(16, 185, 129, 0.36)';
        ctx.fillRect(bx, by, bw, bh);
        ctx.strokeStyle = '#047857';
        ctx.lineWidth = 2;
        ctx.strokeRect(bx + 0.5, by + 0.5, Math.max(1, bw - 1), Math.max(1, bh - 1));
        calls += 2;
      } else {
        for (let dr = 0; dr < bloque.largoMicro; dr++) {
          for (let dc = 0; dc < bloque.anchoMicro; dc++) {
            const c10 = bloque.col10Inicio + dc;
            const r10 = bloque.row10Inicio + dr;
            const idxCheck =
              c10 >= 0 && c10 < cols10 && r10 >= 0 && r10 < rows10
                ? r10 * cols10 + c10
                : -(dr * bloque.anchoMicro + dc + 1);
            const esConflicto = indicesConflicto.has(idxCheck);
            const cx = c10 * microPx;
            const cy = r10 * microPx;
            ctx.fillStyle = esConflicto ? 'rgba(220, 38, 38, 0.52)' : 'rgba(245, 158, 11, 0.25)';
            ctx.fillRect(cx + 0.3, cy + 0.3, Math.max(1, microPx - 0.6), Math.max(1, microPx - 0.6));
            if (esConflicto) {
              ctx.strokeStyle = '#991b1b';
              ctx.lineWidth = 1.2;
              ctx.beginPath();
              ctx.moveTo(cx + 1, cy + 1);
              ctx.lineTo(cx + microPx - 1, cy + microPx - 1);
              ctx.stroke();
              calls++;
            }
            calls++;
          }
        }
        ctx.strokeStyle = '#dc2626';
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 3]);
        ctx.strokeRect(bx, by, bw, bh);
        calls++;
      }

      const tag = valido
        ? `${bloque.tamano.etiqueta} (${bloque.tamano.anchoCm}×${bloque.tamano.largoCm} cm · ${bloque.areaM2.toFixed(2)} m²)`
        : `✕ ${bloque.tamano.etiqueta} Conflicto`;
      ctx.font = '700 10.5px Inter, system-ui, sans-serif';
      const tw = ctx.measureText(tag).width + 10;
      const lx = Math.max(4, bx);
      const ly = by > 24 ? by - 20 : by + bh + 4;
      ctx.setLineDash([]);
      ctx.fillStyle = valido ? '#065f46' : '#991b1b';
      ctx.fillRect(lx, ly, tw, 16);
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(tag, lx + 5, ly + 8);
      ctx.restore();
      calls += 2;
    }

    return calls;
  }

  registrarTelemetriaExterna(drawCalls: number, frameTimeMs: number, errorAnclajePx?: number): MetricTelemetryV11 {
    this.lastDrawCalls = drawCalls;
    this.lastRenderDurationMs = frameTimeMs;
    if (errorAnclajePx !== undefined) {
      this.lastAnchorErrorPx = errorAnclajePx;
    }
    return this.getTelemetry();
  }

  getTelemetry(): MetricTelemetryV11 {
    const sched = this.scheduler.getMetrics();
    const culling = this.geometria.obtenerRangoVisibleMicroceldas(this.viewport);
    const tileMetrics = this.tileManager.getMetrics();

    const perfMem =
      typeof performance !== 'undefined' && (performance as any).memory?.usedJSHeapSize
        ? (performance as any).memory.usedJSHeapSize / (1024 * 1024)
        : this.batching.totalCeldas / 1024 / 1024 + 12.0;

    return {
      fps: sched.fpsApprox,
      frameTimeMs: this.lastRenderDurationMs,
      tiempoReconstruccionCapaMs: this.lastRebuildDurationMs,
      drawCallsEfectivas: this.lastDrawCalls,
      celdasLogicasVisibles: culling.totalVisibles,
      macroceldasVisibles: culling.macroVisibles,
      totalMacroAlmacen: this.geometria.totalCeldas50,
      totalMicroAlmacen: this.geometria.totalMicroceldas10,
      scalePxPorMetro: this.viewport.scale,
      tilesVisibles: this.lastTilesVisible,
      tilesEnCache: tileMetrics.totalTilesEnCache,
      cacheHitRatio: tileMetrics.hitRatioPorcentaje,
      cacheHits: tileMetrics.cacheHits,
      cacheMisses: tileMetrics.cacheMisses,
      cacheSinMuestras: tileMetrics.sinMuestras,
      memoriaAproxMb: perfMem,
      isIdle: sched.isIdle,
      nivelLod: this.lod.getNivelActual(),
      modoLodOcupacion: this.lastOccLodMode,
      batchingActivo: this.enableBatching,
      dirtyRenderingActivo: this.enableDirtyRendering,
      tilingActivo: this.enableTiling,
      errorAnclajePx: this.lastAnchorErrorPx,
    };
  }
}
