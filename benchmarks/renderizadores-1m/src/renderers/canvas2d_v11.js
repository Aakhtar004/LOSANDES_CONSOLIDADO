/**
 * MOTOR D: CANVAS 2D V11 ALTO RENDIMIENTO (HAL-076 / HAL-078.2)
 * Arquitectura multicapa, dirty-frame en reposo, spatial tiling 8x8 (125x125),
 * agregación visual por LOD (5x5, 2x2 con mapeo exacto 62.5, 1x1 texel, LOD 3 fusión 2D streaming)
 * Sistema de Gestión Operativa — Los Andes de América
 */

import { CELL_METERS, GRID_SIZE, CELL_STATE, TILE_CELLS, TILE_GRID } from '../state.js';

const TILE_METERS = TILE_CELLS * CELL_METERS; // 12.5 m exactos en binario IEEE-754
const MAX_CACHED_TILES = 192; // 3 tiers * 64 tiles/piso o 1 tier en los 3 pisos (< 12 MiB)

const IS_LITTLE_ENDIAN = (() => {
  const buf = new ArrayBuffer(4);
  new Uint32Array(buf)[0] = 0x0a0b0c0d;
  return new Uint8Array(buf)[0] === 0x0d;
})();

const AMBER_R = 239; // #efb151 corporativo SGO innegociable
const AMBER_G = 177;
const AMBER_B = 81;

function packAmberPixel(alpha) {
  if (alpha <= 0) return 0;
  const a = alpha > 255 ? 255 : alpha | 0;
  return ((a << 24) | (AMBER_B << 16) | (AMBER_G << 8) | AMBER_R) >>> 0;
}

function writeRgbaPixel(buf8, byteOffset, alpha) {
  if (alpha <= 0) {
    buf8[byteOffset] = 0;
    buf8[byteOffset + 1] = 0;
    buf8[byteOffset + 2] = 0;
    buf8[byteOffset + 3] = 0;
    return;
  }
  buf8[byteOffset] = AMBER_R;
  buf8[byteOffset + 1] = AMBER_G;
  buf8[byteOffset + 2] = AMBER_B;
  buf8[byteOffset + 3] = alpha > 255 ? 255 : alpha | 0;
}

