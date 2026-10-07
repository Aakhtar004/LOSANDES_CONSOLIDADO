'use client';

import React, { useState, useEffect, useTransition } from 'react';
import { ClienteApi } from '@/compartido/cliente-api';
import { useAutenticacion } from '@/proveedores/proveedor-autenticacion';
import {
  CalendarCheck,
  Clock,
  LogIn,
  LogOut,
  Plus,
  RefreshCw,
  Search,
  Filter,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Calendar,
  Users,
  Settings,
  Edit3,
  ShieldCheck,
  Building,
  Timer,
  FileText,
  BadgeCheck,
} from 'lucide-react';

interface HorarioAsistencia {
  id: string;
  nombre: string;
  zonaHoraria: string;
  horaInicio: string;
  horaFin: string;
  terminaDiaSiguiente: boolean;
  toleranciaMinutos: number;
  diasSemana: number[];
  fechaCreacion: string;
}

interface ExcepcionAsistencia {
  id: string;
  usuarioId?: string;
  usuarioNombre?: string;
  fechaAplicacion: string;
  tipo: 'feriado' | 'permiso' | 'justificado' | 'dia_laborable';
  motivo: string;
  fechaCreacion: string;
}

interface JornadaAsistencia {
  id: string;
  usuarioId: string;
  usuarioNombre?: string;
  usuarioCorreo?: string;
  fechaLaboral: string;
  fechaEntrada: string;
  fechaSalida?: string;
  metodoEntrada: string;
  metodoSalida?: string;
  minutosTrabajados?: number;
  estado: 'abierta' | 'cerrada';
  fechaCreacion: string;
}

interface ResumenAsistencia {
  totalJornadasHoy: number;
  jornadasAbiertasHoy: number;
  jornadasCerradasHoy: number;
  totalExcepcionesMes: number;
  totalHorariosActivos: number;
}

