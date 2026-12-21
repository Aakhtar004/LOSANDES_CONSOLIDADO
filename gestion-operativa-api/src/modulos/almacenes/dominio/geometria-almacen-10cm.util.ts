/**
 * Utilidad canónica de geometría física y submétrica (10 × 10 cm) para almacenes,
 * pisos, zonas CAD e inteligencia espacial (HAL-085).
 *
 * Mantiene compatibilidad total con la arquitectura macro/micro de Canvas V11:
 * - Cuadrante macro: 0,50 × 0,50 m = 0,25 m² (25 microceldas en máscara de 25 bits).
 * - Microcelda: 0,10 × 0,10 m = 0,01 m² (bit = subFila * 5 + subCol, 0..24).
 * - Almacenes no múltiplos de 0,50 m (ej. 13,3 × 20,7 m): la grilla envolvente usa
 *   Math.ceil(cm / 50) para no amputar centímetros reales y la máscara perimetral
 *   deshabilita los bits fuera del polígono físico real (275,31 m² / 27.531 microceldas).
 */

export interface Punto2D {
  x: number;
  y: number;
}

export interface ParametrosFormaAlmacen {
  brazoAnchoM?: number;
  brazoLargoM?: number;
  cabezaLargoM?: number;
  troncoAnchoM?: number;
  baseSuperiorM?: number;
  baseInferiorM?: number;
  desplazamientoSuperiorM?: number;
}

export type FormaAlmacenBd = 'rectangular' | 'forma_l' | 'forma_t' | 'trapecio' | 'poligono';

export interface GrupoCadMalla {
  id: string;
  name: string;
  type: string;
  cells: number[];
  /** Máscara opcional de 25 bits (10×10 cm) por índice lineal de cuadrante macro 50 cm */
  subceldasPorCelda?: Record<string, number>;
  notes?: string;
  xInicioM?: number;
  yInicioM?: number;
  anchoGeometricoM?: number;
  largoGeometricoM?: number;
  superficieGeometricaM2?: number;
}

export const MASCARA_CELDA_COMPLETA = 33554431; // (1 << 25) - 1
export const LADO_MACRO_M = 0.5;
export const LADO_MICRO_M = 0.1;
export const AREA_MACRO_M2 = 0.25;
export const AREA_MICRO_M2 = 0.01;

const EPS = 1e-6;

export function aCentimetros(metros: number): number {
  return Math.round(Number(metros) * 100);
}

export function redondearM(valor: number, decimales = 2): number {
  const f = Math.pow(10, decimales);
  return Math.round(valor * f) / f;
}

/** Columnas macro envolventes (50 cm) que cubren el 100 % del ancho físico. */
export function cols50DeAncho(anchoM: number): number {
  return Math.max(1, Math.ceil(aCentimetros(anchoM) / 50));
}

/** Filas macro envolventes (50 cm) que cubren el 100 % del largo físico. */
export function rows50DeLargo(largoM: number): number {
  return Math.max(1, Math.ceil(aCentimetros(largoM) / 50));
}

/** Cantidad exacta de posiciones físicas de 10 cm completas en el eje X. */
export function cols10FisicasDeAncho(anchoM: number): number {
  return Math.max(1, Math.floor(aCentimetros(anchoM) / 10));
}

/** Cantidad exacta de posiciones físicas de 10 cm completas en el eje Y. */
export function rows10FisicasDeLargo(largoM: number): number {
  return Math.max(1, Math.floor(aCentimetros(largoM) / 10));
}

/** Normaliza identificadores de forma entre frontend ('poligono_libre') y BD ('poligono'). */
export function normalizarFormaAlmacen(forma?: string | null): FormaAlmacenBd {
  if (!forma) return 'rectangular';
  const f = forma.trim().toLowerCase();
  if (f === 'poligono_libre' || f === 'poligono') return 'poligono';
  if (f === 'forma_l' || f === 'forma_t' || f === 'trapecio' || f === 'rectangular') {
    return f;
  }
  return 'rectangular';
}

