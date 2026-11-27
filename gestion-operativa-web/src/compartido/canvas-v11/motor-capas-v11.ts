/**
 * HAL-076 / HAL-078: MotorCapasV11 (Motor Único Operativo y CAD)
 * Orquestador de renderizado multicapa en 8 capas explícitas con caché offscreen,
 * Run-Length Batching 2D, ocupación submétrica 10×10 cm (bitmask 25 bits) y telemetría real.
 * Sistema de Gestión Operativa — Los Andes de América
 */

import { MotorGeometria10cm, ViewportTransform } from './motor-geometria-10cm';
import { CanvasRenderScheduler } from './canvas-render-scheduler';
import { BatchingOcupacionesV11, ESTADO_CELDA, InstruccionDibujoRect } from './batching-ocupaciones-v11';
import { SpatialTileManager } from './spatial-tile-manager';
import { LodAdaptativoV11 } from './lod-adaptativo-v11';
import { MASCARA_COMPLETA_25, ResultadoValidacionBloque10cm } from './marcador-submetrico-10cm';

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
  drawCallsEfectivas: number;
  celdasLogicasVisibles: number;
  macroceldasVisibles?: number;
  totalMacroAlmacen?: number;
  totalMicroAlmacen?: number;
  scalePxPorMetro?: number;
  tilesVisibles: number;
  cacheHitRatio: number;
  cacheHits?: number;
  cacheMisses?: number;
  cacheSinMuestras?: boolean;
  memoriaAproxMb: number;
  isIdle: boolean;
  nivelLod: number;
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
  drawGhost: (bctx: CanvasRenderingContext2D) => void;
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
  drawGhost: (bctx: CanvasRenderingContext2D) => void;
  traceClip: (tctx: CanvasRenderingContext2D) => void;
  drawZoneLabels: (lctx: CanvasRenderingContext2D) => void;
  drawMeasureRect: (mctx: CanvasRenderingContext2D) => void;
  drawOutline: (octx: CanvasRenderingContext2D) => void;
}

interface CacheBaseOperativa {
  canvas: HTMLCanvasElement;
  almacenId: string;
  nivelActivo: string;
  wPx: number;
  hPx: number;
  size: number;
  cols: number;
  rows: number;
  ghostActivo: boolean;
  ghostAlpha: number;
  batching: boolean;
  gruposNivelActual: GrupoM03Render[];
  gruposPorPiso: Record<string, any[]>;
  mapaMascaraOcupacionNivel: Map<number, number>;
  celdasPermitidasNivel: Uint8Array;
}

interface CacheBaseCad {
  canvas: HTMLCanvasElement;
  almacenId: string;
  nivelActivo: string;
  wPx: number;
  hPx: number;
  sz: number;
  cols: number;
  rows: number;
  ghostActivo: boolean;
  ghostAlpha: number;
  batching: boolean;
  gruposNivelActual: GrupoM03Render[];
  gruposPorPiso: Record<string, any[]>;
  capasOcultas: Set<string>;
  celdasPermitidasNivel: Uint8Array;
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

  // Configuración de optimizaciones (Diagnóstico A/B real)
  public enableBatching: boolean = true;
  public enableDirtyRendering: boolean = true;
  public enableTiling: boolean = true;
  public enableCulling: boolean = true;

  // Datos de escena standalone
  private zonas: ZonaCadRender[] = [];
  private seleccionados: Set<number> = new Set();
  private lastDrawCalls: number = 0;
  private lastRenderDurationMs: number = 0;
  private lastAnchorErrorPx: number = 0;
  private cacheBaseOp: CacheBaseOperativa | null = null;
  private cacheBaseCad: CacheBaseCad | null = null;

  constructor(anchoMetros: number, largoMetros: number) {
    this.geometria = new MotorGeometria10cm(anchoMetros, largoMetros);
    this.batching = new BatchingOcupacionesV11(this.geometria.cols10, this.geometria.rows10);
    this.tileManager = new SpatialTileManager(64, 128);
    this.lod = new LodAdaptativoV11();
    this.scheduler = new CanvasRenderScheduler(() => {
      // Callback del scheduler interno
    });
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
    this.cacheBaseOp = null;
    this.cacheBaseCad = null;
    this.tileManager.limpiarTodo();
  }

