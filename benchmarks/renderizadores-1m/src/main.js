/**
 * CONTROLADOR PRINCIPAL DEL BENCHMARK
 * Sistema de Gestión Operativa Los Andes de América
 */

import { WarehouseDataset, CELL_METERS, GRID_SIZE, CELL_STATE } from './state.js';
import { Canvas2DRenderer } from './renderers/canvas2d.js';
import { Canvas2DV11Renderer } from './renderers/canvas2d_v11.js';
import { KonvaRenderer } from './renderers/konva.js';
import { PixiRenderer } from './renderers/pixi.js';

class BenchmarkController {
  constructor() {
    this.dataset = new WarehouseDataset();
    this.camera = {
      x: 50, // offset pantalla en px
      y: 50,
      zoom: 6.0 // 6 px por metro inicial
    };

    this.activeTool = 'pan'; // 'pan', 'select', 'cad', 'occupy', 'free'
    this.activeRendererName = 'canvas2d';
    this.currentRenderer = null;
    
    // Estadísticas y telemetría
    this.frameTimes = [];
    this.fpsHistory = [];
    this.latencies = {
      zoom: [],
      pan: [],
      select: [],
      draw: []
    };
    this.lastFrameTimestamp = performance.now();
    this.frameCount = 0;
    this.fpsDisplay = 60;

    // Estado del puntero
    this.isPointerDown = false;
    this.pointerStart = { x: 0, y: 0 };
    this.pointerCurrent = { x: 0, y: 0 };
    this.spacePressed = false;

    // Elementos DOM
    this.container = document.getElementById('viewport-container');
    this.canvas2dEl = document.getElementById('canvas2d-viewport');
    this.konvaContainerEl = document.getElementById('konva-container');
    this.pixiContainerEl = document.getElementById('pixi-container');

    // Inicializar dataset con densidad inicial de 25,000 ocupaciones (HAL-075)
    this.dataset.generateDensity(25000);

    // Inicializar renderizadores
    this.renderers = {
      canvas2d: new Canvas2DRenderer(this.canvas2dEl),
      canvas2d_v11: new Canvas2DV11Renderer(this.canvas2dEl),
      konva: new KonvaRenderer(this.konvaContainerEl),
      pixi: new PixiRenderer(this.pixiContainerEl)
    };

    this.currentRenderer = this.renderers.canvas2d;
    this.updateVisibility();

    // Eventos UI e interacción
    this.setupEvents();
    this.setupUI();
    this.fitToScreen();

    // Bucle de renderizado continuo para medición de FPS y telemetría
    this.startRenderLoop();

    // Exponer API global para Playwright
    this.exposeBenchmarkAPI();
  }

  updateVisibility() {
    this.canvas2dEl.style.display =
      (this.activeRendererName === 'canvas2d' || this.activeRendererName === 'canvas2d_v11')
        ? 'block'
        : 'none';
    this.konvaContainerEl.style.display = this.activeRendererName === 'konva' ? 'block' : 'none';
    this.pixiContainerEl.style.display = this.activeRendererName === 'pixi' ? 'block' : 'none';
  }

  switchRenderer(name) {
    if (!this.renderers[name]) return;
    this.activeRendererName = name;
    this.currentRenderer = this.renderers[name];
    this.updateVisibility();
    this.resizeViewports();
  }

  resizeViewports() {
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    for (const key in this.renderers) {
      this.renderers[key].resize(w, h);
    }
  }

  screenToMeters(screenX, screenY) {
    const rect = this.container.getBoundingClientRect();
    const px = screenX - rect.left;
    const py = screenY - rect.top;
    const meterX = (px - this.camera.x) / this.camera.zoom;
    const meterY = (py - this.camera.y) / this.camera.zoom;
    return { meterX, meterY };
  }

  metersToCell(meterX, meterY) {
    return {
      cellX: Math.floor(meterX / CELL_METERS),
      cellY: Math.floor(meterY / CELL_METERS)
    };
  }

