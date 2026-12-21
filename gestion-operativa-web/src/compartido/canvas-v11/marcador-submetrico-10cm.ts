/**
 * HAL-077 (Fase A2): Marcador Submétrico Configurable de 1×1 hasta 5×5 (10 cm por unidad lógica)
 * Extensible a combinaciones rectangulares arbitrarias (ej. 2×4, 3×5) sin rehacer la geometría.
 * Sistema de Gestión Operativa — Los Andes de América
 */

import { MotorGeometria10cm } from './motor-geometria-10cm';

export const MASCARA_COMPLETA_25 = 33554431; // 0x1FFFFFF (25 microceldas de 10x10 cm)

export function contarBits25(mascara: number): number {
  let n = Number(mascara) & MASCARA_COMPLETA_25;
  let c = 0;
  while (n > 0) {
    n &= n - 1;
    c++;
  }
  return c;
}

export interface SubceldaPayload10cm {
  subFila: number;
  subCol: number;
  subIndex: number;
}

export interface CuadrantePayload10cm {
  fila: number;
  columna: number;
  codigo: string;
  mascaraSubceldas: number;
  resolucionCm: 10 | 50;
  subceldas?: SubceldaPayload10cm[];
}

export interface TamanoBloque10cm {
  id: string;
  anchoMicro: number; // en unidades de 10 cm (ej. 1..5)
  largoMicro: number; // en unidades de 10 cm (ej. 1..5)
  etiqueta: string;
  anchoCm: number;
  largoCm: number;
  areaM2: number;
}

export const TAMANOS_MARCADO_10CM: TamanoBloque10cm[] = [
  { id: '1x1', anchoMicro: 1, largoMicro: 1, etiqueta: '1×1', anchoCm: 10, largoCm: 10, areaM2: 0.01 },
  { id: '2x2', anchoMicro: 2, largoMicro: 2, etiqueta: '2×2', anchoCm: 20, largoCm: 20, areaM2: 0.04 },
  { id: '3x3', anchoMicro: 3, largoMicro: 3, etiqueta: '3×3', anchoCm: 30, largoCm: 30, areaM2: 0.09 },
  { id: '4x4', anchoMicro: 4, largoMicro: 4, etiqueta: '4×4', anchoCm: 40, largoCm: 40, areaM2: 0.16 },
  { id: '5x5', anchoMicro: 5, largoMicro: 5, etiqueta: '5×5', anchoCm: 50, largoCm: 50, areaM2: 0.25 },
];

export function crearTamanoPersonalizado10cm(anchoMicro: number, largoMicro: number): TamanoBloque10cm {
  const w = Math.max(1, Math.round(anchoMicro));
  const h = Math.max(1, Math.round(largoMicro));
  return {
    id: `${w}x${h}`,
    anchoMicro: w,
    largoMicro: h,
    etiqueta: `${w}×${h}`,
    anchoCm: w * 10,
    largoCm: h * 10,
    areaM2: Number((w * h * 0.01).toFixed(2)),
  };
}

export type MotivoConflicto10cm =
  | 'fuera_limites'
  | 'pared_o_fuera_perimetro'
  | 'pasillo'
  | 'puerta_rampa'
  | 'zona_protegida'
  | 'sin_zona_estiba'
  | 'ocupado'
  | 'zona_distinta';

export interface ConflictoMicrocelda10cm {
  col10: number;
  row10: number;
  index10: number;
  motivo: MotivoConflicto10cm;
  detalle: string;
}

export interface BloqueCandidato10cm {
  col10Inicio: number;
  row10Inicio: number;
  anchoMicro: number;
  largoMicro: number;
  indices10: number[];
  areaM2: number;
  tamano: TamanoBloque10cm;
}

export interface ResultadoValidacionBloque10cm {
  valido: boolean;
  bloque: BloqueCandidato10cm;
  conflictos: ConflictoMicrocelda10cm[];
  indicesConflicto: Set<number>;
  zonaDetectadaId: string | null;
  zonaDetectadaNombre: string | null;
  mensajeError: string | null;
}

export interface GrupoZonaLigero {
  id: string;
  name: string;
  type: string;
}

export class MarcadorSubmetrico10cm {
  private seleccionesPorPiso: Map<string, Set<number>> = new Map();
  private zonaPorPiso: Map<string, string | null> = new Map();

