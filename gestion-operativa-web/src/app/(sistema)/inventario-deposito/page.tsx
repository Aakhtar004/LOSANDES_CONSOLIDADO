'use client';

import React, { useEffect, useState, useMemo } from 'react';
import Link from 'next/link';
import { ClienteApi } from '@/compartido/cliente-api';
import {
  Boxes,
  Plus,
  Building,
  MapPin,
  Layers,
  Sparkles,
  ArrowRight,
  ShieldCheck,
  AlertCircle,
  CheckCircle2,
  Lock,
  Unlock,
  ArrowUpRight,
  ArrowDownLeft,
  RefreshCw,
  Search,
  Filter,
  Tag,
  Package,
  Calendar,
  Layers3,
  FileSpreadsheet,
  AlertTriangle,
  RotateCcw,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Eye,
  Paintbrush,
  Check,
  X,
  Sliders,
  BarChart3,
  TrendingUp,
  Percent,
} from 'lucide-react';

interface AlmacenItem {
  id: string;
  codigo: string;
  nombre: string;
  direccion: string | null;
  descripcion?: string | null;
  estaActivo: boolean;
  fechaCreacion: string;
  versionFila: number;
}

interface UbicacionItem {
  id: string;
  organizacionId: string;
  almacenId: string;
  zonaId: string;
  zonaCodigo?: string;
  zonaNombre?: string;
  estanteriaId: string | null;
  codigo: string;
  nivelEstanteria: number | null;
  pesoMaximoKg: number | null;
  volumenMaximoM3: number | null;
  estaActivo: boolean;
  versionFila: number;
}

interface DisponibilidadItem {
  almacenId: string;
  almacenNombre: string;
  zonaId: string;
  zonaCodigo: string;
  zonaNombre: string;
  ubicacionId: string;
  ubicacionCodigo: string;
  partidaMercanciaId: string;
  productoId: string;
  codigoProducto: string;
  nombreProducto: string;
  unidadMedidaCodigo: string;
  propietarioId: string | null;
  propietarioNombre: string | null;
  numeroLote: string | null;
  numeroSerie: string | null;
  fechaVencimiento: string | null;
  cantidadTotal: string | number;
  cantidadBloqueada: string | number;
  cantidadDisponible: string | number;
}

interface MovimientoItem {
  id: string;
  tipo: 'ingreso' | 'salida' | 'traslado' | 'ajuste';
  fechaOperacion: string;
  claveIdempotencia: string;
  motivo: string;
  referencia: string | null;
  documentoId: string | null;
  fechaCreacion: string;
  usuarioCreacionNombre?: string;
  versionFila: number;
  asientos?: {
    id: string;
    partidaMercanciaId: string;
    codigoProducto: string;
    nombreProducto: string;
    ubicacionId: string;
    codigoUbicacion: string;
    almacenNombre: string;
    cantidad: number;
  }[];
}

interface BloqueoItem {
  id: string;
  partidaMercanciaId: string;
  productoId: string;
  codigoProducto: string;
  nombreProducto: string;
  ubicacionId: string;
  codigoUbicacion: string;
  almacenId: string;
  almacenNombre: string;
  cantidad: number;
  motivo: string;
  fechaLiberacion: string | null;
  usuarioLiberacionNombre: string | null;
  motivoLiberacion: string | null;
  fechaCreacion: string;
  usuarioCreacionNombre?: string;
  versionFila: number;
  estaActivo: boolean;
}

interface ProductoItem {
  id: string;
  codigoProducto: string;
  nombre: string;
  categoriaNombre: string | null;
  unidadMedidaCodigo: string;
  pesoUnitarioKg: number | null;
  volumenUnitarioM3: number | null;
  requiereLote: boolean;
  requiereSerie: boolean;
  estaActivo: boolean;
}

interface PartidaItem {
  id: string;
  productoId: string;
  codigoProducto: string;
  nombreProducto: string;
  propietarioId: string | null;
  nombrePropietario: string | null;
  numeroLote: string | null;
  numeroSerie: string | null;
  fechaVencimiento: string | null;
}

interface NivelPlanoItem {
  id: string;
  nivelEdificioId: string;
  elevacionM: number;
  alturaLibreM: number;
  contorno: { x: number; y: number }[];
}

interface ZonaItem {
  id: string;
  codigo: string;
  nombre: string;
  finalidad: string;
}

type TabVista = 'plano' | 'reporte-llenado' | 'kardex' | 'retenciones' | 'maestros' | 'almacenes';

// Paleta de colores distintivos y vibrantes para asignar a mercancías
const PALETA_COLORES = [
  '#2563EB', // Azul
  '#059669', // Verde Esmeralda
  '#D97706', // Ámbar
  '#7C3AED', // Púrpura
  '#DB2777', // Rosa
  '#0891B2', // Cian
  '#EA580C', // Naranja
  '#4F46E5', // Índigo
  '#0D9488', // Teal
  '#9333EA', // Violeta
  '#C026D3', // Fucsia
  '#65A30D', // Lima
];

function colorAleatorio(): string {
  const indice = Math.floor(Math.random() * PALETA_COLORES.length);
  return PALETA_COLORES[indice];
}

// Genera un color determinista basado en texto (para consistencia por producto)
function colorPorCadena(str: string): string {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash);
  }
  const indice = Math.abs(hash) % PALETA_COLORES.length;
  return PALETA_COLORES[indice];
}

