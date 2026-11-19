/**
 * MOTOR A: CANVAS 2D NATIVO OPTIMIZADO
 * Renderizado de alta velocidad con culling espacial estricto, LOD dinámico y batching horizontal.
 */

import { CELL_METERS, GRID_SIZE, CELL_STATE } from '../state.js';

export class Canvas2DRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false, desynchronized: true });
    this.name = 'Canvas 2D';
    this.type = 'canvas2d';
    this.lastRenderMetrics = {
      drawCalls: 0,
      renderedRects: 0,
      renderDurationMs: 0
    };
  }

  resize(width, height) {
    this.canvas.width = width;
    this.canvas.height = height;
  }

  destroy() {
    // Liberar recursos
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
  }

  render(dataset, camera) {
    const t0 = performance.now();
    const { ctx, canvas } = this;
    const w = canvas.width;
    const h = canvas.height;

    // Métricas del viewport visible
    const bounds = dataset.getScreenBounds(camera, w, h);
    const { minCellX, maxCellX, minCellY, maxCellY } = bounds;

    // 1. Fondo general del lienzo
    ctx.fillStyle = '#0f172a'; // Slate oscuro empresarial
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    // Aplicar transformación métrica de la cámara (panX, panY, zoom)
    ctx.translate(camera.x, camera.y);
    ctx.scale(camera.zoom, camera.zoom);

    // 2. Fondo del almacén (100 x 100 m)
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, 0, 100, 100);

    // 3. LOD de Cuadrícula
    const cellPixels = CELL_METERS * camera.zoom;
    this.renderGrid(ctx, camera, bounds, cellPixels);

    // 4. Zonas CAD guardadas del piso actual
    this.renderCadZones(ctx, dataset.cadZones[dataset.currentFloor]);

    // 5. Celdas ocupadas / reservadas (con batching horizontal para máxima velocidad)
    let renderedRects = this.renderOccupancy(ctx, dataset, minCellX, maxCellX, minCellY, maxCellY);

    // 6. Selección activa (celdas seleccionadas y caja de selección)
    this.renderSelection(ctx, dataset, camera);

    // 7. Zona CAD en proceso de dibujo
    if (dataset.drawingRect) {
      this.renderDrawingPreview(ctx, dataset.drawingRect);
    }

    ctx.restore();

    const t1 = performance.now();
    this.lastRenderMetrics = {
      drawCalls: 12,
      renderedRects,
      renderDurationMs: t1 - t0,
      visibleCells: bounds.visibleCellsCount
    };

    return this.lastRenderMetrics;
  }

  renderGrid(ctx, camera, bounds, cellPixels) {
    ctx.save();
    
    // Nivel 3: Cuadrícula mayor cada 5 metros (siempre visible o cuando zoom es bajo)
    ctx.lineWidth = 1 / camera.zoom;
    ctx.strokeStyle = '#334155';
    ctx.beginPath();
    for (let x = 0; x <= 100; x += 5) {
      ctx.moveTo(x, 0); ctx.lineTo(x, 100);
    }
    for (let y = 0; y <= 100; y += 5) {
      ctx.moveTo(0, y); ctx.lineTo(100, y);
    }
    ctx.stroke();

    // Nivel 2: Cuadrícula cada 1 metro (si cellPixels >= 2px)
    if (cellPixels >= 2) {
      ctx.strokeStyle = '#1e293b';
      ctx.beginPath();
      const minX = Math.max(0, Math.floor(bounds.minMetersX));
      const maxX = Math.min(100, Math.ceil(bounds.maxMetersX));
      const minY = Math.max(0, Math.floor(bounds.minMetersY));
      const maxY = Math.min(100, Math.ceil(bounds.maxMetersY));

      for (let x = minX; x <= maxX; x += 1) {
        if (x % 5 !== 0) { ctx.moveTo(x, 0); ctx.lineTo(x, 100); }
      }
      for (let y = minY; y <= maxY; y += 1) {
        if (y % 5 !== 0) { ctx.moveTo(0, y); ctx.lineTo(100, y); }
      }
      ctx.stroke();
    }

    // Nivel 1: Cuadrícula de precisión 10 cm (0.10 m) - Solo cuando cellPixels >= 7px
    if (cellPixels >= 7) {
      ctx.strokeStyle = 'rgba(71, 85, 105, 0.4)';
      ctx.beginPath();
      const minX = Math.max(0, bounds.minCellX * CELL_METERS);
      const maxX = Math.min(100, (bounds.maxCellX + 1) * CELL_METERS);
      const minY = Math.max(0, bounds.minCellY * CELL_METERS);
      const maxY = Math.min(100, (bounds.maxCellY + 1) * CELL_METERS);

      for (let x = minX; x <= maxX; x += CELL_METERS) {
        if (Math.round(x) !== x) { ctx.moveTo(x, minY); ctx.lineTo(x, maxY); }
      }
      for (let y = minY; y <= maxY; y += CELL_METERS) {
        if (Math.round(y) !== y) { ctx.moveTo(minX, y); ctx.lineTo(maxX, y); }
      }
      ctx.stroke();
    }

    ctx.restore();
  }

  renderOccupancy(ctx, dataset, minX, maxX, minY, maxY) {
    const floorGrid = dataset.floors[dataset.currentFloor];
    let renderedCount = 0;

    // Batching horizontal: une celdas consecutivas en una sola llamada a fillRect
    ctx.fillStyle = '#f59e0b'; // Ámbar/Naranja ocupado oficial SGO Los Andes

    for (let cy = minY; cy <= maxY; cy++) {
      const rowOffset = cy * GRID_SIZE;
      let runStart = -1;
      let runLength = 0;

      for (let cx = minX; cx <= maxX; cx++) {
        const val = floorGrid[rowOffset + cx];
        if (val === CELL_STATE.OCUPADA) {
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
            renderedCount++;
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
        renderedCount++;
      }
    }

    // Renderizar reservadas/bloqueadas si existen
    ctx.fillStyle = '#ef4444'; // Rojo bloqueo
    for (let cy = minY; cy <= maxY; cy++) {
      const rowOffset = cy * GRID_SIZE;
      for (let cx = minX; cx <= maxX; cx++) {
        if (floorGrid[rowOffset + cx] === CELL_STATE.BLOQUEADA) {
          ctx.fillRect(cx * CELL_METERS, cy * CELL_METERS, CELL_METERS, CELL_METERS);
          renderedCount++;
        }
      }
    }

    return renderedCount;
  }

  renderCadZones(ctx, zones) {
    if (!zones || zones.length === 0) return;
    ctx.save();
    for (const z of zones) {
      // Relleno translúcido
      ctx.fillStyle = z.color ? `${z.color}22` : 'rgba(59, 130, 246, 0.15)';
      ctx.fillRect(z.x, z.y, z.w, z.h);

      // Borde CAD
      ctx.lineWidth = 0.2; // 20 cm en escala real
      ctx.strokeStyle = z.color || '#3b82f6';
      ctx.strokeRect(z.x, z.y, z.w, z.h);

      // Texto métrico CAD
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '1.2px sans-serif';
      ctx.fillText(`${z.name} (${z.w.toFixed(1)} x ${z.h.toFixed(1)} m)`, z.x + 0.5, z.y + 2.0);
    }
    ctx.restore();
  }

  renderSelection(ctx, dataset, camera) {
    // 1. Celdas seleccionadas puntuales
    if (dataset.selectedCells.size > 0) {
      ctx.fillStyle = 'rgba(59, 130, 246, 0.6)';
      ctx.strokeStyle = '#60a5fa';
      ctx.lineWidth = 1 / camera.zoom;
      
      for (const idx of dataset.selectedCells) {
        const cx = idx % GRID_SIZE;
        const cy = Math.floor(idx / GRID_SIZE);
        ctx.fillRect(cx * CELL_METERS, cy * CELL_METERS, CELL_METERS, CELL_METERS);
        ctx.strokeRect(cx * CELL_METERS, cy * CELL_METERS, CELL_METERS, CELL_METERS);
      }
    }

    // 2. Rectángulo de selección en arrastre
    if (dataset.selectionBox) {
      const box = dataset.selectionBox;
      const x = Math.min(box.startX, box.currentX);
      const y = Math.min(box.startY, box.currentY);
      const w = Math.abs(box.currentX - box.startX);
      const h = Math.abs(box.currentY - box.startY);

      ctx.save();
      ctx.fillStyle = 'rgba(59, 130, 246, 0.2)';
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = '#3b82f6';
      ctx.lineWidth = 2 / camera.zoom;
      ctx.setLineDash([4 / camera.zoom, 4 / camera.zoom]);
      ctx.strokeRect(x, y, w, h);
      ctx.restore();
    }
  }

  renderDrawingPreview(ctx, rect) {
    const x = Math.min(rect.startX, rect.currentX);
    const y = Math.min(rect.startY, rect.currentY);
    const w = Math.abs(rect.currentX - rect.startX);
    const h = Math.abs(rect.currentY - rect.startY);

    ctx.save();
    ctx.fillStyle = 'rgba(16, 185, 129, 0.25)'; // Verde esmeralda de nueva zona
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#10b981';
    ctx.lineWidth = 2 / ctx.getTransform().a;
    ctx.strokeRect(x, y, w, h);

    // Cotas métricas en tiempo real
    ctx.fillStyle = '#ffffff';
    ctx.font = '1.4px sans-serif';
    ctx.fillText(`${w.toFixed(2)} m x ${h.toFixed(2)} m (${(w * h).toFixed(1)} m²)`, x + 0.3, y - 0.4);
    ctx.restore();
  }
}