export function contarBits25(mascara: number): number {
  let x = mascara & MASCARA_CELDA_COMPLETA;
  let c = 0;
  while (x !== 0) {
    x &= x - 1;
    c++;
  }
  return c;
}

/** Fórmula Shoelace exacta para cualquier polígono simple. */
export function areaPoligonoShoelace(poly: Punto2D[]): number {
  if (!Array.isArray(poly) || poly.length < 3) return 0;
  let suma = 0;
  for (let i = 0; i < poly.length; i++) {
    const p1 = poly[i];
    const p2 = poly[(i + 1) % poly.length];
    suma += p1.x * p2.y - p2.x * p1.y;
  }
  return Math.abs(suma) / 2;
}

/** Perímetro real exacto del polígono. */
export function perimetroPoligono(poly: Punto2D[]): number {
  if (!Array.isArray(poly) || poly.length < 3) return 0;
  let total = 0;
  for (let i = 0; i < poly.length; i++) {
    const p1 = poly[i];
    const p2 = poly[(i + 1) % poly.length];
    total += Math.hypot(p2.x - p1.x, p2.y - p1.y);
  }
  return total;
}

export function boundingBoxPoligono(poly: Punto2D[]): {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  ancho: number;
  largo: number;
} {
  if (!poly.length) {
    return { minX: 0, minY: 0, maxX: 0, maxY: 0, ancho: 0, largo: 0 };
  }
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of poly) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  return { minX, minY, maxX, maxY, ancho: maxX - minX, largo: maxY - minY };
}

function orientacion(a: Punto2D, b: Punto2D, c: Punto2D): number {
  return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
}

function puntoEnSegmento(p: Punto2D, a: Punto2D, b: Punto2D): boolean {
  return (
    p.x >= Math.min(a.x, b.x) - EPS &&
    p.x <= Math.max(a.x, b.x) + EPS &&
    p.y >= Math.min(a.y, b.y) - EPS &&
    p.y <= Math.max(a.y, b.y) + EPS
  );
}

function segmentosSeIntersectan(a: Punto2D, b: Punto2D, c: Punto2D, d: Punto2D): boolean {
  const o1 = orientacion(a, b, c);
  const o2 = orientacion(a, b, d);
  const o3 = orientacion(c, d, a);
  const o4 = orientacion(c, d, b);

  if (((o1 > EPS && o2 < -EPS) || (o1 < -EPS && o2 > EPS)) &&
      ((o3 > EPS && o4 < -EPS) || (o3 < -EPS && o4 > EPS))) {
    return true;
  }
  if (Math.abs(o1) <= EPS && puntoEnSegmento(c, a, b)) return true;
  if (Math.abs(o2) <= EPS && puntoEnSegmento(d, a, b)) return true;
  if (Math.abs(o3) <= EPS && puntoEnSegmento(a, c, d)) return true;
  if (Math.abs(o4) <= EPS && puntoEnSegmento(b, c, d)) return true;
  return false;
}

