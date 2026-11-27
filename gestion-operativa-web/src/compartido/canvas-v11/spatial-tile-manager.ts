/**
 * HAL-076: SpatialTileManager (Fase D)
 * Subdivisión en tiles espaciales, caché LRU y renderizado incremental
 * Sistema de Gestión Operativa — Los Andes de América
 */

export interface TileKeyParams {
  almacenId: string;
  pisoId: string;
  revision: number;
  lod: number;
  tileX: number;
  tileY: number;
  versionOcupacion: number;
}

export interface TileData {
  key: string;
  tileX: number;
  tileY: number;
  canvas: HTMLCanvasElement | OffscreenCanvas;
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
  lastUsedTimestamp: number;
}

export class SpatialTileManager {
  readonly tileSize: number; // Ej: 64 celdas por lado (6.4m x 6.4m a 10cm)
  readonly maxCachedTiles: number;
  private tileCache: Map<string, TileData> = new Map();
  private cacheHits: number = 0;
  private cacheMisses: number = 0;

  constructor(tileSize: number = 64, maxCachedTiles: number = 128) {
    this.tileSize = Math.max(16, tileSize);
    this.maxCachedTiles = maxCachedTiles;
  }

  generarClaveTile(params: TileKeyParams): string {
    return `${params.almacenId}:${params.pisoId}:${params.revision}:${params.lod}:${params.tileX}_${params.tileY}:v${params.versionOcupacion}`;
  }

  obtenerTile(key: string): TileData | null {
    const tile = this.tileCache.get(key);
    if (tile) {
      tile.lastUsedTimestamp = performance.now();
      this.cacheHits++;
      return tile;
    }
    this.cacheMisses++;
    return null;
  }

  almacenarTile(key: string, tileX: number, tileY: number, canvas: HTMLCanvasElement | OffscreenCanvas, ctx: any) {
    if (this.tileCache.size >= this.maxCachedTiles) {
      this.evictLRU();
    }
    this.tileCache.set(key, {
      key,
      tileX,
      tileY,
      canvas,
      ctx,
      lastUsedTimestamp: performance.now(),
    });
  }

  private evictLRU() {
    let oldestKey: string | null = null;
    let oldestTime = Infinity;

    for (const [k, v] of this.tileCache.entries()) {
      if (v.lastUsedTimestamp < oldestTime) {
        oldestTime = v.lastUsedTimestamp;
        oldestKey = k;
      }
    }

    if (oldestKey) {
      this.tileCache.delete(oldestKey);
    }
  }

  /**
   * Invalida tiles correspondientes a una celda o región modificada
   */
  invalidarCelda(col: number, row: number) {
    const tileX = Math.floor(col / this.tileSize);
    const tileY = Math.floor(row / this.tileSize);
    const suffix = `${tileX}_${tileY}`;

    for (const key of Array.from(this.tileCache.keys())) {
      if (key.includes(suffix)) {
        this.tileCache.delete(key);
      }
    }
  }

  limpiarTodo() {
    this.tileCache.clear();
    this.cacheHits = 0;
    this.cacheMisses = 0;
  }

  registrarHitExterno() {
    this.cacheHits++;
  }

  registrarMissExterno() {
    this.cacheMisses++;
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
    };
  }
}
