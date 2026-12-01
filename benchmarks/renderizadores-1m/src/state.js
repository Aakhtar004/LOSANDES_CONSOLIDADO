/**
 * ESTADO Y MODELO ESPACIAL COMPARTIDO - 1M CELDAS (1000 x 1000)
 * Sistema de Gestión Operativa Los Andes de América
 * Precisión: 10 cm (0.10 m) por celda.
 * Superficie lógica: 100 x 100 m = 10,000 m2.
 * Pisos: 3 pisos independientes (Piso 1, 2, 3).
 */

export const GRID_SIZE = 1000; // 1000 celdas por lado
export const CELL_METERS = 0.1; // 10 cm = 0.10 m
export const TOTAL_METERS = GRID_SIZE * CELL_METERS; // 100 metros
export const TOTAL_CELLS = GRID_SIZE * GRID_SIZE; // 1,000,000 celdas por piso
export const NUM_FLOORS = 3;
export const TILE_CELLS = 125; // 8 x 8 tiles por piso (12.5 x 12.5 m)
export const TILE_GRID = 8;
export const TOTAL_TILES_PER_FLOOR = TILE_GRID * TILE_GRID;

// Estados de celda
export const CELL_STATE = {
  VACIA: 0,
  OCUPADA: 1,
  BLOQUEADA: 2,
  RESERVADA: 3
};

/**
 * Generador pseudoaleatorio determinista (LCG) para reproducibilidad absoluta
 */
export class DeterministicRNG {
  constructor(seed = 42) {
    this.seed = seed % 2147483647;
    if (this.seed <= 0) this.seed += 2147483646;
  }
  next() {
    return (this.seed = (this.seed * 16807) % 2147483647) / 2147483647;
  }
  nextInt(min, max) {
    return Math.floor(this.next() * (max - min + 1)) + min;
  }
}

/**
 * Almacenamiento eficiente en memoria mediante TypedArrays compactos
 * Cada piso requiere solo 1 MB de memoria (Uint8Array de 1,000,000 bytes)
 */
export class WarehouseDataset {
  constructor() {
    this.floors = [];
    for (let f = 0; f < NUM_FLOORS; f++) {
      this.floors.push(new Uint8Array(TOTAL_CELLS));
    }
    this.currentFloor = 0; // 0 = Piso 1, 1 = Piso 2, 2 = Piso 3
    this.occupiedCountByFloor = [0, 0, 0];
    
    // Zonas CAD rectangulares dibujadas
    this.cadZones = [
      [], // Piso 1
      [], // Piso 2
      []  // Piso 3
    ];

    // Conjunto de celdas seleccionadas (Set de índices)
    this.selectedCells = new Set();
    
    // Rectángulo de selección en arrastre
    this.selectionBox = null; // { startX, startY, currentX, currentY }
    
    // Rectángulo en proceso de dibujo CAD
    this.drawingRect = null; // { startX, startY, currentX, currentY }
    
    // Historial y métricas
    this.density = 1000;
    this.floorVersion = new Array(NUM_FLOORS).fill(1);
    this.tileVersions = Array.from(
      { length: NUM_FLOORS },
      () => new Uint32Array(TOTAL_TILES_PER_FLOOR).fill(1)
    );
    this.cadVersion = new Array(NUM_FLOORS).fill(1);
  }

  touchFloor(floorIndex) {
    this.floorVersion[floorIndex] = (this.floorVersion[floorIndex] + 1) >>> 0;
    this.cadVersion[floorIndex] = (this.cadVersion[floorIndex] + 1) >>> 0;
    const tv = this.tileVersions[floorIndex];
    for (let i = 0; i < tv.length; i++) {
      tv[i] = (tv[i] + 1) >>> 0;
    }
  }

  touchTileForCell(xIndex, yIndex, floorIndex) {
    const tx = Math.floor(xIndex / TILE_CELLS);
    const ty = Math.floor(yIndex / TILE_CELLS);
    const tileIdx = ty * TILE_GRID + tx;
    const tv = this.tileVersions[floorIndex];
    tv[tileIdx] = (tv[tileIdx] + 1) >>> 0;
    this.floorVersion[floorIndex] = (this.floorVersion[floorIndex] + 1) >>> 0;
  }

  resetFloor(floorIndex) {
    this.floors[floorIndex].fill(0);
    this.occupiedCountByFloor[floorIndex] = 0;
    this.cadZones[floorIndex] = [];
    this.selectedCells.clear();
    this.touchFloor(floorIndex);
  }

