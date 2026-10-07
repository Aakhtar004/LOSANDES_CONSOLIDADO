'use client';

import React, { useState, useEffect } from 'react';
import { ClienteApi } from '@/compartido/cliente-api';
import { useAutenticacion } from '@/proveedores/proveedor-autenticacion';
import {
  Archive,
  FolderLock,
  Layers,
  Clock,
  CheckCircle2,
  AlertCircle,
  Plus,
  Search,
  Filter,
  RefreshCw,
  Building2,
  ArrowRightLeft,
  Share2,
  RotateCcw,
  Eye,
  X,
  History,
  MapPin,
  FileText,
  Calendar,
} from 'lucide-react';

interface ResumenArchivo {
  totalRegistros: number;
  disponibles: number;
  enPrestamo: number;
  archivados: number;
  prestamosVencidos: number;
  totalUbicaciones: number;
}

interface UbicacionArchivo {
  id: string;
  codigo: string;
  descripcion: string;
}

interface RegistroArchivo {
  id: string;
  codigo: string;
  titulo: string;
  clasificacion: string;
  fechaDocumento: string;
  ubicacionFisicaId: string | null;
  ubicacionCodigo?: string;
  ubicacionDescripcion?: string;
  conservarHasta: string | null;
  estado: 'disponible' | 'en_prestamo' | 'archivado';
  fechaCreacion: string;
}

interface MovimientoArchivo {
  id: string;
  tipo: 'entrada' | 'salida' | 'devolucion' | 'traslado';
  fechaOperacion: string;
  destinatario: string | null;
  finalidad: string;
  ubicacionOrigenCodigo?: string;
  ubicacionDestinoCodigo?: string;
  creadorNombre?: string;
}

interface PrestamoArchivo {
  id: string;
  registroArchivoId: string;
  nombrePrestatario: string;
  fechaLimite: string;
  fechaDevolucion: string | null;
  estaDevuelto: boolean;
  estaVencido: boolean;
  fechaCreacion: string;
}

interface DetalleRegistro extends RegistroArchivo {
  movimientos: MovimientoArchivo[];
  prestamos: PrestamoArchivo[];
}

