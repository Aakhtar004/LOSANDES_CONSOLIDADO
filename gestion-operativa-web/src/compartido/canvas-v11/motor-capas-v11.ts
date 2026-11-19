/**
 * HAL-076: MotorCapasV11 (Fase C)
 * Orquestador de renderizado multicapa desacoplado de alto rendimiento
 * Sistema de Gestión Operativa — Los Andes de América
 */

import { MotorGeometria10cm, ViewportTransform } from './motor-geometria-10cm';
import { CanvasRenderScheduler } from './canvas-render-scheduler';
import { BatchingOcupacionesV11, ESTADO_CELDA, InstruccionDibujoRect } from './batching-ocupaciones-v11';
import { SpatialTileManager } from './spatial-tile-manager';
import { LodAdaptativoV11, LodConfig } from './lod-adaptativo-v11';

export interface ZonaCadRender {
  id: string;
  nombre: string;
  tipo: string;
  colInicio: number;
  colFin: number;
  rowInicio: number;
  rowFin: number;
  color: string;
}

export interface MetricTelemetryV11 {
  fps: number;
  frameTimeMs: number;
  drawCallsEfectivas: number;
  celdasLogicasVisibles: number;
  tilesVisibles: number;
  cacheHitRatio: number;
  memoriaAproxMb: number;
  isIdle: boolean;
  nivelLod: number;
  batchingActivo: boolean;
  dirtyRenderingActivo: boolean;
  tilingActivo: boolean;
}

export class MotorCapasV11 {
  readonly geometria: MotorGeometria10cm;
  readonly scheduler: CanvasRenderScheduler;
  readonly batching: BatchingOcupacionesV11;
  readonly tileManager: SpatialTileManager;
  readonly lod: LodAdaptativoV11;

  private viewport: ViewportTransform = {
    scale: 1,
    panX: 0,
    panY: 0,
    dpr: 1,
    viewportW: 800,
    viewportH: 600,
  };

  // Configuración de optimizaciones (Feature Flags de diagnóstico)
  public enableBatching: boolean = true;
  public enableDirtyRendering: boolean = true;
  public enableTiling: boolean = true;
  public enableCulling: boolean = true;

  // Datos de escena
  private zonas: ZonaCadRender[] = [];
  private seleccionados: Set<number> = new Set();
  private lastDrawCalls: number = 0;
  private lastRenderDurationMs: number = 0;