  obtenerSeleccionPiso(pisoId: string): Set<number> {
    return this.seleccionesPorPiso.get(String(pisoId)) || new Set<number>();
  }

  obtenerZonaPiso(pisoId: string): string | null {
    return this.zonaPorPiso.get(String(pisoId)) || null;
  }

  limpiarPiso(pisoId: string) {
    this.seleccionesPorPiso.delete(String(pisoId));
    this.zonaPorPiso.delete(String(pisoId));
  }

  limpiarTodosLosPisos() {
    this.seleccionesPorPiso.clear();
    this.zonaPorPiso.clear();
  }

  calcularResumenPiso(pisoId: string): {
    cantidadMicroceldas: number;
    superficieM2: number;
    zonaId: string | null;
  } {
    const sel = this.obtenerSeleccionPiso(pisoId);
    return {
      cantidadMicroceldas: sel.size,
      superficieM2: Number((sel.size * 0.01).toFixed(2)),
      zonaId: this.obtenerZonaPiso(pisoId),
    };
  }

  /**
   * Interpola todos los puntos enteros (col10, row10) entre dos posiciones usando Bresenham
   * para garantizar trazos continuos de 10 cm sin huecos ante movimientos rápidos del ratón.
   */
  static interpolarTrayectoria10cm(
    c0: number,
    r0: number,
    c1: number,
    r1: number,
  ): Array<{ col10: number; row10: number }> {
    const puntos: Array<{ col10: number; row10: number }> = [];
    let x0 = c0;
    let y0 = r0;
    const dx = Math.abs(c1 - c0);
    const dy = Math.abs(r1 - r0);
    const sx = c0 < c1 ? 1 : -1;
    const sy = r0 < r1 ? 1 : -1;
    let err = dx - dy;
    let guard = 0;
    while (guard++ < 10000) {
      puntos.push({ col10: x0, row10: y0 });
      if (x0 === c1 && y0 === r1) break;
      const e2 = 2 * err;
      if (e2 > -dy) {
        err -= dy;
        x0 += sx;
      }
      if (e2 < dx) {
        err += dx;
        y0 += sy;
      }
    }
    return puntos;
  }

  /** Calcula un bloque a partir de coordenadas enteras exactas (col10Inicio, row10Inicio). */
  calcularBloqueEnCelda(
    geometria: MotorGeometria10cm,
    col10Inicio: number,
    row10Inicio: number,
    tamano: TamanoBloque10cm,
  ): BloqueCandidato10cm {
    const indices10: number[] = [];
    for (let r = 0; r < tamano.largoMicro; r++) {
      for (let c = 0; c < tamano.anchoMicro; c++) {
        const col10 = col10Inicio + c;
        const row10 = row10Inicio + r;
        const idx =
          geometria.esMicroceldaFisicaValida(col10, row10)
            ? row10 * geometria.cols10 + col10
            : -(r * tamano.anchoMicro + c + 1);
        indices10.push(idx);
      }
    }
    return {
      col10Inicio,
      row10Inicio,
      anchoMicro: tamano.anchoMicro,
      largoMicro: tamano.largoMicro,
      indices10,
      areaM2: Number((tamano.anchoMicro * tamano.largoMicro * 0.01).toFixed(2)),
      tamano,
    };
  }

  /**
   * Calcula las coordenadas lógicas del bloque ajustado a la cuadrícula exacta de 10 cm (0.10 m).
   */
  calcularBloque(
    geometria: MotorGeometria10cm,
    xMetros: number,
    yMetros: number,
    tamano: TamanoBloque10cm,
  ): BloqueCandidato10cm {
    const col10Inicio = Math.floor(xMetros / 0.1 + 1e-9);
    const row10Inicio = Math.floor(yMetros / 0.1 + 1e-9);
    return this.calcularBloqueEnCelda(geometria, col10Inicio, row10Inicio, tamano);
  }

