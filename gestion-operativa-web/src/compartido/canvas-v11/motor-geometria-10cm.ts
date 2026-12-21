/**
 * HAL-076: Motor de Geometría CAD de Precisión Submétrica (10 cm)
 * Núcleo desacoplado de transformaciones espaciales, indexación y colisiones
 * Sistema de Gestión Operativa — Los Andes de América
 */

export interface Punto2D {
  x: number; // en metros o píxeles según contexto
  y: number;
}

export interface PuntoCm {
  xCm: number; // entero en centímetros
  yCm: number;
}

export interface BoundingBoxMetros {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export interface ViewportTransform {
  scale: number;    // píxeles por metro lógico (px/m = cellSize50Px * 2)
  panX: number;     // offset horizontal en px respecto al borde izquierdo del viewport
  panY: number;     // offset vertical en px respecto al borde superior del viewport
  dpr: number;      // devicePixelRatio del navegador
  viewportW: number;
  viewportH: number;
}

export interface CoordenadaCuadrante50 {
  col50: number; // índice col en rejilla de 0.50m
  row50: number; // índice row en rejilla de 0.50m
  index50: number;
}

export interface CoordenadaMicrocelda10 {
  col10: number; // índice col en rejilla de 0.10m
  row10: number; // índice row en rejilla de 0.10m
  index10: number;
  col50Padre: number;
  row50Padre: number;
  index50Padre: number;
  subIndex: number; // 0..24 dentro del cuadrante macro
}

export class MotorGeometria10cm {
  readonly anchoMetros: number;
  readonly largoMetros: number;
  
  // Rejilla Macro (0.50 m)
  readonly cols50: number;
  readonly rows50: number;
  readonly totalCeldas50: number;

  // Rejilla Micro (0.10 m = 10 cm): stride macro-alineado y límites físicos exactos
  readonly cols10: number;
  readonly rows10: number;
  readonly cols10Fisicas: number;
  readonly rows10Fisicas: number;
  readonly totalMicroceldas10: number;
  readonly totalMicroceldasFisicas: number;

  constructor(anchoMetros: number, largoMetros: number) {
    this.anchoMetros = Math.max(1, anchoMetros);
    this.largoMetros = Math.max(1, largoMetros);

    const anchoCm = Math.round(this.anchoMetros * 100);
    const largoCm = Math.round(this.largoMetros * 100);

    // HAL-085: ceil evita amputar centímetros reales en almacenes no múltiplos de 0.50 m (ej. 13.3 × 20.7 m)
    this.cols50 = Math.max(1, Math.ceil(anchoCm / 50));
    this.rows50 = Math.max(1, Math.ceil(largoCm / 50));
    this.totalCeldas50 = this.cols50 * this.rows50;

    this.cols10 = this.cols50 * 5;
    this.rows10 = this.rows50 * 5;
    this.cols10Fisicas = Math.max(1, Math.floor(anchoCm / 10));
    this.rows10Fisicas = Math.max(1, Math.floor(largoCm / 10));
    this.totalMicroceldas10 = this.cols10 * this.rows10;
    this.totalMicroceldasFisicas = this.cols10Fisicas * this.rows10Fisicas;
  }

  /** Indica si la microcelda (col10, row10) cae dentro de los límites físicos exactos del almacén. */
  esMicroceldaFisicaValida(col10: number, row10: number): boolean {
    return col10 >= 0 && col10 < this.cols10Fisicas && row10 >= 0 && row10 < this.rows10Fisicas;
  }

  // --- 1. TRANSFORMACIONES MUNDO <-> PANTALLA ---

  mundoAPantalla(mundoX: number, mundoY: number, vp: ViewportTransform): Punto2D {
    return {
      x: mundoX * vp.scale + vp.panX,
      y: mundoY * vp.scale + vp.panY,
    };
  }

  pantallaAMundo(pantallaX: number, pantallaY: number, vp: ViewportTransform): Punto2D {
    return {
      x: (pantallaX - vp.panX) / vp.scale,
      y: (pantallaY - vp.panY) / vp.scale,
    };
  }

  // --- 2. CONVERSIONES MACRO 50cm <-> MICRO 10cm ---

  obtenerMicrocelda(col10: number, row10: number): CoordenadaMicrocelda10 | null {
    if (col10 < 0 || col10 >= this.cols10 || row10 < 0 || row10 >= this.rows10) {
      return null;
    }
    const index10 = row10 * this.cols10 + col10;
    const col50Padre = Math.floor(col10 / 5);
    const row50Padre = Math.floor(row10 / 5);
    const index50Padre = row50Padre * this.cols50 + col50Padre;
    
    const subCol = col10 % 5;
    const subRow = row10 % 5;
    const subIndex = subRow * 5 + subCol; // 0..24

    return {
      col10,
      row10,
      index10,
      col50Padre,
      row50Padre,
      index50Padre,
      subIndex,
    };
  }

