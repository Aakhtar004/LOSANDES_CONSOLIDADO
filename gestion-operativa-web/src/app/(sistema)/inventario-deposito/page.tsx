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
} from 'lucide-react';

interface AlmacenItem {
  id: string;
  codigo: string;
  nombre: string;
  direccion: string | null;
  estaActivo: boolean;
  fechaCreacion: string;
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

type TabOperacion = 'almacenes' | 'existencias' | 'movimientos' | 'bloqueos' | 'maestros';

export default function PaginaInventarioDeposito() {
  const [tabActiva, setTabActiva] = useState<TabOperacion>('almacenes');
  const [cargando, setCargando] = useState(true);

  // Datos principales
  const [almacenes, setAlmacenes] = useState<AlmacenItem[]>([]);
  const [existencias, setExistencias] = useState<DisponibilidadItem[]>([]);
  const [movimientos, setMovimientos] = useState<MovimientoItem[]>([]);
  const [bloqueos, setBloqueos] = useState<BloqueoItem[]>([]);
  const [productos, setProductos] = useState<ProductoItem[]>([]);
  const [partidas, setPartidas] = useState<PartidaItem[]>([]);

  // Filtros
  const [filtroBusqueda, setFiltroBusqueda] = useState('');
  const [filtroAlmacen, setFiltroAlmacen] = useState<string>('todos');

  // Modales
  const [modalAlmacen, setModalAlmacen] = useState(false);
  const [modalMovimiento, setModalMovimiento] = useState(false);
  const [modalBloqueo, setModalBloqueo] = useState(false);
  const [modalLiberar, setModalLiberar] = useState<BloqueoItem | null>(null);
  const [modalProducto, setModalProducto] = useState(false);
  const [modalPartida, setModalPartida] = useState(false);
  const [movimientoSeleccionado, setMovimientoSeleccionado] = useState<MovimientoItem | null>(null);

  // Formularios
  const [codigoAlm, setCodigoAlm] = useState('');
  const [nombreAlm, setNombreAlm] = useState('');
  const [direccionAlm, setDireccionAlm] = useState('');

  // Form Movimiento
  const [tipoMov, setTipoMov] = useState<'ingreso' | 'salida' | 'traslado' | 'ajuste'>('ingreso');
  const [partidaMovId, setPartidaMovId] = useState('');
  const [cantidadMov, setCantidadMov] = useState<number | ''>('');
  const [ubicacionOrigenId, setUbicacionOrigenId] = useState('');
  const [ubicacionDestinoId, setUbicacionDestinoId] = useState('');
  const [motivoMov, setMotivoMov] = useState('');

  // Form Bloqueo
  const [partidaBloqId, setPartidaBloqId] = useState('');
  const [ubicacionBloqId, setUbicacionBloqId] = useState('');
  const [cantidadBloq, setCantidadBloq] = useState<number | ''>('');
  const [motivoBloq, setMotivoBloq] = useState('');

  // Form Liberación
  const [motivoLib, setMotivoLib] = useState('');

  // Estado UI
  const [guardando, setGuardando] = useState(false);
  const [errorAccion, setErrorAccion] = useState<string | null>(null);
  const [exitoAccion, setExitoAccion] = useState<string | null>(null);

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
      setAlmacenes(dataAlm || []);
      setExistencias(dataExist || []);
      setMovimientos(dataMov || []);
      setBloqueos(dataBloq || []);
      setProductos(dataProd || []);
      setPartidas(dataPart || []);
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    cargarDatos();
  }, []);

  const notificarExito = (msg: string) => {
    setExitoAccion(msg);
    setTimeout(() => setExitoAccion(null), 4000);
  };

  // Crear Almacén
  const manejarCrearAlmacen = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorAccion(null);
    setGuardando(true);
    try {
      await ClienteApi.post('/almacenes', {
        codigo: codigoAlm.trim().toUpperCase(),
        nombre: nombreAlm.trim(),
        direccion: direccionAlm.trim() || undefined,
      });
      setModalAlmacen(false);
      setCodigoAlm('');
      setNombreAlm('');
      setDireccionAlm('');
      notificarExito('Almacén creado exitosamente');
      cargarDatos();
    } catch (err: any) {
      setErrorAccion(err.message || 'No se pudo crear el almacén');
    } finally {
      setGuardando(false);
    }
  };

  // Registrar Movimiento
  const manejarRegistrarMovimiento = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorAccion(null);
    if (!partidaMovId || !cantidadMov || Number(cantidadMov) <= 0 || !motivoMov.trim()) {
      setErrorAccion('Todos los campos marcados con asterisco son requeridos');
      return;
    }

    setGuardando(true);
    try {
      const claveIdempotencia = crypto.randomUUID();
      await ClienteApi.post('/inventario/movimientos', {
        tipo: tipoMov,
        partidaMercanciaId: partidaMovId,
        cantidad: Number(cantidadMov),
        ubicacionOrigenId: tipoMov === 'ingreso' ? undefined : ubicacionOrigenId || undefined,
        ubicacionDestinoId: tipoMov === 'salida' ? undefined : ubicacionDestinoId || undefined,
        motivo: motivoMov.trim(),
        claveIdempotencia,
      });

      setModalMovimiento(false);
      setPartidaMovId('');
      setCantidadMov('');
      setUbicacionOrigenId('');
      setUbicacionDestinoId('');
      setMotivoMov('');
      notificarExito('Movimiento de inventario contabilizado exitosamente');
      cargarDatos();
    } catch (err: any) {
      setErrorAccion(err.message || 'Error contabilizando movimiento');
    } finally {
      setGuardando(false);
    }
  };

  // Registrar Bloqueo
  const manejarRegistrarBloqueo = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorAccion(null);
    if (!partidaBloqId || !ubicacionBloqId || !cantidadBloq || Number(cantidadBloq) <= 0 || !motivoBloq.trim()) {
      setErrorAccion('Complete todos los campos obligatorios del bloqueo');
      return;
    }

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
      notificarExito('Retención de inventario registrada exitosamente');
      cargarDatos();
    } catch (err: any) {
      setErrorAccion(err.message || 'Error registrando retención');
    } finally {
      setGuardando(false);
    }
  };

  // Liberar Bloqueo
  const manejarLiberarBloqueo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modalLiberar || !motivoLib.trim()) {
      setErrorAccion('El motivo de liberación es obligatorio');
      return;
    }

    setGuardando(true);
    try {
      await ClienteApi.post(`/inventario/bloqueos/${modalLiberar.id}/liberar`, {
        motivoLiberacion: motivoLib.trim(),
      });
      setModalLiberar(null);
      setMotivoLib('');
      notificarExito('Bloqueo liberado exitosamente');
      cargarDatos();
    } catch (err: any) {
      setErrorAccion(err.message || 'Error liberando retención');
    } finally {
      setGuardando(false);
    }
  };

  // Filtrado de existencias
  const existenciasFiltradas = useMemo(() => {
    return existencias.filter((ex) => {
      const coincideAlmacen = filtroAlmacen === 'todos' || ex.almacenId === filtroAlmacen;
      const texto = `${ex.codigoProducto} ${ex.nombreProducto} ${ex.ubicacionCodigo} ${ex.numeroLote || ''} ${ex.numeroSerie || ''}`.toLowerCase();
      const coincideTexto = !filtroBusqueda || texto.includes(filtroBusqueda.toLowerCase());
      return coincideAlmacen && coincideTexto;
    });
  }, [existencias, filtroAlmacen, filtroBusqueda]);

  // KPIs
  const totalStock = existencias.reduce((sum, item) => sum + Number(item.cantidadTotal), 0);
  const totalBloqueado = existencias.reduce((sum, item) => sum + Number(item.cantidadBloqueada), 0);
  const totalDisponible = existencias.reduce((sum, item) => sum + Number(item.cantidadDisponible), 0);
  const totalBloqueosActivos = bloqueos.filter((b) => b.estaActivo).length;

  if (cargando) {
    return (
      <div className="flex h-96 items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-blue-600 border-t-transparent" />
          <p className="text-sm text-slate-500">Cargando gestión de inventario y depósito...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Alertas */}
      {exitoAccion && (
        <div className="flex items-center gap-2 rounded-2xl bg-emerald-50 p-4 text-xs font-semibold text-emerald-800 shadow-sm dark:bg-emerald-950/60 dark:text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>{exitoAccion}</span>
        </div>
      )}

      {errorAccion && (
        <div className="flex items-center gap-2 rounded-2xl bg-red-50 p-4 text-xs font-semibold text-red-800 shadow-sm dark:bg-red-950/60 dark:text-red-300">
          <AlertCircle className="h-4 w-4 shrink-0 text-red-600" />
          <span>{errorAccion}</span>
        </div>
      )}

      {/* Cabecera Principal */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-blue-100 px-3 py-1 text-xs font-bold text-blue-800 dark:bg-blue-950/80 dark:text-blue-300">
            <Boxes className="h-3.5 w-3.5" />
            <span>M03 · Gestión Integral de Depósito e Inventario</span>
          </div>
          <h1 className="mt-2 text-2xl font-black tracking-tight text-slate-900 dark:text-white">
            Control de Almacenes, Kardex y Existencias
          </h1>
          <p className="text-xs text-slate-500">
            Control espacial 2D/3D, asientos de doble partida contables, trazabilidad por lotes/series y retenciones
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => setModalMovimiento(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white shadow-md shadow-emerald-600/30 transition hover:bg-emerald-700"
          >
            <Plus className="h-4 w-4" />
            <span>Registrar Movimiento</span>
          </button>

          <button
            onClick={() => setModalBloqueo(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-amber-600 px-4 py-2.5 text-xs font-bold text-white shadow-md shadow-amber-600/30 transition hover:bg-amber-700"
          >
            <Lock className="h-4 w-4" />
            <span>Retener / Bloquear</span>
          </button>

          <button
            onClick={() => setModalAlmacen(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-bold text-white shadow-md shadow-blue-600/30 transition hover:bg-blue-700"
          >
            <Building className="h-4 w-4" />
            <span>Nuevo Almacén</span>
          </button>
        </div>
      </div>

      {/* Tarjetas KPI */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Existencias Totales</span>
          <p className="mt-2 text-2xl font-black text-slate-900 dark:text-white">{totalStock.toLocaleString()}</p>
          <span className="mt-1 block text-[10px] text-slate-500">Unidades físicas registradas</span>
        </div>

        <div className="rounded-2xl border border-emerald-100 bg-emerald-50/50 p-5 shadow-sm dark:border-emerald-950 dark:bg-emerald-950/20">
          <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">Disponibilidad Neta</span>
          <p className="mt-2 text-2xl font-black text-emerald-700 dark:text-emerald-300">{totalDisponible.toLocaleString()}</p>
          <span className="mt-1 block text-[10px] text-emerald-600 dark:text-emerald-400">Listas para despacho o picking</span>
        </div>

        <div className="rounded-2xl border border-amber-100 bg-amber-50/50 p-5 shadow-sm dark:border-amber-950 dark:bg-amber-950/20">
          <span className="text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">Stock Retenido</span>
          <p className="mt-2 text-2xl font-black text-amber-700 dark:text-amber-300">{totalBloqueado.toLocaleString()}</p>
          <span className="mt-1 block text-[10px] text-amber-600 dark:text-amber-400">{totalBloqueosActivos} retenciones vigentes</span>
        </div>

        <div className="rounded-2xl border border-blue-100 bg-blue-50/50 p-5 shadow-sm dark:border-blue-950 dark:bg-blue-950/20">
          <span className="text-[11px] font-bold uppercase tracking-wider text-blue-700 dark:text-blue-400">Depósitos Activos</span>
          <p className="mt-2 text-2xl font-black text-blue-700 dark:text-blue-300">{almacenes.length}</p>
          <span className="mt-1 block text-[10px] text-blue-600 dark:text-blue-400">Con modelado espacial 2D/3D</span>
        </div>
      </div>

      {/* Navegación por Pestañas */}
      <div className="border-b border-slate-200 dark:border-slate-800">
        <nav className="flex space-x-6">
          <button
            onClick={() => setTabActiva('almacenes')}
            className={`flex items-center gap-2 border-b-2 pb-3 text-xs font-bold transition ${
              tabActiva === 'almacenes'
                ? 'border-blue-600 text-blue-600 dark:border-blue-400 dark:text-blue-400'
                : 'border-transparent text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
            }`}
          >
            <Building className="h-4 w-4" />
            <span>Almacenes y Planos ({almacenes.length})</span>
          </button>

          <button
            onClick={() => setTabActiva('existencias')}
            className={`flex items-center gap-2 border-b-2 pb-3 text-xs font-bold transition ${
              tabActiva === 'existencias'
                ? 'border-blue-600 text-blue-600 dark:border-blue-400 dark:text-blue-400'
                : 'border-transparent text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
            }`}
          >
            <Package className="h-4 w-4" />
            <span>Disponibilidad en Vivo ({existencias.length})</span>
          </button>

          <button
            onClick={() => setTabActiva('movimientos')}
            className={`flex items-center gap-2 border-b-2 pb-3 text-xs font-bold transition ${
              tabActiva === 'movimientos'
                ? 'border-blue-600 text-blue-600 dark:border-blue-400 dark:text-blue-400'
                : 'border-transparent text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
            }`}
          >
            <FileSpreadsheet className="h-4 w-4" />
            <span>Kardex y Asientos ({movimientos.length})</span>
          </button>

          <button
            onClick={() => setTabActiva('bloqueos')}
            className={`flex items-center gap-2 border-b-2 pb-3 text-xs font-bold transition ${
              tabActiva === 'bloqueos'
                ? 'border-blue-600 text-blue-600 dark:border-blue-400 dark:text-blue-400'
                : 'border-transparent text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
            }`}
          >
            <Lock className="h-4 w-4" />
            <span>Retenciones / Cuarentena ({bloqueos.length})</span>
          </button>

          <button
            onClick={() => setTabActiva('maestros')}
            className={`flex items-center gap-2 border-b-2 pb-3 text-xs font-bold transition ${
              tabActiva === 'maestros'
                ? 'border-blue-600 text-blue-600 dark:border-blue-400 dark:text-blue-400'
                : 'border-transparent text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
            }`}
          >
            <Tag className="h-4 w-4" />
            <span>Catálogo y Maestros ({productos.length})</span>
          </button>
        </nav>
      </div>

      {/* CONTENIDO DE PESTAÑAS */}

      {/* 1. ALMACENES Y PLANOS */}
      {tabActiva === 'almacenes' && (
        <div className="space-y-6">
          {almacenes.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-12 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <Building className="mx-auto h-12 w-12 text-blue-600 dark:text-blue-400" />
              <h2 className="mt-4 text-base font-bold text-slate-900 dark:text-white">Sin almacenes configurados</h2>
              <p className="mt-2 text-xs text-slate-500">Configure su primer almacén para comenzar a modelar su distribución física.</p>
              <button
                onClick={() => setModalAlmacen(true)}
                className="mt-6 inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-blue-700"
              >
                <Plus className="h-4 w-4" />
                <span>Registrar Almacén</span>
              </button>
            </div>
          ) : (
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

                  <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4 dark:border-slate-800">
                    <span className="text-[11px] text-slate-400">Revisión v{alm.versionFila}</span>
                    <Link
                      href={`/inventario-deposito/editor-plano?almacenId=${alm.id}`}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-700 transition group-hover:bg-blue-600 group-hover:text-white dark:bg-blue-950/60 dark:text-blue-300 dark:group-hover:bg-blue-600"
                    >
                      <Layers className="h-3.5 w-3.5" />
                      <span>Abrir Editor 2D/3D</span>
                      <ArrowRight className="h-3 w-3" />
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 2. DISPONIBILIDAD EN VIVO */}
      {tabActiva === 'existencias' && (
        <div className="space-y-4">
          {/* Barra de Búsqueda y Filtro */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
              <input
                type="text"
                placeholder="Buscar por código de producto, nombre, ubicación o lote..."
                value={filtroBusqueda}
                onChange={(e) => setFiltroBusqueda(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-xs text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-white"
              />
            </div>

            <div className="flex items-center gap-3">
              <select
                value={filtroAlmacen}
                onChange={(e) => setFiltroAlmacen(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 focus:border-blue-600 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
              >
                <option value="todos">Todos los Almacenes</option>
                {almacenes.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.codigo} - {a.nombre}
                  </option>
                ))}
              </select>

              <button
                onClick={cargarDatos}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Actualizar</span>
              </button>
            </div>
          </div>

          {/* Tabla de Existencias */}
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-3.5">Almacén / Zona / Ubicación</th>
                  <th className="px-4 py-3.5">Producto</th>
                  <th className="px-4 py-3.5">Trazabilidad (Lote / Serie)</th>
                  <th className="px-4 py-3.5">Propietario</th>
                  <th className="px-4 py-3.5 text-right">Total Físico</th>
                  <th className="px-4 py-3.5 text-right">Retenido</th>
                  <th className="px-4 py-3.5 text-right">Disponible</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {existenciasFiltradas.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-8 text-center text-xs text-slate-400">
                      No se encontraron existencias físicas con los criterios seleccionados.
                    </td>
                  </tr>
                ) : (
                  existenciasFiltradas.map((ex, idx) => (
                    <tr key={`${ex.ubicacionId}-${ex.partidaMercanciaId}-${idx}`} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                      <td className="px-4 py-3 font-medium">
                        <div className="text-slate-900 dark:text-white font-bold">{ex.almacenNombre}</div>
                        <div className="text-[11px] text-slate-500 font-mono">
                          {ex.zonaCodigo} · <span className="text-blue-600 dark:text-blue-400 font-semibold">{ex.ubicacionCodigo}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-mono text-xs font-bold text-slate-900 dark:text-white">{ex.codigoProducto}</div>
                        <div className="text-slate-500">{ex.nombreProducto}</div>
                      </td>
                      <td className="px-4 py-3">
                        {ex.numeroLote && (
                          <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-0.5 font-mono text-[10px] text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                            Lote: {ex.numeroLote}
                          </span>
                        )}
                        {ex.numeroSerie && (
                          <span className="inline-flex items-center gap-1 rounded bg-blue-50 px-2 py-0.5 font-mono text-[10px] text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                            Serie: {ex.numeroSerie}
                          </span>
                        )}
                        {!ex.numeroLote && !ex.numeroSerie && <span className="text-slate-400 text-[11px]">—</span>}
                      </td>
                      <td className="px-4 py-3 text-slate-600 dark:text-slate-400">
                        {ex.propietarioNombre || 'Stock Propio'}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-bold text-slate-900 dark:text-white">
                        {Number(ex.cantidadTotal).toLocaleString()} {ex.unidadMedidaCodigo}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-bold text-amber-600 dark:text-amber-400">
                        {Number(ex.cantidadBloqueada) > 0 ? `${Number(ex.cantidadBloqueada).toLocaleString()} ${ex.unidadMedidaCodigo}` : '0'}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-bold text-emerald-600 dark:text-emerald-400">
                        {Number(ex.cantidadDisponible).toLocaleString()} {ex.unidadMedidaCodigo}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 3. KARDEX Y MOVIMIENTOS */}
      {tabActiva === 'movimientos' && (
        <div className="space-y-4">
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-3.5">Tipo Operación</th>
                  <th className="px-4 py-3.5">Fecha / Hora</th>
                  <th className="px-4 py-3.5">Motivo y Justificación</th>
                  <th className="px-4 py-3.5">Registrado Por</th>
                  <th className="px-4 py-3.5 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {movimientos.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-8 text-center text-xs text-slate-400">
                      Sin movimientos de inventario registrados.
                    </td>
                  </tr>
                ) : (
                  movimientos.map((m) => (
                    <tr key={m.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                      <td className="px-4 py-3 font-semibold">
                        {m.tipo === 'ingreso' && (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-bold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                            <ArrowDownLeft className="h-3 w-3" />
                            <span>INGRESO</span>
                          </span>
                        )}
                        {m.tipo === 'salida' && (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-2.5 py-1 text-[10px] font-bold text-red-700 dark:bg-red-950/60 dark:text-red-300">
                            <ArrowUpRight className="h-3 w-3" />
                            <span>SALIDA</span>
                          </span>
                        )}
                        {m.tipo === 'traslado' && (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-2.5 py-1 text-[10px] font-bold text-blue-700 dark:bg-blue-950/60 dark:text-blue-300">
                            <RefreshCw className="h-3 w-3" />
                            <span>TRASLADO</span>
                          </span>
                        )}
                        {m.tipo === 'ajuste' && (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-1 text-[10px] font-bold text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
                            <RotateCcw className="h-3 w-3" />
                            <span>AJUSTE</span>
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-600 dark:text-slate-400 font-mono text-[11px]">
                        {new Date(m.fechaOperacion).toLocaleString('es-PE')}
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-900 dark:text-white">
                        {m.motivo}
                      </td>
                      <td className="px-4 py-3 text-slate-500 text-[11px]">
                        {m.usuarioCreacionNombre || 'Administrador'}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          onClick={async () => {
                            const det = await ClienteApi.get<MovimientoItem>(`/inventario/movimientos/${m.id}`);
                            setMovimientoSeleccionado(det);
                          }}
                          className="inline-flex items-center gap-1 font-bold text-blue-600 hover:text-blue-700 dark:text-blue-400 text-xs"
                        >
                          <span>Ver Asientos</span>
                          <ArrowRight className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 4. RETENCIONES / CUARENTENA */}
      {tabActiva === 'bloqueos' && (
        <div className="space-y-4">
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-3.5">Estado</th>
                  <th className="px-4 py-3.5">Producto y Ubicación</th>
                  <th className="px-4 py-3.5 text-right">Cantidad Retenida</th>
                  <th className="px-4 py-3.5">Motivo Retención</th>
                  <th className="px-4 py-3.5">Liberación</th>
                  <th className="px-4 py-3.5 text-right">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {bloqueos.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-xs text-slate-400">
                      Sin retenciones ni stock en cuarentena.
                    </td>
                  </tr>
                ) : (
                  bloqueos.map((b) => (
                    <tr key={b.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                      <td className="px-4 py-3">
                        {b.estaActivo ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[10px] font-bold text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
                            <Lock className="h-3 w-3" />
                            <span>VIGENTE</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-400">
                            <Unlock className="h-3 w-3" />
                            <span>LIBERADO</span>
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-bold text-slate-900 dark:text-white">{b.codigoProducto} - {b.nombreProducto}</div>
                        <div className="text-[11px] text-slate-500">{b.almacenNombre} · Posición {b.codigoUbicacion}</div>
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-bold text-amber-600 dark:text-amber-400">
                        {Number(b.cantidad).toLocaleString()}
                      </td>
                      <td className="px-4 py-3 text-slate-700 dark:text-slate-300">
                        {b.motivo}
                      </td>
                      <td className="px-4 py-3 text-[11px] text-slate-500">
                        {b.fechaLiberacion ? (
                          <div>
                            <div className="font-semibold text-emerald-600 dark:text-emerald-400">Liberado: {new Date(b.fechaLiberacion).toLocaleDateString()}</div>
                            <div>{b.motivoLiberacion}</div>
                          </div>
                        ) : (
                          <span className="text-slate-400">Pendiente de resolución</span>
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

      {/* 5. CATÁLOGO Y MAESTROS */}
      {tabActiva === 'maestros' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Catálogo Maestro de Artículos</h2>
            <div className="flex gap-2">
              <button
                onClick={() => setModalPartida(true)}
                className="inline-flex items-center gap-2 rounded-xl bg-slate-800 px-3 py-2 text-xs font-bold text-white hover:bg-slate-700 dark:bg-slate-700"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Nueva Partida / Lote</span>
              </button>
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-3.5">Código</th>
                  <th className="px-4 py-3.5">Descripción</th>
                  <th className="px-4 py-3.5">Categoría</th>
                  <th className="px-4 py-3.5">U.M.</th>
                  <th className="px-4 py-3.5">Exigencias Trazabilidad</th>
                  <th className="px-4 py-3.5">Estado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {productos.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-xs text-slate-400">
                      Sin productos registrados en el catálogo.
                    </td>
                  </tr>
                ) : (
                  productos.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                      <td className="px-4 py-3 font-mono font-bold text-blue-600 dark:text-blue-400">{p.codigoProducto}</td>
                      <td className="px-4 py-3 font-medium text-slate-900 dark:text-white">{p.nombre}</td>
                      <td className="px-4 py-3 text-slate-500">{p.categoriaNombre || 'General'}</td>
                      <td className="px-4 py-3 font-mono text-slate-700 dark:text-slate-300">{p.unidadMedidaCodigo}</td>
                      <td className="px-4 py-3">
                        <div className="flex gap-1.5">
                          {p.requiereLote && (
                            <span className="rounded bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
                              LOTE
                            </span>
                          )}
                          {p.requiereSerie && (
                            <span className="rounded bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-blue-700 dark:bg-blue-950/60 dark:text-blue-300">
                              SERIE
                            </span>
                          )}
                          {!p.requiereLote && !p.requiereSerie && (
                            <span className="text-slate-400 text-[10px]">Estándar</span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                          <CheckCircle2 className="h-3 w-3" />
                          <span>Activo</span>
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* MODAL CREAR ALMACÉN */}
      {modalAlmacen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">Registrar Nuevo Almacén</h2>
              <button onClick={() => setModalAlmacen(false)} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800">✕</button>
            </div>
            <form onSubmit={manejarCrearAlmacen} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">Código *</label>
                <input
                  type="text"
                  required
                  placeholder="ALM-01"
                  value={codigoAlm}
                  onChange={(e) => setCodigoAlm(e.target.value.toUpperCase())}
                  className="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs uppercase text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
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
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">Dirección</label>
                <input
                  type="text"
                  placeholder="Av. Principal 123"
                  value={direccionAlm}
                  onChange={(e) => setDireccionAlm(e.target.value)}
                  className="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <div className="flex justify-end gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
                <button type="button" onClick={() => setModalAlmacen(false)} className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-300">Cancelar</button>
                <button type="submit" disabled={guardando} className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-50">Guardar Almacén</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL REGISTRAR MOVIMIENTO (KARDEX) */}
      {modalMovimiento && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">Registrar Movimiento de Inventario</h2>
              <button onClick={() => setModalMovimiento(false)} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800">✕</button>
            </div>
            <form onSubmit={manejarRegistrarMovimiento} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">Tipo de Movimiento *</label>
                <div className="mt-1 grid grid-cols-4 gap-2">
                  {(['ingreso', 'salida', 'traslado', 'ajuste'] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setTipoMov(t)}
                      className={`rounded-xl py-2 text-xs font-bold uppercase transition ${
                        tipoMov === t
                          ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30'
                          : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">Partida / Producto *</label>
                <select
                  required
                  value={partidaMovId}
                  onChange={(e) => setPartidaMovId(e.target.value)}
                  className="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  <option value="">Seleccione una partida...</option>
                  {partidas.map((p) => (
                    <option key={p.id} value={p.id}>
                      [{p.codigoProducto}] {p.nombreProducto} {p.numeroLote ? `(Lote: ${p.numeroLote})` : ''} {p.numeroSerie ? `(Serie: ${p.numeroSerie})` : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {tipoMov !== 'ingreso' && (
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">Ubicación Origen *</label>
                    <select
                      required
                      value={ubicacionOrigenId}
                      onChange={(e) => setUbicacionOrigenId(e.target.value)}
                      className="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    >
                      <option value="">Posición origen...</option>
                      {existencias.map((ex, idx) => (
                        <option key={`${ex.ubicacionId}-${idx}`} value={ex.ubicacionId}>
                          {ex.almacenNombre} · {ex.ubicacionCodigo} (Disp: {ex.cantidadDisponible})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {tipoMov !== 'salida' && (
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">Ubicación Destino *</label>
                    <select
                      required
                      value={ubicacionDestinoId}
                      onChange={(e) => setUbicacionDestinoId(e.target.value)}
                      className="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    >
                      <option value="">Posición destino...</option>
                      {existencias.map((ex, idx) => (
                        <option key={`dest-${ex.ubicacionId}-${idx}`} value={ex.ubicacionId}>
                          {ex.almacenNombre} · {ex.ubicacionCodigo}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">Cantidad *</label>
                <input
                  type="number"
                  step="0.000001"
                  min="0.000001"
                  required
                  placeholder="0.00"
                  value={cantidadMov}
                  onChange={(e) => setCantidadMov(e.target.value ? Number(e.target.value) : '')}
                  className="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">Motivo / Justificación *</label>
                <input
                  type="text"
                  required
                  placeholder="Recepción Orden de Compra OC-2026-01"
                  value={motivoMov}
                  onChange={(e) => setMotivoMov(e.target.value)}
                  className="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
                <button type="button" onClick={() => setModalMovimiento(false)} className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-300">Cancelar</button>
                <button type="submit" disabled={guardando} className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50">Contabilizar Asiento</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL REGISTRAR RETENCIÓN / BLOQUEO */}
      {modalBloqueo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">Retener / Bloquear Stock</h2>
              <button onClick={() => setModalBloqueo(false)} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800">✕</button>
            </div>
            <form onSubmit={manejarRegistrarBloqueo} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">Existencia a Retener *</label>
                <select
                  required
                  value={partidaBloqId && ubicacionBloqId ? `${partidaBloqId}___${ubicacionBloqId}` : ''}
                  onChange={(e) => {
                    const [pId, uId] = e.target.value.split('___');
                    setPartidaBloqId(pId || '');
                    setUbicacionBloqId(uId || '');
                  }}
                  className="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  <option value="">Seleccione stock disponible...</option>
                  {existencias.filter((ex) => Number(ex.cantidadDisponible) > 0).map((ex, idx) => (
                    <option key={`bloq-${idx}`} value={`${ex.partidaMercanciaId}___${ex.ubicacionId}`}>
                      [{ex.codigoProducto}] {ex.ubicacionCodigo} (Disponible: {ex.cantidadDisponible} {ex.unidadMedidaCodigo})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">Cantidad a Retener *</label>
                <input
                  type="number"
                  step="0.000001"
                  min="0.000001"
                  required
                  placeholder="0.00"
                  value={cantidadBloq}
                  onChange={(e) => setCantidadBloq(e.target.value ? Number(e.target.value) : '')}
                  className="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">Motivo de Retención / Cuarentena *</label>
                <input
                  type="text"
                  required
                  placeholder="Inspección de control de calidad o daño de empaque"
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

      {/* MODAL LIBERAR BLOQUEO */}
      {modalLiberar && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">Liberar Stock en Retención</h2>
              <button onClick={() => setModalLiberar(null)} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800">✕</button>
            </div>
            <form onSubmit={manejarLiberarBloqueo} className="mt-4 space-y-4">
              <div className="rounded-2xl bg-amber-50 p-3 text-xs text-amber-900 dark:bg-amber-950/50 dark:text-amber-300">
                <div className="font-bold">{modalLiberar.codigoProducto} - {modalLiberar.nombreProducto}</div>
                <div>Cantidad: <span className="font-mono font-bold">{modalLiberar.cantidad}</span> en {modalLiberar.almacenNombre} ({modalLiberar.codigoUbicacion})</div>
                <div className="mt-1 text-[11px] text-amber-700 dark:text-amber-400">Motivo retención: {modalLiberar.motivo}</div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">Motivo de Liberación *</label>
                <input
                  type="text"
                  required
                  placeholder="Inspección aprobada sin observaciones"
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

      {/* MODAL DETALLE DE ASIENTOS CONTABLES DE MOVIMIENTO */}
      {movimientoSeleccionado && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-2xl rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">Detalle de Asientos de Doble Partida</h2>
                <span className="font-mono text-[10px] text-slate-400">ID: {movimientoSeleccionado.id}</span>
              </div>
              <button onClick={() => setMovimientoSeleccionado(null)} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800">✕</button>
            </div>

            <div className="mt-4 space-y-4">
              <div className="grid grid-cols-2 gap-4 text-xs">
                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-400">Tipo de Operación</span>
                  <p className="font-bold uppercase text-slate-900 dark:text-white">{movimientoSeleccionado.tipo}</p>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-400">Fecha Operativa</span>
                  <p className="font-mono text-slate-900 dark:text-white">{new Date(movimientoSeleccionado.fechaOperacion).toLocaleString('es-PE')}</p>
                </div>
                <div className="col-span-2">
                  <span className="text-[10px] font-bold uppercase text-slate-400">Motivo</span>
                  <p className="text-slate-800 dark:text-slate-200">{movimientoSeleccionado.motivo}</p>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-800/60">
                <h4 className="text-xs font-bold text-slate-900 dark:text-white">Asientos Físicos Afectados</h4>
                <div className="mt-3 divide-y divide-slate-200 dark:divide-slate-700 text-xs">
                  {movimientoSeleccionado.asientos?.map((asiento, i) => (
                    <div key={asiento.id || i} className="flex items-center justify-between py-2">
                      <div>
                        <div className="font-bold text-slate-900 dark:text-white">{asiento.codigoProducto} - {asiento.nombreProducto}</div>
                        <div className="text-[11px] text-slate-500">{asiento.almacenNombre} · Posición {asiento.codigoUbicacion}</div>
                      </div>
                      <div className={`font-mono font-black text-sm ${Number(asiento.cantidad) < 0 ? 'text-red-600 dark:text-red-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
                        {Number(asiento.cantidad) > 0 ? `+${Number(asiento.cantidad).toLocaleString()}` : Number(asiento.cantidad).toLocaleString()}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  onClick={() => setMovimientoSeleccionado(null)}
                  className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900"
                >
                  Cerrar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