  /**
   * Renderizador unificado de 8 capas explícitas para el Mapa Operativo M03 (#v4MapCanvas).
   */
  renderEscenaOperativaM03(ctx: CanvasRenderingContext2D, p: ParamsEscenaOperativaM03): MetricTelemetryV11 {
    const tStart = typeof performance !== 'undefined' ? performance.now() : 0;
    let drawCalls = 0;

    const { size, cols, rows, total, wPx, hPx, padPx, palette } = p;
    this.lod.determinarLod(size / 16);

    // Caché offscreen estática (Capas 1 a 4): acierta en zoom pan/cursor, reconstruye al cambiar plano/stock/zoom
    let cache = this.cacheBaseOp;
    const baseValida =
      this.enableTiling &&
      cache !== null &&
      cache.almacenId === p.almacenId &&
      cache.nivelActivo === p.nivelActivo &&
      cache.wPx === wPx &&
      cache.hPx === hPx &&
      cache.size === size &&
      cache.cols === cols &&
      cache.rows === rows &&
      cache.ghostActivo === p.ghostActivo &&
      cache.ghostAlpha === p.ghostAlpha &&
      cache.batching === this.enableBatching &&
      cache.gruposNivelActual === p.gruposNivelActual &&
      cache.gruposPorPiso === p.gruposPorPiso &&
      cache.mapaMascaraOcupacionNivel === p.mapaMascaraOcupacionNivel &&
      cache.celdasPermitidasNivel === p.celdasPermitidasNivel;

    if (baseValida) {
      this.tileManager.registrarHitExterno();
    } else {
      this.tileManager.registrarMissExterno();
      const offscreen = cache ? cache.canvas : document.createElement('canvas');
      offscreen.width = wPx;
      offscreen.height = hPx;
      const bctx = offscreen.getContext('2d');
      if (bctx) {
        bctx.clearRect(0, 0, wPx, hPx);
        bctx.save();
        bctx.translate(padPx, padPx);

        // CAPA 1: Ghost inferior + recorte poligonal + fondo limpio
        p.drawGhost(bctx);
        bctx.save();
        p.traceClip(bctx);
        bctx.clip();
        bctx.fillStyle = 'rgba(255, 255, 255, 0.70)';
        bctx.fillRect(0, 0, cols * size, rows * size);
        drawCalls++;

        // CAPA 2 & 4: Zonas semánticas exactas + Ocupación física permanente (#efb151)
        const celdasParciales: number[] = [];
        for (let r = 0; r < rows; r++) {
          const rowOffset = r * cols;
          let currentFill: string | null = null;
          let runStartCol = -1;
          let runLength = 0;

          const flushRun = () => {
            if (currentFill !== null && runLength > 0) {
              bctx.fillStyle = currentFill;
              bctx.fillRect(runStartCol * size + 0.3, r * size + 0.3, runLength * size - 0.6, size - 0.6);
              drawCalls++;
            }
          };

          for (let c = 0; c < cols; c++) {
            const idx = rowOffset + c;
            const g = p.mapeoGruposPorCelda[idx];
            const mask = p.mapaMascaraOcupacionNivel.get(idx) || 0;
            const permitido = p.celdasPermitidasNivel[idx] === 1;
            let fill: string | null = null;

            if (!permitido) {
              fill = 'rgba(255, 255, 255, 0.08)';
            } else if ((mask & MASCARA_COMPLETA_25) === MASCARA_COMPLETA_25) {
              fill = '#efb151';
            } else {
              if (mask > 0) {
                celdasParciales.push(idx);
              }
              if (g) {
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
              drawCalls++;
            }
          }
          if (this.enableBatching) {
            flushRun();
          }
        }

        // Ocupación parcial 10×10 cm sobre el color libre de la zona semántica
        if (celdasParciales.length > 0) {
          const microPx = size / 5;
          bctx.fillStyle = '#efb151';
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
              drawCalls++;
              if (size >= 14) {
                bctx.strokeStyle = '#b45309';
                bctx.lineWidth = 0.65;
                bctx.strokeRect(
                  mx + 0.35,
                  my + 0.35,
                  Math.max(1, microPx - 0.7),
                  Math.max(1, microPx - 0.7),
                );
                drawCalls++;
              }
            }
          }
        }

        // CAPA 3a: Cuadrícula adaptativa estricta por escala (5m / 1m / 50cm)
        bctx.strokeStyle = '#d6e0f0';
        bctx.lineWidth = 0.65;
        bctx.beginPath();
        const totalW = cols * size;
        const totalH = rows * size;
        const stepGrid = size < 4 ? 10 : size < 7 ? 2 : 1;
        for (let c = 0; c <= cols; c += stepGrid) {
          const gx = c * size;
          bctx.moveTo(gx, 0);
          bctx.lineTo(gx, totalH);
        }
        for (let r = 0; r <= rows; r += stepGrid) {
          const gy = r * size;
          bctx.moveTo(0, gy);
          bctx.lineTo(totalW, gy);
        }
        bctx.stroke();
        drawCalls++;

        // Bordes de zonas y contornos geométricos CAD interiores
        const pathsPorColor = new Map<string, Path2D>();
        for (let i = 0; i < total; i++) {
          const group = p.mapeoGruposPorCelda[i];
          if (!group) continue;
          const r = Math.floor(i / cols);
          const c = i % cols;
          const x = c * size;
          const y = r * size;
          const strokeHex = palette[group.type]?.color || '#607085';
          let p2d = pathsPorColor.get(strokeHex);
          if (!p2d) {
            p2d = new Path2D();
            pathsPorColor.set(strokeHex, p2d);
          }
          if (!r || p.mapeoGruposPorCelda[i - cols]?.id !== group.id) {
            p2d.moveTo(x, y + 1);
            p2d.lineTo(x + size, y + 1);
          }
          if (c === cols - 1 || p.mapeoGruposPorCelda[i + 1]?.id !== group.id) {
            p2d.moveTo(x + size - 1, y);
            p2d.lineTo(x + size - 1, y + size);
          }
          if (r === rows - 1 || p.mapeoGruposPorCelda[i + cols]?.id !== group.id) {
            p2d.moveTo(x, y + size - 1);
            p2d.lineTo(x + size, y + size - 1);
          }
          if (!c || p.mapeoGruposPorCelda[i - 1]?.id !== group.id) {
            p2d.moveTo(x + 1, y);
            p2d.lineTo(x + 1, y + size);
          }
        }
        for (const [colorHex, p2d] of pathsPorColor.entries()) {
          bctx.strokeStyle = colorHex;
          bctx.lineWidth = 2;
          bctx.stroke(p2d);
          drawCalls++;
        }

        for (const zone of p.gruposNivelActual) {
          if (!zone.cells.length || !zone.anchoGeometricoM || !zone.largoGeometricoM) continue;
          const lim = p.limitesPorGrupo.get(zone.id);
          if (!lim) continue;
          const inset = 2;
          bctx.save();
          bctx.strokeStyle = palette[zone.type]?.color || '#1f5eff';
          bctx.lineWidth = 1.4;
          bctx.setLineDash([4, 3]);
          bctx.strokeRect(
            lim.minc * size + inset,
            lim.minr * size + inset,
            Math.max(1, (lim.maxc - lim.minc + 1) * size - inset * 2),
            Math.max(1, (lim.maxr - lim.minr + 1) * size - inset * 2),
          );
          bctx.restore();
          drawCalls++;
        }

        bctx.restore();
        bctx.restore();

        cache = {
          canvas: offscreen,
          almacenId: p.almacenId,
          nivelActivo: p.nivelActivo,
          wPx,
          hPx,
          size,
          cols,
          rows,
          ghostActivo: p.ghostActivo,
          ghostAlpha: p.ghostAlpha,
          batching: this.enableBatching,
          gruposNivelActual: p.gruposNivelActual,
          gruposPorPiso: p.gruposPorPiso,
          mapaMascaraOcupacionNivel: p.mapaMascaraOcupacionNivel,
          celdasPermitidasNivel: p.celdasPermitidasNivel,
        };
        this.cacheBaseOp = cache;
      }
    }