/** Valida que un polígono sea simple, finito, cerrado correctamente y de área positiva. */
export function validarPoligonoSimple(
  verticesRaw: Punto2D[],
  opciones: {
    longitudMinSegmentoM?: number;
    anchoMaxM?: number;
    largoMaxM?: number;
    toleranciaBordeM?: number;
  } = {},
): { valido: boolean; error?: string; vertices: Punto2D[]; areaM2: number; perimetroM: number } {
  const minSeg = opciones.longitudMinSegmentoM ?? 0.1;
  const tol = opciones.toleranciaBordeM ?? 0.02;

  if (!Array.isArray(verticesRaw) || verticesRaw.length < 3) {
    return {
      valido: false,
      error: 'El polígono debe contener al menos 3 vértices válidos.',
      vertices: [],
      areaM2: 0,
      perimetroM: 0,
    };
  }

  const pts: Punto2D[] = [];
  for (let i = 0; i < verticesRaw.length; i++) {
    const v = verticesRaw[i];
    if (!v || typeof v.x !== 'number' || typeof v.y !== 'number' || !Number.isFinite(v.x) || !Number.isFinite(v.y)) {
      return {
        valido: false,
        error: `El vértice #${i + 1} contiene coordenadas no numéricas o infinitas.`,
        vertices: [],
        areaM2: 0,
        perimetroM: 0,
      };
    }
    if (v.x < -tol || v.y < -tol) {
      return {
        valido: false,
        error: `El vértice #${i + 1} (${v.x}, ${v.y}) no puede tener coordenadas negativas.`,
        vertices: [],
        areaM2: 0,
        perimetroM: 0,
      };
    }
    if (opciones.anchoMaxM !== undefined && v.x > opciones.anchoMaxM + tol) {
      return {
        valido: false,
        error: `El vértice #${i + 1} excede el ancho declarado (${v.x} m > ${opciones.anchoMaxM} m).`,
        vertices: [],
        areaM2: 0,
        perimetroM: 0,
      };
    }
    if (opciones.largoMaxM !== undefined && v.y > opciones.largoMaxM + tol) {
      return {
        valido: false,
        error: `El vértice #${i + 1} excede el largo declarado (${v.y} m > ${opciones.largoMaxM} m).`,
        vertices: [],
        areaM2: 0,
        perimetroM: 0,
      };
    }
    pts.push({ x: redondearM(v.x, 3), y: redondearM(v.y, 3) });
  }

  // Quitar vértice final si cierra exactamente sobre el primero
  if (pts.length > 3) {
    const first = pts[0];
    const last = pts[pts.length - 1];
    if (Math.hypot(first.x - last.x, first.y - last.y) < 0.01) {
      pts.pop();
    }
  }

  if (pts.length < 3) {
    return {
      valido: false,
      error: 'El polígono requiere al menos 3 vértices distintos.',
      vertices: [],
      areaM2: 0,
      perimetroM: 0,
    };
  }

  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % n];
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    if (len < minSeg - EPS) {
      return {
        valido: false,
        error: `El segmento entre los vértices #${i + 1} y #${((i + 1) % n) + 1} es demasiado corto o degenerado (${redondearM(len, 3)} m < ${minSeg} m).`,
        vertices: [],
        areaM2: 0,
        perimetroM: 0,
      };
    }
  }

  // Verificar ausencia de autointersecciones y espigas de 180°
  for (let i = 0; i < n; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % n];
    const cPrev = pts[(i + 2) % n];
    // Espiga colineal de retorno (dot negativo + colineal)
    if (Math.abs(orientacion(a, b, cPrev)) <= EPS) {
      const dot = (b.x - a.x) * (cPrev.x - b.x) + (b.y - a.y) * (cPrev.y - b.y);
      if (dot < -EPS) {
        return {
          valido: false,
          error: `El polígono presenta una arista superpuesta/invertida en el vértice #${((i + 1) % n) + 1}.`,
          vertices: [],
          areaM2: 0,
          perimetroM: 0,
        };
      }
    }

    for (let j = i + 2; j < n; j++) {
      // Saltar arista adyacente circular (0 y n-1 comparten vértice 0)
      if (i === 0 && j === n - 1) continue;
      const c = pts[j];
      const d = pts[(j + 1) % n];
      if (segmentosSeIntersectan(a, b, c, d)) {
        return {
          valido: false,
          error: `El polígono se autointersecta entre los segmentos #${i + 1} y #${j + 1}.`,
          vertices: [],
          areaM2: 0,
          perimetroM: 0,
        };
      }
    }
  }

  const areaM2 = redondearM(areaPoligonoShoelace(pts), 4);
  if (areaM2 <= 0.009) {
    return {
      valido: false,
      error: 'El polígono tiene área nula o degenerada.',
      vertices: [],
      areaM2: 0,
      perimetroM: 0,
    };
  }

  return {
    valido: true,
    vertices: pts,
    areaM2,
    perimetroM: redondearM(perimetroPoligono(pts), 4),
  };
}

