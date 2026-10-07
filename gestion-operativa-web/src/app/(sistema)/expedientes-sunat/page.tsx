'use client';

import React, { useState, useEffect } from 'react';
import { ClienteApi } from '@/compartido/cliente-api';
import { useAutenticacion } from '@/proveedores/proveedor-autenticacion';
import {
  FileText,
  Clock,
  CheckCircle2,
  AlertCircle,
  Plus,
  Search,
  Filter,
  RefreshCw,
  Building2,
  ShieldCheck,
  Ban,
  FileCheck,
  Calendar,
  Lock,
  Download,
  Upload,
  ArrowRight,
  Eye,
  X,
  History,
} from 'lucide-react';

interface ResumenExpedientes {
  totalAbiertos: number;
  totalEnRevision: number;
  totalLiberados: number;
  totalCerrados: number;
  plazosPendientes: number;
  plazosVencidos: number;
}

interface ExpedienteAduanero {
  id: string;
  numeroExpediente: string;
  autoridad: string;
  fechaApertura: string;
  resumen: string;
  estado: 'abierto' | 'en_revision' | 'liberado' | 'cerrado';
  usuarioResponsableId: string | null;
  responsableNombre?: string;
  fechaCierre: string | null;
  fechaCreacion: string;
}

interface ActuacionExpediente {
  id: string;
  tipoActuacion: string;
  descripcion: string;
  fechaOperacion: string;
  creadorNombre?: string;
}

interface BloqueoExpediente {
  id: string;
  bloqueoId: string;
  motivoBloqueo?: string;
  productoNombre?: string;
  codigoProducto?: string;
  cantidadBloqueada?: number;
  ubicacionCodigo?: string;
  estadoBloqueo?: string;
}

interface DocumentoExpediente {
  id: string;
  documentoId: string;
  tituloDocumento?: string;
  nombreArchivo?: string;
  tamanoBytes?: number;
  tipoMime?: string;
}

interface PlazoExpediente {
  id: string;
  titulo: string;
  fechaLimite: string;
  anticipacionAlertaMinutos: number;
  fechaCumplimiento: string | null;
  asignadoNombre?: string;
  estaCumplido: boolean;
  estaVencido: boolean;
}

interface DetalleExpediente extends ExpedienteAduanero {
  actuaciones: ActuacionExpediente[];
  bloqueos: BloqueoExpediente[];
  documentos: DocumentoExpediente[];
  plazos: PlazoExpediente[];
}