  obtenerMicroceldasDeCuadrante50(col50: number, row50: number): CoordenadaMicrocelda10[] {
    if (col50 < 0 || col50 >= this.cols50 || row50 < 0 || row50 >= this.rows50) {
      return [];
    }
    const res: CoordenadaMicrocelda10[] = [];
    const index50Padre = row50 * this.cols50 + col50;
    const baseCol10 = col50 * 5;
    const baseRow10 = row50 * 5;

    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 5; c++) {
        const c10 = baseCol10 + c;
        const r10 = baseRow10 + r;
        res.push({
          col10: c10,
          row10: r10,
          index10: r10 * this.cols10 + c10,
          col50Padre: col50,
          row50Padre: row50,
          index50Padre,
          subIndex: r * 5 + c,
        });
      }
    }
    return res;
  }

  cuadrante50DesdeMundo(xMetros: number, yMetros: number): CoordenadaCuadrante50 | null {
    if (xMetros < 0 || xMetros > this.anchoMetros || yMetros < 0 || yMetros > this.largoMetros) {
      return null;
    }
    const col50 = Math.min(this.cols50 - 1, Math.max(0, Math.floor(xMetros / 0.5)));
    const row50 = Math.min(this.rows50 - 1, Math.max(0, Math.floor(yMetros / 0.5)));
    return {
      col50,
      row50,
      index50: row50 * this.cols50 + col50,
    };
  }

  microcelda10DesdeMundo(xMetros: number, yMetros: number): CoordenadaMicrocelda10 | null {
    if (xMetros < 0 || xMetros > this.anchoMetros || yMetros < 0 || yMetros > this.largoMetros) {
      return null;
    }
    const col10 = Math.min(this.cols10Fisicas - 1, Math.max(0, Math.floor(xMetros / 0.1 + 1e-9)));
    const row10 = Math.min(this.rows10Fisicas - 1, Math.max(0, Math.floor(yMetros / 0.1 + 1e-9)));
    return this.obtenerMicrocelda(col10, row10);
  }

  // --- 3. RECTÁNGULOS Y SELECCIÓN ESPACIAL ---

  calcularCeldasEnRectangulo10(
    x1M: number,
    y1M: number,
    x2M: number,
    y2M: number
  ): CoordenadaMicrocelda10[] {
    const minX = Math.max(0, Math.min(x1M, x2M));
    const maxX = Math.min(this.anchoMetros, Math.max(x1M, x2M));
    const minY = Math.max(0, Math.min(y1M, y2M));
    const maxY = Math.min(this.largoMetros, Math.max(y1M, y2M));

    const startCol = Math.floor(minX / 0.1);
    const endCol = Math.min(this.cols10 - 1, Math.floor(maxX / 0.1));
    const startRow = Math.floor(minY / 0.1);
    const endRow = Math.min(this.rows10 - 1, Math.floor(maxY / 0.1));

    const resultado: CoordenadaMicrocelda10[] = [];
    for (let r = startRow; r <= endRow; r++) {
      for (let c = startCol; c <= endCol; c++) {
        const celda = this.obtenerMicrocelda(c, r);
        if (celda) resultado.push(celda);
      }
    }
    return resultado;
  }

  // --- 4. VIEWPORT CULLING ---

  obtenerRangoVisibleMicroceldas(vp: ViewportTransform): {
    minCol10: number;
    maxCol10: number;
    minRow10: number;
    maxRow10: number;
    totalVisibles: number;
    macroVisibles: number;
  } {
    if (vp.scale <= 0 || vp.viewportW <= 0 || vp.viewportH <= 0) {
      return { minCol10: 0, maxCol10: -1, minRow10: 0, maxRow10: -1, totalVisibles: 0, macroVisibles: 0 };
    }
    const topLeft = this.pantallaAMundo(0, 0, vp);
    const bottomRight = this.pantallaAMundo(vp.viewportW, vp.viewportH, vp);

    const minCol10 = Math.max(0, Math.floor(topLeft.x / 0.1));
    const maxCol10 = Math.min(this.cols10 - 1, Math.ceil(bottomRight.x / 0.1) - 1);
    const minRow10 = Math.max(0, Math.floor(topLeft.y / 0.1));
    const maxRow10 = Math.min(this.rows10 - 1, Math.ceil(bottomRight.y / 0.1) - 1);

    const spanC = Math.max(0, maxCol10 - minCol10 + 1);
    const spanR = Math.max(0, maxRow10 - minRow10 + 1);
    const totalVisibles = spanC * spanR;

    const minCol50 = Math.floor(minCol10 / 5);
    const maxCol50 = Math.floor(Math.max(0, maxCol10) / 5);
    const minRow50 = Math.floor(minRow10 / 5);
    const maxRow50 = Math.floor(Math.max(0, maxRow10) / 5);
    const macroVisibles =
      totalVisibles > 0 ? Math.max(0, (maxCol50 - minCol50 + 1) * (maxRow50 - minRow50 + 1)) : 0;

    return {
      minCol10,
      maxCol10,
      minRow10,
      maxRow10,
      totalVisibles,
      macroVisibles,
    };
  }
}
