/**
 * Utilidad canónica de geometría física y submétrica (10 × 10 cm) para Frontend M03 (HAL-085).
 * Espejo exacto de `geometria-almacen-10cm.util.ts` en el backend NestJS para que la
 * previsualización, el CAD, las validaciones y la persistencia usen la misma fuente matemática.
 */

export interface Punto2DM03 {
  x: number;
  y: number;
}

export interface ParametrosFormaM03 {
  brazoAnchoM?: number;
  brazoLargoM?: number;
  cabezaLargoM?: number;
  troncoAnchoM?: number;
  baseInferiorM?: number;
}

export interface GrupoConSubceldas {
  id: string;
  name: string;
  type: string;
  cells: number[];
  subceldasPorCelda?: Record<string, number>;
}

export const MASCARA_25 = 33554431;
const EPS = 1e-6;

export function aCm(metros: number): number {
  return Math.round(Number(metros) * 100);
}

export function redondear(valor: number, decimales = 2): number {
  const f = Math.pow(10, decimales);
  return Math.round(valor * f) / f;
}

/** Columnas macro envolventes (50 cm) que cubren el 100 % del ancho físico. */
export function cols50DeAncho(anchoM: number): number {
  return Math.max(1, Math.ceil(aCm(anchoM) / 50));
}

/** Filas macro envolventes (50 cm) que cubren el 100 % del largo físico. */
export function rows50DeLargo(largoM: number): number {
  return Math.max(1, Math.ceil(aCm(largoM) / 50));
}

export function cols10FisicasDeAncho(anchoM: number): number {
  return Math.max(1, Math.floor(aCm(anchoM) / 10));
}

export function rows10FisicasDeLargo(largoM: number): number {
  return Math.max(1, Math.floor(aCm(largoM) / 10));
}

export function areaPoligonoShoelace(poly: Punto2DM03[]): number {
  if (!Array.isArray(poly) || poly.length < 3) return 0;
  let suma = 0;
  for (let i = 0; i < poly.length; i++) {
    const p1 = poly[i];
    const p2 = poly[(i + 1) % poly.length];
    suma += p1.x * p2.y - p2.x * p1.y;
  }
  return Math.abs(suma) / 2;
}

export function perimetroPoligono(poly: Punto2DM03[]): number {
  if (!Array.isArray(poly) || poly.length < 3) return 0;
  let total = 0;
  for (let i = 0; i < poly.length; i++) {
    const p1 = poly[i];
    const p2 = poly[(i + 1) % poly.length];
    total += Math.hypot(p2.x - p1.x, p2.y - p1.y);
  }
  return total;
}

function orientacion(a: Punto2DM03, b: Punto2DM03, c: Punto2DM03): number {
  return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
}

function puntoEnSegmento(p: Punto2DM03, a: Punto2DM03, b: Punto2DM03): boolean {
  return (
    p.x >= Math.min(a.x, b.x) - EPS &&
    p.x <= Math.max(a.x, b.x) + EPS &&
    p.y >= Math.min(a.y, b.y) - EPS &&
    p.y <= Math.max(a.y, b.y) + EPS
  );
}

function segmentosSeIntersectan(a: Punto2DM03, b: Punto2DM03, c: Punto2DM03, d: Punto2DM03): boolean {
  const o1 = orientacion(a, b, c);
  const o2 = orientacion(a, b, d);
  const o3 = orientacion(c, d, a);
  const o4 = orientacion(c, d, b);
  if (((o1 > EPS && o2 < -EPS) || (o1 < -EPS && o2 > EPS)) && ((o3 > EPS && o4 < -EPS) || (o3 < -EPS && o4 > EPS))) {
    return true;
  }
  if (Math.abs(o1) <= EPS && puntoEnSegmento(c, a, b)) return true;
  if (Math.abs(o2) <= EPS && puntoEnSegmento(d, a, b)) return true;
  if (Math.abs(o3) <= EPS && puntoEnSegmento(a, c, d)) return true;
  if (Math.abs(o4) <= EPS && puntoEnSegmento(b, c, d)) return true;
  return false;
}

