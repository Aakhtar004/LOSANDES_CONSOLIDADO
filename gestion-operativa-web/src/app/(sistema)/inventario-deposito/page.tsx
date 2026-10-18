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
  Building2,
  Layers,
  Sparkles,
  AlertCircle,
  CheckCircle2,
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
  Settings,
  Grid,
  Copy,
  Move,
  MousePointer,
  Compass,
  Edit,
  Save,
  Ban,
  ArrowUpRight,
} from 'lucide-react';

// ============================================================================
// MODELOS DE DATOS V05 — GEOMETRÍA, PISOS, CUADRANTES E INVENTARIO
// ============================================================================

export type FormaAlmacen = 'rectangular' | 'forma_l' | 'forma_t' | 'trapecio' | 'poligono';
export type TipoFuncionCelda =
  | 'estiba'
  | 'pasillo'
  | 'bloqueada'
  | 'puerta'
  | 'recepcion'
  | 'maniobra'
  | 'servicios';

export interface VerticeM {
  x: number;
  y: number;
}

export interface AlmacenV05 {
  id: string;
  codigo: string;
  nombre: string;
  direccion: string | null;
  forma: FormaAlmacen;
  anchoMetros: number;
  largoMetros: number;
  cantidadPisos: number;
  vertices: VerticeM[];
  estaActivo: boolean;
  versionFila: number;
}

export interface PisoV05 {
  id: string;
  almacenId: string;
  codigo: string;
  nombre: string;
  pisoNumero: number;
  retiroMetros: number;
  poligono: VerticeM[] | null;
  estaActivo: boolean;
}

export interface GrupoCadV05 {
  id: string;
  nombre: string;
  tipo: TipoFuncionCelda;
  color: string;
  pisoNumero: number;
  celdas: string[]; // Códigos de cuadrante: "R3-C7"
  notas?: string;
}

export interface CuadranteMalla {
  fila: number;
  columna: number;
  codigo: string; // e.g. "R0-C0"
  x: number; // Metros
  y: number;
  ancho: number;
  largo: number;
  dentroPoligono: boolean;
  grupoId?: string;
  tipoFuncion?: TipoFuncionCelda;
  color?: string;
  // Ocupación real de inventario
  ocupado?: boolean;
  movimientoId?: string;
  numeroIngreso?: string;
  producto?: string;
  cantidad?: number;
  unidad?: string;
  cliente?: string;
  colorOcupacion?: string;
}

export interface IngresoDepositoV05 {
  id: string;
  movimientoId: string;
  almacenId: string;
  nivelEdificioId: string;
  pisoNumero: number;
  numeroIngreso: string;
  numeroManifiesto?: string;
  producto: string;
  cantidad: number;
  unidad: string;
  cliente: string;
  tipoCarga: string;
  color: string;
  cuadrantes: { fila: number; columna: number; codigo: string }[];
  fechaCreacion: string;
  usuarioCreacionNombre: string;
}

export interface ExpedienteReferencia {
  id: string;
  numeroDocumento: string;
  tipoMovimiento: string;
  clienteNombre: string;
  procedencia: string;
  lugar: string;
  estado: string;
  almacenNombre?: string;
  adjuntos?: any[];
}

type TabPrincipal = 'visualizacion' | 'ingresos' | 'cad';

const ESCALA_DEFAULT = 24; // Píxeles por metro en pantalla
const RESOLUCION_METROS = 0.5; // 0.50m por celda métrica (estándar CAD V05)

const COLORES_FUNCION: Record<
  TipoFuncionCelda,
  { label: string; fill: string; stroke: string; text: string; icon: string }
> = {
  estiba: {
    label: 'Zona de Estiba',
    fill: 'rgba(59, 130, 246, 0.35)',
    stroke: '#3b82f6',
    text: '#ffffff',
    icon: '📦',
  },
  pasillo: {
    label: 'Pasillo de Tránsito',
    fill: 'rgba(148, 163, 184, 0.25)',
    stroke: '#94a3b8',
    text: '#94a3b8',
    icon: '🚶',
  },
  bloqueada: {
    label: 'Área Bloqueada / Columna',
    fill: 'rgba(239, 68, 68, 0.40)',
    stroke: '#ef4444',
    text: '#f87171',
    icon: '🚫',
  },
  puerta: {
    label: 'Puerta / Rampa de Acceso',
    fill: 'rgba(245, 158, 11, 0.40)',
    stroke: '#f59e0b',
    text: '#fbbf24',
    icon: '🚪',
  },
  recepcion: {
    label: 'Área de Recepción',
    fill: 'rgba(16, 185, 129, 0.35)',
    stroke: '#10b981',
    text: '#34d399',
    icon: '📥',
  },
  maniobra: {
    label: 'Zona de Maniobra',
    fill: 'rgba(139, 92, 246, 0.35)',
    stroke: '#8b5cf6',
    text: '#a78bfa',
    icon: '⚙️',
  },
  servicios: {
    label: 'Servicios / Auxiliar',
    fill: 'rgba(236, 72, 153, 0.35)',
    stroke: '#ec4899',
    text: '#f472b6',
    icon: '🔧',
  },
};

const PALETA_INGRESOS = [
  '#2563EB',
  '#7C3AED',
  '#059669',
  '#D97706',
  '#DB2777',
  '#0891B2',
  '#EA580C',
  '#4F46E5',
];

// ============================================================================
// FUNCIONES GEOMÉTRICAS MATEMÁTICAS
// ============================================================================

function calcularVerticesForma(
  ancho: number,
  largo: number,
  forma: FormaAlmacen = 'rectangular',
  retiro: number = 0,
): VerticeM[] {
  const w = Math.max(2, ancho - retiro * 2);
  const h = Math.max(2, largo - retiro * 2);
  const ox = retiro;
  const oy = retiro;

  if (forma === 'forma_l') {
    const cW = Math.round(w * 0.4);
    const cH = Math.round(h * 0.4);
    return [
      { x: ox, y: oy },
      { x: ox + w - cW, y: oy },
      { x: ox + w - cW, y: oy + cH },
      { x: ox + w, y: oy + cH },
      { x: ox + w, y: oy + h },
      { x: ox, y: oy + h },
    ];
  }

  if (forma === 'forma_t') {
    const troncoW = Math.round(w * 0.5);
    const alaH = Math.round(h * 0.35);
    const alaW = (w - troncoW) / 2;
    return [
      { x: ox, y: oy },
      { x: ox + w, y: oy },
      { x: ox + w, y: oy + alaH },
      { x: ox + w - alaW, y: oy + alaH },
      { x: ox + w - alaW, y: oy + h },
      { x: ox + alaW, y: oy + h },
      { x: ox + alaW, y: oy + alaH },
      { x: ox, y: oy + alaH },
    ];
  }

  if (forma === 'trapecio') {
    const supW = Math.round(w * 0.7);
    const offset = Math.round((w - supW) / 2);
    return [
      { x: ox + offset, y: oy },
      { x: ox + offset + supW, y: oy },
      { x: ox + w, y: oy + h },
      { x: ox, y: oy + h },
    ];
  }

  // Rectangular estándar
  return [
    { x: ox, y: oy },
    { x: ox + w, y: oy },
    { x: ox + w, y: oy + h },
    { x: ox, y: oy + h },
  ];
}

function calcularAreaShoelace(vertices: VerticeM[]): number {
  if (!vertices || vertices.length < 3) return 0;
  let suma = 0;
  for (let i = 0; i < vertices.length; i++) {
    const j = (i + 1) % vertices.length;
    suma += vertices[i].x * vertices[j].y;
    suma -= vertices[j].x * vertices[i].y;
  }
  return Math.abs(suma) / 2;
}

function puntoEnPoligono(px: number, py: number, vertices: VerticeM[]): boolean {
  if (!vertices || vertices.length < 3) return false;
  let dentro = false;
  for (let i = 0, j = vertices.length - 1; i < vertices.length; j = i++) {
    const xi = vertices[i].x,
      yi = vertices[i].y;
    const xj = vertices[j].x,
      yj = vertices[j].y;
    const intersecta =
      yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi;
    if (intersecta) dentro = !dentro;
  }
  return dentro;
}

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
// COMPONENTE PRINCIPAL
// ============================================================================