/** Construye los vértices canónicos de un almacén según forma, dimensiones y parámetros opcionales. */
export function construirPoligonoAlmacen(
  formaRaw: string | undefined | null,
  anchoM: number,
  largoM: number,
  verticesInput?: Punto2D[] | null,
  parametrosForma?: ParametrosFormaAlmacen | null,
): Punto2D[] {
  const forma = normalizarFormaAlmacen(formaRaw);
  const W = Math.max(0.1, Number(anchoM) || 0);
  const L = Math.max(0.1, Number(largoM) || 0);

  if (Array.isArray(verticesInput) && verticesInput.length >= 3) {
    return verticesInput.map((v) => ({ x: redondearM(Number(v.x), 3), y: redondearM(Number(v.y), 3) }));
  }

  if (forma === 'forma_l') {
    const bw =
      parametrosForma?.brazoAnchoM && parametrosForma.brazoAnchoM > 0 && parametrosForma.brazoAnchoM < W
        ? redondearM(parametrosForma.brazoAnchoM, 2)
        : redondearM(W * 0.6, 2);
    const bl =
      parametrosForma?.brazoLargoM && parametrosForma.brazoLargoM > 0 && parametrosForma.brazoLargoM < L
        ? redondearM(parametrosForma.brazoLargoM, 2)
        : redondearM(L * 0.43, 2);
    return [
      { x: 0, y: 0 },
      { x: bw, y: 0 },
      { x: bw, y: bl },
      { x: W, y: bl },
      { x: W, y: L },
      { x: 0, y: L },
    ];
  }

  if (forma === 'forma_t') {
    const hl =
      parametrosForma?.cabezaLargoM && parametrosForma.cabezaLargoM > 0 && parametrosForma.cabezaLargoM < L
        ? redondearM(parametrosForma.cabezaLargoM, 2)
        : redondearM(L * 0.43, 2);
    const tw =
      parametrosForma?.troncoAnchoM && parametrosForma.troncoAnchoM > 0 && parametrosForma.troncoAnchoM < W
        ? redondearM(parametrosForma.troncoAnchoM, 2)
        : redondearM(W * 0.56, 2);
    const x1 = redondearM((W - tw) / 2, 2);
    const x2 = redondearM(x1 + tw, 2);
    return [
      { x: 0, y: 0 },
      { x: W, y: 0 },
      { x: W, y: hl },
      { x: x2, y: hl },
      { x: x2, y: L },
      { x: x1, y: L },
      { x: x1, y: hl },
      { x: 0, y: hl },
    ];
  }

  if (forma === 'trapecio') {
    const baseInf =
      parametrosForma?.baseInferiorM && parametrosForma.baseInferiorM > 0 && parametrosForma.baseInferiorM <= W
        ? redondearM(parametrosForma.baseInferiorM, 2)
        : redondearM(W * 0.74, 2);
    const x1 = redondearM((W - baseInf) / 2, 2);
    const x2 = redondearM(x1 + baseInf, 2);
    return [
      { x: 0, y: 0 },
      { x: W, y: 0 },
      { x: x2, y: L },
      { x: x1, y: L },
    ];
  }

  return [
    { x: 0, y: 0 },
    { x: W, y: 0 },
    { x: W, y: L },
    { x: 0, y: L },
  ];
}

/** Aplica retiro perimetral sobre un polígono base (conservador en polígonos ortogonales o generales). */
export function aplicarRetiroPoligono(polyBase: Punto2D[], retiroM: number): Punto2D[] {
  const r = Number(retiroM || 0);
  if (r <= 0 || polyBase.length < 3) return polyBase;
  const bb = boundingBoxPoligono(polyBase);
  if (bb.ancho - 2 * r < 0.2 || bb.largo - 2 * r < 0.2) {
    return [];
  }
  const cx = bb.minX + bb.ancho / 2;
  const cy = bb.minY + bb.largo / 2;
  const sx = (bb.ancho - 2 * r) / bb.ancho;
  const sy = (bb.largo - 2 * r) / bb.largo;
  return polyBase.map((p) => ({
    x: redondearM(cx + (p.x - cx) * sx, 3),
    y: redondearM(cy + (p.y - cy) * sy, 3),
  }));
}