export class Canvas2DV11Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false, desynchronized: true });
    this.name = 'Canvas 2D V11 (Opt)';
    this.type = 'canvas2d_v11';

    // Caché LRU O(1) por orden de inserción en Map: `${floor}|l${lod}|${tx}_${ty}`
    this.tileCache = new Map();
    this.cacheHits = 0;
    this.cacheMisses = 0;

    // Búferes preasignados para fusión 2D streaming sin GC en LOD 3 (ancho <= 1000 => máx 500 tramos/fila)
    this._prevStart = new Int32Array(512);
    this._prevEnd = new Int32Array(512);
    this._prevTop = new Int32Array(512);
    this._currStart = new Int32Array(512);
    this._currEnd = new Int32Array(512);
    this._currTop = new Int32Array(512);

    // Estado de reposo inteligente (Dirty Frame)
    this.hasValidFrame = false;
    this.lastFrameState = null;

    // LOD con Histéresis (±0.08 px en microcellPx)
    this.currentLodStep = 10;
    this.currentOccLod = 0; // 0: 5x5, 1: 2x2, 2: 1x1 texel, 3: RLE 2D vectorial
    this.lastZoom = 6.0;

    this.lastRenderMetrics = {
      drawCalls: 0,
      renderedRects: 0,
      renderDurationMs: 0,
      rebuildDurationMs: 0,
      cacheHits: 0,
      cacheMisses: 0,
      tilesVisible: 0,
      tilesCached: 0,
      lodTier: 0,
      idleSkipped: false,
    };
  }

  resize(width, height) {
    this.canvas.width = width;
    this.canvas.height = height;
    this.hasValidFrame = false;
    this.lastFrameState = null;
  }

  destroy() {
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    for (const entry of this.tileCache.values()) {
      if (entry.canvas) {
        entry.canvas.width = 0;
        entry.canvas.height = 0;
      }
    }
    this.tileCache.clear();
    this.hasValidFrame = false;
    this.lastFrameState = null;
  }

  determinarLodStep(zoom) {
    const microcellPx = CELL_METERS * zoom;
    if (microcellPx >= 12) return 1; // 10cm visible
    if (microcellPx >= 4) return 5;  // 50cm visible
    if (microcellPx >= 1.5) return 10; // 1m visible
    return 50; // 5m panorámico
  }

  /**
   * 4 niveles visuales de agregación con histéresis ±0.08 px y salto directo multi-tier:
   * - LOD 0: 5x5 (25x25 texels/tile) si microcellPx < 1.20
   * - LOD 1: 2x2 (63x63 texels/tile) si 1.20 <= microcellPx < 2.80
   * - LOD 2: 1x1 texel (125x125 texels/tile) si 2.80 <= microcellPx < 7.00
   * - LOD 3: Vectorial RLE+2D exacto si microcellPx >= 7.00
   */
  determinarTierOcupacion(zoom) {
    const microcellPx = CELL_METERS * zoom;
    const up1 = this.currentOccLod >= 1 ? 1.12 : 1.28;
    const up2 = this.currentOccLod >= 2 ? 2.72 : 2.88;
    const up3 = this.currentOccLod >= 3 ? 6.92 : 7.08;
    if (microcellPx >= up3) this.currentOccLod = 3;
    else if (microcellPx >= up2) this.currentOccLod = 2;
    else if (microcellPx >= up1) this.currentOccLod = 1;
    else this.currentOccLod = 0;
    return this.currentOccLod;
  }

  obtenerOCrearSlotTile(key, texW, texH) {
    let slot = this.tileCache.get(key);
    if (slot) {
      // Promover LRU O(1)
      this.tileCache.delete(key);
      this.tileCache.set(key, slot);
      return slot;
    }

    if (this.tileCache.size >= MAX_CACHED_TILES) {
      const oldestKey = this.tileCache.keys().next().value;
      if (oldestKey !== undefined) {
        const evicted = this.tileCache.get(oldestKey);
        this.tileCache.delete(oldestKey);
        if (evicted && evicted.canvas) {
          evicted.canvas.width = 0;
          evicted.canvas.height = 0;
        }
      }
    }

    const canvas = document.createElement('canvas');
    canvas.width = texW;
    canvas.height = texH;
    const tctx = canvas.getContext('2d', { alpha: true });
    const imgData = tctx.createImageData(texW, texH);
    const u32 = IS_LITTLE_ENDIAN ? new Uint32Array(imgData.data.buffer) : null;
    slot = {
      key,
      canvas,
      ctx: tctx,
      imgData,
      u32,
      version: -1,
      isEmpty: true,
    };
    this.tileCache.set(key, slot);
    return slot;
  }

  construirTileMipmap(slot, floorData, tx, ty, lodTier, tileVersion) {
    const baseCol = tx * TILE_CELLS;
    const baseRow = ty * TILE_CELLS;
    const u32 = slot.u32;
    const bytes = slot.imgData.data;
    let occTotal = 0;

    if (lodTier === 0) {
      // LOD 0: 25 x 25 bloques de 5 x 5 microceldas
      const W = 25;
      for (let by = 0; by < W; by++) {
        const r0 = baseRow + by * 5;
        for (let bx = 0; bx < W; bx++) {
          const c0 = baseCol + bx * 5;
          let occ = 0;
          for (let dy = 0; dy < 5; dy++) {
            const rowOff = (r0 + dy) * GRID_SIZE + c0;
            if (floorData[rowOff] === CELL_STATE.OCUPADA) occ++;
            if (floorData[rowOff + 1] === CELL_STATE.OCUPADA) occ++;
            if (floorData[rowOff + 2] === CELL_STATE.OCUPADA) occ++;
            if (floorData[rowOff + 3] === CELL_STATE.OCUPADA) occ++;
            if (floorData[rowOff + 4] === CELL_STATE.OCUPADA) occ++;
          }
          occTotal += occ;
          const alpha = occ > 0 ? Math.max(64, Math.round((occ * 255) / 25)) : 0;
          const pIdx = by * W + bx;
          if (u32) u32[pIdx] = packAmberPixel(alpha);
          else writeRgbaPixel(bytes, pIdx << 2, alpha);
        }
      }
    } else if (lodTier === 1) {
      // LOD 1: 63 x 63 bloques de 2 x 2 (con denominador real den ∈ {4,2,1} en borde 124)
      const W = 63;
      for (let by = 0; by < W; by++) {
        const r0 = baseRow + by * 2;
        const hCells = by < 62 ? 2 : 1;
        for (let bx = 0; bx < W; bx++) {
          const c0 = baseCol + bx * 2;
          const wCells = bx < 62 ? 2 : 1;
          const den = wCells * hCells;
          const row0Off = r0 * GRID_SIZE + c0;
          let occ = 0;
          if (floorData[row0Off] === CELL_STATE.OCUPADA) occ++;
          if (wCells === 2 && floorData[row0Off + 1] === CELL_STATE.OCUPADA) occ++;
          if (hCells === 2) {
            const row1Off = row0Off + GRID_SIZE;
            if (floorData[row1Off] === CELL_STATE.OCUPADA) occ++;
            if (wCells === 2 && floorData[row1Off + 1] === CELL_STATE.OCUPADA) occ++;
          }
          occTotal += occ;
          const alpha = occ > 0 ? Math.max(85, Math.round((occ * 255) / den)) : 0;
          const pIdx = by * W + bx;
          if (u32) u32[pIdx] = packAmberPixel(alpha);
          else writeRgbaPixel(bytes, pIdx << 2, alpha);
        }
      }
    } else {
      // LOD 2: 125 x 125 texels exactos 10x10 cm
      const W = TILE_CELLS;
      const amberU32 = packAmberPixel(255);
      for (let dy = 0; dy < W; dy++) {
        const srcRow = (baseRow + dy) * GRID_SIZE + baseCol;
        const dstRow = dy * W;
        for (let dx = 0; dx < W; dx++) {
          const isOcc = floorData[srcRow + dx] === CELL_STATE.OCUPADA;
          if (isOcc) occTotal++;
          const pIdx = dstRow + dx;
          if (u32) u32[pIdx] = isOcc ? amberU32 : 0;
          else writeRgbaPixel(bytes, pIdx << 2, isOcc ? 255 : 0);
        }
      }
    }

    slot.version = tileVersion;
    slot.isEmpty = occTotal === 0;
    if (!slot.isEmpty) {
      slot.ctx.putImageData(slot.imgData, 0, 0);
    }
  }

  _mismaFirmaEstado(dataset, camera, w, h) {
    if (!this.hasValidFrame || !this.lastFrameState) return false;
    const prev = this.lastFrameState;
    const floor = dataset.currentFloor;
    const fVer = dataset.floorVersion ? dataset.floorVersion[floor] : 0;
    const cVer = dataset.cadVersion ? dataset.cadVersion[floor] : 0;
    const sb = dataset.selectionBox;
    const dr = dataset.drawingRect;
    return (
      prev.w === w &&
      prev.h === h &&
      prev.camX === camera.x &&
      prev.camY === camera.y &&
      prev.zoom === camera.zoom &&
      prev.floor === floor &&
      prev.fVer === fVer &&
      prev.cVer === cVer &&
      prev.cadLen === dataset.cadZones[floor].length &&
      prev.selSize === dataset.selectedCells.size &&
      prev.hasSb === Boolean(sb) &&
      (!sb || (prev.sbSx === sb.startX && prev.sbSy === sb.startY && prev.sbCx === sb.currentX && prev.sbCy === sb.currentY)) &&
      prev.hasDr === Boolean(dr) &&
      (!dr || (prev.drSx === dr.startX && prev.drSy === dr.startY && prev.drCx === dr.currentX && prev.drCy === dr.currentY))
    );
  }

  _guardarFirmaEstado(dataset, camera, w, h) {
    const floor = dataset.currentFloor;
    const fVer = dataset.floorVersion ? dataset.floorVersion[floor] : 0;
    const cVer = dataset.cadVersion ? dataset.cadVersion[floor] : 0;
    const sb = dataset.selectionBox;
    const dr = dataset.drawingRect;
    this.lastFrameState = {
      w,
      h,
      camX: camera.x,
      camY: camera.y,
      zoom: camera.zoom,
      floor,
      fVer,
      cVer,
      cadLen: dataset.cadZones[floor].length,
      selSize: dataset.selectedCells.size,
      hasSb: Boolean(sb),
      sbSx: sb ? sb.startX : 0,
      sbSy: sb ? sb.startY : 0,
      sbCx: sb ? sb.currentX : 0,
      sbCy: sb ? sb.currentY : 0,
      hasDr: Boolean(dr),
      drSx: dr ? dr.startX : 0,
      drSy: dr ? dr.startY : 0,
      drCx: dr ? dr.currentX : 0,
      drCy: dr ? dr.currentY : 0,
    };
    this.hasValidFrame = true;
  }

  render(dataset, camera) {
    const t0 = performance.now();
    const { ctx, canvas } = this;
    const w = canvas.width;
    const h = canvas.height;

    if (this._mismaFirmaEstado(dataset, camera, w, h)) {
      const tIdle = performance.now();
      this.lastRenderMetrics = {
        ...this.lastRenderMetrics,
        drawCalls: 0,
        renderedRects: 0,
        renderDurationMs: tIdle - t0,
        rebuildDurationMs: 0,
        idleSkipped: true,
        tilesCached: this.tileCache.size,
      };
      return;
    }

    let drawCalls = 0;

    // 1. Viewport Culling estricto
    const bounds = dataset.getScreenBounds(camera, w, h);
    const { minCellX, maxCellX, minCellY, maxCellY } = bounds;

    // Fondo general del viewport
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, w, h);
    drawCalls++;

    ctx.save();
    ctx.translate(camera.x, camera.y);
    ctx.scale(camera.zoom, camera.zoom);

    // 2. Fondo del almacén (100 x 100 m)
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, 0, 100, 100);
    drawCalls++;

    // 3. Cuadrícula con LOD y Trazado Único
    const lodStep = this.determinarLodStep(camera.zoom);
    drawCalls += this.renderGridV11(ctx, bounds, lodStep);

    // 4. Zonas CAD del piso (coordenadas reales en metros)
    drawCalls += this.renderCadZonesV11(ctx, dataset.cadZones[dataset.currentFloor]);

    // 5. Ocupación con Spatial Tiling 8x8 + Agregación Visual LOD (0/1/2) o Fusión 2D Streaming (LOD 3)
    const occRes = this.renderOccupancyTiledV11(ctx, dataset, camera, w, h);
    drawCalls += occRes.calls;

    // 6. Selección activa (culling + Path2D)
    drawCalls += this.renderSelectionV11(ctx, dataset, bounds);

    // 7. Preview de dibujo CAD
    if (dataset.drawingRect) {
      drawCalls += this.renderDrawingPreviewV11(ctx, dataset.drawingRect);
    }

    ctx.restore();
    this._guardarFirmaEstado(dataset, camera, w, h);

    const t1 = performance.now();
    this.lastRenderMetrics = {
      drawCalls,
      renderedRects: occRes.rectsDrawn,
      renderDurationMs: t1 - t0,
      rebuildDurationMs: occRes.rebuildDurationMs,
      cacheHits: this.cacheHits,
      cacheMisses: this.cacheMisses,
      tilesVisible: occRes.tilesVisible,
      tilesCached: this.tileCache.size,
      lodTier: occRes.lodTier,
      idleSkipped: false,
    };
  }

  renderGridV11(ctx, bounds, lodStep) {
    const { minCellX, maxCellX, minCellY, maxCellY } = bounds;
    ctx.strokeStyle = lodStep <= 1 ? '#334155' : lodStep <= 5 ? '#243044' : '#1e293b';
    ctx.lineWidth = 1 / ctx.getTransform().a;

    ctx.beginPath();
    const startCol = Math.max(0, Math.floor(minCellX / lodStep) * lodStep);
    const endCol = Math.min(GRID_SIZE, Math.ceil((maxCellX + 1) / lodStep) * lodStep);
    const startRow = Math.max(0, Math.floor(minCellY / lodStep) * lodStep);
    const endRow = Math.min(GRID_SIZE, Math.ceil((maxCellY + 1) / lodStep) * lodStep);

    const xMinM = startCol * CELL_METERS;
    const xMaxM = endCol * CELL_METERS;
    const yMinM = startRow * CELL_METERS;
    const yMaxM = endRow * CELL_METERS;

    for (let c = startCol; c <= endCol; c += lodStep) {
      const x = c * CELL_METERS;
      ctx.moveTo(x, yMinM);
      ctx.lineTo(x, yMaxM);
    }
    for (let r = startRow; r <= endRow; r += lodStep) {
      const y = r * CELL_METERS;
      ctx.moveTo(xMinM, y);
      ctx.lineTo(xMaxM, y);
    }
    ctx.stroke();
    return 1;
  }

  renderCadZonesV11(ctx, zones) {
    if (!zones || zones.length === 0) return 0;
    let calls = 0;
    const lineW = 1.5 / ctx.getTransform().a;
    ctx.lineWidth = lineW;
    for (const z of zones) {
      ctx.fillStyle = z.color ? `${z.color}22` : 'rgba(59, 130, 246, 0.18)';
      ctx.fillRect(z.x, z.y, z.w, z.h);
      ctx.strokeStyle = z.color || '#3b82f6';
      ctx.strokeRect(z.x, z.y, z.w, z.h);
      calls += 2;
    }
    return calls;
  }

  renderOccupancyTiledV11(ctx, dataset, camera, viewW, viewH) {
    const lodTier = this.determinarTierOcupacion(camera.zoom);
    const floor = dataset.currentFloor;
    const floorData = dataset.floors[floor];

    if (lodTier === 3) {
      const bounds = dataset.getScreenBounds(camera, viewW, viewH);
      const tR0 = performance.now();
      const { rectsDrawn, calls } = this.renderOccupancyStreaming2DV11(
        ctx,
        floorData,
        bounds.minCellX,
        bounds.maxCellX,
        bounds.minCellY,
        bounds.maxCellY,
      );
      return {
        rectsDrawn,
        calls,
        rebuildDurationMs: performance.now() - tR0,
        tilesVisible: 1,
        lodTier,
      };
    }

    const minMetersX = -camera.x / camera.zoom;
    const minMetersY = -camera.y / camera.zoom;
    const maxMetersX = minMetersX + viewW / camera.zoom;
    const maxMetersY = minMetersY + viewH / camera.zoom;

    const minTx = Math.max(0, Math.floor(minMetersX / TILE_METERS));
    const maxTx = Math.min(TILE_GRID - 1, Math.ceil(maxMetersX / TILE_METERS) - 1);
    const minTy = Math.max(0, Math.floor(minMetersY / TILE_METERS));
    const maxTy = Math.min(TILE_GRID - 1, Math.ceil(maxMetersY / TILE_METERS) - 1);

    if (maxTx < minTx || maxTy < minTy) {
      return { rectsDrawn: 0, calls: 0, rebuildDurationMs: 0, tilesVisible: 0, lodTier };
    }

    const texSize = lodTier === 0 ? 25 : lodTier === 1 ? 63 : TILE_CELLS;
    const tileVersions = dataset.tileVersions ? dataset.tileVersions[floor] : null;
    const fallbackVer = dataset.floorVersion ? dataset.floorVersion[floor] : 1;

    let calls = 0;
    let rectsDrawn = 0;
    let rebuildDurationMs = 0;
    let tilesVisible = 0;

    const prevSmooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;

    for (let ty = minTy; ty <= maxTy; ty++) {
      const worldY = ty * TILE_METERS;
      for (let tx = minTx; tx <= maxTx; tx++) {
        tilesVisible++;
        const tileIdx = ty * TILE_GRID + tx;
        const tileVer = tileVersions ? tileVersions[tileIdx] : fallbackVer;
        const key = `${floor}|l${lodTier}|${tx}_${ty}`;
        const slot = this.obtenerOCrearSlotTile(key, texSize, texSize);

        if (slot.version === tileVer) {
          this.cacheHits++;
        } else {
          this.cacheMisses++;
          const tb0 = performance.now();
          this.construirTileMipmap(slot, floorData, tx, ty, lodTier, tileVer);
          rebuildDurationMs += performance.now() - tb0;
        }

        if (!slot.isEmpty) {
          const worldX = tx * TILE_METERS;
          if (lodTier === 1) {
            // 62.5 texels en 12.5 m = 0.20 m/texel exactos (manejo sin costura de la celda impar 124)
            ctx.drawImage(slot.canvas, 0, 0, 62.5, 62.5, worldX, worldY, TILE_METERS, TILE_METERS);
          } else {
            ctx.drawImage(slot.canvas, worldX, worldY, TILE_METERS, TILE_METERS);
          }
          calls++;
          rectsDrawn++;
        }
      }
    }

    ctx.imageSmoothingEnabled = prevSmooth;
    return { rectsDrawn, calls, rebuildDurationMs, tilesVisible, lodTier };
  }

  /**
   * LOD 3 (>= 7.0 px por microcelda): Run-Length Horizontal + Fusión Vertical 2D streaming sin GC.
   */
  renderOccupancyStreaming2DV11(ctx, floorData, minX, maxX, minY, maxY) {
    let rectsDrawn = 0;
    let calls = 0;
    ctx.fillStyle = '#efb151';

    let prevCount = 0;
    let prevS = this._prevStart;
    let prevE = this._prevEnd;
    let prevT = this._prevTop;
    let currS = this._currStart;
    let currE = this._currEnd;
    let currT = this._currTop;

    for (let cy = minY; cy <= maxY; cy++) {
      const rowOffset = cy * GRID_SIZE;
      let currCount = 0;
      let cx = minX;

      while (cx <= maxX) {
        if (floorData[rowOffset + cx] !== CELL_STATE.OCUPADA) {
          cx++;
          continue;
        }
        const runStart = cx;
        while (cx <= maxX && floorData[rowOffset + cx] === CELL_STATE.OCUPADA) {
          cx++;
        }
        currS[currCount] = runStart;
        currE[currCount] = cx - 1;
        currT[currCount] = cy;
        currCount++;
      }

      // Dos punteros sobre prev (ordenados por start) y curr (ordenados por start)
      let p = 0;
      let q = 0;
      while (p < prevCount && q < currCount) {
        const ps = prevS[p];
        const pe = prevE[p];
        const cs = currS[q];
        const ce = currE[q];

        if (ps === cs && pe === ce) {
          currT[q] = prevT[p]; // fusionar verticalmente
          p++;
          q++;
        } else if (ps < cs || (ps === cs && pe < ce)) {
          ctx.fillRect(
            ps * CELL_METERS,
            prevT[p] * CELL_METERS,
            (pe - ps + 1) * CELL_METERS,
            (cy - prevT[p]) * CELL_METERS,
          );
          rectsDrawn++;
          calls++;
          p++;
        } else {
          q++;
        }
      }

      while (p < prevCount) {
        const ps = prevS[p];
        const pe = prevE[p];
        ctx.fillRect(
          ps * CELL_METERS,
          prevT[p] * CELL_METERS,
          (pe - ps + 1) * CELL_METERS,
          (cy - prevT[p]) * CELL_METERS,
        );
        rectsDrawn++;
        calls++;
        p++;
      }

      // Intercambiar referencias de arreglos preasignados
      const ts = prevS; prevS = currS; currS = ts;
      const te = prevE; prevE = currE; currE = te;
      const tt = prevT; prevT = currT; currT = tt;
      prevCount = currCount;
    }

    // Vaciar tramos finales
    const endRow = maxY + 1;
    for (let p = 0; p < prevCount; p++) {
      const ps = prevS[p];
      const pe = prevE[p];
      ctx.fillRect(
        ps * CELL_METERS,
        prevT[p] * CELL_METERS,
        (pe - ps + 1) * CELL_METERS,
        (endRow - prevT[p]) * CELL_METERS,
      );
      rectsDrawn++;
      calls++;
    }

    return { rectsDrawn, calls };
  }

  renderSelectionV11(ctx, dataset, bounds) {
    let calls = 0;
    if (dataset.selectedCells.size > 0) {
      const { minCellX, maxCellX, minCellY, maxCellY } = bounds;
      const p2d = new Path2D();
      let any = false;
      for (const idx of dataset.selectedCells) {
        const c = idx % GRID_SIZE;
        const r = Math.floor(idx / GRID_SIZE);
        if (c < minCellX || c > maxCellX || r < minCellY || r > maxCellY) continue;
        p2d.rect(c * CELL_METERS, r * CELL_METERS, CELL_METERS, CELL_METERS);
        any = true;
      }
      if (any) {
        ctx.fillStyle = 'rgba(59, 130, 246, 0.45)';
        ctx.fill(p2d);
        calls++;
      }
    }

    if (dataset.selectionBox) {
      const { startX, startY, currentX, currentY } = dataset.selectionBox;
      const x = Math.min(startX, currentX);
      const y = Math.min(startY, currentY);
      const w = Math.abs(currentX - startX);
      const h = Math.abs(currentY - startY);

      ctx.fillStyle = 'rgba(59, 130, 246, 0.25)';
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = '#3b82f6';
      ctx.lineWidth = 1.5 / ctx.getTransform().a;
      ctx.strokeRect(x, y, w, h);
      calls += 2;
    }
    return calls;
  }

  renderDrawingPreviewV11(ctx, rect) {
    const { startX, startY, currentX, currentY, type } = rect;
    const x = Math.min(startX, currentX);
    const y = Math.min(startY, currentY);
    const w = Math.abs(currentX - startX);
    const h = Math.abs(currentY - startY);

    ctx.fillStyle = type === 'estiba' ? 'rgba(34, 197, 94, 0.35)' : 'rgba(59, 130, 246, 0.35)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = type === 'estiba' ? '#22c55e' : '#3b82f6';
    ctx.lineWidth = 2 / ctx.getTransform().a;
    ctx.strokeRect(x, y, w, h);
    return 2;
  }
}