export function validarPoligonoSimpleFE(
  verticesRaw: Punto2DM03[],
  anchoMaxM?: number,
  largoMaxM?: number,
  minSeg = 0.1,
): { valido: boolean; error?: string; vertices: Punto2DM03[]; areaM2: number; perimetroM: number } {
  if (!Array.isArray(verticesRaw) || verticesRaw.length < 3) {
    return { valido: false, error: 'El polígono requiere al menos 3 vértices (X, Y).', vertices: [], areaM2: 0, perimetroM: 0 };
  }
  const tol = 0.02;
  const pts: Punto2DM03[] = [];
  for (let i = 0; i < verticesRaw.length; i++) {
    const v = verticesRaw[i];
    if (!v || !Number.isFinite(v.x) || !Number.isFinite(v.y)) {
      return { valido: false, error: `El vértice #${i + 1} no es un número válido.`, vertices: [], areaM2: 0, perimetroM: 0 };
    }
    if (v.x < -tol || v.y < -tol) {
      return { valido: false, error: `El vértice #${i + 1} tiene coordenadas negativas.`, vertices: [], areaM2: 0, perimetroM: 0 };
    }
    if (anchoMaxM !== undefined && v.x > anchoMaxM + tol) {
      return { valido: false, error: `El vértice #${i + 1} supera el ancho (${v.x} > ${anchoMaxM} m).`, vertices: [], areaM2: 0, perimetroM: 0 };
    }
    if (largoMaxM !== undefined && v.y > largoMaxM + tol) {
      return { valido: false, error: `El vértice #${i + 1} supera el largo (${v.y} > ${largoMaxM} m).`, vertices: [], areaM2: 0, perimetroM: 0 };
    }
    pts.push({ x: redondear(v.x, 3), y: redondear(v.y, 3) });
  }
  if (pts.length > 3 && Math.hypot(pts[0].x - pts[pts.length - 1].x, pts[0].y - pts[pts.length - 1].y) < 0.01) {
    pts.pop();
  }
  if (pts.length < 3) {
    return { valido: false, error: 'Se requieren al menos 3 vértices distintos.', vertices: [], areaM2: 0, perimetroM: 0 };
  }
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % n];
    if (Math.hypot(b.x - a.x, b.y - a.y) < minSeg - EPS) {
      return { valido: false, error: `Segmento #${i + 1} demasiado corto (< ${minSeg} m).`, vertices: [], areaM2: 0, perimetroM: 0 };
    }
    for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue;
      if (segmentosSeIntersectan(a, b, pts[j], pts[(j + 1) % n])) {
        return { valido: false, error: `El polígono se autointersecta (segmentos #${i + 1} y #${j + 1}).`, vertices: [], areaM2: 0, perimetroM: 0 };
      }
    }
  }
  const areaM2 = redondear(areaPoligonoShoelace(pts), 4);
  if (areaM2 <= 0.009) {
    return { valido: false, error: 'El polígono tiene área nula o degenerada.', vertices: [], areaM2: 0, perimetroM: 0 };
  }
  return { valido: true, vertices: pts, areaM2, perimetroM: redondear(perimetroPoligono(pts), 4) };
}