  /**
   * Validación atómica de todas las microceldas del bloque propuesto:
   * - Límites físicos exactos del almacén (10 cm, ej. 13.3×20.7 m = 133×207)
   * - Máscara perimetral exacta (formas L, T, Trapecio, Polígono, retiros)
   * - Reglas estructurales a nivel de microcelda (no pasillos, no puertas/rampas, no áreas protegidas)
   * - Ocupación activa submétrica en mapa operativo
   * - Consistencia de zona única
   */
  validarBloqueAtomico(params: {
    geometria: MotorGeometria10cm;
    bloque: BloqueCandidato10cm;
    pisoId: string;
    cols50: number;
    celdasPermitidasNivel: Uint8Array;
    mapeoGruposPorCelda: (GrupoZonaLigero | null | undefined)[];
    mapaOcupacionNivel: Map<number, { number?: string }>;
    mapaMascaraOcupacionNivel?: Map<number, number>;
    mascaraPerimetro50?: Int32Array;
    resolverGrupoMicrocelda?: (idx50: number, subIdx: number) => GrupoZonaLigero | null | undefined;
  }): ResultadoValidacionBloque10cm {
    const {
      geometria,
      bloque,
      pisoId,
      cols50,
      celdasPermitidasNivel,
      mapeoGruposPorCelda,
      mapaOcupacionNivel,
      mapaMascaraOcupacionNivel,
      mascaraPerimetro50,
      resolverGrupoMicrocelda,
    } = params;

    const conflictos: ConflictoMicrocelda10cm[] = [];
    const indicesConflicto = new Set<number>();
    const zonaActivaPrevia = this.obtenerZonaPiso(pisoId);
    const tieneSeleccionPrevia = this.obtenerSeleccionPiso(pisoId).size > 0;
    let zonaDetectadaId: string | null = null;
    let zonaDetectadaNombre: string | null = null;

    for (let dr = 0; dr < bloque.largoMicro; dr++) {
      for (let dc = 0; dc < bloque.anchoMicro; dc++) {
        const col10 = bloque.col10Inicio + dc;
        const row10 = bloque.row10Inicio + dr;

        if (!geometria.esMicroceldaFisicaValida(col10, row10)) {
          const idxNeg = -(dr * bloque.anchoMicro + dc + 1);
          indicesConflicto.add(idxNeg);
          conflictos.push({
            col10,
            row10,
            index10: idxNeg,
            motivo: 'fuera_limites',
            detalle: `Excede límites físicos del almacén (${geometria.anchoMetros}×${geometria.largoMetros} m) en (${col10}, ${row10}).`,
          });
          continue;
        }

        const index10 = row10 * geometria.cols10 + col10;
        const col50 = Math.floor(col10 / 5);
        const row50 = Math.floor(row10 / 5);
        const idx50 = row50 * cols50 + col50;
        const subCol = col10 % 5;
        const subRow = row10 % 5;
        const subIdx = subRow * 5 + subCol;
        const bit = 1 << subIdx;

        // Validar perímetro exacto 10×10 cm (priorizando mascaraPerimetro50 si existe)
        if (mascaraPerimetro50 && idx50 < mascaraPerimetro50.length) {
          if ((mascaraPerimetro50[idx50] & bit) === 0) {
            indicesConflicto.add(index10);
            conflictos.push({
              col10,
              row10,
              index10,
              motivo: 'pared_o_fuera_perimetro',
              detalle: 'Pared exterior o espacio fuera del perímetro físico real del piso.',
            });
            continue;
          }
        } else if (celdasPermitidasNivel[idx50] !== 1) {
          indicesConflicto.add(index10);
          conflictos.push({
            col10,
            row10,
            index10,
            motivo: 'pared_o_fuera_perimetro',
            detalle: 'Pared exterior o espacio fuera del perímetro habitable del piso.',
          });
          continue;
        }

        const mascaraCelda = mapaMascaraOcupacionNivel?.get(idx50);
        if (mascaraCelda !== undefined && mascaraCelda > 0) {
          if ((mascaraCelda & bit) !== 0) {
            const ocupante = mapaOcupacionNivel.get(idx50);
            indicesConflicto.add(index10);
            conflictos.push({
              col10,
              row10,
              index10,
              motivo: 'ocupado',
              detalle:
                mascaraCelda >= MASCARA_COMPLETA_25
                  ? `Cuadrante ocupado por ${ocupante?.number || 'mercancía activa'}.`
                  : `Microcelda (${subRow + 1},${subCol + 1}) ocupada por ${ocupante?.number || 'mercancía activa'}.`,
            });
            continue;
          }
        } else if (!mapaMascaraOcupacionNivel) {
          const ocupante = mapaOcupacionNivel.get(idx50);
          if (ocupante) {
            indicesConflicto.add(index10);
            conflictos.push({
              col10,
              row10,
              index10,
              motivo: 'ocupado',
              detalle: `Cuadrante ocupado por ${ocupante.number || 'mercancía activa'}.`,
            });
            continue;
          }
        }

        const grupo = resolverGrupoMicrocelda
          ? resolverGrupoMicrocelda(idx50, subIdx)
          : mapeoGruposPorCelda[idx50];
        if (!grupo) {
          indicesConflicto.add(index10);
          conflictos.push({
            col10,
            row10,
            index10,
            motivo: 'sin_zona_estiba',
            detalle: 'Área sin función de estiba asignada en el plano CAD.',
          });
          continue;
        }

        if (grupo.type !== 'estiba') {
          const motivo: MotivoConflicto10cm =
            grupo.type === 'pasillo'
              ? 'pasillo'
              : grupo.type === 'rampa'
                ? 'puerta_rampa'
                : 'zona_protegida';
          const desc =
            motivo === 'pasillo'
              ? `Pasillo de circulación (${grupo.name})`
              : motivo === 'puerta_rampa'
                ? `Puerta / rampa protegida (${grupo.name})`
                : `Zona protegida no apta (${grupo.name})`;
          indicesConflicto.add(index10);
          conflictos.push({
            col10,
            row10,
            index10,
            motivo,
            detalle: desc,
          });
          continue;
        }

        if (!zonaDetectadaId) {
          zonaDetectadaId = grupo.id;
          zonaDetectadaNombre = grupo.name;
        }

        if (
          (tieneSeleccionPrevia && zonaActivaPrevia && grupo.id !== zonaActivaPrevia) ||
          (zonaDetectadaId && grupo.id !== zonaDetectadaId)
        ) {
          indicesConflicto.add(index10);
          conflictos.push({
            col10,
            row10,
            index10,
            motivo: 'zona_distinta',
            detalle: 'El bloque cruza hacia otra zona de estiba distinta.',
          });
        }
      }
    }

    const valido = conflictos.length === 0;
    const mensajeError = valido
      ? null
      : `Bloque ${bloque.tamano.etiqueta} rechazado atómicamente: ${conflictos[0].detalle} (${conflictos.length} microcelda(s) en conflicto).`;

    return {
      valido,
      bloque,
      conflictos,
      indicesConflicto,
      zonaDetectadaId,
      zonaDetectadaNombre,
      mensajeError,
    };
  }

