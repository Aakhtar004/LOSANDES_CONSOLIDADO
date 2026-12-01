/**
 * HAL-076 / HAL-078.2: SpatialTileManager (Fase D)
 * Subdivisión en tiles espaciales, caché LRU O(1) con presupuesto en MiB,
 * pool de reciclaje sin fugas Skia e invalidación exacta libre de colisiones.
 * Sistema de Gestión Operativa — Los Andes de América
 */

export interface TileKeyParams {
  escena?: 'op' | 'cad' | 'bench';
  almacenId: string;
  pisoId: string;
  revision: number | string;
  lod: number | string;
  tileX: number;
  tileY: number;
  versionOcupacion: number | string;
  versionZonas?: number | string;
}

export interface TileData {
  key: string;
  escena: 'op' | 'cad' | 'bench';
  almacenId: string;
  pisoId: string;
  tileX: number;
  tileY: number;
  byteSize: number;
  canvas: HTMLCanvasElement | OffscreenCanvas;
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
  lastUsedTimestamp: number;
}

export class SpatialTileManager {
  readonly tileSize: number;
  readonly maxCachedTiles: number;
  readonly maxMemoryBytes: number;
  private tileCache: Map<string, TileData> = new Map();
  private canvasPool: HTMLCanvasElement[] = [];
  private readonly maxPoolSize: number = 24;
  private usedBytes: number = 0;

  private cacheHits: number = 0;
  private cacheMisses: number = 0;
  private totalRebuilds: number = 0;
  private ultimoRebuildMs: number = 0;
  private acumuladoRebuildMs: number = 0;

  constructor(
    tileSize: number = 32,
    maxCachedTiles: number = 192,
    maxMemoryBytes: number = 96 * 1024 * 1024,
  ) {
    this.tileSize = Math.max(16, tileSize);
    this.maxCachedTiles = maxCachedTiles;
    this.maxMemoryBytes = maxMemoryBytes;
  }

  generarClaveTile(params: TileKeyParams): string {
    const esc = params.escena || 'op';
    const alm = encodeURIComponent(String(params.almacenId));
    const piso = encodeURIComponent(String(params.pisoId));
    const rev = encodeURIComponent(String(params.revision));
    const lod = encodeURIComponent(String(params.lod));
    const vZonas = encodeURIComponent(String(params.versionZonas ?? '0'));
    const vOcup = encodeURIComponent(String(params.versionOcupacion));
    return `${esc}|${alm}|${piso}|r${rev}|l${lod}|z${vZonas}|o${vOcup}|${params.tileX}_${params.tileY}`;
  }

