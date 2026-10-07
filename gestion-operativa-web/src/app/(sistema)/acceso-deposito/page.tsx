'use client';

import React, { useState, useEffect } from 'react';
import { ClienteApi } from '@/compartido/cliente-api';
import { useAutenticacion } from '@/proveedores/proveedor-autenticacion';
import {
  ShieldAlert,
  Users,
  Truck,
  FileCheck2,
  LogIn,
  LogOut,
  Plus,
  Search,
  Filter,
  AlertCircle,
  CheckCircle2,
  Clock,
  Building2,
  RefreshCw,
  Ban,
  Calendar,
  Eye,
} from 'lucide-react';

interface ResumenAcceso {
  personasPresentes: number;
  vehiculosPresentes: number;
  autorizacionesVigentes: number;
  totalPersonasRegistradas: number;
  totalVehiculosRegistrados: number;
}

interface PersonaAcceso {
  id: string;
  nombreCompleto: string;
  tipoDocumento: string;
  numeroDocumento: string;
  empresa: string | null;
  fechaCreacion: string;
}

interface VehiculoAcceso {
  id: string;
  placa: string;
  tipoVehiculo: string;
  fechaCreacion: string;
}

interface AutorizacionAcceso {
  id: string;
  almacenId: string;
  almacenNombre?: string;
  personaId: string | null;
  personaNombre?: string;
  personaDocumento?: string;
  vehiculoId: string | null;
  vehiculoPlaca?: string;
  vigenteDesde: string;
  vigenteHasta: string;
  finalidad: string;
  estado: 'aprobado' | 'revocado';
  aprobadorNombre?: string;
  fechaCreacion: string;
}

interface VisitaDeposito {
  id: string;
  almacenId: string;
  almacenNombre?: string;
  autorizacionId: string;
  personaId: string | null;
  personaNombre?: string;
  personaDocumento?: string;
  personaEmpresa?: string;
  vehiculoId: string | null;
  vehiculoPlaca?: string;
  vehiculoTipo?: string;
  fechaEntrada: string;
  fechaSalida: string | null;
  usuarioRegistroSalidaId: string | null;
  observaciones: string | null;
}

interface Almacen {
  id: string;
  codigo: string;
  nombre: string;
}