  setupEvents() {
    window.addEventListener('resize', () => this.resizeViewports());

    // Tecla espacio para Pan temporal
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Space' && !this.spacePressed) {
        this.spacePressed = true;
        this.container.style.cursor = 'grab';
      }
    });
    window.addEventListener('keyup', (e) => {
      if (e.code === 'Space') {
        this.spacePressed = false;
        this.container.style.cursor = this.getToolCursor();
      }
    });

    // Zoom centrado hacia el cursor (HAL-077: normalización deltaMode y factor exponencial reversible)
    this.container.addEventListener('wheel', (e) => {
      e.preventDefault();
      const t0 = performance.now();
      const rect = this.container.getBoundingClientRect();
      const mouseX = e.clientX - rect.left;
      const mouseY = e.clientY - rect.top;

      let deltaPx = Number(e.deltaY) || 0;
      if (e.deltaMode === 1) deltaPx *= 16;
      else if (e.deltaMode === 2) deltaPx *= 400;
      deltaPx = Math.max(-360, Math.min(360, deltaPx));
      if (deltaPx === 0) return;

      const worldX = (mouseX - this.camera.x) / this.camera.zoom;
      const worldY = (mouseY - this.camera.y) / this.camera.zoom;

      const zoomFactor = Math.exp(-deltaPx * 0.0012);
      const newZoom = Math.min(100.0, Math.max(0.5, this.camera.zoom * zoomFactor));

      // Mantener posición del mundo exactamente bajo el cursor sin deriva
      this.camera.zoom = newZoom;
      this.camera.x = mouseX - worldX * newZoom;
      this.camera.y = mouseY - worldY * newZoom;

      const t1 = performance.now();
      this.latencies.zoom.push(t1 - t0);
      if (this.latencies.zoom.length > 200) this.latencies.zoom.shift();
    }, { passive: false });

    // Pointer events
    this.container.addEventListener('pointerdown', (e) => {
      this.isPointerDown = true;
      this.pointerStart = { x: e.clientX, y: e.clientY };
      this.pointerCurrent = { x: e.clientX, y: e.clientY };

      const { meterX, meterY } = this.screenToMeters(e.clientX, e.clientY);
      const isPan = this.activeTool === 'pan' || this.spacePressed || e.button === 1;

      if (isPan) {
        this.container.style.cursor = 'grabbing';
      } else if (this.activeTool === 'select') {
        const t0 = performance.now();
        // Iniciar caja de selección o selección puntual
        if (!e.shiftKey) {
          this.dataset.selectedCells.clear();
        }
        this.dataset.selectionBox = {
          startX: meterX,
          startY: meterY,
          currentX: meterX,
          currentY: meterY
        };
        const { cellX, cellY } = this.metersToCell(meterX, meterY);
        if (cellX >= 0 && cellX < GRID_SIZE && cellY >= 0 && cellY < GRID_SIZE) {
          this.dataset.selectedCells.add(cellY * GRID_SIZE + cellX);
        }
        const t1 = performance.now();
        this.latencies.select.push(t1 - t0);
        if (this.latencies.select.length > 200) this.latencies.select.shift();
      } else if (this.activeTool === 'cad') {
        const t0 = performance.now();
        // Snap al paso de 10 cm (0.10 m)
        const snapX = Math.round(meterX / CELL_METERS) * CELL_METERS;
        const snapY = Math.round(meterY / CELL_METERS) * CELL_METERS;
        this.dataset.drawingRect = {
          startX: snapX,
          startY: snapY,
          currentX: snapX,
          currentY: snapY
        };
        const t1 = performance.now();
        this.latencies.draw.push(t1 - t0);
      } else if (this.activeTool === 'occupy') {
        const { cellX, cellY } = this.metersToCell(meterX, meterY);
        this.dataset.setCell(cellX, cellY, CELL_STATE.OCUPADA);
      } else if (this.activeTool === 'free') {
        const { cellX, cellY } = this.metersToCell(meterX, meterY);
        this.dataset.setCell(cellX, cellY, CELL_STATE.VACIA);
      }
    });

    this.container.addEventListener('pointermove', (e) => {
      const { meterX, meterY } = this.screenToMeters(e.clientX, e.clientY);
      this.updateCursorHUD(meterX, meterY);

      if (!this.isPointerDown) return;

      const isPan = this.activeTool === 'pan' || this.spacePressed;
      if (isPan) {
        const t0 = performance.now();
        const dx = e.clientX - this.pointerCurrent.x;
        const dy = e.clientY - this.pointerCurrent.y;
        this.camera.x += dx;
        this.camera.y += dy;
        const t1 = performance.now();
        this.latencies.pan.push(t1 - t0);
        if (this.latencies.pan.length > 200) this.latencies.pan.shift();
      } else if (this.activeTool === 'select' && this.dataset.selectionBox) {
        this.dataset.selectionBox.currentX = meterX;
        this.dataset.selectionBox.currentY = meterY;
      } else if (this.activeTool === 'cad' && this.dataset.drawingRect) {
        const snapX = Math.round(meterX / CELL_METERS) * CELL_METERS;
        const snapY = Math.round(meterY / CELL_METERS) * CELL_METERS;
        this.dataset.drawingRect.currentX = snapX;
        this.dataset.drawingRect.currentY = snapY;
      } else if (this.activeTool === 'occupy') {
        const { cellX, cellY } = this.metersToCell(meterX, meterY);
        this.dataset.setCell(cellX, cellY, CELL_STATE.OCUPADA);
      } else if (this.activeTool === 'free') {
        const { cellX, cellY } = this.metersToCell(meterX, meterY);
        this.dataset.setCell(cellX, cellY, CELL_STATE.VACIA);
      }

      this.pointerCurrent = { x: e.clientX, y: e.clientY };
    });

    const finishPointer = (e) => {
      if (!this.isPointerDown) return;
      this.isPointerDown = false;
      this.container.style.cursor = this.getToolCursor();

      if (this.activeTool === 'select' && this.dataset.selectionBox) {
        const box = this.dataset.selectionBox;
        const x0 = Math.floor(Math.min(box.startX, box.currentX) / CELL_METERS);
        const x1 = Math.floor(Math.max(box.startX, box.currentX) / CELL_METERS);
        const y0 = Math.floor(Math.min(box.startY, box.currentY) / CELL_METERS);
        const y1 = Math.floor(Math.max(box.startY, box.currentY) / CELL_METERS);

        for (let y = Math.max(0, y0); y <= Math.min(GRID_SIZE - 1, y1); y++) {
          for (let x = Math.max(0, x0); x <= Math.min(GRID_SIZE - 1, x1); x++) {
            this.dataset.selectedCells.add(y * GRID_SIZE + x);
          }
        }
        this.dataset.selectionBox = null;
      } else if (this.activeTool === 'cad' && this.dataset.drawingRect) {
        const rect = this.dataset.drawingRect;
        const x = Math.min(rect.startX, rect.currentX);
        const y = Math.min(rect.startY, rect.currentY);
        const w = Math.abs(rect.currentX - rect.startX);
        const h = Math.abs(rect.currentY - rect.startY);

        if (w >= 0.5 && h >= 0.5) {
          const floor = this.dataset.currentFloor;
          this.dataset.cadZones[floor].push({
            id: `cad-${floor}-${Date.now()}`,
            name: `Zona CAD #${this.dataset.cadZones[floor].length + 1}`,
            x, y, w, h,
            color: '#10b981'
          });
          if (this.dataset.cadVersion) {
            this.dataset.cadVersion[floor] = (this.dataset.cadVersion[floor] + 1) >>> 0;
          }
        }
        this.dataset.drawingRect = null;
      }
    };

    this.container.addEventListener('pointerup', finishPointer);
    this.container.addEventListener('pointerleave', finishPointer);
  }

  getToolCursor() {
    if (this.activeTool === 'pan') return 'grab';
    if (this.activeTool === 'select') return 'crosshair';
    if (this.activeTool === 'cad') return 'crosshair';
    if (this.activeTool === 'occupy') return 'cell';
    if (this.activeTool === 'free') return 'no-drop';
    return 'default';
  }

  fitToScreen() {
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    const margin = 40;
    const scaleX = (w - margin * 2) / 100;
    const scaleY = (h - margin * 2) / 100;
    this.camera.zoom = Math.min(scaleX, scaleY);
    this.camera.x = (w - 100 * this.camera.zoom) / 2;
    this.camera.y = (h - 100 * this.camera.zoom) / 2;
  }

  setupUI() {
    // Botones de motor
    document.querySelectorAll('[data-renderer]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        const name = e.target.getAttribute('data-renderer');
        document.querySelectorAll('[data-renderer]').forEach((b) => b.classList.remove('active-engine'));
        e.target.classList.add('active-engine');
        this.switchRenderer(name);
      });
    });

    // Botones de herramientas
    document.querySelectorAll('[data-tool]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        const tool = e.target.getAttribute('data-tool');
        document.querySelectorAll('[data-tool]').forEach((b) => b.classList.remove('active-tool'));
        e.target.classList.add('active-tool');
        this.activeTool = tool;
        this.container.style.cursor = this.getToolCursor();
      });
    });

    // Botones de piso
    document.querySelectorAll('[data-floor]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        const floor = parseInt(e.target.getAttribute('data-floor'), 10);
        document.querySelectorAll('[data-floor]').forEach((b) => b.classList.remove('active-floor'));
        e.target.classList.add('active-floor');
        this.dataset.currentFloor = floor;
      });
    });

    // Botones de densidad de ocupación
    document.querySelectorAll('[data-density]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        const density = parseInt(e.target.getAttribute('data-density'), 10);
        document.querySelectorAll('[data-density]').forEach((b) => b.classList.remove('active-density'));
        e.target.classList.add('active-density');
        this.dataset.generateDensity(density);
      });
    });

    // Botón Fit
    document.getElementById('btn-fit')?.addEventListener('click', () => this.fitToScreen());

    // Botón Liberar selección
    document.getElementById('btn-free-selection')?.addEventListener('click', () => {
      for (const idx of this.dataset.selectedCells) {
        const cx = idx % GRID_SIZE;
        const cy = Math.floor(idx / GRID_SIZE);
        this.dataset.setCell(cx, cy, CELL_STATE.VACIA);
      }
      this.dataset.selectedCells.clear();
    });

    // Botón Ocupar selección
    document.getElementById('btn-occupy-selection')?.addEventListener('click', () => {
      for (const idx of this.dataset.selectedCells) {
        const cx = idx % GRID_SIZE;
        const cy = Math.floor(idx / GRID_SIZE);
        this.dataset.setCell(cx, cy, CELL_STATE.OCUPADA);
      }
    });
  }

  updateCursorHUD(meterX, meterY) {
    const el = document.getElementById('hud-coords');
    if (!el) return;
    const { cellX, cellY } = this.metersToCell(meterX, meterY);
    el.innerText = `X: ${meterX.toFixed(2)}m (${cellX}) | Y: ${meterY.toFixed(2)}m (${cellY}) | Zoom: ${(this.camera.zoom).toFixed(1)}px/m`;
  }

  startRenderLoop() {
    const loop = (timestamp) => {
      const delta = timestamp - this.lastFrameTimestamp;
      this.lastFrameTimestamp = timestamp;

      if (delta > 0 && delta < 1000) {
        this.frameTimes.push(delta);
        if (this.frameTimes.length > 180) this.frameTimes.shift();

        const currentFps = 1000 / delta;
        this.fpsHistory.push(currentFps);
        if (this.fpsHistory.length > 180) this.fpsHistory.shift();
      }

      this.frameCount++;
      if (this.frameCount % 10 === 0) {
        this.updateTelemetryHUD();
      }

      if (this.currentRenderer) {
        this.currentRenderer.render(this.dataset, this.camera);
      }

      requestAnimationFrame(loop);
    };

    requestAnimationFrame(loop);
  }

  calcPercentile(arr, p) {
    if (!arr || arr.length === 0) return 0;
    const sorted = [...arr].sort((a, b) => a - b);
    const index = (p / 100) * (sorted.length - 1);
    const lower = Math.floor(index);
    const upper = Math.ceil(index);
    const weight = index - lower;
    if (upper >= sorted.length) return sorted[lower];
    return sorted[lower] * (1 - weight) + sorted[upper] * weight;
  }

  updateTelemetryHUD() {
    const fpsP50 = this.calcPercentile(this.fpsHistory, 50);
    const fpsP95 = this.calcPercentile(this.fpsHistory, 95);
    const fpsP5 = this.calcPercentile(this.fpsHistory, 5);
    const frameP50 = this.calcPercentile(this.frameTimes, 50);
    const frameP95 = this.calcPercentile(this.frameTimes, 95);

    const hudFps = document.getElementById('hud-fps');
    const hudFrame = document.getElementById('hud-frame');
    const hudOccupancy = document.getElementById('hud-occupancy');
    const hudMem = document.getElementById('hud-memory');

    if (hudFps) {
      hudFps.innerHTML = `<span class="text-emerald-400 font-bold">${fpsP50.toFixed(1)} FPS</span> (p5: ${fpsP5.toFixed(1)} | p95: ${fpsP95.toFixed(1)})`;
    }
    if (hudFrame) {
      hudFrame.innerHTML = `${frameP50.toFixed(1)} ms (p95: ${frameP95.toFixed(1)} ms)`;
    }
    if (hudOccupancy) {
      const occupied = this.dataset.occupiedCountByFloor[this.dataset.currentFloor];
      const selected = this.dataset.selectedCells.size;
      hudOccupancy.innerText = `${occupied.toLocaleString()} / 1,000,000 (${(occupied / 10000).toFixed(2)}%) | Sel: ${selected}`;
    }
    if (hudMem) {
      if (performance.memory && performance.memory.usedJSHeapSize) {
        hudMem.innerText = `${(performance.memory.usedJSHeapSize / 1048576).toFixed(1)} MB`;
      } else {
        hudMem.innerText = 'N/A';
      }
    }
  }

  exposeBenchmarkAPI() {
    window.__BENCHMARK__ = {
      controller: this,
      dataset: this.dataset,
      camera: this.camera,
      switchRenderer: (name) => this.switchRenderer(name),
      setDensity: (density) => this.dataset.generateDensity(density),
      setFloor: (floor) => { this.dataset.currentFloor = floor; },
      setTool: (tool) => { this.activeTool = tool; },
      fitToScreen: () => this.fitToScreen(),
      getMetrics: () => {
        return {
          renderer: this.activeRendererName,
          fpsP50: this.calcPercentile(this.fpsHistory, 50),
          fpsP95: this.calcPercentile(this.fpsHistory, 95),
          fpsP5: this.calcPercentile(this.fpsHistory, 5),
          frameTimeP50: this.calcPercentile(this.frameTimes, 50),
          frameTimeP95: this.calcPercentile(this.frameTimes, 95),
          frameTimeP99: this.calcPercentile(this.frameTimes, 99),
          latencyZoomP95: this.calcPercentile(this.latencies.zoom, 95),
          latencyPanP95: this.calcPercentile(this.latencies.pan, 95),
          latencySelectP95: this.calcPercentile(this.latencies.select, 95),
          latencyDrawP95: this.calcPercentile(this.latencies.draw, 95),
          memoryMB: performance.memory ? (performance.memory.usedJSHeapSize / 1048576) : null,
          occupiedFloorCount: this.dataset.occupiedCountByFloor[this.dataset.currentFloor],
          selectedCellsCount: this.dataset.selectedCells.size,
          cadZonesCount: this.dataset.cadZones[this.dataset.currentFloor].length,
          lastRenderMetrics: this.currentRenderer?.lastRenderMetrics ?? null
        };
      }
    };
  }
}

// Inicializar cuando el DOM esté listo
window.addEventListener('DOMContentLoaded', () => {
  window.appController = new BenchmarkController();
});
