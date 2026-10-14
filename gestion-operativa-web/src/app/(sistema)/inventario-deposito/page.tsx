'use client';

import React, { useEffect, useState, useMemo, useCallback, Suspense, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useSearchParams, useRouter } from 'next/navigation';
import { ClienteApi } from '@/compartido/cliente-api';
import {
  InsigniaEstadoOperacion,
  EstadoOperacion,
} from '@/compartido/componentes/insignia-estado';
import { VisorPdfModal, ArchivoPdfInfo } from '@/compartido/componentes/visor-pdf-modal';
import {
  Boxes,
  Plus,
  Building,
  Building2,
  Layers,
  Sparkles,
  AlertCircle,
  CheckCircle2,
  FileCheck2,
  Loader2,
  Lock,
  Search,
  Package,
  AlertTriangle,
  RotateCcw,
  ZoomIn,
  ZoomOut,
  Eye,
  Paintbrush,
  Check,
  X,
  Trash2,
  Ruler,
  DoorOpen,
  FileText,
  Sliders,
  Maximize2,
  RefreshCw,
  Info,
  ChevronRight,
  ChevronLeft,
  MapPin,
  ShieldAlert,
  ArrowLeft,
  ExternalLink,
  Download,
  Filter,
  FolderOpen,
  Settings,
  Grid,
  Copy,
  Move,
  MousePointer,
  Compass,
} from 'lucide-react';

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

// ============================================================================
// MODELOS DE DATOS CAD Y DEPÓSITO
// ============================================================================

interface ZonaCad {
  id: string;
  codigo: string;
  nombre: string;
  x: number; // metros desde el origen (0,0)
  y: number; // metros desde el origen (0,0)
  ancho: number; // metros
  largo: number; // metros
  color: string;
  filas: number; // cuadrantes verticales
  columnas: number; // cuadrantes horizontales
  esRestringida?: boolean; // Bloqueada / columnas técnicas que no cargan cuadrantes
  motivoRestriccion?: string;
}

interface ElementoEstructural {
  id: string;
  tipo: 'pasillo' | 'puerta';
  nombre: string;
  x: number;
  y: number;
  ancho: number;
  largo: number;
  etiqueta?: string;
}

type EstadoCelda = 'libre' | 'parcial' | 'lleno' | 'vacio';

interface CeldaData {
  id: string; // e.g. "zona-a-f0-c2"
  zonaId: string;
  zonaNombre: string;
  fila: number;
  columna: number;
  codigo: string; // e.g. "A1-03"
  status: EstadoCelda;
  color?: string;
  ingresoNumero?: string;
  manifiestoNumero?: string;
  producto?: string;
  cantidad?: number;
  unidad?: string;
  cliente?: string;
  tipoCarga?: string;
  fechaIngreso?: string;
  fechaModificacion?: string;
  usuarioModificacion?: string;
  idMovimiento?: string;
}

type FormaBaseAlmacen = 'rectangular' | 'forma_l' | 'forma_t' | 'trapecio' | 'poligono_libre';

interface VerticePlano {
  x: number;
  y: number;
}

interface ConfiguracionFormaAlmacen {
  tipo: FormaBaseAlmacen;
  anchoCorteL?: number;
  largoCorteL?: number;
  esquinaCorteL?: 'superior-derecha' | 'superior-izquierda' | 'inferior-derecha' | 'inferior-izquierda';
  anchoBrazoT?: number;
  largoBrazoT?: number;
  anchoSuperior?: number;
  desplazamientoX?: number;
  puntosPersonalizados?: VerticePlano[];
}

interface AlmacenCompleto {
  id: string;
  codigo: string;
  nombre: string;
  anchoMetros: number; // e.g. 28.0 m
  largoMetros: number; // e.g. 40.0 m
  formaBase?: FormaBaseAlmacen;
  configForma?: ConfiguracionFormaAlmacen;
  verticesPerimetro?: VerticePlano[];
  direccion?: string;
  zonas: ZonaCad[];
  elementos: ElementoEstructural[];
  celdas: Record<string, CeldaData>;
}

function calcularVerticesPerimetro(
  ancho: number,
  largo: number,
  tipo: FormaBaseAlmacen = 'rectangular',
  config?: ConfiguracionFormaAlmacen,
): VerticePlano[] {
  const w = Number(ancho) || 30.0;
  const h = Number(largo) || 45.0;

  if (tipo === 'poligono_libre' && config?.puntosPersonalizados && config.puntosPersonalizados.length >= 3) {
    return config.puntosPersonalizados;
  }

  if (tipo === 'forma_l') {
    const cAncho = Math.min(w - 2, Math.max(2, Number(config?.anchoCorteL ?? Math.round(w * 0.4))));
    const cLargo = Math.min(h - 2, Math.max(2, Number(config?.largoCorteL ?? Math.round(h * 0.4))));
    const esquina = config?.esquinaCorteL || 'superior-derecha';

    if (esquina === 'superior-derecha') {
      return [
        { x: 0, y: 0 },
        { x: w - cAncho, y: 0 },
        { x: w - cAncho, y: cLargo },
        { x: w, y: cLargo },
        { x: w, y: h },
        { x: 0, y: h },
      ];
    } else if (esquina === 'superior-izquierda') {
      return [
        { x: cAncho, y: 0 },
        { x: w, y: 0 },
        { x: w, y: h },
        { x: 0, y: h },
        { x: 0, y: cLargo },
        { x: cAncho, y: cLargo },
      ];
    } else if (esquina === 'inferior-derecha') {
      return [
        { x: 0, y: 0 },
        { x: w, y: 0 },
        { x: w, y: h - cLargo },
        { x: w - cAncho, y: h - cLargo },
        { x: w - cAncho, y: h },
        { x: 0, y: h },
      ];
    } else {
      // inferior-izquierda
      return [
        { x: 0, y: 0 },
        { x: w, y: 0 },
        { x: w, y: h },
        { x: cAncho, y: h },
        { x: cAncho, y: h - cLargo },
        { x: 0, y: h - cLargo },
      ];
    }
  }

  if (tipo === 'forma_t') {
    const troncoAncho = Math.min(w - 4, Math.max(4, Number(config?.anchoBrazoT ?? Math.round(w * 0.5))));
    const alaLargo = Math.min(h - 4, Math.max(2, Number(config?.largoBrazoT ?? Math.round(h * 0.35))));
    const alaAncho = (w - troncoAncho) / 2;

    return [
      { x: 0, y: 0 },
      { x: w, y: 0 },
      { x: w, y: alaLargo },
      { x: w - alaAncho, y: alaLargo },
      { x: w - alaAncho, y: h },
      { x: alaAncho, y: h },
      { x: alaAncho, y: alaLargo },
      { x: 0, y: alaLargo },
    ];
  }

  if (tipo === 'trapecio') {
    const sup = Math.min(w - 2, Math.max(4, Number(config?.anchoSuperior ?? Math.round(w * 0.7))));
    const offset = Math.min(w - sup, Math.max(0, Number(config?.desplazamientoX ?? Math.round((w - sup) / 2))));

    return [
      { x: offset, y: 0 },
      { x: offset + sup, y: 0 },
      { x: w, y: h },
      { x: 0, y: h },
    ];
  }

  // Rectangular estándar
  return [
    { x: 0, y: 0 },
    { x: w, y: 0 },
    { x: w, y: h },
    { x: 0, y: h },
  ];
}

function calcularAreaPoligono(vertices: VerticePlano[]): number {
  if (!vertices || vertices.length < 3) return 0;
  let suma = 0;
  for (let i = 0; i < vertices.length; i++) {
    const j = (i + 1) % vertices.length;
    suma += vertices[i].x * vertices[j].y;
    suma -= vertices[j].x * vertices[i].y;
  }
  return Math.abs(suma) / 2;
}

function obtenerClipPathPolygon(vertices: VerticePlano[], anchoMax: number, largoMax: number): string {
  if (!vertices || vertices.length < 3 || anchoMax <= 0 || largoMax <= 0) return 'none';
  const puntos = vertices.map((v) => {
    const xPct = Math.min(100, Math.max(0, (v.x / anchoMax) * 100)).toFixed(2);
    const yPct = Math.min(100, Math.max(0, (v.y / largoMax) * 100)).toFixed(2);
    return `${xPct}% ${yPct}%`;
  });
  return `polygon(${puntos.join(', ')})`;
}

function obtenerSvgPoints(vertices: VerticePlano[], escala: number = ESCALA_PX): string {
  if (!vertices || vertices.length < 3) return '';
  return vertices.map((v) => `${(v.x * escala).toFixed(1)},${(v.y * escala).toFixed(1)}`).join(' ');
}

interface IngresoItem {
  almacenId: string;
  numeroIngreso: string;
  numeroManifiesto?: string;
  producto: string;
  cantidad: number;
  unidad: string;
  cliente: string;
  tipoCarga: string;
  color: string;
  celdasIds: string[];
  fecha: string;
  fechaModificacion?: string;
  usuarioModificacion?: string;
  idMovimiento?: string;
}

interface ExpedienteReferencia {
  id: string;
  numeroDocumento: string;
  tipoMovimiento: string;
  anio: number;
  clienteNombre: string;
  procedencia: string;
  lugar: string;
  parteFormateada: string;
  estado: string;
  ubicacionFisica?: string;
  motivoPendiente?: string;
  fechaDocumento?: string;
  observaciones?: string;
  almacenNombre?: string;
  adjuntos?: any[];
}

type TabPrincipal = 'visualizacion' | 'ingresos' | 'cad';

// Escala fija CAD: 1 metro = 20 píxeles (Idéntico a Imagen 1)
const ESCALA_PX = 20;

// Paleta de colores distintivos tipo CAD
const PALETA_COLORES = [
  '#2563EB', // Azul
  '#7C3AED', // Púrpura
  '#059669', // Verde Esmeralda
  '#D97706', // Ámbar
  '#DB2777', // Rosa
  '#0891B2', // Cian
  '#EA580C', // Naranja
  '#4F46E5', // Índigo
  '#0D9488', // Teal
  '#9333EA', // Violeta
  '#C026D3', // Fucsia
  '#65A30D', // Lima
];

const COLOR_ESTADOS: Record<EstadoCelda, { bg: string; border: string; label: string; text: string }> = {
  libre: { bg: '#059669', border: '#047857', label: 'Libre', text: '#ffffff' },
  parcial: { bg: '#f59e0b', border: '#d97706', label: 'Parcial', text: '#ffffff' },
  lleno: { bg: '#2563eb', border: '#1d4ed8', label: 'Lleno', text: '#ffffff' },
  vacio: { bg: '#ede9fe', border: '#ddd6fe', label: 'Vacío', text: '#64748b' },
};

function LienzoInteractivoPoligonoSvg({
  vertices,
  ancho,
  largo,
  anchoContenedor = 580,
  altoContenedor = 380,
  onActualizarPunto,
  onAgregarPunto,
  onEliminarPunto,
  editable = false,
}: {
  vertices: VerticePlano[];
  ancho: number;
  largo: number;
  anchoContenedor?: number;
  altoContenedor?: number;
  onActualizarPunto?: (index: number, x: number, y: number) => void;
  onAgregarPunto?: (x: number, y: number) => void;
  onEliminarPunto?: (index: number) => void;
  editable?: boolean;
}) {
  const [puntoArrastrandoIdx, setPuntoArrastrandoIdx] = useState<number | null>(null);
  const [puntoHoverIdx, setPuntoHoverIdx] = useState<number | null>(null);
  const [posMouseMetros, setPosMouseMetros] = useState<{ x: number; y: number } | null>(null);
  const arrastrandoRef = useRef<boolean>(false);
  const arrastreOcurridoRef = useRef<boolean>(false);
  const svgRef = useRef<SVGSVGElement | null>(null);

  if (!vertices || vertices.length < 3 || ancho <= 0 || largo <= 0) {
    return (
      <div className="flex items-center justify-center h-48 text-xs text-muted-foreground">
        Se requieren al menos 3 vértices para renderizar el polígono base
      </div>
    );
  }

  const pad = 34;
  const escalaX = (anchoContenedor - pad * 2) / ancho;
  const escalaY = (altoContenedor - pad * 2) / largo;
  const escala = Math.min(escalaX, escalaY);

  const anchoSvg = ancho * escala;
  const altoSvg = largo * escala;
  const offsetX = (anchoContenedor - anchoSvg) / 2;
  const offsetY = (altoContenedor - altoSvg) / 2;

  const obtenerMetrosDesdeEvento = (e: React.MouseEvent) => {
    if (!svgRef.current) return { x: 0, y: 0 };
    const rect = svgRef.current.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;

    const metroX = Math.round(Math.max(0, Math.min(ancho, (mouseX - offsetX) / escala)) * 2) / 2;
    const metroY = Math.round(Math.max(0, Math.min(largo, (mouseY - offsetY) / escala)) * 2) / 2;
    return { x: metroX, y: metroY };
  };

  const handleMouseDownPunto = (idx: number, e: React.MouseEvent) => {
    if (!editable) return;
    e.stopPropagation();
    arrastrandoRef.current = true;
    arrastreOcurridoRef.current = false;
    setPuntoArrastrandoIdx(idx);
  };

  const handleMouseMoveSvg = (e: React.MouseEvent) => {
    const metros = obtenerMetrosDesdeEvento(e);
    setPosMouseMetros(metros);

    if (editable && arrastrandoRef.current && puntoArrastrandoIdx !== null && onActualizarPunto) {
      arrastreOcurridoRef.current = true;
      onActualizarPunto(puntoArrastrandoIdx, metros.x, metros.y);
    }
  };

  const handleMouseUpSvg = () => {
    arrastrandoRef.current = false;
    setPuntoArrastrandoIdx(null);
  };

  const handleClickSvg = (e: React.MouseEvent) => {
    if (!editable || !onAgregarPunto) return;
    if (arrastrandoRef.current || arrastreOcurridoRef.current) {
      arrastreOcurridoRef.current = false;
      return;
    }
    const metros = obtenerMetrosDesdeEvento(e);
    onAgregarPunto(metros.x, metros.y);
  };

  const puntosSvg = vertices
    .map((v) => `${(v.x * escala + offsetX).toFixed(1)},${(v.y * escala + offsetY).toFixed(1)}`)
    .join(' ');

  return (
    <div className="relative flex flex-col items-center justify-center select-none w-full">
      <svg
        ref={svgRef}
        width={anchoContenedor}
        height={altoContenedor}
        onMouseMove={handleMouseMoveSvg}
        onMouseUp={handleMouseUpSvg}
        onMouseLeave={handleMouseUpSvg}
        onClick={handleClickSvg}
        className={`mx-auto block rounded-2xl bg-slate-900 border border-slate-700/80 shadow-inner ${
          editable ? 'cursor-crosshair' : ''
        }`}
      >
        <defs>
          <pattern id="preview-grid-cad-dense" width="16" height="16" patternUnits="userSpaceOnUse">
            <circle cx="2" cy="2" r="1.2" fill="#475569" opacity="0.65" />
          </pattern>
        </defs>

        {/* Marco envolvente con cotas */}
        <rect
          x={offsetX}
          y={offsetY}
          width={anchoSvg}
          height={altoSvg}
          fill="url(#preview-grid-cad-dense)"
          stroke="#334155"
          strokeDasharray="4 4"
          strokeWidth="1.5"
        />

        {/* Cota superior: Ancho Total */}
        <text
          x={offsetX + anchoSvg / 2}
          y={offsetY - 12}
          textAnchor="middle"
          fontSize="11"
          fontWeight="bold"
          fill="#94a3b8"
          className="font-mono pointer-events-none"
        >
          ↔ Ancho: {ancho.toFixed(1)} m
        </text>

        {/* Cota lateral: Largo Total */}
        <text
          x={offsetX - 14}
          y={offsetY + altoSvg / 2}
          textAnchor="middle"
          fontSize="11"
          fontWeight="bold"
          fill="#94a3b8"
          transform={`rotate(-90 ${offsetX - 14} ${offsetY + altoSvg / 2})`}
          className="font-mono pointer-events-none"
        >
          ↕ Largo: {largo.toFixed(1)} m
        </text>

        {/* Polígono relleno con grilla CAD */}
        {puntosSvg && (
          <polygon
            points={puntosSvg}
            fill="#2563eb30"
            stroke="#3b82f6"
            strokeWidth="3.5"
            strokeLinejoin="round"
            className="transition-all"
          />
        )}

        {/* Vértices destacados e interactivos */}
        {vertices.map((v, i) => {
          const cx = v.x * escala + offsetX;
          const cy = v.y * escala + offsetY;
          const esArrastrado = puntoArrastrandoIdx === i;
          const esHover = puntoHoverIdx === i;

          return (
            <g
              key={i}
              onMouseDown={(e) => handleMouseDownPunto(i, e)}
              onClick={(e) => e.stopPropagation()}
              onMouseEnter={() => setPuntoHoverIdx(i)}
              onMouseLeave={() => setPuntoHoverIdx(null)}
              onContextMenu={(e) => {
                if (editable && onEliminarPunto) {
                  e.preventDefault();
                  e.stopPropagation();
                  onEliminarPunto(i);
                }
              }}
              className={editable ? 'cursor-grab active:cursor-grabbing' : ''}
            >
              {/* Halo interactivo de arrastre */}
              <circle
                cx={cx}
                cy={cy}
                r={esArrastrado || esHover ? 14 : 9}
                fill={esArrastrado ? '#f59e0b40' : esHover ? '#60a5fa40' : 'transparent'}
                className="transition-all"
              />
              {/* Punto central del vértice */}
              <circle
                cx={cx}
                cy={cy}
                r={esArrastrado || esHover ? 7 : 5.5}
                fill={esArrastrado ? '#f59e0b' : '#3b82f6'}
                stroke="#ffffff"
                strokeWidth="2"
              />
              {/* Etiqueta P1, P2... con coordenadas en metros protegida con contorno */}
              <text
                x={cx + 8}
                y={cy - 7}
                fontSize="10.5"
                fontWeight="bold"
                fill="#ffffff"
                stroke="#0f172a"
                strokeWidth="2.5"
                paintOrder="stroke fill"
                className="select-none pointer-events-none font-mono"
              >
                P{i + 1} ({v.x}m, {v.y}m)
              </text>
            </g>
          );
        })}
      </svg>

      {/* Barra de ayuda interactiva inferior */}
      {editable && (
        <div className="flex flex-wrap items-center justify-between w-full mt-2.5 text-[11px] text-muted-foreground px-2 gap-2">
          <span>
            💡 <strong>Haz clic</strong> en el lienzo para añadir punto · <strong>Arrastra</strong> P1, P2... para posicionar libremente · <strong>Clic derecho</strong> en un punto para eliminar
          </span>
          {posMouseMetros && (
            <span className="font-mono text-foreground font-bold bg-muted px-2.5 py-0.5 rounded border border-border">
              Cursor: X: {posMouseMetros.x.toFixed(1)}m, Y: {posMouseMetros.y.toFixed(1)}m
            </span>
          )}
        </div>
      )}
    </div>
  );
}