/** Ray-casting con tolerancia inclusiva en frontera. */
export function puntoEnPoligono(x: number, y: number, poly: Punto2D[]): boolean {
  if (!poly || poly.length < 3) return false;
  // Comprobar primero si está sobre un borde
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    if (Math.abs(orientacion(a, b, { x, y })) <= 1e-6 && puntoEnSegmento({ x, y }, a, b)) {
      return true;
    }
  }
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const yi = poly[i].y;
    const xj = poly[j].x;
    const yj = poly[j].y;
    const intersect = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

/**
 * Calcula las máscaras de 25 bits (10×10 cm) válidas por cada cuadrante macro (50×50 cm).
 * Regla conservadora: una microcelda (0,10 × 0,10 m) es válida SOLO si sus 4 esquinas
 * interiores y su centro están contenidos en el polígono físico del piso y dentro de
 * [0..cols10Fisicas-1, 0..rows10Fisicas-1].
 */
export function calcularMascarasPerimetroPorCelda50(
  anchoM: number,
  largoM: number,
  poligono: Punto2D[],
): {
  cols50: number;
  rows50: number;
  cols10Fisicas: number;
  rows10Fisicas: number;
  mascaras: Int32Array;
  totalMicroceldasValidas: number;
} {
  const cols50 = cols50DeAncho(anchoM);
  const rows50 = rows50DeLargo(largoM);
  const cols10Fisicas = cols10FisicasDeAncho(anchoM);
  const rows10Fisicas = rows10FisicasDeLargo(largoM);
  const mascaras = new Int32Array(cols50 * rows50);

  const esRectangularExacto =
    poligono.length === 4 &&
    Math.abs(areaPoligonoShoelace(poligono) - anchoM * largoM) <= 0.01 &&
    boundingBoxPoligono(poligono).minX <= 0.005 &&
    boundingBoxPoligono(poligono).minY <= 0.005;

  let totalValidas = 0;

  for (let fila = 0; fila < rows50; fila++) {
    const rBase = fila * 5;
    for (let col = 0; col < cols50; col++) {
      const cBase = col * 5;
      const idx50 = fila * cols50 + col;

      if (esRectangularExacto && cBase + 4 < cols10Fisicas && rBase + 4 < rows10Fisicas) {
        mascaras[idx50] = MASCARA_CELDA_COMPLETA;
        totalValidas += 25;
        continue;
      }

      let mask = 0;
      for (let sr = 0; sr < 5; sr++) {
        const r10 = rBase + sr;
        if (r10 >= rows10Fisicas) continue;
        const y0 = r10 * LADO_MICRO_M + EPS;
        const y1 = (r10 + 1) * LADO_MICRO_M - EPS;
        const ym = r10 * LADO_MICRO_M + 0.05;

        for (let sc = 0; sc < 5; sc++) {
          const c10 = cBase + sc;
          if (c10 >= cols10Fisicas) continue;

          if (esRectangularExacto) {
            mask |= 1 << (sr * 5 + sc);
            totalValidas++;
            continue;
          }

          const x0 = c10 * LADO_MICRO_M + EPS;
          const x1 = (c10 + 1) * LADO_MICRO_M - EPS;
          const xm = c10 * LADO_MICRO_M + 0.05;

          if (
            puntoEnPoligono(x0, y0, poligono) &&
            puntoEnPoligono(x1, y0, poligono) &&
            puntoEnPoligono(x1, y1, poligono) &&
            puntoEnPoligono(x0, y1, poligono) &&
            puntoEnPoligono(xm, ym, poligono)
          ) {
            mask |= 1 << (sr * 5 + sc);
            totalValidas++;
          }
        }
      }
      mascaras[idx50] = mask;
    }
  }

  return {
    cols50,
    rows50,
    cols10Fisicas,
    rows10Fisicas,
    mascaras,
    totalMicroceldasValidas: totalValidas,
  };
}

/**
 * Combina y deduplica por `id` los grupos guardados bajo la clave numérica de piso
 * (`"1"`) y la clave UUID (`nivelId`), evitando el bug de `||` cuando una clave es `[]`.
 */