  /**
   * Aplica o desmarca un bloque de forma IDEMPOTENTE durante un trazo continuo (sin parpadeo toggle).
   * - En 'agregar': rechaza si el bloque contiene conflictos sin alterar las microceldas ya seleccionadas.
   * - En 'desmarcar': elimina todas las microceldas válidas del rectángulo bajo el cursor.
   */
  aplicarBloqueEnTrazo(
    pisoId: string,
    bloque: BloqueCandidato10cm,
    validacion: ResultadoValidacionBloque10cm | null,
    accion: 'agregar' | 'desmarcar',
  ): { aplicado: boolean; cambios: number; accion: 'agregado' | 'deseleccionado' | 'rechazado'; totalMicroceldas: number } {
    const key = String(pisoId);
    const actual = new Set(this.obtenerSeleccionPiso(key));

    if (accion === 'desmarcar') {
      let cambios = 0;
      for (const idx of bloque.indices10) {
        if (idx >= 0 && actual.delete(idx)) cambios++;
      }
      if (actual.size === 0) {
        this.limpiarPiso(key);
      } else if (cambios > 0) {
        this.seleccionesPorPiso.set(key, actual);
      }
      return {
        aplicado: cambios > 0,
        cambios,
        accion: 'deseleccionado',
        totalMicroceldas: actual.size,
      };
    }

    if (!validacion || !validacion.valido) {
      return {
        aplicado: false,
        cambios: 0,
        accion: 'rechazado',
        totalMicroceldas: actual.size,
      };
    }

    let cambios = 0;
    for (const idx of validacion.bloque.indices10) {
      if (idx >= 0 && !actual.has(idx)) {
        actual.add(idx);
        cambios++;
      }
    }
    this.seleccionesPorPiso.set(key, actual);
    if (validacion.zonaDetectadaId) {
      this.zonaPorPiso.set(key, validacion.zonaDetectadaId);
    }
    return {
      aplicado: cambios > 0,
      cambios,
      accion: 'agregado',
      totalMicroceldas: actual.size,
    };
  }

