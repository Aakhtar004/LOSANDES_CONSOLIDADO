'use client';

import React, { useEffect, useLayoutEffect, useState, useMemo, useCallback, Suspense, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useSearchParams, useRouter } from 'next/navigation';
import { ClienteApi } from '@/compartido/cliente-api';
import { useAutenticacion } from '@/proveedores/proveedor-autenticacion';
import { InsigniaEstadoOperacion, EstadoOperacion } from '@/compartido/componentes/insignia-estado';
import { VisorPdfModal, ArchivoPdfInfo } from '@/compartido/componentes/visor-pdf-modal';
import { ModalGestionarAlmacenes } from './modal-gestionar-almacenes';
import { ModalEditarIngresoM03 } from './modal-editar-ingreso-m03';
import {
  Punto2DM03,
  ParametrosFormaM03,
  MASCARA_25,
  cols50DeAncho,
  rows50DeLargo,
  cols10FisicasDeAncho,
  rows10FisicasDeLargo,
  areaPoligonoShoelace,
  perimetroPoligono,
  validarPoligonoSimpleFE,
  construirPoligonoFormaFE,
  aplicarRetiroPoligonoFE,
  calcularMascarasPerimetro50FE,
  obtenerMascaraGrupoEnCelda50,
  encontrarGrupoParaMicroceldaFE,
  construirGrupoDesdeRectangulo10cm,
  redondear,
} from './geometria-m03-10cm';
import {
  Loader2,
  MapPin,
  Check,
  RefreshCw,
  ArrowUpRight,
  Move,
  History,
  FileText,
  Pencil,
  X,
  CheckCircle2,
  AlertTriangle,
  Info,
} from 'lucide-react';
import {
  MotorCapasV11,
  MotorGeometria10cm,
  PanelDiagnosticoV11,
  MetricTelemetryV11,
  ControladorCamaraCadV11,
  MarcadorSubmetrico10cm,
  TAMANOS_MARCADO_10CM,
  TamanoBloque10cm,
  ResultadoValidacionBloque10cm,
  MASCARA_COMPLETA_25,
  contarBits25,
} from '@/compartido/canvas-v11';

// ============================================================================
// MODELOS DE DATOS V05 — GEOMETRÍA, PISOS, CUADRANTES E INVENTARIO REAL
// ============================================================================

export type FormaAlmacen = 'rectangular' | 'forma_l' | 'forma_t' | 'trapecio' | 'poligono_libre';

export type TipoFuncionCelda =
  | 'estiba'
  | 'pasillo'
  | 'bloqueada'
  | 'rampa'
  | 'recepcion'
  | 'maniobra'
  | 'servicios';

export interface VerticeM {
  x: number;
  y: number;
}

export interface PisoV05 {
  id: string;
  name: string;
  inset: number; // Retiro perimétrico en metros
  height: number; // Altura en metros
  almacenId?: string;
  codigo?: string;
  pisoNumero?: number;
  poligono?: VerticeM[] | null;
}

export interface AlmacenV05 {
  id: string;
  code: string;
  name: string;
  width: number; // Ancho en metros
  length: number; // Largo en metros
  shape: FormaAlmacen;
  shapeLabel: string;
  vertices: VerticeM[];
  floors: PisoV05[];
  direccion?: string | null;
  alturaMetros?: number;
  cantidadPisos?: number;
  estaActivo?: boolean;
  parametrosForma?: ParametrosFormaM03;
  initial?: boolean;
}

export interface GrupoCadV05 {
  id: string;
  name: string;
  type: TipoFuncionCelda;
  cells: number[]; // Índices lineales: r * COLS + c
  subceldasPorCelda?: Record<string, number>;
  notes?: string;
  xInicioM?: number;
  yInicioM?: number;
  anchoGeometricoM?: number;
  largoGeometricoM?: number;
  superficieGeometricaM2?: number;
}

export interface IngresoDepositoV05 {
  id: string;
  movimientoId: string;
  number: string; // N° Ingreso
  manifest?: string; // N° Manifiesto
  client: string; // Cliente / Propietario
  product: string; // Producto
  qty: number; // Cantidad
  saldoDisponible?: number; // Saldo disponible
  unit: string; // Unidad
  level: string; // Nivel / Piso ('1', '2', etc.)
  pisoNumero?: number; // Número de piso real (1, 2, etc.)
  nivelEdificioId?: string; // UUID de nivel_edificio
  almacenId?: string; // UUID del almacén
  zoneId?: string; // ID de zona de estiba
  zonaNombre?: string | null;
  observacionesGenerales?: string | null;
  expedienteAdjuntoId?: string | null;
  expedienteAdjuntoNombre?: string | null;
  cells: number[]; // Índices de cuadrantes activos
  cuadrantesDetalle?: {
    fila: number;
    columna: number;
    codigo: string;
    estado?: string;
    mascaraSubceldas?: number;
    resolucionCm?: number;
    subceldas?: { subFila: number; subCol: number; subIndex: number }[];
  }[];
  cuadrantesHistoricos?: {
    fila: number;
    columna: number;
    codigo: string;
    estado?: string;
    mascaraSubceldas?: number;
    resolucionCm?: number;
    subceldas?: { subFila: number; subCol: number; subIndex: number }[];
  }[];
  microceldasActivas?: number;
  superficieOcupadaM2?: number;
  soloLecturaHistorico?: boolean;
  ref?: string; // Referencia expediente M06
  date: string; // Fecha formateada
  user: string; // Usuario responsable
  demo?: boolean;
  expedienteId?: string;
  expedienteDocumentalId?: string;
  informacionGeneralId?: string;
  numeroDeclaracion?: string;
  clienteRuc?: string;
  procedencia?: string;
  lugarIngreso?: string;
  viaTransporte?: string;
  tipoDocumentoTransporte?: string;
  numeroDocumentoTransporte?: string;
  formaEnvio?: string;
  empresaTransportista?: string;
  placasTransporte?: string[];
  depositoFrancoRazonSocial?: string;
  valorFobTotal?: number | null;
  valorCifTotal?: number | null;
  estadoLogistico?: 'sin_ubicacion' | 'en_deposito' | 'salida_parcial' | 'salida_completa';
  conteoSalidas?: number;
}

export interface ExpedienteReferencia {
  id: string;
  numeroDocumento: string;
  numeroIngresoOperativo?: string;
  numeroManifiesto?: string;
  tipoMovimiento: string;
  clienteNombre: string;
  clienteRuc?: string;
  procedencia: string;
  lugar: string;
  estado: string;
  almacenId?: string;
  almacenNombre?: string;
  viaTransporte?: string;
  tipoDocumentoTransporte?: string;
  numeroDocumentoTransporte?: string;
  formaEnvio?: string;
  empresaTransportista?: string;
  placasTransporte?: string[];
  depositoFrancoRazonSocial?: string;
  adjuntos?: any[];
}

const METERS = 0.5; // Resolución métrica estándar CAD V05 (0.50m por cuadrante)
const SURFACE = METERS * METERS; // 0.25 m² por cuadrante
const PAD_OP = 16; // Margen de seguridad perimétrico para evitar recorte de bordes, sombras y etiquetas en plano operativo

const TYPES: Record<
  TipoFuncionCelda,
  { title: string; color: string; light: string; text: string; icon: string }
> = {
  estiba: {
    title: 'Zona de estiba',
    color: '#2b68eb',
    light: '#dbe7ff',
    text: '#1646af',
    icon: 'grid',
  },
  pasillo: {
    title: 'Pasillo / circulación',
    color: '#4f8edb',
    light: '#e1efff',
    text: '#2b65a9',
    icon: 'square',
  },
  bloqueada: {
    title: 'Área bloqueada',
    color: '#e06572',
    light: '#ffe1e5',
    text: '#b4364e',
    icon: 'lock',
  },
  rampa: {
    title: 'Puerta / rampa',
    color: '#169b78',
    light: '#d7f5e9',
    text: '#087f60',
    icon: 'door',
  },
  recepcion: {
    title: 'Recepción / despacho',
    color: '#e0a037',
    light: '#fff0cf',
    text: '#a36b13',
    icon: 'warehouse',
  },
  maniobra: {
    title: 'Área de maniobra',
    color: '#9c74de',
    light: '#eee3ff',
    text: '#7149ba',
    icon: 'hand',
  },
  servicios: {
    title: 'Servicios / oficina',
    color: '#69778e',
    light: '#e8edf5',
    text: '#4a5c75',
    icon: 'warehouse',
  },
};

const CODES_FORMA: Record<FormaAlmacen, string> = {
  rectangular: 'Rectangular',
  forma_l: 'Forma en L',
  forma_t: 'Forma en T',
  trapecio: 'Trapecio',
  poligono_libre: 'Personalizado',
};

// ============================================================================
// MOTOR GEOMÉTRICO V05 (__warehouseGeometry)
// ============================================================================

const geo = {
  polygon(w: AlmacenV05, level: string = '1'): [number, number][] {
    const f = (w.floors || []).find(
      (fl) => String(fl.id) === String(level) || String(fl.pisoNumero) === String(level),
    );
    if (Array.isArray(f?.poligono) && f!.poligono!.length >= 3) {
      return f!.poligono!.map((v) => [Number(v.x), Number(v.y)]);
    }
    const basePts =
      Array.isArray(w.vertices) && w.vertices.length >= 3
        ? w.vertices.map((v) => ({ x: Number(v.x), y: Number(v.y) }))
        : construirPoligonoFormaFE(w.shape, w.width, w.length, w.vertices, w.parametrosForma);
    const inset = Number(f?.inset || 0);
    const finalPts = inset > 0 ? aplicarRetiroPoligonoFE(basePts, inset) : basePts;
    return finalPts.map((v) => [v.x, v.y]);
  },

  contains(x: number, y: number, w: AlmacenV05, level: string = '1'): boolean {
    const p = this.polygon(w, level);
    if (p.length < 3) return false;
    let inside = false;
    for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
      const a = p[i],
        b = p[j];
      const cross = (x - a[0]) * (b[1] - a[1]) - (y - a[1]) * (b[0] - a[0]);
      if (
        Math.abs(cross) < 1e-7 &&
        x >= Math.min(a[0], b[0]) - 1e-7 &&
        x <= Math.max(a[0], b[0]) + 1e-7 &&
        y >= Math.min(a[1], b[1]) - 1e-7 &&
        y <= Math.max(a[1], b[1]) + 1e-7
      ) {
        return true;
      }
      if (a[1] > y !== b[1] > y && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) {
        inside = !inside;
      }
    }
    return inside;
  },

  cellAllowed(i: number, w: AlmacenV05, level: string = '1', cols?: number): boolean {
    if (!w || i < 0) return false;
    const cCount = cols || cols50DeAncho(w.width);
    const c = i % cCount,
      r = Math.floor(i / cCount);
    // Una celda macro (50×50 cm) está permitida si al menos contiene una microcelda física de 10×10 cm válida
    const polyPts = this.polygon(w, level).map(([x, y]) => ({ x, y }));
    const cols10F = cols10FisicasDeAncho(w.width);
    const rows10F = rows10FisicasDeLargo(w.length);
    for (let sr = 0; sr < 5; sr++) {
      const r10 = r * 5 + sr;
      if (r10 >= rows10F) continue;
      for (let sc = 0; sc < 5; sc++) {
        const c10 = c * 5 + sc;
        if (c10 >= cols10F) continue;
        const x0 = c10 * 0.1 + 1e-6;
        const y0 = r10 * 0.1 + 1e-6;
        const x1 = (c10 + 1) * 0.1 - 1e-6;
        const y1 = (r10 + 1) * 0.1 - 1e-6;
        const xm = c10 * 0.1 + 0.05;
        const ym = r10 * 0.1 + 0.05;
        if (
          this.contains(x0, y0, w, level) &&
          this.contains(x1, y0, w, level) &&
          this.contains(x1, y1, w, level) &&
          this.contains(x0, y1, w, level) &&
          this.contains(xm, ym, w, level)
        ) {
          return true;
        }
      }
    }
    void polyPts;
    return false;
  },

  calcularMascaraCeldasPermitidas(
    w: AlmacenV05 | undefined | null,
    level: string,
    cols: number,
    total: number,
  ): { mask: Uint8Array; count: number; mascaraPerimetro50: Int32Array } {
    const mask = new Uint8Array(total);
    if (!w || total <= 0 || cols <= 0) {
      return { mask, count: 0, mascaraPerimetro50: new Int32Array(0) };
    }
    const polyPts: Punto2DM03[] = this.polygon(w, level).map(([x, y]) => ({ x, y }));
    if (polyPts.length < 3) {
      return { mask, count: 0, mascaraPerimetro50: new Int32Array(total) };
    }
    const mascaraPerimetro50 = calcularMascarasPerimetro50FE(w.width, w.length, polyPts);
    let count = 0;
    const len = Math.min(total, mascaraPerimetro50.length);
    for (let idx = 0; idx < len; idx++) {
      if (mascaraPerimetro50[idx] > 0) {
        mask[idx] = 1;
        count++;
      }
    }
    return { mask, count, mascaraPerimetro50 };
  },

  path(
    ctx: CanvasRenderingContext2D,
    w: AlmacenV05,
    level: string = '1',
    size: number = 24,
  ) {
    const p = this.polygon(w, level);
    ctx.beginPath();
    p.forEach(([x, y], i) => {
      const px = (x * size) / METERS;
      const py = (y * size) / METERS;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
  },

  ghost(
    ctx: CanvasRenderingContext2D,
    w: AlmacenV05,
    level: string,
    size: number,
    cols: number,
    groups: Record<string, GrupoCadV05[]>,
    stock: IngresoDepositoV05[] = [],
    alpha: number = 0.35,
    on: boolean = true,
    vis?: { minCol: number; maxCol: number; minRow: number; maxRow: number },
  ) {
    const floorObj = (w.floors || []).find((fl) => String(fl.id) === String(level) || String(fl.pisoNumero) === String(level));
    const n = floorObj ? Number(floorObj.pisoNumero) : Number(level);
    if (!w || !n || n < 2 || !on) return;
    const prevFloor = (w.floors || []).find((fl) => Number(fl.pisoNumero) === n - 1);
    const previous = prevFloor?.id || String(n - 1);
    const previousNumStr = String(n - 1);

    ctx.save();
    this.path(ctx, w, previous, size);
    ctx.fillStyle = `rgba(140, 165, 211, ${alpha * 0.32})`;
    ctx.fill();
    ctx.strokeStyle = `rgba(72, 117, 182, ${alpha * 0.9})`;
    ctx.lineWidth = 3;
    ctx.setLineDash([9, 5]);
    ctx.stroke();
    ctx.setLineDash([]);
    this.path(ctx, w, previous, size);
    ctx.clip();

    const gruposAnteriores = groups[previous] || groups[previousNumStr] || [];
    for (const g of gruposAnteriores) {
      ctx.globalAlpha = alpha * 0.88;
      ctx.fillStyle = TYPES[g.type]?.color || '#718dba';
      for (const i of g.cells) {
        const r = Math.floor(i / cols),
          c = i % cols;
        if (vis && (c < vis.minCol - 1 || c > vis.maxCol + 1 || r < vis.minRow - 1 || r > vis.maxRow + 1)) {
          continue;
        }
        ctx.fillRect(c * size + 1, r * size + 1, size - 2, size - 2);
      }
    }
    for (const e of stock) {
      const coincidePrevio =
        (e.nivelEdificioId && String(e.nivelEdificioId) === previous) ||
        String(e.level) === previous ||
        String(e.level) === previousNumStr ||
        (e.pisoNumero !== undefined && String(e.pisoNumero) === previousNumStr);
      if (!coincidePrevio) continue;
      ctx.globalAlpha = alpha * 0.9;
      ctx.fillStyle = '#e6a43a';
      for (const i of e.cells) {
        const r = Math.floor(i / cols),
          c = i % cols;
        if (vis && (c < vis.minCol - 1 || c > vis.maxCol + 1 || r < vis.minRow - 1 || r > vis.maxRow + 1)) {
          continue;
        }
        ctx.fillRect(c * size + 2, r * size + 2, size - 4, size - 4);
      }
    }
    ctx.restore();
  },

  outline(
    ctx: CanvasRenderingContext2D,
    w: AlmacenV05,
    level: string = '1',
    size: number = 24,
  ) {
    if (!w) return;
    ctx.save();
    ctx.lineJoin = 'round';
    if (size < 16) {
      // En vista general compacta conservar shadowBlur para paridad V10/V11
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#14243c';
      ctx.shadowColor = 'rgba(20, 36, 60, 0.35)';
      ctx.shadowBlur = 8;
      this.path(ctx, w, level, size);
      ctx.stroke();
    } else {
      // En zoom operativo/grande evitar Gaussian blur de 20 MP en Skia CPU usando doble trazo nítido equivalente
      this.path(ctx, w, level, size);
      ctx.lineWidth = 7;
      ctx.strokeStyle = 'rgba(20, 36, 60, 0.18)';
      ctx.stroke();
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#14243c';
      ctx.stroke();
    }
    ctx.restore();
  },
};

// ============================================================================
// NORMALIZACIÓN CANÓNICA DE GRUPOS POR PISO (HAL-067)
// ============================================================================
// Cada piso puede venir persistido bajo varias claves alias (número de piso y UUID del nivel).
// Si las listas divergen (p. ej. un grupo duplicado/solapado en una sola clave), el mapa mostraba
// zonas distintas según la clave que se leyera. Esta función produce UNA lista canónica por piso:
//   1. une alias en orden de prioridad (número de piso primero, luego UUID),
//   2. descarta grupos con id repetido o con nombre repetido en el mismo piso,
//   3. garantiza que una celda pertenezca a un solo grupo,
//   4. asigna la misma lista (misma referencia) a todas las claves alias.
// No modifica la base de datos: solo normaliza la vista en memoria.
function normalizarGruposPorPisoCanonico(
  cargados: Record<string, GrupoCadV05[]>,
  floors: { id: string | number; pisoNumero?: number }[] | undefined,
): { grupos: Record<string, GrupoCadV05[]>; descartados: string[] } {
  const resultado: Record<string, GrupoCadV05[]> = { ...cargados };
  const descartados: string[] = [];
  for (const fl of floors || []) {
    const uuidKey = String(fl.id);
    const numKey = String(fl.pisoNumero);
    const candidatos = [...(cargados[numKey] || []), ...(cargados[uuidKey] || [])];
    const idsVistos = new Set<string>();
    const nombresVistos = new Set<string>();
    const mascarasReclamadas = new Map<number, number>();
    const lista: GrupoCadV05[] = [];
    for (const g of candidatos) {
      const nombreNorm = String(g.name || '').trim().toLowerCase();
      if (idsVistos.has(String(g.id)) || (nombreNorm && nombresVistos.has(nombreNorm))) {
        descartados.push(`${g.name} (${g.id})`);
        continue;
      }
      idsVistos.add(String(g.id));
      if (nombreNorm) nombresVistos.add(nombreNorm);
      const celdasLibres: number[] = [];
      const subceldasAjustadas: Record<string, number> = {};
      let huboRecorte = false;
      for (const c of g.cells || []) {
        const maskPropia = obtenerMascaraGrupoEnCelda50(g, c);
        if (maskPropia <= 0) {
          huboRecorte = true;
          continue;
        }
        const maskUsada = mascarasReclamadas.get(c) || 0;
        const maskLibre = (maskPropia & ~maskUsada) & MASCARA_25;
        if (maskLibre === 0) {
          huboRecorte = true;
          continue;
        }
        if (maskLibre !== maskPropia) huboRecorte = true;
        celdasLibres.push(c);
        mascarasReclamadas.set(c, (maskUsada | maskLibre) & MASCARA_25);
        if (maskLibre !== MASCARA_25) {
          subceldasAjustadas[String(c)] = maskLibre;
        }
      }
      if (celdasLibres.length === 0) {
        descartados.push(`${g.name} (${g.id}) sin microceldas propias`);
        continue;
      }
      if (!huboRecorte) {
        lista.push(g);
      } else {
        lista.push({
          ...g,
          cells: celdasLibres,
          subceldasPorCelda: Object.keys(subceldasAjustadas).length > 0 ? subceldasAjustadas : undefined,
        });
      }
    }
    resultado[uuidKey] = lista;
    resultado[numKey] = lista;
  }
  return { grupos: resultado, descartados };
}

// ============================================================================
// ETIQUETADO COMPARTIDO DE ZONAS (HAL-067): anticolisión, centrado geométrico y LOD adaptativo
// Usado por el Diseñador CAD (#floorCanvas) y por Plano & Cuadrantes (#v4MapCanvas).
// ============================================================================
function dibujarEtiquetasZonas(
  ctx: CanvasRenderingContext2D,
  grupos: GrupoCadV05[],
  opts: {
    sz: number;
    cols: number;
    activoId?: string | null;
    enfocadoId?: string | null;
    ocultas?: Set<string>;
    limitesMap?: Map<string, { minr: number; maxr: number; minc: number; maxc: number }>;
  },
) {
  const { sz, cols, limitesMap } = opts;
  const ocultas = opts.ocultas ?? new Set<string>();
  const cajasEtiquetasOcupadas: { x: number; y: number; w: number; h: number }[] = [];

  // Priorizar zona activa, zonas enfocadas y zonas de estiba
  const gruposParaEtiquetas = [...grupos].sort((a, b) => {
    if (a.id === opts.activoId || a.id === opts.enfocadoId) return -1;
    if (b.id === opts.activoId || b.id === opts.enfocadoId) return 1;
    if (a.type === 'estiba' && b.type !== 'estiba') return -1;
    if (a.type !== 'estiba' && b.type === 'estiba') return 1;
    return b.cells.length - a.cells.length;
  });

  for (const g of gruposParaEtiquetas) {
    if (ocultas.has(g.id) || !g.cells.length) continue;

    const esActivo = g.id === opts.activoId;
    const esEnfocado = g.id === opts.enfocadoId;

    const lim = limitesMap?.get(g.id);
    let minr: number, maxr: number, minc: number, maxc: number;
    if (lim) {
      minr = lim.minr;
      maxr = lim.maxr;
      minc = lim.minc;
      maxc = lim.maxc;
    } else {
      minr = Infinity;
      maxr = -Infinity;
      minc = Infinity;
      maxc = -Infinity;
      for (const ci of g.cells) {
        const r = Math.floor(ci / cols);
        const c = ci % cols;
        if (r < minr) minr = r;
        if (r > maxr) maxr = r;
        if (c < minc) minc = c;
        if (c > maxc) maxc = c;
      }
    }

    const anchoCeldas = maxc - minc + 1;
    const largoCeldas = maxr - minr + 1;

    // Nivel de Detalle 1: Vista general lejana (sz < 10)
    if (sz < 10 && !esActivo && !esEnfocado) {
      if (g.cells.length >= 180) {
        const sigla =
          g.name.includes('Franja Superior')
            ? 'SC-Sup'
            : g.name.includes('Galpón C') || g.name.includes('Estiba C')
              ? g.name.includes('Izquierda')
                ? 'C-O'
                : g.name.includes('Derecha')
                  ? 'C-E'
                  : 'C'
              : g.name.includes('Galpón B') || g.name.includes('Estiba B')
                ? g.name.includes('Izquierda')
                  ? 'B-O'
                  : g.name.includes('Derecha')
                    ? 'B-E'
                    : 'B'
                : g.name.includes('Almacén A') || g.name.includes('Almacenamiento A')
                  ? 'A'
                  : g.name.includes('Almacén D') || g.name.includes('Almacenamiento D')
                    ? 'D'
                    : g.name.includes('Sector Central') || g.name.includes('SC')
                      ? g.name.includes('Estiba')
                        ? 'SC-Est'
                        : g.name.includes('Maniobra')
                          ? 'SC-Man'
                          : 'SC'
                      : g.name.includes('Oficinas')
                        ? 'OF'
                        : g.name.includes('C-2A')
                          ? 'C-2A'
                          : g.name.includes('C-2B')
                            ? 'C-2B'
                            : g.name.length <= 5
                              ? g.name
                              : g.name.split(/[\s-]+/).map((w) => w[0]).filter(Boolean).slice(0, 4).join('').toUpperCase();

        const lodFontPx = g.name.includes('Franja Superior')
          ? Math.max(9, Math.min(13, Math.round(sz * 1.45)))
          : Math.max(12, Math.min(22, Math.round(sz * 2.1)));
        const cx = ((minc + maxc + 1) / 2) * sz;
        const cy = ((minr + maxr + 1) / 2) * sz;

        ctx.save();
        ctx.font = `800 ${lodFontPx}px Inter,system-ui,sans-serif`;
        const lodW = ctx.measureText(sigla).width + 6;
        const lodH = lodFontPx + 4;
        const bx = cx - lodW / 2;
        const by = cy - lodH / 2;
        const colisionLod1 = cajasEtiquetasOcupadas.some(
          (c) => !(bx + lodW + 2 < c.x || bx > c.x + c.w + 2 || by + lodH + 2 < c.y || by > c.y + c.h + 2),
        );
        if (!colisionLod1) {
          cajasEtiquetasOcupadas.push({ x: bx, y: by, w: lodW, h: lodH });
          ctx.fillStyle = g.name.includes('Franja Superior') ? 'rgba(20, 83, 45, 0.72)' : 'rgba(25, 56, 74, 0.44)';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(sigla, cx, cy);
        }
        ctx.restore();
      }
      continue;
    }

    // Nivel de Detalle 2 y 3: Vista intermedia y cercana
    let textoEtiqueta = g.name;
    if (sz < 20 && !esActivo && !esEnfocado) {
      if (g.name.includes('Bahía Izquierda') && (g.name.includes('C') || g.name.includes('Galpón C'))) textoEtiqueta = 'Estiba C-Izq';
      else if (g.name.includes('Bahía Derecha') && (g.name.includes('C') || g.name.includes('Galpón C'))) textoEtiqueta = 'Estiba C-Der';
      else if (g.name.includes('Bahía Izquierda') && (g.name.includes('B') || g.name.includes('Galpón B'))) textoEtiqueta = 'Estiba B-Izq';
      else if (g.name.includes('Bahía Derecha') && (g.name.includes('B') || g.name.includes('Galpón B'))) textoEtiqueta = 'Estiba B-Der';
      else if (g.name.includes('Franja Superior')) textoEtiqueta = 'Estiba Sup. SC';
      else if (g.name.includes('Pasillo Central Galpón C')) textoEtiqueta = 'Pasillo C (4m)';
      else if (g.name.includes('Pasillo Central Galpón B')) textoEtiqueta = 'Pasillo B (4m)';
      else if (g.name.includes('Carril Camiones C')) textoEtiqueta = 'Vía Camión C';
      else if (g.name.includes('Carril Camiones B')) textoEtiqueta = 'Vía Camión B';
      else if (g.name.includes('Franja Maniobra y Giros')) textoEtiqueta = 'Maniobra SC';
      else if (g.name.includes('Zona Estiba Principal')) textoEtiqueta = 'Estiba Central SC';
      else if (g.name.includes('Patio Circulación Lateral')) textoEtiqueta = 'Circulación SC';
      else if (g.name.includes('Patio Maniobra Este')) textoEtiqueta = 'Maniobra Este';
      else if (g.name.includes('Zona Almacenamiento D')) textoEtiqueta = 'Almacén D';
      else if (g.name.includes('Zona Almacenamiento A')) textoEtiqueta = 'Almacén A';
      else if (g.name.includes('Oficinas Administrativas')) textoEtiqueta = 'Oficinas OF';
      else if (g.name.includes('Plataforma C-2A')) textoEtiqueta = 'C-2A (Piso 2)';
      else if (g.name.includes('Plataforma C-2B')) textoEtiqueta = 'C-2B (Piso 2)';
      else if (textoEtiqueta.length > 20) textoEtiqueta = textoEtiqueta.slice(0, 18) + '…';
    }

    const fontSize = Math.max(9, Math.min(13, Math.round(sz * 0.52)));
    ctx.font = `700 ${fontSize}px Inter,system-ui,sans-serif`;
    const textMetrics = ctx.measureText(textoEtiqueta);
    const textW = textMetrics.width;
    const boxW = textW + 16;
    const boxH = fontSize + 10;

    // Omitir rótulos en zonas diminutas (como puertas de 1 celda de alto) salvo si están activas/enfocadas
    if (!esActivo && !esEnfocado && (anchoCeldas * sz < boxW + 4 || largoCeldas * sz < boxH + 2)) {
      continue;
    }

    // Centrado geométrico inicial
    let posX = ((minc + maxc + 1) / 2) * sz - boxW / 2;
    let posY = ((minr + maxr + 1) / 2) * sz - boxH / 2;

    // Para pasillos o vías verticales alargadas, posicionar en un tercio para mayor visibilidad
    if (largoCeldas > anchoCeldas * 2.2) {
      posY = (minr + Math.min(18, Math.floor(largoCeldas * 0.35))) * sz;
    }

    // Confinar dentro del rectángulo exterior de la zona cuando la caja cabe
    const limMinX = minc * sz + 3;
    const limMaxX = (maxc + 1) * sz - boxW - 3;
    const limMinY = minr * sz + 3;
    const limMaxY = (maxr + 1) * sz - boxH - 3;
    if (limMaxX >= limMinX) {
      posX = Math.max(limMinX, Math.min(limMaxX, posX));
    }
    if (limMaxY >= limMinY) {
      posY = Math.max(limMinY, Math.min(limMaxY, posY));
    }

    // Algoritmo anticolisión estricto
    const colisiona = (x: number, y: number, w: number, h: number) => {
      return cajasEtiquetasOcupadas.some(
        (c) => !(x + w + 4 < c.x || x > c.x + c.w + 4 || y + h + 4 < c.y || y > c.y + c.h + 4),
      );
    };

    if (colisiona(posX, posY, boxW, boxH)) {
      let resuelto = false;
      const desplazamientosY = [
        posY + boxH + 6,
        posY - boxH - 6,
        posY + (boxH + 6) * 2,
        posY - (boxH + 6) * 2,
      ];
      for (const testY of desplazamientosY) {
        if (testY >= minr * sz + 3 && testY + boxH <= (maxr + 1) * sz - 3) {
          if (!colisiona(posX, testY, boxW, boxH)) {
            posY = testY;
            resuelto = true;
            break;
          }
        }
      }
      if (!resuelto && !esActivo && !esEnfocado) {
        // Si no cabe sin colisionar y no es la zona prioritaria, se omite el rótulo
        continue;
      }
    }

    cajasEtiquetasOcupadas.push({ x: posX, y: posY, w: boxW, h: boxH });

    // Renderizado de la etiqueta
    ctx.save();
    const colorTipo = TYPES[g.type]?.color || '#2b68eb';
    if (esActivo || esEnfocado) {
      ctx.shadowColor = 'rgba(37, 99, 235, 0.45)';
      ctx.shadowBlur = 8;
    }

    ctx.fillStyle = esActivo ? '#1d4ed8' : colorTipo;
    ctx.beginPath();
    ctx.roundRect(posX, posY, boxW, boxH, 5);
    ctx.fill();

    ctx.strokeStyle = esActivo ? '#ffffff' : 'rgba(255,255,255,0.85)';
    ctx.lineWidth = esActivo ? 1.5 : 0.8;
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillText(textoEtiqueta, posX + 8, posY + boxH / 2);
    ctx.restore();
  }

}

function dibujarRectanguloMedicionCanvas(
  ctx: CanvasRenderingContext2D,
  medicion: { filaInicio: number; colInicio: number; filaFin: number; colFin: number },
  sz: number,
  cols: number,
  rows: number,
) {
  const minR = Math.max(0, Math.min(medicion.filaInicio, medicion.filaFin));
  const maxR = Math.min(rows - 1, Math.max(medicion.filaInicio, medicion.filaFin));
  const minC = Math.max(0, Math.min(medicion.colInicio, medicion.colFin));
  const maxC = Math.min(cols - 1, Math.max(medicion.colInicio, medicion.colFin));
  const filas = maxR - minR + 1;
  const columnas = maxC - minC + 1;
  const x = minC * sz;
  const y = minR * sz;
  const w = columnas * sz;
  const h = filas * sz;

  const anchoM = (columnas * 0.5).toFixed(2);
  const largoM = (filas * 0.5).toFixed(2);
  const supM2 = (filas * columnas * 0.25).toFixed(2);
  const diagM = Math.hypot(columnas * 0.5, filas * 0.5).toFixed(2);

  ctx.save();
  ctx.fillStyle = 'rgba(14, 165, 233, 0.22)';
  ctx.fillRect(x, y, w, h);

  ctx.strokeStyle = '#0284c7';
  ctx.lineWidth = 2.4;
  ctx.setLineDash([6, 4]);
  ctx.strokeRect(x + 1, y + 1, Math.max(1, w - 2), Math.max(1, h - 2));

  // Diagonal de medición
  ctx.strokeStyle = 'rgba(3, 105, 161, 0.7)';
  ctx.lineWidth = 1.4;
  ctx.setLineDash([3, 3]);
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + w, y + h);
  ctx.stroke();

  const etiqueta = `${anchoM} × ${largoM} m · ${supM2} m² (diag. ${diagM} m)`;
  ctx.setLineDash([]);
  ctx.font = '700 11px Inter, system-ui, sans-serif';
  const tw = ctx.measureText(etiqueta).width + 16;
  const th = 22;
  const bx = Math.max(4, Math.min(cols * sz - tw - 4, x + w / 2 - tw / 2));
  const by = y - th - 6 > 4 ? y - th - 6 : Math.min(rows * sz - th - 4, y + h + 6);

  ctx.fillStyle = '#0c4a6e';
  ctx.beginPath();
  ctx.roundRect(bx, by, tw, th, 6);
  ctx.fill();

  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(etiqueta, bx + 8, by + th / 2);
  ctx.restore();
}

// ============================================================================
// FUNCIONES AUXILIARES
// ============================================================================

function generarUuidV4(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function formatDateLima(): string {
  return new Date().toLocaleString('es-PE', {
    timeZone: 'America/Lima',
    dateStyle: 'short',
    timeStyle: 'short',
  });
}

function formatNumber(n: number): string {
  return new Intl.NumberFormat('es-PE').format(n);
}

function formatArea(n: number): string {
  return (
    new Intl.NumberFormat('es-PE', {
      maximumFractionDigits: 3,
    }).format(n) + ' m²'
  );
}

// ============================================================================
// COMPONENTE PRINCIPAL M03 V05
// ============================================================================

function ContenidoInventarioDeposito() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { usuario } = useAutenticacion();

  const puedeConfigurarM03 = useMemo(() => {
    if (!usuario) return false;
    const roles = (usuario.roles || []).map((r) => String(r).toLowerCase());
    if (roles.some((r) => r.includes('administrador') || r.includes('administracion'))) return true;
    return (usuario.permisos || []).some(
      (p) =>
        (p.modulo === 'transversal' && p.accion === 'configurar') ||
        (p.modulo === 'M03' && p.accion === 'configurar'),
    );
  }, [usuario]);

  const puedeEscribirM03 = useMemo(() => {
    if (puedeConfigurarM03) return true;
    if (!usuario) return false;
    return (usuario.permisos || []).some(
      (p) => p.modulo === 'M03' && ['crear', 'editar', 'registrar', 'gestionar'].includes(p.accion),
    );
  }, [usuario, puedeConfigurarM03]);

  // 1. Estados Principales de Navegación (3 pestañas estrictas)
  const [tabActiva, setTabActiva] = useState<'visualizacion' | 'ingresos' | 'cad'>('visualizacion');
  const [cargando, setCargando] = useState(true);
  const [modalGestionarAlmacenesAbierto, setModalGestionarAlmacenesAbierto] = useState(false);
  const [ingresoEditandoModal, setIngresoEditandoModal] = useState<IngresoDepositoV05 | null>(null);

  // 2. Multi-Almacén y Pisos (Selector Global)
  const [almacenes, setAlmacenes] = useState<AlmacenV05[]>([]);
  const almacenesRef = useRef<AlmacenV05[]>([]);
  const [almacenActivoId, setAlmacenActivoId] = useState<string>('');
  const almacenActivoIdRef = useRef<string>('');
  const ultimoAlmCargadoRef = useRef<string>('');
  const urlParamsAplicadosRef = useRef<boolean>(false);
  const [nivelActivo, setNivelActivo] = useState<string>('1');

  // Capa fantasma difuminada
  const [ghostActivo, setGhostActivo] = useState<boolean>(true);
  const [ghostAlpha, setGhostAlpha] = useState<number>(0.5);

  // 3. Estado CAD (Pestaña 3)
  const [modoHerramienta, setModoHerramienta] = useState<'rect' | 'brush' | 'pan' | 'measure'>('rect');
  const [zoomCad, setZoomCad] = useState<number>(0.65);
  const [modoAutoZoomCad, setModoAutoZoomCad] = useState<boolean>(true);
  const modoAutoZoomCadRef = useRef<boolean>(true);
  const [gruposPorPiso, setGruposPorPiso] = useState<Record<string, GrupoCadV05[]>>({
    '1': [],
    '2': [],
  });
  const [celdasSeleccionadasCad, setCeldasSeleccionadasCad] = useState<Set<number>>(new Set());
  const [subceldasSeleccionadasCad, setSubceldasSeleccionadasCad] = useState<Map<number, number>>(new Map());
  const [resolucionCadCm, setResolucionCadCm] = useState<10 | 50>(10);
  const [modoEdicionGeometriaCad, setModoEdicionGeometriaCad] = useState<'agregar' | 'retirar'>('agregar');
  const [grupoActivoId, setGrupoActivoId] = useState<string | null>(null);
  const [grupoEditandoGeometriaId, setGrupoEditandoGeometriaId] = useState<string | null>(null);
  const [capasOcultas, setCapasOcultas] = useState<Set<string>>(new Set());
  const [etiquetaCoordenada, setEtiquetaCoordenada] = useState<string>(
    'Cuadrante: — · Herramienta: Rectángulo',
  );
  // Estados de ergonomía, navegación y cámara CAD (HAL-065)
  const [panelIzquierdoColapsado, setPanelIzquierdoColapsado] = useState<boolean>(false);
  const [panelDerechoColapsado, setPanelDerechoColapsado] = useState<boolean>(false);
  const [modoEnfoqueCad, setModoEnfoqueCad] = useState<boolean>(false);
  const [zonaEnfocadaTemporal, setZonaEnfocadaTemporal] = useState<string | null>(null);
  const [minimapaVisible, setMinimapaVisible] = useState<boolean>(true);
  const [espacioPresionado, setEspacioPresionado] = useState<boolean>(false);
  const [historialCad, setHistorialCad] = useState<string[]>([]);
  const [futuroCad, setFuturoCad] = useState<string[]>([]);
  const [snapshotGrupos, setSnapshotGrupos] = useState<string>('');
  const planoModificado = useMemo(
    () => Boolean(snapshotGrupos && JSON.stringify(gruposPorPiso) !== snapshotGrupos),
    [gruposPorPiso, snapshotGrupos],
  );

  // 4. Estado Operativo (Pestaña 1 - Registro sobre Plano)
  const [zoomOp, setZoomOp] = useState<number>(0.65);
  const [modoAutoZoomOp, setModoAutoZoomOp] = useState<boolean>(true);
  const modoAutoZoomOpRef = useRef<boolean>(true);
  const [modoHerramientaOp, setModoHerramientaOp] = useState<'select' | 'rect' | 'pan' | 'micro10'>('select');
  const [rectSeleccionOp, setRectSeleccionOp] = useState<{
    filaInicio: number;
    colInicio: number;
    filaFin: number;
    colFin: number;
  } | null>(null);
  const arrastreRectOpRef = useRef<{ filaInicio: number; colInicio: number } | null>(null);
  const [tamanoBloque10cm, setTamanoBloque10cm] = useState<TamanoBloque10cm>(TAMANOS_MARCADO_10CM[0]);
  const [accionTrazoMicro10, setAccionTrazoMicro10] = useState<'auto' | 'agregar' | 'desmarcar'>('auto');
  const [submodoMicro10, setSubmodoMicro10] = useState<'pincel' | 'rect'>('pincel');
  const [rectMicro10Op, setRectMicro10Op] = useState<{
    col10Ini: number;
    row10Ini: number;
    col10Fin: number;
    row10Fin: number;
  } | null>(null);
  const arrastreMicro10Ref = useRef<{
    pointerId: number;
    accion: 'agregar' | 'desmarcar';
    ultimaCol10: number;
    ultimaRow10: number;
    huboConflicto: boolean;
    ultimoMensajeConflicto: string | null;
  } | null>(null);
  const arrastreRectMicro10Ref = useRef<{ col10Ini: number; row10Ini: number } | null>(null);
  const [selecciones10Tick, setSelecciones10Tick] = useState<number>(0);
  const [conflictoBloque10Msg, setConflictoBloque10Msg] = useState<string | null>(null);
  const marcador10Ref = useRef<MarcadorSubmetrico10cm>(new MarcadorSubmetrico10cm());
  const preview10Ref = useRef<ResultadoValidacionBloque10cm | null>(null);
  const rafPreview10Ref = useRef<number | null>(null);
  const ultimoConflicto10MsgRef = useRef<string | null>(null);
  const ultimoTelemetryTsRef = useRef<number>(0);
  const [celdasSeleccionadasOp, setCeldasSeleccionadasOp] = useState<Set<number>>(new Set());
  const [zonaSeleccionadaId, setZonaSeleccionadaId] = useState<string | null>(null);
  const [ingresoEnfocadoId, setIngresoEnfocadoId] = useState<string | null>(null);
  const [pistaOp, setPistaOp] = useState<string>('');
  const [estadoRegTexto, setEstadoRegTexto] = useState<string>(
    'Sin registro reciente. Selecciona cuadrantes y registra el ingreso.',
  );
  const [estadoRegTipo, setEstadoRegTipo] = useState<'neutral' | 'ok' | 'error'>('neutral');
  // Paridad ergonómica y de cámara en Plano & Cuadrantes (HAL-067)
  const [panelRegistroOpColapsado, setPanelRegistroOpColapsado] = useState<boolean>(false);
  const [modoEnfoqueOp, setModoEnfoqueOp] = useState<boolean>(false);
  const [minimapaOpVisible, setMinimapaOpVisible] = useState<boolean>(true);
  // Inteligencia Espacial V09: Métricas, Modos de Mapa, Mediciones y Buscador de Espacios
  const [metricasEspaciales, setMetricasEspaciales] = useState<any | null>(null);
  const [cargandoMetricasEspaciales, setCargandoMetricasEspaciales] = useState<boolean>(false);
  const [modoMapaOp, setModoMapaOp] = useState<'ocupacion' | 'disponibilidad' | 'mediciones'>('ocupacion');
  const [vistaPanelLateralOp, setVistaPanelLateralOp] = useState<'registro' | 'capacidad' | 'buscador'>('registro');
  const [zonaCapacidadInspeccionId, setZonaCapacidadInspeccionId] = useState<string>('');
  const [espacioCandidatoEnfocado, setEspacioCandidatoEnfocado] = useState<any | null>(null);
  const [medicionOp, setMedicionOp] = useState<{
    filaInicio: number;
    colInicio: number;
    filaFin: number;
    colFin: number;
    es10cm?: boolean;
  } | null>(null);
  const [medicionCad, setMedicionCad] = useState<{
    filaInicio: number;
    colInicio: number;
    filaFin: number;
    colFin: number;
    es10cm?: boolean;
  } | null>(null);
  const arrastreMedicionOpRef = useRef<{ filaInicio: number; colInicio: number; es10cm?: boolean } | null>(null);

  // Diagnóstico Motor Único Canvas CAD V11 (HUD oculto por defecto; telemetría real sin valores falsos)
  const [panelDiagnosticoVisible, setPanelDiagnosticoVisible] = useState<boolean>(false);
  const motorV11Ref = useRef<MotorCapasV11 | null>(null);
  const [telemetriaV11, setTelemetriaV11] = useState<MetricTelemetryV11>({
    fps: 0,
    frameTimeMs: 0,
    drawCallsEfectivas: 0,
    celdasLogicasVisibles: 0,
    macroceldasVisibles: 0,
    totalMacroAlmacen: 0,
    totalMicroAlmacen: 0,
    scalePxPorMetro: 0,
    tilesVisibles: 0,
    cacheHitRatio: 0,
    cacheHits: 0,
    cacheMisses: 0,
    cacheSinMuestras: true,
    memoriaAproxMb: 12.0,
    tiempoReconstruccionCapaMs: 0,
    isIdle: true,
    nivelLod: 0,
    batchingActivo: true,
    dirtyRenderingActivo: true,
    tilingActivo: true,
  });

  const [busqAnchoM, setBusqAnchoM] = useState<string>('');
  const [busqLargoM, setBusqLargoM] = useState<string>('');
  const [busqSuperficieM2, setBusqSuperficieM2] = useState<string>('');
  const [busqPiso, setBusqPiso] = useState<string>('');
  const [busqZona, setBusqZona] = useState<string>('');
  const [busqPermitirRotacion, setBusqPermitirRotacion] = useState<boolean>(true);
  const [buscandoEspacios, setBuscandoEspacios] = useState<boolean>(false);
  const [resultadoBusquedaEspacios, setResultadoBusquedaEspacios] = useState<any | null>(null);
  const [montado, setMontado] = useState(false);
  const rafMinimapOpRef = useRef<number | null>(null);
  const rafMinimapCadRef = useRef<number | null>(null);
  const rafScrollRenderOpRef = useRef<number | null>(null);
  const rafScrollRenderCadRef = useRef<number | null>(null);
  const zoomBurstOpActiveRef = useRef<boolean>(false);
  const zoomBurstCadActiveRef = useRef<boolean>(false);
  const zoomSettleOpTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const zoomSettleCadTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const renderLienzoOpRef = useRef<(() => void) | null>(null);
  const renderLienzoCadRef = useRef<(() => void) | null>(null);
  const ultimoScrollRenderOpRef = useRef<{ left: number; top: number; wPx: number; hPx: number }>({
    left: -1,
    top: -1,
    wPx: 0,
    hPx: 0,
  });
  const ultimoScrollRenderCadRef = useRef<{ left: number; top: number; wPx: number; hPx: number }>({
    left: -1,
    top: -1,
    wPx: 0,
    hPx: 0,
  });
  const ultimaCeldaHoverCadRef = useRef<string>('');
  const [subceldasSalidaMaskPorCoord, setSubceldasSalidaMaskPorCoord] = useState<Record<string, number>>({});
  const zonaEnfocadaTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const enfoqueScrollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const animacionCamaraRef = useRef<number | null>(null);
  const camaraPendienteOpRef = useRef<{
    minR: number;
    maxR: number;
    minC: number;
    maxC: number;
    needsZoom: boolean;
  } | null>(null);
  const [camaraPendienteTick, setCamaraPendienteTick] = useState(0);
  const toastDedupRef = useRef<{ clave: string; ts: number }>({ clave: '', ts: 0 });
  const ultimoAlmacenAutoFitRef = useRef<string>('');

  useEffect(() => {
    setMontado(true);
  }, []);

  // Formulario Pestaña 1
  const [formDoc, setFormDoc] = useState('');
  const [formIngreso, setFormIngreso] = useState('');
  const [formManifiesto, setFormManifiesto] = useState('');
  const [formProducto, setFormProducto] = useState('');
  const [formCliente, setFormCliente] = useState('');
  const [formCantidad, setFormCantidad] = useState<string>('5');
  const [formUnidad, setFormUnidad] = useState('BULTOS');

  // 5. Estado de Consulta (Pestaña 2 - Trazabilidad e Ingresos)
  const [ingresos, setIngresos] = useState<IngresoDepositoV05[]>([]);
  const [busquedaTabla, setBusquedaTabla] = useState('');
  const [filtroEstadoTabla, setFiltroEstadoTabla] = useState<'todos' | 'activos' | 'despachados'>('todos');
  const [filtroPisoTabla, setFiltroPisoTabla] = useState<string>('todos');
  const [filtroZonaTabla, setFiltroZonaTabla] = useState<string>('todos');

  // 6. Expedientes Documentales M06
  const [expedientesM06, setExpedientesM06] = useState<ExpedienteReferencia[]>([]);
  const [expedienteSeleccionado, setExpedienteSeleccionado] = useState<ExpedienteReferencia | null>(null);
  const [buscandoM06, setBuscandoM06] = useState(false);
  const [sugerenciasM06, setSugerenciasM06] = useState<any[]>([]);
  const [mostrarDropdownM06, setMostrarDropdownM06] = useState(false);
  const [pdfVisorActivo, setPdfVisorActivo] = useState<ArchivoPdfInfo | null>(null);

  // 7. Modales V05
  // Modal Almacén
  const [modalAlmacenAbierto, setModalAlmacenAbierto] = useState(false);
  const [modoEdicionAlmacen, setModoEdicionAlmacen] = useState(false);
  const [almacenEditandoId, setAlmacenEditandoId] = useState<string | null>(null);
  const [almNombre, setAlmNombre] = useState('');
  const [almCodigo, setAlmCodigo] = useState('');
  const [almDireccion, setAlmDireccion] = useState('');
  const [almForma, setAlmForma] = useState<FormaAlmacen>('rectangular');
  const [almAnchoStr, setAlmAnchoStr] = useState<string>('20');
  const [almLargoStr, setAlmLargoStr] = useState<string>('13');
  const [almAlturaStr, setAlmAlturaStr] = useState<string>('6');
  const [almPisosStr, setAlmPisosStr] = useState<string>('1');
  const [almBrazoAnchoStr, setAlmBrazoAnchoStr] = useState<string>('');
  const [almBrazoLargoStr, setAlmBrazoLargoStr] = useState<string>('');
  const [almCabezaLargoStr, setAlmCabezaLargoStr] = useState<string>('');
  const [almTroncoAnchoStr, setAlmTroncoAnchoStr] = useState<string>('');
  const [almBaseInfStr, setAlmBaseInfStr] = useState<string>('');
  const [almVerticesRaw, setAlmVerticesRaw] = useState('');
  const [almErrorValidacion, setAlmErrorValidacion] = useState<string | null>(null);
  const [guardandoAlmacen, setGuardandoAlmacen] = useState(false);
  const guardandoAlmacenRef = useRef(false);

  // Modal Piso
  const [modalPisoAbierto, setModalPisoAbierto] = useState(false);
  const [modoEdicionPiso, setModoEdicionPiso] = useState(false);
  const [pisoNombre, setPisoNombre] = useState('');
  const [pisoInsetStr, setPisoInsetStr] = useState<string>('0');
  const [pisoAlturaStr, setPisoAlturaStr] = useState<string>('3');
  const [pisoError, setPisoError] = useState<string | null>(null);
  const [guardandoPiso, setGuardandoPiso] = useState(false);
  const guardandoPisoRef = useRef(false);

  // Modal Grupo CAD
  const [modalGrupoAbierto, setModalGrupoAbierto] = useState(false);
  const [modoModalGrupo, setModoModalGrupo] = useState<'create' | 'edit'>('create');
  const [grupoNombre, setGrupoNombre] = useState('');
  const [grupoTipo, setGrupoTipo] = useState<TipoFuncionCelda>('estiba');
  const [grupoNotas, setGrupoNotas] = useState('');
  const [grupoFilaInicio, setGrupoFilaInicio] = useState<string>('1');
  const [grupoFilaFin, setGrupoFilaFin] = useState<string>('1');
  const [grupoColInicio, setGrupoColInicio] = useState<string>('1');
  const [grupoColFin, setGrupoColFin] = useState<string>('1');
  const [grupoXInicioGeom, setGrupoXInicioGeom] = useState<string>('0');
  const [grupoYInicioGeom, setGrupoYInicioGeom] = useState<string>('0');
  const [grupoAnchoGeom, setGrupoAnchoGeom] = useState<string>('');
  const [grupoLargoGeom, setGrupoLargoGeom] = useState<string>('');
  const guardandoGrupoRef = useRef(false);
  const guardandoIngresoRef = useRef(false);
  const guardandoSalidaRef = useRef(false);
  const guardandoTrasladoRef = useRef(false);
  const idempotenciaSalidaRef = useRef<string>(generarUuidV4());
  const idempotenciaTrasladoRef = useRef<string>(generarUuidV4());

  // Modales Contextuales (P0-03 Salida y P0-04 Traslado)
  const [modalSalidaAbierto, setModalSalidaAbierto] = useState(false);
  const [archivoPdfSalida, setArchivoPdfSalida] = useState<{
    nombre: string;
    base64: string;
    tamano: number;
  } | null>(null);
  const [numeroDocSalida, setNumeroDocSalida] = useState('');
  const [observacionesDocSalida, setObservacionesDocSalida] = useState('');
  const [ingresoParaSalida, setIngresoParaSalida] = useState<IngresoDepositoV05 | null>(null);
  const [cantidadSalida, setCantidadSalida] = useState<number>(1);
  const [motivoSalida, setMotivoSalida] = useState('');
  const [esSalidaTotal, setEsSalidaTotal] = useState(false);
  const [celdasSeleccionadasSalida, setCeldasSeleccionadasSalida] = useState<{ fila: number; columna: number; codigo: string }[]>([]);
  const [modoSalidaLienzoPrincipal, setModoSalidaLienzoPrincipal] = useState<boolean>(false);
  const [vistaModalSalida, setVistaModalSalida] = useState<'mapa_almacen' | 'lote_cuadrantes'>('mapa_almacen');

  const [modalTrasladoAbierto, setModalTrasladoAbierto] = useState(false);
  const [modoReubicacion, setModoReubicacion] = useState(false);
  const [ingresoParaTraslado, setIngresoParaTraslado] = useState<IngresoDepositoV05 | null>(null);
  const [nivelDestinoTraslado, setNivelDestinoTraslado] = useState('1');
  const [motivoTraslado, setMotivoTraslado] = useState('');

  // Modal Historial de Ingreso y Trazabilidad M03 (IMG5)
  const [historialIngresoModal, setHistorialIngresoModal] = useState<IngresoDepositoV05 | null>(null);
  const [historialExpedienteDetalle, setHistorialExpedienteDetalle] = useState<any | null>(null);
  const [cargandoHistorialModal, setCargandoHistorialModal] = useState(false);

  // Notificaciones Toast flotantes (portal z-index 9999)
  const [toasts, setToasts] = useState<{ id: string; msg: string; kind?: 'success' | 'error' | 'info' | '' }[]>([]);

  // Estado Operativo Global
  const [estadoGuardado, setEstadoGuardado] = useState<EstadoOperacion>('inactivo');
  const [mensajeErrorGuardado, setMensajeErrorGuardado] = useState<string | null>(null);
  const [idempotenciaActiva, setIdempotenciaActiva] = useState<string>(generarUuidV4());

  // Refs de Lienzos Canvas
  const canvasMapRef = useRef<HTMLCanvasElement | null>(null);
  const scrollMapRef = useRef<HTMLDivElement | null>(null);

  const canvasFloorRef = useRef<HTMLCanvasElement | null>(null);
  const scrollViewportRef = useRef<HTMLDivElement | null>(null);
  const canvasPreviewRef = useRef<HTMLCanvasElement | null>(null);

  // Estados de arrastre / interacción
  const arrastreCadRef = useRef<{
    mode: 'rect' | 'brush' | 'pan' | 'measure';
    start: number | null;
    end: number | null;
    start10?: { col10: number; row10: number } | null;
    end10?: { col10: number; row10: number } | null;
    prev10?: { col10: number; row10: number } | null;
    preview: Set<number>;
    previewSub: Map<number, number>;
    base: Set<number>;
    baseSub: Map<number, number>;
    startX: number;
    startY: number;
    scrollLeft: number;
    scrollTop: number;
    prevHit: number | null;
    moved: boolean;
  } | null>(null);

  const arrastreOpRef = useRef<boolean>(false);
  const arrastreOpPanRef = useRef<{
    startX: number;
    startY: number;
    scrollLeft: number;
    scrollTop: number;
  } | null>(null);
  const accionPintadoOpRef = useRef<'add' | 'remove'>('add');

  // Controladores centrales de cámara CAD/Op (HAL-077 Fase A1)
  const zoomOpRef = useRef<number>(zoomOp);
  const zoomCadRef = useRef<number>(zoomCad);
  useEffect(() => {
    zoomOpRef.current = zoomOp;
  }, [zoomOp]);
  useEffect(() => {
    zoomCadRef.current = zoomCad;
  }, [zoomCad]);

  const camaraOpRef = useRef<ControladorCamaraCadV11 | null>(null);
  const camaraCadRef = useRef<ControladorCamaraCadV11 | null>(null);

  // ============================================================================
  // DERIVADOS Y ALMACÉN ACTIVO
  // ============================================================================

  const almacenActivo = useMemo(() => {
    if (!almacenes.length) return null;
    if (!almacenActivoId) return null;
    return almacenes.find((w) => w.id === almacenActivoId) || null;
  }, [almacenes, almacenActivoId]);

  const COLS = useMemo(() => (almacenActivo ? cols50DeAncho(almacenActivo.width) : 40), [almacenActivo]);
  const ROWS = useMemo(() => (almacenActivo ? rows50DeLargo(almacenActivo.length) : 26), [almacenActivo]);
  const TOTAL = COLS * ROWS;

  const CELDA_BASE_OP = 23;
  const CELDA_BASE_CAD = 24;

  if (!camaraOpRef.current) {
    camaraOpRef.current = new ControladorCamaraCadV11(zoomOp, {
      minZoom: 0.15,
      maxZoom: 4.5,
      baseCellPx: CELDA_BASE_OP,
      padPx: PAD_OP,
      cols: COLS,
      rows: ROWS,
    });
  }
  if (!camaraCadRef.current) {
    camaraCadRef.current = new ControladorCamaraCadV11(zoomCad, {
      minZoom: 0.15,
      maxZoom: 4.5,
      baseCellPx: CELDA_BASE_CAD,
      padPx: 0,
      cols: COLS,
      rows: ROWS,
    });
  }

  useEffect(() => {
    camaraOpRef.current?.actualizarConfig({ cols: COLS, rows: ROWS, padPx: PAD_OP, baseCellPx: CELDA_BASE_OP });
    camaraCadRef.current?.actualizarConfig({ cols: COLS, rows: ROWS, padPx: 0, baseCellPx: CELDA_BASE_CAD });
  }, [COLS, ROWS]);

  useEffect(() => {
    return () => {
      camaraOpRef.current?.dispose();
      camaraCadRef.current?.dispose();
    };
  }, []);

  const getCellSizeOp = useCallback(
    () => Math.max(2, Number((CELDA_BASE_OP * zoomOp).toFixed(4))),
    [zoomOp],
  );

  const getCellSizeCad = useCallback(
    () => Math.max(2, Number((CELDA_BASE_CAD * zoomCad).toFixed(4))),
    [zoomCad],
  );

  // V08: Sincronización directa de rectángulos de minimapa por DOM + rAF (cero re-renders en scroll)
  const sincronizarMinimapaOp = useCallback(() => {
    if (typeof window === 'undefined' || rafMinimapOpRef.current !== null) return;
    rafMinimapOpRef.current = requestAnimationFrame(() => {
      rafMinimapOpRef.current = null;
      const el = scrollMapRef.current;
      const canvas = canvasMapRef.current;
      const rectEl = document.getElementById('v4MinimapViewport');
      if (!el || !canvas || !rectEl) return;
      const elRect = el.getBoundingClientRect();
      const canvasRect = canvas.getBoundingClientRect();
      const gridW = canvasRect.width - PAD_OP * 2;
      const gridH = canvasRect.height - PAD_OP * 2;
      if (gridW <= 1 || gridH <= 1 || elRect.width <= 0 || elRect.height <= 0) return;
      const gridLeft = canvasRect.left + PAD_OP;
      const gridTop = canvasRect.top + PAD_OP;
      const visLeft = Math.max(0, elRect.left - gridLeft);
      const visTop = Math.max(0, elRect.top - gridTop);
      const camX = Math.max(0, Math.min(COLS - 4, (visLeft / gridW) * COLS));
      const camY = Math.max(0, Math.min(ROWS - 4, (visTop / gridH) * ROWS));
      const camW = Math.max(4, Math.min(COLS - camX, (elRect.width / gridW) * COLS));
      const camH = Math.max(4, Math.min(ROWS - camY, (elRect.height / gridH) * ROWS));
      rectEl.setAttribute('x', camX.toFixed(2));
      rectEl.setAttribute('y', camY.toFixed(2));
      rectEl.setAttribute('width', camW.toFixed(2));
      rectEl.setAttribute('height', camH.toFixed(2));
    });
  }, [COLS, ROWS]);

  const sincronizarMinimapaCad = useCallback(() => {
    if (typeof window === 'undefined' || rafMinimapCadRef.current !== null) return;
    rafMinimapCadRef.current = requestAnimationFrame(() => {
      rafMinimapCadRef.current = null;
      const el = scrollViewportRef.current;
      const canvas = canvasFloorRef.current;
      const rectEl = document.getElementById('cadMinimapViewport');
      if (!el || !canvas || !rectEl) return;
      const elRect = el.getBoundingClientRect();
      const canvasRect = canvas.getBoundingClientRect();
      if (canvasRect.width <= 1 || canvasRect.height <= 1 || elRect.width <= 0 || elRect.height <= 0) return;
      const visLeft = Math.max(0, elRect.left - canvasRect.left);
      const visTop = Math.max(0, elRect.top - canvasRect.top);
      const camX = Math.max(0, Math.min(COLS - 4, (visLeft / canvasRect.width) * COLS));
      const camY = Math.max(0, Math.min(ROWS - 4, (visTop / canvasRect.height) * ROWS));
      const camW = Math.max(4, Math.min(COLS - camX, (elRect.width / canvasRect.width) * COLS));
      const camH = Math.max(4, Math.min(ROWS - camY, (elRect.height / canvasRect.height) * ROWS));
      rectEl.setAttribute('x', camX.toFixed(2));
      rectEl.setAttribute('y', camY.toFixed(2));
      rectEl.setAttribute('width', camW.toFixed(2));
      rectEl.setAttribute('height', camH.toFixed(2));
    });
  }, [COLS, ROWS]);

  // Helper unificado de coincidencia inequívoca de piso (soporta UUID de PostgreSQL y número de piso)
  const pisoCoincideConNivelActivo = useCallback(
    (
      ingreso: { level?: string | number; pisoNumero?: number; nivelEdificioId?: string },
      targetNivel: string | number | undefined,
      alm: AlmacenV05 | null,
    ): boolean => {
      if (!targetNivel) return false;
      const targetStr = String(targetNivel);

      // 1. Coincidencia directa con nivelEdificioId (UUID)
      if (ingreso.nivelEdificioId && String(ingreso.nivelEdificioId) === targetStr) {
        return true;
      }

      // 2. Coincidencia directa con level string o número
      if (ingreso.level && String(ingreso.level) === targetStr) {
        return true;
      }

      // 3. Coincidencia directa con pisoNumero
      if (ingreso.pisoNumero !== undefined && String(ingreso.pisoNumero) === targetStr) {
        return true;
      }

      if (!alm || !alm.floors || alm.floors.length === 0) {
        return false;
      }

      // 4. Buscar el objeto piso activo en el almacén
      const floorTarget = alm.floors.find(
        (f) => String(f.id) === targetStr || String(f.pisoNumero) === targetStr,
      );

      if (!floorTarget) return false;

      // 5. Comparar si el nivelEdificioId del ingreso coincide con el id del piso activo
      if (ingreso.nivelEdificioId && String(ingreso.nivelEdificioId) === String(floorTarget.id)) {
        return true;
      }

      // 6. Comparar si el pisoNumero coincide
      const ingresoPisoNum =
        ingreso.pisoNumero !== undefined
          ? Number(ingreso.pisoNumero)
          : !isNaN(Number(ingreso.level))
            ? Number(ingreso.level)
            : null;

      if (ingresoPisoNum !== null && Number(floorTarget.pisoNumero) === ingresoPisoNum) {
        return true;
      }

      return false;
    },
    [],
  );

  // COR-01: Sincronizador de claves de piso (UUID y número de piso) para garantizar consistencia total
  const sincronizarGruposPorPiso = useCallback(
    (
      gruposActuales: Record<string, GrupoCadV05[]>,
      pisoIdOrNum: string | number,
      nuevosGruposDelPiso: GrupoCadV05[],
    ): Record<string, GrupoCadV05[]> => {
      const claves = new Set<string>([String(pisoIdOrNum)]);
      if (almacenActivo?.floors) {
        const f = almacenActivo.floors.find(
          (fl) => String(fl.id) === String(pisoIdOrNum) || String(fl.pisoNumero) === String(pisoIdOrNum),
        );
        if (f) {
          claves.add(String(f.id));
          claves.add(String(f.pisoNumero));
        }
      }
      const copia = { ...gruposActuales };
      for (const k of claves) {
        copia[k] = nuevosGruposDelPiso;
      }
      return copia;
    },
    [almacenActivo],
  );

  const gruposNivelActual = useMemo(() => {
    if (!almacenActivo) return [];
    const floorObj = almacenActivo.floors.find(
      (f) => String(f.id) === String(nivelActivo) || String(f.pisoNumero) === String(nivelActivo),
    );
    // HAL-067: lectura canónica por piso (una sola lista, sin duplicados ni solapes entre alias UUID/número)
    if (floorObj) {
      const bruto: Record<string, GrupoCadV05[]> = {};
      for (const k of [String(floorObj.pisoNumero), String(floorObj.id)]) {
        if (gruposPorPiso[k] !== undefined) bruto[k] = gruposPorPiso[k];
      }
      if (Object.keys(bruto).length > 0) {
        return normalizarGruposPorPisoCanonico(bruto, [floorObj]).grupos[String(floorObj.pisoNumero)] || [];
      }
    }
    return gruposPorPiso[String(nivelActivo)] ?? [];
  }, [almacenActivo, gruposPorPiso, nivelActivo]);

  const clavePisoMarcado10 = useMemo(() => {
    const almKey = almacenActivoId || 'alm';
    const floorObj = almacenActivo?.floors.find(
      (f) => String(f.id) === String(nivelActivo) || String(f.pisoNumero) === String(nivelActivo),
    );
    const pisoKey = floorObj
      ? String(floorObj.pisoNumero ?? floorObj.id)
      : String(nivelActivo || '1');
    return `${almKey}::piso:${pisoKey}`;
  }, [almacenActivoId, almacenActivo, nivelActivo]);

  const zonasPorPisoOrdenadas = useMemo(() => {
    return (almacenActivo?.floors || [])
      .map((f, idx) => {
        const pKey = String(f.pisoNumero ?? idx + 1);
        const brutoPiso: Record<string, GrupoCadV05[]> = {};
        if (gruposPorPiso[pKey] !== undefined) brutoPiso[pKey] = gruposPorPiso[pKey];
        if (gruposPorPiso[String(f.id)] !== undefined) brutoPiso[String(f.id)] = gruposPorPiso[String(f.id)];
        const zonas =
          Object.keys(brutoPiso).length > 0
            ? normalizarGruposPorPisoCanonico(brutoPiso, [f]).grupos[pKey] || []
            : [];
        return {
          key: String(f.id),
          label: `Piso ${f.pisoNumero || idx + 1} · ${f.name}`,
          zonas,
        };
      })
      .filter((item) => item.zonas.length > 0);
  }, [almacenActivo, gruposPorPiso]);

  const mapeoGruposPorCelda = useMemo(() => {
    const map: (GrupoCadV05 | null)[] = new Array(TOTAL).fill(null);
    gruposNivelActual.forEach((g) => {
      g.cells.forEach((c) => {
        if (c < TOTAL) map[c] = g;
      });
    });
    return map;
  }, [gruposNivelActual, TOTAL]);

  const { celdasPermitidasNivel, totalCeldasValidas, mascaraPerimetro50Nivel } = useMemo(() => {
    const res = geo.calcularMascaraCeldasPermitidas(almacenActivo, nivelActivo, COLS, TOTAL);
    return {
      celdasPermitidasNivel: res.mask,
      totalCeldasValidas: res.count,
      mascaraPerimetro50Nivel: res.mascaraPerimetro50,
    };
  }, [almacenActivo, nivelActivo, COLS, TOTAL]);

  const resolverGrupoMicroceldaActual = useCallback(
    (idx50: number, subIdx: number): GrupoCadV05 | null => {
      return encontrarGrupoParaMicroceldaFE(
        gruposNivelActual,
        idx50,
        subIdx,
        mascaraPerimetro50Nivel,
      );
    },
    [gruposNivelActual, mascaraPerimetro50Nivel],
  );

  const limitesPorGrupo = useMemo(() => {
    const map = new Map<string, { minr: number; maxr: number; minc: number; maxc: number }>();
    for (const g of gruposNivelActual) {
      if (!g.cells.length) continue;
      let minr = Infinity,
        maxr = -Infinity,
        minc = Infinity,
        maxc = -Infinity;
      for (const ci of g.cells) {
        const r = Math.floor(ci / COLS);
        const c = ci % COLS;
        if (r < minr) minr = r;
        if (r > maxr) maxr = r;
        if (c < minc) minc = c;
        if (c > maxc) maxc = c;
      }
      map.set(g.id, { minr, maxr, minc, maxc });
    }
    return map;
  }, [gruposNivelActual, COLS]);

  const {
    mapaOcupacionNivel,
    mapaMascaraOcupacionNivel,
    mapaOcupantesPorCeldaNivel,
  } = useMemo(() => {
    const map = new Map<number, IngresoDepositoV05>();
    const mapMask = new Map<number, number>();
    const mapLista = new Map<number, Array<{ ingreso: IngresoDepositoV05; mascara: number }>>();

    ingresos
      .filter(
        (e) =>
          (e.saldoDisponible === undefined || e.saldoDisponible > 0) &&
          e.estadoLogistico !== 'salida_completa' &&
          (!e.almacenId || !almacenActivo || e.almacenId === almacenActivo.id) &&
          pisoCoincideConNivelActivo(e, nivelActivo, almacenActivo),
      )
      .forEach((e) => {
        if (e.cuadrantesDetalle && e.cuadrantesDetalle.length > 0) {
          e.cuadrantesDetalle.forEach((cd) => {
            const ci = Number(cd.fila) * COLS + Number(cd.columna);
            const mask = Number(cd.mascaraSubceldas ?? MASCARA_COMPLETA_25) & MASCARA_COMPLETA_25;
            if (!map.has(ci)) map.set(ci, e);
            mapMask.set(ci, ((mapMask.get(ci) || 0) | mask) & MASCARA_COMPLETA_25);
            const lista = mapLista.get(ci) || [];
            if (!lista.some((item) => item.ingreso.movimientoId === e.movimientoId)) {
              lista.push({ ingreso: e, mascara: mask });
              mapLista.set(ci, lista);
            }
          });
        } else {
          e.cells.forEach((ci) => {
            if (!map.has(ci)) map.set(ci, e);
            mapMask.set(ci, MASCARA_COMPLETA_25);
            const lista = mapLista.get(ci) || [];
            if (!lista.some((item) => item.ingreso.movimientoId === e.movimientoId)) {
              lista.push({ ingreso: e, mascara: MASCARA_COMPLETA_25 });
              mapLista.set(ci, lista);
            }
          });
        }
      });
    return {
      mapaOcupacionNivel: map,
      mapaMascaraOcupacionNivel: mapMask,
      mapaOcupantesPorCeldaNivel: mapLista,
    };
  }, [ingresos, nivelActivo, almacenActivo, COLS, pisoCoincideConNivelActivo]);

  const buscarOcupanteEnCelda = useCallback(
    (cell50: number, subIndex?: number): IngresoDepositoV05 | undefined => {
      const lista = mapaOcupantesPorCeldaNivel.get(cell50);
      if (!lista || lista.length === 0) return undefined;
      if (subIndex !== undefined && subIndex >= 0 && subIndex < 25) {
        const bit = 1 << subIndex;
        const exacto = lista.find((item) => (item.mascara & bit) !== 0);
        if (exacto) return exacto.ingreso;
      }
      return lista[0].ingreso;
    },
    [mapaOcupantesPorCeldaNivel],
  );

  const labels = useCallback(
    (i: number) => {
      const r = Math.floor(i / COLS);
      const c = i % COLS;
      return `F${String(r + 1).padStart(2, '0')}-C${String(c + 1).padStart(2, '0')}`;
    },
    [COLS],
  );

  const datosBalizaGps = useMemo(() => {
    if (!ingresoEnfocadoId) return null;
    const ingresoEnfocado =
      ingresos.find((i) => i.id === ingresoEnfocadoId || i.movimientoId === ingresoEnfocadoId) || null;
    if (!ingresoEnfocado) return null;

    // Verificar si el ingreso pertenece al piso y almacén activo
    if (ingresoEnfocado.almacenId && almacenActivo && ingresoEnfocado.almacenId !== almacenActivo.id) {
      return null;
    }
    if (!pisoCoincideConNivelActivo(ingresoEnfocado, nivelActivo, almacenActivo)) {
      return null;
    }

    const saldoReal =
      ingresoEnfocado.saldoDisponible !== undefined ? ingresoEnfocado.saldoDisponible : ingresoEnfocado.qty;
    const esHistorico =
      saldoReal <= 0 ||
      ingresoEnfocado.estadoLogistico === 'salida_completa' ||
      Boolean(ingresoEnfocado.soloLecturaHistorico);

    const fuenteCoords =
      !esHistorico && ingresoEnfocado.cuadrantesDetalle && ingresoEnfocado.cuadrantesDetalle.length > 0
        ? ingresoEnfocado.cuadrantesDetalle
        : !esHistorico && ingresoEnfocado.cells && ingresoEnfocado.cells.length > 0
          ? ingresoEnfocado.cells.map((cell) => ({
            fila: Math.floor(cell / COLS),
            columna: cell % COLS,
            codigo: labels(cell),
          }))
          : ingresoEnfocado.cuadrantesHistoricos && ingresoEnfocado.cuadrantesHistoricos.length > 0
            ? ingresoEnfocado.cuadrantesHistoricos
            : (ingresoEnfocado.cuadrantesDetalle || []);

    const celdasCoords: { fila: number; columna: number; codigo: string; mascaraSubceldas?: number }[] = (
      fuenteCoords || []
    ).map((cd: any) => ({
      fila: Number(cd.fila),
      columna: Number(cd.columna),
      mascaraSubceldas:
        cd.mascaraSubceldas !== undefined ? Number(cd.mascaraSubceldas) : MASCARA_COMPLETA_25,
      codigo:
        cd.codigo ||
        `F${String(Number(cd.fila) + 1).padStart(2, '0')}-C${String(Number(cd.columna) + 1).padStart(2, '0')}`,
    }));

    if (celdasCoords.length === 0) return null;

    const sz = getCellSizeOp();
    let minC = Infinity,
      maxC = -Infinity,
      minR = Infinity,
      maxR = -Infinity;
    for (const coord of celdasCoords) {
      if (coord.columna < minC) minC = coord.columna;
      if (coord.columna > maxC) maxC = coord.columna;
      if (coord.fila < minR) minR = coord.fila;
      if (coord.fila > maxR) maxR = coord.fila;
    }

    const beaconX = ((minC + maxC + 1) / 2) * sz + PAD_OP;
    const beaconY = minR * sz + PAD_OP;

    let zonaEnfocada: any = null;
    if (ingresoEnfocado.zoneId) {
      zonaEnfocada = gruposNivelActual.find((g) => g.id === ingresoEnfocado.zoneId) || null;
    }
    if (!zonaEnfocada && celdasCoords.length > 0) {
      for (const coord of celdasCoords) {
        const idx = coord.fila * COLS + coord.columna;
        const g = mapeoGruposPorCelda[idx];
        if (g) {
          zonaEnfocada = g;
          break;
        }
      }
    }

    return {
      sz,
      esHistorico,
      coords: celdasCoords,
      cells: celdasCoords.map((c) => c.fila * COLS + c.columna),
      beaconX,
      beaconY,
      ingreso: ingresoEnfocado,
      zona: zonaEnfocada,
    };
  }, [
    ingresoEnfocadoId,
    ingresos,
    nivelActivo,
    almacenActivo,
    zoomOp,
    COLS,
    labels,
    pisoCoincideConNivelActivo,
    gruposNivelActual,
    mapeoGruposPorCelda,
  ]);


  const cerrarToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback((msg: string, kind: 'success' | 'error' | 'info' | '' = '') => {
    const texto = String(msg || '').trim();
    if (!texto) return;
    const ahora = Date.now();
    const clave = `${kind || 'info'}:${texto}`;
    if (toastDedupRef.current.clave === clave && ahora - toastDedupRef.current.ts < 1500) {
      return;
    }
    toastDedupRef.current = { clave, ts: ahora };
    const id = ahora.toString(36) + Math.random().toString(36).slice(2, 5);
    setToasts((prev) => [...prev.slice(-3), { id, msg: texto, kind }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4800);
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const raw = window.sessionStorage.getItem('sgo_pending_toast');
      if (!raw) return;
      const parsed = JSON.parse(raw) as {
        mensaje?: string;
        tipo?: 'success' | 'error' | 'info';
        ruta?: string;
      };
      if (!parsed?.ruta || parsed.ruta === '/inventario-deposito') {
        window.sessionStorage.removeItem('sgo_pending_toast');
        if (parsed?.mensaje) {
          showToast(parsed.mensaje, parsed.tipo || 'info');
        }
      }
    } catch {
      // Ignorar payload inválido en sessionStorage
    }
  }, [showToast]);

  const cancelarAnimacionCamara = useCallback(() => {
    if (animacionCamaraRef.current !== null) {
      cancelAnimationFrame(animacionCamaraRef.current);
      animacionCamaraRef.current = null;
    }
    if (enfoqueScrollTimerRef.current) {
      clearTimeout(enfoqueScrollTimerRef.current);
      enfoqueScrollTimerRef.current = null;
    }
    camaraPendienteOpRef.current = null;
    camaraOpRef.current?.limpiarAncla();
    camaraCadRef.current?.limpiarAncla();
  }, []);

  // ============================================================================
  // CARGA DE DATOS DE POSTGRESQL Y API
  // ============================================================================

  // Normalizador y deduplicador estricto de pisos para garantizar unicidad de IDs y claves React
  const normalizarPisos = useCallback((pisos: any[]): PisoV05[] => {
    const idsVistos = new Set<string>();
    return (pisos || []).map((p: any, idx: number) => {
      const numPiso = p.pisoNumero ?? p.piso_numero ?? (idx + 1);
      const realId = p.id ? String(p.id) : String(numPiso);
      let idStr = realId;
      if (idsVistos.has(idStr)) {
        idStr = `${idStr}_${idx + 1}`;
      }
      idsVistos.add(idStr);
      return {
        id: idStr,
        pisoNumero: numPiso,
        name: p.nombre || (numPiso === 1 ? 'Planta baja' : `Piso ${numPiso}`),
        inset: Number(p.retiroMetros ?? p.retiro_m ?? 0),
        height: Number(p.alturaMetros ?? p.altura_m ?? (idx * 3)),
        codigo: p.codigo,
        poligono: Array.isArray(p.poligono) ? p.poligono : null,
      };
    });
  }, []);

  // Cierre limpio de localización GPS y sanitización de parámetros URL
  const cerrarEnfoqueGps = useCallback((limpiarParams: boolean = true) => {
    setIngresoEnfocadoId(null);
    setPistaOp('');
    if (limpiarParams && typeof window !== 'undefined') {
      try {
        const url = new URL(window.location.href);
        let huboCambios = false;
        ['ingreso', 'movimientoId', 'expedienteId', 'piso', 'cliente', 'avisoHistorico'].forEach((param) => {
          if (url.searchParams.has(param)) {
            url.searchParams.delete(param);
            huboCambios = true;
          }
        });
        if (huboCambios) {
          const nuevaUrl = url.pathname + (url.search ? url.search : '');
          window.history.replaceState({}, '', nuevaUrl);
        }
      } catch (err) {
        console.warn('Error limpiando parámetros GPS de la URL:', err);
      }
    }
  }, []);

  // Enfoque visual GPS directo a los cuadrantes exactos del ingreso (IMG4 + consulta histórica solo lectura)
  const enfocarIngresoGps = useCallback(
    (e: IngresoDepositoV05, sincronizarUrl: boolean = true) => {
      cancelarAnimacionCamara();
      const floorObj = almacenActivo?.floors.find(
        (f) =>
          String(f.pisoNumero) === String(e.level) ||
          String(f.id) === String(e.level) ||
          (e.nivelEdificioId && String(f.id) === String(e.nivelEdificioId)),
      );
      const pisoId = floorObj?.id || e.nivelEdificioId || e.level || '1';
      setNivelActivo(pisoId);
      setIngresoEnfocadoId(e.id);
      setTabActiva('visualizacion');

      const saldoReal = e.saldoDisponible !== undefined ? e.saldoDisponible : e.qty;
      const esHistorico = saldoReal <= 0 || e.estadoLogistico === 'salida_completa' || Boolean(e.soloLecturaHistorico);

      const coordsFuente =
        !esHistorico && e.cuadrantesDetalle && e.cuadrantesDetalle.length > 0
          ? e.cuadrantesDetalle.map((cd) => ({ fila: Number(cd.fila), columna: Number(cd.columna) }))
          : !esHistorico && e.cells && e.cells.length > 0
            ? e.cells.map((cell) => ({ fila: Math.floor(cell / COLS), columna: cell % COLS }))
            : e.cuadrantesHistoricos && e.cuadrantesHistoricos.length > 0
              ? e.cuadrantesHistoricos.map((cd) => ({ fila: Number(cd.fila), columna: Number(cd.columna) }))
              : (e.cuadrantesDetalle || []).map((cd) => ({ fila: Number(cd.fila), columna: Number(cd.columna) }));

      setPistaOp(
        esHistorico
          ? `📍 Consulta histórica (solo lectura): Ingreso ${e.number} · Salida completa (0 ${e.unit}). ${coordsFuente.length > 0
            ? `${coordsFuente.length} cuadrante(s) históricos liberados.`
            : 'Sin historial de celdas disponible.'
          }`
          : `📍 Ubicación GPS: Ingreso ${e.number} · ${coordsFuente.length} cuadrante(s) destacados. Saldo disponible: ${saldoReal} ${e.unit}.`,
      );

      if (sincronizarUrl && typeof window !== 'undefined') {
        try {
          const url = new URL(window.location.href);
          if (almacenActivo?.id) url.searchParams.set('almacenId', almacenActivo.id);
          const pisoNum = floorObj?.pisoNumero || (!isNaN(Number(pisoId)) ? Number(pisoId) : 1);
          url.searchParams.set('piso', String(pisoNum));
          url.searchParams.set('ingreso', e.number);
          if (e.movimientoId) url.searchParams.set('movimientoId', e.movimientoId);
          if (e.expedienteId || e.expedienteDocumentalId) {
            url.searchParams.set('expedienteId', (e.expedienteId || e.expedienteDocumentalId)!);
          }
          if (esHistorico) {
            url.searchParams.set('modo', 'historico');
          } else if (url.searchParams.get('modo') === 'historico') {
            url.searchParams.delete('modo');
          }
          window.history.replaceState({}, '', url.pathname + (url.search ? url.search : ''));
        } catch (err) {
          console.warn('Error sincronizando URL al enfocar GPS:', err);
        }
      }

      if (coordsFuente.length > 0) {
        let minR = Infinity,
          maxR = -Infinity,
          minC = Infinity,
          maxC = -Infinity;
        for (const cd of coordsFuente) {
          if (cd.fila < minR) minR = cd.fila;
          if (cd.fila > maxR) maxR = cd.fila;
          if (cd.columna < minC) minC = cd.columna;
          if (cd.columna > maxC) maxC = cd.columna;
        }

        // Desactivar fit-to-view automático y delegar encuadre exacto tras montar la vista operativa
        setModoAutoZoomOp(false);
        modoAutoZoomOpRef.current = false;
        camaraPendienteOpRef.current = {
          minR,
          maxR,
          minC,
          maxC,
          needsZoom: true,
        };
        setCamaraPendienteTick((t) => t + 1);
      }
    },
    [almacenActivo, COLS, cancelarAnimacionCamara],
  );

  const cambiarAlmacenActivo = useCallback((nuevoId: string, limpiarParams: boolean = false) => {
    if (!nuevoId) return;
    setAlmacenActivoId(nuevoId);
    almacenActivoIdRef.current = nuevoId;
    cerrarEnfoqueGps(limpiarParams);
    setModoSalidaLienzoPrincipal(false);
    setModalSalidaAbierto(false);
    setIngresoParaSalida(null);
    setCeldasSeleccionadasSalida([]);
    setSubceldasSalidaMaskPorCoord({});
    setModoReubicacion(false);
    setIngresoParaTraslado(null);
    setMedicionOp(null);
    setMedicionCad(null);
    setCeldasSeleccionadasOp(new Set());
    setCeldasSeleccionadasCad(new Set());
    setSubceldasSeleccionadasCad(new Map());
    setGrupoActivoId(null);
    setGrupoEditandoGeometriaId(null);
    setZonaSeleccionadaId(null);
    setRectMicro10Op(null);
    arrastreMicro10Ref.current = null;
    arrastreRectMicro10Ref.current = null;
    preview10Ref.current = null;
    setConflictoBloque10Msg(null);
    ultimoConflicto10MsgRef.current = null;

    if (typeof window !== 'undefined') {
      try {
        sessionStorage.setItem('m03_ultimo_almacen_id', nuevoId);
        localStorage.setItem('m03_ultimo_almacen_id', nuevoId);

        // Limpiar parámetros de consulta de localización/GPS SOLO si se solicita explícitamente (ej. cambio manual en dropdown)
        if (limpiarParams) {
          const url = new URL(window.location.href);
          url.searchParams.delete('almacenId');
          url.searchParams.delete('ingreso');
          url.searchParams.delete('movimientoId');
          url.searchParams.delete('piso');
          url.searchParams.delete('expedienteId');
          url.searchParams.delete('cliente');
          url.searchParams.delete('avisoHistorico');
          window.history.replaceState({}, '', url.pathname + (url.search ? url.search : ''));
        }
      } catch (err) {
        console.warn('Error guardando almacén activo en almacenamiento local:', err);
      }
    }
  }, [cerrarEnfoqueGps]);

  const cargarAlmacenes = useCallback(async (preferenciaId?: string) => {
    try {
      setCargando(true);
      const res = await ClienteApi.get<any[]>('/almacenes');
      if (Array.isArray(res) && res.length > 0) {
        const formateados: AlmacenV05[] = res.map((r: any) => ({
          id: r.id,
          code: r.codigo,
          name: r.nombre,
          width: Number(r.anchoMetros || r.ancho_m || 20),
          length: Number(r.largoMetros || r.largo_m || 13),
          shape: (r.forma || 'rectangular') as FormaAlmacen,
          shapeLabel: CODES_FORMA[(r.forma || 'rectangular') as FormaAlmacen] || 'Rectangular',
          vertices: r.vertices || [],
          floors:
            Array.isArray(r.pisos) && r.pisos.length > 0
              ? normalizarPisos(r.pisos)
              : Array.from({ length: Number(r.cantidadPisos || r.cantidad_pisos || 1) }, (_, i) => ({
                id: String(i + 1),
                pisoNumero: i + 1,
                name: i === 0 ? 'Planta baja' : i === 1 ? 'Segundo piso' : `Piso ${i + 1}`,
                inset: 0,
                height: i * 3,
              })),
          direccion: r.direccion ?? null,
          alturaMetros: r.alturaMetros !== undefined ? Number(r.alturaMetros) : undefined,
          cantidadPisos: r.cantidadPisos !== undefined ? Number(r.cantidadPisos) : undefined,
          estaActivo: r.estaActivo !== undefined ? Boolean(r.estaActivo) : true,
          initial: false,
        }));
        setAlmacenes(formateados);
        almacenesRef.current = formateados;

        // W-03: Recordar último almacén visitado durante la sesión con consistencia y fallback seguro
        const urlAlmId = (!urlParamsAplicadosRef.current && typeof window !== 'undefined')
          ? new URLSearchParams(window.location.search).get('almacenId')
          : null;
        const ultimoAlmId = typeof window !== 'undefined'
          ? (sessionStorage.getItem('m03_ultimo_almacen_id') || localStorage.getItem('m03_ultimo_almacen_id'))
          : null;
        const actualEnMemoria = almacenActivoIdRef.current;

        let seleccionado = '';
        if (preferenciaId && formateados.some((a) => a.id === preferenciaId)) {
          seleccionado = preferenciaId;
        } else if (urlAlmId && formateados.some((a) => a.id === urlAlmId)) {
          seleccionado = urlAlmId;
        } else if (actualEnMemoria && formateados.some((a) => a.id === actualEnMemoria)) {
          seleccionado = actualEnMemoria;
        } else if (ultimoAlmId && formateados.some((a) => a.id === ultimoAlmId)) {
          seleccionado = ultimoAlmId;
        } else {
          seleccionado = formateados[0].id;
          if (ultimoAlmId && !formateados.some((a) => a.id === ultimoAlmId)) {
            showToast('El almacén seleccionado anteriormente ya no está disponible. Se seleccionó el primer depósito.', 'error');
          }
        }

        setAlmacenActivoId(seleccionado);
        almacenActivoIdRef.current = seleccionado;

        if (typeof window !== 'undefined' && seleccionado) {
          sessionStorage.setItem('m03_ultimo_almacen_id', seleccionado);
          localStorage.setItem('m03_ultimo_almacen_id', seleccionado);
        }
      } else {
        // TEC-08: Estado vacío honesto: cero datos ficticios, sin almacén simulado
        setAlmacenes([]);
        almacenesRef.current = [];
        setAlmacenActivoId('');
        almacenActivoIdRef.current = '';
      }
    } catch (err: any) {
      console.warn('Error cargando almacenes:', err);
    } finally {
      setCargando(false);
    }
  }, [normalizarPisos, showToast]);

  const recargarMetricasEspaciales = useCallback(async (almId: string) => {
    if (!almId) return;
    setCargandoMetricasEspaciales(true);
    try {
      const mRes = await ClienteApi.get<any>(`/almacenes/${almId}/metricas-espaciales`).catch(() => null);
      if (mRes && mRes.resumenAlmacen) {
        setMetricasEspaciales(mRes);
      }
    } finally {
      setCargandoMetricasEspaciales(false);
    }
  }, []);

  const cargarDatosAlmacenActivo = useCallback(
    async (almId: string) => {
      if (!almId) return;
      try {
        const [cuadRes, ingRes, expRes, pisosRes, metricasRes] = await Promise.all([
          ClienteApi.get<any>(`/almacenes/${almId}/cuadrantes`).catch(() => ({ groups: {} })),
          ClienteApi.get<any[]>(`/inventario/ingresos-deposito?almacenId=${almId}`).catch(() => []),
          ClienteApi.get<any>(`/archivo/expedientes-documentales?limite=30`).catch(() => ({ items: [] })),
          ClienteApi.get<any[]>(`/almacenes/${almId}/pisos`).catch(() => []),
          ClienteApi.get<any>(`/almacenes/${almId}/metricas-espaciales`).catch(() => null),
        ]);
        if (metricasRes && metricasRes.resumenAlmacen) {
          setMetricasEspaciales(metricasRes);
        }

        // 1. Grupos CAD por piso normalizados en todas las claves de piso (UUID y número)
        const loadedGroups = cuadRes?.groups || { '1': [], '2': [] };
        const targetAlm = almacenesRef.current.find((a) => a.id === almId) || almacenes.find((a) => a.id === almId);
        const { grupos: gruposNormalizados, descartados: gruposDescartados } = normalizarGruposPorPisoCanonico(
          loadedGroups,
          targetAlm?.floors,
        );
        if (gruposDescartados.length > 0) {
          console.warn('M03 HAL-067: grupos duplicados/solapados ignorados en la vista:', gruposDescartados);
        }
        setGruposPorPiso(gruposNormalizados);
        setSnapshotGrupos(JSON.stringify(gruposNormalizados));

        // 2. Ingresos de mercancía reales
        if (Array.isArray(ingRes)) {
          const targetAlm = almacenesRef.current.find((a) => a.id === almId) || almacenes.find((a) => a.id === almId);
          let colsParaAlm = targetAlm ? cols50DeAncho(targetAlm.width) : 0;
          if (!colsParaAlm) {
            try {
              const almRes = await ClienteApi.get<any>(`/almacenes/${almId}`);
              if (almRes && (almRes.anchoMetros || almRes.ancho_metros)) {
                colsParaAlm = cols50DeAncho(Number(almRes.anchoMetros || almRes.ancho_metros));
              }
            } catch { }
          }
          if (!colsParaAlm) colsParaAlm = COLS;

          const ingFormateados: IngresoDepositoV05[] = ingRes.map((r: any) => {
            const rawCuadrantes = Array.isArray(r.cuadrantes) ? r.cuadrantes : [];
            const saldoDisp = r.saldoDisponible !== undefined ? Number(r.saldoDisponible) : Number(r.cantidad || 0);
            const conteoSal = Number(r.conteoSalidas || 0);
            const estLog =
              r.estadoLogistico ||
              (saldoDisp <= 0 && conteoSal > 0
                ? 'salida_completa'
                : conteoSal > 0
                  ? 'salida_parcial'
                  : 'en_deposito');
            const esHistorico = saldoDisp <= 0 || estLog === 'salida_completa' || Boolean(r.soloLecturaHistorico);

            const rawCuadrantesActivos = esHistorico
              ? []
              : rawCuadrantes.filter((c: any) => !c.estado || c.estado === 'activo');
            const rawCuadrantesHistoricos = Array.isArray(r.cuadrantesHistoricos)
              ? r.cuadrantesHistoricos
              : rawCuadrantes.filter((c: any) => c.estado === 'liberado' || esHistorico);

            const cellIndices = rawCuadrantesActivos.map((c: any) => {
              const fila = Number(c.fila || 0);
              const col = Number(c.columna || 0);
              return fila * colsParaAlm + col;
            });
            const numPiso =
              r.pisoNumero !== undefined
                ? Number(r.pisoNumero)
                : !isNaN(Number(r.level))
                  ? Number(r.level)
                  : 1;
            return {
              id: r.movimientoId || r.id,
              movimientoId: r.movimientoId || r.id,
              number: r.numeroIngreso || r.motivo?.replace('Ingreso N° ', '') || 'ING-REAL',
              manifest: r.numeroManifiesto || r.lote || '—',
              client: r.cliente || 'Consignatario Real',
              product: r.producto || 'Mercancía Registrada',
              qty: Number(r.cantidad || 0),
              saldoDisponible: saldoDisp,
              estadoLogistico: estLog,
              soloLecturaHistorico: esHistorico,
              conteoSalidas: conteoSal,
              unit: r.unidad || 'UND',
              level: String(numPiso),
              pisoNumero: numPiso,
              nivelEdificioId: r.nivelEdificioId ? String(r.nivelEdificioId) : undefined,
              almacenId: almId,
              zoneId: r.zonaId || r.zoneId || undefined,
              zonaNombre: r.zonaNombre || null,
              observacionesGenerales: r.observacionesGenerales || null,
              expedienteAdjuntoId: r.expedienteAdjuntoId || null,
              expedienteAdjuntoNombre: r.expedienteAdjuntoNombre || null,
              cells: cellIndices,
              cuadrantesDetalle: rawCuadrantesActivos,
              cuadrantesHistoricos: rawCuadrantesHistoricos,
              ref: r.motivo || '',
              expedienteDocumentalId: r.expedienteDocumentalId || r.expediente_documental_id || undefined,
              expedienteId: r.expedienteDocumentalId || r.expediente_documental_id || undefined,
              informacionGeneralId: r.informacionGeneralId || undefined,
              numeroDeclaracion: r.numeroDeclaracion || r.numeroIngreso || undefined,
              clienteRuc: r.clienteRuc || undefined,
              procedencia: r.procedencia || undefined,
              lugarIngreso: r.lugarIngreso || undefined,
              viaTransporte: r.viaTransporte || undefined,
              tipoDocumentoTransporte: r.tipoDocumentoTransporte || undefined,
              numeroDocumentoTransporte: r.numeroDocumentoTransporte || undefined,
              formaEnvio: r.formaEnvio || undefined,
              empresaTransportista: r.empresaTransportista || undefined,
              placasTransporte: Array.isArray(r.placasTransporte) ? r.placasTransporte : [],
              depositoFrancoRazonSocial: r.depositoFrancoRazonSocial || undefined,
              valorFobTotal: r.valorFobTotal ?? null,
              valorCifTotal: r.valorCifTotal ?? null,
              date: r.fechaCreacion
                ? new Date(r.fechaCreacion).toLocaleString('es-PE', {
                  dateStyle: 'short',
                  timeStyle: 'short',
                })
                : formatDateLima(),
              user: r.usuarioCreacionNombre || 'Administrador',
              demo: false,
            };
          });
          setIngresos(ingFormateados);
        }

        // 3. Expedientes M06 para selector de Archivo Documental
        const expItems = expRes?.items || (Array.isArray(expRes) ? expRes : []);
        setExpedientesM06(expItems);

        // 4. Pisos actualizados + normalización canónica de nivelActivo si quedó con índice legacy ('1', '2')
        if (Array.isArray(pisosRes) && pisosRes.length > 0) {
          const pisosNorm = normalizarPisos(pisosRes);
          setAlmacenes((prev) =>
            prev.map((a) => {
              if (a.id === almId) {
                return {
                  ...a,
                  floors: pisosNorm,
                };
              }
              return a;
            }),
          );
          if (almacenActivoIdRef.current === almId) {
            setNivelActivo((prev) => {
              const coincidencia = pisosNorm.find(
                (f) => String(f.id) === String(prev) || String(f.pisoNumero) === String(prev),
              );
              return coincidencia ? coincidencia.id : (pisosNorm[0]?.id || prev);
            });
          }
        }
      } catch (err) {
        console.warn('Error sincronizando datos del almacén activo:', err);
      }
    },
    [COLS, normalizarPisos],
  );

  const buscarExpedientesM06 = useCallback(async (termino: string) => {
    try {
      setBuscandoM06(true);
      const query = termino.trim();
      const res = await ClienteApi.get<any>(
        `/archivo/expedientes-documentales?limite=30${query ? `&busqueda=${encodeURIComponent(query)}` : ''}`,
      );
      const items = res?.items || (Array.isArray(res) ? res : []);
      setSugerenciasM06(items);
      setMostrarDropdownM06(true);
    } catch (err) {
      console.warn('Error buscando expedientes M06:', err);
    } finally {
      setBuscandoM06(false);
    }
  }, []);

  // Mantener referencia sincronizada de almacén activo
  useEffect(() => {
    almacenActivoIdRef.current = almacenActivoId;
  }, [almacenActivoId]);

  const metricasPisoActivo = useMemo(() => {
    const pisoObj = almacenActivo?.floors.find(
      (f) => String(f.id) === String(nivelActivo) || String(f.pisoNumero) === String(nivelActivo),
    );
    const pisoSrv = metricasEspaciales?.pisos?.find(
      (p: any) =>
        String(p.nivelEdificioId) === String(nivelActivo) ||
        String(p.pisoNumero) === String(pisoObj?.pisoNumero ?? nivelActivo),
    );

    const zonasLocales = gruposNivelActual.map((g) => {
      const lim = limitesPorGrupo.get(g.id);
      const zSrv = pisoSrv?.zonas?.find((z: any) => z.id === g.id);
      let ocupCuadrantes = 0;
      let microOcup = 0;
      const ingresosZonaMap = new Map<string, any>();
      for (const ci of g.cells) {
        const mask = mapaMascaraOcupacionNivel.get(ci) || 0;
        if (mask > 0) {
          ocupCuadrantes++;
          microOcup += contarBits25(mask);
          const listaOcc = mapaOcupantesPorCeldaNivel.get(ci) || [];
          for (const item of listaOcc) {
            const occ = item.ingreso;
            const bitsItem = contarBits25(item.mascara);
            const prev = ingresosZonaMap.get(occ.id);
            if (prev) {
              prev.cuadrantes += 1;
              prev.microceldas += bitsItem;
              prev.superficieOperativaM2 = Number((prev.microceldas * 0.01).toFixed(2));
            } else {
              ingresosZonaMap.set(occ.id, {
                movimientoId: occ.movimientoId,
                numeroIngreso: occ.number,
                clienteNombre: occ.client,
                producto: occ.product,
                saldoDisponible: occ.saldoDisponible ?? occ.qty,
                cuadrantes: 1,
                microceldas: bitsItem,
                superficieOperativaM2: Number((bitsItem * 0.01).toFixed(2)),
              });
            }
          }
        }
      }
      const bloq = g.type === 'bloqueada' || (g.type as string) === 'bloqueo' ? g.cells.length : 0;
      const esEstiba = g.type === 'estiba';
      const disp = esEstiba ? Math.max(0, g.cells.length - ocupCuadrantes - bloq) : 0;
      const microTot = g.cells.reduce((acc, ci) => acc + contarBits25(obtenerMascaraGrupoEnCelda50(g, ci)), 0);
      const microBloq = g.type === 'bloqueada' || (g.type as string) === 'bloqueo' ? microTot : 0;
      const microDisp = esEstiba ? Math.max(0, microTot - microOcup - microBloq) : 0;
      const anchoGeom =
        typeof g.anchoGeometricoM === 'number' && g.anchoGeometricoM > 0
          ? g.anchoGeometricoM
          : lim
            ? (lim.maxc - lim.minc + 1) * 0.5
            : 0;
      const largoGeom =
        typeof g.largoGeometricoM === 'number' && g.largoGeometricoM > 0
          ? g.largoGeometricoM
          : lim
            ? (lim.maxr - lim.minr + 1) * 0.5
            : 0;
      const supGeom =
        typeof g.superficieGeometricaM2 === 'number' && g.superficieGeometricaM2 > 0
          ? g.superficieGeometricaM2
          : Number((microTot * 0.01).toFixed(2));
      const supOp = Number((microTot * 0.01).toFixed(2));
      return {
        id: g.id,
        nombre: g.name,
        tipo: g.type,
        habilitadaParaEstiba: esEstiba,
        anchoGeometricoM: anchoGeom,
        largoGeometricoM: largoGeom,
        perimetroGeometricoM: Number((2 * (anchoGeom + largoGeom)).toFixed(3)),
        superficieGeometricaM2: supGeom,
        cuadrantesTotales: g.cells.length,
        superficieOperativaM2: supOp,
        cuadrantesOcupados: ocupCuadrantes,
        superficieOcupadaM2: Number((microOcup * 0.01).toFixed(2)),
        cuadrantesBloqueados: bloq,
        superficieBloqueadaM2: Number((bloq * 0.25).toFixed(2)),
        cuadrantesDisponibles: disp,
        superficieLibreM2: Number((microDisp * 0.01).toFixed(2)),
        microceldasTotales: microTot,
        microceldasOcupadas: microOcup,
        microceldasDisponibles: microDisp,
        porcentajeOcupacion: esEstiba && microTot > 0 ? Number(((microOcup / microTot) * 100).toFixed(2)) : 0,
        mayorEspacioRectangularContinuo: zSrv?.mayorEspacioRectangularContinuo || null,
        fragmentacion: zSrv?.fragmentacion || null,
        ingresosActivos: Array.from(ingresosZonaMap.values()),
        restricciones: zSrv?.restricciones || [],
      };
    });

    const habCeldas = zonasLocales.filter((z) => z.habilitadaParaEstiba).reduce((a, z) => a + z.cuadrantesTotales, 0);
    const habGeomM2 = Number(
      zonasLocales.filter((z) => z.habilitadaParaEstiba).reduce((a, z) => a + z.superficieGeometricaM2, 0).toFixed(2),
    );
    const ocupCeldas = zonasLocales.filter((z) => z.habilitadaParaEstiba).reduce((a, z) => a + z.cuadrantesOcupados, 0);
    const bloqCeldas = zonasLocales.reduce((a, z) => a + z.cuadrantesBloqueados, 0);
    const dispCeldas = Math.max(0, habCeldas - ocupCeldas);
    const microHab = zonasLocales.filter((z) => z.habilitadaParaEstiba).reduce((a, z) => a + z.microceldasTotales, 0);
    const microOcup = zonasLocales.filter((z) => z.habilitadaParaEstiba).reduce((a, z) => a + z.microceldasOcupadas, 0);
    const microDisp = Math.max(0, microHab - microOcup);

    return {
      pisoNumero: pisoObj?.pisoNumero || 1,
      pisoNombre: pisoObj?.name || 'Planta baja',
      alturaMetros: pisoSrv?.alturaMetros || 3.0,
      cuadrantesHabilitadosEstiba: habCeldas,
      superficieHabilitadaEstibaM2: Number((habCeldas * 0.25).toFixed(2)),
      superficieHabilitadaEstibaGeometricaM2: habGeomM2,
      cuadrantesOcupados: ocupCeldas,
      superficieOcupadaM2: Number((microOcup * 0.01).toFixed(2)),
      cuadrantesDisponibles: dispCeldas,
      superficieLibreM2: Number((microDisp * 0.01).toFixed(2)),
      cuadrantesBloqueados: bloqCeldas,
      superficieBloqueadaM2: Number((bloqCeldas * 0.25).toFixed(2)),
      microceldasHabilitadasEstiba: microHab,
      microceldasOcupadas: microOcup,
      microceldasDisponibles: microDisp,
      porcentajeOcupacion: microHab > 0 ? Number(((microOcup / microHab) * 100).toFixed(2)) : 0,
      porcentajeDisponibilidad: microHab > 0 ? Number(((microDisp / microHab) * 100).toFixed(2)) : 0,
      mayorEspacioRectangularContinuo: pisoSrv?.mayorEspacioRectangularContinuo || null,
      fragmentacion: pisoSrv?.fragmentacion || null,
      zonas: zonasLocales,
      resumenAlmacen: metricasEspaciales?.resumenAlmacen || null,
    };
  }, [
    almacenActivo,
    nivelActivo,
    metricasEspaciales,
    gruposNivelActual,
    limitesPorGrupo,
    mapaMascaraOcupacionNivel,
    mapaOcupantesPorCeldaNivel,
  ]);

  const ejecutarBusquedaEspacios = useCallback(
    async (criteriosOverride?: {
      anchoMinimoM?: number;
      largoMinimoM?: number;
      superficieMinimaM2?: number;
      pisoIdONumero?: string;
      zonaIdONombre?: string;
      permitirRotacion?: boolean;
    }) => {
      if (!almacenActivoId) return;
      setBuscandoEspacios(true);
      try {
        const anchoVal = criteriosOverride?.anchoMinimoM ?? (busqAnchoM ? Number(busqAnchoM) : undefined);
        const largoVal = criteriosOverride?.largoMinimoM ?? (busqLargoM ? Number(busqLargoM) : undefined);
        const supVal =
          criteriosOverride?.superficieMinimaM2 ?? (busqSuperficieM2 ? Number(busqSuperficieM2) : undefined);
        const pisoVal =
          criteriosOverride?.pisoIdONumero !== undefined
            ? criteriosOverride.pisoIdONumero || undefined
            : busqPiso || undefined;
        const zonaVal =
          criteriosOverride?.zonaIdONombre !== undefined
            ? criteriosOverride.zonaIdONombre || undefined
            : busqZona || undefined;

        const res = await ClienteApi.post<any>(
          `/almacenes/${almacenActivoId}/buscar-espacios-disponibles`,
          {
            anchoMinimoM: anchoVal && anchoVal > 0 ? anchoVal : undefined,
            largoMinimoM: largoVal && largoVal > 0 ? largoVal : undefined,
            superficieMinimaM2: supVal && supVal > 0 ? supVal : undefined,
            pisoIdONumero: pisoVal,
            zonaIdONombre: zonaVal,
            permitirRotacion: criteriosOverride?.permitirRotacion ?? busqPermitirRotacion,
            limite: 10,
          },
        );
        setResultadoBusquedaEspacios(res);
      } catch (err: any) {
        showToast(err?.message || 'No se pudo completar la búsqueda espacial.', 'error');
      } finally {
        setBuscandoEspacios(false);
      }
    },
    [almacenActivoId, busqAnchoM, busqLargoM, busqSuperficieM2, busqPiso, busqZona, busqPermitirRotacion, showToast],
  );

  // Publicar contexto espacial para el Asistente Logístico «Los Andes»
  useEffect(() => {
    if (typeof window === 'undefined' || !almacenActivoId) return;
    const pisoObj = almacenActivo?.floors.find((f) => String(f.id) === String(nivelActivo));
    const zonaObj = gruposNivelActual.find((g) => g.id === (zonaSeleccionadaId || zonaCapacidadInspeccionId));
    const ingObj = ingresos.find((i) => i.id === ingresoEnfocadoId || i.movimientoId === ingresoEnfocadoId);
    const ctx = {
      moduloActual: 'M03',
      almacenId: almacenActivoId,
      almacenCodigo: almacenActivo?.code || null,
      almacenNombre: almacenActivo?.name || null,
      pisoId: pisoObj?.id || nivelActivo,
      pisoNumero: pisoObj?.pisoNumero || null,
      zonaId: zonaObj?.id || null,
      zonaNombre: zonaObj?.name || null,
      ingresoId: ingObj?.movimientoId || ingObj?.id || null,
      numeroIngreso: ingObj?.number || null,
    };
    localStorage.setItem('sgo_contexto_espacial_actual', JSON.stringify(ctx));
    window.dispatchEvent(new CustomEvent('sgo-m03-contexto', { detail: ctx }));
  }, [almacenActivoId, almacenActivo, nivelActivo, zonaSeleccionadaId, zonaCapacidadInspeccionId, ingresoEnfocadoId, gruposNivelActual, ingresos]);

  // Efecto para procesar parámetros de URL (navegación desde M06 / GPS)
  useEffect(() => {
    if (!searchParams || urlParamsAplicadosRef.current) return;
    const urlAlmId = searchParams.get('almacenId');
    const urlPiso = searchParams.get('piso');
    const urlIngreso = searchParams.get('ingreso');
    const urlMovId = searchParams.get('movimientoId');
    const urlExpId = searchParams.get('expedienteId');
    const urlModo = searchParams.get('modo');
    const avisoHistorico = searchParams.get('avisoHistorico');

    if (avisoHistorico) {
      showToast(avisoHistorico, '');
    }

    // COR-12: Modo Asignación desde M06 (expedientes sin ubicación física)
    if (urlModo === 'asignar') {
      const urlIngreso = searchParams.get('ingreso');
      const urlCliente = searchParams.get('cliente');
      const urlProducto = searchParams.get('producto');

      if (urlIngreso) setFormIngreso(urlIngreso);
      if (urlCliente) setFormCliente(urlCliente);
      if (urlProducto) setFormProducto(urlProducto);
      if (urlExpId) {
        setFormDoc(urlExpId);
        setExpedienteSeleccionado({
          id: urlExpId,
          numeroDocumento: urlIngreso || 'EXP-DOC',
          clienteNombre: urlCliente || '',
          tipoMovimiento: 'ingreso',
          procedencia: urlProducto || '',
          lugar: 'Almacén Principal',
          estado: 'disponible',
          adjuntos: [],
        });
        ClienteApi.get<any>(`/archivo/expedientes-documentales/${encodeURIComponent(urlExpId)}`)
          .then((expCompleto) => {
            if (expCompleto && expCompleto.id) {
              const saldoExp =
                expCompleto.saldoActual !== null && expCompleto.saldoActual !== undefined
                  ? Number(expCompleto.saldoActual)
                  : null;
              if (expCompleto.estadoLogistico === 'salida_completa' || (saldoExp !== null && saldoExp <= 0)) {
                setFormDoc('');
                setExpedienteSeleccionado(null);
                showToast(
                  'Este expediente ya completó su salida física (saldo 0). Solo se permite consulta histórica.',
                  'error',
                );
                if (typeof window !== 'undefined') {
                  const url = new URL(window.location.href);
                  url.searchParams.set('modo', 'historico');
                  window.history.replaceState({}, '', url.pathname + (url.search ? url.search : ''));
                }
                const targetHist = ingresos.find(
                  (i) => i.expedienteDocumentalId === expCompleto.id || i.expedienteId === expCompleto.id,
                );
                if (targetHist) {
                  enfocarIngresoGps(targetHist, false);
                } else {
                  setTabActiva('ingresos');
                }
                return;
              }
              setExpedienteSeleccionado(expCompleto);
              if (expCompleto.numeroIngresoOperativo || expCompleto.numeroDocumento) {
                setFormIngreso(expCompleto.numeroIngresoOperativo || expCompleto.numeroDocumento);
              }
              if (expCompleto.numeroManifiesto) {
                setFormManifiesto(expCompleto.numeroManifiesto);
              }
              if (expCompleto.clienteNombre) {
                setFormCliente(expCompleto.clienteNombre);
              }
              if (expCompleto.procedencia) {
                setFormProducto(expCompleto.procedencia);
              }
            }
          })
          .catch(() => { });
      }
      setIngresoEnfocadoId(null);
      setModoHerramientaOp('select');
      setModoReubicacion(false);
      setModoSalidaLienzoPrincipal(false);
      setCeldasSeleccionadasOp(new Set());
      setZonaSeleccionadaId(null);
      setTabActiva('visualizacion');
      setPistaOp(
        `Modo Asignación: Ubicando expediente ${urlIngreso || ''}. Selecciona cuadrantes libres de una zona de estiba en el plano.`,
      );
      showToast(
        `Modo Asignación: Ubicando expediente ${urlIngreso || ''}. Seleccione cuadrantes de estiba en el plano.`,
        'success',
      );
      if (urlAlmId && urlAlmId !== almacenActivoIdRef.current) {
        cambiarAlmacenActivo(urlAlmId, false);
      }
      if (urlPiso) {
        const alm = almacenes.find((w) => w.id === (urlAlmId || almacenActivoIdRef.current));
        const fl = alm?.floors?.find(
          (f) => String(f.pisoNumero) === String(urlPiso) || String(f.id) === String(urlPiso),
        );
        if (fl) setNivelActivo(fl.id);
      }
      urlParamsAplicadosRef.current = true;
      return;
    }

    const urlZonaId = searchParams.get('zonaId');
    if (!urlAlmId && !urlPiso && !urlIngreso && !urlMovId && !urlExpId && !urlZonaId) return;

    if (urlAlmId && urlAlmId !== almacenActivoIdRef.current) {
      cambiarAlmacenActivo(urlAlmId, false);
      return;
    }

    if (urlZonaId && gruposNivelActual.length > 0) {
      enfocarZonaOperativa(urlZonaId);
      setZonaCapacidadInspeccionId(urlZonaId);
      setVistaPanelLateralOp('capacidad');
      urlParamsAplicadosRef.current = true;
      return;
    }

    if (ingresos.length > 0) {
      const cleanUrl = urlIngreso ? urlIngreso.trim().toLowerCase() : '';
      const target = ingresos.find((i) => {
        if (urlMovId && (i.movimientoId === urlMovId || i.id === urlMovId)) return true;
        if (urlExpId && (i.expedienteId === urlExpId || i.expedienteDocumentalId === urlExpId)) return true;
        if (cleanUrl) {
          const num = i.number.trim().toLowerCase();
          if (num === cleanUrl || num.includes(cleanUrl) || cleanUrl.includes(num)) return true;
          if (i.ref && i.ref.toLowerCase().includes(cleanUrl)) return true;
          if (i.manifest && i.manifest.toLowerCase().includes(cleanUrl)) return true;
        }
        return false;
      });

      if (target) {
        enfocarIngresoGps(target, false);
        urlParamsAplicadosRef.current = true;
      } else if (!urlIngreso && !urlMovId && !urlExpId) {
        if (urlPiso) {
          const fl = almacenActivo?.floors.find(
            (f) => String(f.pisoNumero) === String(urlPiso) || String(f.id) === String(urlPiso),
          );
          setNivelActivo(fl?.id || urlPiso);
        }
        urlParamsAplicadosRef.current = true;
      }
    } else if (urlAlmId && !urlIngreso && !urlMovId && !urlExpId) {
      if (urlPiso) {
        const fl = almacenActivo?.floors.find(
          (f) => String(f.pisoNumero) === String(urlPiso) || String(f.id) === String(urlPiso),
        );
        setNivelActivo(fl?.id || urlPiso);
      }
      urlParamsAplicadosRef.current = true;
    }
  }, [searchParams, ingresos, cambiarAlmacenActivo, enfocarIngresoGps, almacenActivo, showToast]);

  useEffect(() => {
    cargarAlmacenes();
  }, [cargarAlmacenes]);

  useEffect(() => {
    if (almacenActivoId && almacenActivoId !== ultimoAlmCargadoRef.current) {
      ultimoAlmCargadoRef.current = almacenActivoId;
      cargarDatosAlmacenActivo(almacenActivoId);
      const urlPiso = searchParams?.get('piso');
      const alm = almacenes.find((w) => w.id === almacenActivoId);
      if (!urlPiso) {
        const primerPisoId = alm?.floors?.[0]?.id || '1';
        setNivelActivo(primerPisoId);
      } else {
        const fl = alm?.floors?.find(
          (f) => String(f.pisoNumero) === String(urlPiso) || String(f.id) === String(urlPiso),
        );
        setNivelActivo(fl?.id || urlPiso);
      }
      setCeldasSeleccionadasOp(new Set());
      setCeldasSeleccionadasCad(new Set());
      setGrupoActivoId(null);
      if (searchParams?.get('modo') === 'asignar' || (!searchParams?.get('ingreso') && !searchParams?.get('movimientoId'))) {
        setIngresoEnfocadoId(null);
      }
    }
  }, [almacenActivoId, almacenes, cargarDatosAlmacenActivo, searchParams]);

  // ============================================================================
  // AJUSTE AUTOMÁTICO DE VISTA (FIT TO VIEW) BIDIMENSIONAL
  // ============================================================================

  // Sincronización continua de referencias para callbacks y ResizeObserver
  useEffect(() => {
    modoAutoZoomOpRef.current = modoAutoZoomOp;
  }, [modoAutoZoomOp]);

  useEffect(() => {
    modoAutoZoomCadRef.current = modoAutoZoomCad;
  }, [modoAutoZoomCad]);

  const calcularAjusteVistaOperativa = useCallback(
    (forzarModoAuto: boolean = false) => {
      const el = scrollMapRef.current;
      if (!el || !almacenActivo || COLS <= 0 || ROWS <= 0) return;

      if (!modoAutoZoomOpRef.current && !forzarModoAuto) return;

      const wContenedor = el.clientWidth;
      const hContenedor = el.clientHeight;
      if (wContenedor <= 0 || hContenedor <= 0) return;

      // Padding interior de .v4-scroll (24px) + margen interno PAD_OP (32px) + margen mínimo de seguridad (8px)
      const deduccionTotalW = 24 + PAD_OP * 2 + 8;
      const deduccionTotalH = 24 + PAD_OP * 2 + 8;
      const espacioCuadriculaW = Math.max(40, wContenedor - deduccionTotalW);
      const espacioCuadriculaH = Math.max(40, hContenedor - deduccionTotalH);

      // Máximo tamaño de celda con paso de 0,25 px para aprovechamiento óptimo sin recortes
      const maxCeldaX = espacioCuadriculaW / COLS;
      const maxCeldaY = espacioCuadriculaH / ROWS;
      const celdaOptima = Math.min(maxCeldaX, maxCeldaY);

      const celdaFinal = Math.max(2, Math.floor(celdaOptima * 4) / 4);
      const nuevoZoom = Number((celdaFinal / CELDA_BASE_OP).toFixed(4));

      if (forzarModoAuto) {
        setModoAutoZoomOp(true);
        modoAutoZoomOpRef.current = true;
      }

      setZoomOp((actual) => {
        if (Math.abs(actual - nuevoZoom) < 0.004) return actual;
        camaraOpRef.current?.sincronizarZoomExterno(nuevoZoom);
        return nuevoZoom;
      });
    },
    [almacenActivo, COLS, ROWS],
  );

  const calcularAjusteVistaCad = useCallback(
    (forzarModoAuto: boolean = false) => {
      const el = scrollViewportRef.current;
      if (!el || !almacenActivo || COLS <= 0 || ROWS <= 0) return;

      if (!modoAutoZoomCadRef.current && !forzarModoAuto) return;

      const wContenedor = el.clientWidth;
      const hContenedor = el.clientHeight;
      if (wContenedor <= 0 || hContenedor <= 0) return;

      // .stage padding (48px) + reglas métricas rulerX/Y + buffer anti-scrollbars
      const deduccionW = 48 + 48 + 12;
      const deduccionH = 48 + 28 + 12;

      const espacioCuadriculaW = Math.max(40, wContenedor - deduccionW);
      const espacioCuadriculaH = Math.max(40, hContenedor - deduccionH);

      const maxCeldaX = espacioCuadriculaW / COLS;
      const maxCeldaY = espacioCuadriculaH / ROWS;
      const celdaOptima = Math.min(maxCeldaX, maxCeldaY);

      const celdaFinal = Math.max(2, Math.floor(celdaOptima * 4) / 4);
      const nuevoZoom = Number((celdaFinal / CELDA_BASE_CAD).toFixed(4));

      if (forzarModoAuto) {
        setModoAutoZoomCad(true);
        modoAutoZoomCadRef.current = true;
      }

      setZoomCad((actual) => {
        if (Math.abs(actual - nuevoZoom) < 0.004) return actual;
        camaraCadRef.current?.sincronizarZoomExterno(nuevoZoom);
        return nuevoZoom;
      });
    },
    [almacenActivo, COLS, ROWS],
  );

  const preservarCentroTrasCambioLayoutOp = useCallback((fnCambio: () => void) => {
    const el = scrollMapRef.current;
    const prevManual = Boolean(el && !modoAutoZoomOpRef.current && el.scrollWidth > 0 && el.scrollHeight > 0);
    const centerRatioX = el && el.scrollWidth > 0 ? (el.scrollLeft + el.clientWidth / 2) / el.scrollWidth : 0.5;
    const centerRatioY = el && el.scrollHeight > 0 ? (el.scrollTop + el.clientHeight / 2) / el.scrollHeight : 0.5;

    fnCambio();

    setTimeout(() => {
      const elPost = scrollMapRef.current;
      if (!elPost) return;
      if (prevManual) {
        elPost.scrollLeft = Math.max(0, centerRatioX * elPost.scrollWidth - elPost.clientWidth / 2);
        elPost.scrollTop = Math.max(0, centerRatioY * elPost.scrollHeight - elPost.clientHeight / 2);
        sincronizarMinimapaOp();
      } else {
        calcularAjusteVistaOperativa(false);
      }
    }, 80);
  }, [calcularAjusteVistaOperativa, sincronizarMinimapaOp]);

  const togglePanelRegistroOp = useCallback(() => {
    preservarCentroTrasCambioLayoutOp(() => {
      if (modoEnfoqueOp) {
        setModoEnfoqueOp(false);
        setPanelRegistroOpColapsado(false);
      } else {
        setPanelRegistroOpColapsado((prev) => !prev);
      }
    });
  }, [modoEnfoqueOp, preservarCentroTrasCambioLayoutOp]);

  const toggleModoEnfoqueOp = useCallback(() => {
    preservarCentroTrasCambioLayoutOp(() => {
      setModoEnfoqueOp((prev) => {
        const next = !prev;
        setPanelRegistroOpColapsado(next);
        return next;
      });
    });
  }, [preservarCentroTrasCambioLayoutOp]);

  // ResizeObserver para ajuste reactivo ante cambios de tamaño de ventana o barra lateral
  useEffect(() => {
    const scrollMapEl = scrollMapRef.current;
    const scrollCadEl = scrollViewportRef.current;

    let timer: NodeJS.Timeout;
    const observer = new ResizeObserver(() => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (tabActiva === 'visualizacion') {
          calcularAjusteVistaOperativa(false);
        } else if (tabActiva === 'cad') {
          calcularAjusteVistaCad(false);
        }
      }, 50);
    });

    if (scrollMapEl) observer.observe(scrollMapEl);
    if (scrollCadEl) observer.observe(scrollCadEl);

    return () => {
      clearTimeout(timer);
      observer.disconnect();
    };
  }, [tabActiva, cargando, almacenActivoId, calcularAjusteVistaOperativa, calcularAjusteVistaCad]);

  // ============================================================================
  // NAVEGACIÓN ESPACIAL INTELIGENTE Y ENFOQUE DE ZONAS COMPARTIDO (HAL-065 / HAL-067)
  // ============================================================================
  const resolverZonaEnTodosLosPisos = useCallback(
    (zonaId: string): { zona: GrupoCadV05; pisoKey: string | number } | null => {
      // Priorizar el nivel activo actual antes de buscar en otros pisos
      const encontradaActual = gruposNivelActual.find(
        (g) =>
          g.id === zonaId ||
          g.name.toLowerCase() === zonaId.toLowerCase() ||
          g.name.toLowerCase().includes(zonaId.toLowerCase()),
      );
      if (encontradaActual) {
        return { zona: encontradaActual, pisoKey: nivelActivo };
      }

      for (const [pisoKey, grupos] of Object.entries(gruposPorPiso)) {
        const found = grupos.find(
          (g) =>
            g.id === zonaId ||
            g.name.toLowerCase() === zonaId.toLowerCase() ||
            g.name.toLowerCase().includes(zonaId.toLowerCase()),
        );
        if (found) {
          const floorMatch = almacenActivo?.floors.find(
            (f) => String(f.id) === String(pisoKey) || String(f.pisoNumero) === String(pisoKey),
          );
          return { zona: found, pisoKey: floorMatch?.id ?? pisoKey };
        }
      }
      return null;
    },
    [almacenActivo, gruposNivelActual, gruposPorPiso, nivelActivo],
  );

  const calcularCamaraParaZona = useCallback(
    (
      cells: number[],
      viewW: number,
      viewH: number,
      baseCell: number,
      offsetPad: number,
      padding: number,
      minZoom: number,
      maxZoom: number,
    ) => {
      let minR = Infinity, maxR = -Infinity, minC = Infinity, maxC = -Infinity;
      for (const ci of cells) {
        const r = Math.floor(ci / COLS);
        const c = ci % COLS;
        if (r < minR) minR = r;
        if (r > maxR) maxR = r;
        if (c < minC) minC = c;
        if (c > maxC) maxC = c;
      }

      const cellWidth = Math.max(1, maxC - minC + 1);
      const cellHeight = Math.max(1, maxR - minR + 1);

      const usableW = Math.max(100, viewW * (1 - padding));
      const usableH = Math.max(100, viewH * (1 - padding));

      const optSzX = usableW / cellWidth;
      const optSzY = usableH / cellHeight;
      const optSz = Math.max(5, Math.min(45, Math.min(optSzX, optSzY)));

      const targetZoom = Number((optSz / baseCell).toFixed(3));
      const clampedZoom = Math.max(minZoom, Math.min(maxZoom, targetZoom));
      const sz = Math.max(2, Number((baseCell * clampedZoom).toFixed(2)));

      const zoneCenterX = ((minC + maxC + 1) / 2) * sz + offsetPad;
      const zoneCenterY = ((minR + maxR + 1) / 2) * sz + offsetPad;

      return {
        clampedZoom,
        sz,
        scrollTargetX: Math.max(0, zoneCenterX - viewW / 2),
        scrollTargetY: Math.max(0, zoneCenterY - viewH / 2),
      };
    },
    [COLS],
  );

  const marcarEnfoqueTemporal = useCallback((zonaId: string) => {
    if (zonaEnfocadaTimerRef.current) {
      clearTimeout(zonaEnfocadaTimerRef.current);
      zonaEnfocadaTimerRef.current = null;
    }
    setZonaEnfocadaTemporal(zonaId);
    zonaEnfocadaTimerRef.current = setTimeout(() => {
      setZonaEnfocadaTemporal(null);
      zonaEnfocadaTimerRef.current = null;
    }, 1800);
  }, []);

  // Cámara reactiva sincronizada para encuadre exacto GPS al cambiar a pestaña visualizacion (IMG4)
  useEffect(() => {
    if (tabActiva !== 'visualizacion') return;
    const pend = camaraPendienteOpRef.current;
    if (!pend) return;
    const el = scrollMapRef.current;
    if (!el || el.clientWidth <= 0 || el.clientHeight <= 0) return;

    const anchoCeldas = Math.max(1, pend.maxC - pend.minC + 1);
    const altoCeldas = Math.max(1, pend.maxR - pend.minR + 1);
    const paddingCeldas = 6;

    if (pend.needsZoom) {
      const espacioW = el.clientWidth * 0.72;
      const espacioH = el.clientHeight * 0.72;
      const celdaOptima = Math.min(
        espacioW / Math.max(anchoCeldas + paddingCeldas, 10),
        espacioH / Math.max(altoCeldas + paddingCeldas, 10),
      );
      const zoomObj = Math.max(0.85, Math.min(1.65, Number((celdaOptima / CELDA_BASE_OP).toFixed(2))));
      pend.needsZoom = false;
      if (Math.abs(zoomOp - zoomObj) > 0.01) {
        setZoomOp(zoomObj);
        return;
      }
    }

    const sz = CELDA_BASE_OP * zoomOp;
    const centroX = ((pend.minC + pend.maxC + 1) / 2) * sz + PAD_OP;
    const centroY = ((pend.minR + pend.maxR + 1) / 2) * sz + PAD_OP;

    const raf1 = requestAnimationFrame(() => {
      animacionCamaraRef.current = requestAnimationFrame(() => {
        const cont = scrollMapRef.current;
        if (!cont) return;
        cont.scrollTo({
          left: Math.max(0, centroX - cont.clientWidth / 2),
          top: Math.max(0, centroY - cont.clientHeight / 2),
          behavior: 'auto',
        });
        cont.scrollIntoView({ block: 'center', behavior: 'auto' });
        sincronizarMinimapaOp();
        camaraPendienteOpRef.current = null;
        animacionCamaraRef.current = null;
      });
    });
    animacionCamaraRef.current = raf1;
  }, [tabActiva, zoomOp, nivelActivo, almacenActivoId, camaraPendienteTick, sincronizarMinimapaOp]);

  const enfocarZona = useCallback(
    (zonaId: string, opciones?: { padding?: number; resaltar?: boolean }) => {
      if (!almacenActivo) return;
      cancelarAnimacionCamara();

      if (zonaId === 'fit' || zonaId === 'vista-general') {
        calcularAjusteVistaCad(true);
        if (scrollViewportRef.current) {
          scrollViewportRef.current.scrollTo({ left: 0, top: 0, behavior: 'auto' });
          sincronizarMinimapaCad();
        }
        return;
      }

      const encontrada = resolverZonaEnTodosLosPisos(zonaId);
      if (!encontrada || !encontrada.zona.cells.length) {
        showToast('La zona solicitada no contiene cuadrantes configurados.');
        return;
      }

      const { zona: zonaEncontrada, pisoKey: pisoEncontrado } = encontrada;
      if (String(pisoEncontrado) !== String(nivelActivo)) {
        setNivelActivo(String(pisoEncontrado));
      }

      const el = scrollViewportRef.current;
      if (!el) return;

      const viewW = el.clientWidth || 800;
      const viewH = el.clientHeight || 600;
      const { clampedZoom, scrollTargetX, scrollTargetY } = calcularCamaraParaZona(
        zonaEncontrada.cells,
        viewW,
        viewH,
        CELDA_BASE_CAD,
        34,
        opciones?.padding ?? 0.32,
        0.2,
        2.5,
      );

      setModoAutoZoomCad(false);
      modoAutoZoomCadRef.current = false;
      setZoomCad(clampedZoom);

      const prefersReducedMotion =
        typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const behavior = prefersReducedMotion ? 'auto' : 'smooth';

      if (enfoqueScrollTimerRef.current) clearTimeout(enfoqueScrollTimerRef.current);
      enfoqueScrollTimerRef.current = setTimeout(() => {
        if (scrollViewportRef.current) {
          scrollViewportRef.current.scrollTo({ left: scrollTargetX, top: scrollTargetY, behavior });
          sincronizarMinimapaCad();
        }
      }, 60);

      setGrupoActivoId(zonaEncontrada.id);
      setCeldasSeleccionadasCad(new Set());
      marcarEnfoqueTemporal(zonaEncontrada.id);
    },
    [
      almacenActivo,
      nivelActivo,
      resolverZonaEnTodosLosPisos,
      calcularCamaraParaZona,
      calcularAjusteVistaCad,
      showToast,
      marcarEnfoqueTemporal,
      sincronizarMinimapaCad,
    ],
  );

  const enfocarZonaOperativa = useCallback(
    (zonaId: string, opciones?: { padding?: number }) => {
      if (!almacenActivo) return;
      cancelarAnimacionCamara();

      if (zonaId === 'fit' || zonaId === 'vista-general') {
        calcularAjusteVistaOperativa(true);
        if (scrollMapRef.current) {
          scrollMapRef.current.scrollTo({ left: 0, top: 0, behavior: 'auto' });
          sincronizarMinimapaOp();
        }
        setPistaOp('Vista general completa del almacén restaurada.');
        return;
      }

      const encontrada = resolverZonaEnTodosLosPisos(zonaId);
      if (!encontrada || !encontrada.zona.cells.length) {
        showToast('La zona solicitada no contiene cuadrantes configurados.');
        return;
      }

      const { zona: zonaEncontrada, pisoKey: pisoEncontrado } = encontrada;
      if (String(pisoEncontrado) !== String(nivelActivo)) {
        setNivelActivo(String(pisoEncontrado));
        setCeldasSeleccionadasOp(new Set());
      }

      const el = scrollMapRef.current;
      if (!el) return;

      const viewW = el.clientWidth || 800;
      const viewH = el.clientHeight || 600;
      const { clampedZoom, scrollTargetX, scrollTargetY } = calcularCamaraParaZona(
        zonaEncontrada.cells,
        viewW,
        viewH,
        CELDA_BASE_OP,
        PAD_OP,
        opciones?.padding ?? 0.30,
        0.25,
        2.5,
      );

      setModoAutoZoomOp(false);
      modoAutoZoomOpRef.current = false;
      setZoomOp(clampedZoom);
      setModoHerramientaOp('select');

      if (zonaEncontrada.type === 'estiba' && celdasSeleccionadasOp.size === 0) {
        setZonaSeleccionadaId(zonaEncontrada.id);
      }

      const prefersReducedMotion =
        typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const behavior = prefersReducedMotion ? 'auto' : 'smooth';

      if (enfoqueScrollTimerRef.current) clearTimeout(enfoqueScrollTimerRef.current);
      enfoqueScrollTimerRef.current = setTimeout(() => {
        if (scrollMapRef.current) {
          scrollMapRef.current.scrollTo({ left: scrollTargetX, top: scrollTargetY, behavior });
          sincronizarMinimapaOp();
        }
      }, 60);

      marcarEnfoqueTemporal(zonaEncontrada.id);
      setPistaOp(
        `Zona enfocada: ${zonaEncontrada.name} (${TYPES[zonaEncontrada.type]?.title || zonaEncontrada.type}).`,
      );
    },
    [
      almacenActivo,
      nivelActivo,
      celdasSeleccionadasOp.size,
      resolverZonaEnTodosLosPisos,
      calcularCamaraParaZona,
      calcularAjusteVistaOperativa,
      showToast,
      marcarEnfoqueTemporal,
      sincronizarMinimapaOp,
    ],
  );

  const enfocarCandidatoEspacial = useCallback(
    (candidato: any) => {
      if (!candidato) return;
      setTabActiva('visualizacion');
      setModoMapaOp('disponibilidad');
      setEspacioCandidatoEnfocado(candidato);
      if (candidato.nivelEdificioId && String(candidato.nivelEdificioId) !== String(nivelActivo)) {
        setNivelActivo(String(candidato.nivelEdificioId));
      }
      if (candidato.zonaId) {
        setZonaCapacidadInspeccionId(candidato.zonaId);
      }
      const colsGrid = COLS || 40;
      const celdasCand: number[] = [];
      for (let r = candidato.filaInicio; r < candidato.filaInicio + candidato.filas; r++) {
        for (let c = candidato.colInicio; c < candidato.colInicio + candidato.columnas; c++) {
          celdasCand.push(r * colsGrid + c);
        }
      }
      const el = scrollMapRef.current;
      if (el && celdasCand.length > 0) {
        const viewW = el.clientWidth || 800;
        const viewH = el.clientHeight || 600;
        const { clampedZoom, scrollTargetX, scrollTargetY } = calcularCamaraParaZona(
          celdasCand,
          viewW,
          viewH,
          CELDA_BASE_OP,
          PAD_OP,
          0.35,
          0.25,
          2.2,
        );
        setModoAutoZoomOp(false);
        modoAutoZoomOpRef.current = false;
        setZoomOp(clampedZoom);
        if (enfoqueScrollTimerRef.current) clearTimeout(enfoqueScrollTimerRef.current);
        enfoqueScrollTimerRef.current = setTimeout(() => {
          if (scrollMapRef.current) {
            scrollMapRef.current.scrollTo({ left: scrollTargetX, top: scrollTargetY, behavior: 'smooth' });
            sincronizarMinimapaOp();
          }
        }, 70);
      }
      setPistaOp(
        `Espacio libre enfocado en ${candidato.zonaNombre}: ${candidato.anchoM}×${candidato.largoM} m (${candidato.superficieM2} m², ${candidato.codigoInicio} a ${candidato.codigoFin}).`,
      );
    },
    [COLS, nivelActivo, calcularCamaraParaZona, sincronizarMinimapaOp],
  );

  // Escucha directa de acciones disparadas desde el Asistente Logístico «Los Andes»
  useEffect(() => {
    const manejarAccionAsistente = (ev: any) => {
      const det = ev?.detail;
      if (!det) return;
      if (det.almacenId && det.almacenId !== almacenActivoIdRef.current) {
        cambiarAlmacenActivo(det.almacenId, false);
      }
      setTabActiva('visualizacion');
      if (det.tipo === 'ver_en_plano' && det.movimientoId) {
        const ing = ingresos.find((i) => i.movimientoId === det.movimientoId || i.id === det.movimientoId);
        if (ing) {
          enfocarIngresoGps(ing, false);
        }
      } else if (det.tipo === 'ver_zona' && det.candidato) {
        enfocarCandidatoEspacial(det.candidato);
      } else if (det.tipo === 'ver_zona' && det.zonaId) {
        enfocarZonaOperativa(det.zonaId);
      }
    };
    window.addEventListener('sgo-asistente-accion-m03', manejarAccionAsistente);
    return () => window.removeEventListener('sgo-asistente-accion-m03', manejarAccionAsistente);
  }, [ingresos, cambiarAlmacenActivo, enfocarIngresoGps, enfocarCandidatoEspacial, enfocarZonaOperativa]);

  // Escuchador de teclado para barra espaciadora (Herramienta Mano temporal en CAD y Plano & Cuadrantes)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (tabActiva !== 'cad' && tabActiva !== 'visualizacion') return;
      const targetTag = (e.target as HTMLElement)?.tagName?.toLowerCase();
      if (targetTag === 'input' || targetTag === 'textarea' || targetTag === 'select') return;

      if (e.code === 'Escape' && tabActiva === 'visualizacion') {
        if (medicionOp) {
          setMedicionOp(null);
          arrastreMedicionOpRef.current = null;
          setPistaOp('Medición limpiada.');
        }
        if (modoHerramientaOp === 'micro10' || arrastreMicro10Ref.current || arrastreRectMicro10Ref.current) {
          arrastreMicro10Ref.current = null;
          arrastreRectMicro10Ref.current = null;
          setRectMicro10Op(null);
          marcador10Ref.current.limpiarPiso(clavePisoMarcado10);
          preview10Ref.current = null;
          ultimoConflicto10MsgRef.current = null;
          setConflictoBloque10Msg(null);
          setSelecciones10Tick((t) => t + 1);
          setPistaOp('Selección submétrica 10 cm del piso actual limpiada.');
        }
        return;
      }

      if (e.code === 'Space' && !e.repeat) {
        e.preventDefault();
        setEspacioPresionado(true);
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        const targetTag = (e.target as HTMLElement)?.tagName?.toLowerCase();
        if (targetTag !== 'input' && targetTag !== 'textarea' && targetTag !== 'select') {
          e.preventDefault();
        }
        setEspacioPresionado(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [tabActiva, modoHerramientaOp, nivelActivo]);

  // Zoom fluido con rueda del ratón anclado al cursor (HAL-077 Fase A1: Controlador central sin deriva en ráfagas rápidas)
  useEffect(() => {
    if (tabActiva !== 'cad' && tabActiva !== 'visualizacion') return;

    const esCad = tabActiva === 'cad';
    const el = esCad ? scrollViewportRef.current : scrollMapRef.current;
    if (!el) return;

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      if (animacionCamaraRef.current !== null) {
        cancelAnimationFrame(animacionCamaraRef.current);
        animacionCamaraRef.current = null;
      }
      if (enfoqueScrollTimerRef.current) {
        clearTimeout(enfoqueScrollTimerRef.current);
        enfoqueScrollTimerRef.current = null;
      }
      camaraPendienteOpRef.current = null;

      const canvas = esCad ? canvasFloorRef.current : canvasMapRef.current;
      const ctrl = esCad ? camaraCadRef.current : camaraOpRef.current;
      if (!canvas || !ctrl) return;

      ctrl.actualizarConfig({
        cols: COLS,
        rows: ROWS,
        padPx: esCad ? 0 : PAD_OP,
        baseCellPx: esCad ? CELDA_BASE_CAD : CELDA_BASE_OP,
        minZoom: 0.15,
        maxZoom: 4.5,
      });

      const zoomActual = esCad ? zoomCadRef.current : zoomOpRef.current;
      if (esCad) {
        zoomBurstCadActiveRef.current = true;
        if (zoomSettleCadTimerRef.current) clearTimeout(zoomSettleCadTimerRef.current);
        zoomSettleCadTimerRef.current = setTimeout(() => {
          zoomBurstCadActiveRef.current = false;
          zoomSettleCadTimerRef.current = null;
          renderLienzoCadRef.current?.();
        }, 95);
      } else {
        zoomBurstOpActiveRef.current = true;
        if (zoomSettleOpTimerRef.current) clearTimeout(zoomSettleOpTimerRef.current);
        zoomSettleOpTimerRef.current = setTimeout(() => {
          zoomBurstOpActiveRef.current = false;
          zoomSettleOpTimerRef.current = null;
          renderLienzoOpRef.current?.();
        }, 95);
      }

      ctrl.registrarEventoWheel(e, canvas, zoomActual, (nuevoZoom) => {
        if (esCad) {
          setModoAutoZoomCad(false);
          modoAutoZoomCadRef.current = false;
          zoomCadRef.current = nuevoZoom;
          setZoomCad(nuevoZoom);
        } else {
          setModoAutoZoomOp(false);
          modoAutoZoomOpRef.current = false;
          zoomOpRef.current = nuevoZoom;
          setZoomOp(nuevoZoom);
        }
      });
    };

    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => {
      el.removeEventListener('wheel', handleWheel);
    };
  }, [tabActiva, cargando, almacenActivoId, COLS, ROWS]);

  // Al cambiar almacén o terminar de cargar: reiniciar auto-ajuste bidimensional (conservando zoom al alternar pisos)
  useEffect(() => {
    if (cargando || !almacenActivoId) return;
    if (ultimoAlmacenAutoFitRef.current === almacenActivoId) return;
    ultimoAlmacenAutoFitRef.current = almacenActivoId;

    setModoAutoZoomOp(true);
    modoAutoZoomOpRef.current = true;
    setModoAutoZoomCad(true);
    modoAutoZoomCadRef.current = true;

    const timer1 = setTimeout(() => {
      calcularAjusteVistaOperativa(true);
      calcularAjusteVistaCad(true);
    }, 60);

    const timer2 = setTimeout(() => {
      calcularAjusteVistaOperativa(false);
      calcularAjusteVistaCad(false);
    }, 250);

    return () => {
      clearTimeout(timer1);
      clearTimeout(timer2);
    };
  }, [cargando, almacenActivoId, COLS, ROWS, calcularAjusteVistaOperativa, calcularAjusteVistaCad]);

  // Al alternar pestañas: conservar enfoque GPS al entrar a visualización y limpiar timers residuales al salir
  useEffect(() => {
    if (tabActiva !== 'visualizacion') {
      cancelarAnimacionCamara();
    } else if (enfoqueScrollTimerRef.current) {
      clearTimeout(enfoqueScrollTimerRef.current);
      enfoqueScrollTimerRef.current = null;
    }
    if (zonaEnfocadaTimerRef.current) {
      clearTimeout(zonaEnfocadaTimerRef.current);
      zonaEnfocadaTimerRef.current = null;
    }
    setZonaEnfocadaTemporal(null);
    setEspacioPresionado(false);

    const timer = setTimeout(() => {
      if (tabActiva === 'visualizacion') {
        calcularAjusteVistaOperativa(false);
      } else if (tabActiva === 'cad') {
        calcularAjusteVistaCad(false);
      }
    }, 60);
    return () => clearTimeout(timer);
  }, [tabActiva, calcularAjusteVistaOperativa, calcularAjusteVistaCad]);

  // ============================================================================
  // RENDERIZADO DEL LIENZO OPERATIVO (PESTAÑA 1: #v4MapCanvas)
  // ============================================================================

  const renderLienzoOperativo = useCallback(() => {
    const canvas = canvasMapRef.current;
    if (!canvas || !almacenActivo) return;

    const size = getCellSizeOp();
    const wPx = Math.round(COLS * size + PAD_OP * 2);
    const hPx = Math.round(ROWS * size + PAD_OP * 2);
    if (canvas.width !== wPx) canvas.width = wPx;
    if (canvas.height !== hPx) canvas.height = hPx;
    canvas.style.width = `${wPx}px`;
    canvas.style.height = `${hPx}px`;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Motor Único Canvas CAD V11 (scale estrictamente en px/m = size * 2)
    if (
      !motorV11Ref.current ||
      motorV11Ref.current.geometria.anchoMetros !== almacenActivo.width ||
      motorV11Ref.current.geometria.largoMetros !== almacenActivo.length
    ) {
      motorV11Ref.current = new MotorCapasV11(almacenActivo.width, almacenActivo.length);
    }
    const motorV11 = motorV11Ref.current;
    const scrollEl = scrollMapRef.current;
    const viewW = scrollEl?.clientWidth || wPx;
    const viewH = scrollEl?.clientHeight || hPx;
    motorV11.setViewport({
      scale: size * 2,
      panX: PAD_OP - (scrollEl?.scrollLeft || 0),
      panY: PAD_OP - (scrollEl?.scrollTop || 0),
      viewportW: viewW,
      viewportH: viewH,
      dpr: typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1,
    });

    const nuevaTel = motorV11.renderEscenaOperativaM03(ctx, {
      almacenId: String(almacenActivo.id),
      nivelActivo: String(nivelActivo),
      wPx,
      hPx,
      size,
      padPx: PAD_OP,
      cols: COLS,
      rows: ROWS,
      total: TOTAL,
      scrollLeft: scrollEl?.scrollLeft || 0,
      scrollTop: scrollEl?.scrollTop || 0,
      viewW,
      viewH,
      ghostActivo,
      ghostAlpha,
      gruposNivelActual,
      gruposPorPiso,
      limitesPorGrupo,
      mapeoGruposPorCelda,
      celdasPermitidasNivel,
      mapaMascaraOcupacionNivel,
      palette: TYPES,
      modoMapaOp,
      modoHerramientaOp,
      celdasSeleccionadasOp,
      rectSeleccionOp,
      selecciones10: marcador10Ref.current.obtenerSeleccionPiso(clavePisoMarcado10),
      previewValidacion10: preview10Ref.current,
      medicionOp,
      metricasPisoZonas: metricasPisoActivo.zonas || [],
      espacioCandidatoEnfocado,
      pisoNumeroActivo: metricasPisoActivo.pisoNumero,
      datosBalizaGps,
      modoSalidaLienzoPrincipal,
      ingresoParaSalida,
      esSalidaTotal,
      celdasSeleccionadasSalida,
      zonaSeleccionadaId,
      zonaEnfocadaTemporal,
      errAnclajePx: camaraOpRef.current?.getUltimoError()?.magnitud ?? 0,
      drawGhost: (bctx, vis) =>
        geo.ghost(bctx, almacenActivo, nivelActivo, size, COLS, gruposPorPiso, ingresos, ghostAlpha, ghostActivo, vis),
      traceClip: (tctx) => geo.path(tctx, almacenActivo, nivelActivo, size),
      drawZoneLabels: (lctx, focusedZoneId) =>
        dibujarEtiquetasZonas(lctx, gruposNivelActual, {
          sz: size,
          cols: COLS,
          activoId: zonaSeleccionadaId,
          enfocadoId: focusedZoneId,
          limitesMap: limitesPorGrupo,
        }),
      drawMeasureRect: (mctx) => {
        if (rectMicro10Op) {
          const minC = Math.min(rectMicro10Op.col10Ini, rectMicro10Op.col10Fin);
          const maxC = Math.max(rectMicro10Op.col10Ini, rectMicro10Op.col10Fin);
          const minR = Math.min(rectMicro10Op.row10Ini, rectMicro10Op.row10Fin);
          const maxR = Math.max(rectMicro10Op.row10Ini, rectMicro10Op.row10Fin);
          const subSz = size / 5;
          const x = minC * subSz;
          const y = minR * subSz;
          const w = (maxC - minC + 1) * subSz;
          const h = (maxR - minR + 1) * subSz;
          mctx.save();
          mctx.fillStyle = 'rgba(79, 70, 229, 0.24)';
          mctx.fillRect(x, y, w, h);
          mctx.strokeStyle = '#4338ca';
          mctx.lineWidth = 2;
          mctx.setLineDash([5, 3]);
          mctx.strokeRect(x, y, Math.max(1, w), Math.max(1, h));
          const lbl = `${((maxC - minC + 1) * 0.1).toFixed(1)} × ${((maxR - minR + 1) * 0.1).toFixed(1)} m (${(maxC - minC + 1) * (maxR - minR + 1)} micro)`;
          mctx.font = 'bold 11px system-ui, sans-serif';
          const tw = mctx.measureText(lbl).width + 10;
          const ly = Math.max(4, y - 22);
          mctx.fillStyle = 'rgba(49, 46, 129, 0.92)';
          mctx.fillRect(x, ly, tw, 18);
          mctx.fillStyle = '#fff';
          mctx.textBaseline = 'middle';
          mctx.fillText(lbl, x + 5, ly + 9);
          mctx.restore();
        }
        if (medicionOp) {
          const factor = medicionOp.es10cm ? 0.1 : 0.5;
          const pasoPx = medicionOp.es10cm ? size / 5 : size;
          const minR = Math.min(medicionOp.filaInicio, medicionOp.filaFin);
          const maxR = Math.max(medicionOp.filaInicio, medicionOp.filaFin);
          const minC = Math.min(medicionOp.colInicio, medicionOp.colFin);
          const maxC = Math.max(medicionOp.colInicio, medicionOp.colFin);
          const filas = maxR - minR + 1;
          const columnas = maxC - minC + 1;
          const x = minC * pasoPx;
          const y = minR * pasoPx;
          const w = columnas * pasoPx;
          const h = filas * pasoPx;
          const anchoM = columnas * factor;
          const largoM = filas * factor;
          const supM2 = anchoM * largoM;
          const perimM = 2 * (anchoM + largoM);
          const diagM = Math.hypot(anchoM, largoM);
          mctx.save();
          mctx.fillStyle = 'rgba(14, 165, 233, 0.22)';
          mctx.fillRect(x, y, w, h);
          mctx.strokeStyle = '#0284c7';
          mctx.lineWidth = 2.4;
          mctx.setLineDash([6, 4]);
          mctx.strokeRect(x + 1, y + 1, Math.max(1, w - 2), Math.max(1, h - 2));
          mctx.strokeStyle = 'rgba(3, 105, 161, 0.75)';
          mctx.lineWidth = 1.4;
          mctx.setLineDash([3, 3]);
          mctx.beginPath();
          mctx.moveTo(x, y);
          mctx.lineTo(x + w, y + h);
          mctx.stroke();
          const etiqueta = `${anchoM.toFixed(2)} × ${largoM.toFixed(2)} m · ${supM2.toFixed(2)} m² · Perím. ${perimM.toFixed(2)} m (diag. ${diagM.toFixed(2)} m)`;
          mctx.font = 'bold 11px system-ui, sans-serif';
          const tw = mctx.measureText(etiqueta).width + 12;
          const ly = Math.max(4, y - 24);
          mctx.fillStyle = 'rgba(12, 74, 110, 0.94)';
          mctx.fillRect(Math.max(2, x), ly, tw, 19);
          mctx.fillStyle = '#ffffff';
          mctx.textBaseline = 'middle';
          mctx.fillText(etiqueta, Math.max(2, x) + 6, ly + 9.5);
          mctx.restore();
        }
      },
      drawOutline: (octx) => geo.outline(octx, almacenActivo, nivelActivo, size),
    });

    ultimoScrollRenderOpRef.current = {
      left: scrollEl?.scrollLeft || 0,
      top: scrollEl?.scrollTop || 0,
      wPx,
      hPx,
    };

    if (panelDiagnosticoVisible) {
      const ahoraTel = typeof performance !== 'undefined' ? performance.now() : Date.now();
      if (ahoraTel - ultimoTelemetryTsRef.current >= 120) {
        ultimoTelemetryTsRef.current = ahoraTel;
        setTelemetriaV11(nuevaTel);
      }
    }
  }, [
    almacenActivo,
    nivelActivo,
    clavePisoMarcado10,
    zoomOp,
    COLS,
    ROWS,
    TOTAL,
    gruposPorPiso,
    gruposNivelActual,
    mapeoGruposPorCelda,
    mapaMascaraOcupacionNivel,
    celdasPermitidasNivel,
    limitesPorGrupo,
    celdasSeleccionadasOp,
    rectSeleccionOp,
    ingresoEnfocadoId,
    datosBalizaGps,
    ghostActivo,
    ghostAlpha,
    ingresos,
    modoSalidaLienzoPrincipal,
    celdasSeleccionadasSalida,
    esSalidaTotal,
    zonaSeleccionadaId,
    zonaEnfocadaTemporal,
    getCellSizeOp,
    modoMapaOp,
    modoHerramientaOp,
    selecciones10Tick,
    metricasPisoActivo,
    espacioCandidatoEnfocado,
    medicionOp,
    rectMicro10Op,
    panelDiagnosticoVisible,
  ]);
  renderLienzoOpRef.current = renderLienzoOperativo;

  useLayoutEffect(() => {
    if (tabActiva === 'visualizacion') {
      const canvas = canvasMapRef.current;
      const enRafagaWheel = Boolean(zoomBurstOpActiveRef.current && camaraOpRef.current?.tieneAnclaActiva());
      if (canvas && almacenActivo) {
        const size = getCellSizeOp();
        const wPx = Math.round(COLS * size + PAD_OP * 2);
        const hPx = Math.round(ROWS * size + PAD_OP * 2);
        canvas.style.width = `${wPx}px`;
        canvas.style.height = `${hPx}px`;
        if (!enRafagaWheel) {
          if (canvas.width !== wPx) canvas.width = wPx;
          if (canvas.height !== hPx) canvas.height = hPx;
        }
      }
      const err = camaraOpRef.current?.aplicarAnclajePostLayout(scrollMapRef.current, canvasMapRef.current);
      if (canvasMapRef.current && err) {
        canvasMapRef.current.dataset.zoomAnchorErr = err.magnitud.toFixed(3);
        canvasMapRef.current.dataset.zoomClamped = err.clampedX || err.clampedY ? '1' : '0';
      }
      if (!enRafagaWheel) {
        zoomBurstOpActiveRef.current = false;
        renderLienzoOperativo();
      }
      sincronizarMinimapaOp();
    }
  }, [tabActiva, almacenActivo, COLS, ROWS, getCellSizeOp, renderLienzoOperativo, sincronizarMinimapaOp, minimapaOpVisible]);

  // Conversión precisa y calibrada de coordenadas del puntero a índice lineal de cuadrante
  const obtenerIndiceDesdePuntero = useCallback(
    (canvas: HTMLCanvasElement, e: React.PointerEvent<HTMLCanvasElement> | React.MouseEvent<HTMLCanvasElement>, clamped: boolean = false) => {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return null;

      const scaleX = canvas.width / rect.width;
      const scaleY = canvas.height / rect.height;

      // El lienzo operativo (#v4MapCanvas) utiliza un margen interno PAD_OP
      // para evitar recorte de sombras y bordes superiores.
      // El lienzo CAD (#floorCanvas) dibuja exactamente desde (0, 0) con resolución pura.
      const isMapCanvas = canvas.id === 'v4MapCanvas';
      const pad = isMapCanvas ? PAD_OP : 0;

      const x = (e.clientX - rect.left) * scaleX - pad;
      const y = (e.clientY - rect.top) * scaleY - pad;
      const cellSize = (canvas.width - pad * 2) / COLS;

      if (cellSize <= 0) return null;

      let col = Math.floor(x / cellSize);
      let row = Math.floor(y / cellSize);

      if (clamped) {
        col = Math.max(0, Math.min(COLS - 1, col));
        row = Math.max(0, Math.min(ROWS - 1, row));
        return row * COLS + col;
      }

      return row >= 0 && row < ROWS && col >= 0 && col < COLS ? row * COLS + col : null;
    },
    [COLS, ROWS],
  );

  // HAL-077 Fase A2: Conversión sub-métrica en metros para previsualización/marcado 1×1..5×5
  const obtenerCoordsMetrosDesdePuntero = useCallback(
    (
      canvas: HTMLCanvasElement,
      e: React.PointerEvent<HTMLCanvasElement> | React.MouseEvent<HTMLCanvasElement>,
    ): { xMetros: number; yMetros: number } | null => {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return null;
      const scaleX = canvas.width / rect.width;
      const scaleY = canvas.height / rect.height;
      const isMapCanvas = canvas.id === 'v4MapCanvas';
      const pad = isMapCanvas ? PAD_OP : 0;
      const xPx = (e.clientX - rect.left) * scaleX - pad;
      const yPx = (e.clientY - rect.top) * scaleY - pad;
      const cellSize = (canvas.width - pad * 2) / COLS;
      if (cellSize <= 0) return null;
      return {
        xMetros: (xPx / cellSize) * METERS,
        yMetros: (yPx / cellSize) * METERS,
      };
    },
    [COLS],
  );

  const evaluarBloque10cmEnPuntero = useCallback(
    (
      canvas: HTMLCanvasElement,
      e: React.PointerEvent<HTMLCanvasElement> | React.MouseEvent<HTMLCanvasElement>,
      tamanoOverride?: TamanoBloque10cm,
    ): ResultadoValidacionBloque10cm | null => {
      if (!almacenActivo || !motorV11Ref.current) return null;
      const metros = obtenerCoordsMetrosDesdePuntero(canvas, e);
      if (!metros) return null;
      const geo10 = motorV11Ref.current.geometria;
      const tam = tamanoOverride || tamanoBloque10cm;
      const bloque = marcador10Ref.current.calcularBloque(geo10, metros.xMetros, metros.yMetros, tam);
      return marcador10Ref.current.validarBloqueAtomico({
        geometria: geo10,
        bloque,
        pisoId: clavePisoMarcado10,
        cols50: COLS,
        celdasPermitidasNivel,
        mapeoGruposPorCelda,
        mapaOcupacionNivel,
        mapaMascaraOcupacionNivel,
        mascaraPerimetro50: mascaraPerimetro50Nivel,
        resolverGrupoMicrocelda: resolverGrupoMicroceldaActual,
      });
    },
    [
      almacenActivo,
      obtenerCoordsMetrosDesdePuntero,
      tamanoBloque10cm,
      clavePisoMarcado10,
      COLS,
      celdasPermitidasNivel,
      mapeoGruposPorCelda,
      mapaOcupacionNivel,
      mapaMascaraOcupacionNivel,
      mascaraPerimetro50Nivel,
      resolverGrupoMicroceldaActual,
    ],
  );

  const marcarCeldaOperativa = useCallback(
    (cell: number | null, accion: 'add' | 'remove') => {
      if (cell === null || !almacenActivo) return;

      if (celdasPermitidasNivel[cell] !== 1) {
        setPistaOp('Este cuadrante no pertenece íntegramente al perímetro del piso activo.');
        return;
      }

      const area = mapeoGruposPorCelda[cell];
      const ocupante = mapaOcupacionNivel.get(cell);

      if (modoReubicacion) {
        if (ocupante) {
          setPistaOp(
            `El cuadrante ${labels(cell)} está ocupado por ${ocupante.number}. Selecciona cuadrantes libres para reubicar.`,
          );
          return;
        }
        if (!area || area.type !== 'estiba') {
          setPistaOp(
            `El cuadrante ${labels(cell)} no pertenece a una zona de estiba disponible.`,
          );
          return;
        }
        if (zonaSeleccionadaId && area.id !== zonaSeleccionadaId && celdasSeleccionadasOp.size > 0) {
          setPistaOp('Una selección debe corresponder a una sola zona de estiba.');
          return;
        }
        if (zonaSeleccionadaId !== area.id) setZonaSeleccionadaId(area.id);
        setCeldasSeleccionadasOp((prev) => {
          const yaEsta = prev.has(cell);
          if ((accion === 'remove' && !yaEsta) || (accion === 'add' && yaEsta)) return prev;
          const next = new Set(prev);
          if (accion === 'remove') next.delete(cell);
          else next.add(cell);
          if (next.size === 0) setZonaSeleccionadaId(null);
          return next;
        });
        setPistaOp('');
        return;
      }

      if (ocupante) {
        // Si el usuario está activamente en modo asignación o con formulario precargado, no desmontar el formulario
        const enAsignacionActiva =
          Boolean(formIngreso.trim() || expedienteSeleccionado) ||
          (searchParams?.get('modo') === 'asignar' && Boolean(formDoc.trim()));
        if (enAsignacionActiva) {
          setPistaOp(
            `El cuadrante ${labels(cell)} está ocupado por ${ocupante.number} (${ocupante.client}). Selecciona cuadrantes libres para asignar.`,
          );
          return;
        }
        // W-04: Clic sobre cuadrante ocupado: selecciona el ingreso y abre la ficha contextual
        setIngresoEnfocadoId(ocupante.id);
        if (area) {
          setZonaSeleccionadaId(area.id);
        }
        setPistaOp(
          `Mercancía ubicada: ${ocupante.number} (${ocupante.client}) · ${ocupante.product}. Saldo disponible: ${ocupante.saldoDisponible ?? ocupante.qty} ${ocupante.unit}.`,
        );
        return;
      }

      if (!area || area.type !== 'estiba') {
        const descTipo = area ? (TYPES[area.type as TipoFuncionCelda]?.title || area.type) : 'sin función asignada';
        setPistaOp(
          `El cuadrante ${labels(cell)} no pertenece a una zona de estiba (${descTipo}). Selecciona cuadrantes dentro de una zona de estiba válida.`,
        );
        return;
      }

      if (zonaSeleccionadaId && area.id !== zonaSeleccionadaId && celdasSeleccionadasOp.size > 0) {
        setPistaOp(
          'Una selección debe corresponder a una sola zona de estiba. Limpia la selección antes de cambiar de zona.',
        );
        return;
      }

      if (zonaSeleccionadaId !== area.id) setZonaSeleccionadaId(area.id);
      setCeldasSeleccionadasOp((prev) => {
        const yaEsta = prev.has(cell);
        if ((accion === 'remove' && !yaEsta) || (accion === 'add' && yaEsta)) return prev;
        const next = new Set(prev);
        if (accion === 'remove') next.delete(cell);
        else next.add(cell);
        if (next.size === 0) setZonaSeleccionadaId(null);
        return next;
      });
      setPistaOp('');
    },
    [almacenActivo, celdasPermitidasNivel, mapeoGruposPorCelda, mapaOcupacionNivel, zonaSeleccionadaId, celdasSeleccionadasOp.size, labels, modoReubicacion, searchParams, formIngreso, expedienteSeleccionado],
  );

  const manejarPointerDownOp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!canvasMapRef.current) return;
    if (zoomBurstOpActiveRef.current) {
      zoomBurstOpActiveRef.current = false;
      if (zoomSettleOpTimerRef.current) {
        clearTimeout(zoomSettleOpTimerRef.current);
        zoomSettleOpTimerRef.current = null;
      }
      renderLienzoOperativo();
    }

    const esBotonMedio = e.button === 1;
    const esPanForzado = modoHerramientaOp === 'pan' || espacioPresionado || esBotonMedio;
    if (e.button !== 0 && !esBotonMedio) return;

    if (esPanForzado) {
      e.preventDefault();
      const scrollEl = scrollMapRef.current;
      if (scrollEl) {
        arrastreOpPanRef.current = {
          startX: e.clientX,
          startY: e.clientY,
          scrollLeft: scrollEl.scrollLeft,
          scrollTop: scrollEl.scrollTop,
        };
        try {
          canvasMapRef.current.setPointerCapture(e.pointerId);
        } catch { }
      }
      return;
    }

    // Modo Mediciones de solo lectura a precisión 10 cm en Plano & Cuadrantes
    if (modoMapaOp === 'mediciones') {
      const metrosMed = obtenerCoordsMetrosDesdePuntero(canvasMapRef.current, e);
      if (metrosMed && almacenActivo) {
        const cols10F = cols10FisicasDeAncho(almacenActivo.width);
        const rows10F = rows10FisicasDeLargo(almacenActivo.length);
        const c10 = Math.max(0, Math.min(cols10F - 1, Math.floor(metrosMed.xMetros / 0.1 + 1e-9)));
        const r10 = Math.max(0, Math.min(rows10F - 1, Math.floor(metrosMed.yMetros / 0.1 + 1e-9)));
        arrastreMedicionOpRef.current = { filaInicio: r10, colInicio: c10, es10cm: true };
        setMedicionOp({ filaInicio: r10, colInicio: c10, filaFin: r10, colFin: c10, es10cm: true });
        try {
          canvasMapRef.current.setPointerCapture(e.pointerId);
        } catch { }
        setPistaOp(
          `Medición 10 cm desde (${(c10 * 0.1).toFixed(1)}, ${(r10 * 0.1).toFixed(1)}) m. Arrastra para medir sin modificar inventario (Esc para limpiar).`,
        );
        return;
      }
    }

    // Modo Marcado Submétrico 10 cm (1×1 a 5×5): pincel continuo o rectángulo 10 cm (HAL-085)
    if (modoHerramientaOp === 'micro10' && modoMapaOp !== 'mediciones' && !modoSalidaLienzoPrincipal && almacenActivo && motorV11Ref.current) {
      const metros = obtenerCoordsMetrosDesdePuntero(canvasMapRef.current, e);
      if (!metros) return;
      const geo10 = motorV11Ref.current.geometria;
      const col10 = Math.max(0, Math.min(geo10.cols10Fisicas - 1, Math.floor(metros.xMetros / 0.1 + 1e-9)));
      const row10 = Math.max(0, Math.min(geo10.rows10Fisicas - 1, Math.floor(metros.yMetros / 0.1 + 1e-9)));

      // Limpiar selección macro 50 cm para evitar estado dual fantasma ([HAL-M03-04])
      if (celdasSeleccionadasOp.size > 0) {
        setCeldasSeleccionadasOp(new Set());
      }

      if (submodoMicro10 === 'rect') {
        arrastreRectMicro10Ref.current = { col10Ini: col10, row10Ini: row10 };
        setRectMicro10Op({ col10Ini: col10, row10Ini: row10, col10Fin: col10, row10Fin: row10 });
        try {
          canvasMapRef.current.setPointerCapture(e.pointerId);
        } catch { }
        setPistaOp(`Rectángulo 10 cm desde (${(col10 * 0.1).toFixed(1)}, ${(row10 * 0.1).toFixed(1)}) m. Arrastra en cualquier dirección.`);
        return;
      }

      const bloqueIni = marcador10Ref.current.calcularBloqueEnCelda(geo10, col10, row10, tamanoBloque10cm);
      const validacion = marcador10Ref.current.validarBloqueAtomico({
        geometria: geo10,
        bloque: bloqueIni,
        pisoId: clavePisoMarcado10,
        cols50: COLS,
        celdasPermitidasNivel,
        mapeoGruposPorCelda,
        mapaOcupacionNivel,
        mapaMascaraOcupacionNivel,
        mascaraPerimetro50: mascaraPerimetro50Nivel,
        resolverGrupoMicrocelda: resolverGrupoMicroceldaActual,
      });
      preview10Ref.current = validacion;

      const actualSel = marcador10Ref.current.obtenerSeleccionPiso(clavePisoMarcado10);
      const indicesValidos = bloqueIni.indices10.filter((idx) => idx >= 0);
      const todasYaSel = indicesValidos.length > 0 && indicesValidos.every((idx) => actualSel.has(idx));
      const accionTrazo: 'agregar' | 'desmarcar' =
        accionTrazoMicro10 === 'desmarcar'
          ? 'desmarcar'
          : accionTrazoMicro10 === 'agregar'
            ? 'agregar'
            : todasYaSel
              ? 'desmarcar'
              : 'agregar';

      arrastreMicro10Ref.current = {
        pointerId: e.pointerId,
        accion: accionTrazo,
        ultimaCol10: col10,
        ultimaRow10: row10,
        huboConflicto: false,
        ultimoMensajeConflicto: null,
      };
      try {
        canvasMapRef.current.setPointerCapture(e.pointerId);
      } catch { }

      const res = marcador10Ref.current.aplicarBloqueEnTrazo(
        clavePisoMarcado10,
        bloqueIni,
        validacion,
        accionTrazo,
      );

      if (accionTrazo === 'agregar' && res.accion === 'rechazado') {
        const msg = validacion.mensajeError || 'Región submétrica rechazada por conflicto.';
        arrastreMicro10Ref.current.huboConflicto = true;
        arrastreMicro10Ref.current.ultimoMensajeConflicto = msg;
        ultimoConflicto10MsgRef.current = msg;
        setConflictoBloque10Msg(msg);
        setPistaOp(msg);
      } else {
        ultimoConflicto10MsgRef.current = null;
        setConflictoBloque10Msg(null);
        setSelecciones10Tick((t) => t + 1);
        const resumen = marcador10Ref.current.calcularResumenPiso(clavePisoMarcado10);
        setPistaOp(
          accionTrazo === 'agregar'
            ? `Marcando ${tamanoBloque10cm.etiqueta} en ${validacion.zonaDetectadaNombre || 'estiba'} · Total: ${resumen.cantidadMicroceldas} micro (${resumen.superficieM2.toFixed(2)} m²).`
            : `Desmarcando ${tamanoBloque10cm.etiqueta} · Restan ${resumen.cantidadMicroceldas} micro (${resumen.superficieM2.toFixed(2)} m²).`,
        );
      }
      renderLienzoOperativo();
      return;
    }

    const id = obtenerIndiceDesdePuntero(canvasMapRef.current, e);
    if (id === null) return;

    // Modo Salida Interactivo en el Lienzo Principal: bloquear si el piso activo no coincide con el lote
    if (modoSalidaLienzoPrincipal && ingresoParaSalida) {
      if (!pisoCoincideConNivelActivo(ingresoParaSalida, nivelActivo, almacenActivo)) {
        setPistaOp(`Cambia al Piso ${ingresoParaSalida.level} para seleccionar cuadrantes del lote ${ingresoParaSalida.number}.`);
        return;
      }
      const r = Math.floor(id / COLS);
      const c = id % COLS;
      const celdasLote = ingresoParaSalida.cuadrantesDetalle || [];
      const celdaEnLote = celdasLote.find((cd) => Number(cd.fila) === r && Number(cd.columna) === c);
      if (celdaEnLote) {
        setCeldasSeleccionadasSalida((prev) => {
          const yaMarcada = prev.some((s) => Number(s.fila) === r && Number(s.columna) === c);
          if (yaMarcada) {
            return prev.filter((s) => !(Number(s.fila) === r && Number(s.columna) === c));
          } else {
            return [...prev, celdaEnLote];
          }
        });
        return;
      }
    }

    // Modo Selección Rectangular 50 cm en Plano & Cuadrantes (#v4ToolRect)
    if (modoHerramientaOp === 'rect' && !modoSalidaLienzoPrincipal) {
      if (marcador10Ref.current.calcularResumenPiso(clavePisoMarcado10).cantidadMicroceldas > 0) {
        marcador10Ref.current.limpiarPiso(clavePisoMarcado10);
        setSelecciones10Tick((t) => t + 1);
      }
      const r = Math.floor(id / COLS);
      const c = id % COLS;
      arrastreRectOpRef.current = { filaInicio: r, colInicio: c };
      setRectSeleccionOp({ filaInicio: r, colInicio: c, filaFin: r, colFin: c });
      try {
        canvasMapRef.current.setPointerCapture(e.pointerId);
      } catch { }
      setPistaOp(
        `Selección rectangular desde ${labels(id)}. Arrastra para seleccionar múltiples cuadrantes de estiba.`,
      );
      return;
    }

    if (marcador10Ref.current.calcularResumenPiso(clavePisoMarcado10).cantidadMicroceldas > 0) {
      marcador10Ref.current.limpiarPiso(clavePisoMarcado10);
      setSelecciones10Tick((t) => t + 1);
    }

    arrastreOpRef.current = true;
    accionPintadoOpRef.current = celdasSeleccionadasOp.has(id) ? 'remove' : 'add';
    try {
      canvasMapRef.current.setPointerCapture(e.pointerId);
    } catch { }

    if (!modoReubicacion) {
      const listaOcc = mapaOcupantesPorCeldaNivel.get(id) || [];
      let ocupante = mapaOcupacionNivel.get(id);
      if (listaOcc.length > 1) {
        const metros = obtenerCoordsMetrosDesdePuntero(canvasMapRef.current, e);
        if (metros) {
          const sc = Math.floor(metros.xMetros / 0.1) % 5;
          const sr = Math.floor(metros.yMetros / 0.1) % 5;
          ocupante = buscarOcupanteEnCelda(id, sr * 5 + sc) || ocupante;
        }
      }
      const enAsignacionActiva =
        Boolean(formIngreso.trim() || expedienteSeleccionado) ||
        (searchParams?.get('modo') === 'asignar' && Boolean(formDoc.trim()));
      if (ocupante) {
        const maskCelda = mapaMascaraOcupacionNivel.get(id) || 0;
        if (enAsignacionActiva) {
          setPistaOp(
            maskCelda > 0 && maskCelda < MASCARA_COMPLETA_25
              ? `El cuadrante ${labels(id)} tiene microceldas ocupadas por ${ocupante.number}; cambia al modo «10 cm» para usar los espacios libres.`
              : `El cuadrante ${labels(id)} está ocupado por ${ocupante.number}. Selecciona cuadrantes libres para asignar.`,
          );
          return;
        }
        setIngresoEnfocadoId(ocupante.id);
      } else {
        if (!enAsignacionActiva) {
          cerrarEnfoqueGps(false);
        } else {
          setIngresoEnfocadoId(null);
        }
      }
    }
    marcarCeldaOperativa(id, accionPintadoOpRef.current);
  };

  const manejarPointerMoveOp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (arrastreOpPanRef.current && scrollMapRef.current) {
      camaraOpRef.current?.limpiarAncla();
      const dx = e.clientX - arrastreOpPanRef.current.startX;
      const dy = e.clientY - arrastreOpPanRef.current.startY;
      scrollMapRef.current.scrollLeft = arrastreOpPanRef.current.scrollLeft - dx;
      scrollMapRef.current.scrollTop = arrastreOpPanRef.current.scrollTop - dy;
      sincronizarMinimapaOp();
      return;
    }

    if (modoHerramientaOp === 'pan' || espacioPresionado) return;

    if (arrastreRectOpRef.current && canvasMapRef.current) {
      const idRect = obtenerIndiceDesdePuntero(canvasMapRef.current, e, true);
      if (idRect !== null) {
        const rf = Math.floor(idRect / COLS);
        const cf = idRect % COLS;
        const ini = arrastreRectOpRef.current;
        setRectSeleccionOp({ filaInicio: ini.filaInicio, colInicio: ini.colInicio, filaFin: rf, colFin: cf });
      }
      return;
    }

    // Arrastre rectangular 10 cm (HAL-085 P19)
    if (arrastreRectMicro10Ref.current && canvasMapRef.current && almacenActivo && motorV11Ref.current) {
      const metros = obtenerCoordsMetrosDesdePuntero(canvasMapRef.current, e);
      if (metros) {
        const geo10 = motorV11Ref.current.geometria;
        const c10 = Math.max(0, Math.min(geo10.cols10Fisicas - 1, Math.floor(metros.xMetros / 0.1 + 1e-9)));
        const r10 = Math.max(0, Math.min(geo10.rows10Fisicas - 1, Math.floor(metros.yMetros / 0.1 + 1e-9)));
        const ini = arrastreRectMicro10Ref.current;
        setRectMicro10Op({ col10Ini: ini.col10Ini, row10Ini: ini.row10Ini, col10Fin: c10, row10Fin: r10 });
      }
      return;
    }

    // Marcado y desmarcado continuo 10 cm con interpolación Bresenham (HAL-085 P12-P18)
    if (modoHerramientaOp === 'micro10' && modoMapaOp !== 'mediciones' && !modoSalidaLienzoPrincipal && canvasMapRef.current && motorV11Ref.current) {
      const trazo = arrastreMicro10Ref.current;
      if (trazo) {
        const metros = obtenerCoordsMetrosDesdePuntero(canvasMapRef.current, e);
        if (!metros) return;
        const geo10 = motorV11Ref.current.geometria;
        const col10 = Math.max(0, Math.min(geo10.cols10Fisicas - 1, Math.floor(metros.xMetros / 0.1 + 1e-9)));
        const row10 = Math.max(0, Math.min(geo10.rows10Fisicas - 1, Math.floor(metros.yMetros / 0.1 + 1e-9)));
        const puntos = MarcadorSubmetrico10cm.interpolarTrayectoria10cm(
          trazo.ultimaCol10,
          trazo.ultimaRow10,
          col10,
          row10,
        );
        let huboCambio = false;
        let ultimaVal: ResultadoValidacionBloque10cm | null = null;
        for (const pt of puntos) {
          const blk = marcador10Ref.current.calcularBloqueEnCelda(geo10, pt.col10, pt.row10, tamanoBloque10cm);
          const val = marcador10Ref.current.validarBloqueAtomico({
            geometria: geo10,
            bloque: blk,
            pisoId: clavePisoMarcado10,
            cols50: COLS,
            celdasPermitidasNivel,
            mapeoGruposPorCelda,
            mapaOcupacionNivel,
            mapaMascaraOcupacionNivel,
            mascaraPerimetro50: mascaraPerimetro50Nivel,
            resolverGrupoMicrocelda: resolverGrupoMicroceldaActual,
          });
          ultimaVal = val;
          const res = marcador10Ref.current.aplicarBloqueEnTrazo(clavePisoMarcado10, blk, val, trazo.accion);
          if (res.aplicado) {
            huboCambio = true;
          } else if (trazo.accion === 'agregar' && res.accion === 'rechazado') {
            trazo.huboConflicto = true;
            trazo.ultimoMensajeConflicto = val.mensajeError || 'Obstáculo o zona inválida omitida durante el arrastre.';
          }
        }
        trazo.ultimaCol10 = col10;
        trazo.ultimaRow10 = row10;
        preview10Ref.current = ultimaVal;
        const msgErr =
          trazo.accion === 'agregar' && ultimaVal && !ultimaVal.valido
            ? ultimaVal.mensajeError
            : null;
        if (ultimoConflicto10MsgRef.current !== msgErr) {
          ultimoConflicto10MsgRef.current = msgErr;
          setConflictoBloque10Msg(msgErr);
        }
        if (huboCambio || rafPreview10Ref.current === null) {
          if (rafPreview10Ref.current === null && typeof window !== 'undefined') {
            rafPreview10Ref.current = requestAnimationFrame(() => {
              rafPreview10Ref.current = null;
              renderLienzoOperativo();
            });
          }
        }
        return;
      }

      const validacion = evaluarBloque10cmEnPuntero(canvasMapRef.current, e);
      preview10Ref.current = validacion;
      const errMsg = validacion && !validacion.valido ? validacion.mensajeError : null;
      if (ultimoConflicto10MsgRef.current !== errMsg) {
        ultimoConflicto10MsgRef.current = errMsg;
        setConflictoBloque10Msg(errMsg);
      }
      if (rafPreview10Ref.current === null && typeof window !== 'undefined') {
        rafPreview10Ref.current = requestAnimationFrame(() => {
          rafPreview10Ref.current = null;
          renderLienzoOperativo();
        });
      }
      return;
    }

    if (modoMapaOp === 'mediciones' && arrastreMedicionOpRef.current && canvasMapRef.current && almacenActivo) {
      const ini = arrastreMedicionOpRef.current;
      if (ini.es10cm) {
        const metrosMed = obtenerCoordsMetrosDesdePuntero(canvasMapRef.current, e);
        if (metrosMed) {
          const cols10F = cols10FisicasDeAncho(almacenActivo.width);
          const rows10F = rows10FisicasDeLargo(almacenActivo.length);
          const c10 = Math.max(0, Math.min(cols10F - 1, Math.floor(metrosMed.xMetros / 0.1 + 1e-9)));
          const r10 = Math.max(0, Math.min(rows10F - 1, Math.floor(metrosMed.yMetros / 0.1 + 1e-9)));
          const anchoM = (Math.abs(c10 - ini.colInicio) + 1) * 0.1;
          const largoM = (Math.abs(r10 - ini.filaInicio) + 1) * 0.1;
          setMedicionOp({ filaInicio: ini.filaInicio, colInicio: ini.colInicio, filaFin: r10, colFin: c10, es10cm: true });
          setPistaOp(
            `Medición 10 cm: (${(Math.min(ini.colInicio, c10) * 0.1).toFixed(1)}, ${(Math.min(ini.filaInicio, r10) * 0.1).toFixed(1)}) → ${anchoM.toFixed(2)} × ${largoM.toFixed(2)} m · Perím. ${(2 * (anchoM + largoM)).toFixed(2)} m · Sup. ${(anchoM * largoM).toFixed(2)} m².`,
          );
        }
        return;
      }
      const idMed = obtenerIndiceDesdePuntero(canvasMapRef.current, e, true);
      if (idMed !== null) {
        const rf = Math.floor(idMed / COLS);
        const cf = idMed % COLS;
        const filas = Math.abs(rf - ini.filaInicio) + 1;
        const cols = Math.abs(cf - ini.colInicio) + 1;
        setMedicionOp({ filaInicio: ini.filaInicio, colInicio: ini.colInicio, filaFin: rf, colFin: cf });
        setPistaOp(
          `Medición actual: ${(cols * 0.5).toFixed(2)} × ${(filas * 0.5).toFixed(2)} m · Perímetro ${(2 * (cols * 0.5 + filas * 0.5)).toFixed(2)} m · Sup. Operativa ${(filas * cols * 0.25).toFixed(2)} m² (${filas * cols} celdas).`,
        );
      }
      return;
    }

    if (!arrastreOpRef.current || !canvasMapRef.current) return;
    const id = obtenerIndiceDesdePuntero(canvasMapRef.current, e);
    marcarCeldaOperativa(id, accionPintadoOpRef.current);
  };

  const manejarPointerUpOp = (e?: React.PointerEvent<HTMLCanvasElement>) => {
    if (e && canvasMapRef.current) {
      try {
        canvasMapRef.current.releasePointerCapture(e.pointerId);
      } catch { }
    }

    if (arrastreMicro10Ref.current) {
      const trazoFin = arrastreMicro10Ref.current;
      arrastreMicro10Ref.current = null;
      const resumen = marcador10Ref.current.calcularResumenPiso(clavePisoMarcado10);
      setSelecciones10Tick((t) => t + 1);
      if (trazoFin.huboConflicto && trazoFin.ultimoMensajeConflicto) {
        setPistaOp(
          `${trazoFin.ultimoMensajeConflicto} Selección válida conservada: ${resumen.cantidadMicroceldas} micro (${resumen.superficieM2.toFixed(2)} m²).`,
        );
      } else {
        setPistaOp(
          `Trazo ${trazoFin.accion === 'agregar' ? 'completado' : 'de desmarcado completado'} · Total Piso: ${resumen.cantidadMicroceldas} micro (${resumen.superficieM2.toFixed(2)} m²).`,
        );
      }
      renderLienzoOperativo();
    }

    if (arrastreRectMicro10Ref.current && rectMicro10Op && motorV11Ref.current) {
      const geo10 = motorV11Ref.current.geometria;
      const resRect = marcador10Ref.current.aplicarRectangulo10cm({
        pisoId: clavePisoMarcado10,
        geometria: geo10,
        col10A: rectMicro10Op.col10Ini,
        row10A: rectMicro10Op.row10Ini,
        col10B: rectMicro10Op.col10Fin,
        row10B: rectMicro10Op.row10Fin,
        cols50: COLS,
        celdasPermitidasNivel,
        mapeoGruposPorCelda,
        mapaOcupacionNivel,
        mapaMascaraOcupacionNivel,
        mascaraPerimetro50: mascaraPerimetro50Nivel,
        resolverGrupoMicrocelda: resolverGrupoMicroceldaActual,
        accion: accionTrazoMicro10 === 'desmarcar' ? 'desmarcar' : 'agregar',
        mantenerPrevia: true,
      });
      setSelecciones10Tick((t) => t + 1);
      if (resRect.mensajeError) {
        setConflictoBloque10Msg(resRect.mensajeError);
        setPistaOp(`${resRect.mensajeError} Total: ${resRect.totalMicroceldas} micro.`);
      } else {
        setConflictoBloque10Msg(null);
        setPistaOp(
          `Rectángulo 10 cm aplicado · Total: ${resRect.totalMicroceldas} micro (${(resRect.totalMicroceldas * 0.01).toFixed(2)} m²).`,
        );
      }
      arrastreRectMicro10Ref.current = null;
      setRectMicro10Op(null);
      renderLienzoOperativo();
    }

    if (arrastreRectOpRef.current && rectSeleccionOp) {
      const rMin = Math.min(rectSeleccionOp.filaInicio, rectSeleccionOp.filaFin);
      const rMax = Math.max(rectSeleccionOp.filaInicio, rectSeleccionOp.filaFin);
      const cMin = Math.min(rectSeleccionOp.colInicio, rectSeleccionOp.colFin);
      const cMax = Math.max(rectSeleccionOp.colInicio, rectSeleccionOp.colFin);

      let zonaObjetivo = zonaSeleccionadaId;
      const candidatas: number[] = [];
      for (let r = rMin; r <= rMax; r++) {
        for (let c = cMin; c <= cMax; c++) {
          const ci = r * COLS + c;
          if (celdasPermitidasNivel[ci] !== 1) continue;
          if ((mapaMascaraOcupacionNivel.get(ci) || 0) > 0) continue;
          const area = mapeoGruposPorCelda[ci];
          if (!area || area.type !== 'estiba') continue;
          if (!zonaObjetivo) zonaObjetivo = area.id;
          if (area.id === zonaObjetivo) candidatas.push(ci);
        }
      }
      if (candidatas.length > 0 && zonaObjetivo) {
        if (zonaSeleccionadaId !== zonaObjetivo) setZonaSeleccionadaId(zonaObjetivo);
        setCeldasSeleccionadasOp((prev) => {
          const next = new Set(prev);
          candidatas.forEach((ci) => next.add(ci));
          return next;
        });
        setPistaOp(`${candidatas.length} cuadrante(s) seleccionados mediante rectángulo en estiba.`);
      } else {
        setPistaOp('El rectángulo no abarcó cuadrantes libres dentro de una zona de estiba.');
      }
      arrastreRectOpRef.current = null;
      setRectSeleccionOp(null);
    }

    arrastreOpRef.current = false;
    arrastreOpPanRef.current = null;
    arrastreMedicionOpRef.current = null;
  };

  const limpiarSeleccionOp = (opciones?: boolean | React.MouseEvent) => {
    const preservarMicro10Piso = opciones === true;
    setCeldasSeleccionadasOp(new Set());
    if (!preservarMicro10Piso) {
      marcador10Ref.current.limpiarPiso(clavePisoMarcado10);
    }
    preview10Ref.current = null;
    ultimoConflicto10MsgRef.current = null;
    setConflictoBloque10Msg(null);
    setSelecciones10Tick((t) => t + 1);
    setZonaSeleccionadaId(null);
    setPistaOp('');
    cerrarEnfoqueGps(true);
  };

  // ============================================================================
  // RENDERIZADO DEL LIENZO CAD (PESTAÑA 3: #floorCanvas)
  // ============================================================================

  const renderLienzoCad = useCallback(() => {
    const canvas = canvasFloorRef.current;
    if (!canvas || !almacenActivo) return;

    const sz = getCellSizeCad();
    const wPx = Math.round(COLS * sz);
    const hPx = Math.round(ROWS * sz);
    if (canvas.width !== wPx) canvas.width = wPx;
    if (canvas.height !== hPx) canvas.height = hPx;
    canvas.style.width = `${wPx}px`;
    canvas.style.height = `${hPx}px`;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (
      !motorV11Ref.current ||
      motorV11Ref.current.geometria.anchoMetros !== almacenActivo.width ||
      motorV11Ref.current.geometria.largoMetros !== almacenActivo.length
    ) {
      motorV11Ref.current = new MotorCapasV11(almacenActivo.width, almacenActivo.length);
    }
    const motorV11 = motorV11Ref.current;
    const scrollCadEl = scrollViewportRef.current;
    const cadW = scrollCadEl?.clientWidth || wPx;
    const cadH = scrollCadEl?.clientHeight || hPx;
    motorV11.setViewport({
      scale: sz * 2,
      panX: -(scrollCadEl?.scrollLeft || 0),
      panY: -(scrollCadEl?.scrollTop || 0),
      viewportW: cadW,
      viewportH: cadH,
      dpr: typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1,
    });

    const seleccionadas =
      arrastreCadRef.current && (arrastreCadRef.current.mode === 'rect' || arrastreCadRef.current.mode === 'brush')
        ? arrastreCadRef.current.preview
        : celdasSeleccionadasCad;

    const nuevaTelCad = motorV11.renderEscenaCadM03(ctx, {
      almacenId: String(almacenActivo.id),
      nivelActivo: String(nivelActivo),
      wPx,
      hPx,
      sz,
      cols: COLS,
      rows: ROWS,
      total: TOTAL,
      scrollLeft: scrollCadEl?.scrollLeft || 0,
      scrollTop: scrollCadEl?.scrollTop || 0,
      viewW: cadW,
      viewH: cadH,
      ghostActivo,
      ghostAlpha,
      gruposNivelActual,
      gruposPorPiso,
      limitesPorGrupo,
      mapeoGruposPorCelda,
      celdasPermitidasNivel,
      capasOcultas,
      palette: TYPES,
      grupoActivoId,
      zonaEnfocadaTemporal,
      celdasSeleccionadasCad: seleccionadas,
      medicionCad,
      drawGhost: (bctx, vis) =>
        geo.ghost(bctx, almacenActivo, nivelActivo, sz, COLS, gruposPorPiso, ingresos, ghostAlpha, ghostActivo, vis),
      traceClip: (tctx) => geo.path(tctx, almacenActivo, nivelActivo, sz),
      drawZoneLabels: (lctx) =>
        dibujarEtiquetasZonas(lctx, gruposNivelActual, {
          sz,
          cols: COLS,
          activoId: grupoActivoId,
          enfocadoId: zonaEnfocadaTemporal,
          ocultas: capasOcultas,
          limitesMap: limitesPorGrupo,
        }),
      drawMeasureRect: (mctx) => {
        if (subceldasSeleccionadasCad.size > 0 || (arrastreCadRef.current?.previewSub && arrastreCadRef.current.previewSub.size > 0)) {
          const mapaSub =
            arrastreCadRef.current && (arrastreCadRef.current.mode === 'rect' || arrastreCadRef.current.mode === 'brush')
              ? arrastreCadRef.current.previewSub
              : subceldasSeleccionadasCad;
          if (mapaSub.size > 0) {
            const subSz = sz / 5;
            let minC10 = Infinity, maxC10 = -Infinity, minR10 = Infinity, maxR10 = -Infinity;
            let countMicro = 0;
            mctx.save();
            mctx.fillStyle = grupoEditandoGeometriaId ? 'rgba(234, 179, 8, 0.34)' : 'rgba(37, 99, 235, 0.34)';
            mctx.strokeStyle = grupoEditandoGeometriaId ? '#b45309' : '#1d4ed8';
            mctx.lineWidth = 0.8;
            for (const [idx50, mask] of mapaSub.entries()) {
              if (!mask) continue;
              const r50 = Math.floor(idx50 / COLS);
              const c50 = idx50 % COLS;
              for (let sr = 0; sr < 5; sr++) {
                for (let sc = 0; sc < 5; sc++) {
                  if ((mask & (1 << (sr * 5 + sc))) === 0) continue;
                  const c10 = c50 * 5 + sc;
                  const r10 = r50 * 5 + sr;
                  if (c10 < minC10) minC10 = c10;
                  if (c10 > maxC10) maxC10 = c10;
                  if (r10 < minR10) minR10 = r10;
                  if (r10 > maxR10) maxR10 = r10;
                  countMicro++;
                  if (mask !== MASCARA_25) {
                    mctx.fillRect(c10 * subSz, r10 * subSz, Math.max(0.7, subSz), Math.max(0.7, subSz));
                  }
                }
              }
            }
            if (arrastreCadRef.current && (arrastreCadRef.current.mode === 'rect' || arrastreCadRef.current.mode === 'brush') && countMicro > 0 && isFinite(minC10)) {
              const bx = minC10 * subSz;
              const by = minR10 * subSz;
              const bw = (maxC10 - minC10 + 1) * subSz;
              const bh = (maxR10 - minR10 + 1) * subSz;
              mctx.strokeStyle = '#1e3a8a';
              mctx.lineWidth = 1.8;
              mctx.setLineDash([4, 3]);
              mctx.strokeRect(bx, by, Math.max(1, bw), Math.max(1, bh));
              const lbl = `${((maxC10 - minC10 + 1) * 0.1).toFixed(1)} × ${((maxR10 - minR10 + 1) * 0.1).toFixed(1)} m · ${(countMicro * 0.01).toFixed(2)} m²`;
              mctx.setLineDash([]);
              mctx.font = 'bold 11px system-ui, sans-serif';
              const tw = mctx.measureText(lbl).width + 10;
              const ly = Math.max(2, by - 22);
              mctx.fillStyle = 'rgba(30, 58, 138, 0.92)';
              mctx.fillRect(Math.max(2, bx), ly, tw, 18);
              mctx.fillStyle = '#ffffff';
              mctx.textBaseline = 'middle';
              mctx.fillText(lbl, Math.max(2, bx) + 5, ly + 9);
            }
            mctx.restore();
          }
        }
        if (medicionCad) {
          if (medicionCad.es10cm) {
            const subSz = sz / 5;
            const minR = Math.min(medicionCad.filaInicio, medicionCad.filaFin);
            const maxR = Math.max(medicionCad.filaInicio, medicionCad.filaFin);
            const minC = Math.min(medicionCad.colInicio, medicionCad.colFin);
            const maxC = Math.max(medicionCad.colInicio, medicionCad.colFin);
            const x = minC * subSz;
            const y = minR * subSz;
            const w = (maxC - minC + 1) * subSz;
            const h = (maxR - minR + 1) * subSz;
            const anchoM = (maxC - minC + 1) * 0.1;
            const largoM = (maxR - minR + 1) * 0.1;
            const perimM = 2 * (anchoM + largoM);
            const supM2 = anchoM * largoM;
            const diagM = Math.hypot(anchoM, largoM);
            mctx.save();
            mctx.fillStyle = 'rgba(14, 165, 233, 0.22)';
            mctx.fillRect(x, y, w, h);
            mctx.strokeStyle = '#0284c7';
            mctx.lineWidth = 2.2;
            mctx.setLineDash([6, 4]);
            mctx.strokeRect(x, y, Math.max(1, w), Math.max(1, h));
            mctx.beginPath();
            mctx.moveTo(x, y);
            mctx.lineTo(x + w, y + h);
            mctx.stroke();
            const etq = `${anchoM.toFixed(2)} × ${largoM.toFixed(2)} m · ${supM2.toFixed(2)} m² · Perím. ${perimM.toFixed(2)} m (diag. ${diagM.toFixed(2)} m)`;
            mctx.font = 'bold 11px system-ui, sans-serif';
            const tw = mctx.measureText(etq).width + 12;
            const ly = Math.max(4, y - 24);
            mctx.fillStyle = 'rgba(12, 74, 110, 0.94)';
            mctx.fillRect(Math.max(2, x), ly, tw, 19);
            mctx.fillStyle = '#fff';
            mctx.textBaseline = 'middle';
            mctx.fillText(etq, Math.max(2, x) + 6, ly + 9.5);
            mctx.restore();
          } else {
            dibujarRectanguloMedicionCanvas(mctx, medicionCad, sz, COLS, ROWS);
          }
        }
      },
      drawOutline: (octx) => geo.outline(octx, almacenActivo, nivelActivo, sz),
    });

    ultimoScrollRenderCadRef.current = {
      left: scrollCadEl?.scrollLeft || 0,
      top: scrollCadEl?.scrollTop || 0,
      wPx,
      hPx,
    };

    if (panelDiagnosticoVisible) {
      const ahoraTel = typeof performance !== 'undefined' ? performance.now() : Date.now();
      if (ahoraTel - ultimoTelemetryTsRef.current >= 120) {
        ultimoTelemetryTsRef.current = ahoraTel;
        setTelemetriaV11(nuevaTelCad);
      }
    }
  }, [
    almacenActivo,
    nivelActivo,
    zoomCad,
    COLS,
    ROWS,
    TOTAL,
    gruposPorPiso,
    gruposNivelActual,
    mapeoGruposPorCelda,
    celdasPermitidasNivel,
    limitesPorGrupo,
    grupoActivoId,
    capasOcultas,
    celdasSeleccionadasCad,
    subceldasSeleccionadasCad,
    grupoEditandoGeometriaId,
    zonaEnfocadaTemporal,
    ghostActivo,
    ghostAlpha,
    ingresos,
    getCellSizeCad,
    medicionCad,
    panelDiagnosticoVisible,
  ]);
  renderLienzoCadRef.current = renderLienzoCad;

  useLayoutEffect(() => {
    if (tabActiva === 'cad') {
      const canvas = canvasFloorRef.current;
      const enRafagaWheel = Boolean(zoomBurstCadActiveRef.current && camaraCadRef.current?.tieneAnclaActiva());
      if (canvas && almacenActivo) {
        const sz = getCellSizeCad();
        const wPx = Math.round(COLS * sz);
        const hPx = Math.round(ROWS * sz);
        canvas.style.width = `${wPx}px`;
        canvas.style.height = `${hPx}px`;
        if (!enRafagaWheel) {
          if (canvas.width !== wPx) canvas.width = wPx;
          if (canvas.height !== hPx) canvas.height = hPx;
        }
      }
      const err = camaraCadRef.current?.aplicarAnclajePostLayout(scrollViewportRef.current, canvasFloorRef.current);
      if (canvasFloorRef.current && err) {
        canvasFloorRef.current.dataset.zoomAnchorErr = err.magnitud.toFixed(3);
        canvasFloorRef.current.dataset.zoomClamped = err.clampedX || err.clampedY ? '1' : '0';
      }
      if (!enRafagaWheel) {
        zoomBurstCadActiveRef.current = false;
        renderLienzoCad();
      }
      sincronizarMinimapaCad();
    }
  }, [tabActiva, almacenActivo, COLS, ROWS, getCellSizeCad, renderLienzoCad, sincronizarMinimapaCad, minimapaVisible]);

  // Interacción CAD (Rectángulo, Pincel, Pan)
  const inRect = useCallback(
    (start: number, end: number) => {
      const sr = Math.floor(start / COLS),
        sc = start % COLS;
      const er = Math.floor(end / COLS),
        ec = end % COLS;
      const arr: number[] = [];
      for (let r = Math.min(sr, er); r <= Math.max(sr, er); r++) {
        for (let c = Math.min(sc, ec); c <= Math.max(sc, ec); c++) {
          arr.push(r * COLS + c);
        }
      }
      return arr;
    },
    [COLS],
  );

  const agregarAPreview = useCallback(
    (arr: number[], base: Set<number>) => {
      const result = new Set(base);
      for (const i of arr) {
        if (!mapeoGruposPorCelda[i] && celdasPermitidasNivel[i] === 1) {
          result.add(i);
        }
      }
      return result;
    },
    [celdasPermitidasNivel, mapeoGruposPorCelda],
  );

  const trazarLineaPincel = useCallback(
    (start: number, end: number, prev: Set<number>) => {
      const r0 = Math.floor(start / COLS),
        c0 = start % COLS;
      const r1 = Math.floor(end / COLS),
        c1 = end % COLS;
      const steps = Math.max(Math.abs(r1 - r0), Math.abs(c1 - c0));
      const s = new Set(prev);
      for (let k = 0; k <= steps; k++) {
        const r = Math.round(r0 + ((r1 - r0) * k) / Math.max(1, steps));
        const c = Math.round(c0 + ((c1 - c0) * k) / Math.max(1, steps));
        const i = r * COLS + c;
        if (!mapeoGruposPorCelda[i] && celdasPermitidasNivel[i] === 1) {
          s.add(i);
        }
      }
      return s;
    },
    [COLS, celdasPermitidasNivel, mapeoGruposPorCelda],
  );

  const manejarPointerDownCad = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!canvasFloorRef.current || !scrollViewportRef.current || !almacenActivo) return;
    if (zoomBurstCadActiveRef.current) {
      zoomBurstCadActiveRef.current = false;
      if (zoomSettleCadTimerRef.current) {
        clearTimeout(zoomSettleCadTimerRef.current);
        zoomSettleCadTimerRef.current = null;
      }
      renderLienzoCad();
    }

    const esBotonMedio = e.button === 1;
    const esPanForzado = esBotonMedio || espacioPresionado || modoHerramienta === 'pan';
    if (e.button !== 0 && !esBotonMedio) return;

    const hit = obtenerIndiceDesdePuntero(canvasFloorRef.current, e);
    const metrosCad = obtenerCoordsMetrosDesdePuntero(canvasFloorRef.current, e);
    const cols10F = cols10FisicasDeAncho(almacenActivo.width);
    const rows10F = rows10FisicasDeLargo(almacenActivo.length);
    const pt10 = metrosCad
      ? {
          col10: Math.max(0, Math.min(cols10F - 1, Math.floor(metrosCad.xMetros / 0.1 + 1e-9))),
          row10: Math.max(0, Math.min(rows10F - 1, Math.floor(metrosCad.yMetros / 0.1 + 1e-9))),
        }
      : null;

    if (!esPanForzado && (hit === null || celdasPermitidasNivel[hit] !== 1)) {
      return;
    }

    try {
      canvasFloorRef.current.setPointerCapture(e.pointerId);
    } catch { }

    const editandoZonaId = grupoEditandoGeometriaId;
    const preservarBase = Boolean(e.shiftKey || editandoZonaId);
    const base = new Set(preservarBase ? celdasSeleccionadasCad : []);
    const baseSub = new Map<number, number>(preservarBase ? subceldasSeleccionadasCad : []);

    const microValidaParaCad = (c10: number, r10: number): { ok: boolean; idx50: number; bit: number } => {
      if (c10 < 0 || c10 >= cols10F || r10 < 0 || r10 >= rows10F) {
        return { ok: false, idx50: -1, bit: 0 };
      }
      const c50 = Math.floor(c10 / 5);
      const r50 = Math.floor(r10 / 5);
      const idx50 = r50 * COLS + c50;
      const subIdx = (r10 % 5) * 5 + (c10 % 5);
      const bit = 1 << subIdx;
      const enPerimetro =
        mascaraPerimetro50Nivel && idx50 < mascaraPerimetro50Nivel.length
          ? (mascaraPerimetro50Nivel[idx50] & bit) !== 0
          : celdasPermitidasNivel[idx50] === 1;
      if (!enPerimetro) return { ok: false, idx50, bit };
      const propietario = encontrarGrupoParaMicroceldaFE(gruposNivelActual, idx50, subIdx, mascaraPerimetro50Nivel);
      if (propietario && propietario.id !== editandoZonaId) {
        return { ok: false, idx50, bit };
      }
      return { ok: true, idx50, bit };
    };

    arrastreCadRef.current = {
      mode: esPanForzado ? 'pan' : modoHerramienta,
      start: hit,
      end: hit,
      start10: pt10,
      end10: pt10,
      prev10: pt10,
      preview: new Set(base),
      previewSub: new Map(baseSub),
      base,
      baseSub,
      startX: e.clientX,
      startY: e.clientY,
      scrollLeft: scrollViewportRef.current.scrollLeft,
      scrollTop: scrollViewportRef.current.scrollTop,
      prevHit: hit,
      moved: false,
    };

    if (!esPanForzado && hit !== null) {
      if (modoHerramienta === 'measure') {
        if (resolucionCadCm === 10 && pt10) {
          setMedicionCad({
            filaInicio: pt10.row10,
            colInicio: pt10.col10,
            filaFin: pt10.row10,
            colFin: pt10.col10,
            es10cm: true,
          });
        } else {
          const r = Math.floor(hit / COLS);
          const c = hit % COLS;
          setMedicionCad({ filaInicio: r, colInicio: c, filaFin: r, colFin: c, es10cm: false });
        }
        renderLienzoCad();
        return;
      }

      if (grupoActivoId && !editandoZonaId) setGrupoActivoId(null);

      if (resolucionCadCm === 10 && pt10) {
        const chk = microValidaParaCad(pt10.col10, pt10.row10);
        if (chk.ok) {
          if (editandoZonaId && modoEdicionGeometriaCad === 'retirar') {
            const occMask = mapaMascaraOcupacionNivel.get(chk.idx50) || 0;
            if ((occMask & chk.bit) === 0) {
              const cur = arrastreCadRef.current.previewSub.get(chk.idx50) || 0;
              const next = cur & ~chk.bit;
              if (next > 0) arrastreCadRef.current.previewSub.set(chk.idx50, next);
              else {
                arrastreCadRef.current.previewSub.delete(chk.idx50);
                arrastreCadRef.current.preview.delete(chk.idx50);
              }
            }
          } else {
            const cur = arrastreCadRef.current.previewSub.get(chk.idx50) || 0;
            arrastreCadRef.current.previewSub.set(chk.idx50, (cur | chk.bit) & MASCARA_25);
            arrastreCadRef.current.preview.add(chk.idx50);
          }
        }
      } else if (celdasPermitidasNivel[hit] === 1) {
        const occMask = mapaMascaraOcupacionNivel.get(hit) || 0;
        const prop = mapeoGruposPorCelda[hit];
        if (editandoZonaId && modoEdicionGeometriaCad === 'retirar') {
          if (occMask === 0) {
            arrastreCadRef.current.preview.delete(hit);
            arrastreCadRef.current.previewSub.delete(hit);
          }
        } else if (!prop || prop.id === editandoZonaId) {
          arrastreCadRef.current.preview.add(hit);
          arrastreCadRef.current.previewSub.set(hit, mascaraPerimetro50Nivel[hit] || MASCARA_25);
        }
      }
      renderLienzoCad();
    }
  };

  const manejarPointerMoveCad = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!canvasFloorRef.current || !almacenActivo) return;
    const d = arrastreCadRef.current;
    const isDraggingRect = d?.mode === 'rect' || d?.mode === 'measure';
    const hit = obtenerIndiceDesdePuntero(canvasFloorRef.current, e, isDraggingRect);
    const metrosCad = obtenerCoordsMetrosDesdePuntero(canvasFloorRef.current, e);
    const cols10F = cols10FisicasDeAncho(almacenActivo.width);
    const rows10F = rows10FisicasDeLargo(almacenActivo.length);
    const pt10 = metrosCad
      ? {
          col10: Math.max(0, Math.min(cols10F - 1, Math.floor(metrosCad.xMetros / 0.1 + 1e-9))),
          row10: Math.max(0, Math.min(rows10F - 1, Math.floor(metrosCad.yMetros / 0.1 + 1e-9))),
        }
      : null;

    if (hit !== null) {
      const modoTxt =
        espacioPresionado || modoHerramienta === 'pan'
          ? 'Mano (Desplazar)'
          : modoHerramienta === 'measure'
            ? `Medir (${resolucionCadCm} cm)`
            : modoHerramienta === 'rect'
              ? `Rectángulo (${resolucionCadCm} cm)`
              : `Pincel (${resolucionCadCm} cm)`;
      const coordKey =
        resolucionCadCm === 10 && pt10 ? `10:${pt10.row10}:${pt10.col10}:${modoTxt}` : `${hit}:${modoTxt}`;
      if (ultimaCeldaHoverCadRef.current !== coordKey) {
        ultimaCeldaHoverCadRef.current = coordKey;
        if (resolucionCadCm === 10 && pt10) {
          setEtiquetaCoordenada(
            `X: ${(pt10.col10 * 0.1).toFixed(1)} m · Y: ${(pt10.row10 * 0.1).toFixed(1)} m · ${modoTxt}`,
          );
        } else {
          const r = Math.floor(hit / COLS);
          const c = hit % COLS;
          setEtiquetaCoordenada(`Fila ${r + 1} · Columna ${c + 1} · ${modoTxt}`);
        }
      }
    }

    if (!d) return;

    d.moved = d.moved || Math.abs(e.clientX - d.startX) > 4 || Math.abs(e.clientY - d.startY) > 4;

    if (d.mode === 'pan' && scrollViewportRef.current) {
      camaraCadRef.current?.limpiarAncla();
      scrollViewportRef.current.scrollLeft = d.scrollLeft + (d.startX - e.clientX);
      scrollViewportRef.current.scrollTop = d.scrollTop + (d.startY - e.clientY);
      sincronizarMinimapaCad();
      return;
    }

    const editandoZonaId = grupoEditandoGeometriaId;
    const retirar = Boolean(editandoZonaId && modoEdicionGeometriaCad === 'retirar');

    if (d.mode === 'measure') {
      if (resolucionCadCm === 10 && d.start10 && pt10) {
        if (d.end10 && d.end10.col10 === pt10.col10 && d.end10.row10 === pt10.row10) return;
        d.end10 = pt10;
        const anchoM = (Math.abs(pt10.col10 - d.start10.col10) + 1) * 0.1;
        const largoM = (Math.abs(pt10.row10 - d.start10.row10) + 1) * 0.1;
        setMedicionCad({
          filaInicio: d.start10.row10,
          colInicio: d.start10.col10,
          filaFin: pt10.row10,
          colFin: pt10.col10,
          es10cm: true,
        });
        setEtiquetaCoordenada(
          `Medición CAD 10 cm: (${(Math.min(d.start10.col10, pt10.col10) * 0.1).toFixed(1)}, ${(Math.min(d.start10.row10, pt10.row10) * 0.1).toFixed(1)}) → ${anchoM.toFixed(2)} × ${largoM.toFixed(2)} m · Perím. ${(2 * (anchoM + largoM)).toFixed(2)} m · Sup. ${(anchoM * largoM).toFixed(2)} m²`,
        );
        renderLienzoCad();
        return;
      }
      if (hit !== null && hit !== d.end && d.start !== null) {
        d.end = hit;
        const r0 = Math.floor(d.start / COLS);
        const c0 = d.start % COLS;
        const r1 = Math.floor(hit / COLS);
        const c1 = hit % COLS;
        setMedicionCad({ filaInicio: r0, colInicio: c0, filaFin: r1, colFin: c1, es10cm: false });
        const filas = Math.abs(r1 - r0) + 1;
        const cols = Math.abs(c1 - c0) + 1;
        setEtiquetaCoordenada(
          `Medición CAD: ${(cols * 0.5).toFixed(2)} × ${(filas * 0.5).toFixed(2)} m · Perímetro ${(2 * (cols * 0.5 + filas * 0.5)).toFixed(2)} m · Sup. ${(filas * cols * 0.25).toFixed(2)} m²`,
        );
        renderLienzoCad();
      }
      return;
    }

    if (resolucionCadCm === 10 && pt10) {
      const aplicarMicroEnMap = (c10: number, r10: number, destSub: Map<number, number>, destCells: Set<number>) => {
        if (c10 < 0 || c10 >= cols10F || r10 < 0 || r10 >= rows10F) return;
        const idx50 = Math.floor(r10 / 5) * COLS + Math.floor(c10 / 5);
        const subIdx = (r10 % 5) * 5 + (c10 % 5);
        const bit = 1 << subIdx;
        if (retirar) {
          const occMask = mapaMascaraOcupacionNivel.get(idx50) || 0;
          if ((occMask & bit) !== 0) return;
          const cur = destSub.get(idx50) || 0;
          const next = cur & ~bit;
          if (next > 0) destSub.set(idx50, next);
          else {
            destSub.delete(idx50);
            destCells.delete(idx50);
          }
          return;
        }
        const enPerim =
          mascaraPerimetro50Nivel && idx50 < mascaraPerimetro50Nivel.length
            ? (mascaraPerimetro50Nivel[idx50] & bit) !== 0
            : celdasPermitidasNivel[idx50] === 1;
        if (!enPerim) return;
        const prop = encontrarGrupoParaMicroceldaFE(gruposNivelActual, idx50, subIdx, mascaraPerimetro50Nivel);
        if (prop && prop.id !== editandoZonaId) return;
        const cur = destSub.get(idx50) || 0;
        destSub.set(idx50, (cur | bit) & MASCARA_25);
        destCells.add(idx50);
      };

      if (d.mode === 'rect' && d.start10) {
        if (d.end10 && d.end10.col10 === pt10.col10 && d.end10.row10 === pt10.row10) return;
        d.end10 = pt10;
        const nextSub = new Map(d.baseSub);
        const nextCells = new Set(d.base);
        const minC = Math.min(d.start10.col10, pt10.col10);
        const maxC = Math.max(d.start10.col10, pt10.col10);
        const minR = Math.min(d.start10.row10, pt10.row10);
        const maxR = Math.max(d.start10.row10, pt10.row10);
        for (let r = minR; r <= maxR; r++) {
          for (let c = minC; c <= maxC; c++) {
            aplicarMicroEnMap(c, r, nextSub, nextCells);
          }
        }
        d.previewSub = nextSub;
        d.preview = nextCells;
        renderLienzoCad();
        return;
      }

      if (d.mode === 'brush' && d.prev10) {
        if (d.prev10.col10 === pt10.col10 && d.prev10.row10 === pt10.row10) return;
        const pts = MarcadorSubmetrico10cm.interpolarTrayectoria10cm(
          d.prev10.col10,
          d.prev10.row10,
          pt10.col10,
          pt10.row10,
        );
        for (const p of pts) {
          aplicarMicroEnMap(p.col10, p.row10, d.previewSub, d.preview);
        }
        d.prev10 = pt10;
        d.end10 = pt10;
        renderLienzoCad();
        return;
      }
    }

    if (hit === null || hit === d.end) return;
    d.end = hit;

    if (d.mode === 'rect' && d.start !== null) {
      if (retirar) {
        const next = new Set(d.base);
        const nextSub = new Map(d.baseSub);
        for (const ci of inRect(d.start, hit)) {
          if ((mapaMascaraOcupacionNivel.get(ci) || 0) === 0) {
            next.delete(ci);
            nextSub.delete(ci);
          }
        }
        d.preview = next;
        d.previewSub = nextSub;
      } else {
        const next = new Set(d.base);
        const nextSub = new Map(d.baseSub);
        for (const ci of inRect(d.start, hit)) {
          const prop = mapeoGruposPorCelda[ci];
          if ((!prop || prop.id === editandoZonaId) && celdasPermitidasNivel[ci] === 1) {
            next.add(ci);
            nextSub.set(ci, mascaraPerimetro50Nivel[ci] || MASCARA_25);
          }
        }
        d.preview = next;
        d.previewSub = nextSub;
      }
    } else if (d.mode === 'brush' && d.prevHit !== null) {
      if (retirar) {
        const r0 = Math.floor(d.prevHit / COLS), c0 = d.prevHit % COLS;
        const r1 = Math.floor(hit / COLS), c1 = hit % COLS;
        const steps = Math.max(Math.abs(r1 - r0), Math.abs(c1 - c0));
        for (let k = 0; k <= steps; k++) {
          const r = Math.round(r0 + ((r1 - r0) * k) / Math.max(1, steps));
          const c = Math.round(c0 + ((c1 - c0) * k) / Math.max(1, steps));
          const ci = r * COLS + c;
          if ((mapaMascaraOcupacionNivel.get(ci) || 0) === 0) {
            d.preview.delete(ci);
            d.previewSub.delete(ci);
          }
        }
      } else {
        const nuevo = trazarLineaPincel(d.prevHit, hit, d.preview);
        d.preview = nuevo;
        for (const ci of nuevo) {
          if (!d.previewSub.has(ci)) d.previewSub.set(ci, mascaraPerimetro50Nivel[ci] || MASCARA_25);
        }
      }
      d.prevHit = hit;
    }
    renderLienzoCad();
  };

  const manejarPointerUpCad = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const d = arrastreCadRef.current;
    if (!d || !canvasFloorRef.current || !almacenActivo) return;
    try {
      canvasFloorRef.current.releasePointerCapture(e.pointerId);
    } catch { }
    const hit = obtenerIndiceDesdePuntero(canvasFloorRef.current, e, d.mode === 'rect' || d.mode === 'measure');
    const metrosCad = obtenerCoordsMetrosDesdePuntero(canvasFloorRef.current, e);
    arrastreCadRef.current = null;

    if (d.mode === 'pan' || d.mode === 'measure') {
      renderLienzoCad();
      return;
    }

    if (!grupoEditandoGeometriaId && !d.moved && hit !== null && celdasPermitidasNivel[hit] === 1) {
      let g: GrupoCadV05 | null = null;
      if (metrosCad) {
        const c10 = Math.floor(metrosCad.xMetros / 0.1 + 1e-9);
        const r10 = Math.floor(metrosCad.yMetros / 0.1 + 1e-9);
        const subIdx = (r10 % 5) * 5 + (c10 % 5);
        g = encontrarGrupoParaMicroceldaFE(gruposNivelActual, hit, subIdx, mascaraPerimetro50Nivel);
      }
      if (!g) g = mapeoGruposPorCelda[hit] || null;
      if (g) {
        if (capasOcultas.has(g.id)) {
          showToast('La capa está oculta. Activa su visibilidad para seleccionarla.');
          return;
        }
        setGrupoActivoId(g.id);
        setCeldasSeleccionadasCad(new Set());
        setSubceldasSeleccionadasCad(new Map());
        renderLienzoCad();
        return;
      }
    }

    setCeldasSeleccionadasCad(d.preview);
    setSubceldasSeleccionadasCad(d.previewSub);
    renderLienzoCad();
  };

  // Atajos de teclado en Diseñador CAD y API de Testing (HAL-065)
  useEffect(() => {
    if (typeof window !== 'undefined') {
      (window as any).__m03 = {
        seleccionarCeldasCad: (celdas: number[]) => {
          setCeldasSeleccionadasCad(new Set(celdas));
          setGrupoActivoId(null);
          renderLienzoCad();
        },
        seleccionarCeldasOp: (celdas: number[]) => {
          const s = new Set(celdas);
          setCeldasSeleccionadasOp(s);
          if (celdas.length > 0) {
            const firstCell = celdas[0];
            const area = mapeoGruposPorCelda[firstCell];
            if (area) {
              setZonaSeleccionadaId(area.id);
            }
          }
          renderLienzoOperativo();
        },
        getCeldasCad: () => Array.from(celdasSeleccionadasCad),
        getCeldasOp: () => Array.from(celdasSeleccionadasOp),
        enfocarZona: (id: string, opts?: any) => enfocarZona(id, opts),
        enfocarZonaOp: (id: string, opts?: any) => enfocarZonaOperativa(id, opts),
        getZoomCad: () => zoomCad,
        getZoomOp: () => zoomOp,
        getModoEnfoque: () => modoEnfoqueCad,
        getModoEnfoqueOp: () => modoEnfoqueOp,
        getPanelesColapsados: () => ({ izq: panelIzquierdoColapsado, der: panelDerechoColapsado }),
        getPanelRegistroColapsado: () => panelRegistroOpColapsado,
        getGruposCad: () => gruposNivelActual,
        getGruposOp: () => gruposNivelActual,
        getTelemetriaV11: () => motorV11Ref.current?.getTelemetry() ?? null,
      };
    }
  }, [
    celdasSeleccionadasCad,
    celdasSeleccionadasOp,
    mapeoGruposPorCelda,
    renderLienzoCad,
    renderLienzoOperativo,
    enfocarZona,
    enfocarZonaOperativa,
    zoomCad,
    zoomOp,
    modoEnfoqueCad,
    modoEnfoqueOp,
    panelIzquierdoColapsado,
    panelDerechoColapsado,
    panelRegistroOpColapsado,
    gruposNivelActual,
  ]);

  // Deshacer / Rehacer CAD
  const guardarHistorialCad = useCallback(() => {
    const snap = JSON.stringify(gruposPorPiso);
    setHistorialCad((prev) => [...prev.slice(-30), snap]);
    setFuturoCad([]);
  }, [gruposPorPiso]);

  const deshacerCad = () => {
    if (historialCad.length === 0) {
      showToast('No hay cambios anteriores para deshacer.');
      return;
    }
    const anterior = historialCad[historialCad.length - 1];
    setFuturoCad((prev) => [JSON.stringify(gruposPorPiso), ...prev]);
    setHistorialCad((prev) => prev.slice(0, -1));
    setGruposPorPiso(JSON.parse(anterior));
    setCeldasSeleccionadasCad(new Set());
    setGrupoActivoId(null);
    showToast('Último cambio deshecho.');
  };

  const rehacerCad = () => {
    if (futuroCad.length === 0) {
      showToast('No hay cambios para rehacer.');
      return;
    }
    const siguiente = futuroCad[0];
    setHistorialCad((prev) => [...prev, JSON.stringify(gruposPorPiso)]);
    setFuturoCad((prev) => prev.slice(1));
    setGruposPorPiso(JSON.parse(siguiente));
    setCeldasSeleccionadasCad(new Set());
    setGrupoActivoId(null);
    showToast('Cambio restaurado.');
  };

  useEffect(() => {
    if (tabActiva !== 'cad') return;
    const manejarTecladoCad = (e: KeyboardEvent) => {
      if (
        modalAlmacenAbierto ||
        modalPisoAbierto ||
        modalGrupoAbierto ||
        modalSalidaAbierto ||
        modalTrasladoAbierto
      ) {
        return;
      }
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.key === 'Escape') {
        setCeldasSeleccionadasCad(new Set());
        setSubceldasSeleccionadasCad(new Map());
        setMedicionCad(null);
        setGrupoActivoId(null);
        setGrupoEditandoGeometriaId(null);
        arrastreCadRef.current = null;
        renderLienzoCad();
      } else if (e.key === 'z' && (e.ctrlKey || e.metaKey) && !e.shiftKey) {
        e.preventDefault();
        deshacerCad();
      } else if (
        (e.key === 'y' && (e.ctrlKey || e.metaKey)) ||
        (e.key === 'z' && (e.ctrlKey || e.metaKey) && e.shiftKey)
      ) {
        e.preventDefault();
        rehacerCad();
      }
    };

    window.addEventListener('keydown', manejarTecladoCad);
    return () => window.removeEventListener('keydown', manejarTecladoCad);
  }, [
    tabActiva,
    modalAlmacenAbierto,
    modalPisoAbierto,
    modalGrupoAbierto,
    modalSalidaAbierto,
    modalTrasladoAbierto,
    deshacerCad,
    rehacerCad,
    renderLienzoCad,
  ]);

  // Guardar plano en PostgreSQL
  const guardarPlanoEnApi = async () => {
    if (!almacenActivoId || guardandoGrupoRef.current) return;
    guardandoGrupoRef.current = true;
    setEstadoGuardado('guardando');
    setMensajeErrorGuardado(null);
    try {
      await ClienteApi.put(`/almacenes/${almacenActivoId}/cuadrantes`, {
        datosMalla: { groups: gruposPorPiso },
      });
      setEstadoGuardado('guardado');
      setSnapshotGrupos(JSON.stringify(gruposPorPiso));
      recargarMetricasEspaciales(almacenActivoId);
      showToast('Plano guardado exitosamente en el servidor.', 'success');
    } catch (err: any) {
      setEstadoGuardado('error');
      setMensajeErrorGuardado(err.message || 'Error guardando plano en el servidor');
      showToast(err.message || 'Error al guardar el plano.', 'error');
    } finally {
      guardandoGrupoRef.current = false;
    }
  };

  // ============================================================================
  // OPERACIONES TRANSACCIONALES — REGISTRO DE MERCANCÍA (PESTAÑA 1)
  // ============================================================================

  const manejarSubmitIngreso = async (e: React.FormEvent) => {
    e.preventDefault();
    if (guardandoIngresoRef.current) return;
    if (!almacenActivoId || !almacenActivo) {
      showToast('Selecciona un almacén activo.', 'error');
      return;
    }
    const geo10 =
      motorV11Ref.current?.geometria || new MotorGeometria10cm(almacenActivo.width, almacenActivo.length);
    const payloadMicro10 = marcador10Ref.current.construirPayloadCuadrantes(
      clavePisoMarcado10,
      geo10,
      labels,
    );
    const zonaMicro10Id = marcador10Ref.current.obtenerZonaPiso(clavePisoMarcado10);
    const usandoMicro10 = payloadMicro10.length > 0;

    if (celdasSeleccionadasOp.size === 0 && !usandoMicro10) {
      showToast('Selecciona al menos un cuadrante libre o bloque 10 cm en una zona de estiba.', 'error');
      return;
    }
    if (!formIngreso.trim()) {
      showToast('Ingresa el N.º de ingreso.', 'error');
      return;
    }
    if (!formProducto.trim() || !formCliente.trim()) {
      showToast('Indica producto y cliente.', 'error');
      return;
    }

    const cantidadNum = Number(formCantidad);
    if (!Number.isFinite(cantidadNum) || cantidadNum <= 0) {
      showToast('Indica una cantidad positiva.', 'error');
      return;
    }

    guardandoIngresoRef.current = true;
    setEstadoGuardado('guardando');
    setMensajeErrorGuardado(null);
    setEstadoRegTipo('neutral');
    setEstadoRegTexto('Guardando ingreso de mercancía de forma transaccional...');

    const celdasPayload = usandoMicro10
      ? payloadMicro10
      : [...celdasSeleccionadasOp].map((ci) => {
        const r = Math.floor(ci / COLS);
        const c = ci % COLS;
        return {
          fila: r,
          columna: c,
          codigo: labels(ci),
          mascaraSubceldas: MASCARA_COMPLETA_25,
          resolucionCm: 50,
        };
      });

    const zonaFinalId = zonaSeleccionadaId || zonaMicro10Id || null;
    const microTotalSeleccionado = celdasPayload.reduce(
      (acc, c: any) => acc + contarBits25(c.mascaraSubceldas ?? MASCARA_COMPLETA_25),
      0,
    );
    const areaTotalM2 = (microTotalSeleccionado * 0.01).toFixed(2);

    const esUuid = (val: any) =>
      typeof val === 'string' &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(val);

    const floorObj = almacenActivo?.floors.find(
      (f) => String(f.id) === String(nivelActivo) || String(f.pisoNumero) === String(nivelActivo),
    );
    const nivelEdificioIdFinal = floorObj?.id || (esUuid(nivelActivo) ? nivelActivo : undefined);
    const pisoNumeroFinal = floorObj?.pisoNumero
      ? Number(floorObj.pisoNumero)
      : (!isNaN(Number(nivelActivo)) ? Number(nivelActivo) : 1);

    const payload: any = {
      almacenId: almacenActivoId,
      pisoNumero: pisoNumeroFinal,
      cuadrantes: celdasPayload,
      producto: formProducto.trim(),
      cantidad: cantidadNum,
      unidad: formUnidad || 'BULTOS',
      cliente: formCliente.trim(),
      numeroIngreso: formIngreso.trim(),
      claveIdempotencia: idempotenciaActiva,
    };

    if (nivelEdificioIdFinal) {
      payload.nivelEdificioId = nivelEdificioIdFinal;
    }
    if (formManifiesto.trim()) {
      payload.numeroManifiesto = formManifiesto.trim();
    }
    if (expedienteSeleccionado?.id && esUuid(expedienteSeleccionado.id)) {
      payload.expedienteDocumentalId = expedienteSeleccionado.id;
    }
    if (zonaFinalId && esUuid(zonaFinalId)) {
      payload.zonaId = zonaFinalId;
    }

    try {
      const res = await ClienteApi.post<any>('/inventario/ingresos-deposito', payload);

      const floorObj = almacenActivo.floors.find(
        (f) => String(f.id) === String(nivelActivo) || String(f.pisoNumero) === String(nivelActivo),
      );
      const pisoNum = floorObj ? Number(floorObj.pisoNumero) : (!isNaN(Number(nivelActivo)) ? Number(nivelActivo) : 1);
      const nivelEdificioId = floorObj?.id || res.nivelEdificioId;

      const nuevoIngreso: IngresoDepositoV05 = {
        id: res.movimientoId || res.id,
        movimientoId: res.movimientoId || res.id,
        number: formIngreso.trim(),
        manifest: formManifiesto.trim() || '—',
        client: formCliente.trim(),
        product: formProducto.trim(),
        qty: cantidadNum,
        saldoDisponible: cantidadNum,
        unit: formUnidad,
        level: String(pisoNum),
        pisoNumero: pisoNum,
        nivelEdificioId: nivelEdificioId ? String(nivelEdificioId) : undefined,
        almacenId: almacenActivo.id,
        zoneId: zonaFinalId || undefined,
        cells: usandoMicro10
          ? celdasPayload.map((c: any) => Number(c.fila) * COLS + Number(c.columna))
          : [...celdasSeleccionadasOp],
        cuadrantesDetalle: celdasPayload,
        microceldasActivas: microTotalSeleccionado,
        superficieOcupadaM2: Number(areaTotalM2),
        ref: formDoc.trim(),
        expedienteDocumentalId: expedienteSeleccionado?.id,
        expedienteId: expedienteSeleccionado?.id,
        date: formatDateLima(),
        user: res.usuarioNombre || 'Administrador',
        demo: false,
      };

      setIngresos((prev) => [nuevoIngreso, ...prev]);
      setEstadoGuardado('guardado');
      setEstadoRegTipo('ok');
      setEstadoRegTexto(
        usandoMicro10
          ? `✓ Ingreso ${formIngreso.trim()} guardado en 10 cm (${cantidadNum} ${formUnidad}; ${microTotalSeleccionado} microceldas = ${areaTotalM2} m² en ${almacenActivo.name}).`
          : `✓ Ingreso ${formIngreso.trim()} guardado exitosamente (${cantidadNum} ${formUnidad}; ${celdasPayload.length} cuadrantes = ${areaTotalM2} m² en ${almacenActivo.name}).`,
      );
      showToast(`Ingreso ${formIngreso.trim()} registrado en PostgreSQL.`, 'success');

      // Limpiar formulario y selección
      limpiarSeleccionOp();
      setFormIngreso('');
      setFormManifiesto('');
      setFormProducto('');
      setExpedienteSeleccionado(null);
      setFormDoc('');
      setIdempotenciaActiva(generarUuidV4());
      if (searchParams?.get('modo') === 'asignar') {
        router.replace(almacenActivoId ? `/inventario-deposito?almacenId=${encodeURIComponent(almacenActivoId)}` : '/inventario-deposito');
      }
      if (almacenActivoId) cargarDatosAlmacenActivo(almacenActivoId);
      recargarMetricasEspaciales(almacenActivoId);
    } catch (err: any) {
      console.error('Error registrando ingreso:', err);
      setEstadoGuardado('error');
      setMensajeErrorGuardado(err.message || 'Error en el servidor');
      setEstadoRegTipo('error');
      setEstadoRegTexto(`Error al registrar ingreso: ${err.message || 'Fallo transaccional'}`);
      showToast('Error al registrar ingreso.', 'error');
    } finally {
      guardandoIngresoRef.current = false;
    }
  };

  // Acción "Ubicar en plano" desde la Pestaña 2 (W-07)
  const ubicarIngresoEnPlano = (e: IngresoDepositoV05) => {
    enfocarIngresoGps(e, true);
  };

  // Acción "Ver en Archivo Documental (M06)" -> abre directamente la ficha completa del expediente asociado
  const navegarAFichaExpedienteM06 = (inf: IngresoDepositoV05) => {
    const expId = inf.expedienteDocumentalId || inf.expedienteId;
    const uuidValido =
      typeof expId === 'string' &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(expId.trim());
    if (!expId || !uuidValido) {
      const msg = `El ingreso ${inf.number} no tiene un expediente documental vinculado en M06. Asocia un expediente antes de consultar su ficha documental.`;
      showToast(msg, 'error');
      setEstadoRegTipo('error');
      setEstadoRegTexto(msg);
      return;
    }
    const params = new URLSearchParams({
      expedienteId: String(expId).trim(),
      accion: 'consultar',
    });
    if (inf.movimientoId || inf.id) {
      params.set('movimientoId', String(inf.movimientoId || inf.id));
    }
    if (inf.number) {
      params.set('ingreso', String(inf.number));
    }
    if (typeof window !== 'undefined') {
      try {
        window.sessionStorage.setItem(
          'sgo_pending_toast',
          JSON.stringify({
            ruta: '/archivo-documental',
            tipo: 'info',
            mensaje: `Abriendo ficha documental del ingreso ${inf.number} en M06.`,
          }),
        );
      } catch {
        // Ignorar errores de sessionStorage
      }
    }
    router.push(`/archivo-documental?${params.toString()}`);
  };

  // ============================================================================
  // GESTIÓN DE ALMACENES Y MODAL DE ALMACÉN
  // ============================================================================

  const renderPrevisualizacionAlmacenModal = useCallback(() => {
    const canvas = canvasPreviewRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#f8fbff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const almAncho = parseFloat(almAnchoStr);
    const almLargo = parseFloat(almLargoStr);
    if (!Number.isFinite(almAncho) || !Number.isFinite(almLargo) || almAncho <= 0 || almLargo <= 0) {
      return;
    }

    const p = 15;
    const sz = Math.min((canvas.width - 2 * p) / (almAncho / METERS), (canvas.height - 2 * p) / (almLargo / METERS));
    const paramsForma: ParametrosFormaM03 = {
      brazoAnchoM: parseFloat(almBrazoAnchoStr) > 0 ? parseFloat(almBrazoAnchoStr) : undefined,
      brazoLargoM: parseFloat(almBrazoLargoStr) > 0 ? parseFloat(almBrazoLargoStr) : undefined,
      cabezaLargoM: parseFloat(almCabezaLargoStr) > 0 ? parseFloat(almCabezaLargoStr) : undefined,
      troncoAnchoM: parseFloat(almTroncoAnchoStr) > 0 ? parseFloat(almTroncoAnchoStr) : undefined,
      baseInferiorM: parseFloat(almBaseInfStr) > 0 ? parseFloat(almBaseInfStr) : undefined,
    };
    const verticesParseados = almVerticesRaw
      ? almVerticesRaw
          .split(';')
          .map((pair) => pair.trim().split(',').map(Number))
          .filter(([x, y]) => Number.isFinite(x) && Number.isFinite(y))
          .map(([x, y]) => ({ x, y }))
      : [];

    const wTemp: AlmacenV05 = {
      id: 'preview',
      code: almCodigo || 'TEMP',
      name: almNombre || 'TEMP',
      width: almAncho,
      length: almLargo,
      shape: almForma,
      shapeLabel: CODES_FORMA[almForma],
      vertices: almForma === 'poligono_libre' ? verticesParseados : [],
      parametrosForma: paramsForma,
      floors: [],
    };

    const points = geo.polygon(wTemp);
    if (points.length < 3) return;

    // Relleno exacto del polígono y retícula de referencia de 0.50 m recortada al perímetro real
    ctx.save();
    ctx.beginPath();
    points.forEach(([x, y], i) => {
      const px = p + (x * sz) / METERS;
      const py = p + (y * sz) / METERS;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.fillStyle = '#dbe7ff';
    ctx.fill();
    ctx.clip();

    const cols = cols50DeAncho(almAncho);
    const rows = rows50DeLargo(almLargo);
    ctx.strokeStyle = 'rgba(37, 99, 235, 0.22)';
    ctx.lineWidth = 0.7;
    if (sz >= 3) {
      for (let c = 0; c <= cols; c++) {
        const px = p + c * sz;
        ctx.beginPath();
        ctx.moveTo(px, p);
        ctx.lineTo(px, p + (almLargo * sz) / METERS);
        ctx.stroke();
      }
      for (let r = 0; r <= rows; r++) {
        const py = p + r * sz;
        ctx.beginPath();
        ctx.moveTo(p, py);
        ctx.lineTo(p + (almAncho * sz) / METERS, py);
        ctx.stroke();
      }
    }
    ctx.restore();

    // Contorno exacto
    ctx.strokeStyle = '#182c48';
    ctx.lineWidth = 2.8;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    points.forEach(([x, y], i) => {
      const px = p + (x * sz) / METERS;
      const py = p + (y * sz) / METERS;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.stroke();
  }, [
    almAnchoStr,
    almLargoStr,
    almForma,
    almVerticesRaw,
    almCodigo,
    almNombre,
    almBrazoAnchoStr,
    almBrazoLargoStr,
    almCabezaLargoStr,
    almTroncoAnchoStr,
    almBaseInfStr,
  ]);

  useEffect(() => {
    if (modalAlmacenAbierto) {
      renderPrevisualizacionAlmacenModal();
    }
  }, [modalAlmacenAbierto, renderPrevisualizacionAlmacenModal]);

  const abrirModalCrearAlmacen = () => {
    setModoEdicionAlmacen(false);
    setAlmacenEditandoId(null);
    setAlmNombre('');
    setAlmCodigo('');
    setAlmDireccion('');
    setAlmForma('rectangular');
    setAlmAnchoStr('20');
    setAlmLargoStr('13');
    setAlmAlturaStr('6');
    setAlmPisosStr('1');
    setAlmBrazoAnchoStr('');
    setAlmBrazoLargoStr('');
    setAlmCabezaLargoStr('');
    setAlmTroncoAnchoStr('');
    setAlmBaseInfStr('');
    setAlmVerticesRaw('');
    setAlmErrorValidacion(null);
    setModalAlmacenAbierto(true);
  };

  const abrirModalEditarAlmacen = async (almacenIdOverride?: string) => {
    const idTarget = typeof almacenIdOverride === 'string' ? almacenIdOverride : almacenActivo?.id;
    if (!idTarget) return;
    let obj: any = almacenes.find((a) => a.id === idTarget);
    if (!obj) {
      try {
        const det = await ClienteApi.get<any>(`/almacenes/${idTarget}`);
        obj = {
          id: det.id,
          code: det.codigo,
          name: det.nombre,
          direccion: det.direccion || '',
          width: Number(det.anchoMetros),
          length: Number(det.largoMetros),
          alturaMetros: Number(det.alturaMetros || 6),
          shape: det.forma === 'poligono' ? 'poligono_libre' : (det.forma || 'rectangular'),
          floors: Array.isArray(det.pisos) ? det.pisos : [],
          cantidadPisos: Number(det.cantidadPisos || det.pisos?.length || 1),
          vertices: Array.isArray(det.vertices) ? det.vertices : [],
        };
      } catch (err: any) {
        showToast(err?.message || 'No se pudo cargar el almacén.', 'error');
        return;
      }
    }
    setModoEdicionAlmacen(true);
    setAlmacenEditandoId(obj.id);
    setAlmNombre(obj.name || '');
    setAlmCodigo(obj.code || '');
    setAlmDireccion(obj.direccion || '');
    setAlmForma((obj.shape === 'poligono' ? 'poligono_libre' : obj.shape) || 'rectangular');
    setAlmAnchoStr(String(obj.width));
    setAlmLargoStr(String(obj.length));
    setAlmAlturaStr(String(obj.alturaMetros ?? 6));
    setAlmPisosStr(String(obj.floors?.length || obj.cantidadPisos || 1));
    setAlmBrazoAnchoStr('');
    setAlmBrazoLargoStr('');
    setAlmCabezaLargoStr('');
    setAlmTroncoAnchoStr('');
    setAlmBaseInfStr('');
    setAlmVerticesRaw(
      Array.isArray(obj.vertices) && obj.vertices.length >= 3
        ? obj.vertices.map((v: any) => `${v.x},${v.y}`).join('; ')
        : '',
    );
    setAlmErrorValidacion(null);
    setModalAlmacenAbierto(true);
  };

  const guardarAlmacen = async (e: React.FormEvent) => {
    e.preventDefault();
    if (guardandoAlmacenRef.current) return;
    setAlmErrorValidacion(null);

    const code = almCodigo.trim().toUpperCase();
    const name = almNombre.trim();
    if (!name) {
      const msg = 'Debes ingresar el nombre del almacén.';
      setAlmErrorValidacion(msg);
      showToast(msg, 'error');
      return;
    }

    const anchoVal = parseFloat(almAnchoStr);
    const largoVal = parseFloat(almLargoStr);
    if (!Number.isFinite(anchoVal) || !Number.isFinite(largoVal) || anchoVal < 1 || largoVal < 1 || anchoVal > 150 || largoVal > 150) {
      const msg = 'Las dimensiones del almacén deben ser valores numéricos entre 1 y 150 metros (precisión 0,1 m).';
      setAlmErrorValidacion(msg);
      showToast(msg, 'error');
      return;
    }

    const alturaVal = parseFloat(almAlturaStr);
    if (!Number.isFinite(alturaVal) || alturaVal < 1.5 || alturaVal > 30) {
      const msg = 'La altura libre debe estar entre 1,5 y 30 metros.';
      setAlmErrorValidacion(msg);
      showToast(msg, 'error');
      return;
    }

    const pisosVal = Number(almPisosStr);
    if (!Number.isInteger(pisosVal) || pisosVal < 1 || pisosVal > 10) {
      const msg = 'La cantidad de pisos debe ser un número entero entre 1 y 10.';
      setAlmErrorValidacion(msg);
      showToast(msg, 'error');
      return;
    }

    const parametrosForma: ParametrosFormaM03 = {};
    if (almForma === 'forma_l') {
      if (almBrazoAnchoStr.trim()) {
        const bw = parseFloat(almBrazoAnchoStr);
        if (!Number.isFinite(bw) || bw <= 0 || bw >= anchoVal) {
          setAlmErrorValidacion('El ancho del brazo de la L debe ser mayor a 0 y menor al ancho total.');
          return;
        }
        parametrosForma.brazoAnchoM = bw;
      }
      if (almBrazoLargoStr.trim()) {
        const bl = parseFloat(almBrazoLargoStr);
        if (!Number.isFinite(bl) || bl <= 0 || bl >= largoVal) {
          setAlmErrorValidacion('El largo del recorte de la L debe ser mayor a 0 y menor al largo total.');
          return;
        }
        parametrosForma.brazoLargoM = bl;
      }
    } else if (almForma === 'forma_t') {
      if (almCabezaLargoStr.trim()) {
        const hl = parseFloat(almCabezaLargoStr);
        if (!Number.isFinite(hl) || hl <= 0 || hl >= largoVal) {
          setAlmErrorValidacion('El largo de la cabeza de la T debe ser mayor a 0 y menor al largo total.');
          return;
        }
        parametrosForma.cabezaLargoM = hl;
      }
      if (almTroncoAnchoStr.trim()) {
        const tw = parseFloat(almTroncoAnchoStr);
        if (!Number.isFinite(tw) || tw <= 0 || tw >= anchoVal) {
          setAlmErrorValidacion('El ancho del tronco de la T debe ser mayor a 0 y menor al ancho total.');
          return;
        }
        parametrosForma.troncoAnchoM = tw;
      }
    } else if (almForma === 'trapecio') {
      if (almBaseInfStr.trim()) {
        const bi = parseFloat(almBaseInfStr);
        if (!Number.isFinite(bi) || bi <= 0 || bi > anchoVal) {
          setAlmErrorValidacion('La base inferior del trapecio debe ser mayor a 0 y menor o igual al ancho.');
          return;
        }
        parametrosForma.baseInferiorM = bi;
      }
    }

    let verticesPayload: Punto2DM03[] | undefined;
    if (almForma === 'poligono_libre') {
      const parsed = almVerticesRaw
        .split(';')
        .map((pair) => pair.trim())
        .filter(Boolean)
        .map((pair) => {
          const parts = pair.split(',').map((s) => Number(s.trim()));
          return { x: parts[0], y: parts[1] };
        });
      const valPoly = validarPoligonoSimpleFE(parsed, anchoVal, largoVal, 0.1);
      if (!valPoly.valido) {
        const msg = valPoly.error || 'Los vértices del perímetro personalizado son inválidos.';
        setAlmErrorValidacion(msg);
        showToast(msg, 'error');
        return;
      }
      verticesPayload = valPoly.vertices;
    } else {
      verticesPayload = construirPoligonoFormaFE(almForma, anchoVal, largoVal, undefined, parametrosForma);
    }

    guardandoAlmacenRef.current = true;
    setGuardandoAlmacen(true);
    try {
      const formaApi = almForma === 'poligono_libre' ? 'poligono' : almForma;
      const bodyBase: any = {
        nombre: name,
        direccion: almDireccion.trim() || undefined,
        forma: formaApi,
        anchoMetros: anchoVal,
        largoMetros: largoVal,
        alturaMetros: alturaVal,
        cantidadPisos: pisosVal,
        vertices: verticesPayload,
        ...(Object.keys(parametrosForma).length > 0 ? { parametrosForma } : {}),
      };
      if (modoEdicionAlmacen && (almacenEditandoId || almacenActivo)) {
        const targetId = almacenEditandoId || almacenActivo!.id;
        await ClienteApi.put(`/almacenes/${targetId}`, bodyBase);
        showToast('Almacén actualizado exitosamente.', 'success');
        setModalAlmacenAbierto(false);
        await cargarAlmacenes(targetId);
        if (targetId === almacenActivoIdRef.current) {
          await cargarDatosAlmacenActivo(targetId);
          recargarMetricasEspaciales(targetId);
        }
      } else {
        const res = await ClienteApi.post<any>('/almacenes', {
          ...(code ? { codigo: code } : {}),
          ...bodyBase,
        });
        showToast(`Almacén ${res.codigo || ''} creado exitosamente.`, 'success');
        setModalAlmacenAbierto(false);
        ultimoAlmacenAutoFitRef.current = '';
        await cargarAlmacenes(res.id);
        setNivelActivo(res.pisos?.[0]?.id ? String(res.pisos[0].id) : '1');
        setCeldasSeleccionadasOp(new Set());
        setCeldasSeleccionadasCad(new Set());
        setSubceldasSeleccionadasCad(new Map());
        setTimeout(() => {
          calcularAjusteVistaOperativa(true);
          calcularAjusteVistaCad(true);
        }, 120);
      }
    } catch (err: any) {
      const msg = err.message || 'Error guardando almacén';
      setAlmErrorValidacion(msg);
      showToast(msg, 'error');
    } finally {
      guardandoAlmacenRef.current = false;
      setGuardandoAlmacen(false);
    }
  };

  // ============================================================================
  // GESTIÓN DE PISOS (MODAL PISO)
  // ============================================================================

  const pisoActivoObj = useMemo(() => {
    if (!almacenActivo) return null;
    return (
      almacenActivo.floors.find(
        (f) => String(f.id) === String(nivelActivo) || String(f.pisoNumero) === String(nivelActivo),
      ) || null
    );
  }, [almacenActivo, nivelActivo]);

  const abrirModalCrearPiso = () => {
    if (!almacenActivo) return;
    if (almacenActivo.floors.length >= 10) {
      showToast('Máximo 10 pisos permitidos.', 'error');
      return;
    }
    const maxNum = almacenActivo.floors.reduce((m, f) => Math.max(m, Number(f.pisoNumero || 1)), 0);
    setModoEdicionPiso(false);
    setPisoNombre(`Piso ${maxNum + 1}`);
    setPisoInsetStr('0');
    setPisoAlturaStr('3');
    setPisoError(null);
    setModalPisoAbierto(true);
  };

  const abrirModalGestionarPiso = () => {
    if (!almacenActivo) return;
    const p = pisoActivoObj;
    setModoEdicionPiso(true);
    setPisoNombre(p?.name || `Piso ${p?.pisoNumero || 1}`);
    setPisoInsetStr(String(p?.inset ?? 0));
    setPisoAlturaStr(String(p?.height ?? 3));
    setPisoError(null);
    setModalPisoAbierto(true);
  };

  const guardarPiso = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!almacenActivo || guardandoPisoRef.current) return;
    setPisoError(null);

    const name = pisoNombre.trim();
    if (!name) {
      const msg = 'Indica un nombre válido para el piso.';
      setPisoError(msg);
      showToast(msg, 'error');
      return;
    }
    const insetVal = parseFloat(pisoInsetStr);
    const alturaVal = parseFloat(pisoAlturaStr);
    if (!Number.isFinite(insetVal) || insetVal < 0 || insetVal > 20) {
      setPisoError('El retiro perimétrico debe estar entre 0 y 20 metros (paso 0,1 m).');
      return;
    }
    if (!Number.isFinite(alturaVal) || alturaVal < 1.5 || alturaVal > 30) {
      setPisoError('La altura libre debe estar entre 1,5 y 30 metros (paso 0,1 m).');
      return;
    }

    guardandoPisoRef.current = true;
    setGuardandoPiso(true);
    try {
      if (modoEdicionPiso) {
        const floorObj = pisoActivoObj;
        const pisoIdParam = floorObj?.id || nivelActivo;
        const esPlantaBaja = Number(floorObj?.pisoNumero || 1) === 1;
        await ClienteApi.put(`/almacenes/${almacenActivo.id}/pisos/${pisoIdParam}`, {
          nombre: name,
          retiroMetros: esPlantaBaja ? 0 : insetVal,
          alturaMetros: alturaVal,
        });
        showToast('Piso actualizado.', 'success');
      } else {
        if (almacenActivo.floors.length >= 10) {
          setPisoError('Máximo 10 pisos permitidos.');
          return;
        }
        const maxNum = almacenActivo.floors.reduce((m, f) => Math.max(m, Number(f.pisoNumero || 1)), 0);
        const res = await ClienteApi.post<any>(`/almacenes/${almacenActivo.id}/pisos`, {
          nombre: name,
          pisoNumero: maxNum + 1,
          retiroMetros: insetVal,
          alturaMetros: alturaVal,
        });
        showToast('Piso creado.', 'success');
        setNivelActivo(String(res.id || res.pisoNumero || maxNum + 1));
      }
      setModalPisoAbierto(false);
      await cargarAlmacenes(almacenActivo.id);
      await cargarDatosAlmacenActivo(almacenActivo.id);
    } catch (err: any) {
      const msg = err.message || 'Error guardando piso';
      setPisoError(msg);
      showToast(msg, 'error');
    } finally {
      guardandoPisoRef.current = false;
      setGuardandoPiso(false);
    }
  };

  const eliminarPisoActivo = async () => {
    if (!almacenActivo || !pisoActivoObj || guardandoPisoRef.current) return;
    if (almacenActivo.floors.length <= 1) {
      setPisoError('No se puede eliminar el último piso válido del almacén.');
      return;
    }
    if (!confirm(`¿Eliminar el piso «${pisoActivoObj.name}» (Piso ${pisoActivoObj.pisoNumero})? Solo se permite si no tiene mercancía activa.`)) {
      return;
    }
    guardandoPisoRef.current = true;
    setGuardandoPiso(true);
    setPisoError(null);
    try {
      await ClienteApi.delete(`/almacenes/${almacenActivo.id}/pisos/${pisoActivoObj.id}`);
      const restante = almacenActivo.floors.find((f) => f.id !== pisoActivoObj.id);
      showToast(`Piso ${pisoActivoObj.pisoNumero} eliminado.`, 'success');
      setModalPisoAbierto(false);
      if (restante) setNivelActivo(String(restante.id));
      await cargarAlmacenes(almacenActivo.id);
      await cargarDatosAlmacenActivo(almacenActivo.id);
    } catch (err: any) {
      const msg = err?.message || 'No se pudo eliminar el piso.';
      setPisoError(msg);
      showToast(msg, 'error');
    } finally {
      guardandoPisoRef.current = false;
      setGuardandoPiso(false);
    }
  };

  // ============================================================================
  // DEFINIR FUNCIÓN DEL GRUPO CAD (MODAL GRUPO)
  // ============================================================================

  const abrirModalCrearGrupoCad = (tipoArg?: TipoFuncionCelda | React.MouseEvent) => {
    const tipoPredeterminado = typeof tipoArg === 'string' ? tipoArg : undefined;
    let minR = 0;
    let maxR = Math.min(ROWS - 1, 9);
    let minC = 0;
    let maxC = Math.min(COLS - 1, 9);

    if (celdasSeleccionadasCad.size > 0) {
      const coords = [...celdasSeleccionadasCad].map((ci) => [Math.floor(ci / COLS), ci % COLS]);
      minR = Math.min(...coords.map((x) => x[0]));
      maxR = Math.max(...coords.map((x) => x[0]));
      minC = Math.min(...coords.map((x) => x[1]));
      maxC = Math.max(...coords.map((x) => x[1]));
    } else {
      const nuevasCeldas = new Set<number>();
      for (let r = minR; r <= maxR; r++) {
        for (let c = minC; c <= maxC; c++) {
          const idx = r * COLS + c;
          if (!mapeoGruposPorCelda[idx] && celdasPermitidasNivel[idx] === 1) {
            nuevasCeldas.add(idx);
          }
        }
      }
      setCeldasSeleccionadasCad(nuevasCeldas);
    }
    setGrupoFilaInicio(String(minR + 1));
    setGrupoFilaFin(String(maxR + 1));
    setGrupoColInicio(String(minC + 1));
    setGrupoColFin(String(maxC + 1));
    if (subceldasSeleccionadasCad.size > 0) {
      let minC10 = Infinity, maxC10 = -Infinity, minR10 = Infinity, maxR10 = -Infinity;
      for (const [idx50, mask] of subceldasSeleccionadasCad.entries()) {
        const r50 = Math.floor(idx50 / COLS);
        const c50 = idx50 % COLS;
        for (let sr = 0; sr < 5; sr++) {
          for (let sc = 0; sc < 5; sc++) {
            if ((mask & (1 << (sr * 5 + sc))) === 0) continue;
            const c10 = c50 * 5 + sc;
            const r10 = r50 * 5 + sr;
            if (c10 < minC10) minC10 = c10;
            if (c10 > maxC10) maxC10 = c10;
            if (r10 < minR10) minR10 = r10;
            if (r10 > maxR10) maxR10 = r10;
          }
        }
      }
      if (isFinite(minC10)) {
        setGrupoXInicioGeom(String(redondear(minC10 * 0.1, 2)));
        setGrupoYInicioGeom(String(redondear(minR10 * 0.1, 2)));
        setGrupoAnchoGeom(String(redondear((maxC10 - minC10 + 1) * 0.1, 2)));
        setGrupoLargoGeom(String(redondear((maxR10 - minR10 + 1) * 0.1, 2)));
      } else {
        setGrupoXInicioGeom(String(redondear(minC * METERS, 2)));
        setGrupoYInicioGeom(String(redondear(minR * METERS, 2)));
        setGrupoAnchoGeom(String(redondear((maxC - minC + 1) * METERS, 2)));
        setGrupoLargoGeom(String(redondear((maxR - minR + 1) * METERS, 2)));
      }
    } else {
      setGrupoXInicioGeom(String(redondear(minC * METERS, 2)));
      setGrupoYInicioGeom(String(redondear(minR * METERS, 2)));
      setGrupoAnchoGeom(String(redondear((maxC - minC + 1) * METERS, 2)));
      setGrupoLargoGeom(String(redondear((maxR - minR + 1) * METERS, 2)));
    }
    setModoModalGrupo('create');
    setGrupoNombre(
      (tipoPredeterminado === 'pasillo'
        ? 'Pasillo '
        : tipoPredeterminado === 'rampa'
          ? 'Puerta '
          : tipoPredeterminado === 'maniobra'
            ? 'Maniobra '
            : 'Zona ') + (gruposNivelActual.length + 1),
    );
    setGrupoTipo(tipoPredeterminado || 'estiba');
    setGrupoNotas('');
    setModalGrupoAbierto(true);
  };

  const aplicarRectanguloMetricoModalCad = useCallback(
    (xStr: string, yStr: string, wStr: string, lStr: string) => {
      if (!almacenActivo) return;
      const x = parseFloat(xStr);
      const y = parseFloat(yStr);
      const w = parseFloat(wStr);
      const l = parseFloat(lStr);
      if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(w) || !Number.isFinite(l) || w < 0.1 || l < 0.1) {
        return;
      }
      const res = construirGrupoDesdeRectangulo10cm(x, y, w, l, COLS, ROWS, mascaraPerimetro50Nivel);
      const nextSub = new Map<number, number>();
      const nextCells = new Set<number>();
      for (const idx50 of res.cells) {
        const mask = res.subceldasPorCelda[String(idx50)] ?? MASCARA_25;
        nextCells.add(idx50);
        nextSub.set(idx50, mask);
      }
      setCeldasSeleccionadasCad(nextCells);
      setSubceldasSeleccionadasCad(nextSub);
      if (res.cells.length > 0) {
        const coords = res.cells.map((ci) => [Math.floor(ci / COLS), ci % COLS]);
        setGrupoFilaInicio(String(Math.min(...coords.map((a) => a[0])) + 1));
        setGrupoFilaFin(String(Math.max(...coords.map((a) => a[0])) + 1));
        setGrupoColInicio(String(Math.min(...coords.map((a) => a[1])) + 1));
        setGrupoColFin(String(Math.max(...coords.map((a) => a[1])) + 1));
      }
    },
    [almacenActivo, COLS, ROWS, mascaraPerimetro50Nivel],
  );

  const aplicarRangoCuadrantesModalCad = useCallback(
    (fIniStr: string, fFinStr: string, cIniStr: string, cFinStr: string, actualizarDimsGeom: boolean = true) => {
      if (!almacenActivo) return;
      const r0 = Math.max(0, Math.min(ROWS - 1, (parseInt(fIniStr, 10) || 1) - 1));
      const r1 = Math.max(0, Math.min(ROWS - 1, (parseInt(fFinStr, 10) || 1) - 1));
      const c0 = Math.max(0, Math.min(COLS - 1, (parseInt(cIniStr, 10) || 1) - 1));
      const c1 = Math.max(0, Math.min(COLS - 1, (parseInt(cFinStr, 10) || 1) - 1));
      const minR = Math.min(r0, r1);
      const maxR = Math.max(r0, r1);
      const minC = Math.min(c0, c1);
      const maxC = Math.max(c0, c1);
      const nuevasCeldas = new Set<number>();
      const nuevasSub = new Map<number, number>();
      for (let r = minR; r <= maxR; r++) {
        for (let c = minC; c <= maxC; c++) {
          const idx = r * COLS + c;
          const propietario = mapeoGruposPorCelda[idx];
          const libreOPertenece = !propietario || (modoModalGrupo === 'edit' && propietario.id === grupoActivoId);
          if (libreOPertenece && celdasPermitidasNivel[idx] === 1) {
            nuevasCeldas.add(idx);
            nuevasSub.set(idx, mascaraPerimetro50Nivel[idx] || MASCARA_25);
          }
        }
      }
      if (nuevasCeldas.size > 0) {
        setCeldasSeleccionadasCad(nuevasCeldas);
        setSubceldasSeleccionadasCad(nuevasSub);
        if (actualizarDimsGeom) {
          setGrupoXInicioGeom(String(redondear(minC * METERS, 2)));
          setGrupoYInicioGeom(String(redondear(minR * METERS, 2)));
          setGrupoAnchoGeom(String(redondear((maxC - minC + 1) * METERS, 2)));
          setGrupoLargoGeom(String(redondear((maxR - minR + 1) * METERS, 2)));
        }
      }
    },
    [almacenActivo, ROWS, COLS, celdasPermitidasNivel, mascaraPerimetro50Nivel, mapeoGruposPorCelda, modoModalGrupo, grupoActivoId],
  );

  const abrirModalEditarGrupoCad = () => {
    const g = gruposNivelActual.find((x) => x.id === grupoActivoId);
    if (!g) return;
    const coords = g.cells.map((ci) => [Math.floor(ci / COLS), ci % COLS]);
    const minR = coords.length ? Math.min(...coords.map((x) => x[0])) : 0;
    const maxR = coords.length ? Math.max(...coords.map((x) => x[0])) : 0;
    const minC = coords.length ? Math.min(...coords.map((x) => x[1])) : 0;
    const maxC = coords.length ? Math.max(...coords.map((x) => x[1])) : 0;
    setGrupoFilaInicio(String(minR + 1));
    setGrupoFilaFin(String(maxR + 1));
    setGrupoColInicio(String(minC + 1));
    setGrupoColFin(String(maxC + 1));
    setGrupoXInicioGeom(String(g.xInicioM ?? redondear(minC * METERS, 2)));
    setGrupoYInicioGeom(String(g.yInicioM ?? redondear(minR * METERS, 2)));
    setGrupoAnchoGeom(
      g.anchoGeometricoM !== undefined
        ? String(g.anchoGeometricoM)
        : String(Number(((maxC - minC + 1) * METERS).toFixed(2))),
    );
    setGrupoLargoGeom(
      g.largoGeometricoM !== undefined
        ? String(g.largoGeometricoM)
        : String(Number(((maxR - minR + 1) * METERS).toFixed(2))),
    );
    const subMap = new Map<number, number>();
    for (const c of g.cells) subMap.set(c, obtenerMascaraGrupoEnCelda50(g, c));
    setSubceldasSeleccionadasCad(subMap);
    setCeldasSeleccionadasCad(new Set(g.cells));
    setModoModalGrupo('edit');
    setGrupoNombre(g.name);
    setGrupoTipo(g.type);
    setGrupoNotas(g.notes || '');
    setModalGrupoAbierto(true);
  };

  const guardarGrupoCad = (e: React.FormEvent) => {
    e.preventDefault();
    if (guardandoGrupoRef.current) return;
    const name = grupoNombre.trim();
    if (!name) {
      showToast('Indica un nombre válido.', 'error');
      return;
    }

    const estadoPrevio = gruposPorPiso;
    const grupoPrevio = modoModalGrupo === 'edit' ? gruposNivelActual.find((x) => x.id === grupoActivoId) : undefined;

    // Construir mapa final de celdas + subceldas a precisión 10 cm
    const subFinal: Record<string, number> = {};
    let celdasBase: number[] = [];

    if (subceldasSeleccionadasCad.size > 0) {
      for (const [idx50, mask] of Array.from(subceldasSeleccionadasCad.entries()).sort((a, b) => a[0] - b[0])) {
        const m = mask & MASCARA_25;
        if (m <= 0) continue;
        celdasBase.push(idx50);
        if (m !== MASCARA_25) subFinal[String(idx50)] = m;
      }
    } else if (celdasSeleccionadasCad.size > 0) {
      celdasBase = [...celdasSeleccionadasCad].sort((a, b) => a - b);
    } else if (grupoPrevio) {
      celdasBase = [...grupoPrevio.cells].sort((a, b) => a - b);
      if (grupoPrevio.subceldasPorCelda) {
        Object.assign(subFinal, grupoPrevio.subceldasPorCelda);
      }
    }

    if (celdasBase.length === 0) {
      const x = parseFloat(grupoXInicioGeom) || 0;
      const y = parseFloat(grupoYInicioGeom) || 0;
      const w = parseFloat(grupoAnchoGeom) || 0;
      const l = parseFloat(grupoLargoGeom) || 0;
      if (w >= 0.1 && l >= 0.1) {
        const built = construirGrupoDesdeRectangulo10cm(x, y, w, l, COLS, ROWS, mascaraPerimetro50Nivel);
        celdasBase = built.cells;
        Object.assign(subFinal, built.subceldasPorCelda);
      }
    }

    if (celdasBase.length === 0) {
      showToast('Selecciona al menos una microcelda válida dentro del perímetro.', 'error');
      return;
    }

    // Validación RN-08 bitwise al editar (evitar cambiar de 'estiba' o recortar microceldas ocupadas)
    if (grupoPrevio) {
      const nuevoTipoNoEstiba = grupoPrevio.type === 'estiba' && grupoTipo !== 'estiba';
      for (const c of grupoPrevio.cells) {
        const occMask = mapaMascaraOcupacionNivel.get(c) || 0;
        if (occMask === 0) continue;
        if (nuevoTipoNoEstiba) {
          showToast('No puedes cambiar el tipo de una zona de estiba con mercancía activa (RN-08).', 'error');
          return;
        }
        const maskPrev = obtenerMascaraGrupoEnCelda50(grupoPrevio, c);
        const maskNueva = celdasBase.includes(c) ? (subFinal[String(c)] ?? MASCARA_25) : 0;
        if ((occMask & maskPrev & ~maskNueva) !== 0) {
          showToast('No puedes retirar microceldas con mercancía activa registrada (RN-08).', 'error');
          return;
        }
      }
    }

    // Validar no solapamiento a nivel de 25 bits con otras zonas del piso
    for (const c of celdasBase) {
      const maskPropia = subFinal[String(c)] ?? MASCARA_25;
      for (const otra of gruposNivelActual) {
        if (grupoPrevio && otra.id === grupoPrevio.id) continue;
        const maskOtra = obtenerMascaraGrupoEnCelda50(otra, c);
        if ((maskPropia & maskOtra) !== 0) {
          showToast(`Las microceldas seleccionadas se superponen con «${otra.name}».`, 'error');
          return;
        }
      }
    }

    let microTotal = 0;
    for (const c of celdasBase) {
      microTotal += contarBits25(subFinal[String(c)] ?? MASCARA_25);
    }

    const coords = celdasBase.map((ci) => [Math.floor(ci / COLS), ci % COLS]);
    const minR = coords.length ? Math.min(...coords.map((x) => x[0])) : 0;
    const maxR = coords.length ? Math.max(...coords.map((x) => x[0])) : 0;
    const minC = coords.length ? Math.min(...coords.map((x) => x[1])) : 0;
    const maxC = coords.length ? Math.max(...coords.map((x) => x[1])) : 0;

    const anchoG = parseFloat(grupoAnchoGeom) >= 0.1 ? redondear(parseFloat(grupoAnchoGeom), 2) : redondear((maxC - minC + 1) * METERS, 2);
    const largoG = parseFloat(grupoLargoGeom) >= 0.1 ? redondear(parseFloat(grupoLargoGeom), 2) : redondear((maxR - minR + 1) * METERS, 2);
    const supGeom = redondear(microTotal * 0.01, 2);
    const xIniM = parseFloat(grupoXInicioGeom) >= 0 ? redondear(parseFloat(grupoXInicioGeom), 2) : redondear(minC * METERS, 2);
    const yIniM = parseFloat(grupoYInicioGeom) >= 0 ? redondear(parseFloat(grupoYInicioGeom), 2) : redondear(minR * METERS, 2);

    guardarHistorialCad();
    let nuevosGrupos: Record<string, GrupoCadV05[]> = { ...gruposPorPiso };

    if (modoModalGrupo === 'create') {
      const nuevo: GrupoCadV05 = {
        id: typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : ('grp-' + Date.now().toString(36)),
        name,
        type: grupoTipo,
        cells: celdasBase,
        subceldasPorCelda: Object.keys(subFinal).length > 0 ? subFinal : undefined,
        notes: grupoNotas.trim() || undefined,
        xInicioM: xIniM,
        yInicioM: yIniM,
        anchoGeometricoM: anchoG,
        largoGeometricoM: largoG,
        superficieGeometricaM2: supGeom,
      };
      nuevosGrupos = sincronizarGruposPorPiso(gruposPorPiso, nivelActivo, [...gruposNivelActual, nuevo]);
      setGruposPorPiso(nuevosGrupos);
      setGrupoActivoId(nuevo.id);
      setCeldasSeleccionadasCad(new Set());
      setSubceldasSeleccionadasCad(new Map());
    } else if (modoModalGrupo === 'edit' && grupoActivoId) {
      const nuevosGruposDelNivel = gruposNivelActual.map((g) => {
        if (g.id !== grupoActivoId) return g;
        return {
          ...g,
          name,
          type: grupoTipo,
          cells: celdasBase,
          subceldasPorCelda: Object.keys(subFinal).length > 0 ? subFinal : undefined,
          notes: grupoNotas.trim(),
          xInicioM: xIniM,
          yInicioM: yIniM,
          anchoGeometricoM: anchoG,
          largoGeometricoM: largoG,
          superficieGeometricaM2: supGeom,
        };
      });
      nuevosGrupos = sincronizarGruposPorPiso(gruposPorPiso, nivelActivo, nuevosGruposDelNivel);
      setGruposPorPiso(nuevosGrupos);
      setCeldasSeleccionadasCad(new Set());
      setSubceldasSeleccionadasCad(new Map());
    }

    setModalGrupoAbierto(false);
    setTimeout(() => {
      renderLienzoCad();
      renderLienzoOperativo();
    }, 40);

    if (almacenActivoId) {
      guardandoGrupoRef.current = true;
      setEstadoGuardado('guardando');
      ClienteApi.put(`/almacenes/${almacenActivoId}/cuadrantes`, {
        datosMalla: { groups: nuevosGrupos },
      })
        .then(() => {
          setEstadoGuardado('guardado');
          setSnapshotGrupos(JSON.stringify(nuevosGrupos));
          recargarMetricasEspaciales(almacenActivoId);
          showToast(
            modoModalGrupo === 'create'
              ? `Grupo «${name}» definido (${supGeom.toFixed(2)} m²) y guardado en servidor.`
              : `Propiedades de «${name}» actualizadas exitosamente.`,
            'success',
          );
        })
        .catch((err) => {
          // Rollback al estado previo si backend rechaza ([HAL-M03-02])
          setGruposPorPiso(estadoPrevio);
          setEstadoGuardado('error');
          setMensajeErrorGuardado(err.message || 'Error guardando zonas CAD');
          showToast(`Error guardando en el servidor (revertido): ${err.message || 'Fallo transaccional'}`, 'error');
        })
        .finally(() => {
          guardandoGrupoRef.current = false;
        });
    }
  };

  // COR-04: Edición de geometría de zona en CAD (10 cm / 50 cm) con inspector persistente ([HAL-M03-01])
  const iniciarEdicionGeometriaGrupoCad = () => {
    const g = gruposNivelActual.find((x) => x.id === grupoActivoId);
    if (!g) return;
    setGrupoEditandoGeometriaId(g.id);
    setModoEdicionGeometriaCad('agregar');
    const subMap = new Map<number, number>();
    for (const c of g.cells) {
      subMap.set(c, obtenerMascaraGrupoEnCelda50(g, c));
    }
    setCeldasSeleccionadasCad(new Set(g.cells));
    setSubceldasSeleccionadasCad(subMap);
    showToast(`Modo edición activo para «${g.name}». Elige «Agregar» o «Retirar» y pulsa «Guardar».`, 'info');
  };

  const guardarGeometriaGrupoCad = () => {
    const g = gruposNivelActual.find((x) => x.id === grupoEditandoGeometriaId);
    if (!g || guardandoGrupoRef.current) return;

    const subFinal: Record<string, number> = {};
    const nuevasCeldas: number[] = [];
    for (const [idx50, mask] of Array.from(subceldasSeleccionadasCad.entries()).sort((a, b) => a[0] - b[0])) {
      const m = mask & MASCARA_25;
      if (m <= 0) continue;
      nuevasCeldas.push(idx50);
      if (m !== MASCARA_25) subFinal[String(idx50)] = m;
    }

    if (nuevasCeldas.length === 0) {
      showToast('La zona debe contener al menos una microcelda. Para eliminarla usa «Liberar cuadrantes».', 'error');
      return;
    }

    // Verificar RN-08 a nivel de bit de 10 cm
    for (const c of g.cells) {
      const occMask = mapaMascaraOcupacionNivel.get(c) || 0;
      if (occMask === 0) continue;
      const maskPrev = obtenerMascaraGrupoEnCelda50(g, c);
      const maskNueva = nuevasCeldas.includes(c) ? (subFinal[String(c)] ?? MASCARA_25) : 0;
      if ((occMask & maskPrev & ~maskNueva) !== 0) {
        showToast(`No se pueden retirar microceldas con mercancía activa registrada (RN-08).`, 'error');
        return;
      }
    }

    let microTotal = 0;
    for (const c of nuevasCeldas) microTotal += contarBits25(subFinal[String(c)] ?? MASCARA_25);

    const estadoPrevio = gruposPorPiso;
    guardarHistorialCad();
    const nuevosGruposDelNivel = gruposNivelActual.map((item) =>
      item.id === g.id
        ? {
            ...item,
            cells: nuevasCeldas,
            subceldasPorCelda: Object.keys(subFinal).length > 0 ? subFinal : undefined,
            superficieGeometricaM2: redondear(microTotal * 0.01, 2),
          }
        : item,
    );
    const nuevosGrupos = sincronizarGruposPorPiso(gruposPorPiso, nivelActivo, nuevosGruposDelNivel);
    setGruposPorPiso(nuevosGrupos);
    setGrupoEditandoGeometriaId(null);
    setCeldasSeleccionadasCad(new Set());
    setSubceldasSeleccionadasCad(new Map());
    setTimeout(() => {
      renderLienzoCad();
      renderLienzoOperativo();
    }, 40);

    if (almacenActivoId) {
      guardandoGrupoRef.current = true;
      setEstadoGuardado('guardando');
      ClienteApi.put(`/almacenes/${almacenActivoId}/cuadrantes`, {
        datosMalla: { groups: nuevosGrupos },
      })
        .then(() => {
          setEstadoGuardado('guardado');
          setSnapshotGrupos(JSON.stringify(nuevosGrupos));
          recargarMetricasEspaciales(almacenActivoId);
          showToast(`Geometría de «${g.name}» actualizada (${microTotal} microceldas · ${(microTotal * 0.01).toFixed(2)} m²).`, 'success');
        })
        .catch((err) => {
          setGruposPorPiso(estadoPrevio);
          setEstadoGuardado('error');
          setMensajeErrorGuardado(err.message || 'Error guardando');
          showToast(`Error guardando (revertido): ${err.message || 'Fallo transaccional'}`, 'error');
        })
        .finally(() => {
          guardandoGrupoRef.current = false;
        });
    }
  };

  const cancelarEdicionGeometriaGrupoCad = () => {
    setGrupoEditandoGeometriaId(null);
    setCeldasSeleccionadasCad(new Set());
    setSubceldasSeleccionadasCad(new Map());
    showToast('Edición de geometría cancelada.', 'info');
  };

  // COR-01: Liberación selectiva o total de cuadrantes con validación RN-08 bitwise y rollback
  const liberarCuadrantesGrupoActivo = () => {
    const g = gruposNivelActual.find((x) => x.id === grupoActivoId);
    if (!g || guardandoGrupoRef.current) return;

    const celdasSeleccionadasDelGrupo = [...celdasSeleccionadasCad].filter((c) => g.cells.includes(c));
    const estadoPrevio = gruposPorPiso;

    if (celdasSeleccionadasDelGrupo.length > 0 && celdasSeleccionadasDelGrupo.length < g.cells.length) {
      const conStock = celdasSeleccionadasDelGrupo.filter((c) => {
        const occ = mapaMascaraOcupacionNivel.get(c) || 0;
        const mG = obtenerMascaraGrupoEnCelda50(g, c);
        return (occ & mG) !== 0;
      });
      if (conStock.length > 0) {
        showToast('Los cuadrantes seleccionados contienen mercancía registrada. No se pueden liberar. (RN-08)', 'error');
        return;
      }

      if (
        !confirm(
          `¿Liberar los ${celdasSeleccionadasDelGrupo.length} cuadrantes seleccionados de la zona «${g.name}»? Permanecerán ${g.cells.length - celdasSeleccionadasDelGrupo.length} cuadrantes en la zona.`,
        )
      ) {
        return;
      }

      guardarHistorialCad();
      const celdasRestantes = g.cells.filter((c) => !celdasSeleccionadasCad.has(c));
      const subRestantes: Record<string, number> = {};
      let microRest = 0;
      for (const c of celdasRestantes) {
        const m = obtenerMascaraGrupoEnCelda50(g, c);
        microRest += contarBits25(m);
        if (m !== MASCARA_25) subRestantes[String(c)] = m;
      }
      const nuevosGruposDelNivel = gruposNivelActual.map((item) =>
        item.id === g.id
          ? {
              ...item,
              cells: celdasRestantes,
              subceldasPorCelda: Object.keys(subRestantes).length > 0 ? subRestantes : undefined,
              superficieGeometricaM2: redondear(microRest * 0.01, 2),
            }
          : item,
      );
      const nuevosGrupos = sincronizarGruposPorPiso(gruposPorPiso, nivelActivo, nuevosGruposDelNivel);
      setGruposPorPiso(nuevosGrupos);
      setCeldasSeleccionadasCad(new Set());
      setSubceldasSeleccionadasCad(new Map());
      setTimeout(() => {
        renderLienzoCad();
        renderLienzoOperativo();
      }, 40);

      if (almacenActivoId) {
        guardandoGrupoRef.current = true;
        setEstadoGuardado('guardando');
        ClienteApi.put(`/almacenes/${almacenActivoId}/cuadrantes`, {
          datosMalla: { groups: nuevosGrupos },
        })
          .then(() => {
            setEstadoGuardado('guardado');
            setSnapshotGrupos(JSON.stringify(nuevosGrupos));
            recargarMetricasEspaciales(almacenActivoId);
            showToast(`${celdasSeleccionadasDelGrupo.length} cuadrantes liberados exitosamente de «${g.name}».`, 'success');
          })
          .catch((err) => {
            setGruposPorPiso(estadoPrevio);
            setEstadoGuardado('error');
            setMensajeErrorGuardado(err.message || 'Error');
            showToast(`Error guardando (revertido): ${err.message || 'Fallo transaccional'}`, 'error');
          })
          .finally(() => {
            guardandoGrupoRef.current = false;
          });
      }
      return;
    }

    const tieneStock = g.cells.some((c) => ((mapaMascaraOcupacionNivel.get(c) || 0) & obtenerMascaraGrupoEnCelda50(g, c)) !== 0);
    if (tieneStock) {
      showToast('Esta zona contiene mercancía registrada. No se puede liberar. (RN-08)', 'error');
      return;
    }

    if (!confirm(`¿Liberar todos los ${g.cells.length} cuadrantes y eliminar la zona «${g.name}»?`)) return;

    guardarHistorialCad();
    const nuevosGruposDelNivel = gruposNivelActual.filter((x) => x.id !== g.id);
    const nuevosGrupos = sincronizarGruposPorPiso(gruposPorPiso, nivelActivo, nuevosGruposDelNivel);
    setGruposPorPiso(nuevosGrupos);
    setGrupoActivoId(null);
    setCeldasSeleccionadasCad(new Set());
    setSubceldasSeleccionadasCad(new Map());
    setTimeout(() => {
      renderLienzoCad();
      renderLienzoOperativo();
    }, 40);

    if (almacenActivoId) {
      guardandoGrupoRef.current = true;
      setEstadoGuardado('guardando');
      ClienteApi.put(`/almacenes/${almacenActivoId}/cuadrantes`, {
        datosMalla: { groups: nuevosGrupos },
      })
        .then(() => {
          setEstadoGuardado('guardado');
          setSnapshotGrupos(JSON.stringify(nuevosGrupos));
          recargarMetricasEspaciales(almacenActivoId);
          showToast('Zona y cuadrantes liberados exitosamente.', 'success');
        })
        .catch((err) => {
          setGruposPorPiso(estadoPrevio);
          setEstadoGuardado('error');
          setMensajeErrorGuardado(err.message || 'Error guardando eliminación de zona');
          showToast(`Error guardando eliminación (revertido): ${err.message || 'Fallo transaccional'}`, 'error');
        })
        .finally(() => {
          guardandoGrupoRef.current = false;
        });
    }
  };

  // ============================================================================
  // OPERACIONES CONTEXTUALES: SALIDA Y TRASLADO (P0-03 y P0-04)
  // ============================================================================

  const abrirModalSalida = (inf: IngresoDepositoV05) => {
    const saldo = inf.saldoDisponible !== undefined ? inf.saldoDisponible : inf.qty;
    if (saldo <= 0) {
      showToast('Esta mercancía ya no cuenta con saldo disponible.', 'error');
      return;
    }
    setIngresoParaSalida(inf);
    setEsSalidaTotal(false);
    setCantidadSalida(1);
    setCeldasSeleccionadasSalida([]);
    setSubceldasSalidaMaskPorCoord({});
    setMotivoSalida('');
    setArchivoPdfSalida(null);
    setNumeroDocSalida('');
    setObservacionesDocSalida('');
    idempotenciaSalidaRef.current = generarUuidV4();
    setModalSalidaAbierto(true);
  };

  const manejarRegistrarSalida = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ingresoParaSalida || guardandoSalidaRef.current) return;
    guardandoSalidaRef.current = true;
    try {
      const saldoMax =
        ingresoParaSalida.saldoDisponible !== undefined
          ? ingresoParaSalida.saldoDisponible
          : ingresoParaSalida.qty;
      const cant = Number(esSalidaTotal ? saldoMax : cantidadSalida);
      if (isNaN(cant) || cant <= 0 || cant > saldoMax) {
        showToast(
          `La cantidad debe ser mayor a 0 y no superar el saldo disponible (${saldoMax} ${ingresoParaSalida.unit}).`,
          'error',
        );
        return;
      }

      const cuadrantesPayload: any[] = [];
      if (esSalidaTotal) {
        for (const c of ingresoParaSalida.cuadrantesDetalle || []) {
          const maskC = Number(c.mascaraSubceldas ?? MASCARA_COMPLETA_25);
          cuadrantesPayload.push({
            fila: Number(c.fila),
            columna: Number(c.columna),
            codigo: String(c.codigo || `F${Number(c.fila) + 1}-C${Number(c.columna) + 1}`),
            mascaraSubceldas: maskC,
            resolucionCm: maskC < MASCARA_COMPLETA_25 ? 10 : 50,
          });
        }
      } else {
        for (const c of ingresoParaSalida.cuadrantesDetalle || []) {
          const key = `${c.fila}-${c.columna}`;
          const maskSub = subceldasSalidaMaskPorCoord[key];
          const seleccionadaCompleta = celdasSeleccionadasSalida.some(
            (s) => Number(s.fila) === Number(c.fila) && Number(s.columna) === Number(c.columna),
          );
          if (maskSub && maskSub > 0) {
            const maskLote = Number(c.mascaraSubceldas ?? MASCARA_COMPLETA_25);
            const maskEfectiva = maskSub & maskLote;
            if (maskEfectiva > 0) {
              cuadrantesPayload.push({
                fila: Number(c.fila),
                columna: Number(c.columna),
                codigo: String(c.codigo || `F${Number(c.fila) + 1}-C${Number(c.columna) + 1}`),
                mascaraSubceldas: maskEfectiva,
                resolucionCm: maskEfectiva < MASCARA_COMPLETA_25 ? 10 : 50,
              });
            }
          } else if (seleccionadaCompleta) {
            const maskLote = Number(c.mascaraSubceldas ?? MASCARA_COMPLETA_25);
            cuadrantesPayload.push({
              fila: Number(c.fila),
              columna: Number(c.columna),
              codigo: String(c.codigo || `F${Number(c.fila) + 1}-C${Number(c.columna) + 1}`),
              mascaraSubceldas: maskLote,
              resolucionCm: maskLote < MASCARA_COMPLETA_25 ? 10 : 50,
            });
          }
        }
      }

      const res = await ClienteApi.post<any>('/inventario/salidas-deposito', {
        movimientoOrigenId: ingresoParaSalida.movimientoId,
        cantidadSalida: Number(cant),
        liberarTodo: esSalidaTotal,
        cuadrantesLiberar: cuadrantesPayload.length > 0 ? cuadrantesPayload : undefined,
        motivo: motivoSalida.trim() || undefined,
        claveIdempotencia: idempotenciaSalidaRef.current,
        nombreArchivoSalida: archivoPdfSalida ? archivoPdfSalida.nombre : undefined,
        archivoBase64Salida: archivoPdfSalida ? archivoPdfSalida.base64 : undefined,
        numeroDocumentoSalida: numeroDocSalida.trim() || undefined,
        observacionesDocumentoSalida: observacionesDocSalida.trim() || undefined,
      });

      const mensajeSalidaOk = `✓ Salida de ${cant} ${ingresoParaSalida.unit} registrada. Remanente: ${res.saldoRestante}. Cuadrantes liberados: ${res.cuadrantesLiberados}.`;
      if (almacenActivoId) {
        await cargarDatosAlmacenActivo(almacenActivoId);
        recargarMetricasEspaciales(almacenActivoId);
      }
      setModalSalidaAbierto(false);
      setIngresoParaSalida(null);
      setMotivoSalida('');
      setArchivoPdfSalida(null);
      setNumeroDocSalida('');
      setObservacionesDocSalida('');
      setCeldasSeleccionadasSalida([]);
      setSubceldasSalidaMaskPorCoord({});
      setEsSalidaTotal(false);
      idempotenciaSalidaRef.current = generarUuidV4();
      showToast(mensajeSalidaOk, 'success');
    } catch (err: any) {
      showToast(err.message || 'Error registrando salida', 'error');
    } finally {
      guardandoSalidaRef.current = false;
    }
  };

  const abrirHistorialIngresoM03 = useCallback(async (inf: IngresoDepositoV05) => {
    setHistorialIngresoModal(inf);
    setHistorialExpedienteDetalle(null);
    const expId = inf.expedienteDocumentalId || inf.expedienteId;
    if (expId && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(expId))) {
      setCargandoHistorialModal(true);
      try {
        const expDet = await ClienteApi.get<any>(`/archivo/expedientes-documentales/${encodeURIComponent(String(expId))}`);
        setHistorialExpedienteDetalle(expDet);
      } catch {
        // Mostrar información disponible del movimiento operativo si no carga M06
      } finally {
        setCargandoHistorialModal(false);
      }
    }
  }, []);

  const iniciarReubicacion = (inf: IngresoDepositoV05) => {
    const saldo = inf.saldoDisponible !== undefined ? inf.saldoDisponible : inf.qty;
    if (saldo <= 0 || inf.estadoLogistico === 'salida_completa') {
      showToast('No se puede reubicar un ingreso con salida completa (saldo disponible 0).', 'error');
      return;
    }
    setIngresoParaTraslado(inf);
    const floorObj = almacenActivo?.floors.find(
      (f) => String(f.pisoNumero) === String(inf.level) || String(f.id) === String(inf.level)
    );
    const pisoId = floorObj?.id || inf.level || '1';
    setNivelActivo(pisoId);
    setNivelDestinoTraslado(pisoId);
    setModoReubicacion(true);
    setModalTrasladoAbierto(false);
    setCeldasSeleccionadasOp(new Set());
    marcador10Ref.current.limpiarPiso(clavePisoMarcado10);
    marcador10Ref.current.limpiarPiso(`${almacenActivoId || 'alm'}:${pisoId}`);
    preview10Ref.current = null;
    ultimoConflicto10MsgRef.current = null;
    setConflictoBloque10Msg(null);
    setSelecciones10Tick((t) => t + 1);
    setZonaSeleccionadaId(null);
    idempotenciaTrasladoRef.current = generarUuidV4();
    setTabActiva('visualizacion');
    setPistaOp(
      `Modo Reubicación activo: Selecciona en el mapa los cuadrantes libres de destino para el Ingreso ${inf.number}.`,
    );
  };

  const cancelarReubicacion = () => {
    setModoReubicacion(false);
    setIngresoParaTraslado(null);
    setMotivoTraslado('');
    limpiarSeleccionOp();
    setPistaOp('');
  };

  const manejarReubicarTraslado = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!ingresoParaTraslado || guardandoTrasladoRef.current) return;
    guardandoTrasladoRef.current = true;
    try {
      const esUuid = (val: any) =>
        typeof val === 'string' &&
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(val);

      const fDestObj = almacenActivo?.floors.find(
        (f) => String(f.id) === String(nivelDestinoTraslado) || String(f.pisoNumero) === String(nivelDestinoTraslado),
      );
      const nivelEdificioDestinoId = fDestObj?.id || (esUuid(nivelDestinoTraslado) ? nivelDestinoTraslado : undefined);
      const pisoDestinoNumero = fDestObj?.pisoNumero
        ? Number(fDestObj.pisoNumero)
        : (!isNaN(Number(nivelDestinoTraslado)) ? Number(nivelDestinoTraslado) : 1);

      const geo10 =
        almacenActivo && (motorV11Ref.current?.geometria || new MotorGeometria10cm(almacenActivo.width, almacenActivo.length));
      const payloadMicroDest =
        geo10
          ? marcador10Ref.current.construirPayloadCuadrantes(clavePisoMarcado10, geo10, labels)
          : [];
      const usandoMicroDest = payloadMicroDest.length > 0;

      if (celdasSeleccionadasOp.size === 0 && !usandoMicroDest) {
        showToast('Selecciona en el mapa los cuadrantes o microceldas 10 cm de destino.', 'error');
        return;
      }

      const celdasElegidas = usandoMicroDest
        ? payloadMicroDest.map((c) => c.fila * COLS + c.columna)
        : [...celdasSeleccionadasOp];

      const celdasOrigenSet = new Set(ingresoParaTraslado.cells);
      const mismoNivel = String(ingresoParaTraslado.level) === String(nivelDestinoTraslado) ||
        String(ingresoParaTraslado.level) === String(pisoDestinoNumero);
      const sonExactamenteLasMismas =
        !usandoMicroDest &&
        mismoNivel &&
        celdasElegidas.length === ingresoParaTraslado.cells.length &&
        celdasElegidas.every((c) => celdasOrigenSet.has(c));

      if (sonExactamenteLasMismas) {
        showToast('Los cuadrantes seleccionados son los mismos de origen. Selecciona una nueva ubicación en el plano.', 'error');
        return;
      }

      const cuadrantesDestinoPayload = usandoMicroDest
        ? payloadMicroDest
        : celdasElegidas.map((ci) => {
          const r = Math.floor(ci / COLS);
          const c = ci % COLS;
          return {
            fila: r,
            columna: c,
            codigo: labels(ci),
            mascaraSubceldas: MASCARA_COMPLETA_25,
            resolucionCm: 50,
          };
        });

      const reubicacionPayload: any = {
        movimientoOrigenId: ingresoParaTraslado.movimientoId,
        almacenDestinoId: almacenActivoId,
        pisoDestinoNumero,
        cuadrantesDestino: cuadrantesDestinoPayload,
        motivo: motivoTraslado.trim() || `Reubicación a piso ${pisoDestinoNumero}`,
        claveIdempotencia: idempotenciaTrasladoRef.current,
      };
      if (nivelEdificioDestinoId) {
        reubicacionPayload.nivelEdificioDestinoId = nivelEdificioDestinoId;
      }

      const res = await ClienteApi.post<any>('/inventario/reubicaciones-deposito', reubicacionPayload);

      showToast(
        `✓ Mercancía reubicada exitosamente en ${res.celdasReubicadas} cuadrante(s) de Piso ${pisoDestinoNumero}.`,
        'success',
      );
      setModalTrasladoAbierto(false);
      setModoReubicacion(false);
      setIngresoParaTraslado(null);
      setMotivoTraslado('');
      limpiarSeleccionOp();
      setNivelActivo(nivelEdificioDestinoId || String(pisoDestinoNumero));
      if (almacenActivoId) await cargarDatosAlmacenActivo(almacenActivoId);
      recargarMetricasEspaciales(almacenActivoId);
      idempotenciaTrasladoRef.current = generarUuidV4();
    } catch (err: any) {
      showToast(err.message || 'Error en reubicación', 'error');
    } finally {
      guardandoTrasladoRef.current = false;
    }
  };

  // ============================================================================
  // RENDERIZADO VISUAL CON EXACTITUD HTML V05
  // ============================================================================

  if (cargando) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[65vh] gap-3">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
        <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">
          Cargando Sistema de Depósito e Inventario M03...
        </p>
      </div>
    );
  }

  const microResumenPisoActual = marcador10Ref.current.calcularResumenPiso(clavePisoMarcado10);
  const zonaEstibaSeleccionada = gruposNivelActual.find(
    (g) => g.id === (zonaSeleccionadaId || microResumenPisoActual.zonaId),
  );
  const usandoSeleccionMicro10 = microResumenPisoActual.cantidadMicroceldas > 0 && celdasSeleccionadasOp.size === 0;
  const celdasAsignadas = gruposNivelActual.reduce((acc, g) => acc + g.cells.length, 0);
  const celdasLibres = totalCeldasValidas - celdasAsignadas;

  return (
    <div className="app-m03-container">
      {/* ==================================================================== */}
      {/* 1. CABECERA GLOBAL Y BARRA DE NAVEGACIÓN V05                         */}
      {/* ==================================================================== */}
      <div className="workflow-head">
        <div className="workflow-intro">
          <div>
            <strong>
              DEPÓSITO E INVENTARIO <span style={{ color: '#91a1b8' }}>/</span> INVENTARIO M03
            </strong>
            <small> · 1. Registrar en plano / 2. Consultar ingresos / 3. Diseñar el depósito</small>
          </div>
          <div className="flow-steps">
            <span>CAD: definir áreas</span>
            <span>→</span>
            <span>Plano: registrar mercancía</span>
            <span>→</span>
            <span>Control: consultar ingresos</span>
          </div>
        </div>

        {/* SELECTOR GLOBAL DE ALMACÉN V05 */}
        <div className="warehouse-bar" aria-label="Gestión de almacenes">
          <div className="warehouse-select-wrap">
            <label htmlFor="warehousePicker">▣ Almacén:</label>
            <select
              id="warehousePicker"
              data-testid="warehouseSelect"
              aria-label="Elegir almacén activo"
              value={almacenActivoId}
              onChange={(e) => cambiarAlmacenActivo(e.target.value, true)}
            >
              {almacenes.map((a) => (
                <option key={a.id} value={a.id}>
                  [{a.code}] {a.name}
                </option>
              ))}
            </select>
          </div>

          <span className="warehouse-active-pill" id="warehouseStatus">
            {almacenActivo ? `● Depósito: ${almacenActivo.code} activo` : '○ Sin almacén activo'}
          </span>

          <button
            type="button"
            className="btn"
            id="btnGestionarAlmacenes"
            data-testid="btn-gestionar-almacenes"
            onClick={() => setModalGestionarAlmacenesAbierto(true)}
          >
            Gestionar almacenes
          </button>

          {puedeConfigurarM03 && (
            <>
              <button
                type="button"
                className="btn primary"
                id="warehouseNew"
                onClick={abrirModalCrearAlmacen}
              >
                ＋ Nuevo Almacén
              </button>

              <button
                type="button"
                className="btn"
                id="warehouseEdit"
                disabled={!almacenActivo}
                onClick={() => abrirModalEditarAlmacen()}
              >
                Editar datos
              </button>
            </>
          )}

          <span className="v5-floor-tag" id="warehouseFloorsBadge">
            {almacenActivo?.floors.length || 1} piso(s)
          </span>

          <span className="warehouse-count" id="warehouseTotal">
            {almacenes.length} almacén(es)
          </span>

          <div style={{ marginLeft: 'auto' }}>
            <InsigniaEstadoOperacion
              estado={estadoGuardado}
              mensajeError={mensajeErrorGuardado}
              modoCompacto={true}
            />
          </div>
        </div>

        {/* TRES PESTAÑAS OBLIGATORIAS V05 */}
        <nav aria-label="Secciones del depósito" className="workflow-nav" role="tablist">
          <button
            aria-controls="operationalView"
            aria-selected={tabActiva === 'visualizacion'}
            className={`workflow-tab ${tabActiva === 'visualizacion' ? 'active' : ''}`}
            data-v="visualizacion"
            id="tabView"
            role="tab"
            type="button"
            onClick={() => setTabActiva('visualizacion')}
          >
            ▦ 1. Plano &amp; Cuadrantes <span className="tabdot"></span>
          </button>

          <button
            aria-controls="intakeView"
            aria-selected={tabActiva === 'ingresos'}
            className={`workflow-tab ${tabActiva === 'ingresos' ? 'active' : ''}`}
            data-v="ingresos"
            id="tabIngresos"
            role="tab"
            type="button"
            onClick={() => setTabActiva('ingresos')}
          >
            ▤ 2. Control de Ingresos{' '}
            <span className="tabcount" id="v3TabCount">
              {ingresos.length}
            </span>
          </button>

          <button
            aria-controls="cadView"
            aria-selected={tabActiva === 'cad'}
            className={`workflow-tab ${tabActiva === 'cad' ? 'active' : ''}`}
            data-v="cad"
            id="tabCAD"
            role="tab"
            type="button"
            onClick={() => setTabActiva('cad')}
          >
            ⌗ 3. Diseñador CAD &amp; Medidas
          </button>
        </nav>
      </div>

      {/* ==================================================================== */}
      {/* 2. PESTAÑA 1: PLANO & CUADRANTES (REGISTRO SOBRE PLANO)               */}
      {/* ==================================================================== */}
      <div
        aria-label="Registro de mercancía sobre cuadrantes"
        aria-labelledby="tabView"
        className={`work-pane ${tabActiva === 'visualizacion' ? 'active' : ''}`}
        id="operationalView"
        role="tabpanel"
      >
        {/* BARRA COMPACTA DE MÉTRICAS ESPACIALES V09 (MANTIENE TOP Y DEL LIENZO EN FOLD) */}
        <div
          id="v9SpatialMetricsBar"
          data-testid="barra-metricas-espaciales-m03"
          className="v4-note v9-metrics-bar"
        >
          <div className="v9-metric-items">
            <span title="Superficie operativa habilitada para estiba vs superficie geométrica CAD">
              <strong>Estiba habilitada:</strong>{' '}
              <em id="v9MetricHabilitada">{formatArea(metricasPisoActivo.superficieHabilitadaEstibaM2)}</em>{' '}
              <small>({metricasPisoActivo.cuadrantesHabilitadosEstiba} cel. · {formatArea(metricasPisoActivo.superficieHabilitadaEstibaGeometricaM2)} geom.)</small>
            </span>
            <span className="v9-sep">|</span>
            <span>
              <strong>Ocupada:</strong>{' '}
              <em id="v9MetricOcupada" className="text-amber-700 dark:text-amber-400">
                {formatArea(metricasPisoActivo.superficieOcupadaM2)}
              </em>{' '}
              <small>({metricasPisoActivo.cuadrantesOcupados} cel.)</small>
            </span>
            <span className="v9-sep">|</span>
            <span>
              <strong>Libre:</strong>{' '}
              <em id="v9MetricLibre" className="text-emerald-700 dark:text-emerald-400">
                {formatArea(metricasPisoActivo.superficieLibreM2)}
              </em>{' '}
              <small>({metricasPisoActivo.cuadrantesDisponibles} cel.)</small>
            </span>
            <span className="v9-sep">|</span>
            <span>
              <strong>Bloqueada:</strong>{' '}
              <em id="v9MetricBloqueada">{formatArea(metricasPisoActivo.superficieBloqueadaM2)}</em>
            </span>
            <span className="v9-sep">|</span>
            <span>
              <strong>Ocupación:</strong>{' '}
              <em id="v9MetricPorcentaje">{metricasPisoActivo.porcentajeOcupacion}%</em>
            </span>
            {metricasPisoActivo.mayorEspacioRectangularContinuo && (
              <>
                <span className="v9-sep">|</span>
                <span title="Mayor bloque rectangular continuo disponible en zonas de estiba del piso">
                  <strong>Mayor bloque libre:</strong>{' '}
                  <em>
                    {metricasPisoActivo.mayorEspacioRectangularContinuo.anchoM}×
                    {metricasPisoActivo.mayorEspacioRectangularContinuo.largoM} m (
                    {metricasPisoActivo.mayorEspacioRectangularContinuo.superficieM2} m²)
                  </em>
                </span>
              </>
            )}
          </div>
          <div className="v9-metric-actions flex items-center gap-1.5">
            {cargandoMetricasEspaciales && (
              <span className="text-[10px] opacity-70">Calculando...</span>
            )}
            <button
              type="button"
              id="btnAbrirBuscadorEspacios"
              data-testid="btnAbrirBuscadorEspacios"
              className="btn"
              style={{ padding: '2px 7px', fontSize: '10.5px' }}
              onClick={() => {
                setPanelRegistroOpColapsado(false);
                setModoEnfoqueOp(false);
                setVistaPanelLateralOp('buscador');
                setModoMapaOp('disponibilidad');
              }}
            >
              🔍 Buscar espacio
            </button>
            <button
              type="button"
              id="btnToggleV11Hud"
              data-testid="btn-toggle-v11-hud"
              className={`btn ${panelDiagnosticoVisible ? 'bg-slate-700 text-white' : ''}`}
              style={{ padding: '1px 5px', fontSize: '10px', height: '22px', whiteSpace: 'nowrap' }}
              onClick={() => {
                const prox = !panelDiagnosticoVisible;
                setPanelDiagnosticoVisible(prox);
                if (prox && motorV11Ref.current) {
                  setTelemetriaV11(motorV11Ref.current.getTelemetry());
                }
              }}
              title="Mostrar u ocultar HUD de diagnóstico y telemetría V11"
            >
              📊 HUD
            </button>
          </div>
        </div>

        <div className="v4-mapbar card">
          <div className="v4-mapbar-info">
            <strong id="warehouseMapTitle">
              Plano: [{almacenActivo?.code}] {almacenActivo?.name}
            </strong>
            <small>
              {modoReubicacion
                ? `Modo Reubicación: Selecciona nuevos cuadrantes libres de estiba para ${ingresoParaTraslado?.number || 'la mercancía'}.`
                : searchParams?.get('modo') === 'asignar' && Boolean(formIngreso.trim() || expedienteSeleccionado)
                  ? `Modo Asignación: Selecciona cuadrantes libres de estiba para el expediente ${formIngreso || ''}.`
                  : ingresoEnfocadoId
                    ? `Localización GPS activa: Visualizando cuadrantes ocupados por el ingreso seleccionado.`
                    : modoHerramientaOp === 'pan'
                      ? `Modo Mano / Pan: Arrastra para desplazar el plano del depósito.`
                      : modoHerramientaOp === 'rect'
                        ? `Modo Rectángulo: Arrastra sobre el plano para seleccionar bloques de cuadrantes 50×50 cm libres.`
                        : modoHerramientaOp === 'micro10'
                          ? `Modo Precisión 10 cm (${tamanoBloque10cm.etiqueta} = ${tamanoBloque10cm.areaM2.toFixed(2)} m²): Clic en zona de estiba o microcelda libre.`
                          : 'Selecciona cuadrantes de una misma zona de estiba para ubicar un ingreso.'}
            </small>
          </div>

          <div className="v4-map-controls">
            <label htmlFor="v4Level">Piso activo</label>
            <select
              id="v4Level"
              value={nivelActivo}
              onChange={(e) => {
                setNivelActivo(e.target.value);
                limpiarSeleccionOp(true);
              }}
            >
              {(almacenActivo?.floors || []).map((f, idx) => (
                <option key={`v4-fl-${f.id}-${idx}`} value={f.id}>
                  Piso {f.pisoNumero || idx + 1} · {f.name}
                </option>
              ))}
            </select>

            {/* HERRAMIENTA: SELECCIÓN VS MANO/PAN (COR-05) */}
            <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg border border-slate-300 dark:border-slate-700">
              <button
                type="button"
                id="v4ToolSelect"
                aria-label="Modo Selección de cuadrantes"
                title="Modo Selección de cuadrantes (Clic o arrastre para marcar estiba)"
                className={`px-2.5 py-1 text-xs font-semibold rounded transition-colors flex items-center gap-1 ${modoHerramientaOp === 'select'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                onClick={() => setModoHerramientaOp('select')}
              >
                <span>↖</span>
                <span>Selección</span>
              </button>
              <button
                type="button"
                id="v4ToolRect"
                data-testid="btn-tool-rect"
                aria-label="Modo Selección Rectangular"
                title="Arrastra un rectángulo para seleccionar múltiples cuadrantes 50 cm libres de estiba"
                className={`px-2 py-1 text-xs font-semibold rounded transition-colors flex items-center gap-1 whitespace-nowrap ${modoHerramientaOp === 'rect'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                onClick={() => {
                  if (modoMapaOp === 'mediciones') {
                    setModoMapaOp('ocupacion');
                    setMedicionOp(null);
                  }
                  if (modoHerramientaOp === 'micro10') {
                    setSubmodoMicro10('rect');
                  } else {
                    setModoHerramientaOp((prev) => (prev === 'rect' ? 'select' : 'rect'));
                  }
                }}
              >
                <span>▭</span>
                <span>Rectángulo</span>
              </button>
              <button
                type="button"
                id="v4ToolPan"
                aria-label="Modo Mano / Panorámica"
                title="Modo Mano / Panorámica (Arrastra el plano en cualquier dirección)"
                className={`px-2.5 py-1 text-xs font-semibold rounded transition-colors flex items-center gap-1 ${modoHerramientaOp === 'pan'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                onClick={() => setModoHerramientaOp('pan')}
              >
                <span>✋</span>
                <span>Mano / Pan</span>
              </button>
              <button
                type="button"
                id="v4ToolMicro10"
                data-testid="btn-tool-micro10"
                aria-label="Marcado de precisión 10 cm (1x1 a 5x5)"
                title="Marcado submétrico configurable de 1×1 a 5×5 microceldas de 10 cm"
                className={`px-2 py-1 text-xs font-semibold rounded transition-colors flex items-center gap-1 whitespace-nowrap ${modoHerramientaOp === 'micro10'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                onClick={() => {
                  if (modoMapaOp === 'mediciones') setModoMapaOp('ocupacion');
                  setModoHerramientaOp((prev) => (prev === 'micro10' ? 'select' : 'micro10'));
                }}
              >
                <span>⊞</span>
                <span>10 cm</span>
              </button>
            </div>

            {/* MODOS DE MAPA V09: OCUPACIÓN · DISPONIBILIDAD · MEDICIONES */}
            <div
              id="v9MapModeSelector"
              data-testid="selector-modos-mapa-m03"
              className="flex items-center bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg border border-slate-300 dark:border-slate-700"
            >
              <button
                type="button"
                id="btnModoMapaOcupacion"
                data-testid="btnModoMapaOcupacion"
                title="Modo Ocupación: mercancía activa y registro"
                className={`px-2 py-1 text-xs font-semibold rounded transition-colors ${modoMapaOp === 'ocupacion'
                  ? 'bg-amber-600 text-white shadow-sm'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                onClick={() => {
                  setModoMapaOp('ocupacion');
                  setMedicionOp(null);
                  setPistaOp('Modo Ocupación activo: visualizando mercancías físicas e ingresos.');
                }}
              >
                📦 Ocupación
              </button>
              <button
                type="button"
                id="btnModoMapaDisponibilidad"
                data-testid="btnModoMapaDisponibilidad"
                title="Modo Disponibilidad: zonas aptas y mayores espacios libres"
                className={`px-2 py-1 text-xs font-semibold rounded transition-colors ${modoMapaOp === 'disponibilidad'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                onClick={() => {
                  setModoMapaOp('disponibilidad');
                  setMedicionOp(null);
                  setPistaOp(
                    `Modo Disponibilidad: ${formatArea(metricasPisoActivo.superficieLibreM2)} libres en ${metricasPisoActivo.cuadrantesDisponibles} cuadrantes de estiba.`,
                  );
                }}
              >
                🟢 Disponibilidad
              </button>
              <button
                type="button"
                id="btnModoMapaMediciones"
                data-testid="btnModoMapaMediciones"
                title="Modo Mediciones: arrastra sobre el plano para medir metros y superficie sin modificar datos"
                className={`px-2 py-1 text-xs font-semibold rounded transition-colors ${modoMapaOp === 'mediciones'
                  ? 'bg-sky-600 text-white shadow-sm'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                onClick={() => {
                  setModoMapaOp('mediciones');
                  setModoHerramientaOp('select');
                  setPistaOp('Modo Mediciones activo: arrastra sobre el plano para medir ancho, largo, perímetro y superficie.');
                }}
              >
                📐 Mediciones
              </button>
            </div>

            <button
              aria-label="Alejar plano"
              className="btn"
              id="v4ZoomMinus"
              onClick={() => {
                cancelarAnimacionCamara();
                setModoAutoZoomOp(false);
                modoAutoZoomOpRef.current = false;
                setZoomOp((z) => {
                  const nz = Math.max(0.15, Number((z - 0.15).toFixed(2)));
                  camaraOpRef.current?.sincronizarZoomExterno(nz);
                  return nz;
                });
              }}
            >
              −
            </button>
            <span id="v4ZoomLabel">{Math.round(zoomOp * 100)} %</span>
            <button
              aria-label="Acercar plano"
              className="btn"
              id="v4ZoomPlus"
              onClick={() => {
                cancelarAnimacionCamara();
                setModoAutoZoomOp(false);
                modoAutoZoomOpRef.current = false;
                setZoomOp((z) => {
                  const nz = Math.min(4.5, Number((z + 0.15).toFixed(2)));
                  camaraOpRef.current?.sincronizarZoomExterno(nz);
                  return nz;
                });
              }}
            >
              +
            </button>

            {/* PRESETS DE ZOOM CLAVE (COR-05) */}
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="Zoom al 65%"
                className={`btn text-xs px-2 py-1 ${Math.round(zoomOp * 100) === 65 ? 'bg-blue-600 text-white font-bold' : ''}`}
                id="v4ZoomPreset65"
                onClick={() => {
                  cancelarAnimacionCamara();
                  setModoAutoZoomOp(false);
                  modoAutoZoomOpRef.current = false;
                  camaraOpRef.current?.sincronizarZoomExterno(0.65);
                  setZoomOp(0.65);
                }}
              >
                65%
              </button>
              <button
                type="button"
                aria-label="Zoom al 100%"
                className={`btn text-xs px-2 py-1 ${Math.round(zoomOp * 100) === 100 ? 'bg-blue-600 text-white font-bold' : ''}`}
                id="v4ZoomPreset100"
                onClick={() => {
                  cancelarAnimacionCamara();
                  setModoAutoZoomOp(false);
                  modoAutoZoomOpRef.current = false;
                  camaraOpRef.current?.sincronizarZoomExterno(1.0);
                  setZoomOp(1.0);
                }}
              >
                100%
              </button>
              <button
                type="button"
                aria-label="Zoom al 150%"
                className={`btn text-xs px-2 py-1 ${Math.round(zoomOp * 100) === 150 ? 'bg-blue-600 text-white font-bold' : ''}`}
                id="v4ZoomPreset150"
                onClick={() => {
                  cancelarAnimacionCamara();
                  setModoAutoZoomOp(false);
                  modoAutoZoomOpRef.current = false;
                  camaraOpRef.current?.sincronizarZoomExterno(1.5);
                  setZoomOp(1.5);
                }}
              >
                150%
              </button>
            </div>

            <button
              className="btn"
              id="v4ZoomFit"
              onClick={() => {
                cancelarAnimacionCamara();
                calcularAjusteVistaOperativa(true);
              }}
            >
              Ajustar
            </button>

            {/* SELECTOR CONTEXTUAL IR A ZONA EN PLANO & CUADRANTES (HAL-067) */}
            <select
              aria-label="Ir a zona en plano operativo"
              className="field-select"
              id="v4SelectEnfocarZona"
              data-testid="v4SelectEnfocarZona"
              value={zonaSeleccionadaId || ''}
              onChange={(e) => {
                const val = e.target.value;
                if (!val) return;
                enfocarZonaOperativa(val);
              }}
            >
              <option value="">🎯 Ir a zona...</option>
              <option value="vista-general">🌐 Vista general (Ajustar)</option>
              {zonasPorPisoOrdenadas.map((bloque) => (
                <optgroup key={`v4-opt-fl-${bloque.key}`} label={bloque.label}>
                  {bloque.zonas.map((g) => (
                    <option key={`v4-opt-zone-${g.id}`} value={g.id}>
                      {g.name} ({TYPES[g.type]?.title})
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>

            <button
              type="button"
              className="btn"
              id="v4VistaGeneral"
              data-testid="v4VistaGeneral"
              title="Restaurar vista general completa"
              onClick={() => enfocarZonaOperativa('vista-general')}
            >
              🌐 Vista general
            </button>

            <button
              type="button"
              className={`btn ${modoEnfoqueOp ? 'primary' : ''}`}
              id="btnModoEnfoqueOp"
              data-testid="btnModoEnfoqueOp"
              title={modoEnfoqueOp ? 'Salir del Modo Enfoque' : 'Modo Enfoque (Ampliar plano)'}
              onClick={toggleModoEnfoqueOp}
            >
              {modoEnfoqueOp ? '⛶ Salir de enfoque' : '⛶ Modo enfoque'}
            </button>

            <button
              type="button"
              className="btn"
              id="btnTogglePanelRegistroOp"
              data-testid="btnTogglePanelRegistroOp"
              title={panelRegistroOpColapsado || modoEnfoqueOp ? 'Mostrar panel lateral de registro' : 'Ocultar panel lateral de registro'}
              onClick={togglePanelRegistroOp}
            >
              {panelRegistroOpColapsado || modoEnfoqueOp ? '◀ Mostrar registro' : 'Ocultar registro ▶'}
            </button>

            <button className="btn" id="v4GoCAD" onClick={() => setTabActiva('cad')}>
              Diseñador CAD
            </button>
          </div>
        </div>

        <div className={`v4-work-layout ${panelRegistroOpColapsado || modoEnfoqueOp ? 'panel-registro-colapsado' : ''}`}>
          {/* LIENZO OPERATIVO DE CUADRANTES */}
          <div className="v4-main-map card">
            <div className="v4-map-title">
              <strong id="warehousePlanTitle">
                Distribución física · {almacenActivo?.name}
              </strong>
              <span id="v4MapCaption">
                {almacenActivo?.width} × {almacenActivo?.length} m · 0,50 m por cuadrante ·{' '}
                {almacenActivo?.shapeLabel}
              </span>
            </div>

            <div className="v5-floor-bar">
              <span className="v5-floor-tag" id="v5OpFloor">
                {(() => {
                  const pNum =
                    almacenActivo?.floors.find((f) => String(f.id) === String(nivelActivo))?.pisoNumero ||
                    (!isNaN(Number(nivelActivo)) ? Number(nivelActivo) : 1);
                  const pName =
                    almacenActivo?.floors.find((f) => String(f.id) === String(nivelActivo))?.name ||
                    (pNum === 1 ? 'Planta baja' : `Segundo piso`);
                  return `Piso ${pNum} · ${pName}`;
                })()}
              </span>
              <label>
                <input
                  type="checkbox"
                  id="v5GhostOp"
                  checked={ghostActivo}
                  disabled={
                    (almacenActivo?.floors.find((f) => String(f.id) === String(nivelActivo))?.pisoNumero ||
                      (!isNaN(Number(nivelActivo)) ? Number(nivelActivo) : 1)) <= 1
                  }
                  onChange={(e) => setGhostActivo(e.target.checked)}
                />{' '}
                Ver piso inferior difuminado
              </label>
              <span>Solo el piso activo puede seleccionarse</span>
            </div>

            {/* BANNER INTERACTIVO DE MODO REUBICACIÓN */}
            {modoReubicacion && ingresoParaTraslado && (
              <div className="mb-3 p-3 rounded-lg bg-gradient-to-r from-blue-900 to-indigo-900 text-white shadow-lg border border-blue-400/40 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-full bg-blue-500/30 text-blue-200 border border-blue-400">
                    <RefreshCw className="w-5 h-5 animate-spin duration-3000" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-black tracking-wider uppercase text-blue-300 bg-blue-950/80 px-2 py-0.5 rounded border border-blue-500/50">
                        Modo Reubicación Activo
                      </span>
                      <span className="font-bold text-sm">
                        Ingreso {ingresoParaTraslado.number} · {ingresoParaTraslado.product}
                      </span>
                    </div>
                    <p className="text-xs text-blue-200 mt-0.5">
                      Ubicación de origen: Piso {ingresoParaTraslado.level} ({ingresoParaTraslado.cells.length} celdas). Haz clic en cuadrantes de estiba libres para asignar nueva ubicación.
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 ml-auto">
                  <div className="flex items-center gap-1.5 bg-blue-950/70 px-2.5 py-1.5 rounded-md border border-blue-700/60 text-xs">
                    <span className="text-blue-300 font-semibold">Piso Destino:</span>
                    <select
                      className="bg-slate-900 text-white border border-blue-500 rounded px-2 py-0.5 text-xs font-bold outline-none cursor-pointer"
                      value={nivelDestinoTraslado}
                      onChange={(e) => {
                        const nuevoNivel = e.target.value;
                        setNivelDestinoTraslado(nuevoNivel);
                        setNivelActivo(nuevoNivel);
                        setCeldasSeleccionadasOp(new Set());
                        marcador10Ref.current.limpiarPiso(clavePisoMarcado10);
                        marcador10Ref.current.limpiarPiso(`${almacenActivoId || 'alm'}:${nuevoNivel}`);
                        preview10Ref.current = null;
                        ultimoConflicto10MsgRef.current = null;
                        setConflictoBloque10Msg(null);
                        setSelecciones10Tick((t) => t + 1);
                        setZonaSeleccionadaId(null);
                      }}
                    >
                      {(almacenActivo?.floors || []).map((f, idx) => (
                        <option key={`reub-top-fl-${f.id}-${idx}`} value={f.id}>
                          Piso {f.pisoNumero || idx + 1} ({f.name})
                        </option>
                      ))}
                    </select>
                  </div>

                  {(() => {
                    const _tick = selecciones10Tick;
                    void _tick;
                    const resumenMicroReub = marcador10Ref.current.calcularResumenPiso(clavePisoMarcado10);
                    const tieneDestinoValido =
                      celdasSeleccionadasOp.size > 0 || resumenMicroReub.cantidadMicroceldas > 0;
                    return (
                      <>
                        <div className="px-3 py-1.5 rounded-md bg-blue-950/70 border border-blue-700/60 text-xs font-bold">
                          {resumenMicroReub.cantidadMicroceldas > 0 ? (
                            <span className="text-emerald-300 font-black">
                              ✓ {resumenMicroReub.cantidadMicroceldas} micro ({resumenMicroReub.superficieM2.toFixed(2)} m²) marcadas
                            </span>
                          ) : celdasSeleccionadasOp.size > 0 ? (
                            <span className="text-emerald-300 font-black">
                              ✓ {celdasSeleccionadasOp.size} celdas marcadas
                            </span>
                          ) : (
                            <span className="text-amber-300 font-medium">0 celdas marcadas</span>
                          )}
                        </div>

                        <button
                          type="button"
                          className="px-3 py-1.5 rounded-md bg-white/10 hover:bg-white/20 text-white text-xs font-bold transition-all border border-white/20"
                          onClick={cancelarReubicacion}
                        >
                          ✕ Cancelar
                        </button>

                        <button
                          type="button"
                          disabled={!tieneDestinoValido}
                          className="px-3.5 py-1.5 rounded-md bg-blue-500 hover:bg-blue-400 disabled:opacity-40 disabled:hover:bg-blue-500 text-white text-xs font-black transition-all shadow-md flex items-center gap-1.5"
                          onClick={() => manejarReubicarTraslado()}
                        >
                          <Check className="w-3.5 h-3.5" />
                          Confirmar Reubicación
                        </button>
                      </>
                    );
                  })()}
                </div>
              </div>
            )}

            <div className="v4-map-viewport-wrap relative">
              {modoHerramientaOp === 'micro10' && (
                <div
                  data-testid="barra-marcado-10cm"
                  className="absolute top-2 left-3 z-30 flex flex-wrap items-center gap-2 rounded-lg border border-indigo-300 bg-white/95 dark:bg-slate-900/95 px-2.5 py-1.5 shadow-lg backdrop-blur-sm text-xs"
                >
                  <span className="font-bold text-indigo-700 dark:text-indigo-300">Bloque 10 cm:</span>
                  <div className="flex items-center gap-1" role="group" aria-label="Tamaño de bloque submétrico 10 cm">
                    {TAMANOS_MARCADO_10CM.map((tam) => {
                      const activo = tamanoBloque10cm.id === tam.id;
                      return (
                        <button
                          key={tam.id}
                          type="button"
                          data-testid={`btn-micro10-${tam.id}`}
                          title={`${tam.anchoCm}×${tam.largoCm} cm (${tam.areaM2.toFixed(2)} m²)`}
                          onClick={() => {
                            setTamanoBloque10cm(tam);
                            setSubmodoMicro10('pincel');
                          }}
                          className={`px-2 py-0.5 rounded font-semibold transition-colors border ${activo && submodoMicro10 === 'pincel'
                            ? 'bg-indigo-600 text-white border-indigo-700'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-600 hover:bg-indigo-50'
                            }`}
                        >
                          {tam.etiqueta}
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex items-center gap-1 border-l border-slate-300 pl-2" role="group" aria-label="Acción y herramienta de 10 cm">
                    <button
                      type="button"
                      data-testid="btn-micro10-agregar"
                      onClick={() => setAccionTrazoMicro10((prev) => (prev === 'agregar' ? 'auto' : 'agregar'))}
                      className={`px-1.5 py-0.5 rounded text-[11px] font-semibold border ${accionTrazoMicro10 === 'agregar' ? 'bg-emerald-600 text-white border-emerald-700' : 'bg-slate-100 text-slate-700 border-slate-300 hover:bg-emerald-50'}`}
                    >
                      Marcar
                    </button>
                    <button
                      type="button"
                      data-testid="btn-micro10-desmarcar"
                      onClick={() => setAccionTrazoMicro10((prev) => (prev === 'desmarcar' ? 'auto' : 'desmarcar'))}
                      className={`px-1.5 py-0.5 rounded text-[11px] font-semibold border ${accionTrazoMicro10 === 'desmarcar' ? 'bg-rose-600 text-white border-rose-700' : 'bg-slate-100 text-slate-700 border-slate-300 hover:bg-rose-50'}`}
                    >
                      Desmarcar
                    </button>
                    <button
                      type="button"
                      data-testid="btn-micro10-rect"
                      onClick={() => setSubmodoMicro10((prev) => (prev === 'rect' ? 'pincel' : 'rect'))}
                      className={`px-1.5 py-0.5 rounded text-[11px] font-semibold border ${submodoMicro10 === 'rect' ? 'bg-indigo-600 text-white border-indigo-700' : 'bg-slate-100 text-slate-700 border-slate-300 hover:bg-indigo-50'}`}
                      title="Arrastrar un rectángulo a precisión 10 cm"
                    >
                      ▭ Rectángulo 10 cm
                    </button>
                  </div>
                  <span
                    data-testid="resumen-marcado-10cm"
                    data-selecciones-tick={selecciones10Tick}
                    className="font-mono text-[11px] font-semibold text-slate-700 dark:text-slate-200 border-l border-slate-300 pl-2"
                  >
                    {(() => {
                      const res = marcador10Ref.current.calcularResumenPiso(clavePisoMarcado10);
                      return `${res.cantidadMicroceldas} micro (${res.superficieM2.toFixed(2)} m²) · Piso activo`;
                    })()}
                  </span>
                  <button
                    type="button"
                    data-testid="btn-limpiar-micro10"
                    onClick={() => {
                      marcador10Ref.current.limpiarPiso(clavePisoMarcado10);
                      preview10Ref.current = null;
                      ultimoConflicto10MsgRef.current = null;
                      setConflictoBloque10Msg(null);
                      setSelecciones10Tick((t) => t + 1);
                      renderLienzoOperativo();
                    }}
                    className="rounded border border-slate-300 px-1.5 py-0.5 text-[11px] font-medium text-slate-600 hover:bg-slate-100"
                  >
                    Limpiar
                  </button>
                  <span className="text-[10px] text-emerald-700 dark:text-emerald-400 font-medium border-l border-slate-200 pl-2">
                    Persistencia submétrica real 10×10 cm (0,01 m² / microcelda)
                  </span>
                  {conflictoBloque10Msg && (
                    <span
                      data-testid="alerta-conflicto-micro10"
                      className="w-full text-[11px] font-semibold text-red-600 dark:text-red-400"
                    >
                      {conflictoBloque10Msg}
                    </span>
                  )}
                </div>
              )}
              {(panelRegistroOpColapsado || modoEnfoqueOp) && (
                <button
                  type="button"
                  id="btnExpandirPanelRegistroOp"
                  data-testid="btnExpandirPanelRegistroOp"
                  className="floating-panel-toggle right"
                  title="Mostrar panel de registro"
                  onClick={togglePanelRegistroOp}
                >
                  ◀ Registro{celdasSeleccionadasOp.size > 0 ? ` (${celdasSeleccionadasOp.size})` : ''}
                </button>
              )}

              <div
                className="v4-scroll"
                id="v4MapScroll"
                ref={scrollMapRef}
                onScroll={() => {
                  sincronizarMinimapaOp();
                  const el = scrollMapRef.current;
                  if (!el || typeof window === 'undefined' || zoomBurstOpActiveRef.current) return;
                  const prev = ultimoScrollRenderOpRef.current;
                  const excedePanorama = prev.wPx * prev.hPx > 1_100_000;
                  const subMallaActiva = getCellSizeOp() >= 30 || (modoHerramientaOp === 'micro10' && getCellSizeOp() >= 14);
                  if (!excedePanorama && !subMallaActiva) return;
                  if (Math.abs(el.scrollLeft - prev.left) < 1 && Math.abs(el.scrollTop - prev.top) < 1) return;
                  if (rafScrollRenderOpRef.current !== null) return;
                  rafScrollRenderOpRef.current = requestAnimationFrame(() => {
                    rafScrollRenderOpRef.current = null;
                    renderLienzoOperativo();
                  });
                }}
              >
                <div
                  className="relative inline-block flex-shrink-0"
                  style={{
                    width: Math.round(COLS * getCellSizeOp() + PAD_OP * 2),
                    height: Math.round(ROWS * getCellSizeOp() + PAD_OP * 2),
                    margin: '0 auto',
                  }}
                >
                  <canvas
                    id="v4MapCanvas"
                    ref={canvasMapRef}
                    tabIndex={0}
                    style={{
                      cursor:
                        arrastreOpPanRef.current
                          ? 'grabbing'
                          : modoHerramientaOp === 'pan' || espacioPresionado
                            ? 'grab'
                            : 'crosshair',
                    }}
                    onPointerDown={manejarPointerDownOp}
                    onPointerMove={manejarPointerMoveOp}
                    onPointerUp={manejarPointerUpOp}
                    onPointerCancel={manejarPointerUpOp}
                    onPointerLeave={() => {
                      if (preview10Ref.current !== null) {
                        preview10Ref.current = null;
                        renderLienzoOperativo();
                      }
                    }}
                    onDoubleClick={(e) => {
                      if (!canvasMapRef.current || !almacenActivo || modoSalidaLienzoPrincipal) return;
                      const hit = obtenerIndiceDesdePuntero(canvasMapRef.current, e);
                      if (hit === null) return;
                      if (mapaOcupacionNivel.get(hit)) return;
                      const zonaHit = mapeoGruposPorCelda[hit];
                      if (zonaHit) {
                        enfocarZonaOperativa(zonaHit.id);
                      }
                    }}
                  />

                  {/* BALIZA GPS ÚNICA SINCRONIZADA (IMG1/IMG4/IMG7: cuadrantes pintados en canvas) */}
                  {datosBalizaGps && (
                    <div className="absolute inset-0 pointer-events-none z-20">
                      {/* PIN / BALIZA GPS FLOTANTE CON ONDAS DE SONAR */}
                      <div
                        id="v4GpsBeaconPin"
                        data-historico={datosBalizaGps.esHistorico ? 'true' : 'false'}
                        className="absolute z-30 -translate-x-1/2 -translate-y-[calc(100%+6px)] flex flex-col items-center select-none pointer-events-none"
                        style={{
                          left: datosBalizaGps.beaconX,
                          top: Math.max(54, datosBalizaGps.beaconY),
                        }}
                        title={`Ubicación GPS: Ingreso ${datosBalizaGps.ingreso.number} · ${datosBalizaGps.ingreso.product}`}
                      >
                        {/* Badge con N° de Ingreso, Zona y Estado */}
                        <div
                          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-white text-[11px] font-bold shadow-2xl border-2 backdrop-blur-sm whitespace-nowrap mb-1 transition-all duration-200 ${datosBalizaGps.esHistorico
                            ? 'bg-slate-900/95 border-emerald-400'
                            : 'bg-marino-900/95 dark:bg-marino-800/95 border-blue-400'
                            }`}
                        >
                          <span className="flex h-2 w-2 relative">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75"></span>
                            <span className="relative inline-flex rounded-full h-2 w-2 bg-blue-500"></span>
                          </span>
                          <span>📍 Ingreso {datosBalizaGps.ingreso.number}</span>
                          {datosBalizaGps.esHistorico && (
                            <span className="px-2 py-0.5 rounded bg-emerald-600 text-[10px] text-white font-bold border border-emerald-400/60">
                              Histórico · Salida Completa
                            </span>
                          )}
                          {datosBalizaGps.zona && (
                            <span className="px-2 py-0.5 rounded bg-blue-600 text-[10px] text-white font-bold border border-blue-400/60 shadow-xs">
                              Zona: {datosBalizaGps.zona.name}
                            </span>
                          )}
                          <span className="text-[10px] text-blue-300 font-medium">
                            ({datosBalizaGps.coords.length} celdas{datosBalizaGps.esHistorico ? ' hist.' : ''})
                          </span>
                        </div>

                        {/* Icono de GPS / Baliza con ondas concéntricas */}
                        <div className="relative flex items-center justify-center pointer-events-none">
                          <div className="absolute w-8 h-8 rounded-full bg-blue-500/40 animate-ping pointer-events-none"></div>
                          <div className="absolute w-12 h-12 rounded-full bg-blue-500/20 animate-pulse pointer-events-none"></div>
                          <div className="relative z-10 p-1.5 rounded-full bg-blue-600 text-white shadow-lg ring-2 ring-white">
                            <MapPin className="w-4 h-4 fill-white stroke-blue-700" />
                          </div>
                          {/* Triángulo inferior del pin */}
                          <div className="w-0 h-0 border-l-[5px] border-l-transparent border-r-[5px] border-r-transparent border-t-[7px] border-t-blue-600 -mt-[1px]"></div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* MINIMAPA FLOTANTE SINCRONIZADO EN PLANO & CUADRANTES (HAL-067) */}
              {minimapaOpVisible ? (
                <div
                  id="v4Minimap"
                  data-testid="v4Minimap"
                  className="cad-minimap"
                  aria-label="Minimapa operativo de navegación"
                >
                  <div className="cad-minimap-header">
                    <span>Minimapa</span>
                    <button
                      type="button"
                      id="btnCloseMinimapOp"
                      data-testid="btnCloseMinimapOp"
                      className="minimap-close-btn"
                      title="Ocultar minimapa"
                      onClick={() => setMinimapaOpVisible(false)}
                    >
                      ✕
                    </button>
                  </div>
                  <svg
                    id="v4MinimapSvg"
                    data-testid="v4MinimapSvg"
                    viewBox={`0 0 ${COLS} ${ROWS}`}
                    className="cad-minimap-svg"
                    onClick={(e) => {
                      cancelarAnimacionCamara();
                      const rect = e.currentTarget.getBoundingClientRect();
                      const clickXRatio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                      const clickYRatio = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
                      const el = scrollMapRef.current;
                      const canvas = canvasMapRef.current;
                      if (!el || !canvas) return;
                      const elRect = el.getBoundingClientRect();
                      const canvasRect = canvas.getBoundingClientRect();
                      const gridW = Math.max(1, canvasRect.width - PAD_OP * 2);
                      const gridH = Math.max(1, canvasRect.height - PAD_OP * 2);
                      const targetViewportX = (canvasRect.left - elRect.left) + PAD_OP + clickXRatio * gridW;
                      const targetViewportY = (canvasRect.top - elRect.top) + PAD_OP + clickYRatio * gridH;
                      const targetX = el.scrollLeft + targetViewportX - elRect.width / 2;
                      const targetY = el.scrollTop + targetViewportY - elRect.height / 2;
                      const prefersReduced =
                        typeof window !== 'undefined' &&
                        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
                      el.scrollTo({
                        left: Math.max(0, targetX),
                        top: Math.max(0, targetY),
                        behavior: prefersReduced ? 'auto' : 'smooth',
                      });
                      sincronizarMinimapaOp();
                    }}
                  >
                    <rect x="0" y="0" width={COLS} height={ROWS} fill="#f1f5f9" stroke="#94a3b8" strokeWidth="0.8" />
                    {gruposNivelActual.map((g) => {
                      const lim = limitesPorGrupo.get(g.id);
                      if (!lim) return null;
                      return (
                        <rect
                          key={`v4-mini-${g.id}`}
                          x={lim.minc}
                          y={lim.minr}
                          width={lim.maxc - lim.minc + 1}
                          height={lim.maxr - lim.minr + 1}
                          fill={TYPES[g.type]?.color || '#94a3b8'}
                          opacity={g.id === zonaSeleccionadaId || g.id === zonaEnfocadaTemporal ? 0.95 : 0.60}
                        />
                      );
                    })}
                    {Array.from(mapaOcupacionNivel.keys()).map((ci) => (
                      <rect
                        key={`v4-mini-occ-${ci}`}
                        x={ci % COLS}
                        y={Math.floor(ci / COLS)}
                        width={1}
                        height={1}
                        fill="#efb151"
                      />
                    ))}
                    {Array.from(celdasSeleccionadasOp).map((ci) => (
                      <rect
                        key={`v4-mini-sel-${ci}`}
                        x={ci % COLS}
                        y={Math.floor(ci / COLS)}
                        width={1}
                        height={1}
                        fill="#2467e9"
                      />
                    ))}
                    <rect
                      id="v4MinimapViewport"
                      x={0}
                      y={0}
                      width={COLS}
                      height={ROWS}
                      fill="rgba(37, 99, 235, 0.2)"
                      stroke="#2563eb"
                      strokeWidth="1.2"
                    />
                  </svg>
                </div>
              ) : (
                <button
                  type="button"
                  id="btnToggleMinimapOp"
                  data-testid="btnToggleMinimapOp"
                  className="btn-show-minimap"
                  title="Mostrar minimapa"
                  onClick={() => setMinimapaOpVisible(true)}
                >
                  🗺 Minimapa
                </button>
              )}
            </div>

            <div className="v4-legend">
              <span>
                <i style={{ background: '#dce7ff' }}></i> Estiba disponible
              </span>
              <span>
                <i style={{ background: '#2c67e9' }}></i> Selección nueva
              </span>
              <span>
                <i style={{ background: '#f0aa3d' }}></i> Con mercancía
              </span>
              <span>
                <i style={{ background: '#ffe1e5' }}></i> Bloqueada
              </span>
              <span>
                <i style={{ background: '#e3edfa' }}></i> Pasillo / otros usos
              </span>
            </div>

            <div className="v4-selected-note" id="v4CanvasHint">
              {pistaOp ||
                (celdasSeleccionadasOp.size
                  ? `${celdasSeleccionadasOp.size} cuadrante(s) listos para registro. Grupo: ${zonaEstibaSeleccionada?.name || '—'
                  }.`
                  : 'Haz clic o arrastra sobre cuadrados libres de una misma zona de estiba para seleccionarlos.')}
            </div>
          </div>

          {/* PANEL LATERAL DE REGISTRO / CAPACIDAD / BUSCADOR (W-04, W-08 & V09) */}
          <aside className={`v4-intake-panel card ${panelRegistroOpColapsado || modoEnfoqueOp ? 'colapsada' : ''}`}>
            {!modoReubicacion && (
              <div className="v9-side-tabs" role="tablist" aria-label="Vistas del panel lateral">
                <button
                  type="button"
                  id="tabSideRegistro"
                  data-testid="tabSideRegistro"
                  role="tab"
                  aria-selected={vistaPanelLateralOp === 'registro'}
                  className={vistaPanelLateralOp === 'registro' ? 'active' : ''}
                  onClick={() => setVistaPanelLateralOp('registro')}
                >
                  📋 Registro
                </button>
                <button
                  type="button"
                  id="tabSideCapacidad"
                  data-testid="tabSideCapacidad"
                  role="tab"
                  aria-selected={vistaPanelLateralOp === 'capacidad'}
                  className={vistaPanelLateralOp === 'capacidad' ? 'active' : ''}
                  onClick={() => setVistaPanelLateralOp('capacidad')}
                >
                  📐 Capacidad
                </button>
                <button
                  type="button"
                  id="tabSideBuscador"
                  data-testid="tabSideBuscador"
                  role="tab"
                  aria-selected={vistaPanelLateralOp === 'buscador'}
                  className={vistaPanelLateralOp === 'buscador' ? 'active' : ''}
                  onClick={() => {
                    setVistaPanelLateralOp('buscador');
                    setModoMapaOp('disponibilidad');
                  }}
                >
                  🔍 Espacios
                </button>
              </div>
            )}

            {vistaPanelLateralOp === 'capacidad' && !modoReubicacion ? (
              <div data-testid="panel-capacidad-zonas-m03" className="space-y-3 text-xs">
                <div className="v4-aside-heading">
                  <div>
                    <h2>Capacidad y Medidas por Zona</h2>
                    <small>Comparativa exacta: Modelo Geométrico CAD vs. Malla 0,50 m (0,25 m²)</small>
                  </div>
                  <span className="v4-mode-pill">MÉTRICAS</span>
                </div>

                {medicionOp && (
                  <div className="rounded-lg border border-sky-200 bg-sky-50 p-2.5 text-[11px] dark:border-sky-800 dark:bg-sky-950/40">
                    <div className="flex items-center justify-between font-bold text-sky-900 dark:text-sky-200">
                      <span>📏 Medición en plano</span>
                      <button
                        type="button"
                        className="text-[10px] underline"
                        onClick={() => setMedicionOp(null)}
                      >
                        Limpiar
                      </button>
                    </div>
                    {(() => {
                      const filas = Math.abs(medicionOp.filaFin - medicionOp.filaInicio) + 1;
                      const cols = Math.abs(medicionOp.colFin - medicionOp.colInicio) + 1;
                      const aM = (cols * 0.5).toFixed(2);
                      const lM = (filas * 0.5).toFixed(2);
                      const perM = (2 * (cols * 0.5 + filas * 0.5)).toFixed(2);
                      const sM2 = (filas * cols * 0.25).toFixed(2);
                      return (
                        <div className="mt-1 grid grid-cols-2 gap-1 text-slate-700 dark:text-slate-300">
                          <div><b>Ancho × Largo:</b> {aM} × {lM} m</div>
                          <div><b>Perímetro:</b> {perM} m</div>
                          <div><b>Sup. Operativa:</b> {sM2} m²</div>
                          <div><b>Cuadrantes:</b> {filas * cols}</div>
                        </div>
                      );
                    })()}
                  </div>
                )}

                <div className="v4-field v4-field-wide">
                  <label htmlFor="selectZonaCapacidad">Inspeccionar Zona del Piso {metricasPisoActivo.pisoNumero}:</label>
                  <select
                    id="selectZonaCapacidad"
                    data-testid="selectZonaCapacidad"
                    value={
                      zonaCapacidadInspeccionId ||
                      zonaSeleccionadaId ||
                      metricasPisoActivo.zonas?.[0]?.id ||
                      ''
                    }
                    onChange={(e) => {
                      setZonaCapacidadInspeccionId(e.target.value);
                      if (e.target.value) enfocarZonaOperativa(e.target.value);
                    }}
                  >
                    {(metricasPisoActivo.zonas || []).map((z: any) => (
                      <option key={`cap-z-${z.id}`} value={z.id}>
                        {z.nombre} ({z.habilitadaParaEstiba ? 'Estiba' : z.tipo} · {z.porcentajeOcupacion}% ocup.)
                      </option>
                    ))}
                  </select>
                </div>

                {(() => {
                  const idBuscado =
                    zonaCapacidadInspeccionId ||
                    zonaSeleccionadaId ||
                    metricasPisoActivo.zonas?.[0]?.id;
                  const z = (metricasPisoActivo.zonas || []).find((x: any) => x.id === idBuscado);
                  if (!z) {
                    return <p className="text-slate-500">No hay zonas configuradas en este piso.</p>;
                  }
                  return (
                    <div className="space-y-2.5" data-testid="detalle-zona-capacidad-m03">
                      <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/50">
                        <div className="flex items-center justify-between">
                          <strong className="text-sm text-slate-900 dark:text-white">{z.nombre}</strong>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${z.habilitadaParaEstiba
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                              : 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-300'
                              }`}
                          >
                            {z.habilitadaParaEstiba ? 'Estiba Habilitada' : z.tipo}
                          </span>
                        </div>
                        <div className="mt-2 grid grid-cols-2 gap-2 text-[11px]">
                          <div>
                            <span className="text-slate-500">Modelo Geométrico CAD:</span>
                            <div className="font-bold text-slate-900 dark:text-white">
                              {z.anchoGeometricoM} × {z.largoGeometricoM} m ({z.superficieGeometricaM2} m²)
                            </div>
                          </div>
                          <div>
                            <span className="text-slate-500">Modelo Operativo (0,25 m²):</span>
                            <div className="font-bold text-slate-900 dark:text-white">
                              {z.superficieOperativaM2} m² ({z.cuadrantesTotales} cel.)
                            </div>
                          </div>
                          <div>
                            <span className="text-slate-500">Área Ocupada:</span>
                            <div className="font-bold text-amber-700 dark:text-amber-400">
                              {z.superficieOcupadaM2} m² ({z.cuadrantesOcupados} cel.)
                            </div>
                          </div>
                          <div>
                            <span className="text-slate-500">Área Disponible:</span>
                            <div className="font-bold text-emerald-700 dark:text-emerald-400">
                              {z.superficieLibreM2} m² ({z.cuadrantesDisponibles} cel.)
                            </div>
                          </div>
                          <div>
                            <span className="text-slate-500">Perímetro CAD:</span>
                            <div className="font-semibold">{z.perimetroGeometricoM} m</div>
                          </div>
                          <div>
                            <span className="text-slate-500">Mayor bloque libre:</span>
                            <div className="font-semibold">
                              {z.mayorEspacioRectangularContinuo
                                ? `${z.mayorEspacioRectangularContinuo.anchoM}×${z.mayorEspacioRectangularContinuo.largoM} m (${z.mayorEspacioRectangularContinuo.superficieM2} m²)`
                                : 'Sin bloque continuo'}
                            </div>
                          </div>
                        </div>
                      </div>

                      {z.restricciones?.length > 0 && (
                        <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-2 text-[11px] text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-300">
                          <strong>Restricciones y observaciones:</strong>
                          <ul className="mt-1 list-disc pl-4">
                            {z.restricciones.map((r: string, idx: number) => (
                              <li key={`zrest-${idx}`}>{r}</li>
                            ))}
                          </ul>
                        </div>
                      )}

                      <div className="rounded-lg border border-slate-200 bg-white p-2.5 dark:border-slate-700 dark:bg-slate-900">
                        <strong className="block text-[11px] text-slate-700 dark:text-slate-200">
                          Ingresos activos en esta zona ({z.ingresosActivos?.length || 0})
                        </strong>
                        {(!z.ingresosActivos || z.ingresosActivos.length === 0) ? (
                          <p className="mt-1 text-[11px] text-slate-500">Sin mercancía activa ubicada actualmente.</p>
                        ) : (
                          <div className="mt-1.5 max-h-40 space-y-1.5 overflow-y-auto">
                            {z.ingresosActivos.map((ingZ: any) => (
                              <div
                                key={`z-ing-${ingZ.movimientoId}`}
                                className="flex items-center justify-between rounded border border-slate-100 bg-slate-50 px-2 py-1 text-[11px] dark:border-slate-800 dark:bg-slate-800/40"
                              >
                                <div className="min-w-0">
                                  <div className="truncate font-bold">{ingZ.numeroIngreso}</div>
                                  <div className="truncate text-[10px] text-slate-500">
                                    {ingZ.clienteNombre} · {ingZ.cuadrantes} cel. ({ingZ.superficieOperativaM2} m²)
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  className="btn"
                                  style={{ padding: '2px 6px', fontSize: '10px' }}
                                  onClick={() => {
                                    const target = ingresos.find(
                                      (i) => i.movimientoId === ingZ.movimientoId || i.id === ingZ.movimientoId,
                                    );
                                    if (target) {
                                      setVistaPanelLateralOp('registro');
                                      enfocarIngresoGps(target, false);
                                    }
                                  }}
                                >
                                  📍 Ver
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })()}
              </div>
            ) : vistaPanelLateralOp === 'buscador' && !modoReubicacion ? (
              <div data-testid="panel-buscador-espacios-m03" className="space-y-3 text-xs">
                <div className="v4-aside-heading">
                  <div>
                    <h2>Buscador de Espacios Disponibles</h2>
                    <small>Localiza bloques rectangulares continuos válidos para estiba.</small>
                  </div>
                  <span className="v4-mode-pill">ESPACIOS</span>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    data-testid="btnPresetBuscar3x4"
                    className="btn"
                    style={{ padding: '3px 7px', fontSize: '10px' }}
                    onClick={() => {
                      setBusqAnchoM('3');
                      setBusqLargoM('4');
                      setBusqSuperficieM2('');
                      ejecutarBusquedaEspacios({ anchoMinimoM: 3, largoMinimoM: 4, superficieMinimaM2: undefined });
                    }}
                  >
                    3 × 4 m
                  </button>
                  <button
                    type="button"
                    data-testid="btnPresetBuscar12m2"
                    className="btn"
                    style={{ padding: '3px 7px', fontSize: '10px' }}
                    onClick={() => {
                      setBusqAnchoM('');
                      setBusqLargoM('');
                      setBusqSuperficieM2('12');
                      ejecutarBusquedaEspacios({ anchoMinimoM: undefined, largoMinimoM: undefined, superficieMinimaM2: 12 });
                    }}
                  >
                    12 m² continuos
                  </button>
                  <button
                    type="button"
                    data-testid="btnPresetBuscarMayor"
                    className="btn"
                    style={{ padding: '3px 7px', fontSize: '10px' }}
                    onClick={() => {
                      setBusqAnchoM('');
                      setBusqLargoM('');
                      setBusqSuperficieM2('');
                      ejecutarBusquedaEspacios({ anchoMinimoM: undefined, largoMinimoM: undefined, superficieMinimaM2: undefined });
                    }}
                  >
                    Mayor disponible
                  </button>
                </div>

                <div className="v4-fields">
                  <div className="v4-field">
                    <label htmlFor="inputBuscarAnchoM">Ancho (m)</label>
                    <input
                      id="inputBuscarAnchoM"
                      data-testid="inputBuscarAnchoM"
                      type="number"
                      step="0.1"
                      min="0.1"
                      placeholder="Ej.: 1.3"
                      value={busqAnchoM}
                      onChange={(e) => setBusqAnchoM(e.target.value)}
                    />
                  </div>
                  <div className="v4-field">
                    <label htmlFor="inputBuscarLargoM">Largo (m)</label>
                    <input
                      id="inputBuscarLargoM"
                      data-testid="inputBuscarLargoM"
                      type="number"
                      step="0.1"
                      min="0.1"
                      placeholder="Ej.: 2.4"
                      value={busqLargoM}
                      onChange={(e) => setBusqLargoM(e.target.value)}
                    />
                  </div>
                  <div className="v4-field">
                    <label htmlFor="inputBuscarSuperficieM2">Superficie (m²)</label>
                    <input
                      id="inputBuscarSuperficieM2"
                      data-testid="inputBuscarSuperficieM2"
                      type="number"
                      step="0.01"
                      min="0.01"
                      placeholder="Ej.: 3.12"
                      value={busqSuperficieM2}
                      onChange={(e) => setBusqSuperficieM2(e.target.value)}
                    />
                  </div>
                  <div className="v4-field">
                    <label htmlFor="selectBuscarPiso">Piso</label>
                    <select
                      id="selectBuscarPiso"
                      data-testid="selectBuscarPiso"
                      value={busqPiso}
                      onChange={(e) => setBusqPiso(e.target.value)}
                    >
                      <option value="">Todos los pisos</option>
                      {(almacenActivo?.floors || []).map((fl) => (
                        <option key={`bp-${fl.id}`} value={fl.id}>
                          Piso {fl.pisoNumero} · {fl.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="v4-field v4-field-wide">
                    <label htmlFor="inputBuscarZona">Filtrar por Zona (opcional)</label>
                    <input
                      id="inputBuscarZona"
                      data-testid="inputBuscarZona"
                      type="text"
                      placeholder="Ej.: SC, Galpón B, C-2A..."
                      value={busqZona}
                      onChange={(e) => setBusqZona(e.target.value)}
                    />
                  </div>
                </div>

                <label className="flex cursor-pointer items-center gap-2 text-[11px] text-slate-600 dark:text-slate-300">
                  <input
                    id="checkPermitirRotacion"
                    data-testid="checkPermitirRotacion"
                    type="checkbox"
                    checked={busqPermitirRotacion}
                    onChange={(e) => setBusqPermitirRotacion(e.target.checked)}
                  />
                  Permitir rotación de orientación (ancho ↔ largo)
                </label>

                <button
                  type="button"
                  id="btnEjecutarBusquedaEspacio"
                  data-testid="btnEjecutarBusquedaEspacio"
                  disabled={buscandoEspacios}
                  className="btn primary btn-wide"
                  onClick={() => ejecutarBusquedaEspacios()}
                >
                  {buscandoEspacios ? 'Analizando cuadrícula...' : '🔍 Buscar espacio continuo'}
                </button>

                {resultadoBusquedaEspacios && (
                  <div data-testid="resultados-busqueda-espacios" className="space-y-2 pt-1">
                    {!resultadoBusquedaEspacios.cumpleCriterios ? (
                      <div className="rounded-lg border border-rose-200 bg-rose-50 p-2.5 text-[11px] text-rose-800 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-300">
                        <strong>Sin bloque continuo compatible ({resultadoBusquedaEspacios.motivoSinEspacioContinuo}).</strong>
                        <p className="mt-1">
                          Superficie libre total: {resultadoBusquedaEspacios.superficieLibreTotalEvaluadaM2} m² · Mayor bloque continuo: {resultadoBusquedaEspacios.mayorBloqueContinuoEncontradoM2} m².
                        </p>
                      </div>
                    ) : (
                      <div className="max-h-56 space-y-1.5 overflow-y-auto">
                        {resultadoBusquedaEspacios.alternativas.map((alt: any, idx: number) => (
                          <div
                            key={`alt-esp-${idx}`}
                            className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-2 dark:border-emerald-900/50 dark:bg-emerald-950/20"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <strong className="text-[11px] text-emerald-950 dark:text-emerald-200">
                                {alt.zonaNombre} (Piso {alt.pisoNumero})
                              </strong>
                              <span className="rounded bg-emerald-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                                {alt.anchoM}×{alt.largoM} m
                              </span>
                            </div>
                            <div className="mt-1 text-[10px] text-slate-600 dark:text-slate-300">
                              {alt.superficieM2} m² ({alt.cuadrantes} cel.) · {alt.codigoInicio} a {alt.codigoFin}
                              {alt.rotado ? ' · Orientación rotada' : ''}
                            </div>
                            <div className="mt-1.5 flex gap-1.5">
                              <button
                                type="button"
                                id={`btnEnfocarCandidato-${idx}`}
                                data-testid={`btnEnfocarCandidato-${idx}`}
                                className="btn"
                                style={{ padding: '3px 7px', fontSize: '10px' }}
                                onClick={() => enfocarCandidatoEspacial(alt)}
                              >
                                🎯 Enfocar en plano
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                    {resultadoBusquedaEspacios.advertenciasTecnicas?.length > 0 && (
                      <p className="text-[10px] text-slate-500">
                        ℹ️ {resultadoBusquedaEspacios.advertenciasTecnicas[0]}
                      </p>
                    )}
                  </div>
                )}
              </div>
            ) : modoReubicacion && ingresoParaTraslado ? (
              <div className="v4-context-card" style={{ padding: '6px 2px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', borderBottom: '1px solid #e2e8f0', paddingBottom: '10px' }}>
                  <div>
                    <span style={{ fontSize: '10px', fontWeight: 800, textTransform: 'uppercase', color: '#2563eb', letterSpacing: '0.05em' }}>
                      🔄 Reubicación en Curso
                    </span>
                    <h2 style={{ margin: '3px 0 0', fontSize: '18px', fontWeight: 800, color: '#0f172a' }}>
                      Ingreso {ingresoParaTraslado.number}
                    </h2>
                  </div>
                  <button
                    type="button"
                    className="btn"
                    style={{ fontSize: '11px', padding: '4px 8px' }}
                    onClick={cancelarReubicacion}
                  >
                    ✕ Cancelar
                  </button>
                </div>

                <div style={{ background: '#f8fafc', padding: '12px', borderRadius: '8px', fontSize: '12px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <div>
                    <span style={{ color: '#64748b', fontSize: '10px', textTransform: 'uppercase' }}>Mercancía:</span>
                    <div style={{ fontWeight: 700, color: '#1e293b' }}>{ingresoParaTraslado.product} ({ingresoParaTraslado.client})</div>
                  </div>
                  <div>
                    <span style={{ color: '#64748b', fontSize: '10px', textTransform: 'uppercase' }}>Ubicación de origen:</span>
                    <div style={{ fontWeight: 700, color: '#1e293b' }}>
                      Piso {ingresoParaTraslado.level} · {ingresoParaTraslado.cells.length} cuadrante(s)
                    </div>
                  </div>
                </div>

                <div className="field">
                  <label style={{ fontSize: '11px', fontWeight: 700, color: '#475569' }}>Piso Destino *</label>
                  <select
                    value={nivelDestinoTraslado}
                    onChange={(e) => {
                      const nuevoNivel = e.target.value;
                      setNivelDestinoTraslado(nuevoNivel);
                      setNivelActivo(nuevoNivel);
                      setCeldasSeleccionadasOp(new Set());
                      marcador10Ref.current.limpiarPiso(clavePisoMarcado10);
                      setSelecciones10Tick((t) => t + 1);
                      setZonaSeleccionadaId(null);
                    }}
                  >
                    {(almacenActivo?.floors || []).map((f, idx) => (
                      <option key={`reub-side-fl-${f.id}-${idx}`} value={f.id}>
                        Piso {f.pisoNumero || idx + 1} · {f.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div style={{ background: '#f1f5f9', padding: '10px', borderRadius: '8px', fontSize: '12px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ color: '#475569', fontWeight: 600 }}>Ubicación Destino:</span>
                    <span style={{ fontWeight: 800, color: celdasSeleccionadasOp.size > 0 || microResumenPisoActual.cantidadMicroceldas > 0 ? '#15803d' : '#b91c1c' }}>
                      {microResumenPisoActual.cantidadMicroceldas > 0
                        ? `${microResumenPisoActual.cantidadMicroceldas} micro (${microResumenPisoActual.superficieM2.toFixed(2)} m²)`
                        : celdasSeleccionadasOp.size > 0
                          ? `${celdasSeleccionadasOp.size} cuadrantes (${(celdasSeleccionadasOp.size * 0.25).toFixed(2)} m²)`
                          : '⚠️ Ninguno (Marca en el plano)'}
                    </span>
                  </div>
                  {celdasSeleccionadasOp.size > 0 && (
                    <div className="v4-cell-tags" style={{ maxHeight: '80px', overflowY: 'auto', marginTop: '6px' }}>
                      {[...celdasSeleccionadasOp].map((c) => (
                        <em key={c} style={{ background: '#dbeafe', borderColor: '#93c5fd', color: '#1d4ed8', fontWeight: 600 }}>
                          {labels(c)}
                        </em>
                      ))}
                    </div>
                  )}
                  {celdasSeleccionadasOp.size > 0 && celdasSeleccionadasOp.size !== ingresoParaTraslado.cells.length && (
                    <p style={{ margin: '6px 0 0', fontSize: '11px', color: '#2563eb' }}>
                      ℹ️ Redistribución libre: De {ingresoParaTraslado.cells.length} a {celdasSeleccionadasOp.size} celdas.
                    </p>
                  )}
                </div>

                <div className="field">
                  <label style={{ fontSize: '11px', fontWeight: 700, color: '#475569' }}>Motivo de la reubicación</label>
                  <textarea
                    placeholder="Ej.: Optimización de estiba por rotación de carga"
                    value={motivoTraslado}
                    onChange={(e) => setMotivoTraslado(e.target.value)}
                    rows={2}
                  />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginTop: '4px' }}>
                  <button
                    type="button"
                    className="btn"
                    onClick={cancelarReubicacion}
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    className="btn primary"
                    disabled={celdasSeleccionadasOp.size === 0 && microResumenPisoActual.cantidadMicroceldas === 0}
                    onClick={() => manejarReubicarTraslado()}
                  >
                    Confirmar
                  </button>
                </div>
              </div>
            ) : ingresoEnfocadoId && ingresos.find((i) => i.id === ingresoEnfocadoId || i.movimientoId === ingresoEnfocadoId) ? (
              (() => {
                const inf = ingresos.find((i) => i.id === ingresoEnfocadoId || i.movimientoId === ingresoEnfocadoId)!;
                const saldoCard = inf.saldoDisponible !== undefined ? inf.saldoDisponible : inf.qty;
                const sinSaldoCard = saldoCard <= 0 || inf.estadoLogistico === 'salida_completa';
                const celdasCard = !sinSaldoCard && inf.cuadrantesDetalle && inf.cuadrantesDetalle.length > 0
                  ? inf.cuadrantesDetalle
                  : !sinSaldoCard && inf.cells.length > 0
                    ? inf.cells.map((c) => ({ fila: Math.floor(c / COLS), columna: c % COLS, codigo: labels(c) }))
                    : (inf.cuadrantesHistoricos || []);
                return (
                  <div className="v4-context-card" style={{ padding: '6px 2px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', borderBottom: '1px solid #e2e8f0', paddingBottom: '10px' }}>
                      <div>
                        <span
                          style={{
                            fontSize: '10px',
                            fontWeight: 800,
                            textTransform: 'uppercase',
                            color: sinSaldoCard ? '#047857' : '#2563eb',
                            letterSpacing: '0.05em',
                          }}
                        >
                          {sinSaldoCard ? '● Histórico · Salida Completa (Solo lectura)' : '● Mercancía Ubicada en Celda'}
                        </span>
                        <h2 style={{ margin: '3px 0 0', fontSize: '18px', fontWeight: 800, color: '#0f172a' }}>
                          Ingreso {inf.number}
                        </h2>
                      </div>
                      <button
                        type="button"
                        className="btn"
                        style={{ fontSize: '11px', padding: '4px 8px' }}
                        onClick={() => cerrarEnfoqueGps(true)}
                      >
                        ✕ Nuevo registro
                      </button>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', background: '#f8fafc', padding: '12px', borderRadius: '8px', fontSize: '12px' }}>
                      <div>
                        <span style={{ color: '#64748b', fontSize: '10px', textTransform: 'uppercase' }}>Cliente / Propietario:</span>
                        <div style={{ fontWeight: 700, color: '#1e293b' }}>{inf.client}</div>
                        {inf.clienteRuc && (
                          <div style={{ fontSize: '11px', color: '#475569', fontFamily: 'monospace' }}>RUC: {inf.clienteRuc}</div>
                        )}
                      </div>
                      <div>
                        <span style={{ color: '#64748b', fontSize: '10px', textTransform: 'uppercase' }}>Producto:</span>
                        <div style={{ fontWeight: 700, color: '#1e293b' }}>{inf.product}</div>
                      </div>
                      {inf.viaTransporte && (
                        <div>
                          <span style={{ color: '#64748b', fontSize: '10px', textTransform: 'uppercase' }}>Transporte:</span>
                          <div style={{ fontWeight: 600, color: '#1e293b' }}>
                            {inf.viaTransporte} {inf.tipoDocumentoTransporte ? `· ${inf.tipoDocumentoTransporte}` : ''} {inf.numeroDocumentoTransporte || ''}
                          </div>
                        </div>
                      )}
                      {Array.isArray(inf.placasTransporte) && inf.placasTransporte.length > 0 && (
                        <div>
                          <span style={{ color: '#64748b', fontSize: '10px', textTransform: 'uppercase' }}>Placas:</span>
                          <div style={{ fontWeight: 700, color: '#1d4ed8', fontFamily: 'monospace' }}>
                            {inf.placasTransporte.join(', ')}
                          </div>
                        </div>
                      )}
                      <div>
                        <span style={{ color: '#64748b', fontSize: '10px', textTransform: 'uppercase' }}>Cantidad Original:</span>
                        <div style={{ fontWeight: 700 }}>{inf.qty} {inf.unit}</div>
                      </div>
                      <div>
                        <span style={{ color: '#64748b', fontSize: '10px', textTransform: 'uppercase' }}>Saldo Disponible:</span>
                        <div
                          style={{
                            fontWeight: 800,
                            color: (inf.saldoDisponible !== undefined ? inf.saldoDisponible : inf.qty) > 0 ? '#15803d' : '#dc2626',
                          }}
                        >
                          {inf.saldoDisponible !== undefined ? inf.saldoDisponible : inf.qty} {inf.unit}
                          {(inf.saldoDisponible !== undefined ? inf.saldoDisponible : inf.qty) <= 0 && ' (Agotado)'}
                        </div>
                      </div>
                      <div>
                        <span style={{ color: '#64748b', fontSize: '10px', textTransform: 'uppercase' }}>Nivel / Superficie:</span>
                        <div style={{ fontWeight: 700 }}>
                          {(() => {
                            const microCard = (celdasCard || []).reduce(
                              (acc: number, c: any) => acc + contarBits25(c.mascaraSubceldas ?? MASCARA_COMPLETA_25),
                              0,
                            );
                            const areaCardM2 = (microCard * 0.01).toFixed(2);
                            return `Piso ${inf.level} (${celdasCard.length} ${sinSaldoCard ? 'cel. hist.' : 'cel.'} · ${microCard} micro = ${areaCardM2} m²)`;
                          })()}
                        </div>
                      </div>
                      <div>
                        <span style={{ color: '#64748b', fontSize: '10px', textTransform: 'uppercase' }}>Fecha de Registro:</span>
                        <div>{inf.date}</div>
                      </div>
                    </div>

                    <div>
                      <span style={{ fontSize: '11px', color: '#64748b', fontWeight: 600, display: 'block', marginBottom: '5px' }}>
                        {sinSaldoCard
                          ? 'Cuadrantes históricos ocupados (ya liberados):'
                          : 'Cuadrantes físicos y microceldas ocupadas:'}
                      </span>
                      {!sinSaldoCard && (() => {
                        const coexistentes = new Map<string, IngresoDepositoV05>();
                        for (const c of celdasCard as any[]) {
                          const ci = Number(c.fila) * COLS + Number(c.columna);
                          const lista = mapaOcupantesPorCeldaNivel.get(ci) || [];
                          for (const it of lista) {
                            if (it.ingreso.id !== inf.id) {
                              coexistentes.set(it.ingreso.id, it.ingreso);
                            }
                          }
                        }
                        if (coexistentes.size === 0) return null;
                        return (
                          <div
                            data-testid="coexistentes-cuadrante"
                            style={{ marginBottom: '6px', padding: '6px 8px', borderRadius: '6px', background: '#eff6ff', border: '1px solid #bfdbfe', fontSize: '11px' }}
                          >
                            <div style={{ fontWeight: 700, color: '#1e40af', marginBottom: '4px' }}>
                              Coexistencia 10 cm en este cuadrante:
                            </div>
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                              {Array.from(coexistentes.values()).map((otro) => (
                                <button
                                  key={otro.id}
                                  type="button"
                                  data-testid={`btn-coexistente-${otro.number}`}
                                  onClick={() => setIngresoEnfocadoId(otro.id)}
                                  style={{ padding: '2px 7px', borderRadius: '4px', background: '#ffffff', border: '1px solid #93c5fd', color: '#1d4ed8', fontWeight: 700, cursor: 'pointer' }}
                                >
                                  Ver {otro.number}
                                </button>
                              ))}
                            </div>
                          </div>
                        );
                      })()}
                      <div className="v4-cell-tags" style={{ maxHeight: '90px', overflowY: 'auto' }}>
                        {celdasCard.length > 0 ? (
                          celdasCard.map((cd: any, idx: number) => (
                            <em
                              key={`cd-${cd.fila}-${cd.columna}-${idx}`}
                              style={{
                                background: sinSaldoCard ? '#ecfdf5' : '#eff6ff',
                                borderColor: sinSaldoCard ? '#a7f3d0' : '#bfdbfe',
                                color: sinSaldoCard ? '#047857' : '#1e40af',
                                fontWeight: 600,
                              }}
                            >
                              {cd.codigo || `F${String(Number(cd.fila) + 1).padStart(2, '0')}-C${String(Number(cd.columna) + 1).padStart(2, '0')}`}
                            </em>
                          ))
                        ) : (
                          <span style={{ fontSize: '11px', color: '#64748b' }}>Sin celdas registradas</span>
                        )}
                      </div>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '6px' }}>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                        <button
                          type="button"
                          id="btnSalidaContextoM03"
                          className="btn primary"
                          disabled={sinSaldoCard}
                          style={{
                            opacity: sinSaldoCard ? 0.5 : 1,
                            cursor: sinSaldoCard ? 'not-allowed' : 'pointer',
                          }}
                          title={sinSaldoCard ? 'Salida completada: sin saldo disponible' : 'Registrar salida'}
                          onClick={() => abrirModalSalida(inf)}
                        >
                          📤 Salida de mercancía
                        </button>
                        <button
                          type="button"
                          id="btnReubicarContextoM03"
                          className="btn"
                          disabled={sinSaldoCard}
                          style={{
                            opacity: sinSaldoCard ? 0.5 : 1,
                            cursor: sinSaldoCard ? 'not-allowed' : 'pointer',
                          }}
                          title={
                            sinSaldoCard
                              ? 'Reubicación deshabilitada tras salida completa (saldo 0)'
                              : 'Reubicar en piso o zona'
                          }
                          onClick={() => iniciarReubicacion(inf)}
                        >
                          🔄 Reubicar en piso/zona
                        </button>
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                        <button
                          type="button"
                          id="btnVerEnArchivoM06"
                          className="btn"
                          style={{ width: '100%' }}
                          data-expediente-id={inf.expedienteDocumentalId || inf.expedienteId || ''}
                          onClick={() => navegarAFichaExpedienteM06(inf)}
                        >
                          📄 Ver en Archivo Documental (M06)
                        </button>
                        <button
                          type="button"
                          id="btnHistorialContextoM03"
                          className="btn"
                          style={{ width: '100%' }}
                          onClick={() => abrirHistorialIngresoM03(inf)}
                        >
                          🕓 Ver historial
                        </button>
                      </div>
                      {estadoRegTipo === 'error' && estadoRegTexto && (
                        <div
                          id="avisoSinExpedienteM06"
                          style={{
                            marginTop: '8px',
                            padding: '8px 10px',
                            borderRadius: '8px',
                            background: 'rgba(239, 68, 68, 0.1)',
                            border: '1px solid rgba(239, 68, 68, 0.3)',
                            color: '#dc2626',
                            fontSize: '12px',
                            fontWeight: 500,
                          }}
                        >
                          {estadoRegTexto}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()
            ) : (
              <>
                <div className="v4-aside-heading">
                  <div>
                    <h2>Asignación de mercancía a cuadrantes</h2>
                    <small>Selecciona los espacios en el mapa y registra el ingreso.</small>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <button
                      type="button"
                      id="btnOcultarAsideRegistroOp"
                      className="panel-collapse-btn"
                      title="Ocultar panel de registro"
                      onClick={togglePanelRegistroOp}
                    >
                      Ocultar ▶
                    </button>
                    <span className="v4-mode-pill">REGISTRO</span>
                  </div>
                </div>

                <div
                  className="v4-demo-status"
                  id="v4RegStatus"
                  style={{
                    background:
                      estadoRegTipo === 'error'
                        ? '#fff0ef'
                        : estadoRegTipo === 'ok'
                          ? '#e8f8ef'
                          : '#f3f7ff',
                    color:
                      estadoRegTipo === 'error'
                        ? '#ac3a4e'
                        : estadoRegTipo === 'ok'
                          ? '#126d52'
                          : '#446381',
                  }}
                >
                  {estadoRegTexto}
                </div>

                <form autoComplete="off" id="v4RegistroForm" onSubmit={manejarSubmitIngreso}>
                  <div className="v4-field v4-field-wide" style={{ position: 'relative' }}>
                    <label htmlFor="v4Doc">
                      <span>
                        Vincular con Archivo Documental <small>(Búsqueda M06 por UUID / Expediente)</small>
                      </span>
                    </label>
                    <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                      <input
                        id="v4Doc"
                        maxLength={70}
                        placeholder="Buscar expediente M06 por número o cliente..."
                        type="text"
                        value={formDoc}
                        onFocus={() => {
                          if (sugerenciasM06.length === 0) buscarExpedientesM06('');
                          setMostrarDropdownM06(true);
                        }}
                        onChange={(e) => {
                          const val = e.target.value;
                          setFormDoc(val);
                          buscarExpedientesM06(val);
                        }}
                      />
                      {expedienteSeleccionado && (
                        <button
                          type="button"
                          className="btn"
                          title="Desvincular expediente"
                          style={{ color: '#b91c1c', fontWeight: 'bold' }}
                          onClick={() => {
                            setExpedienteSeleccionado(null);
                            setFormDoc('');
                          }}
                        >
                          ✕
                        </button>
                      )}
                      {expedienteSeleccionado?.adjuntos && expedienteSeleccionado.adjuntos.length > 0 && (
                        <button
                          type="button"
                          className="btn"
                          title="Ver Ficha Documental y PDF"
                          onClick={() => {
                            const adj = expedienteSeleccionado.adjuntos![0];
                            setPdfVisorActivo({
                              documentoId: adj.documentoId || adj.id,
                              nombreArchivo: adj.nombreArchivo || adj.nombreOriginal || 'Expediente Documental.pdf',
                            });
                          }}
                        >
                          📄
                        </button>
                      )}
                    </div>

                    {/* Dropdown flotante con autocompletado y estado de ocupación */}
                    {mostrarDropdownM06 && sugerenciasM06.length > 0 && (
                      <div
                        style={{
                          position: 'absolute',
                          top: '100%',
                          left: 0,
                          right: 0,
                          background: 'white',
                          border: '1px solid #cbd5e1',
                          borderRadius: '8px',
                          boxShadow: '0 10px 25px rgba(0,0,0,0.15)',
                          maxHeight: '230px',
                          overflowY: 'auto',
                          zIndex: 60,
                          padding: '4px 0',
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 12px', borderBottom: '1px solid #f1f5f9', fontSize: '11px', color: '#64748b' }}>
                          <span>{buscandoM06 ? 'Buscando...' : `${sugerenciasM06.length} expediente(s) encontrados`}</span>
                          <button type="button" style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8' }} onClick={() => setMostrarDropdownM06(false)}>Cerrar ✕</button>
                        </div>
                        {sugerenciasM06.map((exp: any) => {
                          const tieneUbicacion = Boolean(exp.almacenIdUbicado || exp.almacenId || (exp.cantidadCuadrantesAsignados && exp.cantidadCuadrantesAsignados > 0));
                          return (
                            <div
                              key={exp.id}
                              className="m06-sugerencia-item"
                              style={{
                                padding: '8px 12px',
                                borderBottom: '1px solid #f8fafc',
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                fontSize: '12px',
                                backgroundColor: expedienteSeleccionado?.id === exp.id ? '#eff6ff' : 'transparent',
                              }}
                              onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = '#f1f5f9')}
                              onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = expedienteSeleccionado?.id === exp.id ? '#eff6ff' : 'transparent')}
                              onClick={() => {
                                setExpedienteSeleccionado(exp);
                                setFormDoc(exp.numeroDocumento);
                                if (exp.clienteNombre) setFormCliente(exp.clienteNombre);
                                if (exp.numeroIngresoOperativo || exp.numeroDocumento) {
                                  setFormIngreso(exp.numeroIngresoOperativo || exp.numeroDocumento);
                                }
                                if (exp.numeroManifiesto) setFormManifiesto(exp.numeroManifiesto);
                                if (exp.procedencia && !formProducto) setFormProducto(exp.procedencia);
                                setMostrarDropdownM06(false);
                              }}
                            >
                              <div>
                                <strong>{exp.numeroDocumento}</strong> ({exp.anio || '2026'})
                                <div style={{ fontSize: '11px', color: '#64748b' }}>
                                  {exp.clienteNombre || 'Sin cliente'} · {exp.tipoMovimiento || 'ingreso'}
                                </div>
                              </div>
                              <span
                                style={{
                                  fontSize: '10px',
                                  fontWeight: 700,
                                  padding: '2px 6px',
                                  borderRadius: '4px',
                                  backgroundColor: tieneUbicacion ? '#dbeafe' : '#f1f5f9',
                                  color: tieneUbicacion ? '#1d4ed8' : '#475569',
                                }}
                              >
                                {tieneUbicacion ? '● Ubicado' : '○ Sin ubicación'}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {expedienteSeleccionado && (
                    <div
                      data-testid="m03-ficha-general-compartida"
                      style={{
                        marginTop: '10px',
                        marginBottom: '12px',
                        padding: '10px 12px',
                        borderRadius: '10px',
                        backgroundColor: '#f8fafc',
                        border: '1px solid #cbd5e1',
                        fontSize: '11px',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                        <strong style={{ color: '#1e40af', fontSize: '11px', textTransform: 'uppercase' }}>
                          Información General Compartida (M06 ↔ M03)
                        </strong>
                        <span style={{ fontFamily: 'monospace', fontWeight: 700, color: '#0f172a' }}>
                          {expedienteSeleccionado.numeroDocumento}
                        </span>
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px 10px', color: '#334155' }}>
                        {expedienteSeleccionado.clienteRuc && (
                          <div><b>RUC:</b> {expedienteSeleccionado.clienteRuc}</div>
                        )}
                        {expedienteSeleccionado.procedencia && (
                          <div><b>Procedencia:</b> {expedienteSeleccionado.procedencia}</div>
                        )}
                        {expedienteSeleccionado.lugar && (
                          <div><b>Lugar:</b> {expedienteSeleccionado.lugar}</div>
                        )}
                        {expedienteSeleccionado.viaTransporte && (
                          <div>
                            <b>Transporte:</b> {expedienteSeleccionado.viaTransporte}{' '}
                            {expedienteSeleccionado.tipoDocumentoTransporte || ''}{' '}
                            {expedienteSeleccionado.numeroDocumentoTransporte || ''}
                          </div>
                        )}
                        {expedienteSeleccionado.empresaTransportista && (
                          <div style={{ gridColumn: '1 / -1' }}>
                            <b>Transportista:</b> {expedienteSeleccionado.empresaTransportista}
                          </div>
                        )}
                        {Array.isArray(expedienteSeleccionado.placasTransporte) &&
                          expedienteSeleccionado.placasTransporte.length > 0 && (
                            <div style={{ gridColumn: '1 / -1' }}>
                              <b>Placas:</b>{' '}
                              <span style={{ fontFamily: 'monospace', fontWeight: 700, color: '#1d4ed8' }}>
                                {expedienteSeleccionado.placasTransporte.join(', ')}
                              </span>
                            </div>
                          )}
                      </div>
                    </div>
                  )}

                  <div className="v4-fields">
                    <div className="v4-field">
                      <label htmlFor="v4Ingreso">
                        <span>
                          N.º ingreso <b>*</b>
                        </span>
                      </label>
                      <input
                        id="v4Ingreso"
                        maxLength={35}
                        placeholder="Ej.: 0501/26"
                        required
                        value={formIngreso}
                        onChange={(e) => setFormIngreso(e.target.value)}
                      />
                    </div>

                    <div className="v4-field">
                      <label htmlFor="v4Manifiesto">
                        <span>N.º manifiesto</span>
                      </label>
                      <input
                        id="v4Manifiesto"
                        maxLength={50}
                        placeholder="Opcional"
                        value={formManifiesto}
                        onChange={(e) => setFormManifiesto(e.target.value)}
                      />
                    </div>

                    <div className="v4-field v4-field-wide">
                      <label htmlFor="v4Producto">
                        <span>
                          Producto / Mercancía <b>*</b>
                        </span>
                      </label>
                      <input
                        id="v4Producto"
                        maxLength={130}
                        placeholder="Descripción de mercancía"
                        required
                        value={formProducto}
                        onChange={(e) => setFormProducto(e.target.value)}
                      />
                    </div>

                    <div className="v4-field v4-field-wide">
                      <label htmlFor="v4Cliente">
                        <span>
                          Cliente / Propietario <b>*</b>
                        </span>
                      </label>
                      <input
                        id="v4Cliente"
                        maxLength={130}
                        placeholder="Nombre o razón social"
                        required
                        value={formCliente}
                        onChange={(e) => setFormCliente(e.target.value)}
                      />
                    </div>

                    <div className="v4-field">
                      <label htmlFor="v4Cantidad">
                        <span>
                          Cantidad total <b>*</b>
                        </span>
                      </label>
                      <input
                        id="v4Cantidad"
                        min="1"
                        placeholder="Ej.: 5"
                        required
                        step="1"
                        type="number"
                        value={formCantidad}
                        onChange={(e) => setFormCantidad(e.target.value)}
                      />
                    </div>

                    <div className="v4-field">
                      <label htmlFor="v4Unidad">
                        <span>Unidad de medida</span>
                      </label>
                      <select
                        id="v4Unidad"
                        value={formUnidad}
                        onChange={(e) => setFormUnidad(e.target.value)}
                      >
                        <option value="BULTOS">BULTOS</option>
                        <option value="CAJAS">CAJAS</option>
                        <option value="UNIDADES">UNIDADES</option>
                        <option value="PALLETS">PALLETS</option>
                        <option value="KG">KG</option>
                      </select>
                    </div>
                  </div>

                  <div className="v4-selection-info">
                    <div>
                      <span>Zona de estiba</span>
                      <strong id="v4AreaName">
                        {zonaEstibaSeleccionada?.name || 'Sin seleccionar'}
                      </strong>
                    </div>

                    <div>
                      <span>
                        {usandoSeleccionMicro10 ? 'Microceldas 10 cm seleccionadas' : 'Cuadrantes seleccionados'}
                      </span>
                      <strong id="v4Count">
                        {usandoSeleccionMicro10
                          ? `${microResumenPisoActual.cantidadMicroceldas} (${microResumenPisoActual.superficieM2.toFixed(2)} m²)`
                          : celdasSeleccionadasOp.size}
                      </strong>
                    </div>

                    <div className="v4-cell-tags" id="v4CellTags">
                      {usandoSeleccionMicro10 ? (
                        <em>
                          10×10 cm · {microResumenPisoActual.cantidadMicroceldas} microceldas ·{' '}
                          {microResumenPisoActual.superficieM2.toFixed(2)} m²
                        </em>
                      ) : celdasSeleccionadasOp.size > 0 ? (
                        <>
                          {[...celdasSeleccionadasOp]
                            .sort((a, b) => a - b)
                            .slice(0, 18)
                            .map((c) => (
                              <em key={c}>{labels(c)}</em>
                            ))}
                          {celdasSeleccionadasOp.size > 18 && (
                            <em>+{celdasSeleccionadasOp.size - 18} más</em>
                          )}
                        </>
                      ) : (
                        'Selecciona en el mapa.'
                      )}
                    </div>

                    <button
                      className="btn"
                      id="v4Clear"
                      type="button"
                      onClick={limpiarSeleccionOp}
                    >
                      Limpiar cuadrantes
                    </button>
                  </div>

                  <div className="v4-form-actions">
                    <button
                      className="btn"
                      type="reset"
                      onClick={() => {
                        setFormIngreso('');
                        setFormManifiesto('');
                        setFormProducto('');
                        setFormCliente('');
                        setExpedienteSeleccionado(null);
                        setFormDoc('');
                        limpiarSeleccionOp();
                      }}
                    >
                      Limpiar formulario
                    </button>
                    <button
                      className="btn primary"
                      id="v4SubmitIngreso"
                      type="submit"
                      disabled={
                        !zonaEstibaSeleccionada ||
                        zonaEstibaSeleccionada.type !== 'estiba' ||
                        (celdasSeleccionadasOp.size === 0 && microResumenPisoActual.cantidadMicroceldas === 0)
                      }
                    >
                      Registrar ingreso
                    </button>
                  </div>
                </form>
              </>
            )}

            <p className="v4-warning">
              La cantidad de mercancía y el espacio ocupado son datos diferentes. Los cuadrantes
              indican ubicación física, sin inventar una capacidad automática por celda.
            </p>
          </aside>
        </div>
      </div>

      {/* ==================================================================== */}
      {/* 3. PESTAÑA 2: CONTROL DE INGRESOS (TRAZABILIDAD Y CONSULTA)            */}
      {/* ==================================================================== */}
      <div
        aria-label="Consulta de ingresos registrados"
        aria-labelledby="tabIngresos"
        className={`work-pane ${tabActiva === 'ingresos' ? 'active' : ''}`}
        id="intakeView"
        role="tabpanel"
      >
        <div className="card v4-table-main">
          <div className="v4-table-top">
            <div>
              <h2>Trazabilidad y Control de Ingresos</h2>
              <p>
                Mercancía registrada y sus cuadrantes asignados en el almacén seleccionado.{' '}
                <strong id="warehouseConsultCaption">
                  · [{almacenActivo?.code}] {almacenActivo?.name}
                </strong>
              </p>
            </div>
            <div className="v4-table-tools" style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
              <label htmlFor="v4Search">Buscar</label>
              <input
                id="v4Search"
                placeholder="N.º ingreso, cliente, RUC, placa, celda…"
                type="search"
                value={busquedaTabla}
                onChange={(e) => setBusquedaTabla(e.target.value)}
              />
              <select
                id="v4FilterEstado"
                data-testid="v4FilterEstado"
                aria-label="Filtrar por estado"
                value={filtroEstadoTabla}
                onChange={(e) => setFiltroEstadoTabla(e.target.value as any)}
                style={{ fontSize: '12px', padding: '5px 8px', borderRadius: '6px', border: '1px solid #cbd5e1' }}
              >
                <option value="todos">Todos los estados</option>
                <option value="activos">Con stock activo</option>
                <option value="despachados">Despachados (saldo 0)</option>
              </select>
              <select
                id="v4FilterPiso"
                data-testid="v4FilterPiso"
                aria-label="Filtrar por piso"
                value={filtroPisoTabla}
                onChange={(e) => setFiltroPisoTabla(e.target.value)}
                style={{ fontSize: '12px', padding: '5px 8px', borderRadius: '6px', border: '1px solid #cbd5e1' }}
              >
                <option value="todos">Todos los pisos</option>
                {(almacenActivo?.floors || []).map((fl) => (
                  <option key={`fp-${fl.id}`} value={String(fl.pisoNumero || 1)}>
                    Piso {fl.pisoNumero || 1}
                  </option>
                ))}
              </select>
              <select
                id="v4FilterZona"
                data-testid="v4FilterZona"
                aria-label="Filtrar por zona"
                value={filtroZonaTabla}
                onChange={(e) => setFiltroZonaTabla(e.target.value)}
                style={{ fontSize: '12px', padding: '5px 8px', borderRadius: '6px', border: '1px solid #cbd5e1' }}
              >
                <option value="todos">Todas las zonas</option>
                {Array.from(
                  new Set(
                    ingresos
                      .map((item) => item.zonaNombre || gruposNivelActual.find((g) => g.id === item.zoneId)?.name)
                      .filter(Boolean) as string[],
                  ),
                ).map((zn) => (
                  <option key={`fz-${zn}`} value={zn}>
                    {zn}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="v4-table-state">
            <span id="v4TotalRegistros">
              {(() => {
                const q = busquedaTabla.trim().toLowerCase();
                const cnt = ingresos.filter((e) => {
                  const saldo = e.saldoDisponible !== undefined ? e.saldoDisponible : e.qty;
                  const sinSaldo = saldo <= 0 || e.estadoLogistico === 'salida_completa';
                  if (filtroEstadoTabla === 'activos' && sinSaldo) return false;
                  if (filtroEstadoTabla === 'despachados' && !sinSaldo) return false;
                  if (filtroPisoTabla !== 'todos' && String(e.pisoNumero || e.level) !== filtroPisoTabla) return false;
                  const zNom = e.zonaNombre || gruposNivelActual.find((g) => g.id === e.zoneId)?.name || '';
                  if (filtroZonaTabla !== 'todos' && zNom !== filtroZonaTabla) return false;
                  if (!q) return true;
                  const codigos = (e.cuadrantesDetalle || []).map((c: any) => c.codigo || '').join(' ');
                  return [
                    e.number,
                    e.manifest,
                    e.client,
                    e.clienteRuc,
                    e.product,
                    e.numeroDeclaracion,
                    e.user,
                    zNom,
                    codigos,
                    (e.placasTransporte || []).join(' '),
                  ].some((x) => String(x || '').toLowerCase().includes(q));
                }).length;
                return cnt === ingresos.length
                  ? `${ingresos.length} registro(s)`
                  : `${cnt} de ${ingresos.length} registro(s)`;
              })()}
            </span>
            <span id="v4DemoLabel">
              Datos reales persistidos en PostgreSQL con auditoría transaccional
            </span>
          </div>

          <div className="v3-table-scroller">
            <table className="v3-table v4-table">
              <thead>
                <tr>
                  <th>Almacén</th>
                  <th>N.º ingreso</th>
                  <th>N.º manifiesto</th>
                  <th>Cliente / Consignatario</th>
                  <th>Producto</th>
                  <th>Cantidad</th>
                  <th>Cuadrantes ocupados</th>
                  <th>Fecha</th>
                  <th>Responsable</th>
                  <th>Estado</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody id="v4Rows">
                {(() => {
                  const q = busquedaTabla.trim().toLowerCase();
                  const filtrados = ingresos.filter((e) => {
                    const saldo = e.saldoDisponible !== undefined ? e.saldoDisponible : e.qty;
                    const sinSaldo = saldo <= 0 || e.estadoLogistico === 'salida_completa';
                    if (filtroEstadoTabla === 'activos' && sinSaldo) return false;
                    if (filtroEstadoTabla === 'despachados' && !sinSaldo) return false;
                    if (filtroPisoTabla !== 'todos' && String(e.pisoNumero || e.level) !== filtroPisoTabla) return false;
                    const zNom = e.zonaNombre || gruposNivelActual.find((g) => g.id === e.zoneId)?.name || '';
                    if (filtroZonaTabla !== 'todos' && zNom !== filtroZonaTabla) return false;
                    if (!q) return true;
                    const codigos = (e.cuadrantesDetalle || []).map((c: any) => c.codigo || '').join(' ');
                    return [
                      e.number,
                      e.manifest,
                      e.client,
                      e.clienteRuc,
                      e.product,
                      e.numeroDeclaracion,
                      e.user,
                      zNom,
                      codigos,
                      (e.placasTransporte || []).join(' '),
                    ].some((x) => String(x || '').toLowerCase().includes(q));
                  });
                  if (filtrados.length === 0) {
                    return (
                      <tr>
                        <td colSpan={11} className="v3-empty">
                          No hay registros que coincidan con los filtros o la búsqueda aplicada.
                        </td>
                      </tr>
                    );
                  }
                  return filtrados.map((e) => (
                    <tr key={e.id}>
                      <td>
                        <strong>{almacenActivo?.name}</strong>
                        <div className="v4-td-muted">
                          [{almacenActivo?.code}] · Piso {e.level}
                        </div>
                      </td>
                      <td>
                        <b>{e.number}</b>
                      </td>
                      <td>{e.manifest || '—'}</td>
                      <td>
                        <div>{e.client}</div>
                        {e.clienteRuc && (
                          <div className="v4-td-muted" style={{ fontFamily: 'monospace', fontSize: '11px' }}>
                            RUC {e.clienteRuc}
                          </div>
                        )}
                        {Array.isArray(e.placasTransporte) && e.placasTransporte.length > 0 && (
                          <div className="v4-td-muted" style={{ fontFamily: 'monospace', fontSize: '10px', color: '#1d4ed8' }}>
                            Placas: {e.placasTransporte.join(', ')}
                          </div>
                        )}
                      </td>
                      <td>
                        <b>{e.product}</b>
                      </td>
                      <td>
                        <div style={{ fontWeight: e.saldoDisponible !== undefined && e.saldoDisponible !== e.qty ? 400 : 600 }}>
                          {formatNumber(e.qty)} {e.unit}
                        </div>
                        {e.saldoDisponible !== undefined && e.saldoDisponible !== e.qty && (
                          <div style={{ fontSize: '11px', color: e.saldoDisponible <= 0 ? '#dc2626' : '#2563eb', fontWeight: 700 }}>
                            Saldo: {formatNumber(e.saldoDisponible)} {e.unit}
                          </div>
                        )}
                      </td>
                      <td>
                        {(() => {
                          const sinSaldoFila =
                            (e.saldoDisponible !== undefined ? e.saldoDisponible : e.qty) <= 0 ||
                            e.estadoLogistico === 'salida_completa';
                          const listaCeldasFila =
                            !sinSaldoFila && e.cuadrantesDetalle && e.cuadrantesDetalle.length > 0
                              ? e.cuadrantesDetalle
                              : !sinSaldoFila && e.cells.length > 0
                                ? e.cells.map((ci) => ({ fila: Math.floor(ci / COLS), columna: ci % COLS, codigo: labels(ci) }))
                                : (e.cuadrantesHistoricos || []);
                          const textoCeldas = listaCeldasFila
                            .map(
                              (cd: any) =>
                                cd.codigo ||
                                `F${String(Number(cd.fila) + 1).padStart(2, '0')}-C${String(Number(cd.columna) + 1).padStart(2, '0')}`,
                            )
                            .slice(0, 6)
                            .join(', ');
                          return (
                            <>
                              <div className="v4-mini-tags">
                                {sinSaldoFila ? (
                                  <span style={{ color: '#047857', fontWeight: 600 }}>
                                    Liberados{textoCeldas ? ` (hist.: ${textoCeldas}${listaCeldasFila.length > 6 ? ` +${listaCeldasFila.length - 6}` : ''})` : ''}
                                  </span>
                                ) : (
                                  <>
                                    {textoCeldas}
                                    {listaCeldasFila.length > 6 && ` (+${listaCeldasFila.length - 6})`}
                                  </>
                                )}
                              </div>
                              <div className="v4-td-muted">
                                {e.zonaNombre || gruposNivelActual.find((g) => g.id === e.zoneId)?.name || 'Zona de estiba'}
                              </div>
                            </>
                          );
                        })()}
                      </td>
                      <td>{e.date}</td>
                      <td>{e.user}</td>
                      <td>
                        {e.estadoLogistico === 'salida_completa' ? (
                          <span className="status-token green" style={{ backgroundColor: '#ecfdf5', color: '#047857', border: '1px solid #a7f3d0' }}>
                            Salida Completa
                          </span>
                        ) : e.estadoLogistico === 'salida_parcial' ? (
                          <span className="status-token amber" style={{ backgroundColor: '#fffbeb', color: '#b45309', border: '1px solid #fde68a' }}>
                            Salida Parcial
                          </span>
                        ) : (
                          <span className="status-token blue" style={{ backgroundColor: '#eff6ff', color: '#1d4ed8', border: '1px solid #bfdbfe' }}>
                            En Depósito
                          </span>
                        )}
                      </td>
                      <td>
                        {(() => {
                          const saldoFila = e.saldoDisponible !== undefined ? e.saldoDisponible : e.qty;
                          const sinSaldoFila = saldoFila <= 0 || e.estadoLogistico === 'salida_completa';
                          const tieneCeldasLoc =
                            (!sinSaldoFila && ((e.cuadrantesDetalle?.length || 0) > 0 || e.cells.length > 0)) ||
                            ((e.cuadrantesHistoricos?.length || 0) > 0);
                          return (
                            <div className="row-actions" role="group" aria-label={`Acciones del ingreso ${e.number}`}>
                              <button
                                id={`btnUbicarIngreso-${e.id}`}
                                type="button"
                                disabled={!tieneCeldasLoc}
                                onClick={() => ubicarIngresoEnPlano(e)}
                                data-tooltip={
                                  !tieneCeldasLoc
                                    ? 'Sin coordenadas registradas'
                                    : sinSaldoFila
                                      ? 'Consultar última ubicación histórica'
                                      : 'Ubicar en plano'
                                }
                                aria-label={
                                  sinSaldoFila
                                    ? 'Consultar última ubicación histórica en el plano'
                                    : 'Ver en plano interactivo'
                                }
                                title={
                                  !tieneCeldasLoc
                                    ? 'Sin coordenadas registradas para ubicar'
                                    : sinSaldoFila
                                      ? 'Consultar última ubicación histórica en el plano'
                                      : 'Ver en plano interactivo'
                                }
                              >
                                <MapPin className="w-4 h-4" aria-hidden="true" />
                                <span className="sr-only">Ubicar en plano</span>
                              </button>
                              <button
                                id={`btnSalidaIngreso-${e.id}`}
                                type="button"
                                disabled={sinSaldoFila}
                                onClick={() => abrirModalSalida(e)}
                                data-tooltip={sinSaldoFila ? 'Salida completa (saldo 0)' : 'Registrar salida'}
                                aria-label={sinSaldoFila ? 'Salida completada sin saldo disponible' : 'Registrar salida o despacho'}
                                title={sinSaldoFila ? 'Salida completada: sin saldo disponible' : 'Registrar salida o despacho'}
                              >
                                <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                                <span className="sr-only">Salida</span>
                              </button>
                              <button
                                id={`btnReubicarIngreso-${e.id}`}
                                type="button"
                                disabled={sinSaldoFila}
                                onClick={() => iniciarReubicacion(e)}
                                data-tooltip={sinSaldoFila ? 'No disponible tras salida completa' : 'Reubicar cuadrante o nivel'}
                                aria-label={sinSaldoFila ? 'Reubicación deshabilitada por saldo 0' : 'Reubicar cuadrante o nivel'}
                                title={sinSaldoFila ? 'No disponible tras salida completa (saldo 0)' : 'Reubicar cuadrante o nivel'}
                              >
                                <Move className="w-4 h-4" aria-hidden="true" />
                                <span className="sr-only">Reubicar</span>
                              </button>
                              <button
                                id={`btnFichaM06Ingreso-${e.id}`}
                                type="button"
                                className="btn-ver-archivo-m06-fila"
                                onClick={() => navegarAFichaExpedienteM06(e)}
                                data-tooltip="Ficha M06"
                                aria-label="Consultar ficha documental completa en M06"
                                title="Consultar ficha documental completa en M06"
                              >
                                <FileText className="w-4 h-4" aria-hidden="true" />
                                <span className="sr-only">Ficha M06</span>
                              </button>
                              {puedeEscribirM03 && (
                                <button
                                  id={`btnEditarIngreso-${e.id}`}
                                  data-testid={`btn-editar-ingreso-${e.id}`}
                                  type="button"
                                  onClick={() => setIngresoEditandoModal(e)}
                                  data-tooltip="Editar datos"
                                  aria-label="Editar información general del ingreso"
                                  title="Editar información general del ingreso"
                                >
                                  <Pencil className="w-4 h-4" aria-hidden="true" />
                                  <span className="sr-only">Editar</span>
                                </button>
                              )}
                              <button
                                id={`btnHistorialIngreso-${e.id}`}
                                type="button"
                                onClick={() => abrirHistorialIngresoM03(e)}
                                data-tooltip="Historial y trazabilidad"
                                aria-label="Ver historial de movimientos y trazabilidad"
                                title="Ver historial de movimientos y trazabilidad"
                              >
                                <History className="w-4 h-4" aria-hidden="true" />
                                <span className="sr-only">Historial</span>
                              </button>
                            </div>
                          );
                        })()}
                      </td>
                    </tr>
                  ));
                })()}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* ==================================================================== */}
      {/* 4. PESTAÑA 3: DISEÑADOR CAD & MEDIDAS (DISEÑO INTELIGENTE DEL PLANO)  */}
      {/* ==================================================================== */}
      <div
        aria-label="Diseñador CAD por cuadrantes V2"
        aria-labelledby="tabCAD"
        className={`main-shell work-pane ${tabActiva === 'cad' ? 'active' : ''} ${panelIzquierdoColapsado ? 'panel-izq-colapsado' : ''
          } ${panelDerechoColapsado ? 'panel-der-colapsado' : ''} ${modoEnfoqueCad ? 'modo-enfoque' : ''
          }`}
        id="cadView"
        role="tabpanel"
      >
        {/* BOTÓN FLOTANTE PARA EXPANDIR PANEL IZQUIERDO */}
        {panelIzquierdoColapsado && (
          <button
            type="button"
            id="btnExpandirPanelIzquierdo"
            data-testid="btnExpandirPanelIzquierdo"
            className="floating-panel-toggle left"
            title="Mostrar herramientas del plano"
            onClick={() => {
              setPanelIzquierdoColapsado(false);
              setModoEnfoqueCad(false);
            }}
          >
            ▶ Herramientas
          </button>
        )}

        {/* BOTÓN FLOTANTE PARA EXPANDIR INSPECTOR DERECHO */}
        {panelDerechoColapsado && (
          <button
            type="button"
            id="btnExpandirPanelDerecho"
            data-testid="btnExpandirPanelDerecho"
            className="floating-panel-toggle right"
            title="Mostrar inspector de propiedades"
            onClick={() => {
              setPanelDerechoColapsado(false);
              setModoEnfoqueCad(false);
            }}
          >
            ◀ Inspector
          </button>
        )}

        {/* BARRA LATERAL CAD */}
        <aside className={`sidebar ${panelIzquierdoColapsado ? 'colapsada' : ''}`}>
          <section className="card pad">
            <div className="panel-head">
              <span className="head-icon">⌗</span> Herramientas del plano
              <button
                type="button"
                id="btnTogglePanelIzquierdo"
                data-testid="btnTogglePanelIzquierdo"
                className="panel-collapse-btn"
                title="Ocultar panel de herramientas"
                onClick={() => setPanelIzquierdoColapsado(true)}
              >
                ◀ Ocultar
              </button>
            </div>
            <p className="subtle" style={{ margin: '9px 0 0' }}>
              Selecciona los cuadrantes del terreno. Luego define el uso del área seleccionada.
            </p>

            <div className="small-section">Precisión y método de selección</div>
            <div style={{ display: 'flex', gap: '4px', marginBottom: '6px' }}>
              <button
                type="button"
                data-testid="cad-res-10cm"
                className={`tool ${resolucionCadCm === 10 ? 'active' : ''}`}
                style={{ flex: 1, fontSize: '11px' }}
                onClick={() => setResolucionCadCm(10)}
              >
                ⊞ 10 cm (exacto)
              </button>
              <button
                type="button"
                data-testid="cad-res-50cm"
                className={`tool ${resolucionCadCm === 50 ? 'active' : ''}`}
                style={{ flex: 1, fontSize: '11px' }}
                onClick={() => setResolucionCadCm(50)}
              >
                ▦ 50 cm (macro)
              </button>
            </div>
            <div className="tool-row">
              <button
                className={`tool ${modoHerramienta === 'rect' ? 'active' : ''}`}
                id="modeRect"
                title="Arrastrar para seleccionar un rectángulo"
                onClick={() => setModoHerramienta('rect')}
              >
                ▭ Rectángulo
              </button>
              <button
                className={`tool ${modoHerramienta === 'brush' ? 'active' : ''}`}
                id="modeBrush"
                title="Arrastrar sobre los cuadrantes"
                onClick={() => setModoHerramienta('brush')}
              >
                🖌 Pincel
              </button>
              <button
                className={`tool ${modoHerramienta === 'pan' ? 'active' : ''}`}
                id="modePan"
                title="Arrastrar para desplazar la vista"
                onClick={() => setModoHerramienta('pan')}
              >
                ✋ Mover vista
              </button>
              <button
                className={`tool ${modoHerramienta === 'measure' ? 'active' : ''}`}
                id="modeMeasure"
                data-testid="modeMeasure"
                title="Medir distancia, ancho, largo, perímetro y área sin modificar zonas"
                onClick={() => {
                  setModoHerramienta('measure');
                  setEtiquetaCoordenada('Herramienta Medir CAD: arrastra sobre la malla sin modificar el diseño.');
                }}
              >
                📏 Medir
              </button>
              <button
                className="tool primary"
                id="btnNuevaZonaCad"
                title="Definir área por coordenadas métricas o selección"
                onClick={() => abrirModalCrearGrupoCad()}
              >
                ＋ Definir área
              </button>
              <button
                className="tool"
                id="clearSelect"
                title="Descartar selección actual"
                onClick={() => {
                  setCeldasSeleccionadasCad(new Set());
                  setSubceldasSeleccionadasCad(new Map());
                  setMedicionCad(null);
                  setGrupoActivoId(null);
                  setGrupoEditandoGeometriaId(null);
                }}
              >
                ✕ Limpiar
              </button>
              {medicionCad && (
                <button
                  type="button"
                  className="tool"
                  id="clearMeasureCad"
                  data-testid="btn-limpiar-medicion-cad"
                  onClick={() => setMedicionCad(null)}
                >
                  ↺ Borrar cota
                </button>
              )}
            </div>

            <div className="small-section">Flujo de trabajo</div>
            <div className="step">
              <span className="step-number">1</span>
              <div>
                <strong>Selecciona las celdas</strong>
                <p>Arrastra sobre la malla o usa el pincel para delimitar un área.</p>
              </div>
            </div>
            <div className="step">
              <span className="step-number">2</span>
              <div>
                <strong>Asigna su función</strong>
                <p>Abre la ficha y elige estiba, pasillo, bloqueo, rampa u otro uso.</p>
              </div>
            </div>
            <div className="step">
              <span className="step-number">3</span>
              <div>
                <strong>Gestiona el área</strong>
                <p>Cambia sus propiedades desde el panel lateral o sus capas.</p>
              </div>
            </div>

            <div className="tip">
              <strong>La cuadrícula es el terreno completo</strong>
              <p>
                Las áreas no son dibujos flotantes: son agrupaciones lógicas de celdas, con bordes
                automáticos y sin superposición.
              </p>
            </div>
          </section>

          <section className="card pad">
            <div className="line-title">
              <h3>Tipos de área</h3>
              <small>Configurables</small>
            </div>
            <div id="typesLegend">
              {(Object.keys(TYPES) as TipoFuncionCelda[]).map((key) => {
                const t = TYPES[key];
                return (
                  <button
                    key={key}
                    type="button"
                    className="type-key"
                    title={`Selecciona cuadrantes para asignar ${t.title}`}
                    onClick={() => {
                      setGrupoTipo(key);
                      abrirModalCrearGrupoCad(key);
                    }}
                  >
                    <span className="swatch" style={{ background: t.light, color: t.text }}>
                      {t.icon === 'grid'
                        ? '▦'
                        : t.icon === 'square'
                          ? '▢'
                          : t.icon === 'lock'
                            ? '🔒'
                            : t.icon === 'door'
                              ? '🚪'
                              : t.icon === 'warehouse'
                                ? '🏢'
                                : '✋'}
                    </span>
                    <span>{t.title}</span>
                  </button>
                );
              })}
            </div>
            <p
              className="subtle"
              style={{ borderTop: '1px solid var(--line)', paddingTop: '11px', marginBottom: 0 }}
            >
              Los colores representan la función del espacio, no la existencia de inventario real.
            </p>
          </section>
        </aside>

        {/* COLUMNA CENTRAL CAD */}
        <section className="center-col">
          <section className="card editor-header">
            <div>
              <h1>Mapa inteligente del almacén</h1>
              <p>Selecciona celdas para crear zonas operativas. Todo se edita sobre una misma malla.</p>
            </div>
            <div className="actions">
              <button
                className="btn icon-btn"
                id="undoBtn"
                title="Deshacer (Ctrl+Z)"
                disabled={historialCad.length === 0}
                onClick={deshacerCad}
              >
                ↺
              </button>
              <button
                className="btn icon-btn"
                id="redoBtn"
                title="Rehacer (Ctrl+Shift+Z)"
                disabled={futuroCad.length === 0}
                onClick={rehacerCad}
              >
                ↻
              </button>
              <button
                className="btn warning"
                id="resetBtn"
                onClick={() => {
                  const hayStockEnPiso = gruposNivelActual.some((g) =>
                    g.cells.some((c) => ((mapaMascaraOcupacionNivel.get(c) || 0) & obtenerMascaraGrupoEnCelda50(g, c)) !== 0),
                  );
                  if (hayStockEnPiso) {
                    showToast('No puedes restablecer un piso que contiene mercancía activa (RN-08).', 'error');
                    return;
                  }
                  if (confirm('¿Restablecer el plano de este piso en blanco?')) {
                    const estadoPrevio = gruposPorPiso;
                    guardarHistorialCad();
                    const nuevosGrupos = sincronizarGruposPorPiso(gruposPorPiso, nivelActivo, []);
                    setGruposPorPiso(nuevosGrupos);
                    setCeldasSeleccionadasCad(new Set());
                    setSubceldasSeleccionadasCad(new Map());
                    setGrupoActivoId(null);
                    setTimeout(() => {
                      renderLienzoCad();
                      renderLienzoOperativo();
                    }, 40);
                    if (almacenActivoId) {
                      ClienteApi.put(`/almacenes/${almacenActivoId}/cuadrantes`, {
                        datosMalla: { groups: nuevosGrupos },
                      })
                        .then(() => {
                          setSnapshotGrupos(JSON.stringify(nuevosGrupos));
                          recargarMetricasEspaciales(almacenActivoId);
                          showToast('Plano restablecido y sincronizado.', 'success');
                        })
                        .catch((err) => {
                          setGruposPorPiso(estadoPrevio);
                          showToast(err?.message || 'Error restableciendo plano (revertido).', 'error');
                        });
                    }
                  }
                }}
              >
                Restablecer
              </button>
              <button
                className="btn primary"
                id="exportBtn"
                disabled={!planoModificado || estadoGuardado === 'guardando'}
                style={{
                  opacity: !planoModificado && estadoGuardado !== 'guardando' ? 0.6 : 1,
                  cursor: !planoModificado ? 'not-allowed' : 'pointer',
                }}
                onClick={guardarPlanoEnApi}
              >
                {estadoGuardado === 'guardando'
                  ? 'Guardando...'
                  : planoModificado
                    ? '● Guardar plano'
                    : '✓ Plano al día'}
              </button>
            </div>
          </section>

          <section className="card viewport-card">
            <div className="viewport-top">
              <div className="viewport-title">
                <div>
                  <strong id="warehouseCadTitle">
                    Plano general · [{almacenActivo?.code}] {almacenActivo?.name}
                  </strong>
                  <div style={{ marginTop: '3px' }}>
                    <span>
                      <span id="warehouseCadDims">
                        {almacenActivo?.width} × {almacenActivo?.length} m · resolución de 0,50 m ·{' '}
                        {COLS} × {ROWS} celdas
                      </span>
                    </span>
                  </div>
                </div>
              </div>

              <div className="viewport-controls">
                <select
                  aria-label="Nivel del almacén"
                  className="field-select"
                  id="levelSelect"
                  data-testid="v5LevelSelect"
                  value={nivelActivo}
                  onChange={(e) => {
                    setNivelActivo(e.target.value);
                    setCeldasSeleccionadasCad(new Set());
                    setGrupoActivoId(null);
                  }}
                >
                  {(almacenActivo?.floors || []).map((f, idx) => (
                    <option key={`cad-fl-${f.id}-${idx}`} value={f.id}>
                      Piso {f.pisoNumero || idx + 1} · {f.name}
                    </option>
                  ))}
                </select>

                <button
                  className="btn primary"
                  id="v5NewFloor"
                  onClick={abrirModalCrearPiso}
                >
                  ＋ Crear piso
                </button>
                <button
                  className="btn"
                  id="v5EditFloor"
                  onClick={abrirModalGestionarPiso}
                >
                  Gestionar piso
                </button>

                <button
                  aria-label="Reducir zoom"
                  className="btn icon-btn"
                  id="zoomMinus"
                  onClick={() => {
                    cancelarAnimacionCamara();
                    setModoAutoZoomCad(false);
                    modoAutoZoomCadRef.current = false;
                    setZoomCad((z) => {
                      const nz = Math.max(0.15, Number((z - 0.15).toFixed(2)));
                      camaraCadRef.current?.sincronizarZoomExterno(nz);
                      return nz;
                    });
                  }}
                >
                  −
                </button>
                <span className="zoom-label" id="zoomLabel">
                  {Math.round(zoomCad * 100)} %
                </span>
                <button
                  aria-label="Ampliar zoom"
                  className="btn icon-btn"
                  id="zoomPlus"
                  onClick={() => {
                    cancelarAnimacionCamara();
                    setModoAutoZoomCad(false);
                    modoAutoZoomCadRef.current = false;
                    setZoomCad((z) => {
                      const nz = Math.min(4.5, Number((z + 0.15).toFixed(2)));
                      camaraCadRef.current?.sincronizarZoomExterno(nz);
                      return nz;
                    });
                  }}
                >
                  +
                </button>
                <button
                  className="btn"
                  id="zoomFit"
                  onClick={() => {
                    cancelarAnimacionCamara();
                    calcularAjusteVistaCad(true);
                  }}
                >
                  Ajustar
                </button>

                {/* SELECTOR CONTEXTUAL IR A ZONA (HAL-065) */}
                <select
                  aria-label="Ir a zona"
                  className="field-select"
                  id="selectEnfocarZona"
                  data-testid="selectEnfocarZona"
                  value={grupoActivoId || ''}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (!val) return;
                    if (val === 'fit') {
                      calcularAjusteVistaCad(true);
                    } else {
                      enfocarZona(val);
                    }
                  }}
                >
                  <option value="">🎯 Ir a zona...</option>
                  <option value="fit">🌐 Vista general (Ajustar)</option>
                  {zonasPorPisoOrdenadas.map((bloque) => (
                    <optgroup key={`cad-opt-fl-${bloque.key}`} label={bloque.label}>
                      {bloque.zonas.map((g) => (
                        <option key={`opt-zone-${g.id}`} value={g.id}>
                          {g.name} ({TYPES[g.type]?.title})
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>

                <button
                  type="button"
                  className="btn"
                  id="btnVistaGeneralCad"
                  data-testid="btnVistaGeneralCad"
                  title="Encuadre completo del complejo"
                  onClick={() => calcularAjusteVistaCad(true)}
                >
                  🌐 Vista general
                </button>

                <button
                  type="button"
                  className={`btn ${modoEnfoqueCad ? 'primary active' : ''}`}
                  id="btnModoEnfoqueCad"
                  data-testid="btnModoEnfoqueCad"
                  title={modoEnfoqueCad ? 'Salir de Modo Enfoque' : 'Modo Enfoque (Ampliar visor CAD)'}
                  onClick={() => {
                    const nuevo = !modoEnfoqueCad;
                    setModoEnfoqueCad(nuevo);
                    if (nuevo) {
                      setPanelIzquierdoColapsado(true);
                      setPanelDerechoColapsado(true);
                    } else {
                      setPanelIzquierdoColapsado(false);
                      setPanelDerechoColapsado(false);
                    }
                  }}
                >
                  {modoEnfoqueCad ? '⛶ Salir de enfoque' : '⛶ Modo Enfoque'}
                </button>
              </div>
            </div>

            <div className="v5-floor-bar">
              <span className="v5-floor-tag" id="v5CadFloor">
                {(() => {
                  const pNum =
                    almacenActivo?.floors.find((f) => String(f.id) === String(nivelActivo))?.pisoNumero ||
                    (!isNaN(Number(nivelActivo)) ? Number(nivelActivo) : 1);
                  const pName =
                    almacenActivo?.floors.find((f) => String(f.id) === String(nivelActivo))?.name ||
                    (pNum === 1 ? 'Planta baja' : `Segundo piso`);
                  return `Piso ${pNum} · ${pName}`;
                })()}
              </span>
              <label>
                <input
                  type="checkbox"
                  id="v5GhostCad"
                  checked={ghostActivo}
                  disabled={
                    (almacenActivo?.floors.find((f) => String(f.id) === String(nivelActivo))?.pisoNumero ||
                      (!isNaN(Number(nivelActivo)) ? Number(nivelActivo) : 1)) <= 1
                  }
                  onChange={(e) => setGhostActivo(e.target.checked)}
                />{' '}
                Ver planta inferior
              </label>
              <label>
                Intensidad{' '}
                <input
                  type="range"
                  id="v5GhostAmount"
                  min="10"
                  max="70"
                  value={Math.round(ghostAlpha * 100)}
                  disabled={
                    (almacenActivo?.floors.find((f) => String(f.id) === String(nivelActivo))?.pisoNumero ||
                      (!isNaN(Number(nivelActivo)) ? Number(nivelActivo) : 1)) <= 1
                  }
                  onChange={(e) => setGhostAlpha(Number(e.target.value) / 100)}
                />
              </label>
              <span id="v5OpacityLabel">{Math.round(ghostAlpha * 100)} %</span>
              <span id="v5FloorGuide">
                {(almacenActivo?.floors.find((f) => String(f.id) === String(nivelActivo))?.pisoNumero ||
                  (!isNaN(Number(nivelActivo)) ? Number(nivelActivo) : 1)) > 1
                  ? 'El piso anterior es una guía difuminada. Solo el negro es editable.'
                  : 'Planta baja · no hay piso inferior.'}
              </span>
            </div>

            {/* LIENZO CAD CON REGLAS MÉTRICAS Y CONTENEDOR ANCLADO PARA MINIMAPA (IMG3) */}
            <div className="cad-viewport-wrap" id="cadViewportWrap">
              <div
                className="viewport-scroll"
                id="viewport"
                ref={scrollViewportRef}
                onScroll={() => {
                  sincronizarMinimapaCad();
                  const el = scrollViewportRef.current;
                  if (!el || typeof window === 'undefined' || zoomBurstCadActiveRef.current) return;
                  const prev = ultimoScrollRenderCadRef.current;
                  if (prev.wPx * prev.hPx <= 1_100_000) return;
                  if (Math.abs(el.scrollLeft - prev.left) < 1 && Math.abs(el.scrollTop - prev.top) < 1) return;
                  if (rafScrollRenderCadRef.current !== null) return;
                  rafScrollRenderCadRef.current = requestAnimationFrame(() => {
                    rafScrollRenderCadRef.current = null;
                    renderLienzoCad();
                  });
                }}
              >
                <div className="stage">
                  <div className="floor-border">
                    <div className="rulerX">
                      <span id="warehouseRulerX">
                        {almacenActivo?.width} metros · frente del almacén
                      </span>
                    </div>
                    <div className="rulerY">
                      <span id="warehouseRulerY">{almacenActivo?.length} metros</span>
                    </div>
                    <canvas
                      id="floorCanvas"
                      ref={canvasFloorRef}
                      role="img"
                      aria-label="Plano interactivo compuesto por cuadrados. Arrastra para seleccionar celdas"
                      style={{
                        cursor:
                          espacioPresionado || modoHerramienta === 'pan'
                            ? 'grab'
                            : modoHerramienta === 'brush'
                              ? 'crosshair'
                              : 'default',
                      }}
                      onPointerDown={manejarPointerDownCad}
                      onPointerMove={manejarPointerMoveCad}
                      onPointerUp={manejarPointerUpCad}
                      onPointerCancel={manejarPointerUpCad}
                      onDoubleClick={(e) => {
                        if (!canvasFloorRef.current || !almacenActivo) return;
                        const hit = obtenerIndiceDesdePuntero(canvasFloorRef.current, e);
                        if (hit !== null && mapeoGruposPorCelda[hit]) {
                          enfocarZona(mapeoGruposPorCelda[hit].id);
                        }
                      }}
                    />
                  </div>
                </div>
              </div>

              {/* MINIMAPA COMPACTO FIJO SOBRE #cadViewportWrap (IMG3) */}
              {minimapaVisible && (
                <div id="cadMinimap" data-testid="cadMinimap" className="cad-minimap" aria-label="Minimapa de navegación">
                  <div className="cad-minimap-header">
                    <span>Minimapa</span>
                    <button
                      type="button"
                      id="btnToggleMinimap"
                      data-testid="btnToggleMinimap"
                      className="minimap-close-btn"
                      title="Ocultar minimapa"
                      onClick={() => setMinimapaVisible(false)}
                    >
                      ✕
                    </button>
                  </div>
                  <svg
                    id="cadMinimapSvg"
                    viewBox={`0 0 ${COLS} ${ROWS}`}
                    className="cad-minimap-svg"
                    onClick={(e) => {
                      cancelarAnimacionCamara();
                      const rect = e.currentTarget.getBoundingClientRect();
                      const clickXRatio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                      const clickYRatio = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
                      const el = scrollViewportRef.current;
                      const canvas = canvasFloorRef.current;
                      if (!el || !canvas) return;
                      const elRect = el.getBoundingClientRect();
                      const canvasRect = canvas.getBoundingClientRect();
                      const targetViewportX = (canvasRect.left - elRect.left) + clickXRatio * canvasRect.width;
                      const targetViewportY = (canvasRect.top - elRect.top) + clickYRatio * canvasRect.height;
                      const targetX = el.scrollLeft + targetViewportX - elRect.width / 2;
                      const targetY = el.scrollTop + targetViewportY - elRect.height / 2;
                      const prefersReduced =
                        typeof window !== 'undefined' &&
                        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
                      el.scrollTo({
                        left: Math.max(0, targetX),
                        top: Math.max(0, targetY),
                        behavior: prefersReduced ? 'auto' : 'smooth',
                      });
                      sincronizarMinimapaCad();
                    }}
                  >
                    <rect x="0" y="0" width={COLS} height={ROWS} fill="#f1f5f9" stroke="#94a3b8" strokeWidth="0.8" />
                    {gruposNivelActual.map((g) => {
                      const lim = limitesPorGrupo.get(g.id);
                      if (!lim) return null;
                      return (
                        <rect
                          key={`mini-${g.id}`}
                          x={lim.minc}
                          y={lim.minr}
                          width={lim.maxc - lim.minc + 1}
                          height={lim.maxr - lim.minr + 1}
                          fill={TYPES[g.type]?.color || '#94a3b8'}
                          opacity={g.id === grupoActivoId ? 0.95 : 0.60}
                        />
                      );
                    })}
                    <rect
                      id="cadMinimapViewport"
                      x={0}
                      y={0}
                      width={COLS}
                      height={ROWS}
                      fill="rgba(37, 99, 235, 0.2)"
                      stroke="#2563eb"
                      strokeWidth="1.2"
                    />
                  </svg>
                </div>
              )}
              {!minimapaVisible && (
                <button
                  type="button"
                  id="btnToggleMinimap"
                  data-testid="btnToggleMinimap"
                  className="btn-show-minimap"
                  title="Mostrar minimapa"
                  onClick={() => setMinimapaVisible(true)}
                >
                  🗺 Minimapa
                </button>
              )}
            </div>

            <div className="viewport-footer">
              <span className="coordinate" id="coordinateLabel">
                {etiquetaCoordenada}
              </span>
              <div>
                <span className="kbd">Ctrl</span> + <span className="kbd">Z</span> deshacer &nbsp;{' '}
                <span className="kbd">Shift</span> + clic añadir &nbsp;{' '}
                <span className="kbd">Esc</span> limpiar
              </div>
            </div>
          </section>

          {/* 4 TARJETAS DE ESTADÍSTICAS CAD */}
          <div className="summary-strip">
            <div className="card mini-stat">
              <span>CELDAS DEL TERRENO</span>
              <strong id="totalMetric">{formatNumber(totalCeldasValidas)}</strong>
              <em>cuadrantes</em>
            </div>
            <div className="card mini-stat">
              <span>ÁREAS DEFINIDAS</span>
              <strong id="groupMetric">{gruposNivelActual.length}</strong>
              <em>grupos</em>
            </div>
            <div className="card mini-stat">
              <span>CELDAS ASIGNADAS</span>
              <strong id="assignedMetric">{formatNumber(celdasAsignadas)}</strong>
              <em>
                cuadrantes ·{' '}
                <span id="floorGeomSurfaceMetric">
                  {formatArea(
                    gruposNivelActual.reduce(
                      (acc, g) => acc + (g.superficieGeometricaM2 ?? g.cells.length * SURFACE),
                      0,
                    ),
                  )}
                </span>{' '}
                geom.
              </em>
            </div>
            <div className="card mini-stat">
              <span>SUPERFICIE LIBRE</span>
              <strong id="freeMetric">
                {formatNumber(Number((celdasLibres * SURFACE).toFixed(2)))}
              </strong>
              <em>m²</em>
              <div className="progress">
                <span
                  id="progressAssigned"
                  style={{
                    background: '#3274ef',
                    width: `${totalCeldasValidas ? (celdasAsignadas / totalCeldasValidas) * 100 : 0
                      }%`,
                  }}
                ></span>
                <span
                  id="progressFree"
                  style={{
                    background: '#dfe8f5',
                    width: `${totalCeldasValidas ? (celdasLibres / totalCeldasValidas) * 100 : 0
                      }%`,
                  }}
                ></span>
              </div>
            </div>
          </div>
        </section>

        {/* INSPECTOR LATERAL CAD */}
        <aside className={`inspector ${panelDerechoColapsado ? 'colapsada' : ''}`}>
          <section className="card pad">
            <div className="line-title">
              <h3>Propiedades del área</h3>
              <button
                type="button"
                id="btnTogglePanelDerecho"
                data-testid="btnTogglePanelDerecho"
                className="panel-collapse-btn"
                title="Ocultar inspector"
                onClick={() => setPanelDerechoColapsado(true)}
              >
                Ocultar ▶
              </button>
              <span className="pill" id="inspectorMode">
                {grupoActivoId
                  ? 'Grupo definido'
                  : celdasSeleccionadasCad.size > 0
                    ? 'Nueva selección'
                    : 'Sin selección'}
              </span>
            </div>

            {celdasSeleccionadasCad.size === 0 && !grupoActivoId && (
              <div className="empty-note" id="noInspector">
                Selecciona cuadrantes vacíos para crear un área o haz clic sobre una zona existente
                para editarla.
              </div>
            )}

            {celdasSeleccionadasCad.size > 0 && !grupoActivoId && (
              <div id="selectionInspector">
                <div className="selected-summary">
                  <div className="bubble">▦</div>
                  <div>
                    <strong id="selectedMetric">{celdasSeleccionadasCad.size} celdas</strong>
                    <small id="selectedArea">
                      {formatArea(celdasSeleccionadasCad.size * SURFACE)} de superficie
                    </small>
                  </div>
                </div>
                <div className="group-info">
                  <div className="info-tile">
                    <span>Superficie</span>
                    <strong id="selectedAreaTile">
                      {formatArea(celdasSeleccionadasCad.size * SURFACE)}
                    </strong>
                  </div>
                  <div className="info-tile">
                    <span>Disponibilidad</span>
                    <strong>Sin asignar</strong>
                  </div>
                </div>
                <button
                  className="btn primary btn-wide"
                  id="createBtn"
                  type="button"
                  onClick={() => abrirModalCrearGrupoCad()}
                >
                  ＋ Definir función del grupo
                </button>
                <button
                  className="btn btn-wide"
                  id="clearSelectRight"
                  style={{ marginTop: '8px' }}
                  type="button"
                  onClick={() => setCeldasSeleccionadasCad(new Set())}
                >
                  Descartar selección
                </button>
              </div>
            )}

            {grupoActivoId && (
              <div id="groupInspector">
                {(() => {
                  const g = gruposNivelActual.find((x) => x.id === grupoActivoId);
                  if (!g) return null;
                  return (
                    <>
                      <div className="selected-summary">
                        <div
                          className="bubble"
                          id="activeGroupBubble"
                          style={{
                            background: TYPES[g.type]?.light,
                            color: TYPES[g.type]?.text,
                          }}
                        >
                          ▦
                        </div>
                        <div>
                          <strong id="groupInspectorName">{g.name}</strong>
                          <small id="groupInspectorType">{TYPES[g.type]?.title}</small>
                        </div>
                      </div>
                      <div className="group-info">
                        <div className="info-tile">
                          <span>Cuadrantes (0,50 m)</span>
                          <strong id="groupInspectorCells">
                            {formatNumber(g.cells.length)}
                          </strong>
                        </div>
                        <div className="info-tile">
                          <span>Sup. cuadrantes</span>
                          <strong id="groupInspectorArea">
                            {formatArea(g.cells.length * SURFACE)}
                          </strong>
                        </div>
                        <div className="info-tile">
                          <span>Dimensiones reales</span>
                          <strong id="groupInspectorDims">
                            {g.anchoGeometricoM && g.largoGeometricoM
                              ? `${formatNumber(g.anchoGeometricoM)} × ${formatNumber(g.largoGeometricoM)} m`
                              : 'Según cuadrantes'}
                          </strong>
                        </div>
                        <div className="info-tile">
                          <span>Sup. geométrica</span>
                          <strong id="groupInspectorGeomArea">
                            {formatArea(g.superficieGeometricaM2 ?? g.cells.length * SURFACE)}
                          </strong>
                        </div>
                      </div>
                      <p className="subtle" id="groupInspectorNotes">
                        {g.notes || 'Sin observaciones'}
                      </p>
                      {grupoEditandoGeometriaId === g.id ? (
                        <div style={{ marginTop: '12px' }}>
                          <div style={{ padding: '10px', marginBottom: '8px', borderRadius: '8px', background: 'rgba(234, 179, 8, 0.1)', border: '1px solid rgba(234, 179, 8, 0.3)', color: '#d97706', fontSize: '11px', fontWeight: 500 }}>
                            ✏️ Editando geometría ({celdasSeleccionadasCad.size} celdas macro · {resolucionCadCm} cm).
                          </div>
                          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px', marginBottom: '8px' }}>
                            <button
                              type="button"
                              data-testid="btn-edit-geom-agregar"
                              className={`btn ${modoEdicionGeometriaCad === 'agregar' ? 'primary' : ''}`}
                              onClick={() => setModoEdicionGeometriaCad('agregar')}
                            >
                              ➕ Agregar
                            </button>
                            <button
                              type="button"
                              data-testid="btn-edit-geom-retirar"
                              className={`btn ${modoEdicionGeometriaCad === 'retirar' ? 'warning' : ''}`}
                              onClick={() => setModoEdicionGeometriaCad('retirar')}
                            >
                              ➖ Retirar
                            </button>
                          </div>
                          <button
                            className="btn primary btn-wide"
                            id="saveGeometryBtn"
                            type="button"
                            onClick={guardarGeometriaGrupoCad}
                          >
                            💾 Guardar geometría ({celdasSeleccionadasCad.size})
                          </button>
                          <button
                            className="btn btn-wide"
                            id="cancelGeometryBtn"
                            style={{ marginTop: '8px' }}
                            type="button"
                            onClick={cancelarEdicionGeometriaGrupoCad}
                          >
                            ✖ Cancelar edición
                          </button>
                        </div>
                      ) : (
                        <>
                          <button
                            className="btn primary btn-wide"
                            id="editBtn"
                            type="button"
                            onClick={abrirModalEditarGrupoCad}
                          >
                            ✎ Editar propiedades
                          </button>
                          <button
                            className="btn btn-wide"
                            id="btnCentrarZonaEnPlano"
                            data-testid="btnCentrarZonaEnPlano"
                            style={{ marginTop: '8px', color: '#16a34a', borderColor: '#86efac' }}
                            type="button"
                            onClick={() => enfocarZona(g.id)}
                          >
                            🎯 Centrar en plano
                          </button>
                          <button
                            className="btn btn-wide"
                            id="editGeometryBtn"
                            style={{ marginTop: '8px', color: '#0284c7', borderColor: '#38bdf8' }}
                            type="button"
                            onClick={iniciarEdicionGeometriaGrupoCad}
                          >
                            📐 Editar cuadrantes de la zona
                          </button>
                          <button
                            className="btn btn-wide"
                            id="deleteBtn"
                            style={{ marginTop: '8px', color: '#b24756' }}
                            type="button"
                            onClick={liberarCuadrantesGrupoActivo}
                          >
                            {celdasSeleccionadasCad.size > 0 &&
                              [...celdasSeleccionadasCad].some((c) => g.cells.includes(c)) &&
                              [...celdasSeleccionadasCad].filter((c) => g.cells.includes(c)).length < g.cells.length
                              ? `🗑 Liberar ${[...celdasSeleccionadasCad].filter((c) => g.cells.includes(c)).length} cuadrantes seleccionados`
                              : '🗑 Liberar cuadrantes'}
                          </button>
                        </>
                      )}
                    </>
                  );
                })()}
              </div>
            )}
          </section>

          {/* CAPAS DEL PLANO */}
          <section className="card pad">
            <div className="layers-head">
              <strong>Capas del plano</strong>
              <span className="pill" id="layersCount">
                {gruposNivelActual.length} {gruposNivelActual.length === 1 ? 'área' : 'áreas'}
              </span>
            </div>

            <div className="layer-list" id="layersList">
              {gruposNivelActual.map((area) => {
                const typ = TYPES[area.type];
                const oculta = capasOcultas.has(area.id);
                return (
                  <div
                    key={area.id}
                    className={`layer ${grupoActivoId === area.id ? 'active' : ''}`}
                  >
                    <span
                      className="layer-icon"
                      style={{ background: typ.light, color: typ.text }}
                    >
                      {typ.icon === 'grid' ? '▦' : typ.icon === 'door' ? '🚪' : '▢'}
                    </span>
                    <button
                      type="button"
                      className="layer-body"
                      onClick={() => {
                        setGrupoActivoId(area.id);
                        setCeldasSeleccionadasCad(new Set());
                        if (oculta) {
                          setCapasOcultas((prev) => {
                            const next = new Set(prev);
                            next.delete(area.id);
                            return next;
                          });
                        }
                      }}
                    >
                      <strong>{area.name}</strong>
                      <span>
                        {area.cells.length} celdas · {typ.title}
                      </span>
                    </button>
                    <button
                      type="button"
                      id={`btnEnfocarZona-${area.id}`}
                      data-testid={`btnEnfocarZona-${area.id}`}
                      className="layer-target-btn"
                      title="Enfocar zona en el plano"
                      onClick={(e) => {
                        e.stopPropagation();
                        enfocarZona(area.id);
                      }}
                    >
                      🎯
                    </button>
                    <button
                      type="button"
                      className="layer-eye"
                      style={{ opacity: oculta ? 0.42 : 1 }}
                      onClick={() => {
                        setCapasOcultas((prev) => {
                          const next = new Set(prev);
                          if (next.has(area.id)) next.delete(area.id);
                          else next.add(area.id);
                          return next;
                        });
                      }}
                    >
                      {oculta ? '👁‍🗨' : '👁'}
                    </button>
                  </div>
                );
              })}
              {gruposNivelActual.length === 0 && (
                <div className="empty-note">
                  Todavía no existen áreas en este nivel. Selecciona cuadrantes para crear una.
                </div>
              )}
            </div>

            <div style={{ marginTop: '12px' }}>
              <button
                className="btn btn-wide"
                id="showAllLayers"
                type="button"
                onClick={() => setCapasOcultas(new Set())}
              >
                Mostrar todas las capas
              </button>
            </div>
          </section>

          {/* LECTURA DEL ESTADO */}
          <section className="card pad">
            <div className="line-title">
              <h3>Lectura del estado</h3>
            </div>
            <div className="type-key">
              <span className="swatch" style={{ background: '#ecf2fb' }}></span> Celdas libres{' '}
              <small id="freeCount">{formatNumber(celdasLibres)}</small>
            </div>
            <div className="type-key">
              <span className="swatch" style={{ background: '#dbeafe' }}></span> Celdas asignadas{' '}
              <small id="occupiedCount">{formatNumber(celdasAsignadas)}</small>
            </div>
            <div className="type-key">
              <span
                className="swatch"
                style={{ background: '#c6dafe', borderColor: '#2962e6' }}
              ></span>{' '}
              Selección activa{' '}
              <small id="selectionCount">{celdasSeleccionadasCad.size}</small>
            </div>
          </section>
        </aside>
      </div>

      {/* ==================================================================== */}
      {/* 5. MODALES INTEGRADOS (ALMACÉN, PISO, GRUPO CAD, SALIDA, VISOR PDF)  */}
      {/* ==================================================================== */}

      {/* MODAL ALMACÉN V05 (#warehouseModal) */}
      <div
        id="warehouseModal"
        className={`warehouse-modal ${modalAlmacenAbierto ? 'open' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-hidden={!modalAlmacenAbierto}
      >
        <div className="warehouse-dialog card">
          <div className="warehouse-dialog-head">
            <div>
              <h2 id="warehouseModalTitle">
                {modoEdicionAlmacen ? 'Editar datos del almacén' : 'Nuevo almacén'}
              </h2>
              <p>Define un almacén independiente con su propio plano, niveles, zonas y mercancía.</p>
            </div>
            <button
              id="warehouseClose"
              type="button"
              className="btn icon-btn"
              onClick={() => setModalAlmacenAbierto(false)}
            >
              ✕
            </button>
          </div>

          <form id="warehouseForm" autoComplete="off" onSubmit={guardarAlmacen}>
            <div className="warehouse-dialog-body">
              <div className="warehouse-form-grid">
                <div className="v4-field">
                  <label htmlFor="warehouseName">
                    <span>Nombre del almacén *</span>
                  </label>
                  <input
                    id="warehouseName"
                    type="text"
                    maxLength={70}
                    placeholder="Ej.: Almacén Lurín Nave B"
                    required
                    value={almNombre}
                    onChange={(e) => setAlmNombre(e.target.value)}
                  />
                </div>

                <div className="v4-field">
                  <label htmlFor="warehouseCode">
                    <span>Código identificador (opcional)</span>
                  </label>
                  <input
                    id="warehouseCode"
                    type="text"
                    maxLength={24}
                    placeholder="Automático (ALM-XXX) o personalizado"
                    disabled={modoEdicionAlmacen}
                    value={almCodigo}
                    onChange={(e) => setAlmCodigo(e.target.value)}
                  />
                </div>
              </div>

              <div className="v4-field" style={{ marginTop: '8px' }}>
                <label htmlFor="warehouseAddress">
                  <span>Dirección / ubicación física</span>
                </label>
                <input
                  id="warehouseAddress"
                  type="text"
                  maxLength={180}
                  placeholder="Ej.: Av. Industrial 450, Lurín"
                  value={almDireccion}
                  onChange={(e) => setAlmDireccion(e.target.value)}
                />
              </div>

              <div className="warehouse-shape-title">Forma base del perímetro</div>
              <div className="warehouse-shapes" id="warehouseShapes">
                {(
                  [
                    'rectangular',
                    'forma_l',
                    'forma_t',
                    'trapecio',
                    'poligono_libre',
                  ] as FormaAlmacen[]
                ).map((forma) => (
                  <label key={forma}>
                    <input
                      type="radio"
                      name="warehouseShape"
                      value={forma}
                      checked={almForma === forma}
                      onChange={() => setAlmForma(forma)}
                    />
                    <span>
                      {forma === 'rectangular'
                        ? '▭ Rectangular'
                        : forma === 'forma_l'
                          ? '⌞ Forma en L'
                          : forma === 'forma_t'
                            ? '⊤ Forma en T'
                            : forma === 'trapecio'
                              ? '⬡ Trapecio'
                              : '✎ Personalizado'}
                    </span>
                  </label>
                ))}
              </div>

              <div className="warehouse-form-grid">
                <div className="v4-field">
                  <label htmlFor="warehouseWidth">
                    <span>Ancho en metros (1 a 150 m, paso 0,1) *</span>
                  </label>
                  <input
                    id="warehouseWidth"
                    type="number"
                    min="1"
                    max="150"
                    step="0.1"
                    required
                    value={almAnchoStr}
                    onChange={(e) => setAlmAnchoStr(e.target.value)}
                  />
                </div>

                <div className="v4-field">
                  <label htmlFor="warehouseLength">
                    <span>Largo en metros (1 a 150 m, paso 0,1) *</span>
                  </label>
                  <input
                    id="warehouseLength"
                    type="number"
                    min="1"
                    max="150"
                    step="0.1"
                    required
                    value={almLargoStr}
                    onChange={(e) => setAlmLargoStr(e.target.value)}
                  />
                </div>

                <div className="v4-field">
                  <label htmlFor="warehouseHeight">
                    <span>Altura libre (m) *</span>
                  </label>
                  <input
                    id="warehouseHeight"
                    type="number"
                    min="1.5"
                    max="30"
                    step="0.1"
                    required
                    value={almAlturaStr}
                    onChange={(e) => setAlmAlturaStr(e.target.value)}
                  />
                </div>

                <div className="v4-field">
                  <label htmlFor="warehouseFloorsInput">
                    <span>Cantidad de pisos (1 a 10) *</span>
                  </label>
                  <input
                    id="warehouseFloorsInput"
                    type="number"
                    min="1"
                    max="10"
                    step="1"
                    required
                    value={almPisosStr}
                    onChange={(e) => setAlmPisosStr(e.target.value)}
                  />
                </div>
              </div>

              {almForma === 'forma_l' && (
                <div className="warehouse-form-grid" style={{ marginTop: '8px' }}>
                  <div className="v4-field">
                    <label htmlFor="warehouseLBranchW">Ancho brazo L (m, opcional)</label>
                    <input id="warehouseLBranchW" type="number" step="0.1" min="0.1" placeholder="Por defecto 60 %" value={almBrazoAnchoStr} onChange={(e) => setAlmBrazoAnchoStr(e.target.value)} />
                  </div>
                  <div className="v4-field">
                    <label htmlFor="warehouseLBranchL">Largo recorte L (m, opcional)</label>
                    <input id="warehouseLBranchL" type="number" step="0.1" min="0.1" placeholder="Por defecto 43 %" value={almBrazoLargoStr} onChange={(e) => setAlmBrazoLargoStr(e.target.value)} />
                  </div>
                </div>
              )}

              {almForma === 'forma_t' && (
                <div className="warehouse-form-grid" style={{ marginTop: '8px' }}>
                  <div className="v4-field">
                    <label htmlFor="warehouseTHeadL">Largo cabeza T (m, opcional)</label>
                    <input id="warehouseTHeadL" type="number" step="0.1" min="0.1" placeholder="Por defecto 43 %" value={almCabezaLargoStr} onChange={(e) => setAlmCabezaLargoStr(e.target.value)} />
                  </div>
                  <div className="v4-field">
                    <label htmlFor="warehouseTStemW">Ancho tronco T (m, opcional)</label>
                    <input id="warehouseTStemW" type="number" step="0.1" min="0.1" placeholder="Por defecto 56 %" value={almTroncoAnchoStr} onChange={(e) => setAlmTroncoAnchoStr(e.target.value)} />
                  </div>
                </div>
              )}

              {almForma === 'trapecio' && (
                <div className="warehouse-form-grid" style={{ marginTop: '8px' }}>
                  <div className="v4-field">
                    <label htmlFor="warehouseTrapBase">Base inferior trapecio (m, opcional)</label>
                    <input id="warehouseTrapBase" type="number" step="0.1" min="0.1" placeholder="Por defecto 74 %" value={almBaseInfStr} onChange={(e) => setAlmBaseInfStr(e.target.value)} />
                  </div>
                </div>
              )}

              {almForma === 'poligono_libre' && (
                <div className="warehouse-polygon" id="warehousePolygonWrap">
                  <label className="v4-field">
                    <span>
                      Vértices del polígono <small>(pares X,Y en metros separados por punto y coma)</small>
                    </span>
                    <textarea
                      id="warehouseVertices"
                      placeholder="0,0; 20,0; 20,8; 12,8; 12,13; 0,13"
                      value={almVerticesRaw}
                      onChange={(e) => setAlmVerticesRaw(e.target.value)}
                    ></textarea>
                  </label>
                </div>
              )}

              {/* Previsualización interactiva con canvas */}
              <div className="warehouse-preview-block">
                <div>
                  <strong>Previsualización del perímetro</strong>
                  <small id="warehousePreviewHelp">
                    Precisión real de 0,10 m (10 cm) · área calculada por polígono exacto (Shoelace).
                  </small>
                  <div
                    style={{ marginTop: '9px', fontSize: '11px', color: '#274b80', fontWeight: 'bold' }}
                    id="warehouseAreaEstimate"
                  >
                    {(() => {
                      const wNum = parseFloat(almAnchoStr);
                      const lNum = parseFloat(almLargoStr);
                      if (!Number.isFinite(wNum) || !Number.isFinite(lNum) || wNum <= 0 || lNum <= 0) {
                        return 'Área geométrica: indica dimensiones válidas';
                      }
                      const pForm: ParametrosFormaM03 = {
                        brazoAnchoM: parseFloat(almBrazoAnchoStr) > 0 ? parseFloat(almBrazoAnchoStr) : undefined,
                        brazoLargoM: parseFloat(almBrazoLargoStr) > 0 ? parseFloat(almBrazoLargoStr) : undefined,
                        cabezaLargoM: parseFloat(almCabezaLargoStr) > 0 ? parseFloat(almCabezaLargoStr) : undefined,
                        troncoAnchoM: parseFloat(almTroncoAnchoStr) > 0 ? parseFloat(almTroncoAnchoStr) : undefined,
                        baseInferiorM: parseFloat(almBaseInfStr) > 0 ? parseFloat(almBaseInfStr) : undefined,
                      };
                      const verts = almVerticesRaw
                        ? almVerticesRaw
                            .split(';')
                            .map((s) => s.trim().split(',').map(Number))
                            .filter(([x, y]) => Number.isFinite(x) && Number.isFinite(y))
                            .map(([x, y]) => ({ x, y }))
                        : [];
                      const poly = construirPoligonoFormaFE(almForma, wNum, lNum, verts, pForm);
                      const areaReal = areaPoligonoShoelace(poly);
                      const perimReal = perimetroPoligono(poly);
                      return `Área geométrica: ${formatArea(areaReal)} · Perímetro: ${perimReal.toFixed(2)} m · ${Math.round(areaReal * 100)} microceldas teóricas`;
                    })()}
                  </div>
                </div>
                <canvas
                  id="warehousePreview"
                  ref={canvasPreviewRef}
                  width="260"
                  height="160"
                />
              </div>

              {almErrorValidacion && (
                <div className="warehouse-validation" id="warehouseValidation">
                  {almErrorValidacion}
                </div>
              )}
            </div>

            <div className="warehouse-dialog-footer">
              <button
                type="button"
                className="btn"
                id="warehouseCancel"
                onClick={() => setModalAlmacenAbierto(false)}
              >
                Cancelar
              </button>
              <button type="submit" className="btn primary" id="warehouseSave" disabled={guardandoAlmacen}>
                {guardandoAlmacen ? 'Guardando...' : modoEdicionAlmacen ? 'Guardar datos del almacén' : 'Crear almacén'}
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* MODAL PISO V05 (#v5FloorModal) */}
      <div
        id="v5FloorModal"
        className={`warehouse-modal ${modalPisoAbierto ? 'open' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-hidden={!modalPisoAbierto}
      >
        <div className="warehouse-dialog card v5-floor-manager">
          <div className="warehouse-dialog-head">
            <div>
              <h2 id="v5FloorTitle">
                {modoEdicionPiso
                  ? `Gestionar Piso ${pisoActivoObj?.pisoNumero || 1} — ${pisoActivoObj?.name || 'Nivel'}`
                  : 'Crear nuevo piso'}
              </h2>
              <p id="v5FloorContext">
                Almacén {almacenActivo?.code}. El borde seguirá el perímetro «
                {almacenActivo?.shapeLabel}» y podrá reducirse opcionalmente.
              </p>
            </div>
            <button
              id="v5FloorClose"
              type="button"
              className="btn icon-btn"
              onClick={() => setModalPisoAbierto(false)}
            >
              ✕
            </button>
          </div>

          <form id="v5FloorForm" autoComplete="off" onSubmit={guardarPiso}>
            <div className="warehouse-dialog-body">
              <div className="v4-field">
                <label htmlFor="v5FloorName">
                  <span>Nombre descriptivo del piso *</span>
                </label>
                <input
                  id="v5FloorName"
                  type="text"
                  maxLength={40}
                  placeholder="Ej.: Segundo piso"
                  required
                  value={pisoNombre}
                  onChange={(e) => setPisoNombre(e.target.value)}
                />
              </div>

              <div className="warehouse-form-grid">
                <div className="v4-field">
                  <label htmlFor="v5FloorInset">
                    <span>Retiro perimétrico en metros (0 a 20 m, paso 0,1)</span>
                  </label>
                  <input
                    id="v5FloorInset"
                    type="number"
                    min="0"
                    max="20"
                    step="0.1"
                    disabled={modoEdicionPiso && Number(pisoActivoObj?.pisoNumero || 1) === 1}
                    value={pisoInsetStr}
                    onChange={(e) => setPisoInsetStr(e.target.value)}
                  />
                </div>

                <div className="v4-field">
                  <label htmlFor="v5FloorHeight">
                    <span>Altura libre (m, 1,5 a 30)</span>
                  </label>
                  <input
                    id="v5FloorHeight"
                    type="number"
                    min="1.5"
                    max="30"
                    step="0.1"
                    value={pisoAlturaStr}
                    onChange={(e) => setPisoAlturaStr(e.target.value)}
                  />
                </div>
              </div>

              <div className="v5-floor-note">
                El retiro reduce uniformemente la huella sobre el perímetro del galpón. La planta baja
                ocupa siempre el 100% del perímetro base.
              </div>

              {pisoError && <div id="v5FloorError">{pisoError}</div>}
            </div>

            <div className="warehouse-dialog-footer" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                {modoEdicionPiso && almacenActivo && almacenActivo.floors.length > 1 && Number(pisoActivoObj?.pisoNumero || 1) > 1 && (
                  <button
                    type="button"
                    className="btn warning"
                    id="v5FloorDelete"
                    data-testid="v5FloorDelete"
                    disabled={guardandoPiso}
                    onClick={eliminarPisoActivo}
                  >
                    Eliminar piso
                  </button>
                )}
              </div>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  type="button"
                  className="btn"
                  id="v5FloorCancel"
                  onClick={() => setModalPisoAbierto(false)}
                >
                  Cancelar
                </button>
                <button type="submit" className="btn primary" id="v5FloorSave" disabled={guardandoPiso}>
                  {guardandoPiso ? 'Guardando...' : modoEdicionPiso ? 'Guardar cambios' : 'Crear piso'}
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>

      {/* MODAL GRUPO CAD (#modalBackdrop / #cadModal) */}
      <div
        className={`modal-backdrop ${modalGrupoAbierto ? 'show open' : ''}`}
        id="cadModal"
        aria-hidden={!modalGrupoAbierto}
      >
        <div aria-modal="true" className="modal" role="dialog">
          <div className="modal-header">
            <div>
              <h2 id="modalTitle">
                {modoModalGrupo === 'create' ? 'Crear área operativa' : 'Editar área operativa'}
              </h2>
              <p id="modalSubtitle">
                {modoModalGrupo === 'create'
                  ? 'Define la función del grupo de celdas seleccionado.'
                  : 'Modifica la definición del grupo conservando sus cuadrantes.'}
              </p>
            </div>
            <button
              aria-label="Cerrar"
              className="btn icon-btn"
              id="closeModal"
              type="button"
              onClick={() => setModalGrupoAbierto(false)}
            >
              ✕
            </button>
          </div>

          <form id="groupForm" onSubmit={guardarGrupoCad}>
            <div className="modal-body">
              <div className="field">
                <label htmlFor="groupName">Nombre de la agrupación *</label>
                <input
                  autoComplete="off"
                  id="groupName"
                  maxLength={45}
                  placeholder="Ej.: Estiba norte"
                  required
                  value={grupoNombre}
                  onChange={(e) => setGrupoNombre(e.target.value)}
                />
              </div>

              <div className="modal-row">
                <div className="field">
                  <label htmlFor="groupType">Función del grupo *</label>
                  <select
                    id="groupType"
                    required
                    value={grupoTipo}
                    onChange={(e) => setGrupoTipo(e.target.value as TipoFuncionCelda)}
                  >
                    {(Object.keys(TYPES) as TipoFuncionCelda[]).map((k) => (
                      <option key={k} value={k}>
                        {TYPES[k].title}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="field">
                  <label htmlFor="groupLevel">Nivel</label>
                  <input
                    id="groupLevel"
                    readOnly
                    value={`Piso ${pisoActivoObj?.pisoNumero || 1} — ${pisoActivoObj?.name || 'Planta baja'}`}
                  />
                </div>
              </div>

              <div className="modal-row">
                <div className="field">
                  <label htmlFor="groupColStart">Columna inicial (1..{COLS})</label>
                  <input
                    id="groupColStart"
                    type="number"
                    min={1}
                    max={COLS}
                    value={grupoColInicio}
                    onChange={(e) => {
                      const v = e.target.value;
                      setGrupoColInicio(v);
                      aplicarRangoCuadrantesModalCad(grupoFilaInicio, grupoFilaFin, v, grupoColFin, true);
                    }}
                  />
                </div>
                <div className="field">
                  <label htmlFor="groupColEnd">Columna final (1..{COLS})</label>
                  <input
                    id="groupColEnd"
                    type="number"
                    min={1}
                    max={COLS}
                    value={grupoColFin}
                    onChange={(e) => {
                      const v = e.target.value;
                      setGrupoColFin(v);
                      aplicarRangoCuadrantesModalCad(grupoFilaInicio, grupoFilaFin, grupoColInicio, v, true);
                    }}
                  />
                </div>
                <div className="field">
                  <label htmlFor="groupRowStart">Fila inicial (1..{ROWS})</label>
                  <input
                    id="groupRowStart"
                    type="number"
                    min={1}
                    max={ROWS}
                    value={grupoFilaInicio}
                    onChange={(e) => {
                      const v = e.target.value;
                      setGrupoFilaInicio(v);
                      aplicarRangoCuadrantesModalCad(v, grupoFilaFin, grupoColInicio, grupoColFin, true);
                    }}
                  />
                </div>
                <div className="field">
                  <label htmlFor="groupRowEnd">Fila final (1..{ROWS})</label>
                  <input
                    id="groupRowEnd"
                    type="number"
                    min={1}
                    max={ROWS}
                    value={grupoFilaFin}
                    onChange={(e) => {
                      const v = e.target.value;
                      setGrupoFilaFin(v);
                      aplicarRangoCuadrantesModalCad(grupoFilaInicio, v, grupoColInicio, grupoColFin, true);
                    }}
                  />
                </div>
              </div>

              <div className="modal-row">
                <div className="field">
                  <label htmlFor="groupGeomX">X inicio (m)</label>
                  <input
                    id="groupGeomX"
                    type="number"
                    step="0.1"
                    min="0"
                    max={almacenActivo?.width || 150}
                    value={grupoXInicioGeom}
                    onChange={(e) => {
                      const v = e.target.value;
                      setGrupoXInicioGeom(v);
                      aplicarRectanguloMetricoModalCad(v, grupoYInicioGeom, grupoAnchoGeom, grupoLargoGeom);
                    }}
                  />
                </div>
                <div className="field">
                  <label htmlFor="groupGeomY">Y inicio (m)</label>
                  <input
                    id="groupGeomY"
                    type="number"
                    step="0.1"
                    min="0"
                    max={almacenActivo?.length || 150}
                    value={grupoYInicioGeom}
                    onChange={(e) => {
                      const v = e.target.value;
                      setGrupoYInicioGeom(v);
                      aplicarRectanguloMetricoModalCad(grupoXInicioGeom, v, grupoAnchoGeom, grupoLargoGeom);
                    }}
                  />
                </div>
                <div className="field">
                  <label htmlFor="groupGeomWidth">Ancho exacto (m)</label>
                  <input
                    id="groupGeomWidth"
                    type="number"
                    step="0.1"
                    min="0.1"
                    max={almacenActivo?.width || 150}
                    value={grupoAnchoGeom}
                    onChange={(e) => {
                      const v = e.target.value;
                      setGrupoAnchoGeom(v);
                      aplicarRectanguloMetricoModalCad(grupoXInicioGeom, grupoYInicioGeom, v, grupoLargoGeom);
                    }}
                  />
                </div>
                <div className="field">
                  <label htmlFor="groupGeomLength">Largo exacto (m)</label>
                  <input
                    id="groupGeomLength"
                    type="number"
                    step="0.1"
                    min="0.1"
                    max={almacenActivo?.length || 150}
                    value={grupoLargoGeom}
                    onChange={(e) => {
                      const v = e.target.value;
                      setGrupoLargoGeom(v);
                      aplicarRectanguloMetricoModalCad(grupoXInicioGeom, grupoYInicioGeom, grupoAnchoGeom, v);
                    }}
                  />
                </div>
              </div>

              <div className="modal-row">
                <div className="field">
                  <label>Cuadrantes involucrados (0,50 × 0,50 m)</label>
                  <input
                    id="groupCellCount"
                    readOnly
                    value={`${modoModalGrupo === 'create' || celdasSeleccionadasCad.size > 0
                      ? celdasSeleccionadasCad.size
                      : gruposNivelActual.find((x) => x.id === grupoActivoId)?.cells.length || 0
                      } cuadrantes`}
                  />
                </div>

                <div className="field">
                  <label>Superficie (cuadrantes / geométrica)</label>
                  <input
                    id="groupSurface"
                    readOnly
                    value={`${formatArea(
                      (modoModalGrupo === 'create' || celdasSeleccionadasCad.size > 0
                        ? celdasSeleccionadasCad.size
                        : gruposNivelActual.find((x) => x.id === grupoActivoId)?.cells.length || 0) *
                      SURFACE,
                    )} · Geom: ${formatArea(
                      (parseFloat(grupoAnchoGeom) || 0) * (parseFloat(grupoLargoGeom) || 0),
                    )}`}
                  />
                </div>
              </div>

              <div className="field" style={{ marginBottom: 0 }}>
                <label htmlFor="groupNotes">Observaciones</label>
                <textarea
                  id="groupNotes"
                  maxLength={260}
                  placeholder="Restricciones de uso, acceso, finalidad, etc."
                  value={grupoNotas}
                  onChange={(e) => setGrupoNotas(e.target.value)}
                />
              </div>
            </div>

            <div className="modal-footer">
              <span className="subtle">Persistencia en PostgreSQL</span>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  className="btn"
                  id="cancelModal"
                  type="button"
                  onClick={() => setModalGrupoAbierto(false)}
                >
                  Cancelar
                </button>
                <button className="btn primary" id="submitGroup" type="submit">
                  {modoModalGrupo === 'create' ? 'Aplicar al plano' : 'Guardar propiedades'}
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>

      {/* MODAL CONTEXTUAL: SALIDA DE MERCANCÍA (P0-03, COR-02, T-02) */}
      {modalSalidaAbierto && ingresoParaSalida && (() => {
        const saldoMax =
          ingresoParaSalida.saldoDisponible !== undefined
            ? ingresoParaSalida.saldoDisponible
            : ingresoParaSalida.qty;
        const celdasDisponibles = ingresoParaSalida.cuadrantesDetalle || [];

        // Si el usuario eligió seleccionar directamente en el mapa principal en pantalla completa (solo Pestaña 1):
        if (modoSalidaLienzoPrincipal) {
          if (tabActiva !== 'visualizacion') return null;
          return (
            <div
              id="barraFlotanteDespachoLienzo"
              style={{
                position: 'fixed',
                bottom: '24px',
                left: '50%',
                transform: 'translateX(-50%)',
                zIndex: 150,
                backgroundColor: 'rgba(255, 255, 255, 0.97)',
                backdropFilter: 'blur(8px)',
                border: '2px solid #2563eb',
                borderRadius: '16px',
                padding: '14px 20px',
                boxShadow: '0 20px 45px rgba(0, 0, 0, 0.28)',
                display: 'flex',
                alignItems: 'center',
                gap: '18px',
                maxWidth: '94vw',
                width: '850px',
              }}
            >
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span style={{ fontSize: '20px' }}>📦</span>
                  <div style={{ minWidth: 0 }}>
                    <strong style={{ fontSize: '13px', color: '#0f172a', display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      Modo Despacho en Mapa Principal: {ingresoParaSalida.number}
                    </strong>
                    <span style={{ fontSize: '11px', color: '#64748b', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', display: 'block' }}>
                      {ingresoParaSalida.product} · Cliente: {ingresoParaSalida.client}
                    </span>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '12px', marginTop: '5px', fontSize: '11px' }}>
                  <span style={{ color: '#1d4ed8', fontWeight: 700 }}>
                    🟦 A liberar: {esSalidaTotal ? celdasDisponibles.length : celdasSeleccionadasSalida.length} celdas
                  </span>
                  <span style={{ color: '#b45309', fontWeight: 700 }}>
                    🟧 Retenidas: {celdasDisponibles.length - (esSalidaTotal ? celdasDisponibles.length : celdasSeleccionadasSalida.length)} celdas
                  </span>
                  <span style={{ color: '#475569' }}>
                    (Haz clic en los cuadrantes de la mercancía en el plano para alternar)
                  </span>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexShrink: 0 }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                  <label style={{ fontSize: '10px', fontWeight: 700, color: '#475569' }}>CANTIDAD *</label>
                  <input
                    type="number"
                    step="any"
                    min="0.0001"
                    max={saldoMax}
                    value={cantidadSalida}
                    disabled={esSalidaTotal}
                    onChange={(e) => setCantidadSalida(Number(e.target.value) || 0)}
                    style={{ width: '85px', padding: '5px 8px', fontSize: '12px', fontWeight: 700, borderRadius: '6px', border: '1px solid #cbd5e1' }}
                  />
                </div>

                <button
                  type="button"
                  className="btn"
                  id="btnVolverModalSalida"
                  onClick={() => setModoSalidaLienzoPrincipal(false)}
                  style={{ padding: '8px 12px', fontSize: '12px' }}
                >
                  📋 Abrir Formulario
                </button>

                <button
                  type="button"
                  id="btnConfirmarSalidaFlotante"
                  className="btn primary"
                  onClick={(e) => manejarRegistrarSalida(e as any)}
                  style={{ padding: '8px 16px', fontSize: '12px', fontWeight: 700, backgroundColor: '#2563eb', color: '#fff' }}
                >
                  ✓ Confirmar Salida
                </button>

                <button
                  type="button"
                  className="btn icon-btn"
                  onClick={() => {
                    setModoSalidaLienzoPrincipal(false);
                    setModalSalidaAbierto(false);
                  }}
                  style={{ padding: '6px', color: '#64748b' }}
                >
                  ✕
                </button>
              </div>
            </div>
          );
        }

        return (
          <div className="modal-backdrop show" style={{ zIndex: 120 }}>
            <div className="modal" style={{ maxWidth: '920px', width: '95vw', maxHeight: '92vh', overflowY: 'auto' }}>
              <div className="modal-header">
                <div>
                  <h2 id="modalSalidaTitulo">Registrar Salida de Mercancía</h2>
                  <p>
                    Despacho sobre {ingresoParaSalida.number} — {ingresoParaSalida.product} (Cliente: {ingresoParaSalida.client})
                  </p>
                </div>
                <button
                  type="button"
                  className="btn icon-btn"
                  onClick={() => setModalSalidaAbierto(false)}
                >
                  ✕
                </button>
              </div>
              <form onSubmit={manejarRegistrarSalida}>
                <div className="modal-body" style={{ padding: '16px' }}>
                  {/* Selector Salida Parcial vs Liberar Todo */}
                  <div style={{ display: 'flex', gap: '8px', marginBottom: '14px' }}>
                    <button
                      type="button"
                      id="btnModoSalidaParcial"
                      className={`btn ${!esSalidaTotal ? 'primary' : ''}`}
                      style={{ flex: 1, padding: '9px 12px', fontWeight: 600, fontSize: '13px' }}
                      onClick={() => {
                        setEsSalidaTotal(false);
                        if (cantidadSalida >= saldoMax) setCantidadSalida(Math.max(1, Math.min(saldoMax - 1, 1)));
                      }}
                    >
                      📦 Salida Parcial
                    </button>
                    <button
                      type="button"
                      id="btnModoSalidaTotal"
                      className={`btn ${esSalidaTotal ? 'primary' : ''}`}
                      style={{ flex: 1, padding: '9px 12px', fontWeight: 600, fontSize: '13px' }}
                      onClick={() => {
                        setEsSalidaTotal(true);
                        setCantidadSalida(saldoMax);
                        setCeldasSeleccionadasSalida([...celdasDisponibles]);
                      }}
                    >
                      🚀 Liberar Todo (Salida Total)
                    </button>
                  </div>

                  {esSalidaTotal ? (
                    <div style={{
                      backgroundColor: 'rgba(239, 177, 81, 0.12)',
                      border: '1px solid rgba(239, 177, 81, 0.4)',
                      borderRadius: '8px',
                      padding: '10px 12px',
                      marginBottom: '14px',
                      fontSize: '13px',
                      color: '#b45309'
                    }}>
                      <strong>Salida Total:</strong> Se despachará el saldo completo de <strong>{saldoMax} {ingresoParaSalida.unit}</strong> y se liberarán automáticamente todas las celdas activas ({celdasDisponibles.length} cuadrantes). La cantidad queda bloqueada.
                    </div>
                  ) : (
                    <div style={{
                      backgroundColor: 'rgba(59, 130, 246, 0.08)',
                      border: '1px solid rgba(59, 130, 246, 0.25)',
                      borderRadius: '8px',
                      padding: '10px 12px',
                      marginBottom: '14px',
                      fontSize: '13px',
                      color: '#1e40af'
                    }}>
                      <strong>Salida Parcial:</strong> Ingrese la cantidad a despachar y seleccione qué cuadrantes específicos desea liberar. Las celdas no seleccionadas permanecerán ocupadas con el saldo restante.
                    </div>
                  )}

                  {/* Layout a dos columnas: Izquierda Mapa Interactivo, Derecha Parámetros */}
                  <div style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))',
                    gap: '16px',
                    alignItems: 'start'
                  }}>
                    {/* PANEL IZQUIERDO: MAPA INTERACTIVO DE CUADRANTES OCUPADOS CON CONTEXTO COMPLETO */}
                    <div style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '10px',
                      backgroundColor: 'var(--bg-card, #f8fafc)',
                      border: '1px solid var(--border-color, #cbd5e1)',
                      borderRadius: '10px',
                      padding: '14px',
                    }}>
                      {/* Pestañas de vista del mapa en el modal */}
                      <div style={{ display: 'flex', gap: '6px' }}>
                        <button
                          type="button"
                          id="btnVistaModalMapaAlmacen"
                          className={`btn ${vistaModalSalida === 'mapa_almacen' ? 'primary' : ''}`}
                          style={{ fontSize: '11px', padding: '5px 8px', flex: 1 }}
                          onClick={() => setVistaModalSalida('mapa_almacen')}
                        >
                          🗺️ Contexto del Almacén
                        </button>
                        <button
                          type="button"
                          id="btnVistaModalLote"
                          className={`btn ${vistaModalSalida === 'lote_cuadrantes' ? 'primary' : ''}`}
                          style={{ fontSize: '11px', padding: '5px 8px', flex: 1 }}
                          onClick={() => setVistaModalSalida('lote_cuadrantes')}
                        >
                          📦 Sólo Lote ({celdasDisponibles.length})
                        </button>
                        <button
                          type="button"
                          id="btnSeleccionarEnLienzoPrincipal"
                          className="btn"
                          title="Permite interactuar en pantalla completa directamente sobre el plano general"
                          style={{ fontSize: '11px', padding: '5px 8px', backgroundColor: '#e0f2fe', color: '#0369a1', borderColor: '#bae6fd' }}
                          onClick={() => setModoSalidaLienzoPrincipal(true)}
                        >
                          👁️ Plano Completo
                        </button>
                      </div>

                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div>
                          <span style={{ fontWeight: 700, fontSize: '12px', color: 'var(--text-foreground, #0f172a)' }}>
                            {vistaModalSalida === 'mapa_almacen' ? 'Distribución Espacial en el Depósito' : 'Cuadrantes de esta Mercancía'}
                          </span>
                          <span style={{ fontSize: '11px', color: '#64748b', display: 'block' }}>
                            {ingresoParaSalida.pisoNumero ? `Piso ${ingresoParaSalida.pisoNumero}` : 'Piso 1'} · {celdasDisponibles.length} cuadrantes asignados
                          </span>
                        </div>
                        {!esSalidaTotal && celdasDisponibles.length > 0 && (
                          <div style={{ display: 'flex', gap: '6px' }}>
                            <button
                              type="button"
                              className="btn"
                              id="btnMarcarTodosCuadrantes"
                              style={{ fontSize: '11px', padding: '3px 8px' }}
                              onClick={() => {
                                setCeldasSeleccionadasSalida([...celdasDisponibles]);
                                const todasMasks: Record<string, number> = {};
                                for (const cd of celdasDisponibles) {
                                  todasMasks[`${cd.fila}-${cd.columna}`] = Number(cd.mascaraSubceldas ?? MASCARA_COMPLETA_25);
                                }
                                setSubceldasSalidaMaskPorCoord(todasMasks);
                              }}
                            >
                              Marcar todos
                            </button>
                            <button
                              type="button"
                              className="btn"
                              id="btnDesmarcarCuadrantes"
                              style={{ fontSize: '11px', padding: '3px 8px' }}
                              onClick={() => {
                                setCeldasSeleccionadasSalida([]);
                                setSubceldasSalidaMaskPorCoord({});
                              }}
                            >
                              Limpiar
                            </button>
                          </div>
                        )}
                      </div>

                      {/* Renderizado de vista según modo de visualización */}
                      {vistaModalSalida === 'mapa_almacen' ? (() => {
                        // Minimapa con contexto de mercancías circundantes
                        const celdasLoteSet = new Set(celdasDisponibles.map(cd => `${cd.fila}-${cd.columna}`));
                        let minF = Infinity, maxF = -Infinity, minC = Infinity, maxC = -Infinity;
                        for (const cd of celdasDisponibles) {
                          if (cd.fila < minF) minF = cd.fila;
                          if (cd.fila > maxF) maxF = cd.fila;
                          if (cd.columna < minC) minC = cd.columna;
                          if (cd.columna > maxC) maxC = cd.columna;
                        }
                        const fInicio = Math.max(0, (minF === Infinity ? 0 : minF) - 2);
                        const fFin = Math.min(ROWS - 1, (maxF === -Infinity ? 5 : maxF) + 2);
                        const cInicio = Math.max(0, (minC === Infinity ? 0 : minC) - 3);
                        const cFin = Math.min(COLS - 1, (maxC === -Infinity ? 6 : maxC) + 3);
                        const totalColsSub = cFin - cInicio + 1;

                        const filasArray: number[] = [];
                        for (let f = fInicio; f <= fFin; f++) filasArray.push(f);
                        const colsArray: number[] = [];
                        for (let c = cInicio; c <= cFin; c++) colsArray.push(c);

                        return (
                          <div style={{
                            maxHeight: '260px',
                            overflow: 'auto',
                            backgroundColor: '#ffffff',
                            border: '1px solid #cbd5e1',
                            borderRadius: '8px',
                            padding: '8px'
                          }}>
                            <div style={{
                              display: 'grid',
                              gridTemplateColumns: `repeat(${totalColsSub}, minmax(36px, 1fr))`,
                              gap: '4px'
                            }}>
                              {filasArray.map(f =>
                                colsArray.map(c => {
                                  const idx = f * COLS + c;
                                  const esDeEsteLote = celdasLoteSet.has(`${f}-${c}`);
                                  const otroOcupante = !esDeEsteLote ? mapaOcupacionNivel.get(idx) : null;
                                  const codigo = `F${String(f + 1).padStart(2, '0')}-C${String(c + 1).padStart(2, '0')}`;
                                  const cdObj = celdasDisponibles.find(x => x.fila === f && x.columna === c);
                                  const estaMarcada = esSalidaTotal || (cdObj && celdasSeleccionadasSalida.some(s => s.fila === f && s.columna === c));

                                  if (esDeEsteLote && cdObj) {
                                    return (
                                      <button
                                        key={`ctx-cell-${f}-${c}`}
                                        type="button"
                                        disabled={esSalidaTotal}
                                        id={`mapaCeldaSalida-${codigo}`}
                                        onClick={() => {
                                          if (esSalidaTotal) return;
                                          if (estaMarcada) {
                                            setCeldasSeleccionadasSalida(prev => prev.filter(s => !(s.fila === f && s.columna === c)));
                                          } else {
                                            setCeldasSeleccionadasSalida(prev => [...prev, cdObj]);
                                          }
                                        }}
                                        title={`Cuadrante ${codigo}: ${estaMarcada ? 'Marcado para LIBERAR' : 'Permanece OCUPADO con saldo'}`}
                                        style={{
                                          padding: '5px 2px',
                                          borderRadius: '6px',
                                          minHeight: '46px',
                                          display: 'flex',
                                          flexDirection: 'column',
                                          alignItems: 'center',
                                          justifyContent: 'center',
                                          cursor: esSalidaTotal ? 'default' : 'pointer',
                                          border: estaMarcada ? '2px solid #2563eb' : '2px solid #d97706',
                                          backgroundColor: estaMarcada ? 'rgba(37, 99, 235, 0.16)' : 'rgba(245, 158, 11, 0.18)',
                                          boxShadow: estaMarcada ? '0 0 0 1px #2563eb' : 'none',
                                          transition: 'all 0.15s ease'
                                        }}
                                      >
                                        <span style={{ fontSize: '11px', fontWeight: 800, color: estaMarcada ? '#1d4ed8' : '#b45309' }}>
                                          {codigo}
                                        </span>
                                        <span style={{ fontSize: '9px', fontWeight: 800, color: estaMarcada ? '#2563eb' : '#d97706' }}>
                                          {estaMarcada ? 'LIBERAR' : 'RETENIDO'}
                                        </span>
                                      </button>
                                    );
                                  }

                                  if (otroOcupante) {
                                    return (
                                      <div
                                        key={`ctx-cell-${f}-${c}`}
                                        title={`Ocupado: ${otroOcupante.number} (${otroOcupante.client} - ${otroOcupante.product})`}
                                        style={{
                                          padding: '5px 2px',
                                          borderRadius: '5px',
                                          minHeight: '46px',
                                          display: 'flex',
                                          flexDirection: 'column',
                                          alignItems: 'center',
                                          justifyContent: 'center',
                                          backgroundColor: '#ffedd5',
                                          border: '1px solid #fdba74',
                                          opacity: 0.9
                                        }}
                                      >
                                        <span style={{ fontSize: '10px', fontWeight: 700, color: '#9a3412' }}>{codigo}</span>
                                        <span style={{ fontSize: '8px', color: '#c2410c', fontWeight: 600 }}>OCUPADO</span>
                                      </div>
                                    );
                                  }

                                  return (
                                    <div
                                      key={`ctx-cell-${f}-${c}`}
                                      style={{
                                        padding: '4px 2px',
                                        borderRadius: '5px',
                                        minHeight: '46px',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        backgroundColor: '#ffffff',
                                        border: '1px dashed #e2e8f0'
                                      }}
                                    >
                                      <span style={{ fontSize: '9px', color: '#cbd5e1' }}>{codigo}</span>
                                    </div>
                                  );
                                })
                              )}
                            </div>
                          </div>
                        );
                      })() : (
                        /* Grilla visual interactiva de cuadrantes y microceldas 10×10 cm del lote */
                        <div
                          id="mapaInteractivoSalida"
                          style={{
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '8px',
                            maxHeight: '260px',
                            overflowY: 'auto',
                            padding: '10px',
                            backgroundColor: 'rgba(255,255,255,0.85)',
                            borderRadius: '8px',
                            border: '1px solid #cbd5e1'
                          }}
                        >
                          {celdasDisponibles.length === 0 ? (
                            <span style={{ fontSize: '12px', color: '#64748b', textAlign: 'center', padding: '12px' }}>
                              No hay cuadrantes activos asociados a este movimiento.
                            </span>
                          ) : (
                            celdasDisponibles.map((c) => {
                              const keyCoord = `${c.fila}-${c.columna}`;
                              const maskLote = Number(c.mascaraSubceldas ?? MASCARA_COMPLETA_25);
                              const bitsLote = contarBits25(maskLote);
                              const maskSubSel = subceldasSalidaMaskPorCoord[keyCoord] || 0;
                              const completoMarcado = celdasSeleccionadasSalida.some(
                                (sel) => sel.fila === c.fila && sel.columna === c.columna
                              );
                              const estaMarcada = esSalidaTotal || completoMarcado || maskSubSel > 0;
                              const codigo = c.codigo || `F${c.fila + 1}-C${c.columna + 1}`;
                              const bitsSel = esSalidaTotal
                                ? bitsLote
                                : maskSubSel > 0
                                  ? contarBits25(maskSubSel)
                                  : completoMarcado
                                    ? bitsLote
                                    : 0;
                              return (
                                <div
                                  key={`map-cell-${keyCoord}`}
                                  style={{
                                    borderRadius: '6px',
                                    padding: '6px 8px',
                                    border: estaMarcada ? '1.5px solid #2563eb' : '1.5px solid #d97706',
                                    backgroundColor: estaMarcada ? 'rgba(37, 99, 235, 0.08)' : 'rgba(245, 158, 11, 0.08)',
                                  }}
                                >
                                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                                    <button
                                      type="button"
                                      disabled={esSalidaTotal}
                                      id={`mapaCeldaSalida-${codigo}`}
                                      onClick={() => {
                                        if (esSalidaTotal) return;
                                        if (completoMarcado || maskSubSel > 0) {
                                          setCeldasSeleccionadasSalida(prev => prev.filter(s => !(s.fila === c.fila && s.columna === c.columna)));
                                          setSubceldasSalidaMaskPorCoord(prev => {
                                            const copy = { ...prev };
                                            delete copy[keyCoord];
                                            return copy;
                                          });
                                        } else {
                                          setCeldasSeleccionadasSalida(prev => [...prev, c]);
                                          setSubceldasSalidaMaskPorCoord(prev => ({ ...prev, [keyCoord]: maskLote }));
                                        }
                                      }}
                                      style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '6px',
                                        padding: '4px 8px',
                                        borderRadius: '5px',
                                        cursor: esSalidaTotal ? 'default' : 'pointer',
                                        border: '1px solid rgba(148,163,184,0.5)',
                                        backgroundColor: '#ffffff',
                                        fontWeight: 700,
                                        fontSize: '11px',
                                        color: estaMarcada ? '#1d4ed8' : '#b45309',
                                      }}
                                    >
                                      <span>{estaMarcada ? '🟦' : '🟧'}</span>
                                      <span>{codigo}</span>
                                      <span style={{ fontSize: '10px', opacity: 0.8 }}>
                                        ({bitsSel}/{bitsLote} micro · {(bitsSel * 0.01).toFixed(2)} m²)
                                      </span>
                                    </button>
                                  </div>
                                  {!esSalidaTotal && (
                                    <div
                                      data-testid={`grid-subceldas-salida-${codigo}`}
                                      style={{
                                        display: 'grid',
                                        gridTemplateColumns: 'repeat(5, 22px)',
                                        gap: '3px',
                                        marginTop: '6px',
                                      }}
                                    >
                                      {Array.from({ length: 25 }, (_, subIdx) => {
                                        const bit = 1 << subIdx;
                                        const perteneceAlLote = (maskLote & bit) !== 0;
                                        if (!perteneceAlLote) {
                                          return (
                                            <span
                                              key={subIdx}
                                              style={{ width: 22, height: 18, borderRadius: 3, background: '#f1f5f9', border: '1px dashed #cbd5e1' }}
                                            />
                                          );
                                        }
                                        const subMarcada =
                                          maskSubSel > 0 ? (maskSubSel & bit) !== 0 : completoMarcado;
                                        return (
                                          <button
                                            key={subIdx}
                                            type="button"
                                            data-testid={`subcelda-salida-${codigo}-${subIdx}`}
                                            title={`Microcelda (${Math.floor(subIdx / 5) + 1},${(subIdx % 5) + 1})`}
                                            onClick={() => {
                                              const baseMask =
                                                maskSubSel > 0 ? maskSubSel : completoMarcado ? maskLote : 0;
                                              const nextMask = (baseMask & bit) !== 0 ? baseMask & ~bit : baseMask | bit;
                                              setSubceldasSalidaMaskPorCoord(prev => ({
                                                ...prev,
                                                [keyCoord]: nextMask,
                                              }));
                                              if (nextMask === 0) {
                                                setCeldasSeleccionadasSalida(prev => prev.filter(s => !(s.fila === c.fila && s.columna === c.columna)));
                                              } else {
                                                setCeldasSeleccionadasSalida(prev =>
                                                  prev.some(s => s.fila === c.fila && s.columna === c.columna)
                                                    ? prev
                                                    : [...prev, c],
                                                );
                                              }
                                            }}
                                            style={{
                                              width: 22,
                                              height: 18,
                                              borderRadius: 3,
                                              fontSize: '8px',
                                              fontWeight: 700,
                                              cursor: 'pointer',
                                              border: subMarcada ? '1px solid #1d4ed8' : '1px solid #d97706',
                                              backgroundColor: subMarcada ? '#3b82f6' : '#efb151',
                                              color: subMarcada ? '#ffffff' : '#7c2d12',
                                            }}
                                          >
                                            {subIdx + 1}
                                          </button>
                                        );
                                      })}
                                    </div>
                                  )}
                                </div>
                              );
                            })
                          )}
                        </div>
                      )}

                      {/* Leyenda y balance espacial */}
                      <div style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        fontSize: '11px',
                        padding: '6px 10px',
                        backgroundColor: '#fff',
                        borderRadius: '6px',
                        border: '1px solid #e2e8f0'
                      }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: '#1d4ed8', fontWeight: 600 }}>
                          <span>🟦</span> A liberar: <strong>{esSalidaTotal ? celdasDisponibles.length : celdasSeleccionadasSalida.length}</strong>
                        </span>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: '#b45309', fontWeight: 600 }}>
                          <span>🟧</span> Retenidos: <strong>{celdasDisponibles.length - (esSalidaTotal ? celdasDisponibles.length : celdasSeleccionadasSalida.length)}</strong>
                        </span>
                      </div>
                    </div>

                    {/* PANEL DERECHO: PARÁMETROS, LISTA DE CHIPS Y MOTIVO */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                      <div className="field">
                        <label>
                          Cantidad a despachar (Disponible: {saldoMax} {ingresoParaSalida.unit}) *
                        </label>
                        <input
                          id="inputCantidadSalida"
                          type="number"
                          step="any"
                          min="0.0001"
                          max={saldoMax}
                          required
                          disabled={esSalidaTotal}
                          value={cantidadSalida}
                          onChange={(e) => setCantidadSalida(Number(e.target.value) || 0)}
                          style={{
                            backgroundColor: esSalidaTotal ? 'var(--bg-muted, #f1f5f9)' : undefined,
                            cursor: esSalidaTotal ? 'not-allowed' : undefined,
                            fontWeight: esSalidaTotal ? 700 : 400
                          }}
                        />
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '4px', fontSize: '11px', color: '#64748b' }}>
                          <span>Saldo remanente estimado:</span>
                          <strong style={{ color: '#0f172a' }}>
                            {Math.max(0, saldoMax - (esSalidaTotal ? saldoMax : cantidadSalida))} {ingresoParaSalida.unit}
                          </strong>
                        </div>
                      </div>

                      {/* Lista de chips sincronizada de cuadrantes */}
                      <div className="field">
                        <label style={{ fontSize: '12px', fontWeight: 600, marginBottom: '4px', display: 'block' }}>
                          Lista de Cuadrantes Sincronizada:
                        </label>
                        <div style={{
                          display: 'flex',
                          flexWrap: 'wrap',
                          gap: '6px',
                          maxHeight: '110px',
                          overflowY: 'auto',
                          padding: '8px',
                          backgroundColor: 'var(--bg-card, #f8fafc)',
                          border: '1px solid var(--border-color, #cbd5e1)',
                          borderRadius: '6px'
                        }}>
                          {celdasDisponibles.map((c) => {
                            const estaMarcada = esSalidaTotal || celdasSeleccionadasSalida.some(
                              (sel) => sel.fila === c.fila && sel.columna === c.columna
                            );
                            const codigo = c.codigo || `F${c.fila + 1}-C${c.columna + 1}`;
                            return (
                              <button
                                key={`chip-${c.fila}-${c.columna}`}
                                type="button"
                                disabled={esSalidaTotal}
                                id={`chipCeldaSalida-${codigo}`}
                                onClick={() => {
                                  if (esSalidaTotal) return;
                                  if (estaMarcada) {
                                    setCeldasSeleccionadasSalida(prev => prev.filter(s => !(s.fila === c.fila && s.columna === c.columna)));
                                  } else {
                                    setCeldasSeleccionadasSalida(prev => [...prev, c]);
                                  }
                                }}
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '4px',
                                  padding: '4px 8px',
                                  borderRadius: '4px',
                                  fontSize: '11px',
                                  fontWeight: estaMarcada ? 700 : 500,
                                  border: estaMarcada ? '1px solid #2563eb' : '1px solid #cbd5e1',
                                  backgroundColor: estaMarcada ? '#dbeafe' : '#ffffff',
                                  color: estaMarcada ? '#1e40af' : '#475569',
                                  cursor: esSalidaTotal ? 'default' : 'pointer'
                                }}
                              >
                                <span>{estaMarcada ? '✓' : '○'}</span>
                                <span>{codigo}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="field">
                        <label>Motivo / N° Guía de Remisión</label>
                        <textarea
                          id="inputMotivoSalida"
                          rows={2}
                          placeholder="Ej.: Despacho a cliente según DUA / Factura 001-2026"
                          value={motivoSalida}
                          onChange={(e) => setMotivoSalida(e.target.value)}
                        />
                      </div>

                      {/* Adjunto PDF de Salida */}
                      <div className="field" style={{ borderTop: '1px solid #e2e8f0', paddingTop: '10px' }}>
                        <label style={{ fontSize: '12px', fontWeight: 600, color: '#1e293b', display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <span>📄</span>
                          <span>Documento de Salida (PDF Guía / Acta de Salida)</span>
                          <span style={{ fontSize: '10px', color: '#64748b', fontWeight: 400 }}>(Opcional)</span>
                        </label>
                        <div style={{ display: 'flex', gap: '8px', alignItems: 'center', marginTop: '6px' }}>
                          <label
                            htmlFor="inputPdfSalida"
                            className="btn"
                            style={{
                              cursor: 'pointer',
                              fontSize: '11px',
                              padding: '5px 10px',
                              backgroundColor: '#f1f5f9',
                              border: '1px solid #cbd5e1',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px'
                            }}
                          >
                            <span>📎 Seleccionar PDF</span>
                            <input
                              id="inputPdfSalida"
                              type="file"
                              accept="application/pdf"
                              style={{ display: 'none' }}
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                if (!f) return;
                                if (f.type !== 'application/pdf') {
                                  showToast('Solo se admiten documentos PDF (.pdf)', 'error');
                                  return;
                                }
                                const reader = new FileReader();
                                reader.onload = (ev) => {
                                  const b64 = (ev.target?.result as string) || '';
                                  setArchivoPdfSalida({
                                    nombre: f.name,
                                    base64: b64,
                                    tamano: f.size,
                                  });
                                };
                                reader.readAsDataURL(f);
                              }}
                            />
                          </label>
                          {archivoPdfSalida && (
                            <div style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '6px',
                              padding: '4px 8px',
                              backgroundColor: '#ecfdf5',
                              border: '1px solid #a7f3d0',
                              borderRadius: '4px',
                              fontSize: '11px',
                              color: '#065f46'
                            }}>
                              <span style={{ maxWidth: '180px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                ✓ {archivoPdfSalida.nombre} ({Math.round(archivoPdfSalida.tamano / 1024)} KB)
                              </span>
                              <button
                                type="button"
                                onClick={() => setArchivoPdfSalida(null)}
                                style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#dc2626', fontWeight: 700, padding: 0 }}
                                title="Quitar archivo"
                              >
                                ✕
                              </button>
                            </div>
                          )}
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginTop: '6px' }}>
                          <input
                            id="inputNumeroDocSalida"
                            type="text"
                            placeholder="N° Guía / Acta (ej. GR-001-2026)"
                            value={numeroDocSalida}
                            onChange={(e) => setNumeroDocSalida(e.target.value)}
                            style={{ fontSize: '11px', padding: '5px 8px' }}
                          />
                          <input
                            id="inputObservacionesDocSalida"
                            type="text"
                            placeholder="Observaciones de salida"
                            value={observacionesDocSalida}
                            onChange={(e) => setObservacionesDocSalida(e.target.value)}
                            style={{ fontSize: '11px', padding: '5px 8px' }}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="modal-footer" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div style={{ fontSize: '12px', color: '#64748b' }}>
                    Despacho: <strong>{esSalidaTotal ? saldoMax : cantidadSalida} {ingresoParaSalida.unit}</strong> · A liberar: <strong>{esSalidaTotal ? celdasDisponibles.length : celdasSeleccionadasSalida.length} celdas</strong>
                  </div>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <button
                      type="button"
                      className="btn"
                      onClick={() => setModalSalidaAbierto(false)}
                    >
                      Cancelar
                    </button>
                    <button type="submit" id="btnConfirmarSalida" className="btn primary">
                      {esSalidaTotal ? 'Confirmar Salida Total' : 'Confirmar Salida Parcial'}
                    </button>
                  </div>
                </div>
              </form>
            </div>
          </div>
        );
      })()}



      {/* MODAL HISTORIAL DE INGRESO Y TRAZABILIDAD M03 (IMG5) */}
      {historialIngresoModal && (() => {
        const saldoHist =
          historialIngresoModal.saldoDisponible !== undefined
            ? historialIngresoModal.saldoDisponible
            : historialIngresoModal.qty;
        const esCompletoHist = saldoHist <= 0 || historialIngresoModal.estadoLogistico === 'salida_completa';
        const celdasHist =
          !esCompletoHist && historialIngresoModal.cuadrantesDetalle && historialIngresoModal.cuadrantesDetalle.length > 0
            ? historialIngresoModal.cuadrantesDetalle
            : !esCompletoHist && historialIngresoModal.cells.length > 0
              ? historialIngresoModal.cells.map((ci) => ({
                fila: Math.floor(ci / COLS),
                columna: ci % COLS,
                codigo: labels(ci),
              }))
              : (historialIngresoModal.cuadrantesHistoricos || []);
        const listaSalidas = Array.isArray(historialExpedienteDetalle?.historialSalidas)
          ? historialExpedienteDetalle.historialSalidas
          : [];
        return (
          <div
            id="modalHistorialIngresoM03"
            className="modal-backdrop show"
            style={{ zIndex: 120 }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="tituloHistorialIngresoM03"
            onClick={(ev) => {
              if (ev.target === ev.currentTarget) setHistorialIngresoModal(null);
            }}
          >
            <div className="modal" style={{ maxWidth: '680px', width: '95vw' }}>
              <div className="modal-header">
                <div>
                  <h2 id="tituloHistorialIngresoM03">
                    Historial y Trazabilidad · Ingreso {historialIngresoModal.number}
                  </h2>
                  <p style={{ fontSize: '12px', color: 'var(--secondary)', margin: '2px 0 0' }}>
                    {historialIngresoModal.client} — {historialIngresoModal.product}
                  </p>
                </div>
                <button
                  type="button"
                  id="btnCerrarHistorialM03"
                  className="modal-close"
                  aria-label="Cerrar historial"
                  onClick={() => setHistorialIngresoModal(null)}
                >
                  ✕
                </button>
              </div>
              <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '12px', maxHeight: '70vh', overflowY: 'auto' }}>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: '10px', fontSize: '12px', background: '#f8fafc', padding: '12px', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
                  <div>
                    <div style={{ fontSize: '10px', color: '#64748b', textTransform: 'uppercase' }}>Cantidad Ingresada</div>
                    <div style={{ fontWeight: 700 }}>{formatNumber(historialIngresoModal.qty)} {historialIngresoModal.unit}</div>
                  </div>
                  <div>
                    <div style={{ fontSize: '10px', color: '#64748b', textTransform: 'uppercase' }}>Saldo Actual</div>
                    <div style={{ fontWeight: 800, color: esCompletoHist ? '#dc2626' : '#047857' }}>
                      {formatNumber(saldoHist)} {historialIngresoModal.unit}
                    </div>
                  </div>
                  <div>
                    <div style={{ fontSize: '10px', color: '#64748b', textTransform: 'uppercase' }}>Estado Logístico</div>
                    <div style={{ fontWeight: 700 }}>
                      {esCompletoHist
                        ? 'Salida Completa'
                        : historialIngresoModal.estadoLogistico === 'salida_parcial'
                          ? 'Salida Parcial'
                          : 'En Depósito'}
                    </div>
                  </div>
                  <div>
                    <div style={{ fontSize: '10px', color: '#64748b', textTransform: 'uppercase' }}>Nivel / Piso</div>
                    <div style={{ fontWeight: 700 }}>Piso {historialIngresoModal.level}</div>
                  </div>
                </div>

                <div>
                  <div style={{ fontSize: '11px', fontWeight: 700, color: '#475569', marginBottom: '6px' }}>
                    {esCompletoHist
                      ? `Cuadrantes ocupados históricamente (liberados, ${celdasHist.length}):`
                      : `Cuadrantes físicos ocupados actualmente (${celdasHist.length}):`}
                  </div>
                  <div className="v4-cell-tags" style={{ maxHeight: '110px', overflowY: 'auto' }}>
                    {celdasHist.length > 0 ? (
                      celdasHist.map((c: any, idx: number) => (
                        <em
                          key={`hist-cell-${idx}`}
                          style={{
                            background: esCompletoHist ? '#ecfdf5' : '#eff6ff',
                            borderColor: esCompletoHist ? '#a7f3d0' : '#bfdbfe',
                            color: esCompletoHist ? '#047857' : '#1e40af',
                          }}
                        >
                          {c.codigo || `F${String(Number(c.fila) + 1).padStart(2, '0')}-C${String(Number(c.columna) + 1).padStart(2, '0')}`}
                        </em>
                      ))
                    ) : (
                      <span style={{ fontSize: '12px', color: '#64748b' }}>Sin cuadrantes registrados.</span>
                    )}
                  </div>
                </div>

                <div>
                  <div style={{ fontSize: '11px', fontWeight: 700, color: '#475569', marginBottom: '6px' }}>
                    Despachos y salidas vinculadas ({historialIngresoModal.conteoSalidas || listaSalidas.length}):
                  </div>
                  {cargandoHistorialModal ? (
                    <div style={{ fontSize: '12px', color: '#64748b' }}>Cargando detalle de movimientos...</div>
                  ) : listaSalidas.length > 0 ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                      {listaSalidas.map((sal: any, idx: number) => (
                        <div
                          key={sal.movimientoId || idx}
                          style={{
                            padding: '8px 10px',
                            borderRadius: '8px',
                            border: '1px solid #cbd5e1',
                            fontSize: '12px',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            gap: '10px',
                          }}
                        >
                          <div>
                            <strong>{sal.numeroSalida || 'Salida'}</strong> · {sal.motivo || 'Despacho de depósito'}
                            <div style={{ fontSize: '11px', color: '#64748b' }}>
                              {sal.fechaCreacion ? new Date(sal.fechaCreacion).toLocaleString('es-PE') : ''} · Saldo resultante: {sal.saldoResultante}
                            </div>
                          </div>
                          <span style={{ fontWeight: 800, color: '#b91c1c' }}>-{sal.cantidadRetirada}</span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div style={{ fontSize: '12px', color: '#64748b' }}>
                      {esCompletoHist
                        ? 'Salida total completada. Consulta los documentos de salida adjuntos desde M06.'
                        : 'No hay salidas registradas todavía para este ingreso.'}
                    </div>
                  )}
                </div>
              </div>
              <div className="modal-footer" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    const target = historialIngresoModal;
                    setHistorialIngresoModal(null);
                    ubicarIngresoEnPlano(target);
                  }}
                >
                  📍 Ver en plano (solo lectura)
                </button>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button
                    type="button"
                    className="btn primary"
                    onClick={() => navegarAFichaExpedienteM06(historialIngresoModal)}
                  >
                    📄 Abrir en M06
                  </button>
                  <button
                    type="button"
                    className="btn"
                    onClick={() => setHistorialIngresoModal(null)}
                  >
                    Cerrar
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* ADMINISTRADOR CRUD INTEGRAL DE ALMACENES (HAL-085) */}
      <ModalGestionarAlmacenes
        abierto={modalGestionarAlmacenesAbierto}
        onCerrar={() => setModalGestionarAlmacenesAbierto(false)}
        almacenActivoId={almacenActivoId || null}
        puedeConfigurar={puedeConfigurarM03}
        onCrearNuevo={() => {
          setModalGestionarAlmacenesAbierto(false);
          abrirModalCrearAlmacen();
        }}
        onSeleccionarAlmacen={(almId) => {
          cambiarAlmacenActivo(almId, true);
          setModalGestionarAlmacenesAbierto(false);
        }}
        onEditarAlmacen={(almId) => {
          setModalGestionarAlmacenesAbierto(false);
          void abrirModalEditarAlmacen(almId);
        }}
        onCatalogoActualizado={async (almAfectadoId, fueDesactivado) => {
          const pref = fueDesactivado && almAfectadoId === almacenActivoId ? undefined : almacenActivoId;
          await cargarAlmacenes(pref);
          if (almacenActivoIdRef.current) {
            await cargarDatosAlmacenActivo(almacenActivoIdRef.current);
            recargarMetricasEspaciales(almacenActivoIdRef.current);
          }
        }}
      />

      {/* MODAL EDITAR INFORMACIÓN GENERAL DEL INGRESO (HAL-085) */}
      <ModalEditarIngresoM03
        ingreso={ingresoEditandoModal}
        onCerrar={() => setIngresoEditandoModal(null)}
        onGuardado={async () => {
          if (almacenActivoId) {
            await cargarDatosAlmacenActivo(almacenActivoId);
          }
          showToast('Información general del ingreso actualizada.', 'success');
        }}
      />

      {/* VISOR DE PDF EMBEBIDO (M06) */}
      {pdfVisorActivo && (
        <VisorPdfModal
          abierto={Boolean(pdfVisorActivo)}
          archivo={pdfVisorActivo}
          onCerrar={() => setPdfVisorActivo(null)}
        />
      )}

      {/* NOTIFICACIONES TOAST PORTAL M03 (Z-INDEX 9999 + ARIA + BOTÓN CERRAR) */}
      {montado &&
        typeof document !== 'undefined' &&
        toasts.length > 0 &&
        createPortal(
          <div
            className="toast-container"
            id="toasts"
            role="region"
            aria-label="Notificaciones operativas de Depósito"
            aria-live="polite"
          >
            {toasts.map((t) => (
              <div
                key={t.id}
                role={t.kind === 'error' ? 'alert' : 'status'}
                className={`toast ${t.kind || ''}`}
              >
                {t.kind === 'error' ? (
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-200" aria-hidden="true" />
                ) : t.kind === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-200" aria-hidden="true" />
                ) : (
                  <Info className="w-4 h-4 shrink-0 mt-0.5 text-sky-200" aria-hidden="true" />
                )}
                <span className="flex-1">{t.msg}</span>
                <button
                  type="button"
                  onClick={() => cerrarToast(t.id)}
                  aria-label="Cerrar notificación"
                  title="Cerrar notificación"
                  className="toast-close-btn"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>,
          document.body,
        )}

      {/* ==================================================================== */}
      {/* ESTILOS CSS LITERALES V05 DE FIDELIDAD VISUAL Y OPERATIVA           */}
      {/* ==================================================================== */}
      <style jsx global>{`
        :root {
          --ink: #0f172a;
          --secondary: #475569;
          --muted: #64748b;
          --line: #cbd5e1;
          --surface: #ffffff;
          --background: #f4f7fb;
          --navy: #0f1d35;
          --blue: #0f4c81;
          --blue-deep: #0a3958;
          --softblue: #eef6fc;
          --green: #0e5a7a;
          --lightgreen: #e0f2fe;
          --red: #dc2626;
          --lightred: #fef2f2;
          --purple: #7c3aed;
          --lightpurple: #f3e8ff;
          --amber: #b45309;
          --lightamber: #fffbeb;
          --radius: 14px;
          --shadow: 0 1px 2px rgba(15, 29, 53, 0.05), 0 8px 24px rgba(15, 29, 53, 0.045);
        }

        .dark {
          --ink: #f8fafc;
          --secondary: #94a3b8;
          --muted: #64748b;
          --line: #2d3b52;
          --surface: #111827;
          --background: #090e1a;
          --softblue: #0c2b44;
          --lightgreen: #064e3b;
          --lightred: #450a0a;
          --lightpurple: #4c1d95;
          --lightamber: #451a03;
          --shadow: 0 4px 20px rgba(0, 0, 0, 0.35);
        }

        .app-m03-container {
          min-height: 100vh;
          display: flex;
          flex-direction: column;
          color: var(--ink);
          background: var(--background);
          font-family: var(--ds-font-sans, 'Segoe UI Variable', 'Segoe UI', system-ui, -apple-system, sans-serif);
        }

        .workflow-head {
          max-width: 1920px;
          width: 100%;
          margin: 0 auto;
          padding: 6px 14px 0;
        }
        .workflow-intro {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 8px;
          flex-wrap: wrap;
          margin-bottom: 4px;
        }
        .workflow-intro strong {
          font-size: 12px;
          color: #314464;
        }
        .dark .workflow-intro strong {
          color: #cbd5e1;
        }
        .workflow-intro small {
          color: var(--secondary);
          font-size: 11px;
        }
        .flow-steps {
          display: flex;
          align-items: center;
          gap: 5px;
          flex-wrap: wrap;
        }
        @media (max-width: 1480px) {
          .flow-steps {
            display: none;
          }
        }
        .flow-steps span {
          background: var(--surface);
          border: 1px solid var(--line);
          border-radius: 6px;
          padding: 2px 7px;
          color: #62738c;
          font-size: 10px;
          font-weight: 700;
        }
        .dark .flow-steps span {
          color: #94a3b8;
        }

        .warehouse-bar {
          display: flex;
          align-items: center;
          gap: 5px;
          flex-wrap: nowrap;
          overflow-x: auto;
          padding: 3px 8px;
          background: var(--surface);
          border: 1px solid #dfe7f3;
          border-radius: 10px;
          margin: 2px 0 4px;
          box-shadow: 0 1px 6px rgba(28, 58, 112, 0.06);
        }
        .warehouse-bar .btn {
          padding: 3px 8px;
          font-size: 11px;
          line-height: 1.2;
          white-space: nowrap;
          flex-shrink: 0;
        }
        .warehouse-bar select {
          max-width: 230px;
        }
        .dark .warehouse-bar {
          border-color: #334155;
          box-shadow: 0 2px 11px rgba(0, 0, 0, 0.25);
        }
        .warehouse-select-wrap {
          display: flex;
          align-items: center;
          gap: 6px;
          border: 1px solid #dae3f2;
          border-radius: 8px;
          padding: 2px 7px;
          background: var(--background);
          min-width: 0;
        }
        .dark .warehouse-select-wrap {
          border-color: #334155;
        }
        .warehouse-select-wrap label {
          color: #37557c;
          font-size: 11.5px;
          font-weight: 800;
          white-space: nowrap;
        }
        .dark .warehouse-select-wrap label {
          color: #93c5fd;
        }
        #warehousePicker {
          width: clamp(180px, 26vw, 340px);
          min-width: 130px;
          padding: 4px 6px;
          border: 0;
          background: var(--surface);
          color: var(--ink);
          border-radius: 6px;
          font-size: 11.5px;
          font-weight: 750;
        }
        .warehouse-active-pill {
          border: 1px solid #bce8da;
          background: #e9f9f2;
          color: #087756;
          font-weight: 770;
          font-size: 10.5px;
          padding: 4px 8px;
          border-radius: 999px;
          white-space: nowrap;
        }
        .dark .warehouse-active-pill {
          background: #064e3b;
          border-color: #047857;
          color: #6ee7b7;
        }
        .warehouse-count {
          color: #76869a;
          font-size: 11px;
          font-weight: 700;
        }

        .workflow-nav {
          display: flex;
          gap: 4px;
          align-items: center;
          background: #eaf0fa;
          border: 1px solid #dfe6f1;
          padding: 3px;
          border-radius: 10px;
          max-width: max-content;
          flex-wrap: wrap;
          margin-bottom: 6px;
        }
        .dark .workflow-nav {
          background: #1e293b;
          border-color: #334155;
        }
        .workflow-tab {
          display: flex;
          gap: 6px;
          align-items: center;
          padding: 6px 12px;
          border: 0;
          border-radius: 8px;
          background: transparent;
          color: #43536c;
          font-size: 11.5px;
          font-weight: 800;
          white-space: nowrap;
          cursor: pointer;
          transition: 0.15s;
        }
        .dark .workflow-tab {
          color: #94a3b8;
        }
        .workflow-tab.active {
          background: #0f4c81;
          color: white !important;
          box-shadow: 0 3px 10px rgba(15, 76, 129, 0.28);
        }
        .workflow-tab[data-v='ingresos'].active {
          background: #0e5a7a;
        }
        .workflow-tab[data-v='cad'].active {
          background: #b45309;
        }
        .workflow-tab:focus-visible,
        .btn:focus-visible,
        .tool:focus-visible,
        .field-select:focus-visible {
          outline: 2px solid var(--blue);
          outline-offset: 2px;
        }
        .workflow-tab .tabcount {
          font: 750 11px/1 var(--ds-font-mono, ui-monospace, Consolas, monospace);
          font-variant-numeric: tabular-nums;
          border-radius: 7px;
          padding: 5px 6px;
          background: rgba(255, 255, 255, 0.25);
        }
        .workflow-tab:not(.active) .tabcount {
          background: var(--surface);
          color: #364f7e;
        }
        .workflow-tab .tabdot {
          width: 6px;
          height: 6px;
          border-radius: 50%;
          background: currentColor;
          opacity: 0.8;
        }

        .work-pane {
          display: none !important;
        }
        .work-pane.active {
          display: block !important;
        }
        #cadView.work-pane.active {
          display: grid !important;
        }

        .card {
          background: var(--surface);
          border: 1px solid var(--line);
          border-radius: var(--radius);
          box-shadow: var(--shadow);
        }

        .btn {
          border: 1px solid #dfe6f3;
          background: var(--surface);
          border-radius: 8px;
          padding: 5px 9px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 5px;
          font-size: 11.5px;
          color: #3a4b64;
          font-weight: 760;
          white-space: nowrap;
          cursor: pointer;
          transition: 0.15s;
        }
        .dark .btn {
          border-color: #334155;
          color: #e2e8f0;
        }
        .btn:hover:not(:disabled) {
          background: #f5f8ff;
          border-color: #b9cafa;
        }
        .dark .btn:hover:not(:disabled) {
          background: #334155;
        }
        .btn.primary {
          background: #0f4c81;
          border-color: #0f4c81;
          color: #fff !important;
          box-shadow: 0 4px 9px rgba(15, 76, 129, 0.22);
        }
        .btn.primary:hover:not(:disabled) {
          background: #0a3958;
        }
        .zoom-label,
        .warehouse-count,
        .v5-floor-tag,
        .v3-table td {
          font-variant-numeric: tabular-nums;
        }
        .btn.warning {
          background: #fff9ef;
          color: #9a640f;
          border-color: #f5e2bf;
        }
        .dark .btn.warning {
          background: #78350f;
          color: #fde68a;
          border-color: #92400e;
        }

        /* Pestaña 1 Estilos (Compacto Ergonómico V08) */
        #operationalView {
          max-width: 1920px;
          width: 100%;
          margin: 0 auto;
          padding: 0 14px 12px;
        }
        .v4-note {
          padding: 2px 8px;
          border: 1px solid #bdd4ff;
          background: #f0f6ff;
          color: #395982;
          border-radius: 7px;
          font-size: 10.5px;
          line-height: 1.25;
          margin-bottom: 4px;
        }
        .dark .v4-note {
          background: #1e293b;
          border-color: #3b82f6;
          color: #93c5fd;
        }
        .v9-metrics-bar {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 6px;
          flex-wrap: nowrap;
          overflow: hidden;
          padding: 2px 8px;
        }
        .v9-metric-items {
          display: flex;
          align-items: center;
          gap: 7px;
          flex-wrap: wrap;
        }
        .v9-metric-items em {
          font-style: normal;
          font-weight: 800;
          font-variant-numeric: tabular-nums;
        }
        .v9-sep {
          opacity: 0.35;
        }
        .v9-side-tabs {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 4px;
          background: #eef3fb;
          padding: 3px;
          border-radius: 9px;
          margin-bottom: 10px;
        }
        .dark .v9-side-tabs {
          background: #1e293b;
        }
        .v9-side-tabs button {
          border: 0;
          background: transparent;
          border-radius: 7px;
          padding: 5px 4px;
          font-size: 11px;
          font-weight: 750;
          color: #475569;
          cursor: pointer;
          transition: 0.15s;
        }
        .dark .v9-side-tabs button {
          color: #cbd5e1;
        }
        .v9-side-tabs button.active {
          background: #0f4c81;
          color: #ffffff;
          box-shadow: 0 2px 6px rgba(15, 76, 129, 0.25);
        }
        .v4-mapbar {
          padding: 4px 8px;
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 6px;
          flex-wrap: wrap;
          margin-bottom: 4px;
        }
        .v4-mapbar-info {
          display: flex;
          align-items: baseline;
          gap: 8px;
          flex-wrap: wrap;
        }
        .v4-mapbar-info strong {
          font-size: 12.5px;
          color: var(--ink);
        }
        .v4-mapbar-info small {
          font-size: 11px;
          color: var(--secondary);
          display: inline;
        }
        .v4-map-controls {
          display: flex;
          align-items: center;
          gap: 5px;
          flex-wrap: wrap;
          font-size: 11.5px;
          color: #59708b;
        }
        .v4-map-controls select {
          background: var(--surface);
          border: 1px solid #d3def0;
          border-radius: 7px;
          padding: 4px 7px;
          color: var(--ink);
          font: inherit;
          max-width: 195px;
        }
        .dark .v4-map-controls select {
          border-color: #334155;
        }
        #v4ZoomLabel {
          min-width: 42px;
          text-align: center;
          font-weight: 700;
          color: #33517a;
        }
        .dark #v4ZoomLabel {
          color: #93c5fd;
        }

        .v4-work-layout {
          display: grid;
          grid-template-columns: minmax(0, 1fr) 375px;
          gap: 10px;
          align-items: start;
          transition: grid-template-columns 0.25s cubic-bezier(0.4, 0, 0.2, 1);
        }
        .v4-work-layout.panel-registro-colapsado {
          grid-template-columns: minmax(0, 1fr);
        }
        .v4-intake-panel.colapsada {
          display: none !important;
        }
        .v4-map-viewport-wrap {
          position: relative;
          width: 100%;
        }
        .v4-main-map {
          padding: 8px 10px;
          min-width: 0;
        }
        .v4-map-title {
          display: flex;
          justify-content: space-between;
          gap: 8px;
          align-items: center;
          margin-bottom: 4px;
          flex-wrap: wrap;
        }
        .v4-map-title strong {
          font-size: 13px;
        }
        .v4-map-title span {
          font-size: 11px;
          color: #7083a2;
        }

        .v5-floor-bar {
          display: flex;
          align-items: center;
          flex-wrap: wrap;
          gap: 8px;
          padding: 4px 10px;
          border-top: 1px solid #e5ecf7;
          background: #f8fbff;
          font-size: 11px;
          color: #527096;
        }
        .dark .v5-floor-bar {
          background: #0f172a;
          border-color: #334155;
          color: #94a3b8;
        }
        .v5-floor-bar label {
          display: flex;
          align-items: center;
          gap: 5px;
          cursor: pointer;
        }
        .v5-floor-bar input[type='range'] {
          width: 96px;
        }
        .v5-floor-tag {
          background: #e8f0ff;
          color: #285cba;
          padding: 3px 7px;
          border-radius: 6px;
          font-size: 10.5px;
          font-weight: 800;
        }
        .dark .v5-floor-tag {
          background: #1e3a8a;
          color: #bfdbfe;
        }

        .v4-scroll {
          overflow: auto;
          border: 1px solid #dde6f4;
          border-radius: 10px;
          background-color: #fbfdff;
          background-image: radial-gradient(#cbd9ee 1px, transparent 1px);
          background-size: 22px 22px;
          min-height: 460px;
          height: calc(100vh - 190px);
          max-height: 880px;
          touch-action: pan-x pan-y;
          padding: 10px;
          display: flex;
          align-items: flex-start;
          justify-content: flex-start;
          position: relative;
        }
        .dark .v4-scroll {
          background-color: #0b1120;
          background-image: radial-gradient(#1e293b 1px, transparent 1px);
          border-color: #334155;
        }
        #v4MapCanvas {
          display: block;
          touch-action: none;
          image-rendering: auto;
          margin: 0;
          flex-shrink: 0;
        }

        .v4-legend {
          display: flex;
          flex-wrap: wrap;
          gap: 13px;
          margin-top: 13px;
          font-size: 11px;
          color: #5a6a82;
        }
        .dark .v4-legend {
          color: #94a3b8;
        }
        .v4-legend span {
          display: flex;
          align-items: center;
          gap: 6px;
        }
        .v4-legend i {
          width: 13px;
          height: 13px;
          border-radius: 3px;
          border: 1px solid #cfdaea;
          display: inline-block;
        }

        .v4-selected-note {
          font-size: 11px;
          color: #627897;
          background: #f4f8ff;
          padding: 11px;
          border-radius: 10px;
          margin-top: 12px;
        }
        .dark .v4-selected-note {
          background: #1e293b;
          color: #93c5fd;
        }

        .v4-intake-panel {
          padding: 12px 14px 64px;
          position: relative;
          min-width: 0;
        }
        .v4-aside-heading {
          display: flex;
          align-items: flex-start;
          gap: 7px;
          justify-content: space-between;
          border-bottom: 1px solid #e1e8f4;
          padding-bottom: 8px;
        }
        .dark .v4-aside-heading {
          border-color: #334155;
        }
        .v4-aside-heading h2 {
          font-size: 14px;
          line-height: 1.3;
          margin: 0 0 3px;
        }
        .v4-aside-heading small {
          font-size: 11px;
          color: #687a92;
          line-height: 1.4;
          display: block;
        }
        .v4-mode-pill {
          background: #e7f9f1;
          color: #087855;
          padding: 5px 6px;
          border-radius: 8px;
          white-space: nowrap;
          font-size: 9px;
          font-weight: 800;
        }
        .v4-demo-status {
          margin: 8px 0;
          padding: 7px 10px;
          font-size: 11px;
          line-height: 1.35;
          color: #446381;
          background: #f3f7ff;
          border: 1px solid #e0eafb;
          border-radius: 9px;
        }
        .v4-fields {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 8px;
        }
        .v4-field {
          display: flex;
          flex-direction: column;
          gap: 4px;
          font-size: 11px;
          font-weight: 650;
          color: #435774;
          min-width: 0;
        }
        .dark .v4-field {
          color: #cbd5e1;
        }
        .v4-field b {
          color: #e25b67;
        }
        .v4-field small {
          font-size: 10px;
          color: #8996ab;
          font-weight: 500;
        }
        .v4-field-wide {
          grid-column: 1 / -1;
        }
        .v4-field input,
        .v4-field select,
        .v4-field textarea {
          width: 100%;
          border-radius: 8px;
          border: 1px solid #d4dfed;
          padding: 7px 9px;
          font-size: 12px;
          background: var(--surface);
          color: var(--ink);
          min-width: 0;
        }
        .dark .v4-field input,
        .dark .v4-field select,
        .dark .v4-field textarea {
          border-color: #334155;
        }
        .v4-field input:focus,
        .v4-field select:focus {
          outline: 2px solid #a7c7ff;
          border-color: #2465f1;
        }

        .v4-selection-info {
          margin-top: 10px;
          background: #f6f9ff;
          border: 1px solid #dce8fb;
          padding: 9px 10px;
          border-radius: 11px;
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 7px;
        }
        .dark .v4-selection-info {
          background: #1e293b;
          border-color: #334155;
        }
        .v4-selection-info > div:not(.v4-cell-tags) {
          display: flex;
          flex-direction: column;
          gap: 5px;
        }
        .v4-selection-info span {
          font-size: 10px;
          color: #61738f;
        }
        .v4-selection-info strong {
          font-size: 12px;
          color: #213d62;
        }
        .dark .v4-selection-info strong {
          color: #93c5fd;
        }
        .v4-cell-tags {
          grid-column: 1 / -1;
          display: flex;
          gap: 5px;
          flex-wrap: wrap;
          color: #6b7790;
          font-size: 11px;
          min-height: 20px;
        }
        .v4-cell-tags em {
          font-style: normal;
          background: #e1eaff;
          color: #2456c4;
          padding: 3px 5px;
          border-radius: 5px;
          font-size: 10px;
        }
        .dark .v4-cell-tags em {
          background: #1e3a8a;
          color: #bfdbfe;
        }
        #v4Clear {
          grid-column: 1 / -1;
          width: max-content;
          padding: 7px 10px;
          font-size: 11px;
        }
        .v4-form-actions {
          display: flex;
          gap: 8px;
          justify-content: flex-start;
          margin-top: 10px;
          flex-wrap: wrap;
        }
        .v4-warning {
          color: #9b6a1a;
          background: #fff8eb;
          border: 1px solid #f4d9ab;
          padding: 10px;
          border-radius: 9px;
          font-size: 10px;
          line-height: 1.5;
          margin: 13px 0 0;
        }
        .dark .v4-warning {
          background: #451a03;
          color: #fde68a;
          border-color: #78350f;
        }

        /* Pestaña 2 Estilos */
        .v4-table-main {
          padding: 0;
          overflow: hidden;
          margin: 14px 6px 24px;
        }
        .v4-table-top {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 20px;
          padding: 18px 18px 15px;
          flex-wrap: wrap;
        }
        .v4-table-top h2 {
          margin: 0 0 5px;
          font-size: 15px;
          color: var(--ink);
        }
        .v4-table-top p {
          margin: 0;
          font-size: 12px;
          color: #637b97;
        }
        .v4-table-tools {
          display: flex;
          align-items: center;
          gap: 9px;
          font-size: 12px;
          color: #677c95;
        }
        .v4-table-tools input {
          border: 1px solid #d7e1f0;
          border-radius: 8px;
          padding: 9px 12px;
          min-width: 220px;
          font-size: 12px;
          background: var(--surface);
          color: var(--ink);
        }
        .dark .v4-table-tools input {
          border-color: #334155;
        }
        .v4-table-state {
          display: flex;
          gap: 12px;
          flex-wrap: wrap;
          padding: 10px 18px;
          background: #f7f9fd;
          font-size: 11px;
          color: #586f90;
          border-block: 1px solid #e7edf7;
        }
        .dark .v4-table-state {
          background: #0f172a;
          border-color: #334155;
          color: #94a3b8;
        }
        .v4-table-state span:first-child {
          font-weight: 700;
          color: #2257b5;
        }
        .dark .v4-table-state span:first-child {
          color: #93c5fd;
        }

        .v3-table-scroller {
          overflow: auto;
          max-height: 480px;
        }
        .v3-table {
          border-collapse: collapse;
          width: 100%;
          text-align: left;
          font-size: 11.5px;
        }
        .v3-table th {
          padding: 10px 7px;
          background: #f4f7fb;
          color: #475569;
          text-transform: uppercase;
          letter-spacing: 0.35px;
          font-size: 10px;
          font-weight: 800;
          border-bottom: 1px solid var(--line);
          position: sticky;
          top: 0;
          z-index: 5;
        }
        .dark .v3-table th {
          background: #1e293b;
          color: #94a3b8;
        }
        .v3-table td {
          padding: 9px 7px;
          border-bottom: 1px solid #e2e8f0;
          vertical-align: middle;
        }
        .dark .v3-table td {
          border-color: #334155;
        }
        .v3-table tr:hover td {
          background: #fcfdff;
        }
        .dark .v3-table tr:hover td {
          background: #1e293b;
        }
        .v4-mini-tags {
          font-size: 10px;
          line-height: 1.7;
          color: #3f5b91;
        }
        .dark .v4-mini-tags {
          color: #93c5fd;
        }
        .v4-td-muted {
          font-size: 10px;
          color: #7f8ea4;
          margin-top: 5px;
        }
        .status-token {
          font-size: 10px;
          font-weight: 800;
          border-radius: 999px;
          padding: 4px 7px;
          white-space: nowrap;
          background: #edf5ff;
          color: #2854b6;
        }
        .status-token.green {
          background: #e7f7ee;
          color: #167b50;
        }
        .dark .status-token.green {
          background: #064e3b;
          color: #6ee7b7;
        }
        .row-actions {
          display: flex;
          flex-wrap: nowrap;
          align-items: center;
          gap: 6px;
        }
        .row-actions button {
          position: relative;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 32px;
          height: 32px;
          border: 1px solid #ccdcf7;
          border-radius: 8px;
          color: #0f4c81;
          background: #eef6fc;
          cursor: pointer;
          padding: 0;
          transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease;
        }
        .row-actions button:hover:not(:disabled),
        .row-actions button:focus-visible:not(:disabled) {
          background: #dbeafe;
          border-color: #2563eb;
          color: #1e3a8a;
          outline: 2px solid #2563eb;
          outline-offset: 1px;
        }
        .row-actions button:disabled {
          opacity: 0.42;
          cursor: not-allowed;
          background: #f1f5f9;
          border-color: #cbd5e1;
          color: #94a3b8;
        }
        .row-actions button[data-tooltip]:hover::after,
        .row-actions button[data-tooltip]:focus-visible::after {
          content: attr(data-tooltip);
          position: absolute;
          bottom: calc(100% + 6px);
          left: 50%;
          transform: translateX(-50%);
          background: #0f172a;
          color: #f8fafc;
          font-size: 11px;
          font-weight: 600;
          line-height: 1.25;
          padding: 4px 8px;
          border-radius: 6px;
          white-space: nowrap;
          pointer-events: none;
          z-index: 60;
          box-shadow: 0 6px 16px rgba(15, 23, 42, 0.25);
        }
        .row-actions button:last-child[data-tooltip]:hover::after,
        .row-actions button:last-child[data-tooltip]:focus-visible::after {
          left: auto;
          right: 0;
          transform: none;
        }
        .dark .row-actions button {
          background: #1e3a8a;
          border-color: #2563eb;
          color: #bfdbfe;
        }
        .dark .row-actions button:disabled {
          background: #1e293b;
          border-color: #334155;
          color: #64748b;
        }
        .v3-empty {
          padding: 25px;
          text-align: center;
          color: var(--secondary);
          font-size: 12px;
        }

        /* Pestaña 3 Diseñador CAD Estilos */
        .main-shell {
          position: relative;
          padding: 6px 14px 12px;
          display: grid;
          grid-template-columns: 240px minmax(390px, 1fr) 300px;
          gap: 10px;
          flex: 1;
          min-width: 0;
          max-width: 1920px;
          width: 100%;
          margin: 0 auto;
          transition: grid-template-columns 0.25s cubic-bezier(0.4, 0, 0.2, 1);
        }
        .main-shell.panel-izq-colapsado {
          grid-template-columns: 0px minmax(390px, 1fr) 310px !important;
        }
        .main-shell.panel-der-colapsado {
          grid-template-columns: 246px minmax(390px, 1fr) 0px !important;
        }
        .main-shell.panel-izq-colapsado.panel-der-colapsado,
        .main-shell.modo-enfoque {
          grid-template-columns: 1fr !important;
        }
        .sidebar.colapsada,
        .inspector.colapsada {
          display: none !important;
        }
        .panel-collapse-btn {
          border: 1px solid #d1d5db;
          background: var(--surface);
          border-radius: 6px;
          cursor: pointer;
          font-size: 11px;
          font-weight: 600;
          padding: 3px 7px;
          color: var(--secondary);
          margin-left: auto;
          transition: background 0.15s;
        }
        .panel-collapse-btn:hover {
          background: #e2e8f0;
        }
        .dark .panel-collapse-btn {
          border-color: #374151;
        }
        .floating-panel-toggle {
          position: absolute;
          top: 24px;
          z-index: 45;
          background: #1e3a8a;
          color: #ffffff;
          border: 1px solid #3b82f6;
          border-radius: 6px;
          padding: 8px 10px;
          font-size: 11px;
          font-weight: 750;
          cursor: pointer;
          box-shadow: 0 4px 14px rgba(0, 0, 0, 0.2);
          display: flex;
          align-items: center;
          gap: 6px;
          transition: background 0.15s, transform 0.15s;
        }
        .floating-panel-toggle:hover {
          background: #1d4ed8;
          transform: translateY(-1px);
        }
        .floating-panel-toggle.left {
          left: 18px;
        }
        .floating-panel-toggle.right {
          right: 18px;
        }
        .cad-minimap {
          position: absolute;
          bottom: 24px;
          right: 24px;
          width: 140px;
          background: var(--surface);
          border: 1px solid var(--line);
          border-radius: 10px;
          box-shadow: 0 8px 24px rgba(0, 0, 0, 0.14);
          padding: 8px;
          z-index: 35;
          user-select: none;
        }
        .cad-minimap-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          font-size: 11px;
          font-weight: 750;
          margin-bottom: 6px;
          color: var(--secondary);
        }
        .minimap-close-btn {
          border: none;
          background: transparent;
          cursor: pointer;
          font-size: 11px;
          color: var(--secondary);
        }
        .cad-minimap-svg {
          width: 100%;
          height: 140px;
          border-radius: 6px;
          cursor: pointer;
          display: block;
          background: #f8fafc;
        }
        .dark .cad-minimap-svg {
          background: #0f172a;
        }
        .btn-show-minimap {
          position: absolute;
          bottom: 24px;
          right: 24px;
          background: var(--surface);
          border: 1px solid var(--line);
          border-radius: 8px;
          padding: 6px 10px;
          font-size: 11px;
          font-weight: 700;
          color: var(--secondary);
          cursor: pointer;
          z-index: 35;
          box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08);
        }
        .layer-target-btn {
          border: none;
          background: transparent;
          cursor: pointer;
          padding: 4px 6px;
          border-radius: 6px;
          font-size: 13px;
          opacity: 0.7;
          transition: opacity 0.15s;
        }
        .layer-target-btn:hover {
          opacity: 1;
          background: rgba(37, 99, 235, 0.1);
        }
        .sidebar,
        .inspector {
          display: flex;
          flex-direction: column;
          gap: 14px;
          min-width: 0;
        }
        .pad {
          padding: 18px;
        }
        .panel-head {
          display: flex;
          align-items: center;
          gap: 9px;
          font-size: 14px;
          font-weight: 830;
        }
        .head-icon {
          height: 30px;
          width: 30px;
          background: #edf3ff;
          color: #2d69e4;
          display: grid;
          place-items: center;
          border-radius: 10px;
        }
        .dark .head-icon {
          background: #1e3a8a;
          color: #bfdbfe;
        }
        .subtle {
          color: var(--secondary);
          font-size: 12px;
          line-height: 1.55;
        }
        .small-section {
          font-size: 11px;
          font-weight: 830;
          letter-spacing: 0.085em;
          color: #7e8ca3;
          text-transform: uppercase;
          margin: 18px 0 10px;
        }
        .tool-row {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 8px;
        }
        .tool {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 6px;
          padding: 10px 6px;
          background: var(--surface);
          color: #55657b;
          border: 1px solid #e1e7f1;
          border-radius: 10px;
          font-weight: 750;
          font-size: 12px;
          cursor: pointer;
          transition: 0.15s;
        }
        .dark .tool {
          border-color: #334155;
          color: #94a3b8;
        }
        .tool:hover {
          border-color: #aac3fb;
          background: #f5f8ff;
        }
        .tool.active {
          background: #eaf1ff;
          border-color: #80adff;
          color: #255ac8;
          box-shadow: inset 0 0 0 1px #80adff;
        }
        .dark .tool.active {
          background: #1e3a8a;
          color: #bfdbfe;
          border-color: #3b82f6;
        }
        .step {
          display: flex;
          align-items: start;
          gap: 11px;
          margin: 14px 0 0;
        }
        .step-number {
          width: 23px;
          height: 23px;
          border-radius: 8px;
          display: grid;
          place-items: center;
          background: #e9f1ff;
          color: #2863d0;
          font-weight: 800;
          font-size: 12px;
          flex: none;
        }
        .step strong {
          font-size: 12px;
          display: block;
          margin: 2px 0 3px;
        }
        .step p {
          color: #7a889d;
          font-size: 11px;
          margin: 0;
          line-height: 1.5;
        }
        .tip {
          background: #f2f6fe;
          border: 1px solid #e3edfe;
          border-radius: 11px;
          padding: 12px;
          margin-top: 15px;
        }
        .dark .tip {
          background: #1e293b;
          border-color: #334155;
        }
        .tip strong {
          display: block;
          font-size: 11px;
          color: #2a55ac;
        }
        .dark .tip strong {
          color: #93c5fd;
        }
        .tip p {
          font-size: 11px;
          color: #607498;
          margin: 4px 0 0;
          line-height: 1.55;
        }

        .type-key {
          display: flex;
          align-items: center;
          gap: 10px;
          width: 100%;
          padding: 8px 0;
          color: var(--ink);
          border: 0;
          background: transparent;
          text-align: left;
          font-size: 12px;
          font-weight: 670;
          cursor: pointer;
        }
        .type-key .swatch {
          width: 26px;
          height: 26px;
          border-radius: 8px;
          flex: none;
          display: grid;
          place-items: center;
          border: 1px solid transparent;
        }
        .type-key small {
          font-size: 10px;
          color: #98a6ba;
          margin-left: auto;
        }

        .center-col {
          display: flex;
          flex-direction: column;
          gap: 8px;
          min-width: 0;
        }
        .editor-header {
          padding: 7px 12px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          flex-wrap: wrap;
        }
        .editor-header h1 {
          font-size: 15px;
          margin: 0;
          letter-spacing: -0.025em;
        }
        .editor-header p {
          font-size: 11px;
          color: var(--secondary);
          margin: 2px 0 0;
        }
        .actions {
          display: flex;
          align-items: center;
          gap: 6px;
          flex-wrap: wrap;
        }

        .viewport-card {
          display: flex;
          flex-direction: column;
          min-width: 0;
          overflow: hidden;
          flex: 1;
        }
        .viewport-top {
          padding: 6px 10px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          flex-wrap: wrap;
          border-bottom: 1px solid var(--line);
        }
        .viewport-title strong {
          font-size: 12.5px;
        }
        .viewport-title span {
          font-size: 10.5px;
          color: #98a5b8;
        }
        .field-select {
          border: 1px solid #dfe7f4;
          background: var(--surface);
          border-radius: 7px;
          color: var(--ink);
          padding: 4px 8px;
          font-size: 11.5px;
          font-weight: 700;
        }
        .dark .field-select {
          border-color: #334155;
        }
        .viewport-controls {
          display: flex;
          gap: 5px;
          align-items: center;
          flex-wrap: wrap;
        }
        .zoom-label {
          font-size: 12px;
          font-weight: 850;
          color: #4c6281;
          min-width: 45px;
          text-align: center;
        }
        .dark .zoom-label {
          color: #93c5fd;
        }

        .cad-viewport-wrap {
          position: relative;
          width: 100%;
          min-width: 0;
        }
        .viewport-scroll {
          background-color: #f8faff;
          background-image: radial-gradient(#d5dfef 1.1px, transparent 1.1px);
          background-size: 23px 23px;
          min-height: 460px;
          height: calc(100vh - 200px);
          max-height: 880px;
          overflow: auto;
          position: relative;
          touch-action: pan-x pan-y;
          scrollbar-color: #d2dff1 transparent;
          scrollbar-width: thin;
        }
        .dark .viewport-scroll {
          background-color: #0b1120;
          background-image: radial-gradient(#1e293b 1.1px, transparent 1.1px);
        }
        .stage {
          min-width: max-content;
          min-height: max-content;
          padding: 34px;
          display: flex;
          align-items: start;
          justify-content: center;
          margin: auto;
        }
        .floor-border {
          border: none !important;
          background: transparent !important;
          box-shadow: none !important;
          position: relative;
        }
        .rulerX,
        .rulerY {
          position: absolute;
          color: #8c9ab1;
          font-size: 10px;
          font-weight: 700;
          pointer-events: none;
        }
        .rulerX {
          top: -23px;
          left: 0;
          right: 0;
          text-align: center;
        }
        .rulerY {
          top: 45%;
          left: -39px;
          transform: rotate(-90deg);
        }

        #floorCanvas {
          display: block;
          touch-action: none;
          cursor: crosshair;
          background: transparent;
          filter: drop-shadow(0 5px 5px rgba(48, 69, 101, 0.1));
        }

        .viewport-footer {
          padding: 11px 16px;
          border-top: 1px solid var(--line);
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 10px;
        }
        .coordinate {
          font-family: ui-monospace, Consolas, monospace;
          font-size: 11px;
          color: #7c8ba2;
        }
        .kbd {
          font-size: 10px;
          border: 1px solid #e0e6ef;
          background: var(--surface);
          border-radius: 5px;
          padding: 2px 4px;
          color: #7c899d;
        }

        .summary-strip {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 10px;
        }
        .mini-stat {
          padding: 14px 15px;
        }
        .mini-stat span {
          font-size: 10px;
          color: #8c99ad;
          font-weight: 750;
          display: block;
          margin-bottom: 7px;
        }
        .mini-stat strong {
          font-size: 19px;
          letter-spacing: -0.04em;
        }
        .mini-stat em {
          font-size: 10px;
          color: #8b98a8;
          font-style: normal;
          margin-left: 5px;
        }
        .progress {
          height: 7px;
          border-radius: 99px;
          background: #eaf0f7;
          overflow: hidden;
          margin: 12px 0 6px;
          display: flex;
        }
        .progress > span {
          height: 100%;
          transition: width 0.2s;
        }

        /* Inspector CAD */
        .line-title {
          display: flex;
          align-items: center;
          justify-content: space-between;
          margin-bottom: 12px;
        }
        .line-title h3 {
          font-size: 13px;
          margin: 0;
        }
        .pill {
          font-size: 10px;
          font-weight: 750;
          display: inline-flex;
          align-items: center;
          gap: 6px;
          padding: 5px 9px;
          border-radius: 99px;
          background: #ecf5ff;
          color: #3569bc;
        }
        .dark .pill {
          background: #1e3a8a;
          color: #bfdbfe;
        }
        .empty-note {
          border: 1px dashed #d4deec;
          padding: 15px;
          border-radius: 10px;
          text-align: center;
          color: #8391a8;
          font-size: 12px;
          line-height: 1.55;
        }
        .dark .empty-note {
          border-color: #334155;
          color: #94a3b8;
        }
        .selected-summary {
          background: #f1f6ff;
          border: 1px solid #dce7ff;
          border-radius: 11px;
          padding: 11px;
          margin: 13px 0;
          display: flex;
          align-items: center;
          gap: 11px;
        }
        .dark .selected-summary {
          background: #1e293b;
          border-color: #334155;
        }
        .selected-summary .bubble {
          width: 36px;
          height: 36px;
          border-radius: 10px;
          background: #dce9ff;
          color: #2254c1;
          display: grid;
          place-items: center;
          font-weight: bold;
        }
        .selected-summary strong {
          font-size: 15px;
        }
        .selected-summary small {
          font-size: 11px;
          color: #7b8ea9;
          display: block;
        }
        .group-info {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 7px;
          margin: 13px 0;
        }
        .info-tile {
          background: #f5f8fd;
          border-radius: 9px;
          padding: 11px;
        }
        .dark .info-tile {
          background: #0f172a;
        }
        .info-tile span {
          display: block;
          font-size: 10px;
          color: #7f8ca2;
        }
        .info-tile strong {
          font-size: 13px;
          display: block;
          margin-top: 5px;
        }
        .btn-wide {
          width: 100%;
          padding: 11px;
        }

        .layers-head {
          display: flex;
          align-items: center;
          justify-content: space-between;
          margin-bottom: 12px;
        }
        .layer-list {
          display: flex;
          flex-direction: column;
          gap: 7px;
          max-height: 280px;
          overflow: auto;
        }
        .layer {
          display: flex;
          align-items: center;
          gap: 9px;
          width: 100%;
          padding: 9px;
          border: 1px solid #e8eef6;
          background: var(--surface);
          border-radius: 10px;
          min-width: 0;
        }
        .dark .layer {
          border-color: #334155;
        }
        .layer:hover {
          border-color: #b5cef6;
        }
        .layer.active {
          border-color: #7ca9fa;
          background: #f2f7ff;
        }
        .dark .layer.active {
          background: #1e293b;
          border-color: #3b82f6;
        }
        .layer-icon {
          width: 29px;
          height: 29px;
          display: grid;
          place-items: center;
          border-radius: 8px;
          flex: none;
        }
        .layer-body {
          min-width: 0;
          text-align: left;
          flex: 1;
          border: 0;
          background: transparent;
          cursor: pointer;
        }
        .layer-body strong {
          display: block;
          font-size: 11px;
          white-space: nowrap;
          text-overflow: ellipsis;
          overflow: hidden;
          color: var(--ink);
        }
        .layer-body span {
          font-size: 10px;
          color: #8794a8;
        }
        .layer-eye {
          padding: 5px;
          background: transparent;
          border: 0;
          border-radius: 7px;
          color: #8b9aaf;
          cursor: pointer;
        }

        /* MODALES */
        .modal-backdrop {
          position: fixed;
          inset: 0;
          z-index: 90;
          background: rgba(17, 33, 60, 0.6);
          display: none;
          align-items: center;
          justify-content: center;
          padding: 18px;
          backdrop-filter: blur(3px);
        }
        .modal-backdrop.show {
          display: flex;
        }
        .modal {
          max-width: 485px;
          width: 100%;
          background: var(--surface);
          border: 1px solid #e1e8f2;
          border-radius: 18px;
          box-shadow: 0 25px 80px rgba(16, 35, 65, 0.35);
          overflow: hidden;
        }
        .dark .modal {
          border-color: #334155;
        }
        .modal-header {
          padding: 21px 22px 15px;
          border-bottom: 1px solid #edf0f6;
          display: flex;
          align-items: start;
          justify-content: space-between;
          gap: 16px;
        }
        .dark .modal-header {
          border-color: #334155;
        }
        .modal-header h2 {
          font-size: 18px;
          margin: 0 0 5px;
        }
        .modal-header p {
          font-size: 12px;
          line-height: 1.5;
          color: #738198;
          margin: 0;
        }
        .modal-body {
          padding: 18px 22px;
        }
        .modal-row {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 11px;
        }
        .modal-footer {
          padding: 15px 22px;
          background: #f8faff;
          border-top: 1px solid #edf0f6;
          display: flex;
          justify-content: space-between;
          gap: 8px;
          align-items: center;
        }
        .dark .modal-footer {
          background: #0f172a;
          border-color: #334155;
        }
        .field {
          margin: 0 0 11px;
        }
        .field label {
          font-size: 11px;
          font-weight: 780;
          color: #6b7d95;
          display: block;
          margin-bottom: 6px;
        }
        .dark .field label {
          color: #94a3b8;
        }
        .field input,
        .field select,
        .field textarea {
          width: 100%;
          border: 1px solid #dce4f0;
          border-radius: 9px;
          background: var(--surface);
          padding: 10px 10px;
          color: var(--ink);
          font-size: 12px;
        }
        .dark .field input,
        .dark .field select,
        .dark .field textarea {
          border-color: #334155;
        }

        /* MODAL ALMACEN */
        .warehouse-modal {
          position: fixed;
          inset: 0;
          background: rgba(17, 33, 55, 0.55);
          z-index: 111;
          display: none;
          align-items: center;
          justify-content: center;
          padding: 20px;
          overflow: auto;
        }
        .warehouse-modal.open {
          display: flex;
        }
        .warehouse-dialog {
          width: min(720px, 100%);
          max-height: calc(100vh - 34px);
          overflow-y: auto;
          background: var(--surface);
          box-shadow: 0 25px 85px rgba(10, 27, 55, 0.35);
        }
        .warehouse-dialog-head,
        .warehouse-dialog-footer {
          padding: 17px 20px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          border-bottom: 1px solid #e6ecf6;
        }
        .dark .warehouse-dialog-head,
        .dark .warehouse-dialog-footer {
          border-color: #334155;
        }
        .warehouse-dialog-footer {
          border-bottom: 0;
          border-top: 1px solid #e6ecf6;
          justify-content: flex-end;
        }
        .warehouse-dialog-body {
          padding: 19px 20px;
          display: flex;
          flex-direction: column;
          gap: 17px;
        }
        .warehouse-form-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 13px;
        }
        .warehouse-shape-title {
          font-size: 12px;
          font-weight: 850;
          color: #344865;
          margin-bottom: -7px;
        }
        .dark .warehouse-shape-title {
          color: #cbd5e1;
        }
        .warehouse-shapes {
          display: grid;
          grid-template-columns: repeat(5, 1fr);
          gap: 7px;
        }
        .warehouse-shapes label {
          cursor: pointer;
        }
        .warehouse-shapes input {
          position: absolute;
          opacity: 0;
          pointer-events: none;
        }
        .warehouse-shapes span {
          display: flex;
          align-items: center;
          justify-content: center;
          min-height: 48px;
          text-align: center;
          border: 1px solid #dce5f2;
          border-radius: 10px;
          background: var(--background);
          color: #5b6984;
          font-weight: 760;
          font-size: 11px;
          padding: 6px;
        }
        .dark .warehouse-shapes span {
          border-color: #334155;
          color: #94a3b8;
        }
        .warehouse-shapes input:checked + span {
          border-color: #3476ed;
          box-shadow: 0 0 0 2px rgba(79, 142, 255, 0.2);
          background: #edf4ff;
          color: #2460d3;
        }
        .dark .warehouse-shapes input:checked + span {
          background: #1e3a8a;
          color: #bfdbfe;
        }
        .warehouse-preview-block {
          border: 1px solid #e0eaf6;
          border-radius: 12px;
          background: #f7faff;
          padding: 14px;
          display: grid;
          grid-template-columns: 1fr minmax(190px, 280px);
          gap: 13px;
          align-items: center;
        }
        .dark .warehouse-preview-block {
          background: #0f172a;
          border-color: #334155;
        }
        #warehousePreview {
          width: 100%;
          height: auto;
          border: 1px solid #dce6f6;
          border-radius: 10px;
          background: white;
        }
        .dark #warehousePreview {
          border-color: #334155;
        }
        .warehouse-validation {
          padding: 10px 12px;
          background: #fff1f1;
          border: 1px solid #f6bfc6;
          color: #ab3444;
          font-size: 12px;
          border-radius: 10px;
        }
        .v5-floor-manager {
          width: min(575px, 100%);
        }
        .v5-floor-note {
          background: #f3f7ff;
          border: 1px solid #dfeaff;
          border-radius: 9px;
          padding: 11px;
          color: #567291;
          font-size: 12px;
          line-height: 1.6;
        }
        .dark .v5-floor-note {
          background: #1e293b;
          border-color: #334155;
          color: #93c5fd;
        }
        #v5FloorError {
          background: #fff1f1;
          border: 1px solid #f4c4ca;
          color: #aa3448;
          padding: 9px;
          border-radius: 9px;
          font-size: 11px;
        }

        /* TOASTS PORTAL (Z-INDEX SUPERIOR + ACCESIBILIDAD) */
        .toast-container {
          position: fixed;
          bottom: 20px;
          right: 20px;
          z-index: 9999;
          display: flex;
          flex-direction: column;
          gap: 9px;
          width: min(410px, calc(100vw - 24px));
          pointer-events: none;
        }
        .toast {
          color: #f8fafc;
          background: #1e293b;
          border: 1px solid rgba(148, 163, 184, 0.35);
          border-radius: 12px;
          padding: 12px 14px;
          width: 100%;
          box-shadow: 0 16px 42px rgba(15, 23, 42, 0.38);
          font-size: 13px;
          font-weight: 500;
          line-height: 1.4;
          display: flex;
          gap: 10px;
          align-items: flex-start;
          pointer-events: auto;
        }
        .toast.error {
          background: #881337;
          border-color: rgba(251, 113, 133, 0.55);
        }
        .toast.success {
          background: #064e3b;
          border-color: rgba(52, 211, 153, 0.55);
        }
        .toast-close-btn {
          border: none;
          background: transparent;
          color: rgba(255, 255, 255, 0.78);
          cursor: pointer;
          padding: 3px;
          border-radius: 6px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
        }
        .toast-close-btn:hover {
          background: rgba(255, 255, 255, 0.14);
          color: #ffffff;
        }

        @media (max-width: 1380px) {
          .main-shell {
            grid-template-columns: 218px minmax(360px, 1fr) 272px;
            gap: 11px;
            padding: 12px;
          }
          .summary-strip {
            gap: 7px;
          }
        }
        @media (max-width: 1080px) {
          .main-shell {
            grid-template-columns: 220px minmax(0, 1fr);
          }
          .inspector {
            grid-column: 1 / -1;
            display: grid;
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
          .v4-work-layout {
            grid-template-columns: minmax(0, 1fr);
          }
        }
        @media (max-width: 700px) {
          .warehouse-shapes {
            grid-template-columns: repeat(2, 1fr);
          }
          .warehouse-form-grid,
          .warehouse-preview-block {
            grid-template-columns: 1fr;
          }
          .v4-fields {
            grid-template-columns: 1fr;
          }
          .v4-scroll,
          .viewport-scroll {
            min-height: 360px;
            height: 60vh;
            padding: 8px;
          }
          .stage {
            padding: 24px 18px;
          }
          .cad-minimap {
            width: 108px;
            bottom: 10px;
            right: 10px;
            padding: 6px;
          }
          .cad-minimap-svg {
            height: 98px;
          }
          .workflow-tab {
            font-size: 11px;
            padding: 11px 8px;
          }
          .main-shell {
            display: flex;
            flex-direction: column;
            padding: 9px;
          }
        }
        @media (prefers-reduced-motion: reduce) {
          .main-shell,
          .v4-work-layout,
          .floating-panel-toggle,
          .animacion-respiracion-mercancia,
          .animate-ping,
          .animate-pulse {
            animation: none !important;
            transition: none !important;
          }
        }
      `}</style>

      {/* PANEL DE DIAGNÓSTICO EXPERIMENTAL V11 (HAL-076) */}
      {panelDiagnosticoVisible && (
        <PanelDiagnosticoV11
          telemetria={telemetriaV11}
          onToggleBatching={(activo) => {
            if (motorV11Ref.current) {
              motorV11Ref.current.enableBatching = activo;
              motorV11Ref.current.limpiarCacheBase();
              ultimoTelemetryTsRef.current = 0;
              renderLienzoOperativo();
            }
          }}
          onToggleDirtyRendering={(activo) => {
            if (motorV11Ref.current) {
              motorV11Ref.current.enableDirtyRendering = activo;
              ultimoTelemetryTsRef.current = 0;
              renderLienzoOperativo();
            }
          }}
          onToggleTiling={(activo) => {
            if (motorV11Ref.current) {
              motorV11Ref.current.enableTiling = activo;
              motorV11Ref.current.limpiarCacheBase();
              ultimoTelemetryTsRef.current = 0;
              renderLienzoOperativo();
            }
          }}
          onToggleCulling={(activo) => {
            if (motorV11Ref.current) {
              motorV11Ref.current.enableCulling = activo;
              motorV11Ref.current.scheduler.invalidate('all');
              ultimoTelemetryTsRef.current = 0;
              renderLienzoOperativo();
            }
          }}
        />
      )}
    </div>
  );
}

export default function PaginaInventarioDeposito() {
  return (
    <Suspense
      fallback={
        <div className="flex flex-col items-center justify-center min-h-[65vh] gap-3">
          <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
          <p className="text-sm font-semibold text-slate-600">Cargando Depósito e Inventario...</p>
        </div>
      }
    >
      <ContenidoInventarioDeposito />
    </Suspense>
  );
}
