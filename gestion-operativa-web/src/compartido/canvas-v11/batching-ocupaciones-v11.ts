/**
 * HAL-076: BatchingOcupacionesV11 (Fase E)
 * Almacenamiento compacto en TypedArray y fusión 2D (horizontal + vertical)
 * Sistema de Gestión Operativa — Los Andes de América
 */

export const ESTADO_CELDA = {
  LIBRE: 0,
  OCUPADO_50CM: 1,      // Cuadrante histórico de 50 cm
  OCUPADO_10CM: 2,      // Microcelda de 10 cm independiente
  SELECCIONADO: 3,
  BLOQUEADO: 4,
  ZONA_ESTIBA: 5,
  PASILLO: 6,
} as const;

export type TipoEstadoCelda = typeof ESTADO_CELDA[keyof typeof ESTADO_CELDA];

export interface InstruccionDibujoRect {
  x: number;
  y: number;
  w: number;
  h: number;
  fillStyle: string;
}

export interface SpanHorizontal {
  startCol: number;
  endCol: number;
  row: number;
  estado: number;
}

export class BatchingOcupacionesV11 {
  readonly cols: number;
  readonly rows: number;
  readonly totalCeldas: number;
  readonly bufferOcupacion: Uint8Array;

  // Mapa de colores corporativos SGO (invariables)
  private readonly colores: Record<number, string> = {
    [ESTADO_CELDA.OCUPADO_50CM]: '#efb151',  // Ámbar SGO innegociable
    [ESTADO_CELDA.OCUPADO_10CM]: '#f59e0b',  // Ámbar submétrico
    [ESTADO_CELDA.SELECCIONADO]: '#3b82f6',  // Azul selección
    [ESTADO_CELDA.BLOQUEADO]: '#ef4444',     // Rojo bloqueo
  };

  constructor(cols: number, rows: number) {
    this.cols = cols;
    this.rows = rows;
    this.totalCeldas = cols * rows;
    // 1 byte por microcelda: 1M celdas = 1 MB de RAM
    this.bufferOcupacion = new Uint8Array(this.totalCeldas);
  }

  setEstado(col: number, row: number, estado: TipoEstadoCelda) {
    if (col >= 0 && col < this.cols && row >= 0 && row < this.rows) {
      this.bufferOcupacion[row * this.cols + col] = estado;
    }
  }