export function construirPoligonoFormaFE(
  formaRaw: string,
  anchoM: number,
  largoM: number,
  verticesInput?: Punto2DM03[],
  params?: ParametrosFormaM03,
): Punto2DM03[] {
  const f = formaRaw === 'poligono_libre' ? 'poligono' : formaRaw;
  const W = Math.max(0.1, Number(anchoM) || 0);
  const L = Math.max(0.1, Number(largoM) || 0);

  if (f === 'poligono' && Array.isArray(verticesInput) && verticesInput.length >= 3) {
    return verticesInput;
  }
  if (f === 'forma_l') {
    const bw = params?.brazoAnchoM && params.brazoAnchoM > 0 && params.brazoAnchoM < W ? redondear(params.brazoAnchoM, 2) : redondear(W * 0.6, 2);
    const bl = params?.brazoLargoM && params.brazoLargoM > 0 && params.brazoLargoM < L ? redondear(params.brazoLargoM, 2) : redondear(L * 0.43, 2);
    return [
      { x: 0, y: 0 },
      { x: bw, y: 0 },
      { x: bw, y: bl },
      { x: W, y: bl },
      { x: W, y: L },
      { x: 0, y: L },
    ];
  }
  if (f === 'forma_t') {
    const hl = params?.cabezaLargoM && params.cabezaLargoM > 0 && params.cabezaLargoM < L ? redondear(params.cabezaLargoM, 2) : redondear(L * 0.43, 2);
    const tw = params?.troncoAnchoM && params.troncoAnchoM > 0 && params.troncoAnchoM < W ? redondear(params.troncoAnchoM, 2) : redondear(W * 0.56, 2);
    const x1 = redondear((W - tw) / 2, 2);
    const x2 = redondear(x1 + tw, 2);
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
  if (f === 'trapecio') {
    const baseInf = params?.baseInferiorM && params.baseInferiorM > 0 && params.baseInferiorM <= W ? redondear(params.baseInferiorM, 2) : redondear(W * 0.74, 2);
    const x1 = redondear((W - baseInf) / 2, 2);
    const x2 = redondear(x1 + baseInf, 2);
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

export function puntoEnPoligonoFE(x: number, y: number, poly: Punto2DM03[]): boolean {
  if (!poly || poly.length < 3) return false;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    if (Math.abs(orientacion(a, b, { x, y })) <= EPS && puntoEnSegmento({ x, y }, a, b)) {
      return true;
    }
  }
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x, yi = poly[i].y;
    const xj = poly[j].x, yj = poly[j].y;
    const intersect = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function calcularMascarasPerimetro50FE(
  anchoM: number,
  largoM: number,
  poly: Punto2DM03[],
): Int32Array {
  const cols50 = cols50DeAncho(anchoM);
  const rows50 = rows50DeLargo(largoM);
  const cols10F = cols10FisicasDeAncho(anchoM);
  const rows10F = rows10FisicasDeLargo(largoM);
  const mascaras = new Int32Array(cols50 * rows50);

  let minX = Infinity, minY = Infinity;
  for (const p of poly) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
  }
  const esRectExacto = poly.length === 4 && Math.abs(areaPoligonoShoelace(poly) - anchoM * largoM) <= 0.01 && minX <= 0.005 && minY <= 0.005;

  for (let fila = 0; fila < rows50; fila++) {
    const rBase = fila * 5;
    for (let col = 0; col < cols50; col++) {
      const cBase = col * 5;
      const idx50 = fila * cols50 + col;
      if (esRectExacto && cBase + 4 < cols10F && rBase + 4 < rows10F) {
        mascaras[idx50] = MASCARA_25;
        continue;
      }
      let mask = 0;
      for (let sr = 0; sr < 5; sr++) {
        const r10 = rBase + sr;
        if (r10 >= rows10F) continue;
        const y0 = r10 * 0.1 + EPS;
        const y1 = (r10 + 1) * 0.1 - EPS;
        const ym = r10 * 0.1 + 0.05;
        for (let sc = 0; sc < 5; sc++) {
          const c10 = cBase + sc;
          if (c10 >= cols10F) continue;
          if (esRectExacto) {
            mask |= 1 << (sr * 5 + sc);
            continue;
          }
          const x0 = c10 * 0.1 + EPS;
          const x1 = (c10 + 1) * 0.1 - EPS;
          const xm = c10 * 0.1 + 0.05;
          if (
            puntoEnPoligonoFE(x0, y0, poly) &&
            puntoEnPoligonoFE(x1, y0, poly) &&
            puntoEnPoligonoFE(x1, y1, poly) &&
            puntoEnPoligonoFE(x0, y1, poly) &&
            puntoEnPoligonoFE(xm, ym, poly)
          ) {
            mask |= 1 << (sr * 5 + sc);
          }
        }
      }
      mascaras[idx50] = mask;
    }
  }
  return mascaras;
}

export function obtenerMascaraGrupoEnCelda50(g: GrupoConSubceldas, idx50: number): number {
  const key = String(idx50);
  if (g.subceldasPorCelda && g.subceldasPorCelda[key] !== undefined) {
    return Number(g.subceldasPorCelda[key]) & MASCARA_25;
  }
  return g.cells.includes(idx50) ? MASCARA_25 : 0;
}

export function aplicarRetiroPoligonoFE(polyBase: Punto2DM03[], retiroM: number): Punto2DM03[] {
  const r = Number(retiroM || 0);
  if (r <= 0 || !Array.isArray(polyBase) || polyBase.length < 3) return polyBase;
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const p of polyBase) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }
  const ancho = maxX - minX;
  const largo = maxY - minY;
  if (ancho - 2 * r < 0.2 || largo - 2 * r < 0.2) return [];
  const cx = minX + ancho / 2;
  const cy = minY + largo / 2;
  const sx = (ancho - 2 * r) / ancho;
  const sy = (largo - 2 * r) / largo;
  return polyBase.map((p) => ({
    x: redondear(cx + (p.x - cx) * sx, 3),
    y: redondear(cy + (p.y - cy) * sy, 3),
  }));
}