export function obtenerGruposDeduplicadosDePiso(
  groups: Record<string, any[]> | undefined | null,
  pisoNumero: number | string,
  nivelId?: string | null,
): GrupoCadMalla[] {
  if (!groups || typeof groups !== 'object') return [];
  const porNum = Array.isArray(groups[String(pisoNumero)]) ? groups[String(pisoNumero)] : [];
  const porId = nivelId && Array.isArray(groups[nivelId]) ? groups[nivelId] : [];
  const resultado: GrupoCadMalla[] = [];
  const vistos = new Set<string>();
  for (const g of [...porNum, ...porId]) {
    if (!g || typeof g !== 'object') continue;
    const key = String(g.id || `${g.name || ''}-${g.type || ''}`);
    if (vistos.has(key)) continue;
    vistos.add(key);
    resultado.push(g as GrupoCadMalla);
  }
  return resultado;
}

/** Devuelve la máscara de 25 bits efectiva ocupada por un grupo CAD dentro del cuadrante macro `idx50`. */
export function obtenerMascaraZonaEnCelda50(
  grupo: GrupoCadMalla,
  idx50: number,
  mascaraPerimetro50?: number,
): number {
  const tieneCell = Array.isArray(grupo.cells) && grupo.cells.includes(idx50);
  const subKey = String(idx50);
  let mask = 0;
  if (grupo.subceldasPorCelda && typeof grupo.subceldasPorCelda === 'object' && grupo.subceldasPorCelda[subKey] !== undefined) {
    mask = Number(grupo.subceldasPorCelda[subKey]) & MASCARA_CELDA_COMPLETA;
  } else if (tieneCell) {
    mask = MASCARA_CELDA_COMPLETA;
  }
  if (mascaraPerimetro50 !== undefined) {
    mask &= mascaraPerimetro50 & MASCARA_CELDA_COMPLETA;
  }
  return mask;
}

/** Encuentra la zona CAD que contiene un bit específico (`subIdx 0..24`) del cuadrante `idx50`. */
export function encontrarGrupoParaMicrocelda(
  gruposPiso: GrupoCadMalla[],
  idx50: number,
  subIdx: number,
  mascaraPerimetro50?: number,
): GrupoCadMalla | null {
  const bit = 1 << subIdx;
  if (mascaraPerimetro50 !== undefined && (mascaraPerimetro50 & bit) === 0) {
    return null;
  }
  for (const g of gruposPiso) {
    const mask = obtenerMascaraZonaEnCelda50(g, idx50, mascaraPerimetro50);
    if ((mask & bit) !== 0) return g;
  }
  return null;
}

/**
 * Encuentra el mayor rectángulo libre de `1`s en una matriz booleana/Uint8 2D (O(rows × cols)).
 * Sirve tanto para la submalla 10×10 cm como para cuadrantes de 50×50 cm.
 */
export function encontrarMayorRectanguloEnMatriz(
  matriz: Uint8Array,
  cols: number,
  rows: number,
): { col: number; row: number; ancho: number; largo: number; area: number } {
  const alturas = new Int32Array(cols);
  let mejor = { col: 0, row: 0, ancho: 0, largo: 0, area: 0 };

  for (let r = 0; r < rows; r++) {
    const offset = r * cols;
    for (let c = 0; c < cols; c++) {
      alturas[c] = matriz[offset + c] === 1 ? alturas[c] + 1 : 0;
    }
    const pila: number[] = [];
    for (let c = 0; c <= cols; c++) {
      const hActual = c === cols ? 0 : alturas[c];
      while (pila.length > 0 && hActual < alturas[pila[pila.length - 1]]) {
        const h = alturas[pila.pop()!];
        const w = pila.length === 0 ? c : c - pila[pila.length - 1] - 1;
        const area = h * w;
        if (area > mejor.area) {
          const cInicio = pila.length === 0 ? 0 : pila[pila.length - 1] + 1;
          mejor = {
            col: cInicio,
            row: r - h + 1,
            ancho: w,
            largo: h,
            area,
          };
        }
      }
      pila.push(c);
    }
  }
  return mejor;
}