    ctx.clearRect(0, 0, wPx, hPx);
    if (cache) {
      ctx.drawImage(cache.canvas, 0, 0);
      drawCalls++;
    }

    ctx.save();
    ctx.translate(padPx, padPx);
    ctx.save();
    p.traceClip(ctx);
    ctx.clip();

    // CAPA 3b: Sub-malla secundaria neutra 10 cm SOLO cuando escala (>= 30px) o herramienta micro10 activa (sin velo azul)
    const microPx = size / 5;
    const mostrarSubMalla10 =
      (size >= 30 || (p.modoHerramientaOp === 'micro10' && size >= 14)) && microPx >= 2.6;
    if (mostrarSubMalla10) {
      const cols10 = cols * 5;
      const rows10 = rows * 5;
      const sLeft = Math.max(0, p.scrollLeft - padPx);
      const sTop = Math.max(0, p.scrollTop - padPx);
      const minC10 = Math.max(0, Math.floor(sLeft / microPx) - 1);
      const maxC10 = Math.min(cols10 - 1, Math.ceil((sLeft + p.viewW) / microPx) + 1);
      const minR10 = Math.max(0, Math.floor(sTop / microPx) - 1);
      const maxR10 = Math.min(rows10 - 1, Math.ceil((sTop + p.viewH) / microPx) + 1);

      if (maxC10 >= minC10 && maxR10 >= minR10) {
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
        drawCalls++;
      }
    }

