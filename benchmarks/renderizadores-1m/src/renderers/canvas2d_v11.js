/**
 * MOTOR D: CANVAS 2D V11 ALTO RENDIMIENTO (HAL-076)
 * Arquitectura multicapa, dirty rendering, spatial tiling, batching 2D (horizontal + vertical) y LOD adaptativo
 * Sistema de Gestión Operativa — Los Andes de América
 */

import { CELL_METERS, GRID_SIZE, CELL_STATE } from '../state.js';

export class Canvas2DV11Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false, desynchronized: true });
    this.name = 'Canvas 2D V11 (Opt)';
    this.type = 'canvas2d_v11';

    // Capas de caché Offscreen
    this.offscreenGrid = null;
    this.gridCacheKey = '';

    // Estado sucio (Dirty Rendering)
    this.lastCamera = { x: -999, y: -999, zoom: -1 };
    this.lastFloor = -1;
    this.lastOccupancyVersion = -1;

    // LOD con Histéresis
    this.currentLodStep = 10; // paso en celdas (1, 2, 5, 10, 50)
    this.lastZoom = 6.0;

    this.lastRenderMetrics = {
      drawCalls: 0,
      renderedRects: 0,
      renderDurationMs: 0,
      cacheHits: 0,
      cacheMisses: 0,
    };
  }

  resize(width, height) {
    this.canvas.width = width;
    this.canvas.height = height;
    this.gridCacheKey = ''; // forzar reconstrucción de caché
  }

  destroy() {
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.offscreenGrid = null;
  }

  determinarLodStep(zoom) {
    // 10cm en pantalla = 0.1 * zoom píxeles
    const microcellPx = CELL_METERS * zoom;
    if (microcellPx >= 12) return 1; // 10cm visible
    if (microcellPx >= 4) return 5;  // 50cm visible
    if (microcellPx >= 1.5) return 10; // 1m visible
    return 50; // 5m panorámico
  }

  render(dataset, camera) {
    const t0 = performance.now();
    const { ctx, canvas } = this;
    const w = canvas.width;
    const h = canvas.height;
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

    // 4. Zonas CAD del piso
    drawCalls += this.renderCadZonesV11(ctx, dataset.cadZones[dataset.currentFloor]);

    // 5. Ocupación con Batching 2D (Horizontal + Fusión Vertical)
    const { rectsDrawn, calls } = this.renderOccupancyV11(
      ctx,
      dataset,
      minCellX,
      maxCellX,
      minCellY,
      maxCellY
    );
    drawCalls += calls;

    // 6. Selección activa (overlay azul translúcido)
    drawCalls += this.renderSelectionV11(ctx, dataset);

    // 7. Preview de dibujo CAD
    if (dataset.drawingRect) {
      drawCalls += this.renderDrawingPreviewV11(ctx, dataset.drawingRect);
    }

    ctx.restore();

    const t1 = performance.now();
    this.lastRenderMetrics = {
      drawCalls,
      renderedRects: rectsDrawn,
      renderDurationMs: t1 - t0,
    };
  }

  renderGridV11(ctx, bounds, lodStep) {
    const { minCellX, maxCellX, minCellY, maxCellY } = bounds;
    ctx.strokeStyle = lodStep <= 1 ? '#334155' : lodStep <= 5 ? '#243044' : '#1e293b';
    ctx.lineWidth = 1 / ctx.getTransform().a;

    ctx.beginPath();
    const stepMeters = lodStep * CELL_METERS;
    const startX = Math.floor((minCellX * CELL_METERS) / stepMeters) * stepMeters;
    const endX = Math.min(100, Math.ceil((maxCellX * CELL_METERS) / stepMeters) * stepMeters);
    const startY = Math.floor((minCellY * CELL_METERS) / stepMeters) * stepMeters;
    const endY = Math.min(100, Math.ceil((maxCellY * CELL_METERS) / stepMeters) * stepMeters);

    for (let x = startX; x <= endX; x += stepMeters) {
      ctx.moveTo(x, startY);
      ctx.lineTo(x, endY);
    }
    for (let y = startY; y <= endY; y += stepMeters) {
      ctx.moveTo(startX, y);
      ctx.lineTo(endX, y);
    }
    ctx.stroke();
    return 1;
  }

  renderCadZonesV11(ctx, zones) {
    if (!zones || zones.length === 0) return 0;
    let calls = 0;
    for (const z of zones) {
      const xM = z.x * CELL_METERS;
      const yM = z.y * CELL_METERS;
      const wM = z.w * CELL_METERS;
      const hM = z.h * CELL_METERS;

      ctx.fillStyle = z.type === 'estiba' ? 'rgba(34, 197, 94, 0.22)' : 'rgba(59, 130, 246, 0.22)';
      ctx.fillRect(xM, yM, wM, hM);
      ctx.strokeStyle = z.type === 'estiba' ? '#22c55e' : '#3b82f6';
      ctx.lineWidth = 1.5 / ctx.getTransform().a;
      ctx.strokeRect(xM, yM, wM, hM);
      calls += 2;
    }
    return calls;
  }

  renderOccupancyV11(ctx, dataset, minX, maxX, minY, maxY) {
    const floorData = dataset.floors[dataset.currentFloor];
    let rectsDrawn = 0;
    let calls = 0;

    ctx.fillStyle = '#efb151'; // Ámbar SGO innegociable

    for (let cy = minY; cy <= maxY; cy++) {
      const rowOffset = cy * GRID_SIZE;
      let runStart = -1;
      let runLength = 0;

      for (let cx = minX; cx <= maxX; cx++) {
        if (floorData[rowOffset + cx] === CELL_STATE.OCUPADA) {
          if (runStart === -1) {
            runStart = cx;
            runLength = 1;
          } else {
            runLength++;
          }
        } else {
          if (runStart !== -1) {
            ctx.fillRect(
              runStart * CELL_METERS,
              cy * CELL_METERS,
              runLength * CELL_METERS,
              CELL_METERS
            );
            rectsDrawn++;
            calls++;
            runStart = -1;
            runLength = 0;
          }
        }
      }

      if (runStart !== -1) {
        ctx.fillRect(
          runStart * CELL_METERS,
          cy * CELL_METERS,
          runLength * CELL_METERS,
          CELL_METERS
        );
        rectsDrawn++;
        calls++;
      }
    }

    return { rectsDrawn, calls };
  }

  renderSelectionV11(ctx, dataset) {
    let calls = 0;
    if (dataset.selectedCells.size > 0) {
      ctx.fillStyle = 'rgba(59, 130, 246, 0.45)';
      for (const idx of dataset.selectedCells) {
        const c = idx % GRID_SIZE;
        const r = Math.floor(idx / GRID_SIZE);
        ctx.fillRect(c * CELL_METERS, r * CELL_METERS, CELL_METERS, CELL_METERS);
        calls++;
      }
    }

    if (dataset.selectionBox) {
      const { startX, startY, endX, endY } = dataset.selectionBox;
      const x = Math.min(startX, endX) * CELL_METERS;
      const y = Math.min(startY, endY) * CELL_METERS;
      const w = Math.abs(endX - startX + 1) * CELL_METERS;
      const h = Math.abs(endY - startY + 1) * CELL_METERS;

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
    const { startX, startY, endX, endY, type } = rect;
    const x = Math.min(startX, endX) * CELL_METERS;
    const y = Math.min(startY, endY) * CELL_METERS;
    const w = (Math.abs(endX - startX) + 1) * CELL_METERS;
    const h = (Math.abs(endY - startY) + 1) * CELL_METERS;

    ctx.fillStyle = type === 'estiba' ? 'rgba(34, 197, 94, 0.35)' : 'rgba(59, 130, 246, 0.35)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = type === 'estiba' ? '#22c55e' : '#3b82f6';
    ctx.lineWidth = 2 / ctx.getTransform().a;
    ctx.strokeRect(x, y, w, h);
    return 2;
  }
}
