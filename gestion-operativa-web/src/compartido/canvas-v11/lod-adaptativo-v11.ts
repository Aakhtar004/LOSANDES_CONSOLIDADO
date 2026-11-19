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

export class LodAdaptativoV11 {
  private nivelActual: TipoNivelLod = NIVEL_LOD.OPERATIVO;
  private readonly bandaHisteresis: number = 0.05;

  determinarLod(zoomFactor: number): LodConfig {
    let nuevoNivel = this.nivelActual;

    // Conmutación con histéresis para evitar parpadeos
    if (this.nivelActual === NIVEL_LOD.PRECISION_10CM) {
      if (zoomFactor < 2.0 - this.bandaHisteresis) nuevoNivel = NIVEL_LOD.OPERATIVO;
    } else if (this.nivelActual === NIVEL_LOD.OPERATIVO) {
      if (zoomFactor >= 2.0 + this.bandaHisteresis) nuevoNivel = NIVEL_LOD.PRECISION_10CM;
      else if (zoomFactor < 0.75 - this.bandaHisteresis) nuevoNivel = NIVEL_LOD.MEDIO;
    } else if (this.nivelActual === NIVEL_LOD.MEDIO) {
      if (zoomFactor >= 0.75 + this.bandaHisteresis) nuevoNivel = NIVEL_LOD.OPERATIVO;
      else if (zoomFactor < 0.25 - this.bandaHisteresis) nuevoNivel = NIVEL_LOD.PANORAMICO;
    } else { // PANORAMICO
      if (zoomFactor >= 0.25 + this.bandaHisteresis) nuevoNivel = NIVEL_LOD.MEDIO;
    }

    this.nivelActual = nuevoNivel;

    switch (nuevoNivel) {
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
}