  setCuadrante50Completo(col50: number, row50: number, estado: TipoEstadoCelda) {
    const baseCol = col50 * 5;
    const baseRow = row50 * 5;
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 5; c++) {
        const c10 = baseCol + c;
        const r10 = baseRow + r;
        if (c10 < this.cols && r10 < this.rows) {
          this.bufferOcupacion[r10 * this.cols + c10] = estado;
        }
      }
    }
  }

  getEstado(col: number, row: number): number {
    if (col < 0 || col >= this.cols || row < 0 || row >= this.rows) {
      return ESTADO_CELDA.LIBRE;
    }
    return this.bufferOcupacion[row * this.cols + col];
  }

  /**
   * Agregación visual de ocupaciones por LOD (sin mutar this.bufferOcupacion de 10 cm):
   * - lodFactor = 1: microceldas exactas 10×10 cm con fusión 2D.
   * - lodFactor = 2 o 5: agregación visual en bloques 2×2 / 5×5 para vista panorámica.
   */
  generarInstruccionesLod2D(
    cellPx: number,
    offsetX: number,
    offsetY: number,
    minCol: number = 0,
    maxCol: number = this.cols - 1,
    minRow: number = 0,
    maxRow: number = this.rows - 1,
    lodFactor: 1 | 2 | 5 = 1,
  ): InstruccionDibujoRect[] {
    if (lodFactor === 1) {
      return this.generarInstrucciones2D(cellPx, offsetX, offsetY, minCol, maxCol, minRow, maxRow);
    }

    const clampedMinCol = Math.max(0, minCol);
    const clampedMaxCol = Math.min(this.cols - 1, maxCol);
    const clampedMinRow = Math.max(0, minRow);
    const clampedMaxRow = Math.min(this.rows - 1, maxRow);
    const instrucciones: InstruccionDibujoRect[] = [];
    const blockPx = cellPx * lodFactor;

    const rStart = Math.floor(clampedMinRow / lodFactor) * lodFactor;
    const cStart = Math.floor(clampedMinCol / lodFactor) * lodFactor;

    for (let r = rStart; r <= clampedMaxRow; r += lodFactor) {
      const rEnd = Math.min(this.rows - 1, r + lodFactor - 1);
      for (let c = cStart; c <= clampedMaxCol; c += lodFactor) {
        const cEnd = Math.min(this.cols - 1, c + lodFactor - 1);
        let occCount = 0;
        let domEstado: number = ESTADO_CELDA.OCUPADO_50CM;
        const area = (rEnd - r + 1) * (cEnd - c + 1);

        for (let rr = r; rr <= rEnd; rr++) {
          const rowOff = rr * this.cols;
          for (let cc = c; cc <= cEnd; cc++) {
            const st = this.bufferOcupacion[rowOff + cc];
            if (st !== ESTADO_CELDA.LIBRE && this.colores[st]) {
              occCount++;
              domEstado = st;
            }
          }
        }
        if (occCount === 0) continue;
        const alpha = occCount === area ? 1 : Math.max(0.35, occCount / area);
        const baseHex = this.colores[domEstado] || '#efb151';
        instrucciones.push({
          x: offsetX + c * cellPx,
          y: offsetY + r * cellPx,
          w: (cEnd - c + 1) * cellPx,
          h: (rEnd - r + 1) * cellPx,
          fillStyle: alpha >= 0.99 ? baseHex : `rgba(239, 177, 81, ${alpha.toFixed(2)})`,
        });
      }
    }
    return instrucciones;
  }

  /**
   * Genera instrucciones de dibujo optimizadas mediante Run-Length Batching Horizontal
   * y fusión vertical de tramos homogéneos adyacentes.
   */
  generarInstrucciones2D(
    cellPx: number,
    offsetX: number,
    offsetY: number,
    minCol: number = 0,
    maxCol: number = this.cols - 1,
    minRow: number = 0,
    maxRow: number = this.rows - 1
  ): InstruccionDibujoRect[] {
    const clampedMinCol = Math.max(0, minCol);
    const clampedMaxCol = Math.min(this.cols - 1, maxCol);
    const clampedMinRow = Math.max(0, minRow);
    const clampedMaxRow = Math.min(this.rows - 1, maxRow);

    // Paso 1: Extraer spans horizontales por fila dentro del área visible
    const spansPorFila: SpanHorizontal[][] = [];
    for (let r = clampedMinRow; r <= clampedMaxRow; r++) {
      const filaSpans: SpanHorizontal[] = [];
      let c = clampedMinCol;
      const rowOffset = r * this.cols;

      while (c <= clampedMaxCol) {
        const estado = this.bufferOcupacion[rowOffset + c];
        if (estado === ESTADO_CELDA.LIBRE || !this.colores[estado]) {
          c++;
          continue;
        }

        const startCol = c;
        while (c <= clampedMaxCol && this.bufferOcupacion[rowOffset + c] === estado) {
          c++;
        }
        filaSpans.push({
          startCol,
          endCol: c - 1,
          row: r,
          estado,
        });
      }
      spansPorFila.push(filaSpans);
    }

    // Paso 2: Fusión Vertical O(N) usando índice hash O(1) por firma horizontal (sin búsqueda lineal O(N²))
    const instrucciones: InstruccionDibujoRect[] = [];
    const indiceFilas: Map<string, SpanHorizontal>[] = spansPorFila.map((filaSpans) => {
      const mapa = new Map<string, SpanHorizontal>();
      for (const sp of filaSpans) {
        mapa.set(`${sp.startCol}:${sp.endCol}:${sp.estado}`, sp);
      }
      return mapa;
    });

    for (let i = 0; i < spansPorFila.length; i++) {
      const mapaActual = indiceFilas[i];
      for (const [firma, span] of Array.from(mapaActual.entries())) {
        let heightRows = 1;
        for (let j = i + 1; j < indiceFilas.length; j++) {
          const match = indiceFilas[j].get(firma);
          if (match) {
            heightRows++;
            indiceFilas[j].delete(firma);
          } else {
            break;
          }
        }
        mapaActual.delete(firma);

        const color = this.colores[span.estado];
        const spanCols = span.endCol - span.startCol + 1;

        instrucciones.push({
          x: offsetX + span.startCol * cellPx,
          y: offsetY + span.row * cellPx,
          w: spanCols * cellPx,
          h: heightRows * cellPx,
          fillStyle: color,
        });
      }
    }

    return instrucciones;
  }
}