export default function PaginaControlAcceso() {
  const { organizacionActiva } = useAutenticacion();

  // Estados principales
  const [tabActiva, setTabActiva] = useState<'garita' | 'autorizaciones' | 'personas' | 'vehiculos' | 'historial'>('garita');
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [mensajeExito, setMensajeExito] = useState<string | null>(null);

  // Datos
  const [almacenes, setAlmacenes] = useState<Almacen[]>([]);
  const [almacenSeleccionado, setAlmacenSeleccionado] = useState<string>('');
  const [resumen, setResumen] = useState<ResumenAcceso>({
    personasPresentes: 0,
    vehiculosPresentes: 0,
    autorizacionesVigentes: 0,
    totalPersonasRegistradas: 0,
    totalVehiculosRegistrados: 0,
  });

  const [visitasActivas, setVisitasActivas] = useState<VisitaDeposito[]>([]);
  const [autorizaciones, setAutorizaciones] = useState<AutorizacionAcceso[]>([]);
  const [personas, setPersonas] = useState<PersonaAcceso[]>([]);
  const [vehiculos, setVehiculos] = useState<VehiculoAcceso[]>([]);
  const [historialVisitas, setHistorialVisitas] = useState<VisitaDeposito[]>([]);

  // Filtros de búsqueda
  const [busqueda, setBusqueda] = useState('');

  // Modales
  const [modalIngreso, setModalIngreso] = useState(false);
  const [modalSalida, setModalSalida] = useState<{ abierto: boolean; visita: VisitaDeposito | null }>({ abierto: false, visita: null });
  const [modalAutorizacion, setModalAutorizacion] = useState(false);
  const [modalPersona, setModalPersona] = useState(false);
  const [modalVehiculo, setModalVehiculo] = useState(false);

  // Formularios
  const [formIngreso, setFormIngreso] = useState({
    almacenId: '',
    autorizacionId: '',
    personaId: '',
    vehiculoId: '',
    observaciones: '',
  });

  const [formSalida, setFormSalida] = useState({
    observaciones: '',
  });

  const [formAutorizacion, setFormAutorizacion] = useState({
    almacenId: '',
    personaId: '',
    vehiculoId: '',
    vigenteDesde: new Date().toISOString().slice(0, 16),
    vigenteHasta: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 16),
    finalidad: '',
  });

  const [formPersona, setFormPersona] = useState({
    nombreCompleto: '',
    tipoDocumento: 'DNI',
    numeroDocumento: '',
    empresa: '',
  });

  const [formVehiculo, setFormVehiculo] = useState({
    placa: '',
    tipoVehiculo: 'CAMION',
  });

  const cargarDatos = async () => {
    setCargando(true);
    setError(null);
    try {
      // 1. Cargar almacenes
      const listAlmacenes = await ClienteApi.get<Almacen[]>('/almacenes');
      setAlmacenes(listAlmacenes || []);
      const almId = almacenSeleccionado || (listAlmacenes && listAlmacenes.length > 0 ? listAlmacenes[0].id : '');
      if (!almacenSeleccionado && almId) {
        setAlmacenSeleccionado(almId);
      }

      // 2. Resumen
      const resResumen = await ClienteApi.get<ResumenAcceso>('/control-acceso/resumen', {
        almacenId: almId || undefined,
      });
      setResumen(resResumen);

      // 3. Activas en garita
      const resActivas = await ClienteApi.get<VisitaDeposito[]>('/control-acceso/visitas', {
        soloActivas: 'true',
        almacenId: almId || undefined,
      });
      setVisitasActivas(resActivas || []);

      // 4. Autorizaciones
      const resAuth = await ClienteApi.get<AutorizacionAcceso[]>('/control-acceso/autorizaciones', {
        almacenId: almId || undefined,
      });
      setAutorizaciones(resAuth || []);

      // 5. Personas
      const resPers = await ClienteApi.get<PersonaAcceso[]>('/control-acceso/personas');
      setPersonas(resPers || []);

      // 6. Vehículos
      const resVeh = await ClienteApi.get<VehiculoAcceso[]>('/control-acceso/vehiculos');
      setVehiculos(resVeh || []);

      // 7. Historial
      const resHist = await ClienteApi.get<VisitaDeposito[]>('/control-acceso/visitas', {
        almacenId: almId || undefined,
      });
      setHistorialVisitas(resHist || []);
    } catch (err: any) {
      setError(err.message || 'Error al sincronizar datos de control de acceso');
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    if (organizacionActiva) {
      cargarDatos();
    }
  }, [organizacionActiva, almacenSeleccionado]);

  // Manejadores de acciones
  const handleRegistrarIngreso = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await ClienteApi.post('/control-acceso/visitas/ingreso', {
        almacenId: formIngreso.almacenId || almacenSeleccionado,
        autorizacionId: formIngreso.autorizacionId,
        personaId: formIngreso.personaId || undefined,
        vehiculoId: formIngreso.vehiculoId || undefined,
        observaciones: formIngreso.observaciones || undefined,
      });
      setMensajeExito('Ingreso a garita registrado correctamente');
      setModalIngreso(false);
      setFormIngreso({
        almacenId: '',
        autorizacionId: '',
        personaId: '',
        vehiculoId: '',
        observaciones: '',
      });
      cargarDatos();
    } catch (err: any) {
      setError(err.message || 'Error al registrar ingreso');
    }
  };

  const handleRegistrarSalida = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modalSalida.visita) return;
    setError(null);
    try {
      await ClienteApi.post(`/control-acceso/visitas/${modalSalida.visita.id}/salida`, {
        observaciones: formSalida.observaciones || undefined,
      });
      setMensajeExito('Salida de garita confirmada con éxito');
      setModalSalida({ abierto: false, visita: null });
      setFormSalida({ observaciones: '' });
      cargarDatos();
    } catch (err: any) {
      setError(err.message || 'Error al registrar salida');
    }
  };

  const handleCrearAutorizacion = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await ClienteApi.post('/control-acceso/autorizaciones', {
        almacenId: formAutorizacion.almacenId || almacenSeleccionado,
        personaId: formAutorizacion.personaId || undefined,
        vehiculoId: formAutorizacion.vehiculoId || undefined,
        vigenteDesde: new Date(formAutorizacion.vigenteDesde).toISOString(),
        vigenteHasta: new Date(formAutorizacion.vigenteHasta).toISOString(),
        finalidad: formAutorizacion.finalidad,
      });
      setMensajeExito('Autorización de acceso expedida y aprobada');
      setModalAutorizacion(false);
      cargarDatos();
    } catch (err: any) {
      setError(err.message || 'Error al crear autorización');
    }
  };

  const handleRevocarAutorizacion = async (id: string) => {
    if (!confirm('¿Está seguro de revocar esta autorización de acceso?')) return;
    setError(null);
    try {
      await ClienteApi.patch(`/control-acceso/autorizaciones/${id}/revocar`, {});
      setMensajeExito('Autorización revocada');
      cargarDatos();
    } catch (err: any) {
      setError(err.message || 'Error al revocar autorización');
    }
  };

  const handleCrearPersona = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await ClienteApi.post('/control-acceso/personas', formPersona);
      setMensajeExito('Persona registrada en el padrón de accesos');
      setModalPersona(false);
      setFormPersona({ nombreCompleto: '', tipoDocumento: 'DNI', numeroDocumento: '', empresa: '' });
      cargarDatos();
    } catch (err: any) {
      setError(err.message || 'Error al registrar persona');
    }
  };

  const handleCrearVehiculo = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await ClienteApi.post('/control-acceso/vehiculos', formVehiculo);
      setMensajeExito('Vehículo registrado en el padrón de transporte');
      setModalVehiculo(false);
      setFormVehiculo({ placa: '', tipoVehiculo: 'CAMION' });
      cargarDatos();
    } catch (err: any) {
      setError(err.message || 'Error al registrar vehículo');
    }
  };

  // Filtrado de autorizaciones vigentes para el formulario de ingreso
  const autorizacionesValidas = autorizaciones.filter(
    (a) => a.estado === 'aprobado' && new Date(a.vigenteHasta) > new Date(),
  );

  return (
    <div className="space-y-6">
      {/* Encabezado Principal */}
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
        <div>
          <div className="flex items-center gap-2">
            <span className="rounded bg-blue-100 px-2 py-0.5 text-xs font-semibold text-blue-800 dark:bg-blue-900/40 dark:text-blue-300">
              M04 · Sprint 1
            </span>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              Control de Acceso al Depósito y Garita
            </h1>
          </div>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Registro en tiempo real de personas, vehículos, autorizaciones de seguridad y bitácora de garita.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Selector de Almacén */}
          <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <Building2 className="h-4 w-4 text-slate-500" />
            <select
              value={almacenSeleccionado}
              onChange={(e) => setAlmacenSeleccionado(e.target.value)}
              className="bg-transparent text-sm font-medium text-slate-900 focus:outline-none dark:text-white"
            >
              <option value="">Todos los Almacenes</option>
              {almacenes.map((alm) => (
                <option key={alm.id} value={alm.id}>
                  {alm.codigo} - {alm.nombre}
                </option>
              ))}
            </select>
          </div>

          <button
            onClick={cargarDatos}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 shadow-sm hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <RefreshCw className={`h-4 w-4 ${cargando ? 'animate-spin' : ''}`} />
            Actualizar
          </button>

          <button
            onClick={() => setModalIngreso(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-emerald-500"
          >
            <LogIn className="h-4 w-4" />
            Registrar Ingreso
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

      {/* Tarjetas de Resumen Operativo */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase text-slate-500 dark:text-slate-400">Personas Presentes</span>
            <Users className="h-5 w-5 text-emerald-500" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">{resumen.personasPresentes}</p>
          <span className="text-xs text-emerald-600 dark:text-emerald-400">En recinto / garita</span>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase text-slate-500 dark:text-slate-400">Vehículos Presentes</span>
            <Truck className="h-5 w-5 text-blue-500" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">{resumen.vehiculosPresentes}</p>
          <span className="text-xs text-blue-600 dark:text-blue-400">En patio de maniobras</span>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase text-slate-500 dark:text-slate-400">Pases Vigentes</span>
            <FileCheck2 className="h-5 w-5 text-indigo-500" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">{resumen.autorizacionesVigentes}</p>
          <span className="text-xs text-slate-500">Autorizaciones activas</span>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase text-slate-500 dark:text-slate-400">Padrón Personas</span>
            <Users className="h-5 w-5 text-slate-400" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">{resumen.totalPersonasRegistradas}</p>
          <span className="text-xs text-slate-500">Registros en catálogo</span>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase text-slate-500 dark:text-slate-400">Padrón Vehículos</span>
            <Truck className="h-5 w-5 text-slate-400" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">{resumen.totalVehiculosRegistrados}</p>
          <span className="text-xs text-slate-500">Unidades de transporte</span>
        </div>
      </div>

      {/* Pestañas de Navegación del Módulo */}
      <div className="border-b border-slate-200 dark:border-slate-800">
        <nav className="flex space-x-6">
          <button
            onClick={() => setTabActiva('garita')}
            className={`flex items-center gap-2 border-b-2 py-3 text-sm font-semibold transition-colors ${
              tabActiva === 'garita'
                ? 'border-blue-600 text-blue-600 dark:border-blue-400 dark:text-blue-400'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <ShieldAlert className="h-4 w-4" />
            Garita en Vivo
            {visitasActivas.length > 0 && (
              <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300">
                {visitasActivas.length}
              </span>
            )}
          </button>

          <button
            onClick={() => setTabActiva('autorizaciones')}
            className={`flex items-center gap-2 border-b-2 py-3 text-sm font-semibold transition-colors ${
              tabActiva === 'autorizaciones'
                ? 'border-blue-600 text-blue-600 dark:border-blue-400 dark:text-blue-400'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <FileCheck2 className="h-4 w-4" />
            Pases y Autorizaciones
          </button>

          <button
            onClick={() => setTabActiva('personas')}
            className={`flex items-center gap-2 border-b-2 py-3 text-sm font-semibold transition-colors ${
              tabActiva === 'personas'
                ? 'border-blue-600 text-blue-600 dark:border-blue-400 dark:text-blue-400'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <Users className="h-4 w-4" />
            Directorio de Personas
          </button>

          <button
            onClick={() => setTabActiva('vehiculos')}
            className={`flex items-center gap-2 border-b-2 py-3 text-sm font-semibold transition-colors ${
              tabActiva === 'vehiculos'
                ? 'border-blue-600 text-blue-600 dark:border-blue-400 dark:text-blue-400'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <Truck className="h-4 w-4" />
            Padrón de Vehículos
          </button>

          <button
            onClick={() => setTabActiva('historial')}
            className={`flex items-center gap-2 border-b-2 py-3 text-sm font-semibold transition-colors ${
              tabActiva === 'historial'
                ? 'border-blue-600 text-blue-600 dark:border-blue-400 dark:text-blue-400'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <Clock className="h-4 w-4" />
            Bitácora Histórica
          </button>
        </nav>
      </div>

      {/* TAB 1: GARITA EN VIVO */}
      {tabActiva === 'garita' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
              Visitas y Operaciones en Curso (Dentro del Depósito)
            </h2>
            <span className="text-xs text-slate-500">
              Actualización automática de entradas sin salida
            </span>
          </div>

          {visitasActivas.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center dark:border-slate-800 dark:bg-slate-900">
              <ShieldAlert className="h-10 w-10 text-slate-400" />
              <h3 className="mt-3 text-sm font-semibold text-slate-900 dark:text-white">
                No hay personas ni vehículos presentes en garita
              </h3>
              <p className="mt-1 text-xs text-slate-500">
                Todo el personal externo y vehículos autorizados han marcado su salida conforme.
              </p>
              <button
                onClick={() => setModalIngreso(true)}
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
              >
                <LogIn className="h-3.5 w-3.5" />
                Registrar nuevo ingreso
              </button>
            </div>
          ) : (
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-800">
                <thead className="bg-slate-50 dark:bg-slate-800/50">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-500">Ingreso</th>
                    <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-500">Persona / Conductor</th>
                    <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-500">Vehículo / Placa</th>
                    <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-500">Almacén</th>
                    <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-500">Observaciones</th>
                    <th className="px-4 py-3 text-right text-xs font-medium uppercase tracking-wider text-slate-500">Acción</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {visitasActivas.map((v) => (
                    <tr key={v.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="whitespace-nowrap px-4 py-3 text-sm text-slate-600 dark:text-slate-300">
                        <div className="flex items-center gap-1.5">
                          <span className="inline-block h-2 w-2 rounded-full bg-emerald-500" />
                          <span className="font-semibold text-slate-900 dark:text-white">
                            {new Date(v.fechaEntrada).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                        <span className="text-xs text-slate-400">{new Date(v.fechaEntrada).toLocaleDateString()}</span>
                      </td>
                      <td className="px-4 py-3 text-sm">
                        {v.personaNombre ? (
                          <div>
                            <p className="font-semibold text-slate-900 dark:text-white">{v.personaNombre}</p>
                            <p className="text-xs text-slate-500">{v.personaDocumento} {v.personaEmpresa ? `· ${v.personaEmpresa}` : ''}</p>
                          </div>
                        ) : (
                          <span className="text-xs italic text-slate-400">Sin persona registrada</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-sm">
                        {v.vehiculoPlaca ? (
                          <div className="flex items-center gap-2">
                            <span className="rounded border border-slate-300 bg-slate-100 px-2 py-0.5 font-mono text-xs font-bold text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                              {v.vehiculoPlaca}
                            </span>
                            <span className="text-xs text-slate-500">{v.vehiculoTipo}</span>
                          </div>
                        ) : (
                          <span className="text-xs italic text-slate-400">Peatonal</span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-sm text-slate-600 dark:text-slate-300">
                        {v.almacenNombre}
                      </td>
                      <td className="max-w-xs truncate px-4 py-3 text-xs text-slate-500 dark:text-slate-400">
                        {v.observaciones || '—'}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right text-sm">
                        <button
                          onClick={() => {
                            setFormSalida({ observaciones: '' });
                            setModalSalida({ abierto: true, visita: v });
                          }}
                          className="inline-flex items-center gap-1 rounded-lg bg-amber-600 px-2.5 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-amber-500"
                        >
                          <LogOut className="h-3.5 w-3.5" />
                          Registrar Salida
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: AUTORIZACIONES */}
      {tabActiva === 'autorizaciones' && (
        <div className="space-y-4">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
              Pases y Autorizaciones de Acceso
            </h2>
            <button
              onClick={() => setModalAutorizacion(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-blue-500"
            >
              <Plus className="h-3.5 w-3.5" />
              Nueva Autorización
            </button>
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-800">
              <thead className="bg-slate-50 dark:bg-slate-800/50">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-500">Estado</th>
                  <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-500">Sujeto / Vehículo</th>
                  <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-500">Almacén</th>
                  <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-500">Vigencia</th>
                  <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-500">Finalidad</th>
                  <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-500">Autorizado Por</th>
                  <th className="px-4 py-3 text-right text-xs font-medium uppercase tracking-wider text-slate-500">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {autorizaciones.map((a) => {
                  const esVigente = a.estado === 'aprobado' && new Date(a.vigenteHasta) > new Date();
                  return (
                    <tr key={a.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="whitespace-nowrap px-4 py-3 text-xs">
                        {a.estado === 'revocado' ? (
                          <span className="inline-flex items-center gap-1 rounded bg-red-100 px-2 py-0.5 font-semibold text-red-800 dark:bg-red-900/40 dark:text-red-300">
                            Revocado
                          </span>
                        ) : esVigente ? (
                          <span className="inline-flex items-center gap-1 rounded bg-emerald-100 px-2 py-0.5 font-semibold text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300">
                            Vigente
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-0.5 font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-400">
                            Expirado
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-sm">
                        {a.personaNombre && (
                          <p className="font-semibold text-slate-900 dark:text-white">
                            {a.personaNombre} <span className="text-xs text-slate-400 font-normal">({a.personaDocumento})</span>
                          </p>
                        )}
                        {a.vehiculoPlaca && (
                          <p className="font-mono text-xs font-bold text-blue-600 dark:text-blue-400">
                            Placa: {a.vehiculoPlaca}
                          </p>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-sm text-slate-600 dark:text-slate-300">
                        {a.almacenNombre}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-500 dark:text-slate-400">
                        <div>Desde: {new Date(a.vigenteDesde).toLocaleDateString()}</div>
                        <div>Hasta: {new Date(a.vigenteHasta).toLocaleDateString()}</div>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-700 dark:text-slate-300">
                        {a.finalidad}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-500">
                        {a.aprobadorNombre || 'Administrador'}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right text-xs">
                        {a.estado === 'aprobado' && (
                          <button
                            onClick={() => handleRevocarAutorizacion(a.id)}
                            className="inline-flex items-center gap-1 rounded border border-red-200 bg-white px-2 py-1 font-semibold text-red-600 hover:bg-red-50 dark:border-red-900 dark:bg-slate-900 dark:hover:bg-red-950/30"
                          >
                            <Ban className="h-3 w-3" />
                            Revocar
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: PERSONAS */}
      {tabActiva === 'personas' && (
        <div className="space-y-4">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
              Directorio de Personas y Conductores Autorizables
            </h2>
            <button
              onClick={() => setModalPersona(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-blue-500"
            >
              <Plus className="h-3.5 w-3.5" />
              Registrar Persona
            </button>
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-800">
              <thead className="bg-slate-50 dark:bg-slate-800/50">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-500">Nombre Completo</th>
                  <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-500">Tipo Doc</th>
                  <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-500">Número Documento</th>
                  <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-500">Empresa</th>
                  <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-500">Fecha Registro</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {personas.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="whitespace-nowrap px-4 py-3 text-sm font-semibold text-slate-900 dark:text-white">
                      {p.nombreCompleto}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-500">{p.tipoDocumento}</td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-xs font-semibold text-slate-700 dark:text-slate-300">
                      {p.numeroDocumento}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-sm text-slate-600 dark:text-slate-400">
                      {p.empresa || '—'}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-400">
                      {new Date(p.fechaCreacion).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: VEHICULOS */}
      {tabActiva === 'vehiculos' && (
        <div className="space-y-4">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
              Padrón de Vehículos y Unidades de Transporte
            </h2>
            <button
              onClick={() => setModalVehiculo(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-blue-500"
            >
              <Plus className="h-3.5 w-3.5" />
              Registrar Vehículo
            </button>
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-800">
              <thead className="bg-slate-50 dark:bg-slate-800/50">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-500">Placa</th>
                  <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-500">Tipo de Vehículo</th>
                  <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-500">Fecha Registro</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {vehiculos.map((v) => (
                  <tr key={v.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="whitespace-nowrap px-4 py-3 text-sm">
                      <span className="rounded border border-slate-300 bg-slate-100 px-2.5 py-1 font-mono text-sm font-bold text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white">
                        {v.placa}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-sm text-slate-700 dark:text-slate-300">
                      {v.tipoVehiculo}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-400">
                      {new Date(v.fechaCreacion).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 5: HISTORIAL */}
      {tabActiva === 'historial' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
              Bitácora Histórica de Accesos a Garita
            </h2>
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-800">
              <thead className="bg-slate-50 dark:bg-slate-800/50">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-500">Fecha Entrada</th>
                  <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-500">Fecha Salida</th>
                  <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-500">Persona</th>
                  <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-500">Vehículo</th>
                  <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-500">Almacén</th>
                  <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-500">Observaciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {historialVisitas.map((h) => (
                  <tr key={h.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-700 dark:text-slate-300">
                      {new Date(h.fechaEntrada).toLocaleString()}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs">
                      {h.fechaSalida ? (
                        <span className="text-slate-700 dark:text-slate-300">
                          {new Date(h.fechaSalida).toLocaleString()}
                        </span>
                      ) : (
                        <span className="rounded bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300">
                          Activo en Garita
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-sm font-medium text-slate-900 dark:text-white">
                      {h.personaNombre || '—'}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs font-bold text-slate-700 dark:text-slate-300">
                      {h.vehiculoPlaca || 'Peatonal'}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">{h.almacenNombre}</td>
                    <td className="max-w-xs truncate px-4 py-3 text-xs text-slate-500">{h.observaciones || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* MODAL REGISTRAR INGRESO */}
      {modalIngreso && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-lg rounded-xl bg-white p-6 shadow-xl dark:bg-slate-900">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">Registrar Ingreso en Garita</h3>
            <p className="mt-1 text-xs text-slate-500">
              Seleccione la autorización vigente correspondiente para validar el acceso.
            </p>

            <form onSubmit={handleRegistrarIngreso} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Almacén Destino *
                </label>
                <select
                  required
                  value={formIngreso.almacenId || almacenSeleccionado}
                  onChange={(e) => setFormIngreso({ ...formIngreso, almacenId: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  {almacenes.map((alm) => (
                    <option key={alm.id} value={alm.id}>
                      {alm.codigo} - {alm.nombre}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Autorización de Acceso Vigente *
                </label>
                <select
                  required
                  value={formIngreso.autorizacionId}
                  onChange={(e) => {
                    const authId = e.target.value;
                    const auth = autorizaciones.find((a) => a.id === authId);
                    setFormIngreso({
                      ...formIngreso,
                      autorizacionId: authId,
                      personaId: auth?.personaId || '',
                      vehiculoId: auth?.vehiculoId || '',
                    });
                  }}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  <option value="">Seleccione una autorización...</option>
                  {autorizacionesValidas.map((auth) => (
                    <option key={auth.id} value={auth.id}>
                      {auth.personaNombre ? `Persona: ${auth.personaNombre} ` : ''}
                      {auth.vehiculoPlaca ? `[Placa: ${auth.vehiculoPlaca}] ` : ''}
                      - {auth.finalidad}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">Persona</label>
                  <select
                    value={formIngreso.personaId}
                    onChange={(e) => setFormIngreso({ ...formIngreso, personaId: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  >
                    <option value="">Sin persona asociada</option>
                    {personas.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.nombreCompleto} ({p.numeroDocumento})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">Vehículo</label>
                  <select
                    value={formIngreso.vehiculoId}
                    onChange={(e) => setFormIngreso({ ...formIngreso, vehiculoId: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  >
                    <option value="">Peatonal / Sin vehículo</option>
                    {vehiculos.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.placa} ({v.tipoVehiculo})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Observaciones de Garita
                </label>
                <textarea
                  rows={2}
                  value={formIngreso.observaciones}
                  onChange={(e) => setFormIngreso({ ...formIngreso, observaciones: e.target.value })}
                  placeholder="Ej: Ingreso por puerta 2 con EPP completos y guía de remisión..."
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              <div className="flex justify-end gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setModalIngreso(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
                >
                  Confirmar Ingreso
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL REGISTRAR SALIDA */}
      {modalSalida.abierto && modalSalida.visita && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl dark:bg-slate-900">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">Registrar Salida de Garita</h3>
            <p className="mt-1 text-xs text-slate-500">
              Cerrar bitácora de visita para: <br />
              <strong className="text-slate-800 dark:text-slate-200">
                {modalSalida.visita.personaNombre || 'Conductor'} {modalSalida.visita.vehiculoPlaca ? `[${modalSalida.visita.vehiculoPlaca}]` : ''}
              </strong>
            </p>

            <form onSubmit={handleRegistrarSalida} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Observaciones de Salida
                </label>
                <textarea
                  rows={3}
                  value={formSalida.observaciones}
                  onChange={(e) => setFormSalida({ observaciones: e.target.value })}
                  placeholder="Ej: Salida conforme, descarga completada sin incidencias..."
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              <div className="flex justify-end gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setModalSalida({ abierto: false, visita: null })}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-500"
                >
                  Confirmar Salida
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL NUEVA AUTORIZACION */}
      {modalAutorizacion && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-lg rounded-xl bg-white p-6 shadow-xl dark:bg-slate-900">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">Emitir Autorización de Acceso</h3>
            <p className="mt-1 text-xs text-slate-500">
              Establece el rango de fechas y la finalidad autorizada para ingresar al depósito.
            </p>

            <form onSubmit={handleCrearAutorizacion} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">Almacén *</label>
                <select
                  required
                  value={formAutorizacion.almacenId || almacenSeleccionado}
                  onChange={(e) => setFormAutorizacion({ ...formAutorizacion, almacenId: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  {almacenes.map((alm) => (
                    <option key={alm.id} value={alm.id}>
                      {alm.codigo} - {alm.nombre}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">Persona</label>
                  <select
                    value={formAutorizacion.personaId}
                    onChange={(e) => setFormAutorizacion({ ...formAutorizacion, personaId: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  >
                    <option value="">Seleccione persona...</option>
                    {personas.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.nombreCompleto} ({p.numeroDocumento})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">Vehículo</label>
                  <select
                    value={formAutorizacion.vehiculoId}
                    onChange={(e) => setFormAutorizacion({ ...formAutorizacion, vehiculoId: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  >
                    <option value="">Seleccione vehículo...</option>
                    {vehiculos.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.placa} ({v.tipoVehiculo})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">Vigente Desde *</label>
                  <input
                    type="datetime-local"
                    required
                    value={formAutorizacion.vigenteDesde}
                    onChange={(e) => setFormAutorizacion({ ...formAutorizacion, vigenteDesde: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">Vigente Hasta *</label>
                  <input
                    type="datetime-local"
                    required
                    value={formAutorizacion.vigenteHasta}
                    onChange={(e) => setFormAutorizacion({ ...formAutorizacion, vigenteHasta: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">Finalidad *</label>
                <input
                  type="text"
                  required
                  placeholder="Ej: Descarga de contenedores DAM 118-2026..."
                  value={formAutorizacion.finalidad}
                  onChange={(e) => setFormAutorizacion({ ...formAutorizacion, finalidad: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              <div className="flex justify-end gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setModalAutorizacion(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500"
                >
                  Aprobar y Expedir
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL REGISTRAR PERSONA */}
      {modalPersona && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl dark:bg-slate-900">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">Registrar Persona en Padrón</h3>

            <form onSubmit={handleCrearPersona} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">Nombre Completo *</label>
                <input
                  type="text"
                  required
                  placeholder="Ej: Carlos Alberto Mendoza"
                  value={formPersona.nombreCompleto}
                  onChange={(e) => setFormPersona({ ...formPersona, nombreCompleto: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">Tipo Doc *</label>
                  <select
                    value={formPersona.tipoDocumento}
                    onChange={(e) => setFormPersona({ ...formPersona, tipoDocumento: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  >
                    <option value="DNI">DNI</option>
                    <option value="CE">Carnet Extranjería</option>
                    <option value="PASAPORTE">Pasaporte</option>
                    <option value="RUC">RUC</option>
                    <option value="OTRO">Otro</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">Número *</label>
                  <input
                    type="text"
                    required
                    placeholder="Ej: 44889922"
                    value={formPersona.numeroDocumento}
                    onChange={(e) => setFormPersona({ ...formPersona, numeroDocumento: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">Empresa / Razón Social</label>
                <input
                  type="text"
                  placeholder="Ej: Transportes del Sur SAC"
                  value={formPersona.empresa}
                  onChange={(e) => setFormPersona({ ...formPersona, empresa: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              <div className="flex justify-end gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setModalPersona(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500"
                >
                  Guardar Persona
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL REGISTRAR VEHICULO */}
      {modalVehiculo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl dark:bg-slate-900">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">Registrar Vehículo en Padrón</h3>

            <form onSubmit={handleCrearVehiculo} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">Placa *</label>
                <input
                  type="text"
                  required
                  placeholder="Ej: ABC-123"
                  value={formVehiculo.placa}
                  onChange={(e) => setFormVehiculo({ ...formVehiculo, placa: e.target.value.toUpperCase() })}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 font-mono text-sm font-bold text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">Tipo de Vehículo *</label>
                <select
                  value={formVehiculo.tipoVehiculo}
                  onChange={(e) => setFormVehiculo({ ...formVehiculo, tipoVehiculo: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                >
                  <option value="CAMION">Camión de Carga Pesada</option>
                  <option value="FURGON">Furgón Cerrado</option>
                  <option value="CAMIONETA">Camioneta Pick-Up</option>
                  <option value="AUTO">Automóvil</option>
                  <option value="MOTO">Motocicleta</option>
                  <option value="TRACTO">Tracto / Remolque</option>
                  <option value="OTRO">Otro</option>
                </select>
              </div>

              <div className="flex justify-end gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setModalVehiculo(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500"
                >
                  Guardar Vehículo
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