export function encontrarGrupoParaMicroceldaFE<T extends GrupoConSubceldas>(
  gruposPiso: T[],
  idx50: number,
  subIdx: number,
  mascaraPerimetro50?: Int32Array,
): T | null {
  if (subIdx < 0 || subIdx >= 25) return null;
  const bit = 1 << subIdx;
  if (mascaraPerimetro50 && idx50 >= 0 && idx50 < mascaraPerimetro50.length && (mascaraPerimetro50[idx50] & bit) === 0) {
    return null;
  }
  for (const g of gruposPiso) {
    const mask = obtenerMascaraGrupoEnCelda50(g, idx50);
    if ((mask & bit) !== 0) return g;
  }
  return null;
}

export function construirGrupoDesdeRectangulo10cm(
  xInicioM: number,
  yInicioM: number,
  anchoM: number,
  largoM: number,
  cols50: number,
  rows50: number,
  mascaraPerimetro50?: Int32Array,
): { cells: number[]; subceldasPorCelda: Record<string, number>; microceldas: number; areaM2: number } {
  const c10Start = Math.max(0, Math.round(xInicioM * 10));
  const r10Start = Math.max(0, Math.round(yInicioM * 10));
  const c10End = c10Start + Math.max(1, Math.round(anchoM * 10)) - 1;
  const r10End = r10Start + Math.max(1, Math.round(largoM * 10)) - 1;

  const map = new Map<number, number>();
  let micro = 0;

  for (let r10 = r10Start; r10 <= r10End; r10++) {
    const r50 = Math.floor(r10 / 5);
    if (r50 < 0 || r50 >= rows50) continue;
    const sr = r10 % 5;
    for (let c10 = c10Start; c10 <= c10End; c10++) {
      const c50 = Math.floor(c10 / 5);
      if (c50 < 0 || c50 >= cols50) continue;
      const sc = c10 % 5;
      const idx50 = r50 * cols50 + c50;
      const bit = 1 << (sr * 5 + sc);
      if (mascaraPerimetro50 && idx50 < mascaraPerimetro50.length && (mascaraPerimetro50[idx50] & bit) === 0) {
        continue;
      }
      map.set(idx50, (map.get(idx50) || 0) | bit);
      micro++;
    }
  }

  const cells: number[] = [];
  const subceldasPorCelda: Record<string, number> = {};
  for (const [idx50, mask] of Array.from(map.entries()).sort((a, b) => a[0] - b[0])) {
    cells.push(idx50);
    if (mask !== MASCARA_25) {
      subceldasPorCelda[String(idx50)] = mask;
    }
  }
  return { cells, subceldasPorCelda, microceldas: micro, areaM2: redondear(micro * 0.01, 2) };
}