export default function PaginaAsistenciaLaboral() {
  const { usuario } = useAutenticacion();
  const [tabActiva, setTabActiva] = useState<
    'estacion' | 'jornadas' | 'horarios' | 'excepciones'
  >('estacion');

  const [resumen, setResumen] = useState<ResumenAsistencia | null>(null);
  const [jornadas, setJornadas] = useState<JornadaAsistencia[]>([]);
  const [horarios, setHorarios] = useState<HorarioAsistencia[]>([]);
  const [excepciones, setExcepciones] = useState<ExcepcionAsistencia[]>([]);
  const [cargando, setCargando] = useState(true);

  // Reloj en tiempo real
  const [horaActual, setHoraActual] = useState<string>('');

  useEffect(() => {
    const actualizarReloj = () => {
      const ahora = new Date();
      setHoraActual(ahora.toLocaleTimeString('es-PE', { hour12: true, hour: '2-digit', minute: '2-digit', second: '2-digit' }));
    };
    actualizarReloj();
    const timer = setInterval(actualizarReloj, 1000);
    return () => clearInterval(timer);
  }, []);

  // Filtros
  const [filtroFecha, setFiltroFecha] = useState<string>('');
  const [busquedaTexto, setBusquedaTexto] = useState<string>('');

  // Notificaciones locales
  const [mensajeExito, setMensajeExito] = useState<string | null>(null);
  const [mensajeError, setMensajeError] = useState<string | null>(null);

  // Modal Corrección
  const [jornadaParaCorregir, setJornadaParaCorregir] = useState<JornadaAsistencia | null>(null);
  const [motivoCorreccion, setMotivoCorreccion] = useState<string>('');
  const [nuevaEntrada, setNuevaEntrada] = useState<string>('');
  const [nuevaSalida, setNuevaSalida] = useState<string>('');
  const [procesandoAccion, setProcesandoAccion] = useState(false);

  // Formulario Nuevo Horario
  const [formHorario, setFormHorario] = useState({
    nombre: '',
    horaInicio: '08:00',
    horaFin: '17:00',
    toleranciaMinutos: '15',
    diasSemana: [1, 2, 3, 4, 5, 6],
  });

  // Formulario Nueva Excepción
  const [formExcepcion, setFormExcepcion] = useState({
    fechaAplicacion: new Date().toISOString().split('T')[0],
    tipo: 'feriado' as 'feriado' | 'permiso' | 'justificado' | 'dia_laborable',
    motivo: '',
  });

  const cargarDatos = async () => {
    setCargando(true);
    setMensajeError(null);
    try {
      const [resResumen, resJornadas, resHorarios, resExcepciones] = await Promise.all([
        ClienteApi.get<ResumenAsistencia>('/asistencia/resumen'),
        ClienteApi.get<JornadaAsistencia[]>('/asistencia/jornadas', { limite: 100 }),
        ClienteApi.get<HorarioAsistencia[]>('/asistencia/horarios'),
        ClienteApi.get<ExcepcionAsistencia[]>('/asistencia/excepciones'),
      ]);

      setResumen(resResumen);
      setJornadas(resJornadas || []);
      setHorarios(resHorarios || []);
      setExcepciones(resExcepciones || []);
    } catch (err: any) {
      setMensajeError(err.message || 'Error al sincronizar datos de asistencia con el servidor');
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    cargarDatos();
  }, []);

  const notificarExito = (msg: string) => {
    setMensajeExito(msg);
    setTimeout(() => setMensajeExito(null), 5000);
  };

  // Buscar si el usuario actual tiene una jornada abierta hoy
  const miJornadaAbierta = jornadas.find(
    (j) => j.usuarioId === usuario?.id && j.estado === 'abierta',
  );

  const handleMarcarEntrada = async () => {
    setMensajeError(null);
    try {
      await ClienteApi.post('/asistencia/marcaciones/entrada', {
        metodo: 'manual',
      });
      notificarExito(`Marcación de Entrada registrada exitosamente a las ${new Date().toLocaleTimeString()}`);
      await cargarDatos();
    } catch (err: any) {
      setMensajeError(err.message || 'Error al registrar marcación de entrada');
    }
  };

  const handleMarcarSalida = async () => {
    setMensajeError(null);
    try {
      await ClienteApi.post('/asistencia/marcaciones/salida', {
        metodo: 'manual',
      });
      notificarExito(`Marcación de Salida registrada exitosamente a las ${new Date().toLocaleTimeString()}`);
      await cargarDatos();
    } catch (err: any) {
      setMensajeError(err.message || 'Error al registrar marcación de salida');
    }
  };

  const handleCrearHorario = async (e: React.FormEvent) => {
    e.preventDefault();
    setMensajeError(null);
    try {
      if (!formHorario.nombre.trim()) throw new Error('El nombre del horario es obligatorio');
      await ClienteApi.post('/asistencia/horarios', {
        nombre: formHorario.nombre.trim(),
        horaInicio: `${formHorario.horaInicio}:00`,
        horaFin: `${formHorario.horaFin}:00`,
        toleranciaMinutos: parseInt(formHorario.toleranciaMinutos, 10) || 0,
        diasSemana: formHorario.diasSemana,
      });
      notificarExito(`Horario ${formHorario.nombre} creado correctamente.`);
      setFormHorario({
        nombre: '',
        horaInicio: '08:00',
        horaFin: '17:00',
        toleranciaMinutos: '15',
        diasSemana: [1, 2, 3, 4, 5, 6],
      });
      await cargarDatos();
    } catch (err: any) {
      setMensajeError(err.message || 'Error al crear horario');
    }
  };

  const handleCrearExcepcion = async (e: React.FormEvent) => {
    e.preventDefault();
    setMensajeError(null);
    try {
      if (!formExcepcion.motivo.trim()) throw new Error('Indique el motivo o justificación');
      await ClienteApi.post('/asistencia/excepciones', {
        fechaAplicacion: formExcepcion.fechaAplicacion,
        tipo: formExcepcion.tipo,
        motivo: formExcepcion.motivo.trim(),
      });
      notificarExito(`Excepción registrada correctamente.`);
      setFormExcepcion({
        fechaAplicacion: new Date().toISOString().split('T')[0],
        tipo: 'feriado',
        motivo: '',
      });
      await cargarDatos();
    } catch (err: any) {
      setMensajeError(err.message || 'Error al crear excepción');
    }
  };

  const handleConfirmarCorreccion = async () => {
    if (!jornadaParaCorregir) return;
    if (!motivoCorreccion.trim() || motivoCorreccion.trim().length < 3) {
      setMensajeError('El motivo de la corrección es obligatorio (mínimo 3 caracteres)');
      return;
    }
    setProcesandoAccion(true);
    setMensajeError(null);
    try {
      await ClienteApi.post(`/asistencia/jornadas/${jornadaParaCorregir.id}/corregir`, {
        motivo: motivoCorreccion.trim(),
        nuevaFechaEntrada: nuevaEntrada || undefined,
        nuevaFechaSalida: nuevaSalida || undefined,
      });
      notificarExito(`Jornada laboral corregida y auditada exitosamente.`);
      setJornadaParaCorregir(null);
      setMotivoCorreccion('');
      await cargarDatos();
    } catch (err: any) {
      setMensajeError(err.message || 'Error al corregir jornada');
    } finally {
      setProcesandoAccion(false);
    }
  };

  const jornadasFiltradas = jornadas.filter((j) => {
    if (filtroFecha && j.fechaLaboral !== filtroFecha) return false;
    if (busquedaTexto.trim()) {
      const q = busquedaTexto.toLowerCase();
      const matchNombre = j.usuarioNombre?.toLowerCase().includes(q);
      const matchCorreo = j.usuarioCorreo?.toLowerCase().includes(q);
      if (!matchNombre && !matchCorreo) return false;
    }
    return true;
  });

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <span className="rounded bg-indigo-100 px-2 py-0.5 text-xs font-bold text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300">
              M02
            </span>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              Control de Asistencia y Turnos
            </h1>
          </div>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Marcación de jornadas laborales en almacén, tolerancia de ingreso, turnos rotativos y excepciones.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={cargarDatos}
            disabled={cargando}
            className="flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <RefreshCw className={`h-4 w-4 ${cargando ? 'animate-spin' : ''}`} />
            Sincronizar
          </button>
        </div>
      </div>

      {/* Alertas */}
      {mensajeExito && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm font-medium text-emerald-800 dark:border-emerald-800/50 dark:bg-emerald-950/50 dark:text-emerald-300">
          <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
          {mensajeExito}
        </div>
      )}

      {mensajeError && (
        <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-4 text-sm font-medium text-red-800 dark:border-red-800/50 dark:bg-red-950/50 dark:text-red-300">
          <AlertTriangle className="h-5 w-5 text-red-600 dark:text-red-400" />
          {mensajeError}
        </div>
      )}

      {/* Estación de Marcación Rápida y Reloj */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Tarjeta de Marcación en Vivo */}
        <div className="flex flex-col justify-between rounded-2xl border border-indigo-100 bg-gradient-to-br from-slate-900 to-indigo-950 p-6 text-white shadow-md lg:col-span-2">
          <div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-indigo-300">
                <Clock className="h-4 w-4" /> Reloj Oficial Depósito Lurín
              </span>
              <span className="rounded-full bg-indigo-500/20 px-2.5 py-0.5 text-xs font-semibold text-indigo-200">
                {new Date().toLocaleDateString('es-PE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
              </span>
            </div>

            <div className="mt-4">
              <div className="font-mono text-4xl font-black tracking-tight text-white sm:text-5xl">
                {horaActual || '--:--:--'}
              </div>
              <p className="mt-1 text-xs text-indigo-200">
                Usuario activo: <strong>{usuario?.nombreCompleto || usuario?.correo}</strong>
              </p>
            </div>
          </div>

          <div className="mt-8 border-t border-indigo-800/60 pt-5">
            {miJornadaAbierta ? (
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="flex items-center gap-2 text-emerald-400">
                    <span className="h-2.5 w-2.5 animate-ping rounded-full bg-emerald-400" />
                    <span className="text-sm font-bold">Jornada Activa en Curso</span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-300">
                    Ingreso registrado a las {new Date(miJornadaAbierta.fechaEntrada).toLocaleTimeString()}
                  </p>
                </div>
                <button
                  onClick={handleMarcarSalida}
                  className="flex items-center justify-center gap-2 rounded-xl bg-red-600 px-6 py-3 text-sm font-black text-white shadow-lg transition-all hover:bg-red-500 hover:shadow-red-500/25"
                >
                  <LogOut className="h-5 w-5" />
                  MARCAR SALIDA
                </button>
              </div>
            ) : (
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <span className="text-sm font-bold text-indigo-200">Sin jornada abierta hoy</span>
                  <p className="mt-0.5 text-xs text-slate-400">Haga clic para iniciar el cómputo de horas de trabajo</p>
                </div>
                <button
                  onClick={handleMarcarEntrada}
                  className="flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-6 py-3 text-sm font-black text-white shadow-lg transition-all hover:bg-emerald-500 hover:shadow-emerald-500/25"
                >
                  <LogIn className="h-5 w-5" />
                  MARCAR ENTRADA
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Métricas del Día */}
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Presentes Hoy</span>
              <div className="rounded-lg bg-emerald-50 p-1.5 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400">
                <Users className="h-4 w-4" />
              </div>
            </div>
            <div className="mt-3 text-3xl font-black text-slate-900 dark:text-white">
              {resumen?.jornadasAbiertasHoy ?? 0}
            </div>
            <p className="mt-1 text-[11px] text-slate-500">Colaboradores laborando</p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Completadas</span>
              <div className="rounded-lg bg-blue-50 p-1.5 text-blue-600 dark:bg-blue-950 dark:text-blue-400">
                <BadgeCheck className="h-4 w-4" />
              </div>
            </div>
            <div className="mt-3 text-3xl font-black text-slate-900 dark:text-white">
              {resumen?.jornadasCerradasHoy ?? 0}
            </div>
            <p className="mt-1 text-[11px] text-slate-500">Jornadas finalizadas</p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Horarios</span>
              <div className="rounded-lg bg-purple-50 p-1.5 text-purple-600 dark:bg-purple-950 dark:text-purple-400">
                <Clock className="h-4 w-4" />
              </div>
            </div>
            <div className="mt-3 text-3xl font-black text-slate-900 dark:text-white">
              {horarios.length}
            </div>
            <p className="mt-1 text-[11px] text-slate-500">Turnos configurados</p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Excepciones</span>
              <div className="rounded-lg bg-amber-50 p-1.5 text-amber-600 dark:bg-amber-950 dark:text-amber-400">
                <Calendar className="h-4 w-4" />
              </div>
            </div>
            <div className="mt-3 text-3xl font-black text-slate-900 dark:text-white">
              {excepciones.length}
            </div>
            <p className="mt-1 text-[11px] text-slate-500">Feriados y permisos</p>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="border-b border-slate-200 dark:border-slate-800">
        <nav className="-mb-px flex space-x-6 overflow-x-auto text-sm font-medium">
          <button
            onClick={() => setTabActiva('estacion')}
            className={`flex items-center gap-2 border-b-2 py-3 text-sm font-medium transition-colors ${
              tabActiva === 'estacion'
                ? 'border-indigo-600 text-indigo-600 dark:border-indigo-400 dark:text-indigo-400'
                : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <CalendarCheck className="h-4 w-4" />
            Historial de Jornadas ({jornadas.length})
          </button>

          <button
            onClick={() => setTabActiva('horarios')}
            className={`flex items-center gap-2 border-b-2 py-3 text-sm font-medium transition-colors ${
              tabActiva === 'horarios'
                ? 'border-indigo-600 text-indigo-600 dark:border-indigo-400 dark:text-indigo-400'
                : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <Clock className="h-4 w-4" />
            Turnos y Horarios ({horarios.length})
          </button>

          <button
            onClick={() => setTabActiva('excepciones')}
            className={`flex items-center gap-2 border-b-2 py-3 text-sm font-medium transition-colors ${
              tabActiva === 'excepciones'
                ? 'border-indigo-600 text-indigo-600 dark:border-indigo-400 dark:text-indigo-400'
                : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <Calendar className="h-4 w-4" />
            Feriados y Permisos ({excepciones.length})
          </button>
        </nav>
      </div>

      {/* CONTENIDO TAB 1: HISTORIAL DE JORNADAS */}
      {tabActiva === 'estacion' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-2 md:grid-cols-3 dark:border-slate-800 dark:bg-slate-900">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-500">Buscar Colaborador</label>
              <div className="relative mt-1">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  placeholder="Ej: Juan Quispe, operador@losandes.pe..."
                  value={busquedaTexto}
                  onChange={(e) => setBusquedaTexto(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-xs text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-500">Fecha Laboral</label>
              <input
                type="date"
                value={filtroFecha}
                onChange={(e) => setFiltroFecha(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Fecha</th>
                    <th className="px-4 py-3 font-semibold">Colaborador</th>
                    <th className="px-4 py-3 font-semibold">Hora Entrada</th>
                    <th className="px-4 py-3 font-semibold">Hora Salida</th>
                    <th className="px-4 py-3 text-right font-semibold">Horas Trabajadas</th>
                    <th className="px-4 py-3 text-center font-semibold">Estado</th>
                    <th className="px-4 py-3 text-center font-semibold">Acción</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {jornadasFiltradas.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                        No hay registros de marcación con los filtros seleccionados.
                      </td>
                    </tr>
                  ) : (
                    jornadasFiltradas.map((j) => {
                      const horas = Math.floor((j.minutosTrabajados || 0) / 60);
                      const mins = (j.minutosTrabajados || 0) % 60;

                      return (
                        <tr key={j.id} className="transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/40">
                          <td className="whitespace-nowrap px-4 py-3 font-medium text-slate-700 dark:text-slate-300">
                            {j.fechaLaboral}
                          </td>
                          <td className="px-4 py-3">
                            <p className="font-semibold text-slate-900 dark:text-slate-100">
                              {j.usuarioNombre || 'Usuario'}
                            </p>
                            <p className="font-mono text-[10px] text-slate-400">{j.usuarioCorreo}</p>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 font-mono text-slate-800 dark:text-slate-200">
                            {new Date(j.fechaEntrada).toLocaleTimeString()}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 font-mono text-slate-800 dark:text-slate-200">
                            {j.fechaSalida ? new Date(j.fechaSalida).toLocaleTimeString() : (
                              <span className="text-amber-600 dark:text-amber-400 font-bold">En Curso...</span>
                            )}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-right font-mono font-bold text-slate-900 dark:text-slate-100">
                            {j.fechaSalida ? `${horas}h ${mins}m` : '-'}
                          </td>
                          <td className="px-4 py-3 text-center">
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                                j.estado === 'cerrada'
                                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                                  : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                              }`}
                            >
                              {j.estado}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-center">
                            <button
                              onClick={() => {
                                setJornadaParaCorregir(j);
                                setMotivoCorreccion('');
                                setNuevaEntrada(new Date(j.fechaEntrada).toISOString().slice(0, 16));
                                setNuevaSalida(j.fechaSalida ? new Date(j.fechaSalida).toISOString().slice(0, 16) : '');
                              }}
                              title="Corregir Marcación de Asistencia"
                              className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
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

      {/* CONTENIDO TAB 2: HORARIOS Y TURNOS */}
      {tabActiva === 'horarios' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Crear Horario */}
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">Configurar Turno / Horario</h2>
            <p className="mt-1 text-xs text-slate-500">Defina las horas de entrada, salida y tolerancia.</p>

            <form onSubmit={handleCrearHorario} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase text-slate-700 dark:text-slate-300">
                  Nombre del Turno *
                </label>
                <input
                  type="text"
                  placeholder="Ej: Turno Mañana Almacén Lurín"
                  value={formHorario.nombre}
                  onChange={(e) => setFormHorario((prev) => ({ ...prev, nombre: e.target.value }))}
                  required
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase text-slate-700 dark:text-slate-300">
                    Hora Inicio *
                  </label>
                  <input
                    type="time"
                    value={formHorario.horaInicio}
                    onChange={(e) => setFormHorario((prev) => ({ ...prev, horaInicio: e.target.value }))}
                    required
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase text-slate-700 dark:text-slate-300">
                    Hora Fin *
                  </label>
                  <input
                    type="time"
                    value={formHorario.horaFin}
                    onChange={(e) => setFormHorario((prev) => ({ ...prev, horaFin: e.target.value }))}
                    required
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-slate-700 dark:text-slate-300">
                  Tolerancia de Ingreso (Minutos)
                </label>
                <input
                  type="number"
                  min="0"
                  value={formHorario.toleranciaMinutos}
                  onChange={(e) => setFormHorario((prev) => ({ ...prev, toleranciaMinutos: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </div>

              <button
                type="submit"
                className="w-full rounded-lg bg-indigo-600 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-indigo-500"
              >
                + Guardar Horario
              </button>
            </form>
          </div>

          {/* Listado de Horarios */}
          <div className="lg:col-span-2 space-y-4">
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <div className="border-b border-slate-200 bg-slate-50 px-4 py-3 font-semibold text-slate-700 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-300">
                Turnos y Horarios Operativos ({horarios.length})
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {horarios.map((h) => (
                  <div key={h.id} className="flex items-center justify-between p-4">
                    <div>
                      <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">{h.nombre}</h4>
                      <p className="mt-1 font-mono text-xs text-slate-600 dark:text-slate-400">
                        {h.horaInicio} - {h.horaFin} (Tolerancia: {h.toleranciaMinutos} min)
                      </p>
                    </div>
                    <span className="rounded bg-indigo-50 px-2.5 py-1 text-xs font-bold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                      Activo
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* CONTENIDO TAB 3: EXCEPCIONES Y FERIADOS */}
      {tabActiva === 'excepciones' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Crear Excepción */}
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">Registrar Feriado / Permiso</h2>
            <form onSubmit={handleCrearExcepcion} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase text-slate-700 dark:text-slate-300">
                  Fecha de Aplicación *
                </label>
                <input
                  type="date"
                  value={formExcepcion.fechaAplicacion}
                  onChange={(e) => setFormExcepcion((prev) => ({ ...prev, fechaAplicacion: e.target.value }))}
                  required
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-slate-700 dark:text-slate-300">
                  Tipo de Excepción *
                </label>
                <select
                  value={formExcepcion.tipo}
                  onChange={(e) => setFormExcepcion((prev) => ({ ...prev, tipo: e.target.value as any }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                >
                  <option value="feriado">Feriado Oficial No Laborable</option>
                  <option value="permiso">Permiso con Goce</option>
                  <option value="justificado">Falta Justificada Médica</option>
                  <option value="dia_laborable">Día Extraordinario Laborable</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-slate-700 dark:text-slate-300">
                  Motivo / Justificación *
                </label>
                <textarea
                  rows={2}
                  placeholder="Ej: Feriado Nacional o Descanso médico..."
                  value={formExcepcion.motivo}
                  onChange={(e) => setFormExcepcion((prev) => ({ ...prev, motivo: e.target.value }))}
                  required
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </div>

              <button
                type="submit"
                className="w-full rounded-lg bg-indigo-600 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-indigo-500"
              >
                + Registrar Excepción
              </button>
            </form>
          </div>

          {/* Listado de Excepciones */}
          <div className="lg:col-span-2">
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <div className="border-b border-slate-200 bg-slate-50 px-4 py-3 font-semibold text-slate-700 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-300">
                Calendario de Excepciones Laborales ({excepciones.length})
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {excepciones.map((ex) => (
                  <div key={ex.id} className="flex items-center justify-between p-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-slate-900 dark:text-slate-100">
                          {ex.fechaAplicacion}
                        </span>
                        <span
                          className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                            ex.tipo === 'feriado'
                              ? 'bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300'
                              : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                          }`}
                        >
                          {ex.tipo}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-700 dark:text-slate-300">{ex.motivo}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL DE CORRECCIÓN AUDITADA */}
      {jornadaParaCorregir && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-2 text-indigo-600">
              <Edit3 className="h-5 w-5" />
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Corrección Auditada de Jornada
              </h3>
            </div>

            <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">
              Colaborador: <strong>{jornadaParaCorregir.usuarioNombre}</strong> ({jornadaParaCorregir.fechaLaboral})
            </p>

            <div className="mt-4 space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                  Hora de Entrada Corregida
                </label>
                <input
                  type="datetime-local"
                  value={nuevaEntrada}
                  onChange={(e) => setNuevaEntrada(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                  Hora de Salida Corregida
                </label>
                <input
                  type="datetime-local"
                  value={nuevaSalida}
                  onChange={(e) => setNuevaSalida(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                  Motivo Obligatorio de Corrección *
                </label>
                <textarea
                  rows={2}
                  placeholder="Justifique el motivo de la regularización horaria..."
                  value={motivoCorreccion}
                  onChange={(e) => setMotivoCorreccion(e.target.value)}
                  required
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setJornadaParaCorregir(null)}
                disabled={procesandoAccion}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmarCorreccion}
                disabled={procesandoAccion}
                className="flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-indigo-500"
              >
                {procesandoAccion ? 'Guardando...' : 'Aplicar Corrección'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
