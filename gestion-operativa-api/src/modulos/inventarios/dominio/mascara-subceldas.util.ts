import { BadRequestException } from '@nestjs/common';

export const MASCARA_COMPLETA_25 = 33554431; // 0x1FFFFFF (25 bits: microceldas 0..24 en cuadrante 5x5)
export const AREA_MICROCELDA_M2 = 0.01;
export const AREA_CUADRANTE_M2 = 0.25;

export interface SubceldaEntrada {
  subFila?: number;
  subCol?: number;
  subIndex?: number;
}

export interface CuadranteEntradaMascara {
  fila: number;
  columna: number;
  codigo: string;
  mascaraSubceldas?: number;
  resolucionCm?: number;
  subceldas?: SubceldaEntrada[];
}

export interface CuadranteNormalizado {
  fila: number;
  columna: number;
  codigo: string;
  mascaraSubceldas: number;
  resolucionCm: 10 | 50;
  subceldas: Array<{ subFila: number; subCol: number; subIndex: number }>;
}

export function contarBits25(mascara: number): number {
  let n = Number(mascara) & MASCARA_COMPLETA_25;
  let count = 0;
  while (n > 0) {
    n &= n - 1;
    count++;
  }
  return count;
}

export function resolverSubIndex(sub: SubceldaEntrada): number {
  if (typeof sub.subIndex === 'number' && Number.isInteger(sub.subIndex) && sub.subIndex >= 0 && sub.subIndex < 25) {
    return sub.subIndex;
  }
  if (
    typeof sub.subFila === 'number' &&
    typeof sub.subCol === 'number' &&
    Number.isInteger(sub.subFila) &&
    Number.isInteger(sub.subCol) &&
    sub.subFila >= 0 &&
    sub.subFila < 5 &&
    sub.subCol >= 0 &&
    sub.subCol < 5
  ) {
    return sub.subFila * 5 + sub.subCol;
  }
  throw new BadRequestException('Subcelda de 10 cm inválida: debe indicar subIndex (0..24) o subFila/subCol (0..4).');
}

export function subceldasAMascara(subIndices: number[]): number {
  let mask = 0;
  for (const idx of subIndices) {
    if (!Number.isInteger(idx) || idx < 0 || idx >= 25) {
      throw new BadRequestException(`Índice de microcelda fuera de rango (0..24): ${idx}`);
    }
    mask |= 1 << idx;
  }
  return mask & MASCARA_COMPLETA_25;
}

export function mascaraASubceldas(mascara: number): Array<{ subFila: number; subCol: number; subIndex: number }> {
  const clean = Number(mascara) & MASCARA_COMPLETA_25;
  const lista: Array<{ subFila: number; subCol: number; subIndex: number }> = [];
  for (let idx = 0; idx < 25; idx++) {
    if ((clean & (1 << idx)) !== 0) {
      lista.push({
        subFila: Math.floor(idx / 5),
        subCol: idx % 5,
        subIndex: idx,
      });
    }
  }
  return lista;
}

export function normalizarMascaraCuadrante(input: {
  mascaraSubceldas?: number;
  resolucionCm?: number;
  subceldas?: SubceldaEntrada[];
}): { mascaraSubceldas: number; resolucionCm: 10 | 50 } {
  let mascara = 0;
  const tieneMascara = input.mascaraSubceldas !== undefined && input.mascaraSubceldas !== null;
  const tieneSubceldas = Array.isArray(input.subceldas) && input.subceldas.length > 0;

  if (tieneMascara) {
    const raw = Number(input.mascaraSubceldas);
    if (!Number.isInteger(raw) || raw < 1 || raw > MASCARA_COMPLETA_25) {
      throw new BadRequestException(`mascaraSubceldas fuera de rango (1..${MASCARA_COMPLETA_25}): ${input.mascaraSubceldas}`);
    }
    mascara = raw;
  } else if (tieneSubceldas) {
    const indices = input.subceldas!.map((s) => resolverSubIndex(s));
    mascara = subceldasAMascara(indices);
  } else {
    mascara = MASCARA_COMPLETA_25;
  }

  if (tieneMascara && tieneSubceldas) {
    const maskSubs = subceldasAMascara(input.subceldas!.map((s) => resolverSubIndex(s)));
    if (maskSubs !== mascara) {
      throw new BadRequestException('Inconsistencia entre mascaraSubceldas y subceldas enviadas en el cuadrante.');
    }
  }

  if (mascara < 1 || mascara > MASCARA_COMPLETA_25) {
    throw new BadRequestException('La máscara de microceldas resultante debe ocupar al menos una microcelda (1..33554431).');
  }

  const resolucionCm: 10 | 50 =
    mascara === MASCARA_COMPLETA_25 && Number(input.resolucionCm || 50) !== 10 ? 50 : 10;

  return { mascaraSubceldas: mascara, resolucionCm };
}

/**
 * Agrupa múltiples entradas sobre una misma coordenada macro (fila, columna) combinando
 * bits disjuntos por OR y rechazando bits duplicados dentro de la misma solicitud.
 */
export function consolidarCuadrantesPorCoordenada(
  cuadrantes: CuadranteEntradaMascara[],
): CuadranteNormalizado[] {
  const porCoord = new Map<string, { fila: number; columna: number; codigo: string; mascara: number; resolucionCm: 10 | 50 }>();

  for (const c of cuadrantes) {
    const fila = Number(c.fila);
    const columna = Number(c.columna);
    if (!Number.isInteger(fila) || fila < 0 || !Number.isInteger(columna) || columna < 0) {
      throw new BadRequestException(`Coordenada de cuadrante inválida: fila=${c.fila}, columna=${c.columna}`);
    }
    const norm = normalizarMascaraCuadrante(c);
    const clave = `${fila}-${columna}`;
    const previo = porCoord.get(clave);
    if (previo) {
      if ((previo.mascara & norm.mascaraSubceldas) !== 0) {
        throw new BadRequestException(
          `Microceldas duplicadas en la solicitud para el cuadrante ${c.codigo || previo.codigo} (Fila ${fila + 1}, Columna ${columna + 1}).`,
        );
      }
      const combinada = previo.mascara | norm.mascaraSubceldas;
      previo.mascara = combinada;
      previo.resolucionCm = combinada === MASCARA_COMPLETA_25 && previo.resolucionCm === 50 && norm.resolucionCm === 50 ? 50 : 10;
    } else {
      porCoord.set(clave, {
        fila,
        columna,
        codigo: String(c.codigo || '').trim() || `F${fila + 1}C${columna + 1}`,
        mascara: norm.mascaraSubceldas,
        resolucionCm: norm.resolucionCm,
      });
    }
  }

  return Array.from(porCoord.values()).map((item) => ({
    fila: item.fila,
    columna: item.columna,
    codigo: item.codigo,
    mascaraSubceldas: item.mascara,
    resolucionCm: item.resolucionCm,
    subceldas: item.mascara < MASCARA_COMPLETA_25 ? mascaraASubceldas(item.mascara) : [],
  }));
}

export function formatearSubceldasLista(mascara: number): string {
  const subs = mascaraASubceldas(mascara);
  return subs
    .slice(0, 8)
    .map((s) => `(${s.subFila + 1},${s.subCol + 1})`)
    .join(', ') + (subs.length > 8 ? `… (+${subs.length - 8})` : '');
}