  adquirirCanvas(width: number, height: number): {
    canvas: HTMLCanvasElement;
    ctx: CanvasRenderingContext2D;
  } {
    const w = Math.max(1, Math.round(width));
    const h = Math.max(1, Math.round(height));
    const canvas = this.canvasPool.pop() || document.createElement('canvas');
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== h) canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('No se pudo obtener contexto 2D para tile espacial.');
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, w, h);
    return { canvas, ctx };
  }

  private liberarSuperficie(canvas: HTMLCanvasElement | OffscreenCanvas) {
    if (
      typeof HTMLCanvasElement !== 'undefined' &&
      canvas instanceof HTMLCanvasElement &&
      this.canvasPool.length < this.maxPoolSize
    ) {
      this.canvasPool.push(canvas);
      return;
    }
    canvas.width = 0;
    canvas.height = 0;
  }

  obtenerTile(key: string): TileData | null {
    const tile = this.tileCache.get(key);
    if (tile) {
      // Promover LRU O(1) por orden de inserción en Map
      this.tileCache.delete(key);
      tile.lastUsedTimestamp = typeof performance !== 'undefined' ? performance.now() : Date.now();
      this.tileCache.set(key, tile);
      this.cacheHits++;
      return tile;
    }
    this.cacheMisses++;
    return null;
  }

  almacenarTile(
    key: string,
    tileX: number,
    tileY: number,
    canvas: HTMLCanvasElement | OffscreenCanvas,
    ctx: any,
    meta?: { escena?: 'op' | 'cad' | 'bench'; almacenId?: string; pisoId?: string },
  ) {
    const byteSize = Math.max(0, canvas.width * canvas.height * 4);
    const existente = this.tileCache.get(key);
    if (existente) {
      this.usedBytes = Math.max(0, this.usedBytes - existente.byteSize);
      this.tileCache.delete(key);
      if (existente.canvas !== canvas) {
        this.liberarSuperficie(existente.canvas);
      }
    }

    while (
      this.tileCache.size > 0 &&
      (this.tileCache.size >= this.maxCachedTiles || this.usedBytes + byteSize > this.maxMemoryBytes)
    ) {
      this.evictLRU();
    }

    this.usedBytes += byteSize;
    this.tileCache.set(key, {
      key,
      escena: meta?.escena || 'op',
      almacenId: meta?.almacenId || '',
      pisoId: meta?.pisoId || '',
      tileX,
      tileY,
      byteSize,
      canvas,
      ctx,
      lastUsedTimestamp: typeof performance !== 'undefined' ? performance.now() : Date.now(),
    });
  }

  private evictLRU() {
    const oldestKey = this.tileCache.keys().next().value as string | undefined;
    if (!oldestKey) return;
    const evicted = this.tileCache.get(oldestKey);
    this.tileCache.delete(oldestKey);
    if (evicted) {
      this.usedBytes = Math.max(0, this.usedBytes - evicted.byteSize);
      this.liberarSuperficie(evicted.canvas);
    }
  }

  /**
   * Invalida exactamente los tiles correspondientes a una celda o región modificada sin colisiones.
   */
  invalidarCelda(col: number, row: number, almacenId?: string, pisoId?: string) {
    const tileX = Math.floor(col / this.tileSize);
    const tileY = Math.floor(row / this.tileSize);

    for (const [key, tile] of Array.from(this.tileCache.entries())) {
      if (tile.tileX !== tileX || tile.tileY !== tileY) continue;
      if (almacenId !== undefined && tile.almacenId !== almacenId) continue;
      if (pisoId !== undefined && tile.pisoId !== pisoId) continue;
      this.usedBytes = Math.max(0, this.usedBytes - tile.byteSize);
      this.liberarSuperficie(tile.canvas);
      this.tileCache.delete(key);
    }
  }

  limpiarTodo() {
    for (const tile of this.tileCache.values()) {
      tile.canvas.width = 0;
      tile.canvas.height = 0;
    }
    this.tileCache.clear();
    for (const cvs of this.canvasPool) {
      cvs.width = 0;
      cvs.height = 0;
    }
    this.canvasPool = [];
    this.usedBytes = 0;
    this.cacheHits = 0;
    this.cacheMisses = 0;
    this.totalRebuilds = 0;
    this.ultimoRebuildMs = 0;
    this.acumuladoRebuildMs = 0;
  }

  registrarHitExterno() {
    this.cacheHits++;
  }

  registrarMissExterno() {
    this.cacheMisses++;
  }

  registrarReconstruccion(duracionMs: number) {
    const d = Math.max(0, duracionMs);
    this.totalRebuilds++;
    this.ultimoRebuildMs = d;
    this.acumuladoRebuildMs += d;
  }

  getMetrics() {
    const totalRequests = this.cacheHits + this.cacheMisses;
    const sinMuestras = totalRequests === 0;
    const hitRatio = totalRequests > 0 ? (this.cacheHits / totalRequests) * 100 : 0;

    return {
      totalTilesEnCache: this.tileCache.size,
      cacheHits: this.cacheHits,
      cacheMisses: this.cacheMisses,
      sinMuestras,
      hitRatioPorcentaje: hitRatio,
      ultimoRebuildMs: this.ultimoRebuildMs,
      promedioRebuildMs: this.totalRebuilds > 0 ? this.acumuladoRebuildMs / this.totalRebuilds : 0,
      totalRebuilds: this.totalRebuilds,
      memoriaTilesMb: this.usedBytes / (1024 * 1024),
    };
  }
}