export default function PaginaInventarioDeposito() {
  const [tabActiva, setTabActiva] = useState<TabVista>('plano');
  const [cargando, setCargando] = useState(true);

  // Datos principales
  const [almacenes, setAlmacenes] = useState<AlmacenItem[]>([]);
  const [almacenSeleccionadoId, setAlmacenSeleccionadoId] = useState<string>('');
  const [existencias, setExistencias] = useState<DisponibilidadItem[]>([]);
  const [movimientos, setMovimientos] = useState<MovimientoItem[]>([]);
  const [bloqueos, setBloqueos] = useState<BloqueoItem[]>([]);
  const [productos, setProductos] = useState<ProductoItem[]>([]);
  const [partidas, setPartidas] = useState<PartidaItem[]>([]);

  // Datos del almacén seleccionado en el plano
  const [ubicacionesAlmacen, setUbicacionesAlmacen] = useState<UbicacionItem[]>([]);
  const [zonasAlmacen, setZonasAlmacen] = useState<ZonaItem[]>([]);
  const [cargandoPlano, setCargandoPlano] = useState(false);

  // Estados del lienzo interactivo
  const [zoom, setZoom] = useState<number>(1);
  const [celdaInspeccionada, setCeldaInspeccionada] = useState<UbicacionItem | null>(null);

  // Modo Asignación / Pintado de Celdas
  const [modoPintura, setModoPintura] = useState(false);
  const [colorPinturaActual, setColorPinturaActual] = useState<string>(PALETA_COLORES[0]);
  const [celdasSeleccionadasIds, setCeldasSeleccionadasIds] = useState<string[]>([]);
  const [mensajeConflicto, setMensajeConflicto] = useState<string | null>(null);

  // Formulario Lateral de Registro de Mercancía
  const [panelRegistroAbierto, setPanelRegistroAbierto] = useState(false);
  const [formProductoId, setFormProductoId] = useState('');
  const [formPartidaId, setFormPartidaId] = useState('');
  const [formNuevoLote, setFormNuevoLote] = useState('');
  const [formCantidad, setFormCantidad] = useState<number | ''>('');
  const [formMotivo, setFormMotivo] = useState('Ingreso operativo de mercancía');
  const [formPropietarioId, setFormPropietarioId] = useState('');

  // Modales adicionales
  const [modalAlmacen, setModalAlmacen] = useState(false);
  const [modalBloqueo, setModalBloqueo] = useState(false);
  const [modalLiberar, setModalLiberar] = useState<BloqueoItem | null>(null);

  // Form Almacén (Alta Progresiva)
  const [codigoAlm, setCodigoAlm] = useState('');
  const [nombreAlm, setNombreAlm] = useState('');
  const [direccionAlm, setDireccionAlm] = useState('');
  const [descripcionAlm, setDescripcionAlm] = useState('');
  const [largoAlm, setLargoAlm] = useState<number | ''>('');
  const [anchoAlm, setAnchoAlm] = useState<number | ''>('');
  const [alturaAlm, setAlturaAlm] = useState<number | ''>('');
  const [mostrarMasInfo, setMostrarMasInfo] = useState(false);

  // Form Bloqueo
  const [partidaBloqId, setPartidaBloqId] = useState('');
  const [ubicacionBloqId, setUbicacionBloqId] = useState('');
  const [cantidadBloq, setCantidadBloq] = useState<number | ''>('');
  const [motivoBloq, setMotivoBloq] = useState('');
  const [motivoLib, setMotivoLib] = useState('');

  // Estado UI
  const [guardando, setGuardando] = useState(false);
  const [errorAccion, setErrorAccion] = useState<string | null>(null);
  const [exitoAccion, setExitoAccion] = useState<string | null>(null);

  const notificarExito = (msg: string) => {
    setExitoAccion(msg);
    setTimeout(() => setExitoAccion(null), 4000);
  };

  const notificarError = (msg: string) => {
    setErrorAccion(msg);
    setTimeout(() => setErrorAccion(null), 5000);
  };

  // Cargar datos globales
  const cargarDatos = async () => {
    setCargando(true);
    try {
      const [dataAlm, dataExist, dataMov, dataBloq, dataProd, dataPart] = await Promise.all([
        ClienteApi.get<AlmacenItem[]>('/almacenes').catch(() => []),
        ClienteApi.get<DisponibilidadItem[]>('/inventario/existencias/disponibilidad').catch(() => []),
        ClienteApi.get<MovimientoItem[]>('/inventario/movimientos').catch(() => []),
        ClienteApi.get<BloqueoItem[]>('/inventario/bloqueos').catch(() => []),
        ClienteApi.get<ProductoItem[]>('/inventario/maestros/productos').catch(() => []),
        ClienteApi.get<PartidaItem[]>('/inventario/maestros/partidas').catch(() => []),
      ]);

      const listaAlmacenes = dataAlm || [];
      setAlmacenes(listaAlmacenes);
      setExistencias(dataExist || []);
      setMovimientos(dataMov || []);
      setBloqueos(dataBloq || []);
      setProductos(dataProd || []);
      setPartidas(dataPart || []);

      // Si no hay almacén seleccionado y hay disponibles, seleccionar el primero
      if (listaAlmacenes.length > 0 && !almacenSeleccionadoId) {
        setAlmacenSeleccionadoId(listaAlmacenes[0].id);
      }
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    cargarDatos();
  }, []);

  // Cargar plano y ubicaciones cuando cambia el almacén seleccionado
  const cargarPlanoAlmacen = async (almId: string) => {
    if (!almId) return;
    setCargandoPlano(true);
    try {
      const [dataUbic, dataZonas] = await Promise.all([
        ClienteApi.get<UbicacionItem[]>(`/almacenes/${almId}/ubicaciones`).catch(() => []),
        ClienteApi.get<ZonaItem[]>(`/almacenes/${almId}/zonas`).catch(() => []),
      ]);

      setUbicacionesAlmacen(dataUbic || []);
      setZonasAlmacen(dataZonas || []);
    } finally {
      setCargandoPlano(false);
    }
  };

  useEffect(() => {
    if (almacenSeleccionadoId) {
      cargarPlanoAlmacen(almacenSeleccionadoId);
      setCeldasSeleccionadasIds([]);
      setCeldaInspeccionada(null);
    }
  }, [almacenSeleccionadoId]);

  // Almacén activo
  const almacenActivo = useMemo(() => {
    return almacenes.find((a) => a.id === almacenSeleccionadoId) || almacenes[0] || null;
  }, [almacenes, almacenSeleccionadoId]);

  // Mapa de existencias por Ubicación ID (para colorear y validar celdas ocupadas)
  const mapaExistenciasPorUbicacion = useMemo(() => {
    const mapa = new Map<string, DisponibilidadItem>();
    for (const item of existencias) {
      if (Number(item.cantidadTotal) > 0) {
        mapa.set(item.ubicacionId, item);
      }
    }
    return mapa;
  }, [existencias]);

  // Mapa de bloqueos por Ubicación ID
  const mapaBloqueosPorUbicacion = useMemo(() => {
    const mapa = new Map<string, BloqueoItem>();
    for (const b of bloqueos) {
      if (b.estaActivo) {
        mapa.set(b.ubicacionId, b);
      }
    }
    return mapa;
  }, [bloqueos]);

  // Totales KPI generales
  const totalStock = useMemo(() => {
    return existencias.reduce((acc, curr) => acc + Number(curr.cantidadTotal), 0);
  }, [existencias]);

  const totalDisponible = useMemo(() => {
    return existencias.reduce((acc, curr) => acc + Number(curr.cantidadDisponible), 0);
  }, [existencias]);

  const totalBloqueado = useMemo(() => {
    return existencias.reduce((acc, curr) => acc + Number(curr.cantidadBloqueada), 0);
  }, [existencias]);

  // Estimación de métricas de llenado por almacén
  const metricasLlenadoPorAlmacen = useMemo(() => {
    return almacenes.map((alm) => {
      const ubcs = existencias.filter((e) => e.almacenId === alm.id);
      const totalExistencias = ubcs.reduce((acc, curr) => acc + Number(curr.cantidadTotal), 0);
      const ubcsOcupadas = ubcs.filter((e) => Number(e.cantidadTotal) > 0).length;

      const celdasConfiguradas = ubicacionesAlmacen.filter((u) => u.almacenId === alm.id).length || (ubcsOcupadas > 0 ? ubcsOcupadas + 10 : 24);
      const porcentaje = celdasConfiguradas > 0 ? Math.min(100, Math.round((ubcsOcupadas / celdasConfiguradas) * 100)) : 0;

      return {
        almacen: alm,
        totalExistencias,
        celdasConfiguradas,
        celdasOcupadas: ubcsOcupadas,
        celdasLibres: Math.max(0, celdasConfiguradas - ubcsOcupadas),
        porcentajeLlenado: porcentaje,
      };
    });
  }, [almacenes, existencias, ubicacionesAlmacen]);

  // Inicializar cuadrícula base si el almacén no tiene celdas
  const manejarInicializarCuadricula = async () => {
    if (!almacenActivo) return;
    setGuardando(true);
    setErrorAccion(null);
    try {
      let zonaId = zonasAlmacen[0]?.id;
      if (!zonaId) {
        const nuevaZona = await ClienteApi.post<ZonaItem>(`/almacenes/${almacenActivo.id}/zonas`, {
          codigo: 'Z-ALM',
          nombre: 'Zona Principal de Almacenamiento',
          finalidad: 'almacenamiento',
        });
        zonaId = nuevaZona.id;
      }

      await ClienteApi.post(`/almacenes/${almacenActivo.id}/ubicaciones/generar-matriz`, {
        zonaId,
        prefijoCodigo: 'UBC',
        numeroColumnas: 6,
        numeroNiveles: 4,
      });

      notificarExito('Cuadrícula base de 24 celdas físicas inicializada con éxito.');
      cargarPlanoAlmacen(almacenActivo.id);
    } catch (err: any) {
      setErrorAccion(err.message || 'Error al generar la cuadrícula del depósito');
    } finally {
      setGuardando(false);
    }
  };

  // Manejador al hacer clic en una celda física del plano
  const manejarClicCelda = (ubc: UbicacionItem) => {
    const existenciaOcupada = mapaExistenciasPorUbicacion.get(ubc.id);

    if (modoPintura) {
      // MODO PINTURA / ASIGNACIÓN
      // VALIDACIÓN: No sobrepasar mercadería ya registrada
      if (existenciaOcupada) {
        setMensajeConflicto(
          `¡Espacio ocupado! La posición ${ubc.codigo} ya contiene ${Number(existenciaOcupada.cantidadTotal)} unidades de [${existenciaOcupada.codigoProducto}] ${existenciaOcupada.nombreProducto}. No se permite sobreponer mercancía.`
        );
        setTimeout(() => setMensajeConflicto(null), 4000);
        return;
      }

      if (mapaBloqueosPorUbicacion.has(ubc.id)) {
        setMensajeConflicto(`¡Posición bloqueada! La celda ${ubc.codigo} se encuentra en cuarentena.`);
        setTimeout(() => setMensajeConflicto(null), 4000);
        return;
      }

      if (celdasSeleccionadasIds.includes(ubc.id)) {
        setCeldasSeleccionadasIds((prev) => prev.filter((id) => id !== ubc.id));
      } else {
        setCeldasSeleccionadasIds((prev) => [...prev, ubc.id]);
        setMensajeConflicto(null);
      }
    } else {
      // MODO INSPECCIÓN
      setCeldaInspeccionada(ubc);
    }
  };

  // Iniciar flujo de asignación con color aleatorio distintivo
  const abrirPanelRegistro = () => {
    setPanelRegistroAbierto(true);
    setModoPintura(true);
    setColorPinturaActual(colorAleatorio());
    setCeldasSeleccionadasIds([]);
    setCeldaInspeccionada(null);
  };

  const cancelarPanelRegistro = () => {
    setPanelRegistroAbierto(false);
    setModoPintura(false);
    setCeldasSeleccionadasIds([]);
  };

  // Guardar asignación y movimiento de mercancía
  const manejarGuardarAsignacion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!almacenActivo) return;

    if (celdasSeleccionadasIds.length === 0) {
      notificarError('Debe seleccionar y pintar al menos una celda libre en el plano para asignar la mercadería.');
      return;
    }

    if (!formProductoId || !formCantidad || Number(formCantidad) <= 0) {
      notificarError('Seleccione el producto e indique una cantidad mayor a cero.');
      return;
    }

    setGuardando(true);
    setErrorAccion(null);

    try {
      let partidaIdFinal = formPartidaId;
      if (!partidaIdFinal) {
        const nuevaPartida = await ClienteApi.post<PartidaItem>('/inventario/maestros/partidas', {
          productoId: formProductoId,
          propietarioId: formPropietarioId || undefined,
          numeroLote: formNuevoLote.trim() || `LOTE-${Date.now().toString().slice(-6)}`,
        });
        partidaIdFinal = nuevaPartida.id;
      }

      const ubcDestinoId = celdasSeleccionadasIds[0];
      const claveIdemp = typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `mov-${Date.now()}`;

      await ClienteApi.post('/inventario/movimientos', {
        tipo: 'ingreso',
        partidaMercanciaId: partidaIdFinal,
        cantidad: Number(formCantidad),
        ubicacionDestinoId: ubcDestinoId,
        motivo: formMotivo.trim() || 'Ubicación física asignada en plano de depósito',
        claveIdempotencia: claveIdemp,
      });

      notificarExito(
        `¡Mercadería asignada con éxito! Se ubicaron ${formCantidad} unidades en la posición física.`
      );

      // Limpiar y regenerar nuevo color para permitir registrar más mercadería consecutivamente
      setColorPinturaActual(colorAleatorio());
      setCeldasSeleccionadasIds([]);
      setFormCantidad('');
      setFormNuevoLote('');

      await cargarDatos();
      if (almacenActivo) {
        await cargarPlanoAlmacen(almacenActivo.id);
      }
    } catch (err: any) {
      setErrorAccion(err.message || 'Error al registrar la asignación de mercadería');
    } finally {
      setGuardando(false);
    }
  };

  // Crear Almacén con Alta Progresiva
  const manejarCrearAlmacen = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorAccion(null);
    setGuardando(true);
    try {
      const nuevo = await ClienteApi.post<AlmacenItem>('/almacenes', {
        codigo: codigoAlm.trim() ? codigoAlm.trim().toUpperCase() : undefined,
        nombre: nombreAlm.trim(),
        direccion: direccionAlm.trim() || undefined,
        descripcion: descripcionAlm.trim() || undefined,
        largoMetros: largoAlm !== '' ? Number(largoAlm) : undefined,
        anchoMetros: anchoAlm !== '' ? Number(anchoAlm) : undefined,
        alturaMetros: alturaAlm !== '' ? Number(alturaAlm) : undefined,
      });

      setModalAlmacen(false);
      setCodigoAlm('');
      setNombreAlm('');
      setDireccionAlm('');
      setDescripcionAlm('');
      setLargoAlm('');
      setAnchoAlm('');
      setAlturaAlm('');
      setMostrarMasInfo(false);
      notificarExito('Almacén creado exitosamente con inicialización de plano');

      await cargarDatos();
      if (nuevo?.id) {
        setAlmacenSeleccionadoId(nuevo.id);
      }
    } catch (err: any) {
      setErrorAccion(err.message || 'No se pudo crear el almacén');
    } finally {
      setGuardando(false);
    }
  };

  // Liberar bloqueo
  const manejarLiberarBloqueo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modalLiberar || !motivoLib.trim()) return;
    setGuardando(true);
    try {
      await ClienteApi.post(`/inventario/bloqueos/${modalLiberar.id}/liberar`, {
        motivoLiberacion: motivoLib.trim(),
      });
      setModalLiberar(null);
      setMotivoLib('');
      notificarExito('Bloqueo liberado. El stock ha retornado a disponible.');
      cargarDatos();
    } catch (err: any) {
      setErrorAccion(err.message || 'Error al liberar el bloqueo');
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div className="space-y-6 pb-12">
      {/* MENSAJES DE ESTADO FLOTANTES */}
      {exitoAccion && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-3 rounded-2xl bg-emerald-600 px-5 py-3 text-white shadow-xl shadow-emerald-900/20 animate-in fade-in slide-in-from-bottom-4">
          <CheckCircle2 className="h-5 w-5 shrink-0" />
          <p className="text-xs font-semibold">{exitoAccion}</p>
        </div>
      )}

      {errorAccion && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-3 rounded-2xl bg-rose-600 px-5 py-3 text-white shadow-xl shadow-rose-900/20 animate-in fade-in slide-in-from-bottom-4">
          <AlertCircle className="h-5 w-5 shrink-0" />
          <p className="text-xs font-semibold">{errorAccion}</p>
        </div>
      )}

      {/* CABECERA PRINCIPAL */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-blue-100 px-3 py-1 text-xs font-bold text-blue-800 dark:bg-blue-950/80 dark:text-blue-300">
            <Boxes className="h-3.5 w-3.5" />
            <span>M03 · Gestión Integral de Depósito e Inventario</span>
          </div>
          <h1 className="mt-2 text-2xl font-black tracking-tight text-slate-900 dark:text-white">
            Plano Interactivo, Distribución y Control de Existencias
          </h1>
          <p className="text-xs text-slate-500">
            Modelado espacial 2D de almacenes, asignación de celdas por pintura sin sobreposición y reporte de llenado
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={abrirPanelRegistro}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-bold text-white shadow-md shadow-blue-600/30 transition hover:bg-blue-700"
          >
            <Paintbrush className="h-4 w-4" />
            <span>Ubicar Mercadería / Pintar Plano</span>
          </button>

          <button
            onClick={() => setModalAlmacen(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-slate-800 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-slate-700 dark:bg-slate-700"
          >
            <Plus className="h-4 w-4" />
            <span>Nuevo Almacén</span>
          </button>
        </div>
      </div>

      {/* TARJETAS KPI RESUMEN */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Existencias Físicas</span>
          <p className="mt-1.5 text-2xl font-black text-slate-900 dark:text-white">{totalStock.toLocaleString()}</p>
          <span className="mt-0.5 block text-[10px] text-slate-500">Unidades totales registradas</span>
        </div>

        <div className="rounded-2xl border border-emerald-100 bg-emerald-50/50 p-4 shadow-sm dark:border-emerald-950 dark:bg-emerald-950/20">
          <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">Disponibilidad Neta</span>
          <p className="mt-1.5 text-2xl font-black text-emerald-700 dark:text-emerald-300">{totalDisponible.toLocaleString()}</p>
          <span className="mt-0.5 block text-[10px] text-emerald-600 dark:text-emerald-400">Listas para despacho o picking</span>
        </div>

        <div className="rounded-2xl border border-amber-100 bg-amber-50/50 p-4 shadow-sm dark:border-amber-950 dark:bg-amber-950/20">
          <span className="text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">Stock Retenido</span>
          <p className="mt-1.5 text-2xl font-black text-amber-700 dark:text-amber-300">{totalBloqueado.toLocaleString()}</p>
          <span className="mt-0.5 block text-[10px] text-amber-600 dark:text-amber-400">{bloqueos.filter((b) => b.estaActivo).length} retención(es) activa(s)</span>
        </div>

        <div className="rounded-2xl border border-blue-100 bg-blue-50/50 p-4 shadow-sm dark:border-blue-950 dark:bg-blue-950/20">
          <span className="text-[11px] font-bold uppercase tracking-wider text-blue-700 dark:text-blue-400">Almacenes Operativos</span>
          <p className="mt-1.5 text-2xl font-black text-blue-700 dark:text-blue-300">{almacenes.length}</p>
          <span className="mt-0.5 block text-[10px] text-blue-600 dark:text-blue-400">Con distribución espacial 2D</span>
        </div>
      </div>

      {/* PESTAÑAS DE NAVEGACIÓN */}
      <div className="border-b border-slate-200 dark:border-slate-800">
        <nav className="flex space-x-6 overflow-x-auto">
          <button
            onClick={() => setTabActiva('plano')}
            className={`flex shrink-0 items-center gap-2 border-b-2 pb-3 text-xs font-bold transition ${
              tabActiva === 'plano'
                ? 'border-blue-600 text-blue-600 dark:border-blue-400 dark:text-blue-400'
                : 'border-transparent text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
            }`}
          >
            <Layers className="h-4 w-4" />
            <span>Plano Interactivo y Operación en Vivo</span>
          </button>

          <button
            onClick={() => setTabActiva('reporte-llenado')}
            className={`flex shrink-0 items-center gap-2 border-b-2 pb-3 text-xs font-bold transition ${
              tabActiva === 'reporte-llenado'
                ? 'border-blue-600 text-blue-600 dark:border-blue-400 dark:text-blue-400'
                : 'border-transparent text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
            }`}
          >
            <BarChart3 className="h-4 w-4" />
            <span>Reporte de Llenado de Almacenes</span>
          </button>

          <button
            onClick={() => setTabActiva('kardex')}
            className={`flex shrink-0 items-center gap-2 border-b-2 pb-3 text-xs font-bold transition ${
              tabActiva === 'kardex'
                ? 'border-blue-600 text-blue-600 dark:border-blue-400 dark:text-blue-400'
                : 'border-transparent text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
            }`}
          >
            <FileSpreadsheet className="h-4 w-4" />
            <span>Kardex y Asientos ({movimientos.length})</span>
          </button>

          <button
            onClick={() => setTabActiva('retenciones')}
            className={`flex shrink-0 items-center gap-2 border-b-2 pb-3 text-xs font-bold transition ${
              tabActiva === 'retenciones'
                ? 'border-blue-600 text-blue-600 dark:border-blue-400 dark:text-blue-400'
                : 'border-transparent text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
            }`}
          >
            <Lock className="h-4 w-4" />
            <span>Retenciones y Cuarentena ({bloqueos.length})</span>
          </button>

          <button
            onClick={() => setTabActiva('maestros')}
            className={`flex shrink-0 items-center gap-2 border-b-2 pb-3 text-xs font-bold transition ${
              tabActiva === 'maestros'
                ? 'border-blue-600 text-blue-600 dark:border-blue-400 dark:text-blue-400'
                : 'border-transparent text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
            }`}
          >
            <Tag className="h-4 w-4" />
            <span>Catálogo y Maestros ({productos.length})</span>
          </button>

          <button
            onClick={() => setTabActiva('almacenes')}
            className={`flex shrink-0 items-center gap-2 border-b-2 pb-3 text-xs font-bold transition ${
              tabActiva === 'almacenes'
                ? 'border-blue-600 text-blue-600 dark:border-blue-400 dark:text-blue-400'
                : 'border-transparent text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
            }`}
          >
            <Building className="h-4 w-4" />
            <span>Gestión de Almacenes ({almacenes.length})</span>
          </button>
        </nav>
      </div>

      {/* ========================================================================= */}
      {/* 1. SECCIÓN PRINCIPAL: PLANO INTERACTIVO Y OPERACIÓN EN VIVO               */}
      {/* ========================================================================= */}
      {tabActiva === 'plano' && (
        <div className="space-y-4">
          {/* BARRA DE SELECCIÓN DE ALMACÉN Y CONTROLES DEL PLANO */}
          <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 lg:flex-row lg:items-center lg:justify-between">
            {/* SELECTOR DE ALMACÉN */}
            <div className="flex flex-1 items-center gap-3">
              <div className="flex items-center gap-2">
                <Building className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Almacén:</label>
              </div>
              <select
                value={almacenSeleccionadoId}
                onChange={(e) => setAlmacenSeleccionadoId(e.target.value)}
                className="w-full max-w-sm rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                {almacenes.map((a) => (
                  <option key={a.id} value={a.id}>
                    [{a.codigo}] {a.nombre}
                  </option>
                ))}
              </select>

              {almacenActivo && (
                <span className="hidden items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 sm:inline-flex">
                  <CheckCircle2 className="h-3 w-3" />
                  <span>{ubicacionesAlmacen.length} celdas configuradas</span>
                </span>
              )}
            </div>

            {/* CONTROLES DE ZOOM Y MODO */}
            <div className="flex flex-wrap items-center gap-2">
              {/* Selector de Modo */}
              <div className="inline-flex rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    setModoPintura(false);
                    setPanelRegistroAbierto(false);
                  }}
                  className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                    !modoPintura
                      ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                      : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
                  }`}
                >
                  <Eye className="h-3.5 w-3.5" />
                  <span>Inspeccionar</span>
                </button>

                <button
                  type="button"
                  onClick={abrirPanelRegistro}
                  className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                    modoPintura
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
                  }`}
                >
                  <Paintbrush className="h-3.5 w-3.5" />
                  <span>Pintar / Asignar</span>
                </button>
              </div>

              {/* Botones de Zoom */}
              <div className="flex items-center rounded-xl border border-slate-200 bg-white p-0.5 dark:border-slate-700 dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(0.6, z - 0.2))}
                  title="Alejar vista (-)"
                  className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-700"
                >
                  <ZoomOut className="h-3.5 w-3.5" />
                </button>
                <span className="px-2 font-mono text-[11px] font-bold text-slate-600 dark:text-slate-300">
                  {Math.round(zoom * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(2.0, z + 0.2))}
                  title="Acercar vista (+)"
                  className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-700"
                >
                  <ZoomIn className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setZoom(1)}
                  title="Restablecer vista (100%)"
                  className="border-l border-slate-200 p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:border-slate-700 dark:hover:bg-slate-700"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* ALERTA DE CONFLICTO DE ESPACIO (SOBREPOSICIÓN DETECTADA) */}
          {mensajeConflicto && (
            <div className="flex items-center gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-rose-800 shadow-sm dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200 animate-in fade-in">
              <AlertTriangle className="h-5 w-5 shrink-0 text-rose-600 dark:text-rose-400" />
              <div>
                <p className="text-xs font-bold">Validación de Espacio Físico No Superable:</p>
                <p className="text-[11px]">{mensajeConflicto}</p>
              </div>
            </div>
          )}

          {/* CONTENEDOR PRINCIPAL: LIENZO DE PLANOS + PANELES LATERALES */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* LIENZO INTERACTIVO DEL PLANO (COLUMNA IZQUIERDA/CENTRAL) */}
            <div
              className={`rounded-3xl border border-slate-200 bg-slate-900/5 p-6 shadow-inner transition-all dark:border-slate-800 dark:bg-slate-950/60 ${
                panelRegistroAbierto || celdaInspeccionada ? 'lg:col-span-8' : 'lg:col-span-12'
              }`}
            >
              {/* BARRA INFORMATIVA DE MODO */}
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold text-blue-600 dark:text-blue-400">
                    {almacenActivo?.codigo || 'ALMACÉN'}
                  </span>
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    — {almacenActivo?.nombre}
                  </span>
                </div>

                <div className="flex items-center gap-3 text-[11px]">
                  <div className="flex items-center gap-1.5">
                    <span className="h-3 w-3 rounded-sm border border-slate-300 bg-white dark:border-slate-700 dark:bg-slate-800"></span>
                    <span className="text-slate-500">Libre</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="h-3 w-3 rounded-sm bg-blue-600"></span>
                    <span className="text-slate-500">Ocupada</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="h-3 w-3 rounded-sm bg-amber-500"></span>
                    <span className="text-slate-500">Retenida</span>
                  </div>
                  {modoPintura && (
                    <div className="flex items-center gap-1.5">
                      <span
                        className="h-3 w-3 rounded-sm ring-2 ring-blue-400"
                        style={{ backgroundColor: colorPinturaActual }}
                      ></span>
                      <span className="font-bold text-blue-600 dark:text-blue-400">Pintando</span>
                    </div>
                  )}
                </div>
              </div>

              {/* AREA DE RENDERIZADO DEL PLANO */}
              {cargandoPlano ? (
                <div className="flex h-96 items-center justify-center">
                  <div className="flex items-center gap-2 text-xs text-slate-400">
                    <RefreshCw className="h-4 w-4 animate-spin text-blue-600" />
                    <span>Cargando plano y celdas físicas del almacén...</span>
                  </div>
                </div>
              ) : ubicacionesAlmacen.length === 0 ? (
                /* ESTADO SIN CELDAS CONFIGURADAS */
                <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center dark:border-slate-800 dark:bg-slate-900">
                  <Layers className="h-12 w-12 text-slate-300 dark:text-slate-600" />
                  <h3 className="mt-3 text-sm font-bold text-slate-800 dark:text-white">
                    Este almacén no tiene cuadrícula de celdas inicializada
                  </h3>
                  <p className="mt-1 max-w-md text-xs text-slate-500">
                    Inicialice la cuadrícula física de posiciones para poder ubicar mercancía, pintar celdas y consultar el plano en tiempo real.
                  </p>
                  <button
                    onClick={manejarInicializarCuadricula}
                    disabled={guardando}
                    className="mt-5 inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-bold text-white shadow-md hover:bg-blue-700 disabled:opacity-50"
                  >
                    <Plus className="h-4 w-4" />
                    <span>Inicializar Cuadrícula Base (24 Celdas)</span>
                  </button>
                </div>
              ) : (
                /* PLANO CON CELDAS FÍSICAS RENDERIZADAS */
                <div className="overflow-auto rounded-2xl bg-slate-950/5 p-4 dark:bg-slate-900/60">
                  <div
                    className="transition-transform duration-150 origin-top-left"
                    style={{ transform: `scale(${zoom})`, minWidth: '600px' }}
                  >
                    {/* Marco del Edificio */}
                    <div className="relative rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50/50 p-6 shadow-sm dark:border-slate-700 dark:bg-slate-900/80">
                      {/* Cabecera del Plano / Medidas */}
                      <div className="absolute -top-3 left-6 rounded-full bg-slate-800 px-3 py-0.5 text-[10px] font-bold text-white shadow-sm">
                        Nivel PB — Planta Principal
                      </div>

                      <div className="mb-4 flex items-center justify-between text-[11px] text-slate-400">
                        <span>Zona: Almacenamiento General</span>
                        <span>{ubicacionesAlmacen.length} Posiciones Físicas Disponibles</span>
                      </div>

                      {/* MATRIZ DE CELDAS / PÍXELES */}
                      <div className="grid grid-cols-6 gap-3 sm:grid-cols-6 md:grid-cols-6 lg:grid-cols-8">
                        {ubicacionesAlmacen.map((ubc) => {
                          const itemExistencia = mapaExistenciasPorUbicacion.get(ubc.id);
                          const itemBloqueo = mapaBloqueosPorUbicacion.get(ubc.id);
                          const estaSeleccionadaParaPintar = celdasSeleccionadasIds.includes(ubc.id);
                          const estaOcupada = !!itemExistencia;
                          const estaBloqueada = !!itemBloqueo;

                          // Color asignado a la celda
                          let colorFondo = 'transparent';
                          let bordeEstilo = 'border-slate-300 dark:border-slate-700';

                          if (estaBloqueada) {
                            colorFondo = '#F59E0B'; // Ámbar
                            bordeEstilo = 'border-amber-600';
                          } else if (estaOcupada) {
                            colorFondo = colorPorCadena(itemExistencia.productoId || itemExistencia.nombreProducto);
                            bordeEstilo = 'border-blue-700';
                          } else if (estaSeleccionadaParaPintar) {
                            colorFondo = colorPinturaActual;
                            bordeEstilo = 'border-blue-500 ring-2 ring-blue-400 ring-offset-1 animate-pulse';
                          }

                          return (
                            <button
                              key={ubc.id}
                              type="button"
                              onClick={() => manejarClicCelda(ubc)}
                              className={`group relative flex h-24 flex-col justify-between rounded-xl border p-2 text-left shadow-sm transition hover:scale-105 hover:shadow-md ${bordeEstilo} ${
                                !estaOcupada && !estaBloqueada && !estaSeleccionadaParaPintar
                                  ? 'bg-white hover:border-blue-400 dark:bg-slate-800'
                                  : 'text-white'
                              }`}
                              style={
                                estaOcupada || estaBloqueada || estaSeleccionadaParaPintar
                                  ? { backgroundColor: colorFondo }
                                  : undefined
                              }
                            >
                              {/* Código de la celda */}
                              <div className="flex items-center justify-between">
                                <span
                                  className={`font-mono text-[10px] font-bold ${
                                    estaOcupada || estaBloqueada || estaSeleccionadaParaPintar
                                      ? 'text-white/90 drop-shadow'
                                      : 'text-slate-600 dark:text-slate-300'
                                  }`}
                                >
                                  {ubc.codigo}
                                </span>

                                {estaBloqueada ? (
                                  <Lock className="h-3 w-3 text-white" />
                                ) : estaOcupada ? (
                                  <Package className="h-3 w-3 text-white/90" />
                                ) : estaSeleccionadaParaPintar ? (
                                  <Check className="h-3 w-3 text-white" />
                                ) : (
                                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400"></span>
                                )}
                              </div>

                              {/* Información de mercancía si está ocupada */}
                              {estaOcupada ? (
                                <div className="mt-1">
                                  <p className="line-clamp-1 text-[10px] font-black leading-tight text-white drop-shadow">
                                    {itemExistencia.nombreProducto}
                                  </p>
                                  <span className="mt-0.5 inline-block rounded bg-black/25 px-1 py-0.5 font-mono text-[9px] font-bold text-white">
                                    {Number(itemExistencia.cantidadTotal)} uds
                                  </span>
                                </div>
                              ) : estaBloqueada ? (
                                <div className="mt-1">
                                  <span className="rounded bg-black/30 px-1 py-0.5 text-[9px] font-bold text-white">
                                    En Cuarentena
                                  </span>
                                </div>
                              ) : estaSeleccionadaParaPintar ? (
                                <div className="mt-1">
                                  <span className="rounded bg-black/25 px-1 py-0.5 text-[9px] font-bold text-white">
                                    Asignando
                                  </span>
                                </div>
                              ) : (
                                <div className="mt-1">
                                  <span className="text-[9px] font-medium text-slate-400 dark:text-slate-500">
                                    Libre
                                  </span>
                                </div>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* ================================================================= */}
            {/* PANEL LATERAL DERECHO: REGISTRO DE MERCANCÍA / PINTAR PLANO       */}
            {/* ================================================================= */}
            {panelRegistroAbierto && (
              <div className="rounded-3xl border border-blue-200 bg-white p-6 shadow-xl dark:border-blue-900/60 dark:bg-slate-900 lg:col-span-4 animate-in fade-in slide-in-from-right-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
                  <div className="flex items-center gap-2">
                    <div
                      className="h-4 w-4 rounded-full ring-2 ring-white shadow-sm"
                      style={{ backgroundColor: colorPinturaActual }}
                    ></div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      Ubicar Mercadería en Plano
                    </h3>
                  </div>
                  <button
                    onClick={cancelarPanelRegistro}
                    className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <form onSubmit={manejarGuardarAsignacion} className="mt-4 space-y-4">
                  {/* Color asignado para este ingreso */}
                  <div className="flex items-center justify-between rounded-xl bg-slate-50 p-2.5 dark:bg-slate-800/60">
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300">Color Asignado:</span>
                      <div
                        className="h-5 w-5 rounded-md shadow-sm"
                        style={{ backgroundColor: colorPinturaActual }}
                      ></div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setColorPinturaActual(colorAleatorio())}
                      className="text-[11px] font-bold text-blue-600 hover:underline dark:text-blue-400"
                    >
                      Generar otro color
                    </button>
                  </div>

                  {/* 1. Seleccionar Producto */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                      1. Producto a Almacenar *
                    </label>
                    <select
                      required
                      value={formProductoId}
                      onChange={(e) => {
                        setFormProductoId(e.target.value);
                        setFormPartidaId('');
                      }}
                      className="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    >
                      <option value="">Seleccione un producto...</option>
                      {productos.map((p) => (
                        <option key={p.id} value={p.id}>
                          [{p.codigoProducto}] {p.nombre} ({p.unidadMedidaCodigo})
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* 2. Lote o Partida */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                      2. Número de Lote / Partida
                    </label>
                    <input
                      type="text"
                      placeholder="ej. LOT-2026-A1 (o dejar vacío para autogenerar)"
                      value={formNuevoLote}
                      onChange={(e) => setFormNuevoLote(e.target.value)}
                      className="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    />
                  </div>

                  {/* 3. Cantidad Total */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                      3. Cantidad Total a Ingresar *
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      required
                      placeholder="ej. 50"
                      value={formCantidad}
                      onChange={(e) => setFormCantidad(e.target.value ? Number(e.target.value) : '')}
                      className="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    />
                  </div>

                  {/* 4. Asignación de Celdas Pintadas */}
                  <div className="rounded-2xl border border-blue-100 bg-blue-50/50 p-3.5 dark:border-blue-900/40 dark:bg-blue-950/20">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-blue-900 dark:text-blue-300">
                        4. Celdas Pintadas en Plano:
                      </span>
                      <span className="rounded-full bg-blue-600 px-2 py-0.5 font-mono text-[11px] font-bold text-white">
                        {celdasSeleccionadasIds.length} seleccionada(s)
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-blue-700 dark:text-blue-400">
                      Toca las celdas en blanco en el plano de la izquierda para asignar el espacio físico. No se permite sobreponer en celdas ocupadas.
                    </p>
                  </div>

                  {/* Botones de Acción */}
                  <div className="flex flex-col gap-2 pt-2">
                    <button
                      type="submit"
                      disabled={guardando || celdasSeleccionadasIds.length === 0 || !formProductoId || !formCantidad}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 py-2.5 text-xs font-bold text-white shadow-md shadow-blue-600/30 hover:bg-blue-700 disabled:opacity-50"
                    >
                      <Check className="h-4 w-4" />
                      <span>Confirmar y Guardar en Depósito</span>
                    </button>

                    <button
                      type="button"
                      onClick={cancelarPanelRegistro}
                      className="rounded-xl border border-slate-200 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-400"
                    >
                      Cancelar
                    </button>
                  </div>
                </form>
              </div>
            )}

            {/* ================================================================= */}
            {/* INSPECTOR DE CELDA AL HACER CLIC EN MODO INSPECCIÓN               */}
            {/* ================================================================= */}
            {!panelRegistroAbierto && celdaInspeccionada && (
              <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900 lg:col-span-4 animate-in fade-in slide-in-from-right-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
                  <div>
                    <span className="font-mono text-xs font-bold text-blue-600 dark:text-blue-400">
                      {celdaInspeccionada.codigo}
                    </span>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      Detalle de la Posición Física
                    </h3>
                  </div>
                  <button
                    onClick={() => setCeldaInspeccionada(null)}
                    className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="mt-4 space-y-4">
                  {/* Datos de la posición */}
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="rounded-xl bg-slate-50 p-2.5 dark:bg-slate-800/60">
                      <span className="text-[10px] text-slate-400">Almacén:</span>
                      <p className="font-bold text-slate-800 dark:text-slate-200">{almacenActivo?.nombre}</p>
                    </div>
                    <div className="rounded-xl bg-slate-50 p-2.5 dark:bg-slate-800/60">
                      <span className="text-[10px] text-slate-400">Nivel Estantería:</span>
                      <p className="font-bold text-slate-800 dark:text-slate-200">
                        Nivel {celdaInspeccionada.nivelEstanteria || 1}
                      </p>
                    </div>
                  </div>

                  {/* Contenido almacenado */}
                  {mapaExistenciasPorUbicacion.has(celdaInspeccionada.id) ? (
                    (() => {
                      const ex = mapaExistenciasPorUbicacion.get(celdaInspeccionada.id)!;
                      const col = colorPorCadena(ex.productoId || ex.nombreProducto);
                      return (
                        <div className="rounded-2xl border border-blue-100 bg-blue-50/50 p-4 dark:border-blue-900/40 dark:bg-blue-950/20">
                          <div className="flex items-center gap-2">
                            <span className="h-3.5 w-3.5 rounded-full shadow-sm" style={{ backgroundColor: col }}></span>
                            <span className="font-mono text-xs font-bold text-blue-800 dark:text-blue-300">
                              {ex.codigoProducto}
                            </span>
                          </div>

                          <h4 className="mt-1 text-sm font-black text-slate-900 dark:text-white">
                            {ex.nombreProducto}
                          </h4>

                          <div className="mt-3 space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                            <div className="flex justify-between">
                              <span className="text-slate-400">Lote:</span>
                              <span className="font-mono font-bold">{ex.numeroLote || 'Sin Lote'}</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-slate-400">Propietario:</span>
                              <span className="font-medium">{ex.propietarioNombre || 'Los Andes S.A.C.'}</span>
                            </div>
                            <div className="flex justify-between border-t border-blue-200 pt-1.5 dark:border-blue-900">
                              <span className="font-bold text-slate-700 dark:text-slate-300">Cantidad Total:</span>
                              <span className="font-mono text-sm font-black text-blue-700 dark:text-blue-300">
                                {Number(ex.cantidadTotal).toLocaleString()} uds
                              </span>
                            </div>
                            <div className="flex justify-between">
                              <span className="font-bold text-emerald-700 dark:text-emerald-400">Disponible:</span>
                              <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400">
                                {Number(ex.cantidadDisponible).toLocaleString()} uds
                              </span>
                            </div>
                          </div>
                        </div>
                      );
                    })()
                  ) : (
                    <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/50 p-6 text-center dark:border-slate-800 dark:bg-slate-800/40">
                      <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-500" />
                      <p className="mt-2 text-xs font-bold text-slate-800 dark:text-slate-200">
                        Posición física libre
                      </p>
                      <p className="mt-1 text-[11px] text-slate-400">
                        Esta celda no almacena mercadería y está disponible para nuevas asignaciones.
                      </p>

                      <button
                        type="button"
                        onClick={() => {
                          abrirPanelRegistro();
                          setCeldasSeleccionadasIds([celdaInspeccionada.id]);
                        }}
                        className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-blue-700"
                      >
                        <Paintbrush className="h-3.5 w-3.5" />
                        <span>Asignar Mercadería Aquí</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 2. REPORTE DE OCUPACIÓN Y LLENADO DE ALMACENES (TABLA CON ESTIMACIÓN)     */}
      {/* ========================================================================= */}
      {tabActiva === 'reporte-llenado' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Reporte de Capacidad y Estimación de Llenado de Almacenes
            </h2>
            <p className="text-xs text-slate-500">
              Evaluación porcentual de ocupación física basada en celdas utilizadas frente a la capacidad configurada.
            </p>
          </div>

          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-3.5">Código</th>
                  <th className="px-4 py-3.5">Depósito / Almacén</th>
                  <th className="px-4 py-3.5 text-center">Total Celdas</th>
                  <th className="px-4 py-3.5 text-center">Celdas Ocupadas</th>
                  <th className="px-4 py-3.5 text-center">Celdas Libres</th>
                  <th className="px-4 py-3.5">Tasa de Llenado Estimada</th>
                  <th className="px-4 py-3.5 text-right">Stock Físico (Uds)</th>
                  <th className="px-4 py-3.5 text-right">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {metricasLlenadoPorAlmacen.map((item) => (
                  <tr key={item.almacen.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3.5 font-mono font-bold text-blue-600 dark:text-blue-400">
                      {item.almacen.codigo}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="font-bold text-slate-900 dark:text-white">{item.almacen.nombre}</div>
                      <div className="text-[10px] text-slate-400">{item.almacen.direccion || 'Sin dirección registrada'}</div>
                    </td>
                    <td className="px-4 py-3.5 text-center font-mono font-bold text-slate-700 dark:text-slate-300">
                      {item.celdasConfiguradas}
                    </td>
                    <td className="px-4 py-3.5 text-center font-mono font-bold text-blue-600 dark:text-blue-400">
                      {item.celdasOcupadas}
                    </td>
                    <td className="px-4 py-3.5 text-center font-mono font-bold text-emerald-600 dark:text-emerald-400">
                      {item.celdasLibres}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="w-48">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-bold text-slate-700 dark:text-slate-300">
                            {item.porcentajeLlenado}%
                          </span>
                          <span className="text-[10px] text-slate-400">
                            {item.porcentajeLlenado > 80 ? 'Ocupación Alta' : item.porcentajeLlenado > 40 ? 'Media' : 'Disponible'}
                          </span>
                        </div>
                        <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${
                              item.porcentajeLlenado > 85
                                ? 'bg-rose-500'
                                : item.porcentajeLlenado > 60
                                ? 'bg-amber-500'
                                : 'bg-emerald-500'
                            }`}
                            style={{ width: `${item.porcentajeLlenado}%` }}
                          ></div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono font-black text-slate-900 dark:text-white">
                      {item.totalExistencias.toLocaleString()}
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <button
                        onClick={() => {
                          setAlmacenSeleccionadoId(item.almacen.id);
                          setTabActiva('plano');
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-700 hover:bg-blue-600 hover:text-white dark:bg-blue-950/60 dark:text-blue-300 dark:hover:bg-blue-600"
                      >
                        <Layers className="h-3.5 w-3.5" />
                        <span>Ver Plano</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 3. KARDEX Y ASIENTOS                                                      */}
      {/* ========================================================================= */}
      {tabActiva === 'kardex' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Kardex y Asientos de Doble Partida</h2>
            <p className="text-xs text-slate-500">Historial transaccional inmutable de movimientos de inventario.</p>
          </div>

          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-3.5">Fecha</th>
                  <th className="px-4 py-3.5">Tipo</th>
                  <th className="px-4 py-3.5">Motivo</th>
                  <th className="px-4 py-3.5">Detalle de Asientos</th>
                  <th className="px-4 py-3.5">Clave Idempotencia</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {movimientos.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-8 text-center text-xs text-slate-400">
                      Sin movimientos registrados.
                    </td>
                  </tr>
                ) : (
                  movimientos.map((m) => (
                    <tr key={m.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                      <td className="px-4 py-3 font-mono text-[11px] text-slate-500">
                        {new Date(m.fechaOperacion).toLocaleString()}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                            m.tipo === 'ingreso'
                              ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                              : m.tipo === 'salida'
                              ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                              : 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                          }`}
                        >
                          {m.tipo}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-900 dark:text-white">{m.motivo}</td>
                      <td className="px-4 py-3">
                        {m.asientos && m.asientos.length > 0 ? (
                          <div className="space-y-1">
                            {m.asientos.map((a) => (
                              <div key={a.id} className="text-[11px] text-slate-600 dark:text-slate-400">
                                <span className="font-bold">{a.nombreProducto}</span>: {a.cantidad} uds en {a.almacenNombre} ({a.codigoUbicacion})
                              </div>
                            ))}
                          </div>
                        ) : (
                          <span className="text-slate-400">Asiento estándar</span>
                        )}
                      </td>
                      <td className="px-4 py-3 font-mono text-[10px] text-slate-400 truncate max-w-xs">
                        {m.claveIdempotencia}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 4. RETENCIONES Y CUARENTENA                                               */}
      {/* ========================================================================= */}
      {tabActiva === 'retenciones' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">Retenciones y Cuarentena de Mercancía</h2>
              <p className="text-xs text-slate-500">Gestión de inmovilizaciones cautelares y levantamientos auditados.</p>
            </div>
            <button
              onClick={() => setModalBloqueo(true)}
              className="inline-flex items-center gap-2 rounded-xl bg-amber-600 px-4 py-2 text-xs font-bold text-white hover:bg-amber-700"
            >
              <Lock className="h-3.5 w-3.5" />
              <span>Registrar Retención</span>
            </button>
          </div>

          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-3.5">Artículo / Posición</th>
                  <th className="px-4 py-3.5 text-right">Cantidad Retenida</th>
                  <th className="px-4 py-3.5">Motivo de Retención</th>
                  <th className="px-4 py-3.5">Estado / Resolución</th>
                  <th className="px-4 py-3.5 text-right">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {bloqueos.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-8 text-center text-xs text-slate-400">
                      Sin retenciones ni inmovilizaciones registradas.
                    </td>
                  </tr>
                ) : (
                  bloqueos.map((b) => (
                    <tr key={b.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                      <td className="px-4 py-3">
                        <div className="font-bold text-slate-900 dark:text-white">{b.codigoProducto} - {b.nombreProducto}</div>
                        <div className="text-[11px] text-slate-500">{b.almacenNombre} · {b.codigoUbicacion}</div>
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-bold text-amber-600 dark:text-amber-400">
                        {Number(b.cantidad).toLocaleString()} uds
                      </td>
                      <td className="px-4 py-3 text-slate-700 dark:text-slate-300">{b.motivo}</td>
                      <td className="px-4 py-3 text-[11px]">
                        {b.fechaLiberacion ? (
                          <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                            Liberado el {new Date(b.fechaLiberacion).toLocaleDateString()}
                          </span>
                        ) : (
                          <span className="text-amber-600 dark:text-amber-400 font-bold">Vigente</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {b.estaActivo && (
                          <button
                            onClick={() => setModalLiberar(b)}
                            className="inline-flex items-center gap-1 rounded-xl bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-700 hover:bg-emerald-600 hover:text-white dark:bg-emerald-950/60 dark:text-emerald-300"
                          >
                            <Unlock className="h-3.5 w-3.5" />
                            <span>Liberar</span>
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 5. CATÁLOGO Y MAESTROS                                                    */}
      {/* ========================================================================= */}
      {tabActiva === 'maestros' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Catálogo Maestro de Artículos</h2>
            <p className="text-xs text-slate-500">Productos, unidades de medida y partidas aduaneras registradas.</p>
          </div>

          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-3.5">Código</th>
                  <th className="px-4 py-3.5">Descripción</th>
                  <th className="px-4 py-3.5">Categoría</th>
                  <th className="px-4 py-3.5">U.M.</th>
                  <th className="px-4 py-3.5">Trazabilidad</th>
                  <th className="px-4 py-3.5">Estado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {productos.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3 font-mono font-bold text-blue-600 dark:text-blue-400">{p.codigoProducto}</td>
                    <td className="px-4 py-3 font-medium text-slate-900 dark:text-white">{p.nombre}</td>
                    <td className="px-4 py-3 text-slate-500">{p.categoriaNombre || 'General'}</td>
                    <td className="px-4 py-3 font-mono text-slate-700 dark:text-slate-300">{p.unidadMedidaCodigo}</td>
                    <td className="px-4 py-3">
                      <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                        {p.requiereLote ? 'Exige Lote' : 'Estándar'}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                        <CheckCircle2 className="h-3 w-3" />
                        <span>Activo</span>
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 6. GESTIÓN DE ALMACENES (TARJETAS + ALTA PROGRESIVA)                      */}
      {/* ========================================================================= */}
      {tabActiva === 'almacenes' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">Listado y Configuración de Almacenes</h2>
              <p className="text-xs text-slate-500">Gestión de depósitos y acceso a modelado espacial CAD 2D/3D.</p>
            </div>
            <button
              onClick={() => setModalAlmacen(true)}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Nuevo Almacén</span>
            </button>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {almacenes.map((alm) => (
              <div
                key={alm.id}
                className="group relative rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-blue-500 hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-blue-600 dark:text-blue-400">{alm.codigo}</span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                    <CheckCircle2 className="h-3 w-3" />
                    <span>Activo</span>
                  </span>
                </div>

                <h3 className="mt-3 text-base font-bold text-slate-900 dark:text-white">{alm.nombre}</h3>
                {alm.direccion && (
                  <p className="mt-1 flex items-center gap-1 text-xs text-slate-500">
                    <MapPin className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{alm.direccion}</span>
                  </p>
                )}

                <div className="mt-6 flex items-center justify-between gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
                  <span className="text-[11px] text-slate-400">Revisión v{alm.versionFila}</span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setAlmacenSeleccionadoId(alm.id);
                        setTabActiva('plano');
                      }}
                      className="inline-flex items-center gap-1 rounded-xl bg-emerald-50 px-2.5 py-1.5 text-[11px] font-bold text-emerald-700 hover:bg-emerald-600 hover:text-white dark:bg-emerald-950/60 dark:text-emerald-300"
                    >
                      <Layers className="h-3 w-3" />
                      <span>Ver en Plano</span>
                    </button>
                    <Link
                      href={`/inventario-deposito/editor-plano?almacenId=${alm.id}`}
                      className="inline-flex items-center gap-1 rounded-xl bg-blue-50 px-2.5 py-1.5 text-[11px] font-bold text-blue-700 hover:bg-blue-600 hover:text-white dark:bg-blue-950/60 dark:text-blue-300"
                    >
                      <Sparkles className="h-3 w-3" />
                      <span>Editor CAD</span>
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODALES ADICIONALES (CREAR ALMACÉN, BLOQUEO, LIBERAR)                    */}
      {/* ========================================================================= */}

      {/* MODAL CREAR ALMACÉN (ALTA PROGRESIVA M03) */}
      {modalAlmacen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">Registrar Nuevo Almacén</h2>
                <p className="text-[11px] text-slate-500">Alta progresiva: ingrese nombre y opcionalmente medidas iniciales.</p>
              </div>
              <button onClick={() => setModalAlmacen(false)} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800">✕</button>
            </div>
            <form onSubmit={manejarCrearAlmacen} className="mt-4 space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">Código</label>
                  <input
                    type="text"
                    placeholder="Auto (ej. ALM-01)"
                    value={codigoAlm}
                    onChange={(e) => setCodigoAlm(e.target.value.toUpperCase())}
                    className="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs uppercase text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                  <span className="text-[10px] text-slate-400">Opcional. Autogenerado si se omite.</span>
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">Nombre *</label>
                  <input
                    type="text"
                    required
                    placeholder="Centro de Distribución Lurín"
                    value={nombreAlm}
                    onChange={(e) => setNombreAlm(e.target.value)}
                    className="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                  <span className="text-[10px] text-slate-400">Identificador visible obligatorio.</span>
                </div>
              </div>

              {/* Medidas iniciales para plano */}
              <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-800/40">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-300">Dimensiones Físicas Iniciales</span>
                  <span className="text-[10px] font-semibold text-blue-600 dark:text-blue-400">Opcional para Borrador</span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block text-[10px] font-medium text-slate-500">Largo (m)</label>
                    <input
                      type="number"
                      step="0.1"
                      min="1"
                      placeholder="ej. 60"
                      value={largoAlm}
                      onChange={(e) => setLargoAlm(e.target.value ? Number(e.target.value) : '')}
                      className="mt-0.5 block w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-medium text-slate-500">Ancho (m)</label>
                    <input
                      type="number"
                      step="0.1"
                      min="1"
                      placeholder="ej. 40"
                      value={anchoAlm}
                      onChange={(e) => setAnchoAlm(e.target.value ? Number(e.target.value) : '')}
                      className="mt-0.5 block w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-medium text-slate-500">Altura (m)</label>
                    <input
                      type="number"
                      step="0.1"
                      min="1"
                      placeholder="ej. 8.5"
                      value={alturaAlm}
                      onChange={(e) => setAlturaAlm(e.target.value ? Number(e.target.value) : '')}
                      className="mt-0.5 block w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                    />
                  </div>
                </div>
              </div>

              {/* Acordeón Más Información */}
              <div>
                <button
                  type="button"
                  onClick={() => setMostrarMasInfo(!mostrarMasInfo)}
                  className="flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-blue-600 dark:text-slate-400 dark:hover:text-blue-400"
                >
                  <span>{mostrarMasInfo ? '▾ Ocultar más información' : '▸ Más información (Dirección y notas)'}</span>
                </button>

                {mostrarMasInfo && (
                  <div className="mt-3 space-y-3 rounded-2xl border border-slate-100 bg-slate-50/50 p-3.5 dark:border-slate-800 dark:bg-slate-800/20">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">Dirección Física</label>
                      <input
                        type="text"
                        placeholder="Av. Industrial 450, Lurín, Lima"
                        value={direccionAlm}
                        onChange={(e) => setDireccionAlm(e.target.value)}
                        className="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">Descripción</label>
                      <textarea
                        rows={2}
                        placeholder="Depósito para carga general y aduanera."
                        value={descripcionAlm}
                        onChange={(e) => setDescripcionAlm(e.target.value)}
                        className="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
                <button type="button" onClick={() => setModalAlmacen(false)} className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-300">Cancelar</button>
                <button type="submit" disabled={guardando} className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-50">Guardar Almacén</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL RETENCIÓN / BLOQUEO */}
      {modalBloqueo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">Registrar Retención / Cuarentena</h2>
              <button onClick={() => setModalBloqueo(false)} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800">✕</button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setGuardando(true);
                try {
                  await ClienteApi.post('/inventario/bloqueos', {
                    partidaMercanciaId: partidaBloqId,
                    ubicacionId: ubicacionBloqId,
                    cantidad: Number(cantidadBloq),
                    motivo: motivoBloq.trim(),
                  });
                  setModalBloqueo(false);
                  setPartidaBloqId('');
                  setUbicacionBloqId('');
                  setCantidadBloq('');
                  setMotivoBloq('');
                  notificarExito('Retención registrada exitosamente');
                  cargarDatos();
                } catch (err: any) {
                  setErrorAccion(err.message || 'Error al registrar retención');
                } finally {
                  setGuardando(false);
                }
              }}
              className="mt-4 space-y-4"
            >
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">Existencia a Retener *</label>
                <select
                  required
                  value={`${partidaBloqId}|${ubicacionBloqId}`}
                  onChange={(e) => {
                    const [pId, uId] = e.target.value.split('|');
                    setPartidaBloqId(pId || '');
                    setUbicacionBloqId(uId || '');
                  }}
                  className="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  <option value="|">Seleccione existencia...</option>
                  {existencias
                    .filter((ex) => Number(ex.cantidadDisponible) > 0)
                    .map((ex, idx) => (
                      <option key={`${ex.ubicacionId}-${idx}`} value={`${ex.partidaMercanciaId}|${ex.ubicacionId}`}>
                        [{ex.codigoProducto}] {ex.nombreProducto} · {ex.almacenNombre} ({ex.ubicacionCodigo}) - Disp: {ex.cantidadDisponible}
                      </option>
                    ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">Cantidad a Retener *</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  placeholder="ej. 10"
                  value={cantidadBloq}
                  onChange={(e) => setCantidadBloq(e.target.value ? Number(e.target.value) : '')}
                  className="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">Motivo / Causa Cautelar *</label>
                <textarea
                  required
                  rows={3}
                  placeholder="ej. Inspección aduanera SUNAT requerida según expediente"
                  value={motivoBloq}
                  onChange={(e) => setMotivoBloq(e.target.value)}
                  className="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
                <button type="button" onClick={() => setModalBloqueo(false)} className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-300">Cancelar</button>
                <button type="submit" disabled={guardando} className="rounded-xl bg-amber-600 px-4 py-2 text-xs font-bold text-white hover:bg-amber-700 disabled:opacity-50">Registrar Bloqueo</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL LIBERAR RETENCIÓN */}
      {modalLiberar && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">Liberar Mercancía Retenida</h2>
              <button onClick={() => setModalLiberar(null)} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800">✕</button>
            </div>
            <form onSubmit={manejarLiberarBloqueo} className="mt-4 space-y-4">
              <div className="rounded-xl bg-amber-50 p-3 text-xs text-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
                <p className="font-bold">Retención a liberar:</p>
                <p>{modalLiberar.nombreProducto} ({Number(modalLiberar.cantidad)} uds)</p>
                <p className="text-[10px] text-amber-600 dark:text-amber-400">Motivo de retención original: {modalLiberar.motivo}</p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">Motivo / Acta de Levantamiento *</label>
                <textarea
                  required
                  rows={3}
                  placeholder="ej. Conformidad de inspección física emitida por oficial aduanero"
                  value={motivoLib}
                  onChange={(e) => setMotivoLib(e.target.value)}
                  className="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
                <button type="button" onClick={() => setModalLiberar(null)} className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-300">Cancelar</button>
                <button type="submit" disabled={guardando} className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50">Confirmar Liberación</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