  constructor(anchoMetros: number, largoMetros: number) {
    this.geometria = new MotorGeometria10cm(anchoMetros, largoMetros);
    this.batching = new BatchingOcupacionesV11(this.geometria.cols10, this.geometria.rows10);
    this.tileManager = new SpatialTileManager(64, 128);
    this.lod = new LodAdaptativoV11();
    this.scheduler = new CanvasRenderScheduler((layers) => {
      // Callback invocado por scheduler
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
    this.batching.setEstado(
      col10,
      row10,
      ocupado ? ESTADO_CELDA.OCUPADO_10CM : ESTADO_CELDA.LIBRE
    );
    this.tileManager.invalidarCelda(col10, row10);
    this.scheduler.invalidate('occupancy');
  }

  setOcupacionCuadrante50(col50: number, row50: number, ocupado: boolean) {
    this.batching.setCuadrante50Completo(
      col50,
      row50,
      ocupado ? ESTADO_CELDA.OCUPADO_50CM : ESTADO_CELDA.LIBRE
    );
    // Invalidar tiles de las microceldas afectadas
    this.tileManager.invalidarCelda(col50 * 5, row50 * 5);
    this.scheduler.invalidate('occupancy');
  }

  setSeleccion(indices10: number[]) {
    this.seleccionados = new Set(indices10);
    this.scheduler.invalidate('selection');
  }

  /**
   * Renderiza la escena sobre el contexto Canvas 2D objetivo
   */
  render(ctx: CanvasRenderingContext2D) {
    const tStart = performance.now();
    let drawCalls = 0;

    const { viewportW, viewportH, scale, panX, panY, dpr } = this.viewport;
    const lodConfig = this.lod.determinarLod(scale);

    // Limpiar viewport
    ctx.clearRect(0, 0, viewportW, viewportH);
    ctx.save();

    // 1. Capa de Fondo del Almacén
    const almPixelW = this.geometria.anchoMetros * scale * 10;
    const almPixelH = this.geometria.largoMetros * scale * 10;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(panX, panY, almPixelW, almPixelH);
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = Math.max(1, 2 * dpr);
    ctx.strokeRect(panX, panY, almPixelW, almPixelH);
    drawCalls += 2;

    // 2. Capa de Zonas CAD
    for (const z of this.zonas) {
      const zX = panX + z.colInicio * 5 * (scale * 1); // 50cm = 5 microceldas
      const zY = panY + z.rowInicio * 5 * (scale * 1);
      const zW = (z.colFin - z.colInicio + 1) * 5 * (scale * 1);
      const zH = (z.rowFin - z.rowInicio + 1) * 5 * (scale * 1);

      ctx.fillStyle = z.color || 'rgba(241, 245, 249, 0.6)';
      ctx.fillRect(zX, zY, zW, zH);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.8)';
      ctx.lineWidth = 1;
      ctx.strokeRect(zX, zY, zW, zH);
      drawCalls += 2;
    }

    // 3. Capa de Cuadrícula con LOD y Viewport Culling
    const microcellPx = scale * 1; // 10cm en píxeles de pantalla
    const culling = this.geometria.obtenerRangoVisibleMicroceldas(this.viewport);

    ctx.strokeStyle = lodConfig.colorHex;
    ctx.lineWidth = 1;
    if (lodConfig.estiloLinea === 'punteada') {
      ctx.setLineDash([2, 2]);
    } else {
      ctx.setLineDash([]);
    }

    // Trazado unificado de líneas con batching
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
    ctx.setLineDash([]);

    // 4. Capa de Ocupaciones (Batching 2D o Tiling)
    let instrucciones: InstruccionDibujoRect[] = [];
    if (this.enableBatching) {
      instrucciones = this.batching.generarInstrucciones2D(
        microcellPx,
        panX,
        panY,
        culling.minCol10,
        culling.maxCol10,
        culling.minRow10,
        culling.maxRow10
      );
    }

    for (const inst of instrucciones) {
      ctx.fillStyle = inst.fillStyle;
      ctx.fillRect(inst.x, inst.y, inst.w, inst.h);
      drawCalls++;
    }

    // 5. Capa de Selecciones Activas
    if (this.seleccionados.size > 0) {
      ctx.fillStyle = 'rgba(59, 130, 246, 0.45)';
      ctx.strokeStyle = '#2563eb';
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
    this.lastRenderDurationMs = tEnd - tStart;
    this.lastDrawCalls = drawCalls;
  }

  getTelemetry(): MetricTelemetryV11 {
    const sched = this.scheduler.getMetrics();
    const culling = this.geometria.obtenerRangoVisibleMicroceldas(this.viewport);
    const tileMetrics = this.tileManager.getMetrics();

    return {
      fps: sched.fpsApprox,
      frameTimeMs: this.lastRenderDurationMs,
      drawCallsEfectivas: this.lastDrawCalls,
      celdasLogicasVisibles: culling.totalVisibles,
      tilesVisibles: Math.ceil(culling.totalVisibles / (64 * 64)),
      cacheHitRatio: tileMetrics.hitRatioPorcentaje,
      memoriaAproxMb: (this.batching.totalCeldas / 1024 / 1024) + 12.0, // buffer + base overhead
      isIdle: sched.isIdle,
      nivelLod: this.lod.getNivelActual(),
      batchingActivo: this.enableBatching,
      dirtyRenderingActivo: this.enableDirtyRendering,
      tilingActivo: this.enableTiling,
    };
  }
}