export default function PaginaExpedientesSunat() {
  const { organizacionActiva } = useAutenticacion();

  // Estados
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [mensajeExito, setMensajeExito] = useState<string | null>(null);

  const [resumen, setResumen] = useState<ResumenExpedientes>({
    totalAbiertos: 0,
    totalEnRevision: 0,
    totalLiberados: 0,
    totalCerrados: 0,
    plazosPendientes: 0,
    plazosVencidos: 0,
  });

  const [expedientes, setExpedientes] = useState<ExpedienteAduanero[]>([]);
  const [filtroEstado, setFiltroEstado] = useState<string>('');
  const [busqueda, setBusqueda] = useState<string>('');

  // Detalle & Modales
  const [expedienteSeleccionado, setExpedienteSeleccionado] = useState<DetalleExpediente | null>(null);
  const [cargandoDetalle, setCargandoDetalle] = useState(false);
  const [subTabDetalle, setSubTabDetalle] = useState<'actuaciones' | 'plazos' | 'mercancia' | 'documentos'>('actuaciones');

  const [modalNuevoExpediente, setModalNuevoExpediente] = useState(false);
  const [modalNuevaActuacion, setModalNuevaActuacion] = useState(false);
  const [modalNuevoPlazo, setModalNuevoPlazo] = useState(false);
  const [modalCambioEstado, setModalCambioEstado] = useState<{
    abierto: boolean;
    nuevoEstado: 'abierto' | 'en_revision' | 'liberado' | 'cerrado';
  }>({ abierto: false, nuevoEstado: 'en_revision' });

  // Formularios
  const [formExpediente, setFormExpediente] = useState({
    numeroExpediente: '',
    autoridad: 'SUNAT - Intendencia de Aduana Marítima del Callao',
    fechaApertura: new Date().toISOString().slice(0, 10),
    resumen: '',
  });

  const [formActuacion, setFormActuacion] = useState({
    tipoActuacion: 'NOTIFICACION_SUNAT',
    descripcion: '',
    fechaOperacion: new Date().toISOString().slice(0, 16),
  });

  const [formPlazo, setFormPlazo] = useState({
    titulo: '',
    fechaLimite: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString().slice(0, 16),
    anticipacionAlertaMinutos: 1440,
  });

  const [motivoCambioEstado, setMotivoCambioEstado] = useState('');

  const cargarDatos = async () => {
    setCargando(true);
    setError(null);
    try {
      const resResumen = await ClienteApi.get<ResumenExpedientes>('/expedientes/resumen');
      setResumen(resResumen);

      const resList = await ClienteApi.get<ExpedienteAduanero[]>('/expedientes', {
        estado: filtroEstado || undefined,
        busqueda: busqueda || undefined,
      });
      setExpedientes(resList || []);

      if (expedienteSeleccionado) {
        await recargarDetalle(expedienteSeleccionado.id);
      }
    } catch (err: any) {
      setError(err.message || 'Error al cargar expedientes aduaneros');
    } finally {
      setCargando(false);
    }
  };

  const recargarDetalle = async (id: string) => {
    setCargandoDetalle(true);
    try {
      const det = await ClienteApi.get<DetalleExpediente>(`/expedientes/${id}`);
      setExpedienteSeleccionado(det);
    } catch (err: any) {
      setError(err.message || 'Error al cargar detalle');
    } finally {
      setCargandoDetalle(false);
    }
  };

  useEffect(() => {
    if (organizacionActiva) {
      cargarDatos();
    }
  }, [organizacionActiva, filtroEstado]);

  // Manejadores
  const handleCrearExpediente = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const nuevo = await ClienteApi.post<ExpedienteAduanero>('/expedientes', formExpediente);
      setMensajeExito(`Expediente ${nuevo.numeroExpediente} aperturado exitosamente`);
      setModalNuevoExpediente(false);
      setFormExpediente({
        numeroExpediente: '',
        autoridad: 'SUNAT - Intendencia de Aduana Marítima del Callao',
        fechaApertura: new Date().toISOString().slice(0, 10),
        resumen: '',
      });
      cargarDatos();
    } catch (err: any) {
      setError(err.message || 'Error al crear expediente');
    }
  };

  const handleCambiarEstado = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!expedienteSeleccionado) return;
    setError(null);
    try {
      await ClienteApi.patch(`/expedientes/${expedienteSeleccionado.id}/estado`, {
        estado: modalCambioEstado.nuevoEstado,
        motivoCambio: motivoCambioEstado || undefined,
      });
      setMensajeExito(`Estado del expediente actualizado a ${modalCambioEstado.nuevoEstado}`);
      setModalCambioEstado({ abierto: false, nuevoEstado: 'en_revision' });
      setMotivoCambioEstado('');
      recargarDetalle(expedienteSeleccionado.id);
      cargarDatos();
    } catch (err: any) {
      setError(err.message || 'Error al cambiar estado');
    }
  };

  const handleRegistrarActuacion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!expedienteSeleccionado) return;
    setError(null);
    try {
      await ClienteApi.post(`/expedientes/${expedienteSeleccionado.id}/actuaciones`, {
        ...formActuacion,
        fechaOperacion: new Date(formActuacion.fechaOperacion).toISOString(),
      });
      setMensajeExito('Actuación aduanera registrada en la línea de tiempo inmutable');
      setModalNuevaActuacion(false);
      setFormActuacion({
        tipoActuacion: 'NOTIFICACION_SUNAT',
        descripcion: '',
        fechaOperacion: new Date().toISOString().slice(0, 16),
      });
      recargarDetalle(expedienteSeleccionado.id);
    } catch (err: any) {
      setError(err.message || 'Error al registrar actuación');
    }
  };

  const handleCrearPlazo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!expedienteSeleccionado) return;
    setError(null);
    try {
      await ClienteApi.post(`/expedientes/${expedienteSeleccionado.id}/plazos`, {
        ...formPlazo,
        fechaLimite: new Date(formPlazo.fechaLimite).toISOString(),
      });
      setMensajeExito('Plazo legal registrado con monitor de alertas');
      setModalNuevoPlazo(false);
      setFormPlazo({
        titulo: '',
        fechaLimite: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString().slice(0, 16),
        anticipacionAlertaMinutos: 1440,
      });
      recargarDetalle(expedienteSeleccionado.id);
      cargarDatos();
    } catch (err: any) {
      setError(err.message || 'Error al crear plazo');
    }
  };

  const handleCumplirPlazo = async (plazoId: string) => {
    if (!expedienteSeleccionado) return;
    setError(null);
    try {
      await ClienteApi.patch(`/expedientes/plazos/${plazoId}/cumplir`, {});
      setMensajeExito('Plazo legal marcado como cumplido');
      recargarDetalle(expedienteSeleccionado.id);
      cargarDatos();
    } catch (err: any) {
      setError(err.message || 'Error al marcar plazo');
    }
  };

  return (
    <div className="space-y-6">
      {/* Cabecera */}
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
        <div>
          <div className="flex items-center gap-2">
            <span className="rounded bg-indigo-100 px-2 py-0.5 text-xs font-semibold text-indigo-800 dark:bg-indigo-900/40 dark:text-indigo-300">
              M05 · Sprint 2
            </span>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              Expedientes Aduaneros SUNAT / DAM
            </h1>
          </div>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Control de inmovilizaciones, aforos, despachos aduaneros, plazos legales y actuaciones oficiales.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={cargarDatos}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 shadow-sm hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <RefreshCw className={`h-4 w-4 ${cargando ? 'animate-spin' : ''}`} />
            Actualizar
          </button>

          <button
            onClick={() => setModalNuevoExpediente(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500"
          >
            <Plus className="h-4 w-4" />
            Aperturar Expediente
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
          <span className="text-xs font-medium uppercase text-slate-500">Abiertos</span>
          <p className="mt-2 text-2xl font-bold text-amber-600 dark:text-amber-400">{resumen.totalAbiertos}</p>
          <span className="text-xs text-slate-500">Trámite inicial</span>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <span className="text-xs font-medium uppercase text-slate-500">En Revisión</span>
          <p className="mt-2 text-2xl font-bold text-blue-600 dark:text-blue-400">{resumen.totalEnRevision}</p>
          <span className="text-xs text-slate-500">Evaluación vista</span>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <span className="text-xs font-medium uppercase text-slate-500">Liberados</span>
          <p className="mt-2 text-2xl font-bold text-emerald-600 dark:text-emerald-400">{resumen.totalLiberados}</p>
          <span className="text-xs text-slate-500">Levante otorgado</span>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <span className="text-xs font-medium uppercase text-slate-500">Cerrados</span>
          <p className="mt-2 text-2xl font-bold text-slate-700 dark:text-slate-300">{resumen.totalCerrados}</p>
          <span className="text-xs text-slate-500">Concluidos</span>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <span className="text-xs font-medium uppercase text-slate-500">Plazos Activos</span>
          <p className="mt-2 text-2xl font-bold text-indigo-600 dark:text-indigo-400">{resumen.plazosPendientes}</p>
          <span className="text-xs text-slate-500">En curso</span>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <span className="text-xs font-medium uppercase text-slate-500">Plazos Vencidos</span>
          <p className="mt-2 text-2xl font-bold text-red-600 dark:text-red-400">{resumen.plazosVencidos}</p>
          <span className="text-xs text-red-500">Urgente</span>
        </div>
      </div>

      {/* Filtros de Lista */}
      <div className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-center">
        <div className="flex flex-1 items-center gap-2">
          <Search className="h-4 w-4 text-slate-400" />
          <input
            type="text"
            placeholder="Buscar por N° de DAM, expediente o autoridad..."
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
            <option value="abierto">Abiertos</option>
            <option value="en_revision">En Revisión</option>
            <option value="liberado">Liberados</option>
            <option value="cerrado">Cerrados</option>
          </select>

          <button
            onClick={cargarDatos}
            className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
          >
            Buscar
          </button>
        </div>
      </div>

      {/* Tabla Principal de Expedientes */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-800">
          <thead className="bg-slate-50 dark:bg-slate-800/50">
            <tr>
              <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-500">N° Expediente / DAM</th>
              <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-500">Autoridad</th>
              <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-500">Fecha Apertura</th>
              <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-500">Resumen</th>
              <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-500">Responsable</th>
              <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-500">Estado</th>
              <th className="px-4 py-3 text-right text-xs font-medium uppercase tracking-wider text-slate-500">Acción</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
            {expedientes.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-xs text-slate-500">
                  No se encontraron expedientes aduaneros registrados.
                </td>
              </tr>
            ) : (
              expedientes.map((exp) => (
                <tr
                  key={exp.id}
                  onClick={() => recargarDetalle(exp.id)}
                  className="cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40"
                >
                  <td className="whitespace-nowrap px-4 py-3 font-mono text-sm font-bold text-indigo-600 dark:text-indigo-400">
                    {exp.numeroExpediente}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-700 dark:text-slate-300">
                    {exp.autoridad}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-500">
                    {new Date(exp.fechaApertura).toLocaleDateString()}
                  </td>
                  <td className="max-w-xs truncate px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
                    {exp.resumen}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-500">
                    {exp.responsableNombre || 'Administrador'}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-xs">
                    {exp.estado === 'abierto' && (
                      <span className="rounded bg-amber-100 px-2 py-0.5 font-semibold text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
                        Abierto
                      </span>
                    )}
                    {exp.estado === 'en_revision' && (
                      <span className="rounded bg-blue-100 px-2 py-0.5 font-semibold text-blue-800 dark:bg-blue-900/40 dark:text-blue-300">
                        En Revisión
                      </span>
                    )}
                    {exp.estado === 'liberado' && (
                      <span className="rounded bg-emerald-100 px-2 py-0.5 font-semibold text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300">
                        Liberado
                      </span>
                    )}
                    {exp.estado === 'cerrado' && (
                      <span className="rounded bg-slate-100 px-2 py-0.5 font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                        Cerrado
                      </span>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right text-xs">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        recargarDetalle(exp.id);
                      }}
                      className="inline-flex items-center gap-1 rounded bg-slate-100 px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      Ver Detalle
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* MODAL / DRAWER DETALLE COMPLETO DEL EXPEDIENTE */}
      {expedienteSeleccionado && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="flex h-[90vh] w-full max-w-4xl flex-col rounded-2xl bg-white shadow-2xl dark:bg-slate-900">
            {/* Header Detalle */}
            <div className="flex items-center justify-between border-b border-slate-200 p-6 dark:border-slate-800">
              <div>
                <div className="flex items-center gap-3">
                  <span className="font-mono text-xl font-bold text-indigo-600 dark:text-indigo-400">
                    {expedienteSeleccionado.numeroExpediente}
                  </span>
                  <span className="rounded bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-800 uppercase dark:bg-slate-800 dark:text-slate-200">
                    {expedienteSeleccionado.estado}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-500">{expedienteSeleccionado.autoridad}</p>
              </div>

              <div className="flex items-center gap-2">
                {/* Botones de Cambio de Estado */}
                {expedienteSeleccionado.estado === 'abierto' && (
                  <button
                    onClick={() => setModalCambioEstado({ abierto: true, nuevoEstado: 'en_revision' })}
                    className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-500"
                  >
                    Pasar a Revisión
                  </button>
                )}
                {expedienteSeleccionado.estado === 'en_revision' && (
                  <button
                    onClick={() => setModalCambioEstado({ abierto: true, nuevoEstado: 'liberado' })}
                    className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
                  >
                    Autorizar Liberación
                  </button>
                )}
                {expedienteSeleccionado.estado === 'liberado' && (
                  <button
                    onClick={() => setModalCambioEstado({ abierto: true, nuevoEstado: 'cerrado' })}
                    className="rounded-lg bg-slate-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-600"
                  >
                    Cerrar Trámite
                  </button>
                )}

                <button
                  onClick={() => setExpedienteSeleccionado(null)}
                  className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* Sub-Tabs Detalle */}
            <div className="border-b border-slate-200 px-6 dark:border-slate-800">
              <nav className="flex space-x-6">
                <button
                  onClick={() => setSubTabDetalle('actuaciones')}
                  className={`flex items-center gap-2 border-b-2 py-3 text-xs font-semibold ${
                    subTabDetalle === 'actuaciones'
                      ? 'border-indigo-600 text-indigo-600 dark:border-indigo-400 dark:text-indigo-400'
                      : 'border-transparent text-slate-500'
                  }`}
                >
                  <History className="h-4 w-4" />
                  Actuaciones ({expedienteSeleccionado.actuaciones.length})
                </button>

                <button
                  onClick={() => setSubTabDetalle('plazos')}
                  className={`flex items-center gap-2 border-b-2 py-3 text-xs font-semibold ${
                    subTabDetalle === 'plazos'
                      ? 'border-indigo-600 text-indigo-600 dark:border-indigo-400 dark:text-indigo-400'
                      : 'border-transparent text-slate-500'
                  }`}
                >
                  <Clock className="h-4 w-4" />
                  Plazos Legales ({expedienteSeleccionado.plazos.length})
                </button>

                <button
                  onClick={() => setSubTabDetalle('mercancia')}
                  className={`flex items-center gap-2 border-b-2 py-3 text-xs font-semibold ${
                    subTabDetalle === 'mercancia'
                      ? 'border-indigo-600 text-indigo-600 dark:border-indigo-400 dark:text-indigo-400'
                      : 'border-transparent text-slate-500'
                  }`}
                >
                  <Lock className="h-4 w-4" />
                  Mercancía Inmovilizada ({expedienteSeleccionado.bloqueos.length})
                </button>

                <button
                  onClick={() => setSubTabDetalle('documentos')}
                  className={`flex items-center gap-2 border-b-2 py-3 text-xs font-semibold ${
                    subTabDetalle === 'documentos'
                      ? 'border-indigo-600 text-indigo-600 dark:border-indigo-400 dark:text-indigo-400'
                      : 'border-transparent text-slate-500'
                  }`}
                >
                  <FileText className="h-4 w-4" />
                  Documentos ({expedienteSeleccionado.documentos.length})
                </button>
              </nav>
            </div>

            {/* Contenido SubTab */}
            <div className="flex-1 overflow-y-auto p-6">
              {/* SUBTAB 1: ACTUACIONES */}
              {subTabDetalle === 'actuaciones' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white">Línea de Tiempo de Actuaciones</h4>
                    <button
                      onClick={() => setModalNuevaActuacion(true)}
                      className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Registrar Actuación
                    </button>
                  </div>

                  <div className="relative space-y-4 border-l-2 border-slate-200 pl-4 dark:border-slate-800">
                    {expedienteSeleccionado.actuaciones.map((act) => (
                      <div key={act.id} className="relative">
                        <div className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-indigo-600 dark:border-slate-900" />
                        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/50">
                          <div className="flex items-center justify-between">
                            <span className="font-mono text-xs font-bold text-indigo-700 dark:text-indigo-300">
                              {act.tipoActuacion}
                            </span>
                            <span className="text-xs text-slate-400">
                              {new Date(act.fechaOperacion).toLocaleString()}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-slate-700 dark:text-slate-300">{act.descripcion}</p>
                          <span className="mt-2 block text-[10px] text-slate-400">
                            Registrado por: {act.creadorNombre || 'Usuario Autorizado'}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* SUBTAB 2: PLAZOS */}
              {subTabDetalle === 'plazos' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white">Plazos Legales y Notificaciones</h4>
                    <button
                      onClick={() => setModalNuevoPlazo(true)}
                      className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Nuevo Plazo
                    </button>
                  </div>

                  <div className="space-y-3">
                    {expedienteSeleccionado.plazos.length === 0 ? (
                      <p className="py-4 text-center text-xs text-slate-500">Sin plazos registrados en este expediente.</p>
                    ) : (
                      expedienteSeleccionado.plazos.map((plazo) => (
                        <div
                          key={plazo.id}
                          className="flex items-center justify-between rounded-lg border border-slate-200 p-4 dark:border-slate-800"
                        >
                          <div>
                            <p className="text-sm font-bold text-slate-900 dark:text-white">{plazo.titulo}</p>
                            <p className="text-xs text-slate-500">
                              Fecha límite: <strong>{new Date(plazo.fechaLimite).toLocaleString()}</strong>
                            </p>
                            {plazo.asignadoNombre && (
                              <p className="text-xs text-slate-400">Asignado: {plazo.asignadoNombre}</p>
                            )}
                          </div>

                          <div className="flex items-center gap-3">
                            {plazo.estaCumplido ? (
                              <span className="inline-flex items-center gap-1 rounded bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300">
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                Cumplido ({new Date(plazo.fechaCumplimiento!).toLocaleDateString()})
                              </span>
                            ) : plazo.estaVencido ? (
                              <div className="flex items-center gap-2">
                                <span className="rounded bg-red-100 px-2 py-0.5 text-xs font-bold text-red-800 dark:bg-red-900/40 dark:text-red-300">
                                  Vencido
                                </span>
                                <button
                                  onClick={() => handleCumplirPlazo(plazo.id)}
                                  className="rounded bg-slate-900 px-2.5 py-1 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900"
                                >
                                  Marcar Cumplido
                                </button>
                              </div>
                            ) : (
                              <button
                                onClick={() => handleCumplirPlazo(plazo.id)}
                                className="rounded bg-indigo-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-indigo-500"
                              >
                                Marcar Cumplido
                              </button>
                            )}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              {/* SUBTAB 3: MERCANCIA */}
              {subTabDetalle === 'mercancia' && (
                <div className="space-y-4">
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">Mercancía Inmovilizada en Depósito</h4>
                  {expedienteSeleccionado.bloqueos.length === 0 ? (
                    <p className="py-4 text-center text-xs text-slate-500">
                      No hay bloqueos de inventario vinculados a este expediente.
                    </p>
                  ) : (
                    <div className="overflow-hidden rounded-lg border border-slate-200 dark:border-slate-800">
                      <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-800">
                        <thead className="bg-slate-50 dark:bg-slate-800/50">
                          <tr>
                            <th className="px-3 py-2 text-left text-xs font-medium text-slate-500">Producto</th>
                            <th className="px-3 py-2 text-left text-xs font-medium text-slate-500">Ubicación</th>
                            <th className="px-3 py-2 text-left text-xs font-medium text-slate-500">Cantidad</th>
                            <th className="px-3 py-2 text-left text-xs font-medium text-slate-500">Motivo</th>
                            <th className="px-3 py-2 text-left text-xs font-medium text-slate-500">Estado</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                          {expedienteSeleccionado.bloqueos.map((b) => (
                            <tr key={b.id}>
                              <td className="px-3 py-2 text-xs font-semibold text-slate-900 dark:text-white">
                                {b.productoNombre} ({b.codigoProducto})
                              </td>
                              <td className="px-3 py-2 font-mono text-xs text-indigo-600">{b.ubicacionCodigo}</td>
                              <td className="px-3 py-2 text-xs font-bold text-slate-900 dark:text-white">{b.cantidadBloqueada}</td>
                              <td className="px-3 py-2 text-xs text-slate-500">{b.motivoBloqueo}</td>
                              <td className="px-3 py-2 text-xs">
                                <span className={`rounded px-2 py-0.5 font-semibold ${
                                  b.estadoBloqueo === 'bloqueado'
                                    ? 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300'
                                    : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300'
                                }`}>
                                  {b.estadoBloqueo}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {/* SUBTAB 4: DOCUMENTOS */}
              {subTabDetalle === 'documentos' && (
                <div className="space-y-4">
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">Documentos y Resoluciones Oficiales</h4>
                  {expedienteSeleccionado.documentos.length === 0 ? (
                    <p className="py-4 text-center text-xs text-slate-500">Sin documentos aduaneros adjuntos.</p>
                  ) : (
                    <div className="space-y-2">
                      {expedienteSeleccionado.documentos.map((doc) => (
                        <div
                          key={doc.id}
                          className="flex items-center justify-between rounded-lg border border-slate-200 p-3 dark:border-slate-800"
                        >
                          <div className="flex items-center gap-3">
                            <FileText className="h-5 w-5 text-indigo-600" />
                            <div>
                              <p className="text-xs font-bold text-slate-900 dark:text-white">{doc.tituloDocumento || doc.nombreArchivo}</p>
                              <span className="text-[10px] text-slate-400">{doc.tipoMime} · {Math.round((doc.tamanoBytes || 0) / 1024)} KB</span>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL NUEVO EXPEDIENTE */}
      {modalNuevoExpediente && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-lg rounded-xl bg-white p-6 shadow-xl dark:bg-slate-900">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">Aperturar Expediente Aduanero</h3>

            <form onSubmit={handleCrearExpediente} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  N° de Expediente / DAM *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ej: DAM-118-2026-10-004523"
                  value={formExpediente.numeroExpediente}
                  onChange={(e) => setFormExpediente({ ...formExpediente, numeroExpediente: e.target.value.toUpperCase() })}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 font-mono text-sm font-bold text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Autoridad Competente *
                </label>
                <input
                  type="text"
                  required
                  value={formExpediente.autoridad}
                  onChange={(e) => setFormExpediente({ ...formExpediente, autoridad: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Fecha de Apertura *
                </label>
                <input
                  type="date"
                  required
                  value={formExpediente.fechaApertura}
                  onChange={(e) => setFormExpediente({ ...formExpediente, fechaApertura: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Resumen / Causal de Trámite *
                </label>
                <textarea
                  required
                  rows={3}
                  placeholder="Ej: Reconocimiento físico e inmovilización de contenedores por duda razonable en valor de aduana..."
                  value={formExpediente.resumen}
                  onChange={(e) => setFormExpediente({ ...formExpediente, resumen: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              <div className="flex justify-end gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setModalNuevoExpediente(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
                >
                  Aperturar Expediente
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL CAMBIO ESTADO */}
      {modalCambioEstado.abierto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl dark:bg-slate-900">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">
              Cambiar Estado a &quot;{modalCambioEstado.nuevoEstado}&quot;
            </h3>

            <form onSubmit={handleCambiarEstado} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Motivo / Resolución del Cambio
                </label>
                <textarea
                  rows={3}
                  placeholder="Ej: Notificación de levante aduanero N° 88-2026..."
                  value={motivoCambioEstado}
                  onChange={(e) => setMotivoCambioEstado(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              <div className="flex justify-end gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setModalCambioEstado({ abierto: false, nuevoEstado: 'en_revision' })}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
                >
                  Confirmar Cambio
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL NUEVA ACTUACION */}
      {modalNuevaActuacion && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl dark:bg-slate-900">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">Registrar Actuación Aduanera</h3>

            <form onSubmit={handleRegistrarActuacion} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">Tipo de Actuación *</label>
                <select
                  value={formActuacion.tipoActuacion}
                  onChange={(e) => setFormActuacion({ ...formActuacion, tipoActuacion: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  <option value="NOTIFICACION_SUNAT">Notificación Oficial SUNAT</option>
                  <option value="RESPUESTA_REQUERIMIENTO">Respuesta a Requerimiento</option>
                  <option value="AFORO_FISICO">Diligencia de Aforo Físico</option>
                  <option value="MUESTRA_LABORATORIO">Extracción de Muestra</option>
                  <option value="RESOLUCION_INTENDENCIA">Resolución de Intendencia</option>
                  <option value="OTRA">Otra Actuación Legal</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">Descripción *</label>
                <textarea
                  required
                  rows={3}
                  placeholder="Detalle de la actuación y documentos sustentatorios..."
                  value={formActuacion.descripcion}
                  onChange={(e) => setFormActuacion({ ...formActuacion, descripcion: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              <div className="flex justify-end gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setModalNuevaActuacion(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
                >
                  Guardar Actuación
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL NUEVO PLAZO */}
      {modalNuevoPlazo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl dark:bg-slate-900">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">Establecer Plazo Legal</h3>

            <form onSubmit={handleCrearPlazo} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">Título del Plazo *</label>
                <input
                  type="text"
                  required
                  placeholder="Ej: Presentación de descargos a informe de valor..."
                  value={formPlazo.titulo}
                  onChange={(e) => setFormPlazo({ ...formPlazo, titulo: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">Fecha y Hora Límite *</label>
                <input
                  type="datetime-local"
                  required
                  value={formPlazo.fechaLimite}
                  onChange={(e) => setFormPlazo({ ...formPlazo, fechaLimite: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">Alerta de Anticipación (Horas)</label>
                <select
                  value={formPlazo.anticipacionAlertaMinutos}
                  onChange={(e) => setFormPlazo({ ...formPlazo, anticipacionAlertaMinutos: Number(e.target.value) })}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  <option value={120}>2 horas antes</option>
                  <option value={720}>12 horas antes</option>
                  <option value={1440}>24 horas antes (1 día)</option>
                  <option value={2880}>48 horas antes (2 días)</option>
                  <option value={4320}>72 horas antes (3 días)</option>
                </select>
              </div>

              <div className="flex justify-end gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setModalNuevoPlazo(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
                >
                  Guardar Plazo
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