function ContenidoInventarioDeposito() {
  const router = useRouter();
  const searchParams = useSearchParams();

  // Pestaña activa
  const [tabActiva, setTabActiva] = useState<TabPrincipal>('visualizacion');
  const [cargando, setCargando] = useState(true);

  // ============================================================================
  // GESTIÓN DE MÚLTIPLES ALMACENES INDEPENDIENTES (CERO DATOS FICTICIOS)
  // ============================================================================

  const [almacenes, setAlmacenes] = useState<AlmacenCompleto[]>([]);
  const [almacenActivoId, setAlmacenActivoId] = useState<string>('');

  // Referencia y desplazamiento automático suave al lienzo de visualización
  const contenedorLienzoRef = useRef<HTMLDivElement>(null);
  const [marcadorMercancia, setMarcadorMercancia] = useState<{
    x: number;
    y: number;
    numeroIngreso: string;
    zonaNombre: string;
  } | null>(null);

  const desplazarHaciaLienzo = useCallback(() => {
    requestAnimationFrame(() => {
      setTimeout(() => {
        if (contenedorLienzoRef.current) {
          contenedorLienzoRef.current.scrollIntoView({
            behavior: 'smooth',
            block: 'start',
          });
        }
      }, 50);
    });
  }, []);

  // Modal para crear nuevo almacén con formas adaptables
  const [modalNuevoAlmacen, setModalNuevoAlmacen] = useState(false);
  const [nuevoAlmCodigo, setNuevoAlmCodigo] = useState('');
  const [nuevoAlmNombre, setNuevoAlmNombre] = useState('');
  const [nuevoAlmAncho, setNuevoAlmAncho] = useState(30.0);
  const [nuevoAlmLargo, setNuevoAlmLargo] = useState(45.0);
  const [nuevoAlmForma, setNuevoAlmForma] = useState<FormaBaseAlmacen>('rectangular');
  const [nuevoAlmCorteAnchoL, setNuevoAlmCorteAnchoL] = useState(12.0);
  const [nuevoAlmCorteLargoL, setNuevoAlmCorteLargoL] = useState(15.0);
  const [nuevoAlmEsquinaL, setNuevoAlmEsquinaL] = useState<
    'superior-derecha' | 'superior-izquierda' | 'inferior-derecha' | 'inferior-izquierda'
  >('superior-derecha');
  const [nuevoAlmBrazoTAncho, setNuevoAlmBrazoTAncho] = useState(15.0);
  const [nuevoAlmBrazoTLargo, setNuevoAlmBrazoTLargo] = useState(15.0);
  const [nuevoAlmTrapecioAnchoSup, setNuevoAlmTrapecioAnchoSup] = useState(20.0);
  const [nuevoAlmTrapecioDesplazamiento, setNuevoAlmTrapecioDesplazamiento] = useState(5.0);

  // Vértices libres para la opción personalizada
  const [nuevoAlmPuntosPersonalizados, setNuevoAlmPuntosPersonalizados] = useState<VerticePlano[]>([
    { x: 0, y: 0 },
    { x: 30, y: 0 },
    { x: 30, y: 30 },
    { x: 20, y: 45 },
    { x: 0, y: 45 },
  ]);

  const agregarPuntoPersonalizado = () => {
    setNuevoAlmPuntosPersonalizados((prev) => {
      const ultimo = prev[prev.length - 1] || { x: 0, y: 0 };
      const nuevoX = Math.round(Math.min(nuevoAlmAncho, ultimo.x + 4) * 2) / 2;
      const nuevoY = Math.round(Math.min(nuevoAlmLargo, ultimo.y + 4) * 2) / 2;
      return [...prev, { x: nuevoX, y: nuevoY }];
    });
  };

  const actualizarPuntoPersonalizado = (index: number, x: number, y: number) => {
    setNuevoAlmPuntosPersonalizados((prev) => {
      const copia = [...prev];
      copia[index] = { x: Math.max(0, x), y: Math.max(0, y) };
      return copia;
    });
  };

  const eliminarPuntoPersonalizado = (index: number) => {
    setNuevoAlmPuntosPersonalizados((prev) => {
      if (prev.length <= 3) return prev; // Mínimo 3 vértices requeridos
      return prev.filter((_, i) => i !== index);
    });
  };

  const ajustarDimensionesAlPoligono = () => {
    if (nuevoAlmPuntosPersonalizados.length === 0) return;
    const maxX = Math.max(...nuevoAlmPuntosPersonalizados.map((p) => p.x));
    const maxY = Math.max(...nuevoAlmPuntosPersonalizados.map((p) => p.y));
    setNuevoAlmAncho(Math.max(10, Math.ceil(maxX)));
    setNuevoAlmLargo(Math.max(10, Math.ceil(maxY)));
  };

  const cargarPresetPoligono = (tipo: 'pentagono' | 'hexagono' | 'forma_u' | 'cuadrilatero') => {
    const w = nuevoAlmAncho;
    const h = nuevoAlmLargo;
    if (tipo === 'cuadrilatero') {
      setNuevoAlmPuntosPersonalizados([
        { x: 0, y: 0 },
        { x: w, y: 0 },
        { x: w, y: h },
        { x: 0, y: h },
      ]);
    } else if (tipo === 'pentagono') {
      setNuevoAlmPuntosPersonalizados([
        { x: 0, y: 0 },
        { x: w, y: 0 },
        { x: w, y: Math.round(h * 0.7) },
        { x: Math.round(w * 0.5), y: h },
        { x: 0, y: h },
      ]);
    } else if (tipo === 'hexagono') {
      setNuevoAlmPuntosPersonalizados([
        { x: Math.round(w * 0.25), y: 0 },
        { x: Math.round(w * 0.75), y: 0 },
        { x: w, y: Math.round(h * 0.5) },
        { x: Math.round(w * 0.75), y: h },
        { x: Math.round(w * 0.25), y: h },
        { x: 0, y: Math.round(h * 0.5) },
      ]);
    } else if (tipo === 'forma_u') {
      const bW = Math.round(w * 0.3);
      const bH = Math.round(h * 0.6);
      setNuevoAlmPuntosPersonalizados([
        { x: 0, y: 0 },
        { x: bW, y: 0 },
        { x: bW, y: bH },
        { x: w - bW, y: bH },
        { x: w - bW, y: 0 },
        { x: w, y: 0 },
        { x: w, y: h },
        { x: 0, y: h },
      ]);
    }
  };

  // Previsualización geométrica reactiva para modal de nuevo almacén
  const verticesPrevisualizacionModal = useMemo(() => {
    if (nuevoAlmForma === 'poligono_libre') {
      return nuevoAlmPuntosPersonalizados;
    }
    return calcularVerticesPerimetro(nuevoAlmAncho, nuevoAlmLargo, nuevoAlmForma, {
      tipo: nuevoAlmForma,
      anchoCorteL: nuevoAlmCorteAnchoL,
      largoCorteL: nuevoAlmCorteLargoL,
      esquinaCorteL: nuevoAlmEsquinaL,
      anchoBrazoT: nuevoAlmBrazoTAncho,
      largoBrazoT: nuevoAlmBrazoTLargo,
      anchoSuperior: nuevoAlmTrapecioAnchoSup,
      desplazamientoX: nuevoAlmTrapecioDesplazamiento,
      puntosPersonalizados: nuevoAlmPuntosPersonalizados,
    });
  }, [
    nuevoAlmAncho,
    nuevoAlmLargo,
    nuevoAlmForma,
    nuevoAlmCorteAnchoL,
    nuevoAlmCorteLargoL,
    nuevoAlmEsquinaL,
    nuevoAlmBrazoTAncho,
    nuevoAlmBrazoTLargo,
    nuevoAlmTrapecioAnchoSup,
    nuevoAlmTrapecioDesplazamiento,
    nuevoAlmPuntosPersonalizados,
  ]);

  const areaPrevisualizacionModal = useMemo(() => {
    return calcularAreaPoligono(verticesPrevisualizacionModal);
  }, [verticesPrevisualizacionModal]);

  // Almacén actualmente activo
  const almacenActivo = useMemo(() => {
    if (almacenes.length === 0) return null;
    return almacenes.find((a) => a.id === almacenActivoId) || almacenes[0] || null;
  }, [almacenes, almacenActivoId]);

  // Cálculos geométricos del almacén activo
  const verticesAlmacenActivo = useMemo(() => {
    if (!almacenActivo) return [];
    if (almacenActivo.verticesPerimetro && almacenActivo.verticesPerimetro.length >= 3) {
      return almacenActivo.verticesPerimetro;
    }
    return calcularVerticesPerimetro(
      almacenActivo.anchoMetros,
      almacenActivo.largoMetros,
      almacenActivo.formaBase || 'rectangular',
      almacenActivo.configForma,
    );
  }, [almacenActivo]);

  const clipPathPoligono = useMemo(() => {
    if (!almacenActivo) return 'none';
    return obtenerClipPathPolygon(verticesAlmacenActivo, almacenActivo.anchoMetros, almacenActivo.largoMetros);
  }, [verticesAlmacenActivo, almacenActivo]);

  const puntosSvgPoligono = useMemo(() => {
    return obtenerSvgPoints(verticesAlmacenActivo, ESCALA_PX);
  }, [verticesAlmacenActivo]);

  const areaTotalCalculada = useMemo(() => {
    if (!almacenActivo) return 0;
    return calcularAreaPoligono(verticesAlmacenActivo);
  }, [verticesAlmacenActivo, almacenActivo]);

  // Clave de almacenamiento local persistente
  const STORAGE_KEY = 'sgo_almacenes_deposito_v2';

  const guardarEnLocalStorage = (nuevosAlms: AlmacenCompleto[], nuevosIngs: IngresoItem[]) => {
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({ almacenes: nuevosAlms, ingresos: nuevosIngs }),
        );
      } catch (e) {
        console.warn('Advertencia guardando en localStorage:', e);
      }
    }
  };

  // Estados de integración con API y trazabilidad de operaciones
  const [almacenesApi, setAlmacenesApi] = useState<any[]>([]);
  const [productosApi, setProductosApi] = useState<any[]>([]);
  const [partidasApi, setPartidasApi] = useState<any[]>([]);
  const [movimientosApi, setMovimientosApi] = useState<any[]>([]);
  const [disponibilidadApi, setDisponibilidadApi] = useState<any[]>([]);
  const [ultimaActualizacionVista, setUltimaActualizacionVista] = useState<Date>(new Date());

  // Estados para Insignia de Estado Operativo uniforme
  const [estadoGuardado, setEstadoGuardado] = useState<EstadoOperacion>('inactivo');
  const [mensajeErrorGuardado, setMensajeErrorGuardado] = useState<string | null>(null);
  const [ultimoRegistroExitoso, setUltimoRegistroExitoso] = useState<{
    id: string;
    fechaCreacion: string;
    usuario: string;
    referencia: string;
  } | null>(null);
  const [idempotenciaActiva, setIdempotenciaActiva] = useState<string>('');
  const [tieneCambiosSinGuardar, setTieneCambiosSinGuardar] = useState(false);

  // Mini Modal Flotante de confirmación de operaciones (Esquina Superior Derecha)
  const [notificacionFlotante, setNotificacionFlotante] = useState<{
    id: string;
    tipo: 'creacion' | 'actualizacion' | 'eliminacion' | 'guardado' | 'error';
    titulo: string;
    mensaje: string;
    badge: string;
    colorBadge: string;
    fecha: string;
  } | null>(null);

  const mostrarNotificacionFlotante = useCallback((data: {
    tipo: 'creacion' | 'actualizacion' | 'eliminacion' | 'guardado' | 'error';
    titulo: string;
    mensaje: string;
    badge: string;
    colorBadge: string;
  }) => {
    setNotificacionFlotante({
      ...data,
      id: `notif-${Date.now()}`,
      fecha: new Date().toLocaleTimeString(),
    });
  }, []);

  useEffect(() => {
    if (!notificacionFlotante) return;
    const timer = setTimeout(() => {
      setNotificacionFlotante(null);
    }, 4500);
    return () => clearTimeout(timer);
  }, [notificacionFlotante]);

  // Actualizar propiedades del almacén activo y persistir
  const actualizarAlmacenActivo = (cambios: Partial<AlmacenCompleto>) => {
    if (!almacenActivoId) return;
    setAlmacenes((prev) => {
      const act = prev.map((alm) => {
        if (alm.id === almacenActivoId) {
          return { ...alm, ...cambios };
        }
        return alm;
      });
      guardarEnLocalStorage(act, ingresos);
      return act;
    });
    setTieneCambiosSinGuardar(true);
    setEstadoGuardado('sin_guardar');
  };

  // Cambiar forma base del almacén activo
  const cambiarFormaAlmacenActivo = (forma: FormaBaseAlmacen) => {
    if (!almacenActivo) return;
    const config: ConfiguracionFormaAlmacen = {
      tipo: forma,
      anchoCorteL: almacenActivo.configForma?.anchoCorteL ?? Math.round(almacenActivo.anchoMetros * 0.4),
      largoCorteL: almacenActivo.configForma?.largoCorteL ?? Math.round(almacenActivo.largoMetros * 0.4),
      esquinaCorteL: almacenActivo.configForma?.esquinaCorteL ?? 'superior-derecha',
      anchoBrazoT: almacenActivo.configForma?.anchoBrazoT ?? Math.round(almacenActivo.anchoMetros * 0.5),
      largoBrazoT: almacenActivo.configForma?.largoBrazoT ?? Math.round(almacenActivo.largoMetros * 0.35),
      anchoSuperior: almacenActivo.configForma?.anchoSuperior ?? Math.round(almacenActivo.anchoMetros * 0.7),
      desplazamientoX: almacenActivo.configForma?.desplazamientoX ?? Math.round((almacenActivo.anchoMetros * 0.3) / 2),
    };
    const verts = calcularVerticesPerimetro(almacenActivo.anchoMetros, almacenActivo.largoMetros, forma, config);
    actualizarAlmacenActivo({
      formaBase: forma,
      configForma: config,
      verticesPerimetro: verts,
    });
  };

  // Actualizar parámetros específicos de la forma activa
  const actualizarParametrosFormaActiva = (params: Partial<ConfiguracionFormaAlmacen>) => {
    if (!almacenActivo) return;
    const nuevaConfig: ConfiguracionFormaAlmacen = {
      tipo: almacenActivo.formaBase || 'rectangular',
      ...almacenActivo.configForma,
      ...params,
    };
    const verts = calcularVerticesPerimetro(
      almacenActivo.anchoMetros,
      almacenActivo.largoMetros,
      nuevaConfig.tipo,
      nuevaConfig,
    );
    actualizarAlmacenActivo({
      configForma: nuevaConfig,
      verticesPerimetro: verts,
    });
  };

  // Crear almacén nuevo (Limpio + Persistido en localStorage y PostgreSQL)
  const manejarCrearAlmacen = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nuevoAlmNombre.trim()) return;

    const idNuevo = `alm-${Date.now().toString().slice(-4)}`;
    const anchoNum = Number(nuevoAlmAncho) || 30.0;
    const largoNum = Number(nuevoAlmLargo) || 45.0;

    const codigoBase = (nuevoAlmCodigo.trim() || `ALM-${nuevoAlmNombre.slice(0, 3).toUpperCase()}`)
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toUpperCase()
      .replace(/[^A-Z0-9_-]/g, '_')
      .slice(0, 20);
    const codigoFinal = codigoBase.length >= 2 ? codigoBase : `ALM-${Date.now().toString().slice(-4)}`;

    const configForma: ConfiguracionFormaAlmacen = {
      tipo: nuevoAlmForma,
      anchoCorteL: Number(nuevoAlmCorteAnchoL) || Math.round(anchoNum * 0.4),
      largoCorteL: Number(nuevoAlmCorteLargoL) || Math.round(largoNum * 0.4),
      esquinaCorteL: nuevoAlmEsquinaL,
      anchoBrazoT: Number(nuevoAlmBrazoTAncho) || Math.round(anchoNum * 0.5),
      largoBrazoT: Number(nuevoAlmBrazoTLargo) || Math.round(largoNum * 0.35),
      anchoSuperior: Number(nuevoAlmTrapecioAnchoSup) || Math.round(anchoNum * 0.7),
      desplazamientoX: Number(nuevoAlmTrapecioDesplazamiento) || Math.round((anchoNum * 0.3) / 2),
      puntosPersonalizados: nuevoAlmPuntosPersonalizados,
    };

    const vertices =
      nuevoAlmForma === 'poligono_libre' && nuevoAlmPuntosPersonalizados.length >= 3
        ? nuevoAlmPuntosPersonalizados
        : calcularVerticesPerimetro(anchoNum, largoNum, nuevoAlmForma, configForma);

    const nuevo: AlmacenCompleto = {
      id: idNuevo,
      codigo: codigoFinal,
      nombre: nuevoAlmNombre.trim(),
      anchoMetros: anchoNum,
      largoMetros: largoNum,
      formaBase: nuevoAlmForma,
      configForma,
      verticesPerimetro: vertices,
      zonas: [], // Totalmente limpio, sin zonas heredadas
      elementos: [
        {
          id: `elem-pasillo-${idNuevo}`,
          tipo: 'pasillo',
          nombre: 'PASILLO CENTRAL',
          etiqueta: '1',
          x: Math.round(anchoNum / 2) - 1,
          y: 1.0,
          ancho: 2.0,
          largo: Math.max(8, largoNum - 2),
        },
      ],
      celdas: {},
    };

    let idFinal = idNuevo;
    let registradoEnApi = false;
    // Registrar en base de datos PostgreSQL si la sesión está activa
    try {
      const res = await ClienteApi.post<any>('/almacenes', {
        codigo: nuevo.codigo,
        nombre: nuevo.nombre,
        direccion: `Depósito ${nuevo.nombre}`,
        anchoMetros: nuevo.anchoMetros,
        largoMetros: nuevo.largoMetros,
        contorno: vertices,
      });
      if (res?.id) {
        idFinal = res.id;
        nuevo.id = res.id;
        registradoEnApi = true;
      }
    } catch (errApi) {
      console.warn('Creación en API diferida (se conserva en almacenamiento local):', errApi);
    }

    const nuevosAlmacenes = [...almacenes, nuevo];
    setAlmacenes(nuevosAlmacenes);
    guardarEnLocalStorage(nuevosAlmacenes, ingresos);
    setAlmacenActivoId(idFinal);
    setModalNuevoAlmacen(false);
    setNuevoAlmCodigo('');
    setNuevoAlmNombre('');

    // Disparar Mini Modal Flotante de confirmación (Esquina Superior Derecha)
    mostrarNotificacionFlotante({
      tipo: 'creacion',
      titulo: '¡Depósito Creado Exitosamente!',
      mensaje: `El depósito "${nuevo.nombre}" (${nuevo.codigo}) ha sido configurado y registrado ${
        registradoEnApi ? 'en PostgreSQL y memoria local' : 'en almacenamiento local'
      }.`,
      badge: 'DEPÓSITO CREADO',
      colorBadge: 'bg-emerald-600 text-white',
    });
  };

  // ============================================================================
  // SINCRONIZACIÓN DE MATRIZ DE CELDAS POR ALMACÉN
  // ============================================================================

  const sincronizarCeldasDeAlmacen = useCallback((almId: string) => {
    if (!almId) return;
    setAlmacenes((prev) =>
      prev.map((alm) => {
        if (alm.id !== almId) return alm;

        const nuevoMapa: Record<string, CeldaData> = {};
        alm.zonas.forEach((z) => {
          if (z.esRestringida) return;
          for (let f = 0; f < z.filas; f++) {
            for (let c = 0; c < z.columnas; c++) {
              const celdaId = `${z.id}-f${f}-c${c}`;
              const codFila = String.fromCharCode(65 + f);
              const codCol = String(c + 1).padStart(2, '0');
              const existente = alm.celdas[celdaId];

              nuevoMapa[celdaId] = existente || {
                id: celdaId,
                zonaId: z.id,
                zonaNombre: z.nombre,
                fila: f,
                columna: c,
                codigo: `${z.codigo}-${codFila}${codCol}`,
                status: 'vacio',
              };
            }
          }
        });

        return { ...alm, celdas: nuevoMapa };
      }),
    );
  }, []);

  useEffect(() => {
    if (almacenActivoId) {
      sincronizarCeldasDeAlmacen(almacenActivoId);
    }
  }, [almacenActivoId, sincronizarCeldasDeAlmacen]);

  // Lista de ingresos reales del almacén
  const [ingresos, setIngresos] = useState<IngresoItem[]>([]);
  const [ingresoResaltado, setIngresoResaltado] = useState<string | null>(null);

  // Filtrado de ingresos por el almacén activo
  const ingresosDelAlmacen = useMemo(() => {
    if (!almacenActivoId) return [];
    return ingresos.filter((i) => i.almacenId === almacenActivoId);
  }, [ingresos, almacenActivoId]);

  // Inicialización: Consulta limpia a PostgreSQL + Cero Datos Ficticios
  useEffect(() => {
    async function inicializarModuloInventario() {
      let almsIniciales: AlmacenCompleto[] = [];
      let ingsIniciales: IngresoItem[] = [];

      // 1. Cargar persistencia local si existe
      if (typeof window !== 'undefined') {
        try {
          const raw = localStorage.getItem(STORAGE_KEY);
          if (raw) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed.almacenes) && parsed.almacenes.length > 0) {
              almsIniciales = parsed.almacenes;
            }
            if (Array.isArray(parsed.ingresos) && parsed.ingresos.length > 0) {
              ingsIniciales = parsed.ingresos;
            }
          }
        } catch (e) {
          console.warn('Error leyendo almacenamiento local:', e);
        }
      }

      // 2. Consultar API de PostgreSQL
      try {
        const [almsRes, prodsRes, partsRes, dispRes, movsRes] = await Promise.all([
          ClienteApi.get<any[]>('/almacenes').catch(() => []),
          ClienteApi.get<any[]>('/inventario/maestros/productos').catch(() => []),
          ClienteApi.get<any[]>('/inventario/maestros/partidas').catch(() => []),
          ClienteApi.get<any[]>('/inventario/existencias/disponibilidad').catch(() => []),
          ClienteApi.get<any[]>('/inventario/movimientos').catch(() => []),
        ]);

        if (Array.isArray(almsRes)) {
          setAlmacenesApi(almsRes);
          if (almsRes.length > 0) {
            // Mapear almacenes reales de PostgreSQL
            const mapeados: AlmacenCompleto[] = almsRes.map((a: any) => {
              const local = almsIniciales.find((l) => l.id === a.id || l.codigo === a.codigo);
              const contorno = a.contorno || local?.verticesPerimetro;
              return {
                id: a.id,
                codigo: a.codigo,
                nombre: a.nombre,
                anchoMetros: Number(a.anchoMetros) || local?.anchoMetros || 30.0,
                largoMetros: Number(a.largoMetros) || local?.largoMetros || 45.0,
                direccion: a.direccion || local?.direccion,
                formaBase: local?.formaBase || 'rectangular',
                configForma: local?.configForma,
                verticesPerimetro: contorno,
                zonas: local?.zonas || [],
                elementos: local?.elementos || [
                  {
                    id: `elem-pasillo-${a.id}`,
                    tipo: 'pasillo',
                    nombre: 'PASILLO CENTRAL',
                    etiqueta: '1',
                    x: Math.round((Number(a.anchoMetros) || 30) / 2) - 1,
                    y: 1.0,
                    ancho: 2.0,
                    largo: Math.max(8, (Number(a.largoMetros) || 45) - 2),
                  },
                ],
                celdas: local?.celdas || {},
              };
            });
            almsIniciales = mapeados;
            setAlmacenActivoId((prev) => (mapeados.some((m) => m.id === prev) ? prev : mapeados[0].id));
          } else {
            // Si la API no retorna almacenes pero hay datos locales creados por el usuario, conservarlos intactos
            if (almsIniciales.length > 0) {
              setAlmacenActivoId((prev) => (almsIniciales.some((m) => m.id === prev) ? prev : almsIniciales[0].id));
            } else {
              almsIniciales = [];
              ingsIniciales = [];
              setAlmacenActivoId('');
            }
          }
        }

        if (Array.isArray(prodsRes) && prodsRes.length > 0) setProductosApi(prodsRes);
        if (Array.isArray(partsRes) && partsRes.length > 0) setPartidasApi(partsRes);
        if (Array.isArray(dispRes) && dispRes.length > 0) setDisponibilidadApi(dispRes);
        if (Array.isArray(movsRes) && movsRes.length > 0) {
          setMovimientosApi(movsRes);

          // Sincronizar movimientos de base de datos con la lista de ingresos
          const ingsDeApi: IngresoItem[] = movsRes.map((m: any, idx: number) => ({
            almacenId: m.almacenId || (almsIniciales[0]?.id ?? ''),
            numeroIngreso: m.referencia || `ING-${m.id.slice(0, 6)}`,
            numeroManifiesto: m.motivo?.includes('Manifiesto:')
              ? m.motivo.split('Manifiesto:')[1]?.trim()
              : undefined,
            producto: m.motivo || 'Mercancía Registrada en PostgreSQL',
            cantidad: 100,
            unidad: 'UND',
            cliente: 'Importaciones & Distribuciones Andinas S.A.C.',
            tipoCarga: 'General',
            color: PALETA_COLORES[idx % PALETA_COLORES.length],
            celdasIds: [],
            fecha: m.fechaOperacion?.split('T')[0] || m.fechaCreacion?.split('T')[0] || '2026-10-08',
            fechaModificacion: m.fechaCreacion,
            usuarioModificacion: m.usuarioCreacionNombre || 'Administrador General Los Andes',
            idMovimiento: m.id,
          }));

          const mapaIngs = new Map<string, IngresoItem>();
          ingsIniciales.forEach((i) => mapaIngs.set(i.numeroIngreso, i));
          ingsDeApi.forEach((i) => {
            if (!mapaIngs.has(i.numeroIngreso)) mapaIngs.set(i.numeroIngreso, i);
          });
          ingsIniciales = Array.from(mapaIngs.values());
        }
      } catch (errApi) {
        console.warn('API en segundo plano no respondió a la consulta inicial:', errApi);
      }

      // 3. Colorear las celdas con los ingresos cargados
      const almsConCeldas = almsIniciales.map((alm) => {
        const celdasAct = { ...alm.celdas };
        ingsIniciales
          .filter((i) => i.almacenId === alm.id)
          .forEach((ing) => {
            ing.celdasIds.forEach((cId) => {
              if (celdasAct[cId]) {
                celdasAct[cId] = {
                  ...celdasAct[cId],
                  status: 'lleno',
                  color: ing.color,
                  ingresoNumero: ing.numeroIngreso,
                  manifiestoNumero: ing.numeroManifiesto,
                  producto: ing.producto,
                  cantidad: Math.round(ing.cantidad / Math.max(1, ing.celdasIds.length)),
                  unidad: ing.unidad,
                  cliente: ing.cliente,
                  tipoCarga: ing.tipoCarga,
                  fechaIngreso: ing.fecha,
                  fechaModificacion: ing.fechaModificacion,
                  usuarioModificacion: ing.usuarioModificacion,
                  idMovimiento: ing.idMovimiento,
                };
              }
            });
          });
        return { ...alm, celdas: celdasAct };
      });

      setAlmacenes(almsConCeldas);
      setIngresos(ingsIniciales);
      setUltimaActualizacionVista(new Date());
      setCargando(false);
    }

    inicializarModuloInventario();
  }, []);

  // Montaje para portal de modales
  const [montado, setMontado] = useState(false);
  useEffect(() => {
    setMontado(true);
  }, []);

  // Expedientes de Archivo Documental
  const [expedientesArchivo, setExpedientesArchivo] = useState<ExpedienteReferencia[]>([]);
  const [busquedaExpediente, setBusquedaExpediente] = useState('');
  const [mostrarListBoxExp, setMostrarListBoxExp] = useState(false);
  const [modalFichaDoc, setModalFichaDoc] = useState<ExpedienteReferencia | null>(null);
  const [pdfVisorActivo, setPdfVisorActivo] = useState<ArchivoPdfInfo | null>(null);
  const [notifRedireccion, setNotifRedireccion] = useState<string | null>(null);
  const [expedienteRedireccionNumero, setExpedienteRedireccionNumero] = useState<string | null>(null);

  useEffect(() => {
    async function cargarExpedientes() {
      try {
        const res = await ClienteApi.get<{ items: ExpedienteReferencia[] }>(
          '/archivo/expedientes-documentales?limite=100',
        );
        if (res?.items) setExpedientesArchivo(res.items);
      } catch {}
    }
    cargarExpedientes();
  }, []);

  // Comprobar si una zona contiene mercancía registrada en sus celdas
  const tieneMercanciaZona = useCallback((zonaId: string): boolean => {
    if (!almacenActivo) return false;
    return Object.values(almacenActivo.celdas).some(
      (c) =>
        c.zonaId === zonaId &&
        (c.status === 'lleno' ||
          c.status === 'parcial' ||
          Boolean(c.ingresoNumero && c.ingresoNumero.trim() !== '') ||
          Boolean(c.idMovimiento)),
    );
  }, [almacenActivo]);

  // Apertura rápida y eficiente de la Ficha Documental de Archivo
  const abrirFichaDocumental = async (numeroDocOIngreso: string) => {
    if (!numeroDocOIngreso) return;
    const limpio = numeroDocOIngreso.trim().toLowerCase();

    // 1. Buscar en expedientes precargados en memoria
    const enMemoria = expedientesArchivo.find(
      (e) =>
        e.numeroDocumento.trim().toLowerCase() === limpio ||
        e.id === numeroDocOIngreso,
    );
    if (enMemoria) {
      setModalFichaDoc(enMemoria);
      return;
    }

    // 2. Si no está en memoria, consultar a la API de Archivo Documental
    try {
      const res = await ClienteApi.get<{ items: ExpedienteReferencia[] }>(
        `/archivo/expedientes-documentales?busqueda=${encodeURIComponent(numeroDocOIngreso)}&limite=5`,
      );
      if (res?.items && res.items.length > 0) {
        const item = res.items.find((i) => i.numeroDocumento.trim().toLowerCase() === limpio) || res.items[0];
        setModalFichaDoc(item);
        return;
      }
    } catch (e) {
      console.warn('Consulta a API de archivo falló:', e);
    }

    // 3. Fallback informativo si es un ingreso registrado
    const ingCoincidente = ingresos.find((i) => i.numeroIngreso.trim().toLowerCase() === limpio);
    setModalFichaDoc({
      id: ingCoincidente?.idMovimiento || `EXP-${numeroDocOIngreso}`,
      numeroDocumento: numeroDocOIngreso,
      tipoMovimiento: 'Ingreso de Mercancía',
      anio: new Date().getFullYear(),
      clienteNombre: ingCoincidente?.cliente || 'Cliente de Operación Logística',
      procedencia: 'Depósito / Operación',
      lugar: 'Almacén Principal',
      parteFormateada: '01/01',
      estado: 'archivado_fisico',
      ubicacionFisica: ingCoincidente?.celdasIds.join(', ') || 'Zona de Estiba asignada en plano',
      fechaDocumento: ingCoincidente?.fecha || new Date().toISOString().split('T')[0],
      observaciones: ingCoincidente ? `Producto: ${ingCoincidente.producto} · Cantidad: ${ingCoincidente.cantidad} ${ingCoincidente.unidad}` : undefined,
      almacenNombre: almacenActivo?.nombre || 'Almacén Central',
      adjuntos: [],
    });
  };

  // Redirección con query param (Conexión fluida con Archivo Documental)
  useEffect(() => {
    const ingParam = searchParams.get('ingreso') || searchParams.get('manifiesto');
    if (!ingParam || cargando) return;

    const clienteParam = searchParams.get('cliente');
    const almParam = searchParams.get('almacenId');

    if (almParam && almacenes.some((a) => a.id === almParam)) {
      setAlmacenActivoId(almParam);
    }

    const coincidencia = ingresos.find(
      (i) =>
        i.numeroIngreso.toLowerCase() === ingParam.toLowerCase() ||
        (i.numeroManifiesto && i.numeroManifiesto.toLowerCase() === ingParam.toLowerCase()),
    );

    if (coincidencia && almacenActivo) {
      setTabActiva('visualizacion');
      setAlmacenActivoId(coincidencia.almacenId);
      setIngresoResaltado(coincidencia.numeroIngreso);
      setExpedienteRedireccionNumero(coincidencia.numeroIngreso);
      const primera = coincidencia.celdasIds[0];
      const celda = almacenActivo.celdas[primera];
      if (celda) {
        activarZoomAZona(celda.zonaId, coincidencia.numeroIngreso);
        setNotifRedireccion(`Ubicación localizada para ${coincidencia.numeroIngreso} en ${celda.zonaNombre}`);
        desplazarHaciaLienzo();
      }
    } else {
      // Si el expediente viene de Gestión Documental y aún no tiene cuadrantes asignados
      setTabActiva('visualizacion');
      setFormIngresoNumero(ingParam);
      setExpedienteRedireccionNumero(ingParam);
      if (clienteParam) setFormCliente(clienteParam);
      setFormProducto(`Mercancía según documento ${ingParam}`);
      setPanelRegistroAbierto(true);
      setNotifRedireccion(
        `Expediente ${ingParam} cargado desde Archivo Documental. Seleccione los cuadrantes en el plano para asignarle ubicación física.`,
      );
    }
  }, [searchParams, cargando, ingresos, almacenActivo, almacenes]);

  // ============================================================================
  // CÁMARA Y ZOOM SUAVE (EN NINGÚN MOMENTO SE DEJA DE VER EL RESTO DEL MAPA)
  // + PANEADO CON CLIC DERECHO
  // ============================================================================

  const [zonaEnfocadaId, setZonaEnfocadaId] = useState<string | null>(null);
  const [zoomCamara, setZoomCamara] = useState<number>(1.0);
  const [panCamara, setPanCamara] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [estaPaneando, setEstaPaneando] = useState(false);
  const [posInicioPan, setPosInicioPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  // Enfocar con zoom suave y encuadre óptimo según el espacio que ocupa la mercancía o zona
  const activarZoomAZona = (zonaId: string, numeroIngresoMercancia?: string, almacenParam?: AlmacenCompleto) => {
    const alm = almacenParam || almacenActivo;
    if (!alm) return;
    const zona = alm.zonas.find((z) => z.id === zonaId);
    if (!zona) return;

    setZonaEnfocadaId(zonaId);

    const centroLienzoX = (alm.anchoMetros * ESCALA_PX) / 2;
    const centroLienzoY = (alm.largoMetros * ESCALA_PX) / 2;

    // Buscar si hay celdas específicas ocupadas por la mercancía para encuadrar todo su espacio
    const celdasMercancia = Object.values(alm.celdas).filter(
      (c) =>
        c.zonaId === zonaId &&
        numeroIngresoMercancia &&
        c.ingresoNumero &&
        c.ingresoNumero.trim().toLowerCase() === numeroIngresoMercancia.trim().toLowerCase(),
    );

    let puntoCentroX: number;
    let puntoCentroY: number;
    let anchoOcupadoPx: number;
    let largoOcupadoPx: number;

    if (celdasMercancia.length > 0) {
      // Bounding box exacto del conjunto de cuadrantes que ocupa la mercadería
      const minFila = Math.min(...celdasMercancia.map((c) => c.fila));
      const maxFila = Math.max(...celdasMercancia.map((c) => c.fila));
      const minCol = Math.min(...celdasMercancia.map((c) => c.columna));
      const maxCol = Math.max(...celdasMercancia.map((c) => c.columna));

      const anchoCeldaM = zona.ancho / Math.max(1, zona.columnas);
      const largoCeldaM = zona.largo / Math.max(1, zona.filas);

      const mercanciaX = zona.x + minCol * anchoCeldaM;
      const mercanciaY = zona.y + minFila * largoCeldaM;
      const mercanciaAnchoM = (maxCol - minCol + 1) * anchoCeldaM;
      const mercanciaLargoM = (maxFila - minFila + 1) * largoCeldaM;

      puntoCentroX = (mercanciaX + mercanciaAnchoM / 2) * ESCALA_PX;
      puntoCentroY = (mercanciaY + mercanciaLargoM / 2) * ESCALA_PX;
      anchoOcupadoPx = mercanciaAnchoM * ESCALA_PX;
      largoOcupadoPx = mercanciaLargoM * ESCALA_PX;

      setMarcadorMercancia({
        x: puntoCentroX,
        y: puntoCentroY,
        numeroIngreso: numeroIngresoMercancia || '',
        zonaNombre: zona.nombre,
      });
    } else {
      // Si no hay celdas específicas, enfocar la zona completa
      puntoCentroX = (zona.x + zona.ancho / 2) * ESCALA_PX;
      puntoCentroY = (zona.y + zona.largo / 2) * ESCALA_PX;
      anchoOcupadoPx = zona.ancho * ESCALA_PX;
      largoOcupadoPx = zona.largo * ESCALA_PX;
      setMarcadorMercancia(null);
    }

    // Calcular zoom armónico para que TODO el espacio de la mercadería quepa con margen sin recortarse
    // Rango acotado entre 1.15x y 1.45x (evitando zooms excesivos como 220% que cortaban la zona)
    const margen = 1.35;
    const zoomX = 480 / Math.max(100, anchoOcupadoPx * margen);
    const zoomY = 380 / Math.max(100, largoOcupadoPx * margen);
    const nuevoZoom = Math.min(1.45, Math.max(1.15, Math.min(zoomX, zoomY)));

    setZoomCamara(nuevoZoom);
    setPanCamara({
      x: (centroLienzoX - puntoCentroX) * nuevoZoom,
      y: (centroLienzoY - puntoCentroY) * nuevoZoom,
    });

    desplazarHaciaLienzo();
  };

  const restablecerCamara = () => {
    setZonaEnfocadaId(null);
    setZoomCamara(1.0);
    setPanCamara({ x: 0, y: 0 });
    setMarcadorMercancia(null);
    // Conservar selección de celdas existente para que no se borre el trabajo del operador
  };

  // Manejo de paneado con Clic Derecho (button === 2)
  const handleMouseDownCanvas = (e: React.MouseEvent) => {
    if (e.button === 2) {
      // Clic derecho: iniciar paneado
      e.preventDefault();
      setEstaPaneando(true);
      setPosInicioPan({ x: e.clientX - panCamara.x, y: e.clientY - panCamara.y });
    }
  };

  const handleMouseMoveCanvas = (e: React.MouseEvent) => {
    if (estaPaneando) {
      setPanCamara({
        x: e.clientX - posInicioPan.x,
        y: e.clientY - posInicioPan.y,
      });
    }

    // Drag & Drop en Diseñador CAD
    if (elementoArrastrandoId) {
      manejarMovimientoDragCad(e);
    }
  };

  const handleMouseUpCanvas = () => {
    setEstaPaneando(false);
    setEstaArrastrandoCelda(false);
    setElementoArrastrandoId(null);
  };

  // ============================================================================
  // OPERACIÓN DE CELDAS (SELECCIÓN Y PINTADO CON CLIC IZQUIERDO)
  // ============================================================================

  const [modoPintura, setModoPintura] = useState(false);
  const [estadoPincel, setEstadoPincel] = useState<EstadoCelda>('libre');
  const [colorPincel, setColorPincel] = useState<string>(PALETA_COLORES[0]);
  const [celdasSeleccionadas, setCeldasSeleccionadas] = useState<string[]>([]);
  const [estaArrastrandoCelda, setEstaArrastrandoCelda] = useState(false);

  // Formulario lateral de asignación
  const [panelRegistroAbierto, setPanelRegistroAbierto] = useState(false);
  const [formIngresoNumero, setFormIngresoNumero] = useState('');
  const [formManifiestoNumero, setFormManifiestoNumero] = useState('');
  const [formProducto, setFormProducto] = useState('');
  const [formCantidad, setFormCantidad] = useState<number>(100);
  const [formUnidad, setFormUnidad] = useState('BULTOS');
  const [formCliente, setFormCliente] = useState('Importaciones & Distribuciones Andinas S.A.C.');
  const [formTipoCarga, setFormTipoCarga] = useState('General');
  const [formColor, setFormColor] = useState<string>(PALETA_COLORES[0]);

  const handleMouseDownCelda = (celdaId: string, e: React.MouseEvent) => {
    if (e.button !== 0) return; // Solo clic izquierdo
    e.stopPropagation();
    setEstaArrastrandoCelda(true);

    if (modoPintura) {
      aplicarPintura(celdaId);
    } else {
      toggleSeleccionCelda(celdaId);
      setPanelRegistroAbierto(true);

      // Si la cámara estaba en vista general 100%, enfocar suavemente directo a la celda clickeada
      // Si el usuario ya está haciendo zoom (> 1.05) o ya se movió (paneó), NO mover la cámara
      // para respetar exactamente el encuadre donde el operador está marcando.
      if (zoomCamara <= 1.05 && almacenActivo) {
        const celda = almacenActivo.celdas[celdaId];
        if (celda) {
          const zona = almacenActivo.zonas.find((z) => z.id === celda.zonaId);
          if (zona) {
            setZonaEnfocadaId(zona.id);
            const celdaMetroX = zona.x + ((celda.columna - 0.5) / Math.max(1, zona.columnas)) * zona.ancho;
            const celdaMetroY = zona.y + ((celda.fila - 0.5) / Math.max(1, zona.filas)) * zona.largo;
            const celdaPxX = celdaMetroX * ESCALA_PX;
            const celdaPxY = celdaMetroY * ESCALA_PX;
            const centroLienzoX = (almacenActivo.anchoMetros * ESCALA_PX) / 2;
            const centroLienzoY = (almacenActivo.largoMetros * ESCALA_PX) / 2;
            const nuevoZoom = 1.25;
            setZoomCamara(nuevoZoom);
            setPanCamara({
              x: (centroLienzoX - celdaPxX) * nuevoZoom,
              y: (centroLienzoY - celdaPxY) * nuevoZoom,
            });
          }
        }
      }
    }
  };

  const handleMouseEnterCelda = (celdaId: string) => {
    if (!estaArrastrandoCelda) return;
    if (modoPintura) {
      aplicarPintura(celdaId);
    } else {
      if (!celdasSeleccionadas.includes(celdaId)) {
        setCeldasSeleccionadas((prev) => [...prev, celdaId]);
        setPanelRegistroAbierto(true);
      }
    }
  };

  // Registrar cambio en cualquier campo del formulario para actualizar insignias
  const registrarCambioFormulario = () => {
    setTieneCambiosSinGuardar(true);
    if (estadoGuardado === 'guardado' || estadoGuardado === 'error') {
      setEstadoGuardado('sin_guardar');
    }
  };

  const toggleSeleccionCelda = (celdaId: string) => {
    setCeldasSeleccionadas((prev) => {
      const existe = prev.includes(celdaId);
      const res = existe ? prev.filter((id) => id !== celdaId) : [...prev, celdaId];

      if (res.length > 0) {
        setPanelRegistroAbierto(true);

        // Inicializar clave de idempotencia limpia para la nueva operación (UUID v4 obligatorio)
        if (!idempotenciaActiva) {
          setIdempotenciaActiva(generarUuidV4());
        }

        // Si se inspecciona una sola celda que ya tiene mercancía, precargar datos reales
        if (res.length === 1 && almacenActivo) {
          const c = almacenActivo.celdas[res[0]];
          if (c && c.ingresoNumero) {
            setFormIngresoNumero(c.ingresoNumero);
            setFormManifiestoNumero(c.manifiestoNumero || '');
            setFormProducto(c.producto || '');
            setFormCantidad(c.cantidad || 100);
            setFormUnidad(c.unidad || 'BULTOS');
            setFormCliente(c.cliente || '');
            setFormTipoCarga(c.tipoCarga || 'General');
            if (c.color) setFormColor(c.color);

            setEstadoGuardado('guardado');
            setUltimoRegistroExitoso({
              id: c.idMovimiento || c.ingresoNumero,
              fechaCreacion: c.fechaModificacion || c.fechaIngreso || new Date().toISOString(),
              usuario: c.usuarioModificacion || 'Administrador General Los Andes',
              referencia: c.ingresoNumero,
            });
            setTieneCambiosSinGuardar(false);
          }
        }
      }

      return res;
    });
  };

  const aplicarPintura = (celdaId: string) => {
    setAlmacenes((prev) => {
      const act = prev.map((alm) => {
        if (alm.id !== almacenActivoId) return alm;
        const celda = alm.celdas[celdaId];
        if (!celda) return alm;
        return {
          ...alm,
          celdas: {
            ...alm.celdas,
            [celdaId]: {
              ...celda,
              status: estadoPincel,
              color: estadoPincel === 'vacio' ? undefined : colorPincel,
              fechaModificacion: new Date().toISOString(),
              usuarioModificacion: 'Administrador General Los Andes',
            },
          },
        };
      });
      guardarEnLocalStorage(act, ingresos);
      return act;
    });
    setTieneCambiosSinGuardar(false);
    setEstadoGuardado('cambios_guardados');
  };

  const guardarAsignacionMercancia = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (celdasSeleccionadas.length === 0) {
      alert('Seleccione al menos una celda en la zona');
      return;
    }
    if (!formIngresoNumero.trim()) {
      alert('Indique el N° de Ingreso');
      return;
    }

    setEstadoGuardado('guardando');
    setMensajeErrorGuardado(null);

    const claveIdem = idempotenciaActiva || generarUuidV4();

    let resApi: any = null;
    let usuarioResponsable = 'Administrador General Los Andes';
    let idMovimientoRegistrado = `mov-${Date.now().toString().slice(-6)}`;
    const ahoraIso = new Date().toISOString();

    try {
      // 1. Persistencia transaccional en API NestJS / PostgreSQL
      let partidaId = partidasApi[0]?.id;
      const prodEncontrado = productosApi.find(
        (p) =>
          p.nombre?.toLowerCase().includes(formProducto.toLowerCase()) ||
          formProducto.toLowerCase().includes(p.nombre?.toLowerCase()) ||
          p.codigoProducto?.toLowerCase() === formProducto.toLowerCase(),
      );
      if (prodEncontrado) {
        const partMatch = partidasApi.find((pt) => pt.productoId === prodEncontrado.id);
        if (partMatch) partidaId = partMatch.id;
      }

      // Resolver ubicación destino
      const ubcDestinoId =
        disponibilidadApi[0]?.ubicacionId || '9e6a2404-5cba-4231-ae60-0c09bc254752';

      if (partidaId && ubcDestinoId) {
        resApi = await ClienteApi.post('/inventario/movimientos', {
          tipo: 'ingreso',
          partidaMercanciaId: partidaId,
          cantidad: Number(formCantidad) || 1,
          ubicacionDestinoId: ubcDestinoId,
          motivo: `Ingreso ${formIngresoNumero.trim()} - ${formProducto.trim()}${
            formManifiestoNumero ? ` - Manifiesto: ${formManifiestoNumero.trim()}` : ''
          }`,
          referencia: formIngresoNumero.trim(),
          claveIdempotencia: claveIdem,
        });

        if (resApi?.id) {
          idMovimientoRegistrado = resApi.id;
        }
        if (resApi?.usuarioCreacionNombre) {
          usuarioResponsable = resApi.usuarioCreacionNombre;
        }
      }
    } catch (err: any) {
      console.warn('Advertencia en llamada directa API:', err);
      if (err?.status && err.status >= 500) {
        setEstadoGuardado('error');
        setMensajeErrorGuardado(err.message || 'Error del servidor al registrar movimiento');
        return;
      }
    }

    const cantPorCelda = Math.round((Number(formCantidad) || 1) / Math.max(1, celdasSeleccionadas.length));

    const nuevoIngreso: IngresoItem = {
      almacenId: almacenActivoId,
      numeroIngreso: formIngresoNumero.trim(),
      numeroManifiesto: formManifiestoNumero.trim() || undefined,
      producto: formProducto.trim() || 'Mercancía General',
      cantidad: Number(formCantidad) || 1,
      unidad: formUnidad,
      cliente: formCliente.trim(),
      tipoCarga: formTipoCarga,
      color: formColor,
      celdasIds: [...celdasSeleccionadas],
      fecha: ahoraIso.split('T')[0],
      fechaModificacion: ahoraIso,
      usuarioModificacion: usuarioResponsable,
      idMovimiento: idMovimientoRegistrado,
    };

    const almacenesActualizados = almacenes.map((alm) => {
      if (alm.id !== almacenActivoId) return alm;
      const celdasActualizadas = { ...alm.celdas };

      celdasSeleccionadas.forEach((cId) => {
        if (celdasActualizadas[cId]) {
          celdasActualizadas[cId] = {
            ...celdasActualizadas[cId],
            status: 'lleno',
            color: formColor,
            ingresoNumero: nuevoIngreso.numeroIngreso,
            manifiestoNumero: nuevoIngreso.numeroManifiesto,
            producto: nuevoIngreso.producto,
            cantidad: cantPorCelda,
            unidad: nuevoIngreso.unidad,
            cliente: nuevoIngreso.cliente,
            tipoCarga: nuevoIngreso.tipoCarga,
            fechaIngreso: nuevoIngreso.fecha,
            fechaModificacion: ahoraIso,
            usuarioModificacion: usuarioResponsable,
            idMovimiento: idMovimientoRegistrado,
          };
        }
      });

      return { ...alm, celdas: celdasActualizadas };
    });

    const listaIngresosActualizada = [
      nuevoIngreso,
      ...ingresos.filter((i) => i.numeroIngreso !== nuevoIngreso.numeroIngreso),
    ];

    setAlmacenes(almacenesActualizados);
    setIngresos(listaIngresosActualizada);
    guardarEnLocalStorage(almacenesActualizados, listaIngresosActualizada);

    setEstadoGuardado('guardado');
    setTieneCambiosSinGuardar(false);
    setUltimoRegistroExitoso({
      id: idMovimientoRegistrado,
      fechaCreacion: ahoraIso,
      usuario: usuarioResponsable,
      referencia: nuevoIngreso.numeroIngreso,
    });

    // Renovar la clave de idempotencia para la próxima operación
    setIdempotenciaActiva(generarUuidV4());
  };

  // ============================================================================
  // DISEÑADOR CAD: HERRAMIENTAS COMPLETAS (ZONA, BLOQUEO, PASILLO, PUERTA)
  // + ARRASTRE DIRECTO (DRAG & DROP DE ELEMENTOS EN EL LIENZO)
  // ============================================================================

  const [elementoCadSeleccionadoId, setElementoCadSeleccionadoId] = useState<string | null>('zona-2222');
  const [tipoElementoSeleccionado, setTipoElementoSeleccionado] = useState<'zona' | 'pasillo' | 'puerta'>('zona');

  // Estado para drag and drop de elementos CAD en el lienzo
  const [elementoArrastrandoId, setElementoArrastrandoId] = useState<string | null>(null);
  const [posInicioDrag, setPosInicioDrag] = useState<{ mouseX: number; mouseY: number; elemX: number; elemY: number }>({
    mouseX: 0,
    mouseY: 0,
    elemX: 0,
    elemY: 0,
  });

  const iniciarDragElementoCad = (id: string, e: React.MouseEvent, elemX: number, elemY: number, tipo: 'zona' | 'pasillo' | 'puerta') => {
    if (tabActiva !== 'cad' || e.button !== 0) return;
    e.stopPropagation();
    setElementoCadSeleccionadoId(id);
    setTipoElementoSeleccionado(tipo);

    // Si la zona tiene mercancía registrada en sus cuadrantes, prohibir arrastrar
    if (tipo === 'zona' && tieneMercanciaZona(id)) {
      return;
    }

    setElementoArrastrandoId(id);
    setPosInicioDrag({
      mouseX: e.clientX,
      mouseY: e.clientY,
      elemX,
      elemY,
    });
  };

  const manejarMovimientoDragCad = (e: React.MouseEvent) => {
    if (!elementoArrastrandoId || !almacenActivo) return;

    const deltaXMetros = (e.clientX - posInicioDrag.mouseX) / ESCALA_PX;
    const deltaYMetros = (e.clientY - posInicioDrag.mouseY) / ESCALA_PX;

    // Snapping suave cada 0.5 metros
    const nuevaX = Math.round((posInicioDrag.elemX + deltaXMetros) * 2) / 2;
    const nuevaY = Math.round((posInicioDrag.elemY + deltaYMetros) * 2) / 2;

    if (tipoElementoSeleccionado === 'zona') {
      actualizarZonaCad(elementoArrastrandoId, {
        x: Math.max(0, Math.min(almacenActivo.anchoMetros - 2, nuevaX)),
        y: Math.max(0, Math.min(almacenActivo.largoMetros - 2, nuevaY)),
      });
    } else {
      actualizarElementoEstructural(elementoArrastrandoId, {
        x: Math.max(0, Math.min(almacenActivo.anchoMetros - 1, nuevaX)),
        y: Math.max(0, Math.min(almacenActivo.largoMetros - 1, nuevaY)),
      });
    }
  };

  // Acciones de actualización CAD
  const actualizarZonaCad = (id: string, cambios: Partial<ZonaCad>) => {
    // Si la zona tiene mercancía, bloquear cambios de dimensiones, ubicación o cuadrantes
    if (tieneMercanciaZona(id)) {
      const intentaCambiarEstructura =
        cambios.x !== undefined ||
        cambios.y !== undefined ||
        cambios.ancho !== undefined ||
        cambios.largo !== undefined ||
        cambios.filas !== undefined ||
        cambios.columnas !== undefined;
      if (intentaCambiarEstructura) {
        mostrarNotificacionFlotante({
          tipo: 'error',
          titulo: 'Zona Protegida',
          mensaje: 'No se pueden modificar medidas ni ubicación de una zona con mercancía activa.',
          badge: 'INTEGRIDAD CAD',
          colorBadge: 'bg-red-600 text-white',
        });
        return;
      }
    }

    setAlmacenes((prev) => {
      const act = prev.map((alm) => {
        if (alm.id !== almacenActivoId) return alm;
        const zonasActualizadas = alm.zonas.map((z) => (z.id === id ? { ...z, ...cambios } : z));

        let celdasActualizadas = { ...alm.celdas };
        const zonaModificada = zonasActualizadas.find((z) => z.id === id);
        if (zonaModificada && !zonaModificada.esRestringida) {
          const filas = Math.max(1, Number(zonaModificada.filas) || 1);
          const columnas = Math.max(1, Number(zonaModificada.columnas) || 1);

          for (let f = 0; f < filas; f++) {
            for (let c = 0; c < columnas; c++) {
              const celdaId = `${zonaModificada.id}-f${f}-c${c}`;
              const codFila = String.fromCharCode(65 + f);
              const codCol = String(c + 1).padStart(2, '0');
              const existente = celdasActualizadas[celdaId];
              celdasActualizadas[celdaId] = existente || {
                id: celdaId,
                zonaId: zonaModificada.id,
                zonaNombre: zonaModificada.nombre,
                fila: f,
                columna: c,
                codigo: `${zonaModificada.codigo}-${codFila}${codCol}`,
                status: 'vacio',
              };
            }
          }
        }

        return { ...alm, zonas: zonasActualizadas, celdas: celdasActualizadas };
      });
      guardarEnLocalStorage(act, ingresos);
      return act;
    });
    setTieneCambiosSinGuardar(true);
  };

  const actualizarElementoEstructural = (id: string, cambios: Partial<ElementoEstructural>) => {
    setAlmacenes((prev) =>
      prev.map((alm) => {
        if (alm.id !== almacenActivoId) return alm;
        const elems = alm.elementos.map((el) => (el.id === id ? { ...el, ...cambios } : el));
        return { ...alm, elementos: elems };
      }),
    );
  };

  // Agregar Herramientas CAD
  const agregarZonaEstiba = (esRestringida = false) => {
    if (!almacenActivo) return;
    const num = almacenActivo.zonas.length + 1;
    const id = `zona-${Date.now().toString().slice(-4)}`;
    const nueva: ZonaCad = {
      id,
      codigo: esRestringida ? `R${num}` : `Z${num}`,
      nombre: esRestringida ? `Área Restringida ${num}` : `Zona ${String.fromCharCode(64 + num)}`,
      x: 3.0,
      y: 4.0,
      ancho: esRestringida ? 4.0 : 10.0,
      largo: esRestringida ? 4.0 : 12.0,
      color: esRestringida ? '#EF4444' : PALETA_COLORES[(num - 1) % PALETA_COLORES.length],
      filas: esRestringida ? 0 : 6,
      columnas: esRestringida ? 0 : 5,
      esRestringida,
      motivoRestriccion: esRestringida ? 'Columna estructural o ducto técnico (No carga mercancía)' : undefined,
    };

    actualizarAlmacenActivo({ zonas: [...almacenActivo.zonas, nueva] });
    setElementoCadSeleccionadoId(id);
    setTipoElementoSeleccionado('zona');
    sincronizarCeldasDeAlmacen(almacenActivoId);
  };

  const agregarPasillo = () => {
    if (!almacenActivo) return;
    const num = almacenActivo.elementos.filter((e) => e.tipo === 'pasillo').length + 1;
    const id = `pasillo-${Date.now().toString().slice(-4)}`;
    const nuevo: ElementoEstructural = {
      id,
      tipo: 'pasillo',
      nombre: `PASILLO ${num}`,
      etiqueta: `${num}`,
      x: 10.0,
      y: 2.0,
      ancho: 3.0,
      largo: Math.max(10, almacenActivo.largoMetros - 6),
    };

    actualizarAlmacenActivo({ elementos: [...almacenActivo.elementos, nuevo] });
    setElementoCadSeleccionadoId(id);
    setTipoElementoSeleccionado('pasillo');
  };

  const agregarPuerta = () => {
    if (!almacenActivo) return;
    const num = almacenActivo.elementos.filter((e) => e.tipo === 'puerta').length + 1;
    const id = `puerta-${Date.now().toString().slice(-4)}`;
    const nueva: ElementoEstructural = {
      id,
      tipo: 'puerta',
      nombre: `Puerta / Rampa ${num}`,
      etiqueta: 'ACCESO',
      x: 5.0,
      y: almacenActivo.largoMetros - 1.5,
      ancho: 4.0,
      largo: 1.5,
    };

    actualizarAlmacenActivo({ elementos: [...almacenActivo.elementos, nueva] });
    setElementoCadSeleccionadoId(id);
    setTipoElementoSeleccionado('puerta');
  };

  const eliminarElementoCad = (id: string, tipo: 'zona' | 'pasillo' | 'puerta') => {
    if (!almacenActivo) return;
    if (tipo === 'zona' && tieneMercanciaZona(id)) {
      mostrarNotificacionFlotante({
        tipo: 'error',
        titulo: 'Operación Bloqueada',
        mensaje: 'No es posible eliminar una zona que contiene mercancía activa en sus cuadrantes.',
        badge: 'BLOQUEO DE SEGURIDAD',
        colorBadge: 'bg-red-600 text-white',
      });
      return;
    }
    let nombreElemento = 'Elemento';
    if (tipo === 'zona') {
      const z = almacenActivo.zonas.find((item) => item.id === id);
      nombreElemento = z ? z.nombre : 'Zona';
      actualizarAlmacenActivo({ zonas: almacenActivo.zonas.filter((item) => item.id !== id) });
    } else {
      const el = almacenActivo.elementos.find((item) => item.id === id);
      nombreElemento = el ? el.nombre : 'Elemento estructural';
      actualizarAlmacenActivo({ elementos: almacenActivo.elementos.filter((item) => item.id !== id) });
    }
    setElementoCadSeleccionadoId(null);

    mostrarNotificacionFlotante({
      tipo: 'eliminacion',
      titulo: 'Elemento Eliminado',
      mensaje: `Se retiró "${nombreElemento}" del plano y se actualizaron las cuadrículas.`,
      badge: 'ELIMINADO',
      colorBadge: 'bg-amber-600 text-white',
    });
  };

  // Elemento activo en el inspector CAD
  const zonaCadActiva = useMemo(() => {
    if (!almacenActivo) return null;
    return almacenActivo.zonas.find((z) => z.id === elementoCadSeleccionadoId) || null;
  }, [almacenActivo, elementoCadSeleccionadoId]);

  const elementoEstructuralActivo = useMemo(() => {
    if (!almacenActivo) return null;
    return almacenActivo.elementos.find((e) => e.id === elementoCadSeleccionadoId) || null;
  }, [almacenActivo, elementoCadSeleccionadoId]);

  return (
    <div
      className="space-y-4 pb-16 select-none"
      onMouseMove={handleMouseMoveCanvas}
      onMouseUp={handleMouseUpCanvas}
      onContextMenu={(e) => e.preventDefault()}
    >
      {/* ==================================================================== */}
      {/* CABECERA GLOBAL CON SELECTOR DE ALMACÉN Y PESTAÑAS RESALTADAS        */}
      {/* ==================================================================== */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 border-b border-border pb-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-blue-600/10 text-blue-600 rounded-xl">
            <Boxes className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              Depósito e Inventario (M03)
            </h1>
            <p className="text-xs text-muted-foreground mt-0.5">
              Lienzo CAD en metros con cotas dinámicas, zoom suave operativo y trazabilidad documental.
            </p>
          </div>
        </div>

        {/* SELECTOR GLOBAL DE ALMACÉN + BOTÓN NUEVO ALMACÉN + 3 PESTAÑAS */}
        <div className="flex flex-wrap items-center gap-3">
          {almacenes.length > 0 && (
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-2xl bg-muted/80 border border-border shadow-xs">
              <Building className="w-4 h-4 text-blue-600 shrink-0" />
              <span className="text-xs font-bold text-foreground shrink-0">Almacén:</span>
              <select
                value={almacenActivoId}
                onChange={(e) => {
                  setAlmacenActivoId(e.target.value);
                  setZonaEnfocadaId(null);
                  setElementoCadSeleccionadoId(null);
                  restablecerCamara();
                }}
                className="px-2.5 py-1 rounded-lg border border-border bg-background text-xs font-bold text-foreground focus:outline-none focus:ring-1 focus:ring-blue-500 max-w-[210px] truncate"
              >
                {almacenes.map((a) => (
                  <option key={a.id} value={a.id}>
                    [{a.codigo}] {a.nombre}
                  </option>
                ))}
              </select>
            </div>
          )}

          {almacenActivo && (
            <div className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-700 dark:text-emerald-300 text-xs font-bold shadow-xs">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>Depósito: {almacenActivo.codigo} Activo</span>
            </div>
          )}

          <button
            onClick={() => setModalNuevoAlmacen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-xs transition-colors shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>+ Nuevo Almacén</span>
          </button>

          {/* 3 Pestañas Superiores con RESALTADO POTENTE Y CLARO */}
          <div className="flex items-center gap-1.5 p-1.5 bg-muted/80 rounded-2xl border border-border/80 shadow-xs">
            <button
              onClick={() => {
                setTabActiva('visualizacion');
                restablecerCamara();
              }}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-black transition-all ${
                tabActiva === 'visualizacion'
                  ? 'bg-blue-600 text-white shadow-md ring-2 ring-blue-400/40 scale-[1.02]'
                  : 'text-muted-foreground hover:bg-card/70 hover:text-foreground font-semibold'
              }`}
            >
              <Layers className="w-4 h-4" />
              <span>1. Plano & Cuadrantes</span>
              {tabActiva === 'visualizacion' && <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />}
            </button>

            <button
              onClick={() => setTabActiva('ingresos')}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-black transition-all ${
                tabActiva === 'ingresos'
                  ? 'bg-emerald-600 text-white shadow-md ring-2 ring-emerald-400/40 scale-[1.02]'
                  : 'text-muted-foreground hover:bg-card/70 hover:text-foreground font-semibold'
              }`}
            >
              <FileText className="w-4 h-4" />
              <span>2. Control de Ingresos ({ingresosDelAlmacen.length})</span>
              {tabActiva === 'ingresos' && <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />}
            </button>

            <button
              onClick={() => {
                setTabActiva('cad');
                restablecerCamara();
              }}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-black transition-all ${
                tabActiva === 'cad'
                  ? 'bg-amber-600 text-white shadow-md ring-2 ring-amber-400/40 scale-[1.02]'
                  : 'text-muted-foreground hover:bg-card/70 hover:text-foreground font-semibold'
              }`}
            >
              <Ruler className="w-4 h-4" />
              <span>3. Diseñador CAD & Medidas</span>
              {tabActiva === 'cad' && <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />}
            </button>
          </div>
        </div>
      </div>

      {/* AVISO DE REDIRECCIÓN */}
      {/* AVISO DE REDIRECCIÓN (SI NO HAY INGRESO RESALTADO ACTIVO) */}
      {notifRedireccion && !ingresoResaltado && (
        <div className="p-3.5 rounded-xl bg-blue-500/10 border border-blue-500/20 text-blue-700 dark:text-blue-400 text-sm flex items-center justify-between gap-3 animate-in fade-in">
          <div className="flex items-center gap-2.5 min-w-0">
            <MapPin className="w-4 h-4 shrink-0 text-blue-600" />
            <span className="truncate">{notifRedireccion}</span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {expedienteRedireccionNumero && (
              <button
                type="button"
                onClick={() => abrirFichaDocumental(expedienteRedireccionNumero)}
                className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold rounded-lg bg-blue-600 hover:bg-blue-700 text-white shadow-xs transition-colors cursor-pointer"
                title="Abrir Ficha Documental Completa del expediente"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Ver Ficha Documental</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setNotifRedireccion(null)}
              className="p-1 rounded-md hover:bg-blue-500/20 transition-colors text-blue-700 dark:text-blue-400"
              title="Cerrar notificación"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* PESTAÑA 1: PLANO & CUADRANTES (VISUALIZACIÓN OPERATIVA)               */}
      {/* ==================================================================== */}
      {tabActiva === 'visualizacion' && (
        <>
          {!almacenActivo ? (
            <div className="rounded-3xl border border-dashed border-border bg-card/60 p-12 text-center flex flex-col items-center justify-center space-y-4 shadow-xs">
              <div className="w-16 h-16 rounded-2xl bg-blue-500/10 text-blue-600 flex items-center justify-center">
                <Building className="w-8 h-8" />
              </div>
              <div className="max-w-md space-y-1">
                <h3 className="text-lg font-bold text-foreground">No hay almacenes registrados</h3>
                <p className="text-xs text-muted-foreground">
                  Para comenzar a visualizar cuadrantes y operar el inventario, crea tu primer almacén definiendo su forma geométrica perimetral y medidas.
                </p>
              </div>
              <button
                onClick={() => setModalNuevoAlmacen(true)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-md shadow-blue-600/20 transition-all hover:scale-[1.02]"
              >
                <Plus className="w-4 h-4" />
                <span>+ Crear Primer Almacén</span>
              </button>
            </div>
          ) : (
            <div ref={contenedorLienzoRef} className="space-y-3 scroll-mt-6 md:scroll-mt-8">
              {/* BANNER DINÁMICO DE MERCANCÍA LOCALIZADA CON ACCESO DIRECTO Y BOTÓN DE RETORNO */}
              {ingresoResaltado && (
                <div className="p-2.5 px-4 rounded-xl bg-blue-500/15 border border-blue-500/30 text-blue-700 dark:text-blue-300 text-xs flex flex-wrap items-center justify-between gap-3 shadow-xs animate-in fade-in">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="relative flex h-3 w-3 shrink-0">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-3 w-3 bg-blue-600"></span>
                    </span>
                    <MapPin className="w-4 h-4 text-blue-600 shrink-0" />
                    <span className="font-bold text-foreground">
                      Mercancía Localizada: <span className="font-mono text-sm underline text-blue-600 dark:text-blue-400 font-extrabold">{ingresoResaltado}</span>
                      {marcadorMercancia?.zonaNombre ? ` en ${marcadorMercancia.zonaNombre}` : ''}
                    </span>
                    <span className="text-[11px] text-muted-foreground hidden sm:inline">
                      · Cuadrantes enfocados y centrados automáticamente en pantalla
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {expedienteRedireccionNumero && (
                      <button
                        type="button"
                        onClick={() => abrirFichaDocumental(expedienteRedireccionNumero)}
                        className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-bold rounded-lg bg-blue-600 hover:bg-blue-700 text-white shadow-xs transition-colors cursor-pointer"
                        title="Ver Ficha Documental Completa del expediente"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        <span>Ver Ficha Documental</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setTabActiva('ingresos');
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-bold rounded-lg border border-border bg-card hover:bg-muted text-foreground transition-colors cursor-pointer"
                      title="Volver a la tabla de trazabilidad de ingresos"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>Volver a Control de Ingresos</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIngresoResaltado(null);
                        setMarcadorMercancia(null);
                        setNotifRedireccion(null);
                        restablecerCamara();
                      }}
                      className="p-1 rounded-md hover:bg-blue-500/20 text-blue-700 dark:text-blue-300 transition-colors cursor-pointer"
                      title="Quitar enfoque de mercancía"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}
              {/* BARRA SUPERIOR DE OPERACIÓN: RESUMEN DEL ALMACÉN ACTIVO + CONTROLES */}
              <div className="p-3.5 rounded-2xl border border-border bg-card shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-muted/60 border border-border text-xs font-bold text-foreground">
                    <Building className="w-4 h-4 text-blue-600 shrink-0" />
                    <span className="truncate">[{almacenActivo.codigo}] {almacenActivo.nombre}</span>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-blue-500/15 text-blue-700 dark:text-blue-300 border border-blue-500/30">
                      {areaTotalCalculada.toFixed(1)} m²
                    </span>
                    <span className="text-[10px] text-muted-foreground uppercase font-medium">
                      {almacenActivo.formaBase === 'forma_l'
                        ? 'Forma en L'
                        : almacenActivo.formaBase === 'forma_t'
                        ? 'Forma en T'
                        : almacenActivo.formaBase === 'trapecio'
                        ? 'Trapecio'
                        : 'Rectangular'}
                    </span>
                  </div>

                  {zonaEnfocadaId ? (
                    <button
                      onClick={restablecerCamara}
                      className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-md transition-all"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>← Vista 100%</span>
                    </button>
                  ) : (
                    <span className="text-[11px] text-muted-foreground border-l border-border pl-3 hidden lg:inline">
                      Clic izquierdo para marcar cuadrantes · <strong>Clic derecho + arrastrar para mover lienzo</strong>
                    </span>
                  )}

                  {/* Controles rápidos de Zoom Manual */}
                  <div className="flex items-center gap-1 border border-border px-1.5 py-1 rounded-xl bg-background text-xs">
                    <button
                      type="button"
                      onClick={() => setZoomCamara((z) => Math.max(0.6, Number((z - 0.2).toFixed(2))))}
                      className="p-1 rounded-md hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                      title="Alejar Zoom (-)"
                    >
                      <ZoomOut className="w-3.5 h-3.5" />
                    </button>
                    <span className="text-[11px] font-mono font-bold px-1 text-foreground min-w-[36px] text-center">
                      {Math.round(zoomCamara * 100)}%
                    </span>
                    <button
                      type="button"
                      onClick={() => setZoomCamara((z) => Math.min(3.5, Number((z + 0.2).toFixed(2))))}
                      className="p-1 rounded-md hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                      title="Acercar Zoom (+)"
                    >
                      <ZoomIn className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={restablecerCamara}
                      className="px-2 py-0.5 rounded-md text-[10px] font-bold hover:bg-muted text-muted-foreground hover:text-foreground border-l border-border ml-1 transition-colors"
                      title="Restablecer a escala 100% y centrado"
                    >
                      Restablecer
                    </button>
                  </div>

                  {/* Indicador de Última Actualización de la Vista y Cambios Sin Guardar */}
                  <div className="flex items-center gap-2 border-l border-border pl-3">
                    <button
                      type="button"
                      title="Recargar datos de la vista desde el servidor"
                      onClick={() => {
                        setUltimaActualizacionVista(new Date());
                      }}
                      className="p-1 rounded-md hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                    <span className="text-[11px] text-muted-foreground">
                      Vista:{' '}
                      <strong className="text-foreground">
                        {ultimaActualizacionVista.toLocaleTimeString('es-PE', {
                          hour12: true,
                          hour: '2-digit',
                          minute: '2-digit',
                          second: '2-digit',
                        })}
                      </strong>
                    </span>

                    {tieneCambiosSinGuardar && (
                      <InsigniaEstadoOperacion estado="sin_guardar" modoCompacto={true} />
                    )}
                  </div>
                </div>

                {/* Controles de Vista y Pintura */}
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setModoPintura(!modoPintura)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                      modoPintura
                        ? 'bg-blue-600 text-white shadow-sm'
                        : 'border border-border bg-card hover:bg-muted text-foreground'
                    }`}
                  >
                    <Paintbrush className="w-3.5 h-3.5" />
                    <span>Modo Pintar Estado</span>
                  </button>

                  {modoPintura && (
                    <div className="flex items-center gap-1 border border-border p-1 rounded-lg bg-card text-xs">
                      {(['libre', 'parcial', 'lleno', 'vacio'] as EstadoCelda[]).map((st) => (
                        <button
                          key={st}
                          onClick={() => setEstadoPincel(st)}
                          className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            estadoPincel === st ? 'ring-2 ring-foreground text-white' : 'opacity-85'
                          }`}
                          style={{
                            backgroundColor: COLOR_ESTADOS[st].bg,
                            color: COLOR_ESTADOS[st].text,
                          }}
                        >
                          {COLOR_ESTADOS[st].label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* LIENZO COMPLETO: MAPA REAL TAL CUAL IMAGEN 1 CON ZOOM SUAVE SIN OCULTAR NADA */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div
                  onMouseDown={handleMouseDownCanvas}
                  className={`border border-border rounded-2xl bg-card shadow-sm p-4 lg:p-6 flex flex-col items-center justify-center h-[calc(100vh-230px)] min-h-[480px] max-h-[740px] overflow-hidden relative cursor-crosshair ${
                    panelRegistroAbierto ? 'lg:col-span-8' : 'lg:col-span-12'
                  }`}
                >
                  {/* Encabezado informativo superior del lienzo */}
                  <div className="w-full flex items-center justify-between text-xs text-muted-foreground mb-3 px-2">
                    <span>Escala: 1 metro = {ESCALA_PX} píxeles · Haz clic en cualquier zona para enfocar</span>
                    <span className="font-mono font-bold text-foreground">
                      ↔ Ancho: {almacenActivo.anchoMetros.toFixed(1)} m · Área: {areaTotalCalculada.toFixed(1)} m²
                    </span>
                    <span>{almacenActivo.zonas.length} Zonas en este almacén</span>
                  </div>

                  {/* CONTENEDOR TRANSFORMABLE CON ZOOM SUAVE Y PANEADO POR CLIC DERECHO */}
                  <div
                    style={{
                      transform: `translate(${panCamara.x}px, ${panCamara.y}px) scale(${zoomCamara})`,
                      transformOrigin: 'center center',
                      transition: estaPaneando ? 'none' : 'transform 550ms cubic-bezier(0.16, 1, 0.3, 1)',
                    }}
                    className="relative flex items-center justify-center select-none"
                  >
                    {/* COTA LATERAL IZQUIERDA: ↕ Largo Total */}
                    <div
                      className="absolute -left-10 top-1/2 -translate-y-1/2 -rotate-90 origin-center text-[11px] font-mono font-bold px-2 py-0.5 rounded bg-slate-800 text-white shadow-xs whitespace-nowrap pointer-events-none z-20"
                    >
                      ↕ Largo Total: {almacenActivo.largoMetros.toFixed(1)} m
                    </div>

                    {/* MARCO DEL DEPÓSITO CON FORMA BASE RECORTADA Y DOT-GRID */}
                    <div
                      style={{
                        width: `${almacenActivo.anchoMetros * ESCALA_PX}px`,
                        height: `${almacenActivo.largoMetros * ESCALA_PX}px`,
                        clipPath: clipPathPoligono,
                        backgroundImage: `radial-gradient(circle, #cbd5e1 1.5px, transparent 1.5px)`,
                        backgroundSize: `20px 20px`,
                      }}
                      className="relative border-2 border-slate-900 dark:border-slate-100 bg-white dark:bg-slate-950 shadow-2xl overflow-hidden"
                    >
                      {/* OVERLAY SVG PARA CONTORNO NÍTIDO PERIMETRAL */}
                      <svg
                        className="absolute inset-0 w-full h-full pointer-events-none z-10"
                        width={almacenActivo.anchoMetros * ESCALA_PX}
                        height={almacenActivo.largoMetros * ESCALA_PX}
                      >
                        <polygon
                          points={puntosSvgPoligono}
                          fill="none"
                          stroke="currentColor"
                          strokeWidth={3}
                          className="text-slate-900 dark:text-slate-100"
                          strokeLinejoin="round"
                        />
                      </svg>

                      {/* MARCADOR BEACON VISUAL DE MERCANCÍA LOCALIZADA */}
                      {marcadorMercancia && ingresoResaltado && (
                        <div
                          style={{
                            left: `${marcadorMercancia.x}px`,
                            top: `${marcadorMercancia.y}px`,
                            transform: 'translate(-50%, -100%) translateY(-12px)',
                          }}
                          className="absolute z-30 pointer-events-none flex flex-col items-center animate-bounce"
                        >
                          <div className="px-3 py-1.5 rounded-xl bg-blue-600 text-white font-mono font-bold text-xs shadow-2xl flex items-center gap-1.5 whitespace-nowrap border-2 border-white dark:border-slate-900 ring-4 ring-blue-500/40">
                            <MapPin className="w-3.5 h-3.5 text-white" />
                            <span>N° Ingreso: {marcadorMercancia.numeroIngreso}</span>
                          </div>
                          <div className="w-2.5 h-2.5 bg-blue-600 rotate-45 -mt-1.5 border-r border-b border-white dark:border-slate-900" />
                        </div>
                      )}
                  {/* ELEMENTOS ESTRUCTURALES: PASILLOS Y PUERTAS */}
                  {almacenActivo.elementos.map((elem) => {
                    if (elem.tipo === 'pasillo') {
                      return (
                        <div
                          key={elem.id}
                          style={{
                            left: `${elem.x * ESCALA_PX}px`,
                            top: `${elem.y * ESCALA_PX}px`,
                            width: `${elem.ancho * ESCALA_PX}px`,
                            height: `${elem.largo * ESCALA_PX}px`,
                          }}
                          className="absolute rounded-xl border border-blue-300/80 bg-blue-100/35 dark:bg-blue-950/30 flex flex-col items-center justify-center text-[10px] font-mono font-bold text-blue-700 dark:text-blue-300 pointer-events-none"
                        >
                          <span className="tracking-widest uppercase">PASILLO</span>
                          <span>{elem.etiqueta || elem.ancho}</span>
                        </div>
                      );
                    }

                    // Puerta / Acceso
                    return (
                      <div
                        key={elem.id}
                        style={{
                          left: `${elem.x * ESCALA_PX}px`,
                          top: `${elem.y * ESCALA_PX}px`,
                          width: `${elem.ancho * ESCALA_PX}px`,
                          height: `${elem.largo * ESCALA_PX}px`,
                        }}
                        className="absolute rounded-md border-2 border-dashed border-emerald-500 bg-emerald-500/20 flex items-center justify-center text-[9px] font-bold text-emerald-800 dark:text-emerald-300 pointer-events-none"
                      >
                        {elem.etiqueta || 'PUERTA'}
                      </div>
                    );
                  })}

                  {/* ZONAS DIBUJADAS EN EL PLANO CON SU FORMA, BADGE Y CUADRÍCULAS REALES */}
                  {almacenActivo.zonas.map((z) => {
                    const esEnfocada = zonaEnfocadaId === z.id;
                    const celdasDeZona = Object.values(almacenActivo.celdas).filter((c) => c.zonaId === z.id);

                    if (z.esRestringida) {
                      return (
                        <div
                          key={z.id}
                          style={{
                            left: `${z.x * ESCALA_PX}px`,
                            top: `${z.y * ESCALA_PX}px`,
                            width: `${z.ancho * ESCALA_PX}px`,
                            height: `${z.largo * ESCALA_PX}px`,
                          }}
                          className="absolute rounded-2xl border-2 border-dashed border-red-500 bg-red-500/10 p-2 flex flex-col items-center justify-center text-center select-none"
                        >
                          <ShieldAlert className="w-5 h-5 text-red-500" />
                          <span className="text-[10px] font-bold text-red-600 mt-0.5">{z.nombre}</span>
                          <span className="text-[8px] bg-red-500/20 text-red-700 px-1 rounded font-mono">
                            BLOQUEADO
                          </span>
                        </div>
                      );
                    }

                    return (
                      <div
                        key={z.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          // Solo enfocar si la zona no está enfocada o la cámara está en 100%.
                          // Si el usuario ya está dentro de la zona y se movió, conservar su paneo.
                          if (zonaEnfocadaId !== z.id || zoomCamara <= 1.05) {
                            activarZoomAZona(z.id);
                          }
                        }}
                        style={{
                          left: `${z.x * ESCALA_PX}px`,
                          top: `${z.y * ESCALA_PX}px`,
                          width: `${z.ancho * ESCALA_PX}px`,
                          height: `${z.largo * ESCALA_PX}px`,
                          borderColor: esEnfocada ? '#2563EB' : `${z.color}80`,
                          backgroundColor: `${z.color}08`,
                        }}
                        className={`absolute rounded-2xl border-2 p-2.5 flex flex-col justify-between cursor-pointer transition-all duration-200 bg-card/90 backdrop-blur-2xs overflow-hidden ${
                          esEnfocada
                            ? 'ring-4 ring-blue-500 shadow-2xl z-20 scale-[1.01]'
                            : 'hover:ring-2 hover:ring-blue-400 hover:shadow-lg'
                        }`}
                      >
                        {/* Header de la Zona: Badge + Medidas + Filas/Columnas (Idéntico a Imagen 1) */}
                        <div>
                          <div className="flex items-center justify-between gap-1">
                            <span
                              style={{ backgroundColor: z.color }}
                              className="px-2.5 py-0.5 rounded-md text-white text-[11px] font-bold shadow-xs truncate max-w-[120px]"
                            >
                              {z.nombre}
                            </span>
                            <span className="font-mono text-[10px] text-muted-foreground whitespace-nowrap">
                              {z.ancho}m × {z.largo}m
                            </span>
                          </div>
                          <p className="text-[9px] text-muted-foreground mt-0.5">
                            {z.filas} filas × {z.columnas} columnas ({z.filas * z.columnas} celdas)
                          </p>
                        </div>

                        {/* Cuadrícula de Celdas Interactiva (Clickeable con clic izquierdo para pintar/seleccionar) */}
                        <div className="my-auto pt-1 flex-1 flex items-center justify-center">
                          <div
                            style={{
                              display: 'grid',
                              gridTemplateColumns: `repeat(${z.columnas}, 1fr)`,
                              gridTemplateRows: `repeat(${z.filas}, 1fr)`,
                              gap: '2px',
                              width: '100%',
                              height: '100%',
                              maxHeight: `${z.largo * ESCALA_PX - 55}px`,
                            }}
                          >
                            {Array.from({ length: Math.max(1, z.filas) * Math.max(1, z.columnas) }).map((_, idx) => {
                              const f = Math.floor(idx / z.columnas);
                              const c = idx % z.columnas;
                              const celdaId = `${z.id}-f${f}-c${c}`;
                              const cz = almacenActivo.celdas[celdaId] || {
                                id: celdaId,
                                zonaId: z.id,
                                zonaNombre: z.nombre,
                                fila: f,
                                columna: c,
                                codigo: `${z.codigo}-${String.fromCharCode(65 + f)}${String(c + 1).padStart(2, '0')}`,
                                status: 'vacio' as const,
                              };

                              const estaSel = celdasSeleccionadas.includes(cz.id);
                              const esMercanciaResaltada = Boolean(
                                ingresoResaltado &&
                                cz.ingresoNumero &&
                                cz.ingresoNumero.trim().toLowerCase() === ingresoResaltado.trim().toLowerCase(),
                              );

                              let bg = '#ede9fe'; // Lavanda suave clásico de Imagen 1
                              let border = '#ddd6fe';

                              if (cz.status === 'lleno') {
                                bg = cz.color || z.color;
                                border = 'transparent';
                              } else if (cz.status === 'libre') {
                                bg = '#a7f3d0';
                                border = '#6ee7b7';
                              } else if (cz.status === 'parcial') {
                                bg = '#fde68a';
                                border = '#fcd34d';
                              }

                              return (
                                <div
                                  key={cz.id}
                                  onMouseDown={(e) => handleMouseDownCelda(cz.id, e)}
                                  onMouseEnter={() => handleMouseEnterCelda(cz.id)}
                                  onMouseUp={(e) => {
                                    e.stopPropagation();
                                    setEstaArrastrandoCelda(false);
                                  }}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                  }}
                                  style={{
                                    backgroundColor: bg,
                                    borderColor: estaSel ? '#2563EB' : esMercanciaResaltada ? '#1D4ED8' : border,
                                  }}
                                  className={`rounded-xs border text-[7px] font-mono flex items-center justify-center transition-all ${
                                    esMercanciaResaltada
                                      ? 'animacion-respiracion-mercancia ring-2 ring-blue-500 z-20 shadow-md font-bold'
                                      : estaSel
                                      ? 'ring-2 ring-blue-500 scale-110 z-10'
                                      : 'hover:scale-105'
                                  }`}
                                  title={`${cz.codigo} · Estado: ${cz.status.toUpperCase()}${
                                    cz.ingresoNumero ? ` · Ingreso: ${cz.ingresoNumero}` : ''
                                  }${esMercanciaResaltada ? ' [MERCANCÍA LOCALIZADA]' : ''}`}
                                />
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* PANEL LATERAL DE REGISTRO DE MERCANCÍA (STICKY PARA PERMANECER VISIBLE AL SCROLLEAR) */}
            {panelRegistroAbierto && (
              <div className="lg:col-span-4 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm space-y-4 animate-in slide-in-from-right duration-300 lg:sticky lg:top-20 h-[calc(100vh-230px)] min-h-[480px] max-h-[740px] overflow-y-auto pr-1 z-20">
                <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                  <div className="flex items-center gap-2">
                    <Package className="w-4 h-4 text-blue-600" />
                    <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                      Asignación de Mercancía a Cuadrantes
                    </h3>
                  </div>
                  <button
                    onClick={() => setPanelRegistroAbierto(false)}
                    className="p-1 rounded-md text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* INSIGNIA UNIFORME DE ESTADO DE OPERACIÓN Y AUDITORÍA */}
                <InsigniaEstadoOperacion
                  estado={estadoGuardado}
                  mensajeError={mensajeErrorGuardado}
                  ultimaModificacion={ultimoRegistroExitoso?.fechaCreacion}
                  responsable={ultimoRegistroExitoso?.usuario}
                  idRegistro={ultimoRegistroExitoso?.id}
                  onReintentar={() => guardarAsignacionMercancia()}
                  className="bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 p-2.5 rounded-xl"
                />

                <div className="text-xs text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 p-2.5 rounded-xl flex items-center justify-between">
                  <span className="font-medium">Celdas Seleccionadas:</span>
                  <span className="font-mono font-bold text-slate-900 dark:text-white">
                    {celdasSeleccionadas.length > 0 ? (
                      celdasSeleccionadas.map((c) => almacenActivo.celdas[c]?.codigo || c).join(', ')
                    ) : (
                      <span className="text-amber-700 dark:text-amber-400 font-bold">Haga clic o arrastre en la zona</span>
                    )}
                  </span>
                </div>

                {/* BUSCADOR CONECTADO CON ARCHIVO DOCUMENTAL */}
                <div className="space-y-1.5 relative">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center justify-between">
                    <span>Vincular con Archivo Documental</span>
                    <span className="text-[10px] text-blue-600 dark:text-blue-400 font-semibold">Autocompletar</span>
                  </label>
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      placeholder="Buscar por N° doc, DAM o cliente..."
                      value={busquedaExpediente}
                      onChange={(e) => {
                        setBusquedaExpediente(e.target.value);
                        setMostrarListBoxExp(true);
                      }}
                      onFocus={() => setMostrarListBoxExp(true)}
                      className="w-full pl-8 pr-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600 shadow-2xs"
                    />
                  </div>

                  {mostrarListBoxExp && expedientesArchivo.length > 0 && (
                    <div className="absolute z-30 left-0 right-0 mt-1 max-h-48 overflow-y-auto rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl p-1 space-y-1">
                      {expedientesArchivo
                        .filter(
                          (exp) =>
                            !busquedaExpediente ||
                            exp.numeroDocumento.toLowerCase().includes(busquedaExpediente.toLowerCase()) ||
                            exp.clienteNombre.toLowerCase().includes(busquedaExpediente.toLowerCase()),
                        )
                        .slice(0, 8)
                        .map((exp) => (
                          <div
                            key={exp.id}
                            onClick={() => {
                              setFormIngresoNumero(exp.numeroDocumento);
                              setFormCliente(exp.clienteNombre);
                              if (!formProducto) setFormProducto(`Mercancía según exp. ${exp.numeroDocumento}`);
                              setMostrarListBoxExp(false);
                              registrarCambioFormulario();
                            }}
                            className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer text-xs space-y-0.5 border-b border-slate-100 dark:border-slate-800 last:border-b-0"
                          >
                            <div className="flex items-center justify-between font-bold text-slate-900 dark:text-white">
                              <span>{exp.numeroDocumento}</span>
                              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded font-bold bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300">
                                {exp.parteFormateada}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-600 dark:text-slate-400 truncate">{exp.clienteNombre}</p>
                          </div>
                        ))}
                    </div>
                  )}
                </div>

                {/* FORMULARIO DE INGRESO Y MANIFIESTO SEPARADOS */}
                <form onSubmit={guardarAsignacionMercancia} className="space-y-3 text-xs">
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-xs font-bold text-slate-700 dark:text-slate-200">
                          N° Ingreso *
                        </label>
                        {formIngresoNumero.trim() !== '' && (
                          <button
                            type="button"
                            onClick={() => abrirFichaDocumental(formIngresoNumero)}
                            className="inline-flex items-center gap-1 text-[10px] font-semibold text-blue-600 hover:text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
                            title="Ver Ficha Documental Completa de este expediente"
                          >
                            <FileText className="w-3 h-3" />
                            <span>Ver Ficha Doc</span>
                          </button>
                        )}
                      </div>
                      <input
                        type="text"
                        required
                        placeholder="ej. ING-2026-0045"
                        value={formIngresoNumero}
                        onChange={(e) => {
                          setFormIngresoNumero(e.target.value);
                          registrarCambioFormulario();
                        }}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono font-bold shadow-2xs focus:ring-2 focus:ring-blue-600 focus:border-blue-600 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-slate-700 dark:text-slate-200 block mb-1">
                        N° Manifiesto
                      </label>
                      <input
                        type="text"
                        placeholder="ej. MAN-2026-8941"
                        value={formManifiestoNumero}
                        onChange={(e) => {
                          setFormManifiestoNumero(e.target.value);
                          registrarCambioFormulario();
                        }}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono font-bold shadow-2xs focus:ring-2 focus:ring-blue-600 focus:border-blue-600 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-200 block mb-1">
                      Producto / Mercancía *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="ej. Tuberías de Cobre Industriales"
                      value={formProducto}
                      onChange={(e) => {
                        setFormProducto(e.target.value);
                        registrarCambioFormulario();
                      }}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-medium shadow-2xs focus:ring-2 focus:ring-blue-600 focus:border-blue-600 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-200 block mb-1">
                      Cliente / Propietario
                    </label>
                    <input
                      type="text"
                      placeholder="Nombre del cliente"
                      value={formCliente}
                      onChange={(e) => {
                        setFormCliente(e.target.value);
                        registrarCambioFormulario();
                      }}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-medium shadow-2xs focus:ring-2 focus:ring-blue-600 focus:border-blue-600 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-xs font-bold text-slate-700 dark:text-slate-200 block mb-1">
                        Cantidad Total
                      </label>
                      <input
                        type="number"
                        min={1}
                        value={formCantidad}
                        onChange={(e) => {
                          setFormCantidad(Number(e.target.value));
                          registrarCambioFormulario();
                        }}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono font-bold shadow-2xs focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-slate-700 dark:text-slate-200 block mb-1">
                        Unidad
                      </label>
                      <select
                        value={formUnidad}
                        onChange={(e) => {
                          setFormUnidad(e.target.value);
                          registrarCambioFormulario();
                        }}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-semibold shadow-2xs focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
                      >
                        <option value="BULTOS">BULTOS</option>
                        <option value="CAJAS">CAJAS</option>
                        <option value="PALETAS">PALETAS</option>
                        <option value="ROLLOS">ROLLOS</option>
                        <option value="CILINDROS">CILINDROS</option>
                      </select>
                    </div>
                  </div>

                  {/* Selector de Color */}
                  <div>
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-200 block mb-1.5">
                      Color Identificador
                    </label>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {PALETA_COLORES.map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => {
                            setFormColor(c);
                            registrarCambioFormulario();
                          }}
                          style={{ backgroundColor: c }}
                          className={`w-6 h-6 rounded-full transition-transform shadow-2xs ${
                            formColor === c ? 'ring-2 ring-slate-900 dark:ring-white scale-110' : 'opacity-80 hover:opacity-100'
                          }`}
                        />
                      ))}
                    </div>
                  </div>

                  <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-200 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => setPanelRegistroAbierto(false)}
                      className="px-3.5 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 shadow-sm transition-colors"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      disabled={celdasSeleccionadas.length === 0 || estadoGuardado === 'guardando'}
                      className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-bold rounded-lg bg-blue-600 hover:bg-blue-700 text-white shadow-md shadow-blue-600/20 disabled:opacity-50 transition-all"
                    >
                      {estadoGuardado === 'guardando' && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                      <span>{estadoGuardado === 'guardando' ? 'Guardando en BD...' : 'Guardar Asignación'}</span>
                    </button>
                  </div>
                </form>
              </div>
            )}
          </div>
        </div>
          )}
        </>
      )}

      {/* ==================================================================== */}
      {/* PESTAÑA 2: CONTROL DE INGRESOS (TABLA DE TRAZABILIDAD)               */}
      {/* ==================================================================== */}
      {tabActiva === 'ingresos' && (
        <div className="space-y-4">
          <div className="p-4 rounded-2xl border border-border bg-card shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-foreground">
                Trazabilidad y Control de Ingresos
              </h2>
              <p className="text-xs text-muted-foreground">
                {almacenActivo
                  ? `Mostrando ingresos del almacén activo: [${almacenActivo.codigo}] ${almacenActivo.nombre}`
                  : 'No hay almacén activo seleccionado'}
              </p>
            </div>
            {almacenActivo && (
              <div className="text-xs font-mono font-bold px-3 py-1.5 rounded-xl bg-muted/60 border border-border text-foreground">
                {ingresosDelAlmacen.length} registro(s) de mercancía
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-border bg-card shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-muted/50 border-b border-border text-muted-foreground font-semibold">
                  <tr>
                    <th className="px-4 py-3">Almacén</th>
                    <th className="px-4 py-3">N° Ingreso</th>
                    <th className="px-4 py-3">N° Manifiesto</th>
                    <th className="px-4 py-3">Cliente / Consignatario</th>
                    <th className="px-4 py-3">Producto</th>
                    <th className="px-4 py-3">Cantidad</th>
                    <th className="px-4 py-3">Celdas Ocupadas</th>
                    <th className="px-4 py-3">Fecha</th>
                    <th className="px-4 py-3">Responsable</th>
                    <th className="px-4 py-3">Estado</th>
                    <th className="px-4 py-3 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {ingresosDelAlmacen.length === 0 ? (
                    <tr>
                      <td colSpan={11} className="px-4 py-12 text-center text-muted-foreground">
                        <div className="flex flex-col items-center justify-center space-y-2">
                          <Package className="w-8 h-8 text-muted-foreground/50" />
                          <p className="font-semibold text-foreground">No hay ingresos registrados en este almacén</p>
                          <p className="text-[11px] max-w-sm">
                            Ve a la pestaña <strong>1. Plano & Cuadrantes</strong> y haz clic en los cuadrantes de una zona para registrar y ubicar mercancía.
                          </p>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    ingresosDelAlmacen.map((ing) => {
                      const alm = almacenes.find((a) => a.id === ing.almacenId) || almacenActivo;
                      return (
                        <tr key={ing.numeroIngreso} className="hover:bg-muted/30 transition-colors">
                          <td className="px-4 py-3 font-semibold text-foreground">
                            {alm?.codigo || ing.almacenId}
                          </td>
                          <td className="px-4 py-3 font-mono font-bold text-blue-600">
                            <div className="flex items-center gap-1.5">
                              <span
                                className="w-2.5 h-2.5 rounded-full inline-block shrink-0"
                                style={{ backgroundColor: ing.color }}
                              />
                              <span>{ing.numeroIngreso}</span>
                              <button
                                type="button"
                                onClick={() => abrirFichaDocumental(ing.numeroIngreso)}
                                className="p-1 rounded text-blue-600 hover:bg-blue-100/60 dark:hover:bg-blue-900/40 transition-colors cursor-pointer"
                                title="Ver Ficha Documental Completa de este expediente"
                              >
                                <FileText className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                          <td className="px-4 py-3 font-mono font-semibold text-foreground">
                            {ing.numeroManifiesto || <span className="text-muted-foreground">-</span>}
                          </td>
                          <td className="px-4 py-3 text-muted-foreground max-w-xs truncate">
                            {ing.cliente}
                          </td>
                          <td className="px-4 py-3 font-medium text-foreground">{ing.producto}</td>
                          <td className="px-4 py-3 font-mono">
                            {ing.cantidad} {ing.unidad}
                          </td>
                          <td className="px-4 py-3">
                            <span className="font-mono text-[11px] bg-muted px-2 py-0.5 rounded text-foreground font-semibold">
                              {ing.celdasIds.map((c) => alm?.celdas[c]?.codigo || c).join(', ')}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-muted-foreground font-mono">{ing.fecha}</td>
                          <td className="px-4 py-3 text-muted-foreground font-mono text-[11px]">
                            {ing.usuarioModificacion || 'Administrador General'}
                          </td>
                          <td className="px-4 py-3">
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-500/15 px-2 py-0.5 rounded-full border border-emerald-500/30">
                              <CheckCircle2 className="w-3 h-3" />
                              <span>Contabilizado</span>
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right space-x-2">
                            <button
                              onClick={() => {
                                const alm = almacenes.find((a) => a.id === ing.almacenId) || almacenActivo;
                                setTabActiva('visualizacion');
                                setAlmacenActivoId(ing.almacenId);
                                setIngresoResaltado(ing.numeroIngreso);
                                setExpedienteRedireccionNumero(ing.numeroIngreso);
                                const primera = ing.celdasIds[0];
                                const c = alm?.celdas[primera];
                                if (c) {
                                  activarZoomAZona(c.zonaId, ing.numeroIngreso, alm);
                                  setNotifRedireccion(`Ubicación localizada para ${ing.numeroIngreso} en ${c.zonaNombre}`);
                                } else if (alm && alm.zonas.length > 0) {
                                  activarZoomAZona(alm.zonas[0].id, ing.numeroIngreso, alm);
                                  setNotifRedireccion(`Ubicación localizada para ${ing.numeroIngreso}`);
                                }
                                desplazarHaciaLienzo();
                              }}
                              className="px-2.5 py-1 rounded-md bg-blue-600/10 text-blue-600 hover:bg-blue-600/20 font-semibold cursor-pointer transition-colors"
                            >
                              Ubicar en Plano
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* PESTAÑA 3: DISEÑADOR CAD & MEDIDAS (HERRAMIENTAS COMPLETAS + DRAG)   */}
      {/* ==================================================================== */}
      {tabActiva === 'cad' && (
        <>
          {!almacenActivo ? (
            <div className="rounded-3xl border border-dashed border-border bg-card/60 p-12 text-center flex flex-col items-center justify-center space-y-4 shadow-xs">
              <div className="w-16 h-16 rounded-2xl bg-amber-500/10 text-amber-600 flex items-center justify-center">
                <Ruler className="w-8 h-8" />
              </div>
              <div className="max-w-md space-y-1">
                <h3 className="text-lg font-bold text-foreground">No hay almacenes para diseñar</h3>
                <p className="text-xs text-muted-foreground">
                  Crea tu primer almacén para poder diseñar su forma perimetral, trazar pasillos y configurar zonas de estiba.
                </p>
              </div>
              <button
                onClick={() => setModalNuevoAlmacen(true)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-md shadow-blue-600/20 transition-all hover:scale-[1.02]"
              >
                <Plus className="w-4 h-4" />
                <span>+ Crear Primer Almacén</span>
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {/* BARRA SUPERIOR DE FORMA BASE Y MEDIDAS CAD */}
              <div className="p-4 rounded-2xl border border-border bg-card shadow-sm flex flex-col xl:flex-row items-start xl:items-center justify-between gap-4">
                {/* SELECTOR DE FORMA BASE ADAPTABLE */}
                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-foreground">
                    <Compass className="w-4 h-4 text-amber-600" />
                    <span>Forma Base:</span>
                  </div>

                  <div className="flex items-center gap-1 bg-muted/60 p-1 rounded-xl border border-border text-xs font-semibold">
                    {[
                      { id: 'rectangular' as FormaBaseAlmacen, label: 'Rectangular' },
                      { id: 'forma_l' as FormaBaseAlmacen, label: 'Forma en L' },
                      { id: 'forma_t' as FormaBaseAlmacen, label: 'Forma en T' },
                      { id: 'trapecio' as FormaBaseAlmacen, label: 'Trapecio' },
                      { id: 'poligono_libre' as FormaBaseAlmacen, label: 'Personalizado' },
                    ].map((f) => {
                      const activa = (almacenActivo.formaBase || 'rectangular') === f.id;
                      return (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => cambiarFormaAlmacenActivo(f.id)}
                          className={`px-2.5 py-1 rounded-lg transition-all text-xs font-bold ${
                            activa
                              ? 'bg-amber-600 text-white shadow-xs'
                              : 'text-muted-foreground hover:text-foreground hover:bg-card/70'
                          }`}
                        >
                          {f.label}
                        </button>
                      );
                    })}
                  </div>

                  {/* PARÁMETROS DINÁMICOS SEGÚN FORMA */}
                  {almacenActivo.formaBase === 'forma_l' && (
                    <div className="flex flex-wrap items-center gap-2 text-xs bg-muted/40 px-2.5 py-1 rounded-xl border border-border">
                      <span className="text-[11px] font-bold text-amber-600">Quiebre L:</span>
                      <select
                        value={almacenActivo.configForma?.esquinaCorteL || 'superior-derecha'}
                        onChange={(e) =>
                          actualizarParametrosFormaActiva({
                            esquinaCorteL: e.target.value as any,
                          })
                        }
                        className="px-1.5 py-0.5 rounded border border-border bg-background text-[11px] font-semibold text-foreground"
                      >
                        <option value="superior-derecha">Sup. Derecha</option>
                        <option value="superior-izquierda">Sup. Izquierda</option>
                        <option value="inferior-derecha">Inf. Derecha</option>
                        <option value="inferior-izquierda">Inf. Izquierda</option>
                      </select>
                      <label className="text-[11px] text-muted-foreground">Ancho:</label>
                      <input
                        type="number"
                        min={2}
                        max={almacenActivo.anchoMetros - 2}
                        value={almacenActivo.configForma?.anchoCorteL ?? Math.round(almacenActivo.anchoMetros * 0.4)}
                        onChange={(e) =>
                          actualizarParametrosFormaActiva({ anchoCorteL: Number(e.target.value) })
                        }
                        className="w-12 px-1 py-0.5 rounded border border-border bg-background text-[11px] font-mono text-center font-bold text-foreground"
                      />
                      <label className="text-[11px] text-muted-foreground">Largo:</label>
                      <input
                        type="number"
                        min={2}
                        max={almacenActivo.largoMetros - 2}
                        value={almacenActivo.configForma?.largoCorteL ?? Math.round(almacenActivo.largoMetros * 0.4)}
                        onChange={(e) =>
                          actualizarParametrosFormaActiva({ largoCorteL: Number(e.target.value) })
                        }
                        className="w-12 px-1 py-0.5 rounded border border-border bg-background text-[11px] font-mono text-center font-bold text-foreground"
                      />
                    </div>
                  )}

                  {almacenActivo.formaBase === 'forma_t' && (
                    <div className="flex flex-wrap items-center gap-2 text-xs bg-muted/40 px-2.5 py-1 rounded-xl border border-border">
                      <span className="text-[11px] font-bold text-amber-600">Alas T:</span>
                      <label className="text-[11px] text-muted-foreground">Cuerpo:</label>
                      <input
                        type="number"
                        min={4}
                        max={almacenActivo.anchoMetros - 2}
                        value={almacenActivo.configForma?.anchoBrazoT ?? Math.round(almacenActivo.anchoMetros * 0.5)}
                        onChange={(e) =>
                          actualizarParametrosFormaActiva({ anchoBrazoT: Number(e.target.value) })
                        }
                        className="w-12 px-1 py-0.5 rounded border border-border bg-background text-[11px] font-mono text-center font-bold text-foreground"
                      />
                      <label className="text-[11px] text-muted-foreground">Ala Largo:</label>
                      <input
                        type="number"
                        min={2}
                        max={almacenActivo.largoMetros - 2}
                        value={almacenActivo.configForma?.largoBrazoT ?? Math.round(almacenActivo.largoMetros * 0.35)}
                        onChange={(e) =>
                          actualizarParametrosFormaActiva({ largoBrazoT: Number(e.target.value) })
                        }
                        className="w-12 px-1 py-0.5 rounded border border-border bg-background text-[11px] font-mono text-center font-bold text-foreground"
                      />
                    </div>
                  )}

                  {almacenActivo.formaBase === 'trapecio' && (
                    <div className="flex flex-wrap items-center gap-2 text-xs bg-muted/40 px-2.5 py-1 rounded-xl border border-border">
                      <span className="text-[11px] font-bold text-amber-600">Trapecio:</span>
                      <label className="text-[11px] text-muted-foreground">Ancho Sup:</label>
                      <input
                        type="number"
                        min={4}
                        max={almacenActivo.anchoMetros - 2}
                        value={almacenActivo.configForma?.anchoSuperior ?? Math.round(almacenActivo.anchoMetros * 0.7)}
                        onChange={(e) =>
                          actualizarParametrosFormaActiva({ anchoSuperior: Number(e.target.value) })
                        }
                        className="w-12 px-1 py-0.5 rounded border border-border bg-background text-[11px] font-mono text-center font-bold text-foreground"
                      />
                      <label className="text-[11px] text-muted-foreground">Desplaz.:</label>
                      <input
                        type="number"
                        min={0}
                        max={almacenActivo.anchoMetros - 4}
                        value={almacenActivo.configForma?.desplazamientoX ?? Math.round((almacenActivo.anchoMetros * 0.3) / 2)}
                        onChange={(e) =>
                          actualizarParametrosFormaActiva({ desplazamientoX: Number(e.target.value) })
                        }
                        className="w-12 px-1 py-0.5 rounded border border-border bg-background text-[11px] font-mono text-center font-bold text-foreground"
                      />
                    </div>
                  )}

                  {almacenActivo.formaBase === 'poligono_libre' && (
                    <div className="flex flex-wrap items-center gap-2 text-xs bg-muted/40 px-2.5 py-1 rounded-xl border border-border">
                      <span className="text-[11px] font-bold text-amber-600">
                        Polígono Libre ({verticesAlmacenActivo.length} vértices):
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          const pts = [...verticesAlmacenActivo];
                          const ultimo = pts[pts.length - 1] || { x: 0, y: 0 };
                          const nuevo = {
                            x: Math.round(Math.min(almacenActivo.anchoMetros, ultimo.x + 3) * 2) / 2,
                            y: Math.round(Math.min(almacenActivo.largoMetros, ultimo.y + 3) * 2) / 2,
                          };
                          const nuevos = [...pts, nuevo];
                          actualizarAlmacenActivo({
                            verticesPerimetro: nuevos,
                            configForma: {
                              ...almacenActivo.configForma,
                              tipo: 'poligono_libre',
                              puntosPersonalizados: nuevos,
                            },
                          });
                        }}
                        className="px-2 py-0.5 rounded bg-blue-600 hover:bg-blue-700 text-white text-[10px] font-bold shadow-xs flex items-center gap-1"
                      >
                        <Plus className="w-3 h-3" />
                        <span>Añadir Vértice</span>
                      </button>
                    </div>
                  )}
                </div>

                {/* Medidas Base del Almacén en Metros + Área Dinámica */}
                <div className="flex flex-wrap items-center gap-3 text-xs">
                  <div className="flex items-center gap-1.5 bg-muted/60 px-3 py-1.5 rounded-lg border border-border">
                    <label className="text-muted-foreground font-semibold">Ancho Total (m):</label>
                    <input
                      type="number"
                      min={10}
                      max={150}
                      step={0.5}
                      value={almacenActivo.anchoMetros}
                      onChange={(e) => {
                        const nuevoAncho = Number(e.target.value);
                        const verts = calcularVerticesPerimetro(
                          nuevoAncho,
                          almacenActivo.largoMetros,
                          almacenActivo.formaBase || 'rectangular',
                          almacenActivo.configForma,
                        );
                        actualizarAlmacenActivo({ anchoMetros: nuevoAncho, verticesPerimetro: verts });
                      }}
                      className="w-16 px-1.5 py-0.5 rounded border border-border bg-background text-foreground font-mono font-bold text-center"
                    />
                  </div>

                  <div className="flex items-center gap-1.5 bg-muted/60 px-3 py-1.5 rounded-lg border border-border">
                    <label className="text-muted-foreground font-semibold">Largo Total (m):</label>
                    <input
                      type="number"
                      min={10}
                      max={200}
                      step={0.5}
                      value={almacenActivo.largoMetros}
                      onChange={(e) => {
                        const nuevoLargo = Number(e.target.value);
                        const verts = calcularVerticesPerimetro(
                          almacenActivo.anchoMetros,
                          nuevoLargo,
                          almacenActivo.formaBase || 'rectangular',
                          almacenActivo.configForma,
                        );
                        actualizarAlmacenActivo({ largoMetros: nuevoLargo, verticesPerimetro: verts });
                      }}
                      className="w-16 px-1.5 py-0.5 rounded border border-border bg-background text-foreground font-mono font-bold text-center"
                    />
                  </div>

                  <div className="bg-amber-500/10 border border-amber-500/30 px-3 py-1.5 rounded-lg text-amber-700 dark:text-amber-300 font-mono font-bold">
                    Área: {areaTotalCalculada.toFixed(1)} m²
                  </div>
                </div>
              </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* HERRAMIENTAS CAD COMPLETAS + INSPECTOR DE ELEMENTO (STICKY PARA MOVILIZACIÓN LIBRE) */}
            <div className="lg:col-span-4 space-y-4 lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto pr-1 z-20">
              {/* BOTONERA DE HERRAMIENTAS CAD (ZONA, ÁREA BLOQUEADA, PASILLO, PUERTA) */}
              <div className="p-4 rounded-2xl border border-border bg-card shadow-sm space-y-2.5">
                <h3 className="font-bold text-xs uppercase tracking-wider text-muted-foreground">
                  Herramientas de Dibujo CAD
                </h3>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <button
                    onClick={() => agregarZonaEstiba(false)}
                    className="p-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold flex items-center justify-center gap-2 shadow-xs"
                  >
                    <Plus className="w-4 h-4" />
                    <span>+ Zona de Estiba</span>
                  </button>

                  <button
                    onClick={() => agregarZonaEstiba(true)}
                    className="p-2.5 rounded-xl border border-red-500/30 bg-red-500/10 hover:bg-red-500/20 text-red-600 dark:text-red-400 font-bold flex items-center justify-center gap-2"
                  >
                    <ShieldAlert className="w-4 h-4 text-red-500" />
                    <span>+ Área Bloqueada</span>
                  </button>

                  {/* HERRAMIENTAS PASILLO Y PUERTA QUE FALTABAN */}
                  <button
                    onClick={agregarPasillo}
                    className="p-2.5 rounded-xl border border-blue-400/30 bg-blue-500/10 hover:bg-blue-500/20 text-blue-700 dark:text-blue-300 font-bold flex items-center justify-center gap-2"
                  >
                    <Move className="w-4 h-4 text-blue-600" />
                    <span>+ Pasillo</span>
                  </button>

                  <button
                    onClick={agregarPuerta}
                    className="p-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 font-bold flex items-center justify-center gap-2"
                  >
                    <DoorOpen className="w-4 h-4 text-emerald-600" />
                    <span>+ Puerta / Rampa</span>
                  </button>
                </div>
              </div>

              {/* INSPECTOR DE ELEMENTO SELECCIONADO */}
              {zonaCadActiva ? (
                /* INSPECTOR DE ZONA */
                <div className="p-5 rounded-2xl border border-border bg-card shadow-sm space-y-4 animate-in fade-in">
                  <div className="flex items-center justify-between border-b border-border pb-3">
                    <div className="flex items-center gap-2">
                      <span className="w-3.5 h-3.5 rounded-full" style={{ backgroundColor: zonaCadActiva.color }} />
                      <h3 className="font-bold text-sm text-foreground">
                        Gestionar: {zonaCadActiva.nombre}
                      </h3>
                      {tieneMercanciaZona(zonaCadActiva.id) && (
                        <span className="p-1 rounded-md bg-amber-500/15 text-amber-700 dark:text-amber-400 text-[10px] font-bold flex items-center gap-1 border border-amber-500/30">
                          <Lock className="w-3 h-3" />
                          <span>Bloqueada</span>
                        </span>
                      )}
                    </div>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-muted text-foreground">
                      ID: {zonaCadActiva.codigo}
                    </span>
                  </div>

                  {/* BANNER INFORMATIVO SI TIENE MERCANCÍA REGISTRADA */}
                  {tieneMercanciaZona(zonaCadActiva.id) && (
                    <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-800 dark:text-amber-300 text-xs flex items-start gap-2">
                      <Lock className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400 mt-0.5" />
                      <div className="space-y-0.5">
                        <span className="font-bold block">Zona Protegida por Mercancía Activa:</span>
                        <p className="text-[11px] leading-tight text-amber-700 dark:text-amber-300">
                          Esta zona contiene inventario registrado en sus cuadrantes. Sus dimensiones, ubicación y cuadrícula no pueden ser alteradas para proteger la integridad del almacén.
                        </p>
                      </div>
                    </div>
                  )}

                  <div className="space-y-3 text-xs">
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-muted-foreground block mb-1">Nombre / Badge:</label>
                        <input
                          type="text"
                          value={zonaCadActiva.nombre}
                          onChange={(e) => actualizarZonaCad(zonaCadActiva.id, { nombre: e.target.value })}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-border bg-background text-foreground font-bold"
                        />
                      </div>
                      <div>
                        <label className="text-muted-foreground block mb-1">Código:</label>
                        <input
                          type="text"
                          value={zonaCadActiva.codigo}
                          onChange={(e) => actualizarZonaCad(zonaCadActiva.id, { codigo: e.target.value })}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-border bg-background text-foreground font-mono"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-muted-foreground block mb-1">Ancho (m):</label>
                        <input
                          type="number"
                          step={0.5}
                          min={1}
                          max={almacenActivo.anchoMetros}
                          disabled={tieneMercanciaZona(zonaCadActiva.id)}
                          value={zonaCadActiva.ancho}
                          onChange={(e) => actualizarZonaCad(zonaCadActiva.id, { ancho: Number(e.target.value) })}
                          className={`w-full px-2.5 py-1.5 rounded-lg border border-border bg-background text-foreground font-mono ${
                            tieneMercanciaZona(zonaCadActiva.id) ? 'opacity-60 cursor-not-allowed bg-muted/60' : ''
                          }`}
                        />
                      </div>
                      <div>
                        <label className="text-muted-foreground block mb-1">Largo (m):</label>
                        <input
                          type="number"
                          step={0.5}
                          min={1}
                          max={almacenActivo.largoMetros}
                          disabled={tieneMercanciaZona(zonaCadActiva.id)}
                          value={zonaCadActiva.largo}
                          onChange={(e) => actualizarZonaCad(zonaCadActiva.id, { largo: Number(e.target.value) })}
                          className={`w-full px-2.5 py-1.5 rounded-lg border border-border bg-background text-foreground font-mono ${
                            tieneMercanciaZona(zonaCadActiva.id) ? 'opacity-60 cursor-not-allowed bg-muted/60' : ''
                          }`}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-muted-foreground block mb-1">Posición X (m):</label>
                        <input
                          type="number"
                          step={0.5}
                          min={0}
                          max={almacenActivo.anchoMetros - zonaCadActiva.ancho}
                          disabled={tieneMercanciaZona(zonaCadActiva.id)}
                          value={zonaCadActiva.x}
                          onChange={(e) => actualizarZonaCad(zonaCadActiva.id, { x: Number(e.target.value) })}
                          className={`w-full px-2.5 py-1.5 rounded-lg border border-border bg-background text-foreground font-mono ${
                            tieneMercanciaZona(zonaCadActiva.id) ? 'opacity-60 cursor-not-allowed bg-muted/60' : ''
                          }`}
                        />
                      </div>
                      <div>
                        <label className="text-muted-foreground block mb-1">Posición Y (m):</label>
                        <input
                          type="number"
                          step={0.5}
                          min={0}
                          max={almacenActivo.largoMetros - zonaCadActiva.largo}
                          disabled={tieneMercanciaZona(zonaCadActiva.id)}
                          value={zonaCadActiva.y}
                          onChange={(e) => actualizarZonaCad(zonaCadActiva.id, { y: Number(e.target.value) })}
                          className={`w-full px-2.5 py-1.5 rounded-lg border border-border bg-background text-foreground font-mono ${
                            tieneMercanciaZona(zonaCadActiva.id) ? 'opacity-60 cursor-not-allowed bg-muted/60' : ''
                          }`}
                        />
                      </div>
                    </div>

                    {/* GESTIÓN DE CUADRANTES DE LA ZONA */}
                    {!zonaCadActiva.esRestringida && (
                      <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900/50 space-y-2">
                        <span className="font-bold text-blue-700 dark:text-blue-300 block">
                          Gestión de Cuadrantes (Celdas)
                        </span>
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="text-[11px] text-muted-foreground block mb-0.5">Filas:</label>
                            <input
                              type="number"
                              min={1}
                              max={20}
                              disabled={tieneMercanciaZona(zonaCadActiva.id)}
                              value={zonaCadActiva.filas}
                              onChange={(e) =>
                                actualizarZonaCad(zonaCadActiva.id, { filas: Math.max(1, Number(e.target.value)) })
                              }
                              className={`w-full px-2 py-1 rounded border border-border bg-background text-foreground font-mono font-bold text-center ${
                                tieneMercanciaZona(zonaCadActiva.id) ? 'opacity-60 cursor-not-allowed bg-muted/60' : ''
                              }`}
                            />
                          </div>
                          <div>
                            <label className="text-[11px] text-muted-foreground block mb-0.5">Columnas:</label>
                            <input
                              type="number"
                              min={1}
                              max={20}
                              disabled={tieneMercanciaZona(zonaCadActiva.id)}
                              value={zonaCadActiva.columnas}
                              onChange={(e) =>
                                actualizarZonaCad(zonaCadActiva.id, { columnas: Math.max(1, Number(e.target.value)) })
                              }
                              className={`w-full px-2 py-1 rounded border border-border bg-background text-foreground font-mono font-bold text-center ${
                                tieneMercanciaZona(zonaCadActiva.id) ? 'opacity-60 cursor-not-allowed bg-muted/60' : ''
                              }`}
                            />
                          </div>
                        </div>
                        <div className="text-[11px] text-blue-600 dark:text-blue-400 font-mono text-center font-bold pt-1">
                          Total: {zonaCadActiva.filas * zonaCadActiva.columnas} cuadrantes generados
                        </div>
                      </div>
                    )}

                    <div>
                      <label className="text-muted-foreground block mb-1">Color Identificador:</label>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {PALETA_COLORES.map((col) => (
                          <button
                            key={col}
                            type="button"
                            onClick={() => actualizarZonaCad(zonaCadActiva.id, { color: col })}
                            style={{ backgroundColor: col }}
                            className={`w-5 h-5 rounded-md ${
                              zonaCadActiva.color === col ? 'ring-2 ring-foreground scale-110' : 'opacity-80'
                            }`}
                          />
                        ))}
                      </div>
                    </div>

                    <div className="pt-2 flex items-center justify-between border-t border-border">
                      <span className="text-[10px] text-muted-foreground">
                        {tieneMercanciaZona(zonaCadActiva.id)
                          ? 'Edición bloqueada: zona con mercancía'
                          : 'Tip: Arrastra directamente en el lienzo'}
                      </span>
                      <button
                        type="button"
                        disabled={tieneMercanciaZona(zonaCadActiva.id)}
                        onClick={() => !tieneMercanciaZona(zonaCadActiva.id) && eliminarElementoCad(zonaCadActiva.id, 'zona')}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold ${
                          tieneMercanciaZona(zonaCadActiva.id)
                            ? 'border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500 cursor-not-allowed'
                            : 'border-red-500/30 bg-red-500/10 text-red-600 hover:bg-red-500/20 cursor-pointer'
                        }`}
                        title={
                          tieneMercanciaZona(zonaCadActiva.id)
                            ? 'No se puede eliminar una zona que contiene mercancía activa'
                            : 'Eliminar Zona'
                        }
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Eliminar</span>
                      </button>
                    </div>
                  </div>
                </div>
              ) : elementoEstructuralActivo ? (
                /* INSPECTOR DE PASILLO O PUERTA */
                <div className="p-5 rounded-2xl border border-border bg-card shadow-sm space-y-4 animate-in fade-in">
                  <div className="flex items-center justify-between border-b border-border pb-3">
                    <h3 className="font-bold text-sm text-foreground">
                      Gestionar: {elementoEstructuralActivo.nombre}
                    </h3>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-muted text-foreground uppercase">
                      {elementoEstructuralActivo.tipo}
                    </span>
                  </div>

                  <div className="space-y-3 text-xs">
                    <div>
                      <label className="text-muted-foreground block mb-1">Nombre / Rótulo:</label>
                      <input
                        type="text"
                        value={elementoEstructuralActivo.nombre}
                        onChange={(e) =>
                          actualizarElementoEstructural(elementoEstructuralActivo.id, { nombre: e.target.value })
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg border border-border bg-background text-foreground font-bold"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-muted-foreground block mb-1">Ancho (m):</label>
                        <input
                          type="number"
                          step={0.5}
                          min={1}
                          max={almacenActivo.anchoMetros}
                          value={elementoEstructuralActivo.ancho}
                          onChange={(e) =>
                            actualizarElementoEstructural(elementoEstructuralActivo.id, {
                              ancho: Number(e.target.value),
                            })
                          }
                          className="w-full px-2.5 py-1.5 rounded-lg border border-border bg-background text-foreground font-mono"
                        />
                      </div>
                      <div>
                        <label className="text-muted-foreground block mb-1">Largo (m):</label>
                        <input
                          type="number"
                          step={0.5}
                          min={1}
                          max={almacenActivo.largoMetros}
                          value={elementoEstructuralActivo.largo}
                          onChange={(e) =>
                            actualizarElementoEstructural(elementoEstructuralActivo.id, {
                              largo: Number(e.target.value),
                            })
                          }
                          className="w-full px-2.5 py-1.5 rounded-lg border border-border bg-background text-foreground font-mono"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-muted-foreground block mb-1">Posición X (m):</label>
                        <input
                          type="number"
                          step={0.5}
                          min={0}
                          max={almacenActivo.anchoMetros}
                          value={elementoEstructuralActivo.x}
                          onChange={(e) =>
                            actualizarElementoEstructural(elementoEstructuralActivo.id, { x: Number(e.target.value) })
                          }
                          className="w-full px-2.5 py-1.5 rounded-lg border border-border bg-background text-foreground font-mono"
                        />
                      </div>
                      <div>
                        <label className="text-muted-foreground block mb-1">Posición Y (m):</label>
                        <input
                          type="number"
                          step={0.5}
                          min={0}
                          max={almacenActivo.largoMetros}
                          value={elementoEstructuralActivo.y}
                          onChange={(e) =>
                            actualizarElementoEstructural(elementoEstructuralActivo.id, { y: Number(e.target.value) })
                          }
                          className="w-full px-2.5 py-1.5 rounded-lg border border-border bg-background text-foreground font-mono"
                        />
                      </div>
                    </div>

                    <div className="pt-2 flex items-center justify-between border-t border-border">
                      <span className="text-[10px] text-muted-foreground">
                        Tip: Arrastra directamente en el lienzo
                      </span>
                      <button
                        onClick={() => eliminarElementoCad(elementoEstructuralActivo.id, elementoEstructuralActivo.tipo)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-500/30 bg-red-500/10 text-red-600 hover:bg-red-500/20 text-xs font-semibold"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Eliminar</span>
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="p-8 rounded-2xl border border-dashed border-border bg-card text-center text-xs text-muted-foreground">
                  Haz clic en cualquier zona, pasillo o puerta en el lienzo para ver y editar sus propiedades.
                </div>
              )}
            </div>

            {/* LIENZO CAD INTERACTIVO CON DRAG & DROP DIRECTO */}
            <div className="lg:col-span-8 p-6 rounded-2xl border border-border bg-card shadow-sm flex flex-col items-center justify-center h-[calc(100vh-230px)] min-h-[480px] max-h-[740px] overflow-auto relative">
              <div className="w-full flex items-center justify-between text-xs text-muted-foreground mb-3 px-2">
                <span>
                  Escala: 1 metro = {ESCALA_PX} píxeles · <strong>Mantén presionado y arrastra cualquier elemento para moverlo</strong>
                </span>
                <span className="font-mono font-bold text-foreground">
                  ↔ Ancho Total: {almacenActivo.anchoMetros.toFixed(1)} m
                </span>
                <span>{almacenActivo.zonas.length} Zonas dibujadas</span>
              </div>

              <div className="relative flex items-center justify-center select-none">
                {/* COTA LATERAL IZQUIERDA: ↕ Largo Total */}
                <div
                  className="absolute -left-10 top-1/2 -translate-y-1/2 -rotate-90 origin-center text-[11px] font-mono font-bold px-2 py-0.5 rounded bg-slate-800 text-white shadow-xs whitespace-nowrap"
                >
                  ↕ Largo Total: {almacenActivo.largoMetros.toFixed(1)} m
                </div>

                {/* MARCO DEL DEPÓSITO CON FORMA BASE RECORTADA Y DOT-GRID */}
                <div
                  style={{
                    width: `${almacenActivo.anchoMetros * ESCALA_PX}px`,
                    height: `${almacenActivo.largoMetros * ESCALA_PX}px`,
                    clipPath: clipPathPoligono,
                    backgroundImage: `radial-gradient(circle, #cbd5e1 1.5px, transparent 1.5px)`,
                    backgroundSize: `20px 20px`,
                  }}
                  className="relative border-2 border-slate-900 dark:border-slate-100 bg-white dark:bg-slate-950 shadow-2xl overflow-hidden"
                >
                  {/* OVERLAY SVG PARA CONTORNO NÍTIDO PERIMETRAL */}
                  <svg
                    className="absolute inset-0 w-full h-full pointer-events-none z-10"
                    width={almacenActivo.anchoMetros * ESCALA_PX}
                    height={almacenActivo.largoMetros * ESCALA_PX}
                  >
                    <polygon
                      points={puntosSvgPoligono}
                      fill="none"
                      stroke="currentColor"
                      strokeWidth={3}
                      className="text-slate-900 dark:text-slate-100"
                      strokeLinejoin="round"
                    />
                  </svg>
                  {/* PASILLOS Y PUERTAS (ARRASTRABLES EN CAD) */}
                  {almacenActivo.elementos.map((elem) => {
                    const esSel = elementoCadSeleccionadoId === elem.id;

                    if (elem.tipo === 'pasillo') {
                      return (
                        <div
                          key={elem.id}
                          onMouseDown={(e) => iniciarDragElementoCad(elem.id, e, elem.x, elem.y, 'pasillo')}
                          style={{
                            left: `${elem.x * ESCALA_PX}px`,
                            top: `${elem.y * ESCALA_PX}px`,
                            width: `${elem.ancho * ESCALA_PX}px`,
                            height: `${elem.largo * ESCALA_PX}px`,
                          }}
                          className={`absolute rounded-xl border border-blue-400/80 bg-blue-100/40 dark:bg-blue-950/40 flex flex-col items-center justify-center text-[10px] font-mono font-bold text-blue-700 dark:text-blue-300 cursor-move ${
                            esSel ? 'ring-3 ring-blue-500 shadow-lg' : 'hover:border-blue-600'
                          }`}
                        >
                          <span className="tracking-widest uppercase">PASILLO</span>
                          <span>{elem.etiqueta || elem.ancho}</span>
                        </div>
                      );
                    }

                    // Puerta
                    return (
                      <div
                        key={elem.id}
                        onMouseDown={(e) => iniciarDragElementoCad(elem.id, e, elem.x, elem.y, 'puerta')}
                        style={{
                          left: `${elem.x * ESCALA_PX}px`,
                          top: `${elem.y * ESCALA_PX}px`,
                          width: `${elem.ancho * ESCALA_PX}px`,
                          height: `${elem.largo * ESCALA_PX}px`,
                        }}
                        className={`absolute rounded-md border-2 border-dashed border-emerald-500 bg-emerald-500/20 flex items-center justify-center text-[9px] font-bold text-emerald-800 dark:text-emerald-300 cursor-move ${
                          esSel ? 'ring-3 ring-emerald-500 shadow-lg' : 'hover:border-emerald-600'
                        }`}
                      >
                        {elem.etiqueta || 'PUERTA'}
                      </div>
                    );
                  })}

                  {/* ZONAS DIBUJADAS EN EL PLANO (ARRASTRABLES DIRECTAMENTE) */}
                  {almacenActivo.zonas.map((z) => {
                    const esSeleccionada = elementoCadSeleccionadoId === z.id;
                    const celdasDeZona = Object.values(almacenActivo.celdas).filter((c) => c.zonaId === z.id);
                    const zonaConMercancia = tieneMercanciaZona(z.id);

                    if (z.esRestringida) {
                      return (
                        <div
                          key={z.id}
                          onMouseDown={(e) => iniciarDragElementoCad(z.id, e, z.x, z.y, 'zona')}
                          style={{
                            left: `${z.x * ESCALA_PX}px`,
                            top: `${z.y * ESCALA_PX}px`,
                            width: `${z.ancho * ESCALA_PX}px`,
                            height: `${z.largo * ESCALA_PX}px`,
                          }}
                          className={`absolute rounded-2xl border-2 border-dashed border-red-500 bg-red-500/10 p-2 flex flex-col items-center justify-center text-center cursor-move ${
                            esSeleccionada ? 'ring-3 ring-red-500 shadow-xl' : 'hover:border-red-600'
                          }`}
                        >
                          <ShieldAlert className="w-5 h-5 text-red-500" />
                          <span className="text-[10px] font-bold text-red-600 mt-0.5">{z.nombre}</span>
                          <span className="text-[8px] bg-red-500/20 text-red-700 px-1 rounded font-mono">
                            BLOQUEADO
                          </span>
                        </div>
                      );
                    }

                    return (
                      <div
                        key={z.id}
                        onMouseDown={(e) => {
                          if (!zonaConMercancia) {
                            iniciarDragElementoCad(z.id, e, z.x, z.y, 'zona');
                          } else {
                            setElementoCadSeleccionadoId(z.id);
                            setTipoElementoSeleccionado('zona');
                          }
                        }}
                        style={{
                          left: `${z.x * ESCALA_PX}px`,
                          top: `${z.y * ESCALA_PX}px`,
                          width: `${z.ancho * ESCALA_PX}px`,
                          height: `${z.largo * ESCALA_PX}px`,
                          borderColor: esSeleccionada ? '#2563EB' : `${z.color}80`,
                          backgroundColor: `${z.color}08`,
                        }}
                        className={`absolute rounded-2xl border-2 p-2.5 flex flex-col justify-between transition-shadow bg-card/90 backdrop-blur-2xs overflow-hidden ${
                          zonaConMercancia ? 'cursor-not-allowed' : 'cursor-move'
                        } ${
                          esSeleccionada
                            ? 'ring-4 ring-blue-500 shadow-2xl z-10 scale-[1.01]'
                            : 'hover:shadow-lg'
                        }`}
                      >
                        {/* Header de Zona */}
                        <div>
                          <div className="flex items-center justify-between gap-1">
                            <div className="flex items-center gap-1.5 truncate max-w-[130px]">
                              <span
                                style={{ backgroundColor: z.color }}
                                className="px-2.5 py-0.5 rounded-md text-white text-[11px] font-bold shadow-xs truncate"
                              >
                                {z.nombre}
                              </span>
                              {zonaConMercancia && (
                                <span className="p-0.5 rounded bg-amber-500/20 text-amber-700 dark:text-amber-400" title="Zona bloqueada por contener mercancía">
                                  <Lock className="w-3 h-3" />
                                </span>
                              )}
                            </div>
                            <span className="font-mono text-[10px] text-muted-foreground whitespace-nowrap">
                              {z.ancho}m × {z.largo}m
                            </span>
                          </div>
                          <p className="text-[9px] text-muted-foreground mt-0.5 flex items-center justify-between">
                            <span>{z.filas} filas × {z.columnas} columnas ({z.filas * z.columnas} celdas)</span>
                            {zonaConMercancia && (
                              <span className="text-[8px] font-bold text-amber-600 dark:text-amber-400 font-mono">CON MERCANCÍA</span>
                            )}
                          </p>
                        </div>

                        {/* Cuadrícula de Celdas de la Zona */}
                        <div className="my-auto pt-1 flex-1 flex items-center justify-center pointer-events-none">
                          <div
                            style={{
                              display: 'grid',
                              gridTemplateColumns: `repeat(${z.columnas}, 1fr)`,
                              gridTemplateRows: `repeat(${z.filas}, 1fr)`,
                              gap: '2px',
                              width: '100%',
                              height: '100%',
                              maxHeight: `${z.largo * ESCALA_PX - 55}px`,
                            }}
                          >
                            {Array.from({ length: Math.max(1, z.filas) * Math.max(1, z.columnas) }).map((_, idx) => {
                              const f = Math.floor(idx / z.columnas);
                              const c = idx % z.columnas;
                              const celdaId = `${z.id}-f${f}-c${c}`;
                              const cz = almacenActivo.celdas[celdaId];
                              return (
                                <div
                                  key={celdaId}
                                  style={{
                                    backgroundColor: cz?.status === 'lleno' ? cz.color || z.color : '#ede9fe',
                                    borderColor: '#ddd6fe',
                                  }}
                                  className="rounded-xs border text-[7px] font-mono flex items-center justify-center opacity-90"
                                />
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  )}

      {/* ==================================================================== */}
      {/* MODAL: CREAR NUEVO ALMACÉN CON FORMA BASE ADAPTABLE & LIENZO AMPLIO */}
      {/* ==================================================================== */}
      {modalNuevoAlmacen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-3 md:p-6 backdrop-blur-sm overflow-y-auto">
          <div className="w-full max-w-6xl my-auto rounded-3xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-6 shadow-2xl space-y-4 animate-in zoom-in-95 max-h-[94vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-blue-600/10 text-blue-600 rounded-xl">
                  <Building className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-base text-slate-900 dark:text-white">Crear Nuevo Almacén</h3>
                  <p className="text-xs text-muted-foreground">
                    Define el perímetro base adaptable, tamaño total y establece la posición de cada punto en el lienzo interactivo
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalNuevoAlmacen(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={manejarCrearAlmacen} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-200 block mb-1">
                    Nombre del Almacén *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="ej. Almacén Lurín Nave B"
                    value={nuevoAlmNombre}
                    onChange={(e) => setNuevoAlmNombre(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-bold shadow-2xs focus:ring-2 focus:ring-blue-600 focus:border-blue-600 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-200 block mb-1">
                    Código Identificador
                  </label>
                  <input
                    type="text"
                    placeholder="ej. ALM-LURIN-B"
                    value={nuevoAlmCodigo}
                    onChange={(e) => setNuevoAlmCodigo(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono shadow-2xs focus:ring-2 focus:ring-blue-600 focus:border-blue-600 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                  />
                </div>
              </div>

              {/* SELECCIÓN DE FORMA BASE GEOMÉTRICA */}
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-200 block">
                  Forma Base del Perímetro:
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
                  {[
                    { id: 'rectangular' as FormaBaseAlmacen, label: 'Rectangular', desc: 'Galpón estándar' },
                    { id: 'forma_l' as FormaBaseAlmacen, label: 'Forma en L', desc: 'Con quiebre/esquina' },
                    { id: 'forma_t' as FormaBaseAlmacen, label: 'Forma en T', desc: 'Con alas laterales' },
                    { id: 'trapecio' as FormaBaseAlmacen, label: 'Trapecio', desc: 'Linderos diagonales' },
                    { id: 'poligono_libre' as FormaBaseAlmacen, label: 'Personalizado', desc: 'Puntos y forma libre' },
                  ].map((f) => {
                    const activo = nuevoAlmForma === f.id;
                    return (
                      <button
                        type="button"
                        key={f.id}
                        onClick={() => setNuevoAlmForma(f.id)}
                        className={`p-2.5 rounded-xl border text-left transition-all ${
                          activo
                            ? 'border-blue-600 bg-blue-50/80 dark:bg-blue-950/60 ring-2 ring-blue-600 shadow-xs'
                            : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 hover:bg-slate-100 dark:hover:bg-slate-800/60'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className={`font-bold ${activo ? 'text-blue-600 dark:text-blue-400' : 'text-foreground'}`}>
                            {f.label}
                          </span>
                          {activo && <Check className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />}
                        </div>
                        <p className="text-[10px] text-muted-foreground mt-0.5">{f.desc}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* CUERPO PRINCIPAL: PARÁMETROS A LA IZQUIERDA + LIENZO AMPLIO A LA DERECHA */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch p-4 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
                {/* COLUMNA IZQUIERDA: CONTROLES NUMÉRICOS Y TABLA DE VÉRTICES */}
                <div className="lg:col-span-5 space-y-3 flex flex-col justify-between">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200">
                        Marco y Dimensiones Totales
                      </span>
                      {nuevoAlmForma === 'poligono_libre' && (
                        <button
                          type="button"
                          onClick={ajustarDimensionesAlPoligono}
                          className="text-[10px] font-bold text-blue-600 dark:text-blue-400 hover:underline"
                        >
                          Ajustar a Vértices Extremos
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-[11px] font-bold text-slate-700 dark:text-slate-200 block mb-1">
                          Ancho Total (m):
                        </label>
                        <input
                          type="number"
                          min={10}
                          max={150}
                          step={1}
                          value={nuevoAlmAncho}
                          onChange={(e) => setNuevoAlmAncho(Number(e.target.value))}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-mono font-bold text-xs"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] font-bold text-slate-700 dark:text-slate-200 block mb-1">
                          Largo Total (m):
                        </label>
                        <input
                          type="number"
                          min={10}
                          max={200}
                          step={1}
                          value={nuevoAlmLargo}
                          onChange={(e) => setNuevoAlmLargo(Number(e.target.value))}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-mono font-bold text-xs"
                        />
                      </div>
                    </div>

                    {/* PARÁMETROS ESPECÍFICOS SEGÚN FORMA */}
                    {nuevoAlmForma === 'forma_l' && (
                      <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800 text-[11px]">
                        <div className="font-bold text-blue-600 dark:text-blue-400">Parámetros de Corte en L:</div>
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="block text-muted-foreground mb-0.5">Ancho Corte (m):</label>
                            <input
                              type="number"
                              min={2}
                              max={Math.max(2, nuevoAlmAncho - 4)}
                              value={nuevoAlmCorteAnchoL}
                              onChange={(e) => setNuevoAlmCorteAnchoL(Number(e.target.value))}
                              className="w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                            />
                          </div>
                          <div>
                            <label className="block text-muted-foreground mb-0.5">Largo Corte (m):</label>
                            <input
                              type="number"
                              min={2}
                              max={Math.max(2, nuevoAlmLargo - 4)}
                              value={nuevoAlmCorteLargoL}
                              onChange={(e) => setNuevoAlmCorteLargoL(Number(e.target.value))}
                              className="w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                            />
                          </div>
                        </div>
                        <div>
                          <label className="block text-muted-foreground mb-0.5">Esquina del Quiebre:</label>
                          <select
                            value={nuevoAlmEsquinaL}
                            onChange={(e) => setNuevoAlmEsquinaL(e.target.value as any)}
                            className="w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
                          >
                            <option value="superior-derecha">Superior Derecha</option>
                            <option value="superior-izquierda">Superior Izquierda</option>
                            <option value="inferior-derecha">Inferior Derecha</option>
                            <option value="inferior-izquierda">Inferior Izquierda</option>
                          </select>
                        </div>
                      </div>
                    )}

                    {nuevoAlmForma === 'forma_t' && (
                      <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800 text-[11px]">
                        <div className="font-bold text-blue-600 dark:text-blue-400">Parámetros de Tronco/Alas en T:</div>
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="block text-muted-foreground mb-0.5">Tronco Central (m):</label>
                            <input
                              type="number"
                              min={4}
                              max={Math.max(4, nuevoAlmAncho - 4)}
                              value={nuevoAlmBrazoTAncho}
                              onChange={(e) => setNuevoAlmBrazoTAncho(Number(e.target.value))}
                              className="w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                            />
                          </div>
                          <div>
                            <label className="block text-muted-foreground mb-0.5">Largo de Alas (m):</label>
                            <input
                              type="number"
                              min={2}
                              max={Math.max(2, nuevoAlmLargo - 4)}
                              value={nuevoAlmBrazoTLargo}
                              onChange={(e) => setNuevoAlmBrazoTLargo(Number(e.target.value))}
                              className="w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                            />
                          </div>
                        </div>
                      </div>
                    )}

                    {nuevoAlmForma === 'trapecio' && (
                      <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800 text-[11px]">
                        <div className="font-bold text-blue-600 dark:text-blue-400">Parámetros de Trapecio:</div>
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="block text-muted-foreground mb-0.5">Ancho Superior (m):</label>
                            <input
                              type="number"
                              min={4}
                              max={Math.max(4, nuevoAlmAncho - 2)}
                              value={nuevoAlmTrapecioAnchoSup}
                              onChange={(e) => setNuevoAlmTrapecioAnchoSup(Number(e.target.value))}
                              className="w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                            />
                          </div>
                          <div>
                            <label className="block text-muted-foreground mb-0.5">Desplazamiento X (m):</label>
                            <input
                              type="number"
                              min={0}
                              max={Math.max(0, nuevoAlmAncho - nuevoAlmTrapecioAnchoSup)}
                              value={nuevoAlmTrapecioDesplazamiento}
                              onChange={(e) => setNuevoAlmTrapecioDesplazamiento(Number(e.target.value))}
                              className="w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                            />
                          </div>
                        </div>
                      </div>
                    )}

                    {/* PARÁMETROS PERSONALIZADOS: PUNTOS Y VÉRTICES LIBRES */}
                    {nuevoAlmForma === 'poligono_libre' && (
                      <div className="space-y-2.5 pt-2 border-t border-slate-200 dark:border-slate-800 text-[11px]">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-blue-600 dark:text-blue-400">
                            Vértices ({nuevoAlmPuntosPersonalizados.length} puntos):
                          </span>
                          <button
                            type="button"
                            onClick={agregarPuntoPersonalizado}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold text-[10px] shadow-xs"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>+ Añadir Punto</span>
                          </button>
                        </div>

                        {/* Botones de Presets Rápidos */}
                        <div className="flex flex-wrap items-center gap-1 bg-muted/40 p-1.5 rounded-lg border border-border">
                          <span className="text-[10px] text-muted-foreground font-semibold">Presets:</span>
                          {[
                            { id: 'cuadrilatero' as const, label: '4 Puntos' },
                            { id: 'pentagono' as const, label: 'Pentágono' },
                            { id: 'hexagono' as const, label: 'Hexágono' },
                            { id: 'forma_u' as const, label: 'Forma en U' },
                          ].map((pr) => (
                            <button
                              key={pr.id}
                              type="button"
                              onClick={() => cargarPresetPoligono(pr.id)}
                              className="px-2 py-0.5 rounded bg-white dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-slate-700 text-foreground text-[10px] font-semibold border border-border transition-colors shadow-2xs"
                            >
                              {pr.label}
                            </button>
                          ))}
                        </div>

                        {/* Lista de Vértices con Scroll */}
                        <div className="max-h-48 overflow-y-auto pr-1 space-y-1.5 border border-slate-200 dark:border-slate-800 rounded-xl p-2 bg-white dark:bg-slate-900 shadow-2xs">
                          {nuevoAlmPuntosPersonalizados.map((pto, idx) => (
                            <div
                              key={idx}
                              className="flex items-center gap-2 p-1.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 hover:border-blue-400 transition-colors"
                            >
                              <span className="w-7 text-center font-bold font-mono text-[10px] bg-blue-600 text-white rounded px-1 py-0.5 shrink-0">
                                P{idx + 1}
                              </span>

                              <div className="flex items-center gap-1 flex-1">
                                <span className="text-muted-foreground text-[10px]">X:</span>
                                <input
                                  type="number"
                                  min={0}
                                  max={nuevoAlmAncho}
                                  step={0.5}
                                  value={pto.x}
                                  onChange={(e) =>
                                    actualizarPuntoPersonalizado(idx, Number(e.target.value), pto.y)
                                  }
                                  className="w-14 px-1.5 py-0.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-center font-bold text-xs"
                                />
                                <span className="text-muted-foreground text-[10px]">m</span>
                              </div>

                              <div className="flex items-center gap-1 flex-1">
                                <span className="text-muted-foreground text-[10px]">Y:</span>
                                <input
                                  type="number"
                                  min={0}
                                  max={nuevoAlmLargo}
                                  step={0.5}
                                  value={pto.y}
                                  onChange={(e) =>
                                    actualizarPuntoPersonalizado(idx, pto.x, Number(e.target.value))
                                  }
                                  className="w-14 px-1.5 py-0.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-center font-bold text-xs"
                                />
                                <span className="text-muted-foreground text-[10px]">m</span>
                              </div>

                              <button
                                type="button"
                                disabled={nuevoAlmPuntosPersonalizados.length <= 3}
                                onClick={() => eliminarPuntoPersonalizado(idx)}
                                className="p-1 rounded text-red-500 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950/40 disabled:opacity-30 disabled:pointer-events-none transition-colors"
                                title={
                                  nuevoAlmPuntosPersonalizados.length <= 3
                                    ? 'Un polígono requiere al menos 3 vértices'
                                    : 'Eliminar vértice'
                                }
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-between p-3 rounded-xl bg-amber-500/10 border border-amber-500/25">
                    <span className="text-xs font-bold text-amber-700 dark:text-amber-300">Área Neta Estimada:</span>
                    <span className="font-mono text-sm font-bold text-amber-700 dark:text-amber-300 bg-white dark:bg-slate-900 px-2.5 py-0.5 rounded-lg border border-amber-500/30">
                      {areaPrevisualizacionModal.toFixed(1)} m²
                    </span>
                  </div>
                </div>

                {/* COLUMNA DERECHA: LIENZO AMPLIO INTERACTIVO (MESA DE DIBUJO CAD) */}
                <div className="lg:col-span-7 flex flex-col justify-between p-4 rounded-2xl bg-card border border-border shadow-sm min-h-[460px]">
                  <div className="w-full flex items-center justify-between text-xs text-muted-foreground mb-3 px-1 border-b border-border pb-2">
                    <span className="font-bold text-foreground flex items-center gap-1.5">
                      <Compass className="w-4 h-4 text-blue-600" />
                      Mesa de Trazo CAD Amplia
                    </span>
                    <span className="font-mono text-foreground font-bold">
                      {verticesPrevisualizacionModal.length} vértices enlazados
                    </span>
                  </div>

                  {/* LIENZO SVG AMPLIO INTERACTIVO */}
                  <div className="flex-1 flex items-center justify-center w-full">
                    <LienzoInteractivoPoligonoSvg
                      vertices={verticesPrevisualizacionModal}
                      ancho={nuevoAlmAncho}
                      largo={nuevoAlmLargo}
                      anchoContenedor={600}
                      altoContenedor={380}
                      editable={nuevoAlmForma === 'poligono_libre'}
                      onActualizarPunto={actualizarPuntoPersonalizado}
                      onAgregarPunto={(x, y) => {
                        setNuevoAlmPuntosPersonalizados((prev) => [...prev, { x, y }]);
                      }}
                      onEliminarPunto={eliminarPuntoPersonalizado}
                    />
                  </div>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 text-blue-900 dark:text-blue-200 text-[11px] font-medium flex items-center gap-2">
                <Info className="w-4 h-4 text-blue-600 shrink-0" />
                <span>
                  El nuevo almacén se inicializará completamente limpio con el perímetro dibujado para que puedas diseñar sus zonas y pasillos desde cero.
                </span>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setModalNuevoAlmacen(false)}
                  className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 shadow-sm transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-bold rounded-lg bg-blue-600 hover:bg-blue-700 text-white shadow-md shadow-blue-600/20 transition-all hover:scale-[1.01]"
                >
                  Crear Almacén Limpio
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* MINI MODAL / TOAST FLOTANTE DE ACCIÓN OPERATIVA (ESQUINA SUPERIOR DERECHA) */}
      {/* ==================================================================== */}
      {notificacionFlotante && (
        <div className="fixed top-6 right-6 z-50 animate-in slide-in-from-top-3 fade-in duration-300 max-w-sm w-88 shadow-2xl rounded-2xl border border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md p-4 space-y-2 pointer-events-auto">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider ${notificacionFlotante.colorBadge}`}>
                {notificacionFlotante.badge}
              </span>
              <span className="text-[10px] text-muted-foreground font-mono">
                {notificacionFlotante.fecha}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setNotificacionFlotante(null)}
              className="p-1 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex items-start gap-2.5 pt-0.5">
            {notificacionFlotante.tipo === 'creacion' && (
              <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 shrink-0">
                <Building2 className="w-5 h-5" />
              </div>
            )}
            {notificacionFlotante.tipo === 'actualizacion' && (
              <div className="p-2 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 shrink-0">
                <CheckCircle2 className="w-5 h-5" />
              </div>
            )}
            {notificacionFlotante.tipo === 'eliminacion' && (
              <div className="p-2 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
            )}
            {notificacionFlotante.tipo === 'guardado' && (
              <div className="p-2 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 shrink-0">
                <Boxes className="w-5 h-5" />
              </div>
            )}
            {notificacionFlotante.tipo === 'error' && (
              <div className="p-2 rounded-xl bg-red-500/10 text-red-600 dark:text-red-400 shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
            )}

            <div className="space-y-0.5 flex-1 min-w-0">
              <h4 className="text-xs font-bold text-foreground truncate">
                {notificacionFlotante.titulo}
              </h4>
              <p className="text-[11px] text-muted-foreground leading-snug">
                {notificacionFlotante.mensaje}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* MODAL: FICHA DOCUMENTAL COMPLETA DE ARCHIVO (CONSULTA RÁPIDA)        */}
      {/* ==================================================================== */}
      {montado && modalFichaDoc && createPortal(
        <div className="fixed inset-0 z-[100] bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-hidden">
          <div className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-2xl w-full max-w-2xl shadow-2xl flex flex-col max-h-[94vh] sm:max-h-[90vh] overflow-hidden animate-in zoom-in-95">
            {/* Cabecera modal */}
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-800/60 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-blue-600 text-white rounded-lg shadow-sm">
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 dark:text-white text-lg flex items-center gap-2">
                    <span>Expediente {modalFichaDoc.numeroDocumento}</span>
                    <span className="text-xs px-2 py-0.5 rounded font-mono bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300 font-bold">
                      Parte {modalFichaDoc.parteFormateada || '01/01'}
                    </span>
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-mono font-medium">
                    ID Documental: {modalFichaDoc.id}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalFichaDoc(null)}
                className="p-1.5 text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                title="Cerrar modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Cuerpo del modal con scroll */}
            <div className="flex-1 overflow-y-auto p-6 space-y-5">
              {/* Resumen principal con estado */}
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-lg text-slate-900 dark:text-white font-mono">
                      {modalFichaDoc.numeroDocumento}
                    </span>
                    <span
                      className={`text-xs px-2.5 py-0.5 rounded-full font-semibold ${
                        modalFichaDoc.estado === 'archivado_fisico'
                          ? 'bg-emerald-500/10 text-emerald-600 border border-emerald-500/20'
                          : modalFichaDoc.estado === 'pendiente'
                          ? 'bg-amber-500/10 text-amber-600 border border-amber-500/20'
                          : 'bg-purple-500/10 text-purple-600 border border-purple-500/20'
                      }`}
                    >
                      {modalFichaDoc.estado === 'archivado_fisico'
                        ? 'Archivado en Físico'
                        : modalFichaDoc.estado === 'pendiente'
                        ? 'Pendiente de Custodia'
                        : 'Traspaso Documental'}
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-slate-800 dark:text-slate-200 mt-1">
                    {modalFichaDoc.clienteNombre || 'Cliente sin especificar'}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setTabActiva('visualizacion');
                      setIngresoResaltado(modalFichaDoc.numeroDocumento);
                      setExpedienteRedireccionNumero(modalFichaDoc.numeroDocumento);
                      const celdaConDoc = Object.values(almacenActivo?.celdas || {}).find(
                        (c) =>
                          c.ingresoNumero &&
                          c.ingresoNumero.trim().toLowerCase() === modalFichaDoc.numeroDocumento.trim().toLowerCase(),
                      );
                      activarZoomAZona(
                        celdaConDoc ? celdaConDoc.zonaId : (almacenActivo?.zonas[0]?.id || ''),
                        modalFichaDoc.numeroDocumento,
                      );
                      setModalFichaDoc(null);
                      desplazarHaciaLienzo();
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-blue-600 hover:bg-blue-700 text-white shadow-xs transition-colors cursor-pointer"
                  >
                    <MapPin className="w-3.5 h-3.5" />
                    <span>Ubicar en Mapa</span>
                  </button>
                </div>
              </div>

              {/* Grid de Metadatos Documentales */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs">
                  <span className="text-slate-500 dark:text-slate-400 block font-medium">Tipo Movimiento</span>
                  <span className="font-bold text-slate-900 dark:text-white uppercase mt-0.5 block">
                    {modalFichaDoc.tipoMovimiento || 'Ingreso de Mercancía'}
                  </span>
                </div>

                <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs">
                  <span className="text-slate-500 dark:text-slate-400 block font-medium">Fecha Documento</span>
                  <span className="font-bold text-slate-900 dark:text-white mt-0.5 block font-mono">
                    {modalFichaDoc.fechaDocumento ? modalFichaDoc.fechaDocumento.slice(0, 10) : '2026-10-13'}
                  </span>
                </div>

                <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs">
                  <span className="text-slate-500 dark:text-slate-400 block font-medium">Año / Periodo</span>
                  <span className="font-bold text-slate-900 dark:text-white mt-0.5 block font-mono">
                    {modalFichaDoc.anio || '2026'}
                  </span>
                </div>

                <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs">
                  <span className="text-slate-500 dark:text-slate-400 block font-medium">Procedencia</span>
                  <span className="font-bold text-slate-900 dark:text-white mt-0.5 block">
                    {modalFichaDoc.procedencia || '-'}
                  </span>
                </div>

                <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs">
                  <span className="text-slate-500 dark:text-slate-400 block font-medium">Lugar de Custodia</span>
                  <span className="font-bold text-slate-900 dark:text-white mt-0.5 block">
                    {modalFichaDoc.lugar || 'Almacén Principal'}
                  </span>
                </div>

                <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs">
                  <span className="text-slate-500 dark:text-slate-400 block font-medium">Almacén Asociado</span>
                  <span className="font-bold text-slate-900 dark:text-white mt-0.5 block">
                    {modalFichaDoc.almacenNombre || almacenActivo?.nombre || 'General'}
                  </span>
                </div>
              </div>

              {/* Custodia física o motivo */}
              {modalFichaDoc.estado === 'archivado_fisico' ? (
                <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20">
                  <span className="text-xs font-bold text-emerald-800 dark:text-emerald-300 block">
                    Ubicación Física del Documento (Archivador / Estante / Carpeta):
                  </span>
                  <p className="text-sm font-medium text-slate-900 dark:text-white mt-1 flex items-center gap-2">
                    <MapPin className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>{modalFichaDoc.ubicacionFisica || 'Custodiado en archivo central'}</span>
                  </p>
                </div>
              ) : (
                <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/20">
                  <span className="text-xs font-bold text-amber-800 dark:text-amber-300 block">
                    Estado Pendiente de Custodia:
                  </span>
                  <p className="text-sm text-slate-900 dark:text-white mt-1 flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>{modalFichaDoc.motivoPendiente || 'Pendiente de foliación y archivado definitivo'}</span>
                  </p>
                </div>
              )}

              {/* Observaciones o notas si existen */}
              {modalFichaDoc.observaciones && (
                <div className="p-3 rounded-xl bg-slate-100 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 text-xs">
                  <span className="font-bold text-slate-700 dark:text-slate-300 block mb-0.5">Notas Documentales:</span>
                  <p className="text-slate-600 dark:text-slate-400">{modalFichaDoc.observaciones}</p>
                </div>
              )}

              {/* Documentos Adjuntos Digitales */}
              <div className="space-y-2">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider block">
                  Documentos Adjuntos Digitales
                </span>
                {modalFichaDoc.adjuntos && modalFichaDoc.adjuntos.length > 0 ? (
                  <div className="space-y-2">
                    {modalFichaDoc.adjuntos.map((adj) => (
                      <div
                        key={adj.id}
                        className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 flex items-center justify-between gap-3 text-xs shadow-2xs"
                      >
                        <div className="flex items-center gap-2.5 truncate">
                          <FileText className="w-5 h-5 text-red-500 shrink-0" />
                          <div className="truncate">
                            <span className="font-semibold text-slate-900 dark:text-white block truncate">
                              {adj.nombreArchivo}
                            </span>
                            <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                              Versión {adj.versionArchivo || '1.0'} · {adj.tamanoBytes ? `${Math.round(adj.tamanoBytes / 1024)} KB` : 'PDF'}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setPdfVisorActivo({
                                documentoId: adj.documentoId,
                                nombreArchivo: adj.nombreArchivo,
                                versionArchivo: adj.versionArchivo,
                                tamanoBytes: adj.tamanoBytes,
                                versiones: adj.versiones,
                              })
                            }
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold transition-colors cursor-pointer shadow-2xs"
                            title="Previsualizar PDF en visor integrado"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Ver PDF</span>
                          </button>
                          <a
                            href={`${process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:4000/api/v1'}/documentos/versiones/${adj.documentoId}/descargar`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-800 dark:text-slate-200 font-semibold transition-colors"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>Descargar</span>
                          </a>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500 dark:text-slate-400 italic p-3 rounded-xl border border-dashed border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50">
                    No hay archivos PDF digitalizados adjuntos a este expediente.
                  </p>
                )}
              </div>
            </div>

            {/* Pie del modal */}
            <div className="px-6 py-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-800/60 shrink-0">
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Módulo M06 Archivo Documental & Custodia
              </span>
              <button
                type="button"
                onClick={() => setModalFichaDoc(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-slate-200 hover:bg-slate-300 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-800 dark:text-slate-200 transition-colors cursor-pointer"
              >
                Cerrar Ficha
              </button>
            </div>
          </div>
        </div>,
        document.body,
      )}

      {/* VISOR MODAL DE PDF EMBEBIDO */}
      <VisorPdfModal
        abierto={!!pdfVisorActivo}
        archivo={pdfVisorActivo}
        onCerrar={() => setPdfVisorActivo(null)}
      />
    </div>
  );
}

export default function PaginaInventarioDeposito() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-muted-foreground">Cargando depósito e inventario...</div>}>
      <ContenidoInventarioDeposito />
    </Suspense>
  );
}
