/**
 * MOTOR B: KONVA.JS OPTIMIZADO
 * Implementación estructurada con Stage, FastLayer, custom shapes con sceneFunc y culling.
 */

import Konva from 'konva';
import { CELL_METERS, GRID_SIZE, CELL_STATE } from '../state.js';

export class KonvaRenderer {
  constructor(container) {
    this.container = container;
    this.name = 'Konva.js';
    this.type = 'konva';
    
    // Crear el Stage de Konva
    this.stage = new Konva.Stage({
      container: container,
      width: container.clientWidth || 800,
      height: container.clientHeight || 600
    });

    // Capa de fondo y cuadrícula
    this.bgLayer = new Konva.FastLayer({ listening: false });
    
    // Capa de ocupación e inventario
    this.occupancyLayer = new Konva.FastLayer({ listening: false });
    
    // Capa interactiva CAD y selección
    this.interactiveLayer = new Konva.Layer({ listening: false });

    this.stage.add(this.bgLayer);
    this.stage.add(this.occupancyLayer);
    this.stage.add(this.interactiveLayer);

    // Formas personalizadas de alto rendimiento
    this.setupCustomShapes();

    this.lastRenderMetrics = {
      drawCalls: 0,
      renderedRects: 0,
      renderDurationMs: 0
    };
  }

  setupCustomShapes() {
    const self = this;

    // Fondo del almacén y rejilla LOD
    this.gridShape = new Konva.Shape({
      sceneFunc(context, shape) {
        if (!self.currentCamera || !self.currentDataset) return;
        const camera = self.currentCamera;
        const dataset = self.currentDataset;
        const bounds = dataset.getScreenBounds(camera, self.stage.width(), self.stage.height());
        const cellPixels = CELL_METERS * camera.zoom;
        const ctx = context._context;

        // Fondo 100 x 100 m
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(0, 0, 100, 100);

        // Nivel 3: Cuadrícula cada 5 m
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

        // Nivel 2: Cuadrícula cada 1 m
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

        // Nivel 1: Cuadrícula fina 10 cm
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
      }
    });
    this.bgLayer.add(this.gridShape);

    // Forma personalizada para celdas ocupadas con run-length batching
    this.occupancyShape = new Konva.Shape({
      sceneFunc(context, shape) {
        if (!self.currentCamera || !self.currentDataset) return;
        const camera = self.currentCamera;
        const dataset = self.currentDataset;
        const bounds = dataset.getScreenBounds(camera, self.stage.width(), self.stage.height());
        const { minCellX, maxCellX, minCellY, maxCellY } = bounds;
        const floorGrid = dataset.floors[dataset.currentFloor];
        const ctx = context._context;

        let renderedCount = 0;
        ctx.fillStyle = '#f59e0b'; // Ámbar

        for (let cy = minCellY; cy <= maxCellY; cy++) {
          const rowOffset = cy * GRID_SIZE;
          let runStart = -1;
          let runLength = 0;

          for (let cx = minCellX; cx <= maxCellX; cx++) {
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
        self._renderedRects = renderedCount;
      }
    });
    this.occupancyLayer.add(this.occupancyShape);

    // Forma interactiva para zonas CAD, selección y dibujo
    this.interactiveShape = new Konva.Shape({
      sceneFunc(context, shape) {
        if (!self.currentCamera || !self.currentDataset) return;
        const camera = self.currentCamera;
        const dataset = self.currentDataset;
        const ctx = context._context;

        // Zonas CAD
        const zones = dataset.cadZones[dataset.currentFloor];
        if (zones && zones.length > 0) {
          for (const z of zones) {
            ctx.fillStyle = z.color ? `${z.color}22` : 'rgba(59, 130, 246, 0.15)';
            ctx.fillRect(z.x, z.y, z.w, z.h);
            ctx.lineWidth = 0.2;
            ctx.strokeStyle = z.color || '#3b82f6';
            ctx.strokeRect(z.x, z.y, z.w, z.h);
            ctx.fillStyle = '#e2e8f0';
            ctx.font = '1.2px sans-serif';
            ctx.fillText(`${z.name} (${z.w.toFixed(1)} x ${z.h.toFixed(1)} m)`, z.x + 0.5, z.y + 2.0);
          }
        }

        // Selección puntual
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

        // Rectángulo de selección en arrastre
        if (dataset.selectionBox) {
          const box = dataset.selectionBox;
          const x = Math.min(box.startX, box.currentX);
          const y = Math.min(box.startY, box.currentY);
          const w = Math.abs(box.currentX - box.startX);
          const h = Math.abs(box.currentY - box.startY);
          ctx.fillStyle = 'rgba(59, 130, 246, 0.2)';
          ctx.fillRect(x, y, w, h);
          ctx.strokeStyle = '#3b82f6';
          ctx.lineWidth = 2 / camera.zoom;
          ctx.setLineDash([4 / camera.zoom, 4 / camera.zoom]);
          ctx.strokeRect(x, y, w, h);
          ctx.setLineDash([]);
        }

        // Previsualizador CAD
        if (dataset.drawingRect) {
          const rect = dataset.drawingRect;
          const x = Math.min(rect.startX, rect.currentX);
          const y = Math.min(rect.startY, rect.currentY);
          const w = Math.abs(rect.currentX - rect.startX);
          const h = Math.abs(rect.currentY - rect.startY);
          ctx.fillStyle = 'rgba(16, 185, 129, 0.25)';
          ctx.fillRect(x, y, w, h);
          ctx.strokeStyle = '#10b981';
          ctx.lineWidth = 2 / camera.zoom;
          ctx.strokeRect(x, y, w, h);
          ctx.fillStyle = '#ffffff';
          ctx.font = '1.4px sans-serif';
          ctx.fillText(`${w.toFixed(2)} m x ${h.toFixed(2)} m (${(w * h).toFixed(1)} m²)`, x + 0.3, y - 0.4);
        }
      }
    });
    this.interactiveLayer.add(this.interactiveShape);
  }

  resize(width, height) {
    this.stage.width(width);
    this.stage.height(height);
  }

  destroy() {
    this.stage.destroy();
  }

  render(dataset, camera) {
    const t0 = performance.now();
    this.currentDataset = dataset;
    this.currentCamera = camera;

    // Aplicar transformaciones al stage
    this.stage.position({ x: camera.x, y: camera.y });
    this.stage.scale({ x: camera.zoom, y: camera.zoom });

    // Redibujar capas
    this.stage.batchDraw();

    const t1 = performance.now();
    this.lastRenderMetrics = {
      drawCalls: 6,
      renderedRects: this._renderedRects || 0,
      renderDurationMs: t1 - t0
    };
    return this.lastRenderMetrics;
  }
}
