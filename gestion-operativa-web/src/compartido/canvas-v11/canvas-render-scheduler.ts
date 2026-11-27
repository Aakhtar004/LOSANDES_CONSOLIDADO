/**
 * HAL-076: CanvasRenderScheduler (Fase B)
 * Coordinador de invalidación por capas, coalescing de eventos y suspensión en reposo
 * Sistema de Gestión Operativa — Los Andes de América
 */

export interface RegionSucia {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export type RenderCallback = (dirtyLayers: Set<string>, dirtyRegions: RegionSucia[]) => void;

export class CanvasRenderScheduler {
  private dirtyLayers: Set<string> = new Set();
  private dirtyRegions: RegionSucia[] = [];
  private animFrameId: number | null = null;
  private isPaused: boolean = false;
  private isDisposed: boolean = false;
  private renderCallback: RenderCallback | null = null;

  // Telemetría de scheduler
  private frameCount: number = 0;
  private lastFrameTimestamp: number = 0;
  private frameTimestamps: number[] = [];
  private frameDurations: number[] = [];
  private idleTimer: any = null;
  private isIdle: boolean = true;

  constructor(callback?: RenderCallback) {
    if (callback) this.renderCallback = callback;
  }

  setCallback(callback: RenderCallback) {
    this.renderCallback = callback;
  }

  /**
   * Invalida una capa específica y opcionalmente una región delimitada
   */
  invalidate(layer: string = 'all', region?: RegionSucia) {
    if (this.isDisposed || this.isPaused) return;

    this.dirtyLayers.add(layer);
    if (region) {
      this.dirtyRegions.push(region);
    }
    this.isIdle = false;

    if (this.animFrameId === null) {
      this.animFrameId = requestAnimationFrame(this.tick);
    }
  }

  /**
   * Coalescing de eventos continuos del puntero (zoom/pan/move)
   */
  coalescePointerMove(layer: string = 'interaction') {
    this.invalidate(layer);
  }

  /**
   * Fuerza el renderizado inmediato si hay cambios pendientes
   */
  flush() {
    if (this.animFrameId !== null) {
      cancelAnimationFrame(this.animFrameId);
      this.animFrameId = null;
    }
    this.tick(performance.now());
  }

  private tick = (timestamp: number) => {
    this.animFrameId = null;
    if (this.isDisposed || this.isPaused || this.dirtyLayers.size === 0) {
      return;
    }

    const tStart = performance.now();
    const currentDirtyLayers = new Set(this.dirtyLayers);
    const currentDirtyRegions = [...this.dirtyRegions];

    // Limpiar estado sucio antes de renderizar
    this.dirtyLayers.clear();
    this.dirtyRegions = [];

    if (this.renderCallback) {
      this.renderCallback(currentDirtyLayers, currentDirtyRegions);
    }

    const tEnd = performance.now();
    const frameTime = tEnd - tStart;
    this.frameDurations.push(frameTime);
    if (this.frameDurations.length > 120) {
      this.frameDurations.shift();
    }

    this.frameCount++;
    this.lastFrameTimestamp = timestamp;

    // Detectar retorno a reposo (idle) tras 100ms sin cambios
    clearTimeout(this.idleTimer);
    this.idleTimer = setTimeout(() => {
      this.isIdle = true;
    }, 100);
  };

  pause() {
    this.isPaused = true;
    if (this.animFrameId !== null) {
      cancelAnimationFrame(this.animFrameId);
      this.animFrameId = null;
    }
  }

  resume() {
    if (!this.isPaused) return;
    this.isPaused = false;
    if (this.dirtyLayers.size > 0) {
      this.animFrameId = requestAnimationFrame(this.tick);
    }
  }

  dispose() {
    this.isDisposed = true;
    if (this.animFrameId !== null) {
      cancelAnimationFrame(this.animFrameId);
      this.animFrameId = null;
    }
    clearTimeout(this.idleTimer);
    this.dirtyLayers.clear();
    this.dirtyRegions = [];
    this.renderCallback = null;
  }

  registrarFrameExterno(frameTimeMs: number) {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    this.frameCount++;
    this.lastFrameTimestamp = now;
    this.isIdle = false;
    this.frameDurations.push(Math.max(0.01, frameTimeMs));
    if (this.frameDurations.length > 120) {
      this.frameDurations.shift();
    }
    this.frameTimestamps.push(now);
    const cutoff = now - 1500;
    while (this.frameTimestamps.length > 0 && this.frameTimestamps[0] < cutoff) {
      this.frameTimestamps.shift();
    }
    clearTimeout(this.idleTimer);
    this.idleTimer = setTimeout(() => {
      this.isIdle = true;
    }, 600);
  }

  // Métricas reales para diagnóstico (0 FPS en reposo, sin valores falsos)
  getMetrics() {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const sorted = [...this.frameDurations].sort((a, b) => a - b);
    const p50 = sorted.length > 0 ? sorted[Math.floor(sorted.length * 0.5)] : 0;
    const p95 = sorted.length > 0 ? sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))] : 0;

    let fpsReal = 0;
    const enReposo = this.frameCount === 0 || (this.lastFrameTimestamp > 0 && now - this.lastFrameTimestamp > 1200) || this.isIdle;
    if (!enReposo && this.frameTimestamps.length >= 2) {
      const spanMs = this.frameTimestamps[this.frameTimestamps.length - 1] - this.frameTimestamps[0];
      if (spanMs > 1) {
        fpsReal = ((this.frameTimestamps.length - 1) * 1000) / spanMs;
      } else if (p50 > 0) {
        fpsReal = 1000 / p50;
      }
    } else if (!enReposo && p50 > 0) {
      fpsReal = 1000 / p50;
    }

    return {
      totalFrames: this.frameCount,
      isIdle: enReposo,
      frameTimeP50Ms: p50,
      frameTimeP95Ms: p95,
      fpsApprox: fpsReal,
    };
  }
}