  /**
   * Selección rectangular en las 4 direcciones a precisión exacta de 10 cm (P19).
   */
  aplicarRectangulo10cm(params: {
    pisoId: string;
    geometria: MotorGeometria10cm;
    col10A: number;
    row10A: number;
    col10B: number;
    row10B: number;
    cols50: number;
    celdasPermitidasNivel: Uint8Array;
    mapeoGruposPorCelda: (GrupoZonaLigero | null | undefined)[];
    mapaOcupacionNivel: Map<number, { number?: string }>;
    mapaMascaraOcupacionNivel?: Map<number, number>;
    mascaraPerimetro50?: Int32Array;
    resolverGrupoMicrocelda?: (idx50: number, subIdx: number) => GrupoZonaLigero | null | undefined;
    accion: 'agregar' | 'desmarcar';
    mantenerPrevia?: boolean;
  }): { aplicado: boolean; totalMicroceldas: number; rechazadas: number; mensajeError: string | null } {
    const minC = Math.min(params.col10A, params.col10B);
    const maxC = Math.max(params.col10A, params.col10B);
    const minR = Math.min(params.row10A, params.row10B);
    const maxR = Math.max(params.row10A, params.row10B);
    const key = String(params.pisoId);

    if (params.accion === 'desmarcar') {
      const actual = new Set(this.obtenerSeleccionPiso(key));
      for (let r = minR; r <= maxR; r++) {
        for (let c = minC; c <= maxC; c++) {
          if (params.geometria.esMicroceldaFisicaValida(c, r)) {
            actual.delete(r * params.geometria.cols10 + c);
          }
        }
      }
      if (actual.size === 0) this.limpiarPiso(key);
      else this.seleccionesPorPiso.set(key, actual);
      return { aplicado: true, totalMicroceldas: actual.size, rechazadas: 0, mensajeError: null };
    }

    const base = params.mantenerPrevia ? new Set(this.obtenerSeleccionPiso(key)) : new Set<number>();
    let zonaObjetivo = params.mantenerPrevia ? this.obtenerZonaPiso(key) : null;
    let rechazadas = 0;
    let primerError: string | null = null;
    let agregadas = 0;

    const unitSize = crearTamanoPersonalizado10cm(1, 1);
    for (let r = minR; r <= maxR; r++) {
      for (let c = minC; c <= maxC; c++) {
        if (!params.geometria.esMicroceldaFisicaValida(c, r)) {
          rechazadas++;
          if (!primerError) primerError = 'Parte del rectángulo excede el perímetro físico.';
          continue;
        }
        const idx10 = r * params.geometria.cols10 + c;
        const col50 = Math.floor(c / 5);
        const row50 = Math.floor(r / 5);
        const idx50 = row50 * params.cols50 + col50;
        const subIdx = (r % 5) * 5 + (c % 5);
        const bit = 1 << subIdx;

        const permitido =
          params.mascaraPerimetro50 && idx50 < params.mascaraPerimetro50.length
            ? (params.mascaraPerimetro50[idx50] & bit) !== 0
            : params.celdasPermitidasNivel[idx50] === 1;
        if (!permitido) {
          rechazadas++;
          if (!primerError) primerError = 'Hay microceldas fuera del perímetro habitable.';
          continue;
        }
        const occMask = params.mapaMascaraOcupacionNivel?.get(idx50) || 0;
        if ((occMask & bit) !== 0) {
          rechazadas++;
          if (!primerError) primerError = 'Hay microceldas ocupadas dentro del rectángulo.';
          continue;
        }
        const g = params.resolverGrupoMicrocelda
          ? params.resolverGrupoMicrocelda(idx50, subIdx)
          : params.mapeoGruposPorCelda[idx50];
        if (!g || g.type !== 'estiba') {
          rechazadas++;
          if (!primerError) primerError = 'El rectángulo cruza zonas no aptas para estiba.';
          continue;
        }
        if (zonaObjetivo && g.id !== zonaObjetivo) {
          rechazadas++;
          if (!primerError) primerError = 'El rectángulo mezcla dos zonas de estiba distintas.';
          continue;
        }
        zonaObjetivo = g.id;
        if (!base.has(idx10)) {
          base.add(idx10);
          agregadas++;
        }
      }
    }

    // Evitar unused warning manteniendo helper accesible
    void unitSize;
    if (agregadas > 0 || base.size > 0) {
      this.seleccionesPorPiso.set(key, base);
      if (zonaObjetivo) this.zonaPorPiso.set(key, zonaObjetivo);
    }
    return {
      aplicado: agregadas > 0,
      totalMicroceldas: base.size,
      rechazadas,
      mensajeError: rechazadas > 0 ? `${primerError} (${rechazadas} microcelda(s) omitida(s)).` : null,
    };
  }