function ContenidoInventarioDeposito() {
  const router = useRouter();
  const searchParams = useSearchParams();

  // Pestaña principal: 1. Plano & Cuadrantes | 2. Control de Ingresos | 3. Diseñador CAD
  const [tabActiva, setTabActiva] = useState<TabPrincipal>('visualizacion');
  const [cargando, setCargando] = useState(true);

  // Estados de Almacenes y Pisos
  const [almacenes, setAlmacenes] = useState<AlmacenV05[]>([]);
  const [almacenActivoId, setAlmacenActivoId] = useState<string>('');
  const [pisos, setPisos] = useState<PisoV05[]>([]);
  const [pisoActivoNumero, setPisoActivoNumero] = useState<number>(1);

  // Capa fantasma difuminada (Ghost layer) del piso inferior si piso >= 2
  const [mostrarGhost, setMostrarGhost] = useState<boolean>(true);
  const [opacidadGhost, setOpacidadGhost] = useState<number>(0.28);

  // Cuadrantes y Malla CAD por piso
  const [gruposCadPorPiso, setGruposCadPorPiso] = useState<Record<number, GrupoCadV05[]>>({});
  const [celdasSeleccionadas, setCeldasSeleccionadas] = useState<string[]>([]);
  const [modoHerramientaCad, setModoHerramientaCad] = useState<
    'rectangulo' | 'pincel' | 'pan' | 'borrador'
  >('rectangulo');

  // Ingresos reales persistidos en PostgreSQL
  const [ingresos, setIngresos] = useState<IngresoDepositoV05[]>([]);
  const [filtroBusquedaIngresos, setFiltroBusquedaIngresos] = useState('');
  const [ingresoResaltadoId, setIngresoResaltadoId] = useState<string | null>(null);

  // Formulario de asignación de mercancía (Pestaña 1)
  const [formIngresoNumero, setFormIngresoNumero] = useState('');
  const [formManifiestoNumero, setFormManifiestoNumero] = useState('');
  const [formProducto, setFormProducto] = useState('');
  const [formCantidad, setFormCantidad] = useState<number>(100);
  const [formUnidad, setFormUnidad] = useState('Bultos');
  const [formCliente, setFormCliente] = useState('');
  const [formTipoCarga, setFormTipoCarga] = useState('general');
  const [formColor, setFormColor] = useState('#2563EB');

  // Estado operativo transaccional
  const [estadoGuardado, setEstadoGuardado] = useState<EstadoOperacion>('inactivo');
  const [mensajeError, setMensajeError] = useState<string | null>(null);
  const [idempotenciaActiva, setIdempotenciaActiva] = useState<string>(generarUuidV4());

  // Zoom y desplazamiento del lienzo
  const [escala, setEscala] = useState<number>(ESCALA_DEFAULT);
  const [panOffset, setPanOffset] = useState<{ x: number; y: number }>({ x: 30, y: 30 });
  const [arrastrandoPan, setArrastrandoPan] = useState(false);
  const [posInicioPan, setPosInicioPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const lienzoRef = useRef<HTMLDivElement>(null);

  // Modal de Crear / Editar Almacén
  const [modalAlmacenAbierto, setModalAlmacenAbierto] = useState(false);
  const [modoEdicionAlmacen, setModoEdicionAlmacen] = useState(false);
  const [almCodigo, setAlmCodigo] = useState('');
  const [almNombre, setAlmNombre] = useState('');
  const [almDireccion, setAlmDireccion] = useState('');
  const [almForma, setAlmForma] = useState<FormaAlmacen>('rectangular');
  const [almAncho, setAlmAncho] = useState<number>(20);
  const [almLargo, setAlmLargo] = useState<number>(13);
  const [almPisosIniciales, setAlmPisosIniciales] = useState<number>(1);
  const [almBloqueoGeometria, setAlmBloqueoGeometria] = useState(false);

  // Modal de Asignar Función CAD (Paso 2 obligatorio tras seleccionar celdas)
  const [modalFuncionCadAbierto, setModalFuncionCadAbierto] = useState(false);
  const [tipoFuncionSeleccionada, setTipoFuncionSeleccionada] =
    useState<TipoFuncionCelda>('estiba');
  const [nombreZonaCad, setNombreZonaCad] = useState('Zona de Estiba A');
  const [colorZonaCad, setColorZonaCad] = useState('#3b82f6');

  // Modal Ficha Documental de Expediente (M06)
  const [modalFichaDoc, setModalFichaDoc] = useState<ExpedienteReferencia | null>(null);
  const [pdfVisorActivo, setPdfVisorActivo] = useState<ArchivoPdfInfo | null>(null);

  // Almacén activo
  const almacenActivo = useMemo(() => {
    return almacenes.find((a) => a.id === almacenActivoId) || almacenes[0] || null;
  }, [almacenes, almacenActivoId]);

  // Piso activo
  const pisoActivo = useMemo(() => {
    return (
      pisos.find((p) => p.pisoNumero === pisoActivoNumero) ||
      pisos[0] || {
        id: 'pb-def',
        almacenId: almacenActivoId,
        codigo: 'PB',
        nombre: 'Planta Baja',
        pisoNumero: 1,
        retiroMetros: 0,
        poligono: null,
        estaActivo: true,
      }
    );
  }, [pisos, pisoActivoNumero, almacenActivoId]);

  // Vértices del piso activo (considerando forma y retranqueo en metros)
  const verticesPisoActivo = useMemo(() => {
    if (!almacenActivo) return [];
    if (pisoActivo.poligono && pisoActivo.poligono.length >= 3) {
      return pisoActivo.poligono;
    }
    return calcularVerticesForma(
      almacenActivo.anchoMetros,
      almacenActivo.largoMetros,
      almacenActivo.forma,
      pisoActivo.retiroMetros || 0,
    );
  }, [almacenActivo, pisoActivo]);

  // Vértices del piso inferior (para la capa fantasma difuminada)
  const verticesPisoInferior = useMemo(() => {
    if (!almacenActivo || pisoActivoNumero <= 1) return null;
    const pisoInf = pisos.find((p) => p.pisoNumero === pisoActivoNumero - 1);
    if (!pisoInf) return null;
    if (pisoInf.poligono && pisoInf.poligono.length >= 3) {
      return pisoInf.poligono;
    }
    return calcularVerticesForma(
      almacenActivo.anchoMetros,
      almacenActivo.largoMetros,
      almacenActivo.forma,
      pisoInf.retiroMetros || 0,
    );
  }, [almacenActivo, pisos, pisoActivoNumero]);

  // Malla métrica CAD uniforme (resolución 0.50m)
  const cuadrantesMalla = useMemo(() => {
    if (!almacenActivo || verticesPisoActivo.length < 3) return [];

    const ancho = almacenActivo.anchoMetros;
    const largo = almacenActivo.largoMetros;
    const numCols = Math.ceil(ancho / RESOLUCION_METROS);
    const numFilas = Math.ceil(largo / RESOLUCION_METROS);

    const gruposDelPiso = gruposCadPorPiso[pisoActivoNumero] || [];
    const ingresosDelPiso = ingresos.filter(
      (i) => i.almacenId === almacenActivo.id && i.pisoNumero === pisoActivoNumero,
    );

    const mapaOcupacion = new Map<string, IngresoDepositoV05>();
    ingresosDelPiso.forEach((ing) => {
      ing.cuadrantes.forEach((c) => {
        mapaOcupacion.set(c.codigo, ing);
      });
    });

    const celdas: CuadranteMalla[] = [];

    for (let f = 0; f < numFilas; f++) {
      for (let c = 0; c < numCols; c++) {
        const x = c * RESOLUCION_METROS;
        const y = f * RESOLUCION_METROS;
        const centroX = x + RESOLUCION_METROS / 2;
        const centroY = y + RESOLUCION_METROS / 2;
        const dentro = puntoEnPoligono(centroX, centroY, verticesPisoActivo);

        const codigo = `R${f}-C${c}`;

        // Buscar grupo asignado
        const grupo = gruposDelPiso.find((g) => g.celdas.includes(codigo));
        const ingOcupante = mapaOcupacion.get(codigo);

        celdas.push({
          fila: f,
          columna: c,
          codigo,
          x,
          y,
          ancho: RESOLUCION_METROS,
          largo: RESOLUCION_METROS,
          dentroPoligono: dentro,
          grupoId: grupo?.id,
          tipoFuncion: grupo?.tipo,
          color: grupo?.color,
          ocupado: !!ingOcupante,
          movimientoId: ingOcupante?.movimientoId,
          numeroIngreso: ingOcupante?.numeroIngreso,
          producto: ingOcupante?.producto,
          cantidad: ingOcupante?.cantidad,
          unidad: ingOcupante?.unidad,
          cliente: ingOcupante?.cliente,
          colorOcupacion: ingOcupante?.color,
        });
      }
    }

    return celdas;
  }, [
    almacenActivo,
    verticesPisoActivo,
    pisoActivoNumero,
    gruposCadPorPiso,
    ingresos,
  ]);

  // ============================================================================
  // CARGA DE DATOS DE API POSTGRESQL (CERO DATOS FICTICIOS)
  // ============================================================================

  const cargarAlmacenesApi = useCallback(async () => {
    try {
      setCargando(true);
      const res = await ClienteApi.get<AlmacenV05[]>('/almacenes');
      if (Array.isArray(res) && res.length > 0) {
        setAlmacenes(res);
        if (!almacenActivoId || !res.some((a) => a.id === almacenActivoId)) {
          setAlmacenActivoId(res[0].id);
        }
      } else {
        setAlmacenes([]);
        setAlmacenActivoId('');
      }
    } catch (err: any) {
      console.error('Error cargando almacenes:', err);
    } finally {
      setCargando(false);
    }
  }, [almacenActivoId]);

  const cargarPisosYCuadrantes = useCallback(async (almId: string) => {
    if (!almId) return;
    try {
      const [pisosRes, cuadrantesRes, ingresosRes] = await Promise.all([
        ClienteApi.get<PisoV05[]>(`/almacenes/${almId}/pisos`).catch(() => []),
        ClienteApi.get<any>(`/almacenes/${almId}/cuadrantes`).catch(() => ({ groups: {} })),
        ClienteApi.get<IngresoDepositoV05[]>(`/inventario/ingresos-deposito?almacenId=${almId}`).catch(
          () => [],
        ),
      ]);

      if (Array.isArray(pisosRes) && pisosRes.length > 0) {
        setPisos(pisosRes);
      } else {
        // Fallback natural a PB
        setPisos([
          {
            id: 'pb-init',
            almacenId: almId,
            codigo: 'PB',
            nombre: 'Planta Baja',
            pisoNumero: 1,
            retiroMetros: 0,
            poligono: null,
            estaActivo: true,
          },
        ]);
      }

      if (cuadrantesRes?.groups) {
        setGruposCadPorPiso(cuadrantesRes.groups);
      } else {
        setGruposCadPorPiso({});
      }

      if (Array.isArray(ingresosRes)) {
        setIngresos(ingresosRes);
      } else {
        setIngresos([]);
      }
    } catch (err) {
      console.warn('Error sincronizando datos de almacén activo:', err);
    }
  }, []);

  useEffect(() => {
    cargarAlmacenesApi();
  }, [cargarAlmacenesApi]);

  useEffect(() => {
    if (almacenActivoId) {
      cargarPisosYCuadrantes(almacenActivoId);
      setPisoActivoNumero(1);
      setCeldasSeleccionadas([]);
    }
  }, [almacenActivoId, cargarPisosYCuadrantes]);

  // ============================================================================
  // OPERACIONES TRANSACCIONALES — REGISTRO DE MERCANCÍA (PESTAÑA 1)
  // ============================================================================

  const manejarRegistrarIngreso = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!almacenActivoId) {
      alert('Seleccione un almacén activo.');
      return;
    }
    if (celdasSeleccionadas.length === 0) {
      alert('Debe seleccionar al menos un cuadrante libre en el plano para estibar la mercancía.');
      return;
    }
    if (!formIngresoNumero.trim()) {
      alert('Indique el N° de Ingreso.');
      return;
    }
    if (!formProducto.trim()) {
      alert('Indique el nombre del producto.');
      return;
    }

    setEstadoGuardado('guardando');
    setMensajeError(null);

    const cuadrantesPayload = celdasSeleccionadas.map((cod) => {
      const match = cod.match(/R(\d+)-C(\d+)/);
      const f = match ? parseInt(match[1], 10) : 0;
      const c = match ? parseInt(match[2], 10) : 0;
      return { fila: f, columna: c, codigo: cod };
    });

    try {
      const res = await ClienteApi.post<IngresoDepositoV05>('/inventario/ingresos-deposito', {
        almacenId: almacenActivoId,
        nivelEdificioId: pisoActivo.id,
        pisoNumero: pisoActivoNumero,
        cuadrantes: cuadrantesPayload,
        producto: formProducto.trim(),
        cantidad: Number(formCantidad) || 1,
        unidad: formUnidad,
        cliente: formCliente.trim() || 'Cliente General',
        numeroIngreso: formIngresoNumero.trim(),
        numeroManifiesto: formManifiestoNumero.trim() || undefined,
        tipoCarga: formTipoCarga,
        color: formColor,
        claveIdempotencia: idempotenciaActiva,
      });

      // Éxito real persistido en PostgreSQL
      setEstadoGuardado('guardado');
      setIngresos((prev) => [res, ...prev.filter((i) => i.id !== res.id)]);
      setCeldasSeleccionadas([]);
      setFormIngresoNumero('');
      setFormManifiestoNumero('');
      setFormProducto('');
      setIdempotenciaActiva(generarUuidV4());
    } catch (err: any) {
      console.error('Error registrando ingreso en base de datos:', err);
      setEstadoGuardado('error');
      setMensajeError(err.message || 'Error al persistir el ingreso en el servidor');
    }
  };

  // ============================================================================
  // ACCIÓN "UBICAR EN PLANO" (PESTAÑA 2 -> PESTAÑA 1)
  // ============================================================================

  const manejarUbicarEnPlano = (ingreso: IngresoDepositoV05) => {
    // 1. Cambiar a Pestaña 1
    setTabActiva('visualizacion');

    // 2. Seleccionar el piso correspondiente
    if (ingreso.pisoNumero && ingreso.pisoNumero !== pisoActivoNumero) {
      setPisoActivoNumero(ingreso.pisoNumero);
    }

    // 3. Resaltar cuadrantes temporalmente
    setIngresoResaltadoId(ingreso.id);

    // 4. Centrar vista suavemente hacia el lienzo
    requestAnimationFrame(() => {
      lienzoRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });

    // 5. Quitar resalto tras 4.5 segundos
    setTimeout(() => {
      setIngresoResaltadoId(null);
    }, 4500);
  };

  // ============================================================================
  // OPERACIONES CAD — ASIGNAR FUNCIÓN A CUADRANTES (PESTAÑA 3)
  // ============================================================================

  const abrirModalAsignarFuncion = () => {
    if (celdasSeleccionadas.length === 0) {
      alert('Seleccione primero los cuadrantes arrastrando o haciendo clic sobre la malla.');
      return;
    }
    setModalFuncionCadAbierto(true);
  };

  const aplicarFuncionCad = () => {
    const configFuncion = COLORES_FUNCION[tipoFuncionSeleccionada];
    const nuevoGrupo: GrupoCadV05 = {
      id: `grp-${Date.now()}`,
      nombre:
        tipoFuncionSeleccionada === 'estiba'
          ? nombreZonaCad.trim() || 'Zona de Estiba'
          : configFuncion.label,
      tipo: tipoFuncionSeleccionada,
      color:
        tipoFuncionSeleccionada === 'estiba' ? colorZonaCad : configFuncion.stroke,
      pisoNumero: pisoActivoNumero,
      celdas: [...celdasSeleccionadas],
    };

    setGruposCadPorPiso((prev) => {
      const actuales = prev[pisoActivoNumero] || [];
      // Filtrar celdas previas de otros grupos si se reasignan
      const limpios = actuales
        .map((g) => ({
          ...g,
          celdas: g.celdas.filter((c) => !celdasSeleccionadas.includes(c)),
        }))
        .filter((g) => g.celdas.length > 0);

      return {
        ...prev,
        [pisoActivoNumero]: [...limpios, nuevoGrupo],
      };
    });

    setModalFuncionCadAbierto(false);
    setCeldasSeleccionadas([]);
    setEstadoGuardado('sin_guardar');
  };

  const guardarDisenoCadEnServidor = async () => {
    if (!almacenActivoId) return;
    setEstadoGuardado('guardando');
    setMensajeError(null);
    try {
      await ClienteApi.put(`/almacenes/${almacenActivoId}/cuadrantes`, {
        datosMalla: { groups: gruposCadPorPiso },
      });
      setEstadoGuardado('guardado');
    } catch (err: any) {
      console.error('Error guardando malla CAD:', err);
      setEstadoGuardado('error');
      setMensajeError(err.message || 'No se pudo guardar la malla CAD en el servidor');
    }
  };

  const eliminarGrupoCad = (grupoId: string) => {
    setGruposCadPorPiso((prev) => {
      const actuales = prev[pisoActivoNumero] || [];
      return {
        ...prev,
        [pisoActivoNumero]: actuales.filter((g) => g.id !== grupoId),
      };
    });
    setEstadoGuardado('sin_guardar');
  };

  // ============================================================================
  // OPERACIONES DE ALMACÉN Y PISOS
  // ============================================================================

  const abrirModalCrearAlmacen = () => {
    setModoEdicionAlmacen(false);
    setAlmCodigo(`ALM-${Math.floor(1000 + Math.random() * 9000)}`);
    setAlmNombre('');
    setAlmDireccion('');
    setAlmForma('rectangular');
    setAlmAncho(20);
    setAlmLargo(13);
    setAlmPisosIniciales(1);
    setAlmBloqueoGeometria(false);
    setModalAlmacenAbierto(true);
  };

  const abrirModalEditarAlmacen = () => {
    if (!almacenActivo) return;
    setModoEdicionAlmacen(true);
    setAlmCodigo(almacenActivo.codigo);
    setAlmNombre(almacenActivo.nombre);
    setAlmDireccion(almacenActivo.direccion || '');
    setAlmForma(almacenActivo.forma || 'rectangular');
    setAlmAncho(almacenActivo.anchoMetros || 20);
    setAlmLargo(almacenActivo.largoMetros || 13);
    setAlmPisosIniciales(almacenActivo.cantidadPisos || 1);

    // Comprobar si tiene inventario registrado para bloquear geometría
    const tieneStock = ingresos.some((i) => i.almacenId === almacenActivo.id);
    setAlmBloqueoGeometria(tieneStock);
    setModalAlmacenAbierto(true);
  };

  const guardarAlmacen = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!almNombre.trim()) {
      alert('Indique el nombre del almacén.');
      return;
    }

    const verts = calcularVerticesForma(almAncho, almLargo, almForma, 0);

    try {
      if (modoEdicionAlmacen && almacenActivo) {
        const payload: any = {
          nombre: almNombre.trim(),
          direccion: almDireccion.trim() || undefined,
        };
        if (!almBloqueoGeometria) {
          payload.forma = almForma;
          payload.anchoMetros = almAncho;
          payload.largoMetros = almLargo;
          payload.vertices = verts;
          payload.cantidadPisos = almPisosIniciales;
        }

        const res = await ClienteApi.put<AlmacenV05>(
          `/almacenes/${almacenActivo.id}`,
          payload,
        );
        setAlmacenes((prev) => prev.map((a) => (a.id === res.id ? res : a)));
      } else {
        const res = await ClienteApi.post<AlmacenV05>('/almacenes', {
          codigo: almCodigo.trim(),
          nombre: almNombre.trim(),
          direccion: almDireccion.trim() || undefined,
          forma: almForma,
          anchoMetros: almAncho,
          largoMetros: almLargo,
          cantidadPisos: almPisosIniciales,
          vertices: verts,
        });
        setAlmacenes((prev) => [...prev, res]);
        setAlmacenActivoId(res.id);
      }
      setModalAlmacenAbierto(false);
    } catch (err: any) {
      alert(err.message || 'Error guardando almacén');
    }
  };

  const agregarNuevoPiso = async () => {
    if (!almacenActivoId) return;
    const siguientePiso = pisos.length + 1;
    if (siguientePiso > 10) {
      alert('Máximo 10 pisos permitidos.');
      return;
    }

    try {
      const nuevo = await ClienteApi.post<PisoV05>(`/almacenes/${almacenActivoId}/pisos`, {
        nombre: `Piso ${siguientePiso}`,
        codigo: `P${siguientePiso}`,
        pisoNumero: siguientePiso,
        retiroMetros: 0.0,
      });
      setPisos((prev) => [...prev, nuevo]);
      setPisoActivoNumero(nuevo.pisoNumero);
    } catch (err: any) {
      alert(err.message || 'Error creando piso');
    }
  };

  // ============================================================================
  // INTERACCIÓN CON EL LIENZO SVG (DRAG / CLIC DE CUADRANTES)
  // ============================================================================

  const toggleCeldaSeleccionada = (codigo: string) => {
    setCeldasSeleccionadas((prev) =>
      prev.includes(codigo) ? prev.filter((c) => c !== codigo) : [...prev, codigo],
    );
  };

  // Zoom
  const aplicarZoom = (delta: number) => {
    setEscala((prev) => Math.min(48, Math.max(12, prev + delta)));
  };

  const resetearZoom = () => {
    setEscala(ESCALA_DEFAULT);
    setPanOffset({ x: 30, y: 30 });
  };

  // ============================================================================
  // RENDERIZADO
  // ============================================================================

  if (cargando) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-3">
        <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
        <p className="text-sm font-medium text-muted-foreground">
          Cargando Sistema de Depósito e Inventario M03...
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col min-h-screen bg-background text-foreground pb-12 select-none">
      {/* ==================================================================== */}
      {/* CABECERA PRINCIPAL: SELECTOR GLOBAL DE ALMACÉN + ESTADO DE DEPÓSITO  */}
      {/* ==================================================================== */}
      <header className="border-b border-border bg-card/80 backdrop-blur sticky top-0 z-30 px-6 py-3.5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-blue-600/10 text-blue-600 dark:text-blue-400 flex items-center justify-center font-bold">
                <Building2 className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-base font-bold tracking-tight flex items-center gap-2">
                  Depósito e Inventario (M03)
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20 uppercase tracking-widest font-semibold">
                    CAD V05 Multi-Almacén
                  </span>
                </h1>
                <p className="text-xs text-muted-foreground">
                  Gestión por cuadrantes métricos, perímetros reales y pisos independientes
                </p>
              </div>
            </div>

            {/* Selector Global de Almacén */}
            <div className="h-6 w-px bg-border mx-1 hidden sm:block" />

            <div className="flex items-center gap-2">
              <label htmlFor="selector-almacen-global" className="text-xs font-semibold text-muted-foreground">
                Almacén:
              </label>
              <select
                id="selector-almacen-global"
                value={almacenActivoId}
                onChange={(e) => setAlmacenActivoId(e.target.value)}
                className="px-3 py-1.5 rounded-lg border border-border bg-background text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-primary min-w-[200px]"
              >
                {almacenes.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.codigo} — {a.nombre} ({a.forma.toUpperCase()}, {a.anchoMetros}x
                    {a.largoMetros}m)
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={abrirModalCrearAlmacen}
                className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-primary text-primary-foreground hover:bg-primary/90 flex items-center gap-1.5 transition-colors cursor-pointer shadow-sm"
              >
                <Plus className="w-3.5 h-3.5" />
                Nuevo Almacén
              </button>

              {almacenActivo && (
                <button
                  type="button"
                  onClick={abrirModalEditarAlmacen}
                  className="p-1.5 rounded-lg text-xs font-medium border border-border hover:bg-muted text-muted-foreground transition-colors cursor-pointer"
                  title="Configuración y dimensiones del almacén"
                >
                  <Settings className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Insignia de Estado Operativo */}
          <div className="flex items-center gap-3">
            <InsigniaEstadoOperacion estado={estadoGuardado} mensajeError={mensajeError} />
          </div>
        </div>

        {/* NAVEGACIÓN EXACTA DE 3 PESTAÑAS (MANDATO OBLIGATORIO) */}
        <nav className="flex items-center gap-1 mt-3 border-t border-border pt-2">
          <button
            type="button"
            onClick={() => setTabActiva('visualizacion')}
            className={`px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-2 transition-all cursor-pointer ${
              tabActiva === 'visualizacion'
                ? 'bg-primary text-primary-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground hover:bg-muted'
            }`}
          >
            <Boxes className="w-4 h-4" />
            1. Plano & Cuadrantes
          </button>

          <button
            type="button"
            onClick={() => setTabActiva('ingresos')}
            className={`px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-2 transition-all cursor-pointer ${
              tabActiva === 'ingresos'
                ? 'bg-primary text-primary-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground hover:bg-muted'
            }`}
          >
            <FileText className="w-4 h-4" />
            2. Control de Ingresos
            {ingresos.length > 0 && (
              <span className="ml-1 px-1.5 py-0.2 rounded-full text-[10px] bg-background/20 font-mono">
                {ingresos.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setTabActiva('cad')}
            className={`px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-2 transition-all cursor-pointer ${
              tabActiva === 'cad'
                ? 'bg-primary text-primary-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground hover:bg-muted'
            }`}
          >
            <Compass className="w-4 h-4" />
            3. Diseñador CAD & Medidas
          </button>
        </nav>
      </header>

      {/* ==================================================================== */}
      {/* CUERPO DEL MÓDULO SEGÚN PESTAÑA ACTIVA                               */}
      {/* ==================================================================== */}
      <main className="flex-1 flex flex-col p-4 sm:p-6 max-w-[1600px] w-full mx-auto gap-4">
        {/* BARRA DE PISOS (COMPARTIDA ENTRE PESTAÑA 1 Y PESTAÑA 3) */}
        {tabActiva !== 'ingresos' && (
          <div className="flex flex-wrap items-center justify-between gap-3 bg-card p-3 rounded-xl border border-border">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-muted-foreground flex items-center gap-1.5">
                <Layers className="w-4 h-4 text-primary" />
                Piso Activo:
              </span>
              <div className="flex items-center gap-1 bg-muted p-1 rounded-lg">
                {pisos.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setPisoActivoNumero(p.pisoNumero);
                      setCeldasSeleccionadas([]);
                    }}
                    className={`px-3 py-1 rounded-md text-xs font-bold transition-all cursor-pointer ${
                      pisoActivoNumero === p.pisoNumero
                        ? 'bg-primary text-primary-foreground shadow-sm'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {p.codigo} — {p.nombre}
                    {p.retiroMetros > 0 && ` (-${p.retiroMetros}m)`}
                  </button>
                ))}
              </div>

              {tabActiva === 'cad' && (
                <button
                  type="button"
                  onClick={agregarNuevoPiso}
                  className="px-2.5 py-1 rounded-lg text-xs font-semibold border border-dashed border-border hover:border-primary text-muted-foreground hover:text-primary transition-colors cursor-pointer flex items-center gap-1"
                >
                  <Plus className="w-3 h-3" />
                  Agregar Piso
                </button>
              )}
            </div>

            {/* Configuración de Capa Fantasma (Ghost Layer) si Piso >= 2 */}
            {pisoActivoNumero >= 2 && (
              <div className="flex items-center gap-3 bg-muted/60 px-3 py-1.5 rounded-lg border border-border text-xs">
                <label className="flex items-center gap-2 cursor-pointer font-medium text-muted-foreground">
                  <input
                    type="checkbox"
                    checked={mostrarGhost}
                    onChange={(e) => setMostrarGhost(e.target.checked)}
                    className="rounded border-border text-primary focus:ring-0"
                  />
                  <span>Proyección Piso Inferior (Ghost)</span>
                </label>

                {mostrarGhost && (
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] text-muted-foreground font-mono">
                      {Math.round(opacidadGhost * 100)}%
                    </span>
                    <input
                      type="range"
                      min="0.10"
                      max="0.60"
                      step="0.05"
                      value={opacidadGhost}
                      onChange={(e) => setOpacidadGhost(parseFloat(e.target.value))}
                      className="w-20 cursor-pointer accent-primary"
                    />
                  </div>
                )}
              </div>
            )}

            {/* Controles de Zoom */}
            <div className="flex items-center gap-1 bg-muted p-1 rounded-lg text-xs">
              <button
                type="button"
                onClick={() => aplicarZoom(-4)}
                className="p-1 hover:bg-background rounded text-muted-foreground hover:text-foreground"
                title="Alejar Zoom"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <span className="px-2 font-mono text-[11px] font-bold">
                {Math.round((escala / ESCALA_DEFAULT) * 100)}%
              </span>
              <button
                type="button"
                onClick={() => aplicarZoom(4)}
                className="p-1 hover:bg-background rounded text-muted-foreground hover:text-foreground"
                title="Acercar Zoom"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={resetearZoom}
                className="p-1 hover:bg-background rounded text-muted-foreground hover:text-foreground"
                title="Restablecer Zoom"
              >
                <Maximize2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* ==================================================================== */}
        {/* PESTAÑA 1: PLANO & CUADRANTES (VISUALIZAR Y REGISTRAR MERCANCÍA)     */}
        {/* ==================================================================== */}
        {tabActiva === 'visualizacion' && (
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 flex-1">
            {/* Lienzo del Plano (3 Columnas) */}
            <div
              ref={lienzoRef}
              className="lg:col-span-3 bg-card rounded-2xl border border-border p-4 flex flex-col relative overflow-hidden min-h-[580px] shadow-sm"
            >
              <div className="flex items-center justify-between border-b border-border pb-3 mb-3">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-foreground">
                    {almacenActivo?.nombre} — {pisoActivo.nombre}
                  </span>
                  <span className="text-[11px] font-mono text-muted-foreground">
                    ({almacenActivo?.anchoMetros}m x {almacenActivo?.largoMetros}m ·{' '}
                    {calcularAreaShoelace(verticesPisoActivo).toFixed(1)} m²)
                  </span>
                </div>
                <div className="text-xs text-muted-foreground flex items-center gap-3">
                  <span className="flex items-center gap-1">
                    <span className="w-2.5 h-2.5 rounded-full bg-blue-500 inline-block" />
                    Estiba
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-500 inline-block" />
                    Mercancía Asignada
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="w-2.5 h-2.5 rounded-full bg-slate-400 inline-block" />
                    Pasillo
                  </span>
                </div>
              </div>

              {/* Área interactiva SVG / Canvas */}
              <div className="flex-1 w-full h-full relative overflow-auto rounded-xl bg-slate-950 flex items-center justify-center p-8">
                <svg
                  width={Math.max(600, (almacenActivo?.anchoMetros || 20) * escala + 100)}
                  height={Math.max(450, (almacenActivo?.largoMetros || 13) * escala + 100)}
                  className="select-none"
                >
                  <g transform={`translate(${panOffset.x}, ${panOffset.y})`}>
                    {/* 1. CAPA FANTASMA DEL PISO INFERIOR (GHOST LAYER V05 - 100% INERTE) */}
                    {mostrarGhost && verticesPisoInferior && (
                      <g
                        pointerEvents="none"
                        opacity={opacidadGhost}
                        className="transition-opacity duration-200"
                      >
                        <polygon
                          points={verticesPisoInferior
                            .map((v) => `${v.x * escala},${v.y * escala}`)
                            .join(' ')}
                          fill="#3b82f6"
                          stroke="#60a5fa"
                          strokeWidth="2.5"
                          strokeDasharray="6 4"
                        />
                        <text
                          x={verticesPisoInferior[0].x * escala + 10}
                          y={verticesPisoInferior[0].y * escala + 20}
                          fill="#93c5fd"
                          fontSize="11"
                          fontFamily="monospace"
                          fontWeight="bold"
                        >
                          PROYECCIÓN PISO INFERIOR
                        </text>
                      </g>
                    )}

                    {/* 2. PERÍMETRO REAL DEL PISO ACTIVO */}
                    <polygon
                      points={verticesPisoActivo
                        .map((v) => `${v.x * escala},${v.y * escala}`)
                        .join(' ')}
                      fill="#0f172a"
                      stroke="#38bdf8"
                      strokeWidth="3.5"
                      strokeLinejoin="round"
                    />

                    {/* 3. MALLA DE CUADRANTES MÉTRICOS */}
                    {cuadrantesMalla.map((c) => {
                      if (!c.dentroPoligono) return null;
                      const esSeleccionado = celdasSeleccionadas.includes(c.codigo);
                      const esResaltado = ingresoResaltadoId && c.movimientoId === ingresoResaltadoId;

                      let fillColor = 'rgba(30, 41, 59, 0.4)';
                      let strokeColor = 'rgba(71, 85, 105, 0.35)';

                      if (c.tipoFuncion) {
                        const conf = COLORES_FUNCION[c.tipoFuncion];
                        fillColor = c.color || conf.fill;
                        strokeColor = conf.stroke;
                      }

                      if (c.ocupado) {
                        fillColor = c.colorOcupacion || '#2563eb';
                        strokeColor = '#60a5fa';
                      }

                      if (esSeleccionado) {
                        fillColor = '#f59e0b';
                        strokeColor = '#ffffff';
                      }

                      return (
                        <rect
                          key={c.codigo}
                          x={c.x * escala}
                          y={c.y * escala}
                          width={c.ancho * escala}
                          height={c.largo * escala}
                          fill={fillColor}
                          stroke={strokeColor}
                          strokeWidth={esSeleccionado || esResaltado ? '2' : '0.5'}
                          className={`cursor-pointer transition-all ${
                            esResaltado ? 'animate-pulse stroke-amber-400 stroke-[3px]' : ''
                          }`}
                          onClick={() => {
                            if (c.tipoFuncion === 'bloqueada' || c.tipoFuncion === 'pasillo') {
                              return; // No se estiba en pasillos ni áreas bloqueadas
                            }
                            toggleCeldaSeleccionada(c.codigo);
                          }}
                        >
                          <title>
                            {c.codigo}
                            {c.ocupado
                              ? ` · OCUPADO: ${c.producto} (${c.cantidad} ${c.unidad})`
                              : c.tipoFuncion
                              ? ` · ${COLORES_FUNCION[c.tipoFuncion].label}`
                              : ' · Cuadrante Libre'}
                          </title>
                        </rect>
                      );
                    })}

                    {/* Vértices perimetrales exteriores */}
                    {verticesPisoActivo.map((v, i) => (
                      <circle
                        key={i}
                        cx={v.x * escala}
                        cy={v.y * escala}
                        r="3"
                        fill="#38bdf8"
                        stroke="#ffffff"
                        strokeWidth="1"
                      />
                    ))}
                  </g>
                </svg>
              </div>

              {/* Barra de ayuda inferior */}
              <div className="mt-3 flex items-center justify-between text-xs text-muted-foreground px-2">
                <span>
                  💡 <strong>Haz clic</strong> en las celdas de estiba para seleccionarlas y registrar
                  mercancía en el panel derecho.
                </span>
                <span className="font-mono">
                  {celdasSeleccionadas.length > 0
                    ? `${celdasSeleccionadas.length} celda(s) seleccionada(s)`
                    : 'Ninguna celda seleccionada'}
                </span>
              </div>
            </div>

            {/* Panel Lateral de Registro de Mercancía (1 Columna) */}
            <div className="bg-card rounded-2xl border border-border p-5 flex flex-col shadow-sm">
              <div className="border-b border-border pb-3 mb-4">
                <h2 className="text-sm font-bold flex items-center gap-2">
                  <Package className="w-4 h-4 text-primary" />
                  Registro de Mercancía
                </h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Asignación atómica a cuadrantes del piso activo
                </p>
              </div>

              <form onSubmit={manejarRegistrarIngreso} className="flex flex-col gap-3.5 flex-1">
                <div>
                  <label htmlFor="reg-num-ingreso" className="text-xs font-semibold text-muted-foreground block mb-1">
                    N° de Ingreso *
                  </label>
                  <input
                    id="reg-num-ingreso"
                    type="text"
                    required
                    placeholder="ING-2026-001"
                    value={formIngresoNumero}
                    onChange={(e) => setFormIngresoNumero(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-border bg-background text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                </div>

                <div>
                  <label htmlFor="reg-num-manifiesto" className="text-xs font-semibold text-muted-foreground block mb-1">
                    N° de Manifiesto / Lote
                  </label>
                  <input
                    id="reg-num-manifiesto"
                    type="text"
                    placeholder="MAN-9842"
                    value={formManifiestoNumero}
                    onChange={(e) => setFormManifiestoNumero(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-border bg-background text-xs font-medium focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                </div>

                <div>
                  <label htmlFor="reg-producto" className="text-xs font-semibold text-muted-foreground block mb-1">
                    Producto / Mercancía *
                  </label>
                  <input
                    id="reg-producto"
                    type="text"
                    required
                    placeholder="Cajas de Repuestos Automotrices"
                    value={formProducto}
                    onChange={(e) => setFormProducto(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-border bg-background text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label htmlFor="reg-cantidad" className="text-xs font-semibold text-muted-foreground block mb-1">
                      Cantidad *
                    </label>
                    <input
                      id="reg-cantidad"
                      type="number"
                      min="1"
                      required
                      value={formCantidad}
                      onChange={(e) => setFormCantidad(parseInt(e.target.value, 10) || 1)}
                      className="w-full px-3 py-2 rounded-lg border border-border bg-background text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-primary"
                    />
                  </div>
                  <div>
                    <label htmlFor="reg-unidad" className="text-xs font-semibold text-muted-foreground block mb-1">
                      Unidad
                    </label>
                    <select
                      id="reg-unidad"
                      value={formUnidad}
                      onChange={(e) => setFormUnidad(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-border bg-background text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-primary"
                    >
                      <option value="Bultos">Bultos</option>
                      <option value="Cajas">Cajas</option>
                      <option value="Pallets">Pallets</option>
                      <option value="Unidades">Unidades</option>
                      <option value="Kg">Kg</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label htmlFor="reg-cliente" className="text-xs font-semibold text-muted-foreground block mb-1">
                    Cliente / Consignatario
                  </label>
                  <input
                    id="reg-cliente"
                    type="text"
                    placeholder="Corporación Minera Andina S.A."
                    value={formCliente}
                    onChange={(e) => setFormCliente(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-border bg-background text-xs font-medium focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                </div>

                {/* Resumen de celdas seleccionadas */}
                <div className="bg-muted/60 p-3 rounded-xl border border-border text-xs">
                  <span className="font-semibold text-muted-foreground block mb-1">
                    Cuadrantes Destino ({celdasSeleccionadas.length}):
                  </span>
                  {celdasSeleccionadas.length > 0 ? (
                    <p className="font-mono text-primary font-bold break-all">
                      {celdasSeleccionadas.slice(0, 8).join(', ')}
                      {celdasSeleccionadas.length > 8 && ` y ${celdasSeleccionadas.length - 8} más...`}
                    </p>
                  ) : (
                    <p className="text-muted-foreground italic">
                      Seleccione celdas en el plano para habilitar el registro.
                    </p>
                  )}
                </div>

                {/* Paleta de Color para la Mercancía */}
                <div>
                  <span className="text-xs font-semibold text-muted-foreground block mb-1.5">
                    Color en Plano
                  </span>
                  <div className="flex items-center gap-2">
                    {PALETA_INGRESOS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setFormColor(c)}
                        style={{ backgroundColor: c }}
                        className={`w-6 h-6 rounded-full transition-transform cursor-pointer ${
                          formColor === c ? 'scale-125 ring-2 ring-foreground' : 'opacity-80'
                        }`}
                      />
                    ))}
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={celdasSeleccionadas.length === 0 || estadoGuardado === 'guardando'}
                  className="w-full mt-auto py-2.5 rounded-xl font-bold text-xs bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  {estadoGuardado === 'guardando'
                    ? 'Persistiendo en Servidor...'
                    : 'Registrar Ingreso en Cuadrantes'}
                </button>
              </form>
            </div>
          </div>
        )}

        {/* ==================================================================== */}
        {/* PESTAÑA 2: CONTROL DE INGRESOS (TABLA DE CONSULTA DIRECTA Y SIMPLE)  */}
        {/* ==================================================================== */}
        {tabActiva === 'ingresos' && (
          <div className="bg-card rounded-2xl border border-border p-5 flex flex-col shadow-sm gap-4">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
              <div>
                <h2 className="text-base font-bold flex items-center gap-2">
                  <FileText className="w-5 h-5 text-primary" />
                  Trazabilidad y Control de Ingresos
                </h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Consulta de ingresos registrados en {almacenActivo?.nombre} (PostgreSQL)
                </p>
              </div>

              {/* Buscador en vivo */}
              <div className="relative min-w-[280px]">
                <Search className="w-4 h-4 absolute left-3 top-2.5 text-muted-foreground" />
                <input
                  type="text"
                  placeholder="Buscar por N° ingreso, producto o cliente..."
                  value={filtroBusquedaIngresos}
                  onChange={(e) => setFiltroBusquedaIngresos(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-border bg-background text-xs font-medium focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>
            </div>

            {/* Tabla de Ingresos */}
            <div className="overflow-x-auto rounded-xl border border-border">
              <table className="w-full text-left text-xs">
                <thead className="bg-muted text-muted-foreground font-semibold uppercase tracking-wider text-[11px] border-b border-border">
                  <tr>
                    <th className="px-4 py-3">N° Ingreso</th>
                    <th className="px-4 py-3">Manifiesto</th>
                    <th className="px-4 py-3">Producto / Mercancía</th>
                    <th className="px-4 py-3">Cantidad</th>
                    <th className="px-4 py-3">Cliente</th>
                    <th className="px-4 py-3">Piso / Nivel</th>
                    <th className="px-4 py-3">Cuadrantes Ocupados</th>
                    <th className="px-4 py-3">Fecha</th>
                    <th className="px-4 py-3 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {ingresos
                    .filter(
                      (i) =>
                        i.almacenId === almacenActivoId &&
                        (i.numeroIngreso
                          .toLowerCase()
                          .includes(filtroBusquedaIngresos.toLowerCase()) ||
                          i.producto.toLowerCase().includes(filtroBusquedaIngresos.toLowerCase()) ||
                          i.cliente.toLowerCase().includes(filtroBusquedaIngresos.toLowerCase()) ||
                          (i.numeroManifiesto &&
                            i.numeroManifiesto
                              .toLowerCase()
                              .includes(filtroBusquedaIngresos.toLowerCase()))),
                    )
                    .map((ing) => (
                      <tr key={ing.id} className="hover:bg-muted/40 transition-colors">
                        <td className="px-4 py-3 font-mono font-bold text-foreground">
                          {ing.numeroIngreso}
                        </td>
                        <td className="px-4 py-3 font-mono text-muted-foreground">
                          {ing.numeroManifiesto || '—'}
                        </td>
                        <td className="px-4 py-3 font-medium text-foreground">
                          <div className="flex items-center gap-2">
                            <span
                              className="w-3 h-3 rounded-full shrink-0"
                              style={{ backgroundColor: ing.color || '#2563EB' }}
                            />
                            {ing.producto}
                          </div>
                        </td>
                        <td className="px-4 py-3 font-semibold text-foreground">
                          {ing.cantidad} {ing.unidad}
                        </td>
                        <td className="px-4 py-3 text-muted-foreground">{ing.cliente}</td>
                        <td className="px-4 py-3 font-mono font-semibold">
                          Piso {ing.pisoNumero}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-primary font-semibold">
                          {ing.cuadrantes?.map((c) => c.codigo).join(', ') || '—'}
                        </td>
                        <td className="px-4 py-3 text-muted-foreground">
                          {new Date(ing.fechaCreacion).toLocaleDateString()}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => manejarUbicarEnPlano(ing)}
                            className="px-3 py-1.5 rounded-lg text-xs font-bold bg-primary/10 text-primary hover:bg-primary hover:text-primary-foreground transition-all cursor-pointer inline-flex items-center gap-1.5 shadow-sm"
                          >
                            <MapPin className="w-3.5 h-3.5" />
                            Ubicar en Plano
                          </button>
                        </td>
                      </tr>
                    ))}
                  {ingresos.length === 0 && (
                    <tr>
                      <td colSpan={9} className="px-4 py-8 text-center text-muted-foreground italic">
                        No hay ingresos registrados en este almacén. Seleccione cuadrantes en el
                        plano para registrar mercancía real.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ==================================================================== */}
        {/* PESTAÑA 3: DISEÑADOR CAD & MEDIDAS (DISEÑO FÍSICO POR CUADRANTES)    */}
        {/* ==================================================================== */}
        {tabActiva === 'cad' && (
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 flex-1">
            {/* Lienzo CAD (3 Columnas) */}
            <div className="lg:col-span-3 bg-card rounded-2xl border border-border p-4 flex flex-col relative overflow-hidden min-h-[580px] shadow-sm">
              <div className="flex flex-wrap items-center justify-between border-b border-border pb-3 mb-3 gap-2">
                {/* Barra de Herramientas CAD */}
                <div className="flex items-center gap-1 bg-muted p-1 rounded-xl">
                  <button
                    type="button"
                    onClick={() => setModoHerramientaCad('rectangulo')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                      modoHerramientaCad === 'rectangulo'
                        ? 'bg-primary text-primary-foreground shadow-sm'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    <MousePointer className="w-3.5 h-3.5" />
                    Selección (Rectángulo)
                  </button>

                  <button
                    type="button"
                    onClick={() => setModoHerramientaCad('pincel')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                      modoHerramientaCad === 'pincel'
                        ? 'bg-primary text-primary-foreground shadow-sm'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    <Paintbrush className="w-3.5 h-3.5" />
                    Pincel
                  </button>

                  <button
                    type="button"
                    onClick={() => setCeldasSeleccionadas([])}
                    className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-muted-foreground hover:text-destructive transition-colors cursor-pointer"
                    title="Limpiar selección"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Botón de acción: Asignar Función al grupo seleccionado */}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={celdasSeleccionadas.length === 0}
                    onClick={abrirModalAsignarFuncion}
                    className="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-40 transition-all cursor-pointer flex items-center gap-1.5 shadow-sm"
                  >
                    <Sparkles className="w-4 h-4" />
                    Asignar Función ({celdasSeleccionadas.length})
                  </button>

                  <button
                    type="button"
                    onClick={guardarDisenoCadEnServidor}
                    className="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-emerald-600 text-white hover:bg-emerald-700 transition-all cursor-pointer flex items-center gap-1.5 shadow-sm"
                  >
                    <Save className="w-4 h-4" />
                    Guardar Diseño CAD
                  </button>
                </div>
              </div>

              {/* Área interactiva SVG */}
              <div className="flex-1 w-full h-full relative overflow-auto rounded-xl bg-slate-950 flex items-center justify-center p-8">
                <svg
                  width={Math.max(600, (almacenActivo?.anchoMetros || 20) * escala + 100)}
                  height={Math.max(450, (almacenActivo?.largoMetros || 13) * escala + 100)}
                  className="select-none"
                >
                  <g transform={`translate(${panOffset.x}, ${panOffset.y})`}>
                    {/* Proyección Ghost del piso inferior */}
                    {mostrarGhost && verticesPisoInferior && (
                      <g pointerEvents="none" opacity={opacidadGhost}>
                        <polygon
                          points={verticesPisoInferior
                            .map((v) => `${v.x * escala},${v.y * escala}`)
                            .join(' ')}
                          fill="#3b82f6"
                          stroke="#60a5fa"
                          strokeWidth="2.5"
                          strokeDasharray="6 4"
                        />
                      </g>
                    )}

                    {/* Perímetro del piso activo */}
                    <polygon
                      points={verticesPisoActivo
                        .map((v) => `${v.x * escala},${v.y * escala}`)
                        .join(' ')}
                      fill="#0f172a"
                      stroke="#38bdf8"
                      strokeWidth="3.5"
                      strokeLinejoin="round"
                    />

                    {/* Celdas métricas */}
                    {cuadrantesMalla.map((c) => {
                      if (!c.dentroPoligono) return null;
                      const esSeleccionado = celdasSeleccionadas.includes(c.codigo);

                      let fill = 'rgba(30, 41, 59, 0.4)';
                      let stroke = 'rgba(71, 85, 105, 0.35)';

                      if (c.tipoFuncion) {
                        const conf = COLORES_FUNCION[c.tipoFuncion];
                        fill = c.color || conf.fill;
                        stroke = conf.stroke;
                      }

                      if (esSeleccionado) {
                        fill = '#f59e0b';
                        stroke = '#ffffff';
                      }

                      return (
                        <rect
                          key={c.codigo}
                          x={c.x * escala}
                          y={c.y * escala}
                          width={c.ancho * escala}
                          height={c.largo * escala}
                          fill={fill}
                          stroke={stroke}
                          strokeWidth={esSeleccionado ? '2' : '0.5'}
                          className="cursor-pointer hover:stroke-white transition-all"
                          onClick={() => toggleCeldaSeleccionada(c.codigo)}
                        />
                      );
                    })}
                  </g>
                </svg>
              </div>
            </div>

            {/* Panel de Capas y Funciones Asignadas (1 Columna) */}
            <div className="bg-card rounded-2xl border border-border p-5 flex flex-col shadow-sm gap-4">
              <div className="border-b border-border pb-3">
                <h2 className="text-sm font-bold flex items-center gap-2">
                  <Layers className="w-4 h-4 text-primary" />
                  Capas del Piso {pisoActivoNumero}
                </h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Grupos funcionales configurados en este nivel
                </p>
              </div>

              {/* Lista de Grupos */}
              <div className="flex-1 overflow-y-auto flex flex-col gap-2">
                {(gruposCadPorPiso[pisoActivoNumero] || []).map((grp) => (
                  <div
                    key={grp.id}
                    className="p-3 rounded-xl border border-border bg-muted/40 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="flex items-center gap-2.5">
                      <span
                        className="w-3.5 h-3.5 rounded-full shrink-0"
                        style={{ backgroundColor: grp.color }}
                      />
                      <div>
                        <span className="font-bold text-foreground block">{grp.nombre}</span>
                        <span className="text-[11px] text-muted-foreground">
                          {COLORES_FUNCION[grp.tipo]?.label} · {grp.celdas.length} cuadrantes
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => eliminarGrupoCad(grp.id)}
                      className="p-1.5 text-muted-foreground hover:text-destructive rounded-lg hover:bg-muted transition-colors cursor-pointer"
                      title="Eliminar función"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}

                {(!gruposCadPorPiso[pisoActivoNumero] ||
                  gruposCadPorPiso[pisoActivoNumero].length === 0) && (
                  <div className="text-center py-8 text-xs text-muted-foreground italic">
                    No hay grupos funcionales en este piso. Seleccione celdas y presione «Asignar
                    Función».
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </main>

      {/* ==================================================================== */}
      {/* MODAL 1: NUEVO ALMACÉN / CONFIGURACIÓN DE GEOMETRÍA                   */}
      {/* ==================================================================== */}
      {modalAlmacenAbierto && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-card border border-border rounded-2xl max-w-xl w-full p-6 shadow-2xl flex flex-col gap-4 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h3 className="text-sm font-bold flex items-center gap-2">
                <Building2 className="w-4 h-4 text-primary" />
                {modoEdicionAlmacen ? 'Configuración del Almacén' : 'Nuevo Almacén Físico'}
              </h3>
              <button
                type="button"
                onClick={() => setModalAlmacenAbierto(false)}
                className="text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {almBloqueoGeometria && (
              <div className="bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-400 p-3 rounded-xl text-xs flex items-center gap-2">
                <Lock className="w-4 h-4 shrink-0" />
                <span>
                  Bloqueo de seguridad: Las dimensiones y forma no pueden modificarse porque este
                  almacén contiene inventario registrado.
                </span>
              </div>
            )}

            <form onSubmit={guardarAlmacen} className="flex flex-col gap-3.5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="modal-alm-codigo" className="font-semibold text-muted-foreground block mb-1">
                    Código de Almacén *
                  </label>
                  <input
                    id="modal-alm-codigo"
                    type="text"
                    required
                    disabled={modoEdicionAlmacen}
                    value={almCodigo}
                    onChange={(e) => setAlmCodigo(e.target.value.toUpperCase())}
                    className="w-full px-3 py-2 rounded-lg border border-border bg-background font-mono font-bold uppercase focus:ring-2 focus:ring-primary disabled:opacity-50"
                  />
                </div>
                <div>
                  <label htmlFor="modal-alm-nombre" className="font-semibold text-muted-foreground block mb-1">
                    Nombre Descriptivo *
                  </label>
                  <input
                    id="modal-alm-nombre"
                    type="text"
                    required
                    placeholder="Almacén Principal Tacna"
                    value={almNombre}
                    onChange={(e) => setAlmNombre(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-border bg-background font-semibold focus:ring-2 focus:ring-primary"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="modal-alm-direccion" className="font-semibold text-muted-foreground block mb-1">
                  Dirección o Referencia
                </label>
                <input
                  id="modal-alm-direccion"
                  type="text"
                  placeholder="Av. Manuel A. Odría km 4.5"
                  value={almDireccion}
                  onChange={(e) => setAlmDireccion(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-border bg-background font-medium focus:ring-2 focus:ring-primary"
                />
              </div>

              {/* Forma y Perímetro Real */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="modal-alm-forma" className="font-semibold text-muted-foreground block mb-1">
                    Forma del Perímetro
                  </label>
                  <select
                    id="modal-alm-forma"
                    disabled={almBloqueoGeometria}
                    value={almForma}
                    onChange={(e) => setAlmForma(e.target.value as FormaAlmacen)}
                    className="w-full px-3 py-2 rounded-lg border border-border bg-background font-semibold focus:ring-2 focus:ring-primary disabled:opacity-50"
                  >
                    <option value="rectangular">Rectangular</option>
                    <option value="forma_l">Forma en L</option>
                    <option value="forma_t">Forma en T</option>
                    <option value="trapecio">Trapecio</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="modal-alm-pisos" className="font-semibold text-muted-foreground block mb-1">
                    Cantidad de Pisos
                  </label>
                  <input
                    id="modal-alm-pisos"
                    type="number"
                    min="1"
                    max="10"
                    disabled={modoEdicionAlmacen}
                    value={almPisosIniciales}
                    onChange={(e) => setAlmPisosIniciales(parseInt(e.target.value, 10) || 1)}
                    className="w-full px-3 py-2 rounded-lg border border-border bg-background font-bold focus:ring-2 focus:ring-primary disabled:opacity-50"
                  />
                </div>
              </div>

              {/* Dimensiones en Metros */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="modal-alm-ancho" className="font-semibold text-muted-foreground block mb-1">
                    Ancho en Metros (X)
                  </label>
                  <input
                    id="modal-alm-ancho"
                    type="number"
                    min="5"
                    max="200"
                    disabled={almBloqueoGeometria}
                    value={almAncho}
                    onChange={(e) => setAlmAncho(parseFloat(e.target.value) || 20)}
                    className="w-full px-3 py-2 rounded-lg border border-border bg-background font-bold focus:ring-2 focus:ring-primary disabled:opacity-50"
                  />
                </div>
                <div>
                  <label htmlFor="modal-alm-largo" className="font-semibold text-muted-foreground block mb-1">
                    Largo en Metros (Y)
                  </label>
                  <input
                    id="modal-alm-largo"
                    type="number"
                    min="5"
                    max="200"
                    disabled={almBloqueoGeometria}
                    value={almLargo}
                    onChange={(e) => setAlmLargo(parseFloat(e.target.value) || 13)}
                    className="w-full px-3 py-2 rounded-lg border border-border bg-background font-bold focus:ring-2 focus:ring-primary disabled:opacity-50"
                  />
                </div>
              </div>

              {/* Previsualización Reactiva del Polígono (Shoelace) */}
              <div className="bg-muted/40 p-3 rounded-xl border border-border flex items-center justify-between">
                <div className="text-xs">
                  <span className="font-semibold text-muted-foreground block">
                    Área Total de Planta:
                  </span>
                  <span className="font-mono text-primary font-bold text-sm">
                    {calcularAreaShoelace(
                      calcularVerticesForma(almAncho, almLargo, almForma, 0),
                    ).toFixed(1)}{' '}
                    m²
                  </span>
                </div>

                <div className="w-24 h-16 bg-slate-950 rounded-lg flex items-center justify-center p-1 border border-border">
                  <svg viewBox={`0 0 ${almAncho} ${almLargo}`} className="w-full h-full">
                    <polygon
                      points={calcularVerticesForma(almAncho, almLargo, almForma, 0)
                        .map((v) => `${v.x},${v.y}`)
                        .join(' ')}
                      fill="#3b82f640"
                      stroke="#3b82f6"
                      strokeWidth="1.5"
                    />
                  </svg>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-border pt-3 mt-2">
                <button
                  type="button"
                  onClick={() => setModalAlmacenAbierto(false)}
                  className="px-4 py-2 rounded-xl font-semibold text-muted-foreground hover:bg-muted transition-colors cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl font-bold bg-primary text-primary-foreground hover:bg-primary/90 transition-all cursor-pointer shadow-md"
                >
                  {modoEdicionAlmacen ? 'Actualizar Almacén' : 'Crear Almacén'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* MODAL 2: ASIGNAR FUNCIÓN CAD A CUADRANTES SELECCIONADOS (PASO 2)     */}
      {/* ==================================================================== */}
      {modalFuncionCadAbierto && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-card border border-border rounded-2xl max-w-md w-full p-6 shadow-2xl flex flex-col gap-4 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h3 className="text-sm font-bold flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-primary" />
                Asignar Función a {celdasSeleccionadas.length} Cuadrante(s)
              </h3>
              <button
                type="button"
                onClick={() => setModalFuncionCadAbierto(false)}
                className="text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-col gap-3 text-xs">
              <span className="font-semibold text-muted-foreground">
                Seleccione la función física del espacio:
              </span>

              <div className="grid grid-cols-2 gap-2">
                {(Object.keys(COLORES_FUNCION) as TipoFuncionCelda[]).map((tipo) => {
                  const conf = COLORES_FUNCION[tipo];
                  const esActivo = tipoFuncionSeleccionada === tipo;
                  return (
                    <button
                      key={tipo}
                      type="button"
                      onClick={() => setTipoFuncionSeleccionada(tipo)}
                      className={`p-2.5 rounded-xl border text-left flex items-center gap-2 transition-all cursor-pointer ${
                        esActivo
                          ? 'border-primary bg-primary/10 font-bold'
                          : 'border-border hover:bg-muted/60 text-muted-foreground'
                      }`}
                    >
                      <span className="text-base">{conf.icon}</span>
                      <span className="text-[11px] leading-tight">{conf.label}</span>
                    </button>
                  );
                })}
              </div>

              {tipoFuncionSeleccionada === 'estiba' && (
                <div className="flex flex-col gap-3 mt-2 pt-2 border-t border-border">
                  <div>
                    <label htmlFor="modal-cad-nombre-zona" className="font-semibold text-muted-foreground block mb-1">
                      Nombre de la Zona de Estiba
                    </label>
                    <input
                      id="modal-cad-nombre-zona"
                      type="text"
                      value={nombreZonaCad}
                      onChange={(e) => setNombreZonaCad(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-border bg-background font-semibold focus:ring-2 focus:ring-primary"
                    />
                  </div>

                  <div>
                    <span className="font-semibold text-muted-foreground block mb-1.5">
                      Color Distintivo
                    </span>
                    <div className="flex items-center gap-2">
                      {PALETA_INGRESOS.map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setColorZonaCad(c)}
                          style={{ backgroundColor: c }}
                          className={`w-6 h-6 rounded-full transition-transform cursor-pointer ${
                            colorZonaCad === c ? 'scale-125 ring-2 ring-foreground' : 'opacity-80'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 border-t border-border pt-3 mt-2">
                <button
                  type="button"
                  onClick={() => setModalFuncionCadAbierto(false)}
                  className="px-4 py-2 rounded-xl font-semibold text-muted-foreground hover:bg-muted transition-colors cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={aplicarFuncionCad}
                  className="px-5 py-2 rounded-xl font-bold bg-primary text-primary-foreground hover:bg-primary/90 transition-all cursor-pointer shadow-md"
                >
                  Aplicar Función
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Visor PDF embebido si se requiere consultar documento de expediente */}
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
    <Suspense
      fallback={
        <div className="p-8 text-center text-muted-foreground">
          Cargando depósito e inventario...
        </div>
      }
    >
      <ContenidoInventarioDeposito />
    </Suspense>
  );
}