  /**
   * Genera distribución de ocupación sintética pero realista (palets y bloques de 1.0x1.2m = 10x12 celdas)
   */
  generateDensity(densityTarget) {
    this.density = densityTarget;
    const rng = new DeterministicRNG(1337);

    for (let f = 0; f < NUM_FLOORS; f++) {
      const grid = this.floors[f];
      grid.fill(0);
      let count = 0;
      const target = Math.min(densityTarget, TOTAL_CELLS);
      
      // Patrón mixto: bloques tipo estiba (pasillos y palets) + dispersión
      const palletW = 10; // 1 metro = 10 celdas
      const palletH = 12; // 1.2 metros = 12 celdas
      
      if (target >= TOTAL_CELLS) {
        for (let i = 0; i < TOTAL_CELLS; i++) {
          grid[i] = (i % 7 === 0) ? CELL_STATE.RESERVADA : CELL_STATE.OCUPADA;
        }
        this.occupiedCountByFloor[f] = TOTAL_CELLS;
        this.cadZones[f] = [
          { id: `cad-${f}-1`, name: 'Franja A - Estiba Paletizada', x: 10, y: 10, w: 25, h: 40, color: '#3b82f6' },
          { id: `cad-${f}-2`, name: 'Franja B - Carga General', x: 45, y: 10, w: 30, h: 40, color: '#10b981' },
          { id: `cad-${f}-3`, name: 'Pasillo Principal Despacho', x: 10, y: 55, w: 80, h: 10, color: '#8b5cf6' },
          { id: `cad-${f}-4`, name: 'Zona Cuarentena e Inspección', x: 10, y: 70, w: 35, h: 20, color: '#f59e0b' }
        ];
        this.touchFloor(f);
        continue;
      }

      while (count < target) {
        const remaining = target - count;
        if (remaining < 20 || rng.next() < 0.15) {
          // Asignación individual
          const cx = rng.nextInt(0, GRID_SIZE - 1);
          const cy = rng.nextInt(0, GRID_SIZE - 1);
          const idx = cy * GRID_SIZE + cx;
          if (grid[idx] === 0) {
            grid[idx] = CELL_STATE.OCUPADA;
            count++;
          }
        } else {
          // Asignación de bloque estiba de mercadería
          const bx = rng.nextInt(5, GRID_SIZE - palletW - 5);
          const by = rng.nextInt(5, GRID_SIZE - palletH - 5);
          const blockState = rng.next() < 0.85 ? CELL_STATE.OCUPADA : CELL_STATE.RESERVADA;
          
          for (let dy = 0; dy < palletH && count < target; dy++) {
            for (let dx = 0; dx < palletW && count < target; dx++) {
              const idx = (by + dy) * GRID_SIZE + (bx + dx);
              if (grid[idx] === 0) {
                grid[idx] = blockState;
                count++;
              }
            }
          }
        }
      }
      this.occupiedCountByFloor[f] = count;
      
      // Sembrar 4 zonas CAD base por piso
      this.cadZones[f] = [
        { id: `cad-${f}-1`, name: 'Franja A - Estiba Paletizada', x: 10, y: 10, w: 25, h: 40, color: '#3b82f6' },
        { id: `cad-${f}-2`, name: 'Franja B - Carga General', x: 45, y: 10, w: 30, h: 40, color: '#10b981' },
        { id: `cad-${f}-3`, name: 'Pasillo Principal Despacho', x: 10, y: 55, w: 80, h: 10, color: '#8b5cf6' },
        { id: `cad-${f}-4`, name: 'Zona Cuarentena e Inspección', x: 10, y: 70, w: 35, h: 20, color: '#f59e0b' }
      ];
      this.touchFloor(f);
    }
  }

  isOccupied(xIndex, yIndex, floor = this.currentFloor) {
    if (xIndex < 0 || xIndex >= GRID_SIZE || yIndex < 0 || yIndex >= GRID_SIZE) return false;
    return this.floors[floor][yIndex * GRID_SIZE + xIndex] !== CELL_STATE.VACIA;
  }

  setCell(xIndex, yIndex, state, floor = this.currentFloor) {
    if (xIndex < 0 || xIndex >= GRID_SIZE || yIndex < 0 || yIndex >= GRID_SIZE) return;
    const idx = yIndex * GRID_SIZE + xIndex;
    const old = this.floors[floor][idx];
    if (old === state) return;
    
    this.floors[floor][idx] = state;
    if (old === CELL_STATE.VACIA && state !== CELL_STATE.VACIA) {
      this.occupiedCountByFloor[floor]++;
    } else if (old !== CELL_STATE.VACIA && state === CELL_STATE.VACIA) {
      this.occupiedCountByFloor[floor]--;
    }
    this.touchTileForCell(xIndex, yIndex, floor);
  }

  occupyRect(x0, y0, x1, y1, state = CELL_STATE.OCUPADA, floor = this.currentFloor) {
    const minX = Math.max(0, Math.min(x0, x1));
    const maxX = Math.min(GRID_SIZE - 1, Math.max(x0, x1));
    const minY = Math.max(0, Math.min(y0, y1));
    const maxY = Math.min(GRID_SIZE - 1, Math.max(y0, y1));
    
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        this.setCell(x, y, state, floor);
      }
    }
  }

  freeRect(x0, y0, x1, y1, floor = this.currentFloor) {
    this.occupyRect(x0, y0, x1, y1, CELL_STATE.VACIA, floor);
  }

  // Cámara y transformación métrica
  getScreenBounds(camera, viewportWidth, viewportHeight) {
    // camera: { x: offsetMetros, y: offsetMetros, zoom: pixelesPorMetro }
    const minMetersX = -camera.x / camera.zoom;
    const minMetersY = -camera.y / camera.zoom;
    const maxMetersX = minMetersX + viewportWidth / camera.zoom;
    const maxMetersY = minMetersY + viewportHeight / camera.zoom;

    // Convertir a índices de celda (10 cm por celda)
    const minCellX = Math.max(0, Math.floor(minMetersX / CELL_METERS));
    const maxCellX = Math.min(GRID_SIZE - 1, Math.ceil(maxMetersX / CELL_METERS));
    const minCellY = Math.max(0, Math.floor(minMetersY / CELL_METERS));
    const maxCellY = Math.min(GRID_SIZE - 1, Math.ceil(maxMetersY / CELL_METERS));

    return {
      minMetersX, minMetersY, maxMetersX, maxMetersY,
      minCellX, maxCellX, minCellY, maxCellY,
      visibleCellsCount: Math.max(0, (maxCellX - minCellX + 1) * (maxCellY - minCellY + 1))
    };
  }
}