  /**
   * Alterna un bloque validado en el conjunto de microceldas del piso activo.
   * Si todas las microceldas del bloque ya estaban seleccionadas, las deselecciona; si no, las agrega todas atómicamente.
   */
  aplicarBloqueValidado(
    pisoId: string,
    validacion: ResultadoValidacionBloque10cm,
  ): { aplicado: boolean; accion: 'agregado' | 'deseleccionado' | 'rechazado'; totalMicroceldas: number } {
    if (!validacion.valido) {
      return {
        aplicado: false,
        accion: 'rechazado',
        totalMicroceldas: this.obtenerSeleccionPiso(pisoId).size,
      };
    }

    const key = String(pisoId);
    const actual = new Set(this.obtenerSeleccionPiso(key));
    const todasYaSeleccionadas = validacion.bloque.indices10.every((idx) => actual.has(idx));

    if (todasYaSeleccionadas) {
      validacion.bloque.indices10.forEach((idx) => actual.delete(idx));
      if (actual.size === 0) {
        this.limpiarPiso(key);
      } else {
        this.seleccionesPorPiso.set(key, actual);
      }
      return {
        aplicado: true,
        accion: 'deseleccionado',
        totalMicroceldas: actual.size,
      };
    }

    validacion.bloque.indices10.forEach((idx) => actual.add(idx));
    this.seleccionesPorPiso.set(key, actual);
    if (validacion.zonaDetectadaId) {
      this.zonaPorPiso.set(key, validacion.zonaDetectadaId);
    }

    return {
      aplicado: true,
      accion: 'agregado',
      totalMicroceldas: actual.size,
    };
  }

  /**
   * Agrupa todas las microceldas 10×10 cm seleccionadas del piso en cuadrantes 50×50 cm
   * con su máscara de 25 bits lista para persistir transaccionalmente en API/PostgreSQL.
   */
  construirPayloadCuadrantes(
    pisoId: string,
    geometria: MotorGeometria10cm,
    formatearCodigo: (idx50: number) => string,
  ): CuadrantePayload10cm[] {
    const sel = this.obtenerSeleccionPiso(pisoId);
    if (sel.size === 0) return [];

    const porPadre = new Map<string, { fila: number; columna: number; mask: number; subs: SubceldaPayload10cm[] }>();
    for (const idx10 of Array.from(sel).sort((a, b) => a - b)) {
      const col10 = idx10 % geometria.cols10;
      const row10 = Math.floor(idx10 / geometria.cols10);
      const fila = Math.floor(row10 / 5);
      const columna = Math.floor(col10 / 5);
      const subFila = row10 % 5;
      const subCol = col10 % 5;
      const subIndex = subFila * 5 + subCol;
      const clave = `${fila}-${columna}`;
      let grupo = porPadre.get(clave);
      if (!grupo) {
        grupo = { fila, columna, mask: 0, subs: [] };
        porPadre.set(clave, grupo);
      }
      grupo.mask |= 1 << subIndex;
      grupo.subs.push({ subFila, subCol, subIndex });
    }

    return Array.from(porPadre.values()).map((g) => {
      const idx50 = g.fila * geometria.cols50 + g.columna;
      const completa = (g.mask & MASCARA_COMPLETA_25) === MASCARA_COMPLETA_25;
      return {
        fila: g.fila,
        columna: g.columna,
        codigo: formatearCodigo(idx50),
        mascaraSubceldas: g.mask & MASCARA_COMPLETA_25,
        resolucionCm: completa ? 50 : 10,
        ...(completa ? {} : { subceldas: g.subs }),
      };
    });
  }
}