export default function PaginaArchivoDocumental() {
  const { organizacionActiva } = useAutenticacion();

  // Estados principales
  const [tabActiva, setTabActiva] = useState<'catalogo' | 'prestamos' | 'ubicaciones' | 'movimientos'>('catalogo');
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [mensajeExito, setMensajeExito] = useState<string | null>(null);

  const [resumen, setResumen] = useState<ResumenArchivo>({
    totalRegistros: 0,
    disponibles: 0,
    enPrestamo: 0,
    archivados: 0,
    prestamosVencidos: 0,
    totalUbicaciones: 0,
  });

  const [registros, setRegistros] = useState<RegistroArchivo[]>([]);
  const [ubicaciones, setUbicaciones] = useState<UbicacionArchivo[]>([]);
  const [filtroEstado, setFiltroEstado] = useState('');
  const [filtroClasificacion, setFiltroClasificacion] = useState('');
  const [busqueda, setBusqueda] = useState('');

  // Detalle & Modales
  const [registroSeleccionado, setRegistroSeleccionado] = useState<DetalleRegistro | null>(null);
  const [cargandoDetalle, setCargandoDetalle] = useState(false);

  const [modalNuevoRegistro, setModalNuevoRegistro] = useState(false);
  const [modalNuevaUbicacion, setModalNuevaUbicacion] = useState(false);
  const [modalPrestar, setModalPrestar] = useState<{ abierto: boolean; registro: RegistroArchivo | null }>({ abierto: false, registro: null });
  const [modalDevolver, setModalDevolver] = useState<{ abierto: boolean; prestamoId: string | null }>({ abierto: false, prestamoId: null });
  const [modalTrasladar, setModalTrasladar] = useState<{ abierto: boolean; registro: RegistroArchivo | null }>({ abierto: false, registro: null });

  // Formularios
  const [formRegistro, setFormRegistro] = useState({
    codigo: '',
    titulo: '',
    clasificacion: 'CONTABILIDAD_FINANZAS',
    fechaDocumento: new Date().toISOString().slice(0, 10),
    ubicacionFisicaId: '',
    conservarHasta: '',
  });

  const [formUbicacion, setFormUbicacion] = useState({
    codigo: '',
    descripcion: '',
  });

  const [formPrestamo, setFormPrestamo] = useState({
    nombrePrestatario: '',
    fechaLimite: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString().slice(0, 16),
    finalidad: '',
  });

  const [formDevolucion, setFormDevolucion] = useState({
    observaciones: '',
  });

  const [formTraslado, setFormTraslado] = useState({
    ubicacionDestinoId: '',
    finalidad: '',
  });

  const cargarDatos = async () => {
    setCargando(true);
    setError(null);
    try {
      const resResumen = await ClienteApi.get<ResumenArchivo>('/archivo/resumen');
      setResumen(resResumen);

      const resUbc = await ClienteApi.get<UbicacionArchivo[]>('/archivo/ubicaciones');
      setUbicaciones(resUbc || []);

      const resReg = await ClienteApi.get<RegistroArchivo[]>('/archivo/registros', {
        estado: filtroEstado || undefined,
        clasificacion: filtroClasificacion || undefined,
        busqueda: busqueda || undefined,
      });
      setRegistros(resReg || []);

      if (registroSeleccionado) {
        await recargarDetalle(registroSeleccionado.id);
      }
    } catch (err: any) {
      setError(err.message || 'Error al cargar datos del archivo documental');
    } finally {
      setCargando(false);
    }
  };

  const recargarDetalle = async (id: string) => {
    setCargandoDetalle(true);
    try {
      const det = await ClienteApi.get<DetalleRegistro>(`/archivo/registros/${id}`);
      setRegistroSeleccionado(det);
    } catch (err: any) {
      setError(err.message || 'Error al cargar detalle del registro');
    } finally {
      setCargandoDetalle(false);
    }
  };

  useEffect(() => {
    if (organizacionActiva) {
      cargarDatos();
    }
  }, [organizacionActiva, filtroEstado, filtroClasificacion]);

  // Manejadores
  const handleCrearRegistro = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await ClienteApi.post('/archivo/registros', {
        ...formRegistro,
        ubicacionFisicaId: formRegistro.ubicacionFisicaId || undefined,
        conservarHasta: formRegistro.conservarHasta || undefined,
      });
      setMensajeExito('Expediente físico catalogado e ingresado a custodia');
      setModalNuevoRegistro(false);
      setFormRegistro({
        codigo: '',
        titulo: '',
        clasificacion: 'CONTABILIDAD_FINANZAS',
        fechaDocumento: new Date().toISOString().slice(0, 10),
        ubicacionFisicaId: '',
        conservarHasta: '',
      });
      cargarDatos();
    } catch (err: any) {
      setError(err.message || 'Error al crear registro de archivo');
    }
  };

  const handleCrearUbicacion = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await ClienteApi.post('/archivo/ubicaciones', formUbicacion);
      setMensajeExito('Ubicación física de archivo creada');
      setModalNuevaUbicacion(false);
      setFormUbicacion({ codigo: '', descripcion: '' });
      cargarDatos();
    } catch (err: any) {
      setError(err.message || 'Error al crear ubicación');
    }
  };

  const handlePrestar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modalPrestar.registro) return;
    setError(null);
    try {
      await ClienteApi.post(`/archivo/registros/${modalPrestar.registro.id}/prestamos`, {
        ...formPrestamo,
        fechaLimite: new Date(formPrestamo.fechaLimite).toISOString(),
      });
      setMensajeExito('Préstamo registrado exitosamente');
      setModalPrestar({ abierto: false, registro: null });
      setFormPrestamo({
        nombrePrestatario: '',
        fechaLimite: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString().slice(0, 16),
        finalidad: '',
      });
      cargarDatos();
    } catch (err: any) {
      setError(err.message || 'Error al registrar préstamo');
    }
  };

  const handleDevolver = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modalDevolver.prestamoId) return;
    setError(null);
    try {
      await ClienteApi.post(`/archivo/prestamos/${modalDevolver.prestamoId}/devolucion`, formDevolucion);
      setMensajeExito('Devolución conforme de expediente procesada');
      setModalDevolver({ abierto: false, prestamoId: null });
      setFormDevolucion({ observaciones: '' });
      cargarDatos();
    } catch (err: any) {
      setError(err.message || 'Error al registrar devolución');
    }
  };

  const handleTrasladar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modalTrasladar.registro) return;
    setError(null);
    try {
      await ClienteApi.post(`/archivo/registros/${modalTrasladar.registro.id}/traslado`, formTraslado);
      setMensajeExito('Traslado físico de custodia ejecutado');
      setModalTrasladar({ abierto: false, registro: null });
      setFormTraslado({ ubicacionDestinoId: '', finalidad: '' });
      cargarDatos();
    } catch (err: any) {
      setError(err.message || 'Error al registrar traslado');
    }
  };

  return (
    <div className="space-y-6">
      {/* Encabezado */}
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
        <div>
          <div className="flex items-center gap-2">
            <span className="rounded bg-teal-100 px-2 py-0.5 text-xs font-semibold text-teal-800 dark:bg-teal-900/40 dark:text-teal-300">
              M06 · Sprint 2
            </span>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              Archivo Documental y Custodia Física
            </h1>
          </div>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Catalogación, custodia en estanterías, préstamos con vencimiento y trazabilidad inmutable de movimientos.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={cargarDatos}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 shadow-sm hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <RefreshCw className={`h-4 w-4 ${cargando ? 'animate-spin' : ''}`} />
            Actualizar
          </button>

          <button
            onClick={() => setModalNuevaUbicacion(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-teal-600 bg-white px-3 py-2 text-sm font-semibold text-teal-700 shadow-sm hover:bg-teal-50 dark:bg-slate-900 dark:text-teal-300"
          >
            <MapPin className="h-4 w-4" />
            Nueva Ubicación
          </button>

          <button
            onClick={() => setModalNuevoRegistro(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-teal-500"
          >
            <Plus className="h-4 w-4" />
            Catalogar Expediente
          </button>
        </div>
      </div>

      {/* Alertas */}
      {error && (
        <div className="flex items-center gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
          <AlertCircle className="h-5 w-5 shrink-0" />
          <p>{error}</p>
        </div>
      )}

      {mensajeExito && (
        <div className="flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="h-5 w-5 shrink-0" />
            <p>{mensajeExito}</p>
          </div>
          <button onClick={() => setMensajeExito(null)} className="text-xs font-semibold underline">
            Cerrar
          </button>
        </div>
      )}

      {/* Tarjetas de Métricas */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <span className="text-xs font-medium uppercase text-slate-500">Total Custodia</span>
          <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">{resumen.totalRegistros}</p>
          <span className="text-xs text-slate-500">Expedientes físicos</span>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <span className="text-xs font-medium uppercase text-slate-500">Disponibles</span>
          <p className="mt-2 text-2xl font-bold text-emerald-600 dark:text-emerald-400">{resumen.disponibles}</p>
          <span className="text-xs text-emerald-600">En estantería</span>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <span className="text-xs font-medium uppercase text-slate-500">En Préstamo</span>
          <p className="mt-2 text-2xl font-bold text-amber-600 dark:text-amber-400">{resumen.enPrestamo}</p>
          <span className="text-xs text-slate-500">Fuera de custodia</span>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <span className="text-xs font-medium uppercase text-slate-500">Archivados</span>
          <p className="mt-2 text-2xl font-bold text-slate-600 dark:text-slate-400">{resumen.archivados}</p>
          <span className="text-xs text-slate-500">Pasivo definitivo</span>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <span className="text-xs font-medium uppercase text-slate-500">Préstamos Vencidos</span>
          <p className="mt-2 text-2xl font-bold text-red-600 dark:text-red-400">{resumen.prestamosVencidos}</p>
          <span className="text-xs text-red-500">Requerir retorno</span>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <span className="text-xs font-medium uppercase text-slate-500">Ubicaciones</span>
          <p className="mt-2 text-2xl font-bold text-teal-600 dark:text-teal-400">{resumen.totalUbicaciones}</p>
          <span className="text-xs text-slate-500">Estantes / Cajas</span>
        </div>
      </div>

      {/* Pestañas del Módulo */}
      <div className="border-b border-slate-200 dark:border-slate-800">
        <nav className="flex space-x-6">
          <button
            onClick={() => setTabActiva('catalogo')}
            className={`flex items-center gap-2 border-b-2 py-3 text-sm font-semibold ${
              tabActiva === 'catalogo'
                ? 'border-teal-600 text-teal-600 dark:border-teal-400 dark:text-teal-400'
                : 'border-transparent text-slate-500'
            }`}
          >
            <Archive className="h-4 w-4" />
            Catálogo de Custodia ({registros.length})
          </button>

          <button
            onClick={() => setTabActiva('ubicaciones')}
            className={`flex items-center gap-2 border-b-2 py-3 text-sm font-semibold ${
              tabActiva === 'ubicaciones'
                ? 'border-teal-600 text-teal-600 dark:border-teal-400 dark:text-teal-400'
                : 'border-transparent text-slate-500'
            }`}
          >
            <MapPin className="h-4 w-4" />
            Ubicaciones Físicas ({ubicaciones.length})
          </button>
        </nav>
      </div>

      {/* TAB 1: CATALOGO DE REGISTROS */}
      {tabActiva === 'catalogo' && (
        <div className="space-y-4">
          {/* Filtros */}
          <div className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-center">
            <div className="flex flex-1 items-center gap-2">
              <Search className="h-4 w-4 text-slate-400" />
              <input
                type="text"
                placeholder="Buscar por código de carpeta, título o clasificación..."
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && cargarDatos()}
                className="w-full bg-transparent text-sm text-slate-900 placeholder-slate-400 focus:outline-none dark:text-white"
              />
            </div>

            <div className="flex items-center gap-3">
              <select
                value={filtroEstado}
                onChange={(e) => setFiltroEstado(e.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                <option value="">Todos los Estados</option>
                <option value="disponible">Disponibles</option>
                <option value="en_prestamo">En Préstamo</option>
                <option value="archivado">Archivados</option>
              </select>

              <button
                onClick={cargarDatos}
                className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
              >
                Filtrar
              </button>
            </div>
          </div>

          {/* Tabla de Registros */}
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-800">
              <thead className="bg-slate-50 dark:bg-slate-800/50">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-500">Código</th>
                  <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-500">Título / Carpeta</th>
                  <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-500">Clasificación</th>
                  <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-500">Fecha Doc</th>
                  <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-500">Ubicación Física</th>
                  <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-500">Estado</th>
                  <th className="px-4 py-3 text-right text-xs font-medium uppercase tracking-wider text-slate-500">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {registros.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-xs text-slate-500">
                      No hay expedientes físicos registrados en el archivo.
                    </td>
                  </tr>
                ) : (
                  registros.map((reg) => (
                    <tr
                      key={reg.id}
                      onClick={() => recargarDetalle(reg.id)}
                      className="cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40"
                    >
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-sm font-bold text-teal-600 dark:text-teal-400">
                        {reg.codigo}
                      </td>
                      <td className="px-4 py-3 text-sm font-semibold text-slate-900 dark:text-white">
                        {reg.titulo}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
                        {reg.clasificacion}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-500">
                        {new Date(reg.fechaDocumento).toLocaleDateString()}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-indigo-600 dark:text-indigo-400">
                        {reg.ubicacionCodigo || 'Sin asignar'}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs">
                        {reg.estado === 'disponible' && (
                          <span className="rounded bg-emerald-100 px-2 py-0.5 font-semibold text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300">
                            Disponible
                          </span>
                        )}
                        {reg.estado === 'en_prestamo' && (
                          <span className="rounded bg-amber-100 px-2 py-0.5 font-semibold text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
                            En Préstamo
                          </span>
                        )}
                        {reg.estado === 'archivado' && (
                          <span className="rounded bg-slate-100 px-2 py-0.5 font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                            Archivado
                          </span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right text-xs">
                        <div className="flex items-center justify-end gap-2" onClick={(e) => e.stopPropagation()}>
                          {reg.estado === 'disponible' && (
                            <button
                              onClick={() => setModalPrestar({ abierto: true, registro: reg })}
                              className="inline-flex items-center gap-1 rounded bg-amber-600 px-2 py-1 font-semibold text-white hover:bg-amber-500"
                            >
                              <Share2 className="h-3 w-3" />
                              Prestar
                            </button>
                          )}
                          <button
                            onClick={() => setModalTrasladar({ abierto: true, registro: reg })}
                            className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-1 font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                          >
                            <ArrowRightLeft className="h-3 w-3" />
                            Trasladar
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: UBICACIONES FISICAS */}
      {tabActiva === 'ubicaciones' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">Estanterías y Cajas de Archivo</h3>
            <button
              onClick={() => setModalNuevaUbicacion(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-500"
            >
              <Plus className="h-3.5 w-3.5" />
              Nueva Ubicación
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {ubicaciones.map((ub) => (
              <div
                key={ub.id}
                className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-base font-bold text-teal-600 dark:text-teal-400">{ub.codigo}</span>
                  <MapPin className="h-4 w-4 text-slate-400" />
                </div>
                <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">{ub.descripcion}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* MODAL DETALLE EXPEDIENTE Y TRAZABILIDAD */}
      {registroSeleccionado && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="flex h-[85vh] w-full max-w-3xl flex-col rounded-2xl bg-white shadow-2xl dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-200 p-6 dark:border-slate-800">
              <div>
                <div className="flex items-center gap-3">
                  <span className="font-mono text-xl font-bold text-teal-600 dark:text-teal-400">
                    {registroSeleccionado.codigo}
                  </span>
                  <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-800 uppercase dark:bg-slate-800 dark:text-slate-200">
                    {registroSeleccionado.estado}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-500">{registroSeleccionado.titulo}</p>
              </div>

              <button
                onClick={() => setRegistroSeleccionado(null)}
                className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {/* Historial de Préstamos */}
              <div>
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">Préstamos Registrados</h4>
                <div className="mt-3 space-y-2">
                  {registroSeleccionado.prestamos.length === 0 ? (
                    <p className="text-xs text-slate-400">Sin historial de préstamos.</p>
                  ) : (
                    registroSeleccionado.prestamos.map((p) => (
                      <div
                        key={p.id}
                        className="flex items-center justify-between rounded-lg border border-slate-200 p-3 dark:border-slate-800"
                      >
                        <div>
                          <p className="text-xs font-bold text-slate-900 dark:text-white">{p.nombrePrestatario}</p>
                          <p className="text-[10px] text-slate-500">Límite: {new Date(p.fechaLimite).toLocaleString()}</p>
                        </div>
                        {p.estaDevuelto ? (
                          <span className="rounded bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-800">
                            Devuelto ({new Date(p.fechaDevolucion!).toLocaleDateString()})
                          </span>
                        ) : (
                          <button
                            onClick={() => setModalDevolver({ abierto: true, prestamoId: p.id })}
                            className="rounded bg-teal-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-teal-500"
                          >
                            Registrar Devolución
                          </button>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Trazabilidad de Movimientos */}
              <div>
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">Movimientos de Custodia (Inmutables)</h4>
                <div className="relative mt-3 space-y-3 border-l-2 border-slate-200 pl-4 dark:border-slate-800">
                  {registroSeleccionado.movimientos.map((m) => (
                    <div key={m.id} className="relative">
                      <div className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-teal-600 dark:border-slate-900" />
                      <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-xs dark:border-slate-800 dark:bg-slate-800/50">
                        <div className="flex items-center justify-between">
                          <span className="font-mono font-bold uppercase text-teal-700 dark:text-teal-300">{m.tipo}</span>
                          <span className="text-slate-400">{new Date(m.fechaOperacion).toLocaleString()}</span>
                        </div>
                        <p className="mt-1 text-slate-700 dark:text-slate-300">{m.finalidad}</p>
                        {m.destinatario && <p className="text-slate-500">Destinatario: {m.destinatario}</p>}
                        {m.ubicacionDestinoCodigo && (
                          <p className="text-indigo-600">Destino: {m.ubicacionDestinoCodigo}</p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL NUEVO REGISTRO */}
      {modalNuevoRegistro && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-lg rounded-xl bg-white p-6 shadow-xl dark:bg-slate-900">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">Catalogar Expediente Físico</h3>

            <form onSubmit={handleCrearRegistro} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">Código de Carpeta / Caja *</label>
                <input
                  type="text"
                  required
                  placeholder="Ej: EXP-2026-ADM-042"
                  value={formRegistro.codigo}
                  onChange={(e) => setFormRegistro({ ...formRegistro, codigo: e.target.value.toUpperCase() })}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 font-mono text-sm font-bold text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">Título / Descripción del Expediente *</label>
                <input
                  type="text"
                  required
                  placeholder="Ej: Guías de Remisión y Facturas de Importación Enero 2026"
                  value={formRegistro.titulo}
                  onChange={(e) => setFormRegistro({ ...formRegistro, titulo: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">Clasificación *</label>
                  <select
                    value={formRegistro.clasificacion}
                    onChange={(e) => setFormRegistro({ ...formRegistro, clasificacion: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  >
                    <option value="CONTABILIDAD_FINANZAS">Contabilidad y Finanzas</option>
                    <option value="ADUANAS_DESPACHOS">Aduanas y Despachos</option>
                    <option value="RECURSOS_HUMANOS">Recursos Humanos</option>
                    <option value="OPERACIONES_ALMACEN">Operaciones y Almacén</option>
                    <option value="LEGAL_CONTRATOS">Legal y Contratos</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">Fecha del Documento *</label>
                  <input
                    type="date"
                    required
                    value={formRegistro.fechaDocumento}
                    onChange={(e) => setFormRegistro({ ...formRegistro, fechaDocumento: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">Ubicación Física Inicial</label>
                <select
                  value={formRegistro.ubicacionFisicaId}
                  onChange={(e) => setFormRegistro({ ...formRegistro, ubicacionFisicaId: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  <option value="">Seleccione estantería o caja...</option>
                  {ubicaciones.map((ub) => (
                    <option key={ub.id} value={ub.id}>
                      {ub.codigo} - {ub.descripcion}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex justify-end gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setModalNuevoRegistro(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-500"
                >
                  Guardar en Custodia
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL PRESTAR */}
      {modalPrestar.abierto && modalPrestar.registro && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl dark:bg-slate-900">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">Registrar Préstamo de Expediente</h3>
            <p className="mt-1 text-xs text-slate-500">Expediente: <strong>{modalPrestar.registro.codigo}</strong></p>

            <form onSubmit={handlePrestar} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">Nombre del Prestatario *</label>
                <input
                  type="text"
                  required
                  placeholder="Ej: Ing. Jorge Alarcón (Auditoría)"
                  value={formPrestamo.nombrePrestatario}
                  onChange={(e) => setFormPrestamo({ ...formPrestamo, nombrePrestatario: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">Fecha y Hora Límite de Devolución *</label>
                <input
                  type="datetime-local"
                  required
                  value={formPrestamo.fechaLimite}
                  onChange={(e) => setFormPrestamo({ ...formPrestamo, fechaLimite: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">Finalidad del Préstamo *</label>
                <textarea
                  required
                  rows={2}
                  placeholder="Ej: Conciliación contable de fin de mes..."
                  value={formPrestamo.finalidad}
                  onChange={(e) => setFormPrestamo({ ...formPrestamo, finalidad: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              <div className="flex justify-end gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setModalPrestar({ abierto: false, registro: null })}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-500"
                >
                  Confirmar Préstamo
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL DEVOLVER */}
      {modalDevolver.abierto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl dark:bg-slate-900">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">Registrar Devolución Conforme</h3>

            <form onSubmit={handleDevolver} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">Observaciones de Entrega</label>
                <textarea
                  rows={3}
                  placeholder="Ej: Documentación devuelta íntegra y archivada en su ubicación asignada..."
                  value={formDevolucion.observaciones}
                  onChange={(e) => setFormDevolucion({ observaciones: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              <div className="flex justify-end gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setModalDevolver({ abierto: false, prestamoId: null })}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-500"
                >
                  Confirmar Devolución
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL TRASLADAR */}
      {modalTrasladar.abierto && modalTrasladar.registro && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl dark:bg-slate-900">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">Trasladar Custodia Física</h3>
            <p className="mt-1 text-xs text-slate-500">Expediente: <strong>{modalTrasladar.registro.codigo}</strong></p>

            <form onSubmit={handleTrasladar} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">Ubicación Destino *</label>
                <select
                  required
                  value={formTraslado.ubicacionDestinoId}
                  onChange={(e) => setFormTraslado({ ...formTraslado, ubicacionDestinoId: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  <option value="">Seleccione nueva estantería o caja...</option>
                  {ubicaciones.map((ub) => (
                    <option key={ub.id} value={ub.id}>
                      {ub.codigo} - {ub.descripcion}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">Motivo del Traslado *</label>
                <textarea
                  required
                  rows={2}
                  placeholder="Ej: Reubicación física por capacidad en estante..."
                  value={formTraslado.finalidad}
                  onChange={(e) => setFormTraslado({ ...formTraslado, finalidad: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              <div className="flex justify-end gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setModalTrasladar({ abierto: false, registro: null })}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
                >
                  Confirmar Traslado
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL NUEVA UBICACION */}
      {modalNuevaUbicacion && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl dark:bg-slate-900">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">Nueva Ubicación Física</h3>

            <form onSubmit={handleCrearUbicacion} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">Código de Ubicación *</label>
                <input
                  type="text"
                  required
                  placeholder="Ej: ESTANTE-A-01"
                  value={formUbicacion.codigo}
                  onChange={(e) => setFormUbicacion({ ...formUbicacion, codigo: e.target.value.toUpperCase() })}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 font-mono text-sm font-bold text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">Descripción *</label>
                <textarea
                  required
                  rows={2}
                  placeholder="Ej: Estantería metálica pasillo 2 - balda superior"
                  value={formUbicacion.descripcion}
                  onChange={(e) => setFormUbicacion({ ...formUbicacion, descripcion: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              <div className="flex justify-end gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setModalNuevaUbicacion(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-500"
                >
                  Guardar Ubicación
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
