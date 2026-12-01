/**
 * HAL-076: LodAdaptativoV11 (Fase F)
 * Niveles de detalle dinámicos con histéresis e invariancia lógica
 * Sistema de Gestión Operativa — Los Andes de América
 */

export const NIVEL_LOD = {
  PANORAMICO: 0,   // zoom < 0.25 -> rejilla de 5m
  MEDIO: 1,        // 0.25 <= zoom < 0.75 -> rejilla de 1m
  OPERATIVO: 2,    // 0.75 <= zoom < 2.0 -> rejilla estándar 50cm
  PRECISION_10CM: 3 // zoom >= 2.0 -> rejilla de 10cm
} as const;

export type TipoNivelLod = typeof NIVEL_LOD[keyof typeof NIVEL_LOD];

export interface LodConfig {
  nivel: TipoNivelLod;
  pasoMetros: number;
  pasoCeldas10cm: number;
  mostrarMicroceldas: boolean;
  mostrarCotas: boolean;
  estiloLinea: 'solida' | 'punteada';
  colorHex: string;
}

export type ModoOcupacionVisual = 'agregado_lod' | 'micro_sin_borde' | 'micro_con_borde';

export class LodAdaptativoV11 {
  private nivelActual: TipoNivelLod = NIVEL_LOD.OPERATIVO;
  private readonly bandaHisteresis: number = 0.05;
  private modoOcupacionActual: ModoOcupacionVisual = 'micro_con_borde';

  determinarLod(zoomFactor: number): LodConfig {
    // Salto directo multi-nivel con banda de histéresis ±0.05 (evita parpadeo y lag multi-frame)
    const up1 = this.nivelActual >= NIVEL_LOD.MEDIO ? 0.25 - this.bandaHisteresis : 0.25 + this.bandaHisteresis;
    const up2 = this.nivelActual >= NIVEL_LOD.OPERATIVO ? 0.75 - this.bandaHisteresis : 0.75 + this.bandaHisteresis;
    const up3 = this.nivelActual >= NIVEL_LOD.PRECISION_10CM ? 2.0 - this.bandaHisteresis : 2.0 + this.bandaHisteresis;

    if (zoomFactor >= up3) {
      this.nivelActual = NIVEL_LOD.PRECISION_10CM;
    } else if (zoomFactor >= up2) {
      this.nivelActual = NIVEL_LOD.OPERATIVO;
    } else if (zoomFactor >= up1) {
      this.nivelActual = NIVEL_LOD.MEDIO;
    } else {
      this.nivelActual = NIVEL_LOD.PANORAMICO;
    }

    switch (this.nivelActual) {
      case NIVEL_LOD.PRECISION_10CM:
        return {
          nivel: NIVEL_LOD.PRECISION_10CM,
          pasoMetros: 0.1,
          pasoCeldas10cm: 1,
          mostrarMicroceldas: true,
          mostrarCotas: true,
          estiloLinea: 'punteada',
          colorHex: '#cbd5e1',
        };
      case NIVEL_LOD.OPERATIVO:
        return {
          nivel: NIVEL_LOD.OPERATIVO,
          pasoMetros: 0.5,
          pasoCeldas10cm: 5,
          mostrarMicroceldas: false,
          mostrarCotas: true,
          estiloLinea: 'solida',
          colorHex: '#e2e8f0',
        };
      case NIVEL_LOD.MEDIO:
        return {
          nivel: NIVEL_LOD.MEDIO,
          pasoMetros: 1.0,
          pasoCeldas10cm: 10,
          mostrarMicroceldas: false,
          mostrarCotas: true,
          estiloLinea: 'solida',
          colorHex: '#cbd5e1',
        };
      default: // PANORAMICO
        return {
          nivel: NIVEL_LOD.PANORAMICO,
          pasoMetros: 5.0,
          pasoCeldas10cm: 50,
          mostrarMicroceldas: false,
          mostrarCotas: false,
          estiloLinea: 'solida',
          colorHex: '#94a3b8',
        };
    }
  }

  getNivelActual(): TipoNivelLod {
    return this.nivelActual;
  }

  /**
   * Determina el modo visual de ocupación con histéresis ±0.25 px (sin mutar datos 10 cm):
   * - agregado_lod: vista panorámica donde una microcelda 10 cm mide < 1.3 px (agregación por cuadrante)
   * - micro_sin_borde: microceldas individuales 10 cm sin stroke interior
   * - micro_con_borde: microceldas individuales 10 cm con borde nítido #b45309
   */
  modoOcupacionVisual(cellSize50Px: number): ModoOcupacionVisual {
    const upSinBorde = this.modoOcupacionActual !== 'agregado_lod' ? 6.25 : 6.75;
    const upConBorde = this.modoOcupacionActual === 'micro_con_borde' ? 13.75 : 14.25;
    if (cellSize50Px >= upConBorde) {
      this.modoOcupacionActual = 'micro_con_borde';
    } else if (cellSize50Px >= upSinBorde) {
      this.modoOcupacionActual = 'micro_sin_borde';
    } else {
      this.modoOcupacionActual = 'agregado_lod';
    }
    return this.modoOcupacionActual;
  }
}
