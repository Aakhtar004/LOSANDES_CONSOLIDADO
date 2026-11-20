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
import { ResultadoValidacionBloque10cm } from './marcador-submetrico-10cm';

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
  errorAnclajePx?: number;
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

      ctx.fillStyle = z.color || '#dbe7ff';
      ctx.fillRect(zX, zY, zW, zH);
      ctx.strokeStyle = z.strokeColor || '#2b68eb';
      ctx.lineWidth = 1.5;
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

  /**
   * HAL-077 (Fase A2/A3): Renderiza la capa de precisión de 10 cm (redecilla punteada al viewport,
   * selecciones submétricas confirmadas y vista previa atómica del bloque 1×1..5×5) sin alterar colores estructurales.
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

    // Viewport culling estricto en microceldas visibles
    const minC10 = Math.max(0, Math.floor((params.scrollLeft - params.padPx) / microPx) - 1);
    const maxC10 = Math.min(cols10 - 1, Math.ceil((params.scrollLeft + params.viewW - params.padPx) / microPx) + 1);
    const minR10 = Math.max(0, Math.floor((params.scrollTop - params.padPx) / microPx) - 1);
    const maxR10 = Math.min(rows10 - 1, Math.ceil((params.scrollTop + params.viewH - params.padPx) / microPx) + 1);

    // 1. Subcuadrícula punteada de 10 cm cuando el zoom o herramienta lo ameritan (toda en 1 draw call)
    if (params.mostrarMicroGrid && microPx >= 4.5 && maxC10 >= minC10 && maxR10 >= minR10) {
      ctx.save();
      ctx.strokeStyle = 'rgba(59, 130, 246, 0.24)';
      ctx.lineWidth = 0.6;
      ctx.setLineDash([2, 2]);
      ctx.beginPath();
      const xStart = minC10 * microPx;
      const xEnd = (maxC10 + 1) * microPx;
      const yStart = minR10 * microPx;
      const yEnd = (maxR10 + 1) * microPx;
      for (let c = minC10; c <= maxC10 + 1; c++) {
        if (c % 5 === 0) continue; // ya la traza la rejilla estructural de 50 cm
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

    // 2. Microceldas confirmadas del piso activo
    if (params.selecciones10.size > 0) {
      ctx.save();
      ctx.fillStyle = 'rgba(37, 99, 235, 0.42)';
      ctx.strokeStyle = '#1d4ed8';
      ctx.lineWidth = 1;
      for (const idx10 of Array.from(params.selecciones10)) {
        const c10 = idx10 % cols10;
        const r10 = Math.floor(idx10 / cols10);
        if (c10 < minC10 || c10 > maxC10 || r10 < minR10 || r10 > maxR10) continue;
        const px = c10 * microPx;
        const py = r10 * microPx;
        ctx.fillRect(px + 0.3, py + 0.3, Math.max(1, microPx - 0.6), Math.max(1, microPx - 0.6));
        if (microPx >= 5) {
          ctx.strokeRect(px + 0.4, py + 0.4, Math.max(1, microPx - 0.8), Math.max(1, microPx - 0.8));
        }
        calls += 2;
      }
      ctx.restore();
    }

    // 3. Previsualización atómica del bloque 1×1..5×5 bajo el cursor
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
        // Resaltar bloque rechazado y marcar exactamente qué microceldas generan conflicto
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

      // Etiqueta compacta junto al bloque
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
    const tel = this.getTelemetry();
    if (errorAnclajePx !== undefined) {
      tel.errorAnclajePx = errorAnclajePx;
    }
    return tel;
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