    // CAPA 5a: Modo disponibilidad (a precisión 10 cm para celdas parcialmente ocupadas)
    if (p.modoMapaOp === 'disponibilidad') {
      ctx.fillStyle = 'rgba(16, 185, 129, 0.24)';
      for (const z of p.gruposNivelActual) {
        if (z.type !== 'estiba') continue;
        for (const ci of z.cells) {
          const mask = p.mapaMascaraOcupacionNivel.get(ci) || 0;
          const r = Math.floor(ci / cols);
          const c = ci % cols;
          if (mask === 0) {
            ctx.fillRect(c * size + 0.4, r * size + 0.4, size - 0.8, size - 0.8);
            drawCalls++;
          } else if (mask < MASCARA_COMPLETA_25) {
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

      ctx.fillStyle = 'rgba(148, 163, 184, 0.22)';
      for (const z of p.gruposNivelActual) {
        if (z.type === 'estiba') continue;
        for (const ci of z.cells) {
          const r = Math.floor(ci / cols);
          const c = ci % cols;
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
        scrollLeft: Math.max(0, p.scrollLeft - padPx),
        scrollTop: Math.max(0, p.scrollTop - padPx),
        viewW: p.viewW,
        viewH: p.viewH,
        cols50: cols,
        rows50: rows,
        mostrarMicroGrid: false, // La sub-malla neutra ya fue dibujada en Capa 3b según escala real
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

    const duracionMs = Math.max(
      0.05,
      (typeof performance !== 'undefined' ? performance.now() : 0) - tStart,
    );
    this.scheduler.registrarFrameExterno(duracionMs);
    return this.registrarTelemetriaExterna(drawCalls, duracionMs, p.errAnclajePx);
  }

  /**
   * Renderizador unificado de 8 capas para el Diseñador CAD (#floorCanvas).
   */
  renderEscenaCadM03(ctx: CanvasRenderingContext2D, p: ParamsEscenaCadM03): MetricTelemetryV11 {
    const tStart = typeof performance !== 'undefined' ? performance.now() : 0;
    let drawCalls = 0;
    const { sz, cols, rows, total, wPx, hPx, palette } = p;
    this.lod.determinarLod(sz / 16);

    let cache = this.cacheBaseCad;
    const baseValida =
      this.enableTiling &&
      cache !== null &&
      cache.almacenId === p.almacenId &&
      cache.nivelActivo === p.nivelActivo &&
      cache.wPx === wPx &&
      cache.hPx === hPx &&
      cache.sz === sz &&
      cache.cols === cols &&
      cache.rows === rows &&
      cache.ghostActivo === p.ghostActivo &&
      cache.ghostAlpha === p.ghostAlpha &&
      cache.batching === this.enableBatching &&
      cache.gruposNivelActual === p.gruposNivelActual &&
      cache.gruposPorPiso === p.gruposPorPiso &&
      cache.capasOcultas === p.capasOcultas &&
      cache.celdasPermitidasNivel === p.celdasPermitidasNivel;

    if (baseValida) {
      this.tileManager.registrarHitExterno();
    } else {
      this.tileManager.registrarMissExterno();
      const offscreen = cache ? cache.canvas : document.createElement('canvas');
      offscreen.width = wPx;
      offscreen.height = hPx;
      const bctx = offscreen.getContext('2d');
      if (bctx) {
        bctx.clearRect(0, 0, wPx, hPx);
        p.drawGhost(bctx);

        bctx.save();
        p.traceClip(bctx);
        bctx.clip();
        bctx.fillStyle = 'rgba(250,252,255,.66)';
        bctx.fillRect(0, 0, wPx, hPx);
        drawCalls++;

        for (let r = 0; r < rows; r++) {
          const rowOffset = r * cols;
          let currentFill: string | null = null;
          let runStartCol = -1;
          let runLength = 0;

          const flushRun = () => {
            if (currentFill !== null && runLength > 0) {
              bctx.fillStyle = currentFill;
              bctx.fillRect(runStartCol * sz + 0.4, r * sz + 0.4, runLength * sz - 0.8, sz - 0.8);
              drawCalls++;
            }
          };

          for (let c = 0; c < cols; c++) {
            const idx = rowOffset + c;
            const g = p.mapeoGruposPorCelda[idx];
            const hide = g && p.capasOcultas.has(g.id);
            const permitido = p.celdasPermitidasNivel[idx] === 1;
            let fill: string | null = null;

            if (!permitido) {
              fill = 'rgba(245,248,255,.08)';
            } else if (g && !hide) {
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
              drawCalls++;
            }
          }
          if (this.enableBatching) {
            flushRun();
          }
        }

        bctx.strokeStyle = '#dde6f4';
        bctx.lineWidth = 0.7;
        bctx.beginPath();
        const stepGridCad = sz < 4 ? 10 : sz < 7 ? 2 : 1;
        for (let c = 0; c <= cols; c += stepGridCad) {
          const gx = c * sz;
          bctx.moveTo(gx, 0);
          bctx.lineTo(gx, hPx);
        }
        for (let r = 0; r <= rows; r += stepGridCad) {
          const gy = r * sz;
          bctx.moveTo(0, gy);
          bctx.lineTo(wPx, gy);
        }
        bctx.stroke();
        drawCalls++;

        const pathsPorColor = new Map<string, Path2D>();
        for (let i = 0; i < total; i++) {
          const g = p.mapeoGruposPorCelda[i];
          if (!g || p.capasOcultas.has(g.id)) continue;
          const r = Math.floor(i / cols);
          const c = i % cols;
          const x = c * sz;
          const y = r * sz;
          const strokeHex = palette[g.type]?.color || '#2b68eb';
          let p2d = pathsPorColor.get(strokeHex);
          if (!p2d) {
            p2d = new Path2D();
            pathsPorColor.set(strokeHex, p2d);
          }
          if (r === 0 || p.mapeoGruposPorCelda[i - cols]?.id !== g.id) {
            p2d.moveTo(x, y + 1);
            p2d.lineTo(x + sz, y + 1);
          }
          if (c === cols - 1 || p.mapeoGruposPorCelda[i + 1]?.id !== g.id) {
            p2d.moveTo(x + sz - 1, y);
            p2d.lineTo(x + sz - 1, y + sz);
          }
          if (r === rows - 1 || p.mapeoGruposPorCelda[i + cols]?.id !== g.id) {
            p2d.moveTo(x, y + sz - 1);
            p2d.lineTo(x + sz, y + sz - 1);
          }
          if (c === 0 || p.mapeoGruposPorCelda[i - 1]?.id !== g.id) {
            p2d.moveTo(x + 1, y);
            p2d.lineTo(x + 1, y + sz);
          }
        }
        for (const [colorHex, p2d] of pathsPorColor.entries()) {
          bctx.strokeStyle = colorHex;
          bctx.lineWidth = 2.5;
          bctx.stroke(p2d);
          drawCalls++;
        }

        for (const g of p.gruposNivelActual) {
          if (p.capasOcultas.has(g.id) || !g.cells.length || !g.anchoGeometricoM || !g.largoGeometricoM) continue;
          const lim = p.limitesPorGrupo.get(g.id);
          if (!lim) continue;
          const inset = 2;
          bctx.save();
          bctx.strokeStyle = palette[g.type]?.color || '#2b68eb';
          bctx.lineWidth = 1.5;
          bctx.setLineDash([5, 3]);
          bctx.strokeRect(
            lim.minc * sz + inset,
            lim.minr * sz + inset,
            Math.max(1, (lim.maxc - lim.minc + 1) * sz - inset * 2),
            Math.max(1, (lim.maxr - lim.minr + 1) * sz - inset * 2),
          );
          bctx.restore();
          drawCalls++;
        }

        bctx.restore();

        cache = {
          canvas: offscreen,
          almacenId: p.almacenId,
          nivelActivo: p.nivelActivo,
          wPx,
          hPx,
          sz,
          cols,
          rows,
          ghostActivo: p.ghostActivo,
          ghostAlpha: p.ghostAlpha,
          batching: this.enableBatching,
          gruposNivelActual: p.gruposNivelActual,
          gruposPorPiso: p.gruposPorPiso,
          capasOcultas: p.capasOcultas,
          celdasPermitidasNivel: p.celdasPermitidasNivel,
        };
        this.cacheBaseCad = cache;
      }
    }

    ctx.clearRect(0, 0, wPx, hPx);
    if (cache) {
      ctx.drawImage(cache.canvas, 0, 0);
      drawCalls++;
    }

    ctx.save();
    p.traceClip(ctx);
    ctx.clip();

    p.drawZoneLabels(ctx);
    drawCalls += Math.max(1, Math.min(24, p.gruposNivelActual.length));

    if (p.grupoActivoId) {
      const g = p.gruposNivelActual.find((x) => x.id === p.grupoActivoId);
      if (g && !p.capasOcultas.has(g.id)) {
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = '#19263b';
        ctx.setLineDash([5, 4]);
        for (const ci of g.cells) {
          const r = Math.floor(ci / cols);
          const c = ci % cols;
          ctx.strokeRect(c * sz + 3, r * sz + 3, sz - 6, sz - 6);
          drawCalls++;
        }
        ctx.setLineDash([]);
      }
    }

    p.celdasSeleccionadasCad.forEach((i) => {
      const r = Math.floor(i / cols);
      const c = i % cols;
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
      drawCallsEfectivas: this.lastDrawCalls,
      celdasLogicasVisibles: culling.totalVisibles,
      macroceldasVisibles: culling.macroVisibles,
      totalMacroAlmacen: this.geometria.totalCeldas50,
      totalMicroAlmacen: this.geometria.totalMicroceldas10,
      scalePxPorMetro: this.viewport.scale,
      tilesVisibles: culling.totalVisibles > 0 ? Math.max(1, Math.ceil(culling.totalVisibles / (64 * 64))) : 0,
      cacheHitRatio: tileMetrics.hitRatioPorcentaje,
      cacheHits: tileMetrics.cacheHits,
      cacheMisses: tileMetrics.cacheMisses,
      cacheSinMuestras: tileMetrics.sinMuestras,
      memoriaAproxMb: perfMem,
      isIdle: sched.isIdle,
      nivelLod: this.lod.getNivelActual(),
      batchingActivo: this.enableBatching,
      dirtyRenderingActivo: this.enableDirtyRendering,
      tilingActivo: this.enableTiling,
      errorAnclajePx: this.lastAnchorErrorPx,
    };
  }
}
