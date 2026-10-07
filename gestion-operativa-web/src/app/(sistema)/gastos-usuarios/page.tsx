'use client';

import React, { useState, useEffect, useTransition } from 'react';
import { ClienteApi } from '@/compartido/cliente-api';
import { useAutenticacion } from '@/proveedores/proveedor-autenticacion';
import {
  Receipt,
  Plus,
  RefreshCw,
  Search,
  Filter,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Clock,
  ThumbsUp,
  ThumbsDown,
  CreditCard,
  Building,
  FileText,
  Eye,
  Send,
  Edit3,
  SlidersHorizontal,
  Wallet,
  DollarSign,
  UserCheck,
} from 'lucide-react';

interface CategoriaGasto {
  id: string;
  nombre: string;
  categoriaFinancieraId?: string;
  categoriaFinancieraNombre?: string;
  fechaCreacion: string;
}

interface DecisionGasto {
  id: string;
  decision: 'enviado' | 'aprobado' | 'rechazado' | 'contabilizado';
  motivo?: string;
  fechaCreacion: string;
  usuarioCreacionNombre?: string;
}

interface GastoUsuario {
  id: string;
  usuarioId: string;
  usuarioNombre?: string;
  usuarioCorreo?: string;
  categoriaId: string;
  categoriaNombre?: string;
  fechaGasto: string;
  importe: number;
  descripcion: string;
  comprobanteDocumentoId?: string;
  estado: 'borrador' | 'enviado' | 'aprobado' | 'rechazado' | 'contabilizado';
  movimientoFinancieroId?: string;
  cuentaFinancieraNombre?: string;
  fechaCreacion: string;
  decisiones?: DecisionGasto[];
}

interface ResumenGastos {
  totalBorrador: number;
  totalEnviado: number;
  totalAprobado: number;
  totalRechazado: number;
  totalContabilizado: number;
  montoTotalAprobado: number;
  montoTotalContabilizado: number;
}

interface CuentaFinanciera {
  id: string;
  nombre: string;
  moneda: string;
  saldoActual: number;
}

export default function PaginaGastosUsuarios() {
  const { usuario } = useAutenticacion();
  const [tabActiva, setTabActiva] = useState<
    'resumen' | 'mis_gastos' | 'aprobaciones' | 'nuevo_gasto' | 'categorias'
  >('resumen');

  const [resumen, setResumen] = useState<ResumenGastos | null>(null);
  const [gastos, setGastos] = useState<GastoUsuario[]>([]);
  const [categorias, setCategorias] = useState<CategoriaGasto[]>([]);
  const [cuentas, setCuentas] = useState<CuentaFinanciera[]>([]);
  const [cargando, setCargando] = useState(true);

  // Filtros
  const [filtroEstado, setFiltroEstado] = useState<string>('todos');
  const [filtroCategoria, setFiltroCategoria] = useState<string>('todos');
  const [busquedaTexto, setBusquedaTexto] = useState<string>('');

  // Notificaciones locales
  const [mensajeExito, setMensajeExito] = useState<string | null>(null);
  const [mensajeError, setMensajeError] = useState<string | null>(null);

  // Modales
  const [gastoDetalle, setGastoDetalle] = useState<GastoUsuario | null>(null);
  const [gastoParaAprobar, setGastoParaAprobar] = useState<GastoUsuario | null>(null);
  const [gastoParaRechazar, setGastoParaRechazar] = useState<GastoUsuario | null>(null);
  const [gastoParaContabilizar, setGastoParaContabilizar] = useState<GastoUsuario | null>(null);

  const [motivoAccion, setMotivoAccion] = useState<string>('');
  const [cuentaSeleccionadaId, setCuentaSeleccionadaId] = useState<string>('');
  const [procesandoAccion, setProcesandoAccion] = useState(false);

  // Formulario Nuevo Gasto
  const [formGasto, setFormGasto] = useState({
    categoriaId: '',
    fechaGasto: new Date().toISOString().split('T')[0],
    importe: '',
    descripcion: '',
  });

  // Formulario Nueva Categoría
  const [formCat, setFormCat] = useState({
    nombre: '',
    categoriaFinancieraId: '',
  });

  const cargarDatos = async () => {
    setCargando(true);
    setMensajeError(null);
    try {
      const [resResumen, resGastos, resCats, resCtas] = await Promise.all([
        ClienteApi.get<ResumenGastos>('/gastos/resumen'),
        ClienteApi.get<GastoUsuario[]>('/gastos', { limite: 100 }),
        ClienteApi.get<CategoriaGasto[]>('/gastos/categorias'),
        ClienteApi.get<CuentaFinanciera[]>('/finanzas/cuentas'),
      ]);

      setResumen(resResumen);
      setGastos(resGastos || []);
      setCategorias(resCats || []);
      setCuentas(resCtas || []);

      if (resCats && resCats.length > 0 && !formGasto.categoriaId) {
        setFormGasto((prev) => ({ ...prev, categoriaId: resCats[0].id }));
      }
      if (resCtas && resCtas.length > 0 && !cuentaSeleccionadaId) {
        setCuentaSeleccionadaId(resCtas[0].id);
      }
    } catch (err: any) {
      setMensajeError(err.message || 'Error al conectar con el servidor de gastos');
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

  const handleCrearGasto = async (e: React.FormEvent) => {
    e.preventDefault();
    setMensajeError(null);
    try {
      if (!formGasto.categoriaId) throw new Error('Seleccione una categoría de gasto');
      if (!formGasto.importe || parseFloat(formGasto.importe) <= 0) throw new Error('El importe debe ser mayor a 0');
      if (!formGasto.descripcion.trim()) throw new Error('Indique una descripción clara del gasto');

      await ClienteApi.post('/gastos', {
        categoriaId: formGasto.categoriaId,
        fechaGasto: formGasto.fechaGasto,
        importe: parseFloat(formGasto.importe),
        descripcion: formGasto.descripcion.trim(),
      });

      notificarExito('Gasto registrado en borrador correctamente.');
      setFormGasto((prev) => ({ ...prev, importe: '', descripcion: '' }));
      setTabActiva('mis_gastos');
      await cargarDatos();
    } catch (err: any) {
      setMensajeError(err.message || 'Error al registrar el gasto');
    }
  };

  const handleEnviarGasto = async (gastoId: string) => {
    setMensajeError(null);
    try {
      await ClienteApi.post(`/gastos/${gastoId}/enviar`, {
        motivo: 'Envío formal para revisión y aprobación',
      });
      notificarExito('Gasto enviado a revisión exitosamente.');
      await cargarDatos();
    } catch (err: any) {
      setMensajeError(err.message || 'Error al enviar gasto');
    }
  };

  const handleConfirmarAprobacion = async () => {
    if (!gastoParaAprobar) return;
    setProcesandoAccion(true);
    setMensajeError(null);
    try {
      await ClienteApi.post(`/gastos/${gastoParaAprobar.id}/aprobar`, {
        motivo: motivoAccion.trim() || 'Aprobado conforme a políticas de rendición',
      });
      notificarExito(`Gasto aprobado exitosamente (S/. ${Number(gastoParaAprobar.importe).toFixed(2)})`);
      setGastoParaAprobar(null);
      setMotivoAccion('');
      await cargarDatos();
    } catch (err: any) {
      setMensajeError(err.message || 'Error al aprobar gasto');
    } finally {
      setProcesandoAccion(false);
    }
  };

  const handleConfirmarRechazo = async () => {
    if (!gastoParaRechazar) return;
    if (!motivoAccion.trim() || motivoAccion.trim().length < 3) {
      setMensajeError('Debe ingresar un motivo de rechazo claro (mínimo 3 caracteres)');
      return;
    }
    setProcesandoAccion(true);
    setMensajeError(null);
    try {
      await ClienteApi.post(`/gastos/${gastoParaRechazar.id}/rechazar`, {
        motivo: motivoAccion.trim(),
      });
      notificarExito(`Gasto rechazado. Se notificó al colaborador.`);
      setGastoParaRechazar(null);
      setMotivoAccion('');
      await cargarDatos();
    } catch (err: any) {
      setMensajeError(err.message || 'Error al rechazar gasto');
    } finally {
      setProcesandoAccion(false);
    }
  };

  const handleConfirmarContabilizacion = async () => {
    if (!gastoParaContabilizar) return;
    if (!cuentaSeleccionadaId) {
      setMensajeError('Seleccione una cuenta bancaria o caja chica para el desembolso');
      return;
    }
    setProcesandoAccion(true);
    setMensajeError(null);
    try {
      await ClienteApi.post(`/gastos/${gastoParaContabilizar.id}/contabilizar`, {
        cuentaFinancieraId: cuentaSeleccionadaId,
        motivo: motivoAccion.trim() || 'Contabilizado y liquidado en efectivo/banco',
      });
      notificarExito(`Gasto contabilizado y movimiento financiero generado.`);
      setGastoParaContabilizar(null);
      setMotivoAccion('');
      await cargarDatos();
    } catch (err: any) {
      setMensajeError(err.message || 'Error al contabilizar gasto');
    } finally {
      setProcesandoAccion(false);
    }
  };

  const handleCrearCategoria = async (e: React.FormEvent) => {
    e.preventDefault();
    setMensajeError(null);
    try {
      if (!formCat.nombre.trim()) throw new Error('El nombre de la categoría es obligatorio');
      await ClienteApi.post('/gastos/categorias', {
        nombre: formCat.nombre.trim(),
        categoriaFinancieraId: formCat.categoriaFinancieraId || undefined,
      });
      notificarExito(`Categoría ${formCat.nombre} creada exitosamente.`);
      setFormCat({ nombre: '', categoriaFinancieraId: '' });
      await cargarDatos();
    } catch (err: any) {
      setMensajeError(err.message || 'Error al crear la categoría de gasto');
    }
  };

  const verDetalleCompleto = async (g: GastoUsuario) => {
    try {
      const det = await ClienteApi.get<GastoUsuario>(`/gastos/${g.id}`);
      setGastoDetalle(det);
    } catch {
      setGastoDetalle(g);
    }
  };

  const gastosFiltrados = gastos.filter((g) => {
    if (filtroEstado !== 'todos' && g.estado !== filtroEstado) return false;
    if (filtroCategoria !== 'todos' && g.categoriaId !== filtroCategoria) return false;
    if (busquedaTexto.trim()) {
      const q = busquedaTexto.toLowerCase();
      const matchDesc = g.descripcion.toLowerCase().includes(q);
      const matchUser = g.usuarioNombre?.toLowerCase().includes(q) || g.usuarioCorreo?.toLowerCase().includes(q);
      const matchCat = g.categoriaNombre?.toLowerCase().includes(q);
      if (!matchDesc && !matchUser && !matchCat) return false;
    }
    return true;
  });

  const gastosPendientesAprobacion = gastos.filter((g) => g.estado === 'enviado' || g.estado === 'aprobado');

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <span className="rounded bg-blue-100 px-2 py-0.5 text-xs font-bold text-blue-800 dark:bg-blue-950 dark:text-blue-300">
              M01
            </span>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              Gastos de Usuarios y Rendiciones
            </h1>
          </div>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Registro de rendición de viáticos, compras operativas, cuadrillas y flujo de aprobación multinivel.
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
          <button
            onClick={() => setTabActiva('nuevo_gasto')}
            className="flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-blue-500"
          >
            <Plus className="h-4 w-4" />
            Nueva Rendición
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

      {/* Tarjetas de Resumen */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Por Revisar</span>
            <div className="rounded-lg bg-amber-50 p-1.5 text-amber-600 dark:bg-amber-950 dark:text-amber-400">
              <Clock className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-extrabold text-slate-900 dark:text-white">
            {resumen?.totalEnviado ?? 0}
          </div>
          <p className="mt-0.5 text-xs text-slate-500">Rendiciones enviadas</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Aprobados por Pagar</span>
            <div className="rounded-lg bg-emerald-50 p-1.5 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400">
              <ThumbsUp className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-extrabold text-slate-900 dark:text-white">
            {resumen?.totalAprobado ?? 0}
          </div>
          <p className="mt-0.5 text-xs text-slate-500">
            S/. {(resumen?.montoTotalAprobado ?? 0).toLocaleString('es-PE', { minimumFractionDigits: 2 })}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Contabilizados</span>
            <div className="rounded-lg bg-blue-50 p-1.5 text-blue-600 dark:bg-blue-950 dark:text-blue-400">
              <CreditCard className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-extrabold text-slate-900 dark:text-white">
            {resumen?.totalContabilizado ?? 0}
          </div>
          <p className="mt-0.5 text-xs text-slate-500">
            S/. {(resumen?.montoTotalContabilizado ?? 0).toLocaleString('es-PE', { minimumFractionDigits: 2 })}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Rechazados</span>
            <div className="rounded-lg bg-red-50 p-1.5 text-red-600 dark:bg-red-950 dark:text-red-400">
              <ThumbsDown className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-extrabold text-slate-900 dark:text-white">
            {resumen?.totalRechazado ?? 0}
          </div>
          <p className="mt-0.5 text-xs text-slate-500">Con motivo auditado</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Borradores</span>
            <div className="rounded-lg bg-slate-100 p-1.5 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              <Edit3 className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-extrabold text-slate-900 dark:text-white">
            {resumen?.totalBorrador ?? 0}
          </div>
          <p className="mt-0.5 text-xs text-slate-500">Pendientes de envío</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="border-b border-slate-200 dark:border-slate-800">
        <nav className="-mb-px flex space-x-6 overflow-x-auto text-sm font-medium">
          <button
            onClick={() => setTabActiva('resumen')}
            className={`flex items-center gap-2 border-b-2 py-3 text-sm font-medium transition-colors ${
              tabActiva === 'resumen'
                ? 'border-blue-600 text-blue-600 dark:border-blue-400 dark:text-blue-400'
                : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <Receipt className="h-4 w-4" />
            Todas las Rendiciones ({gastos.length})
          </button>

          <button
            onClick={() => setTabActiva('aprobaciones')}
            className={`flex items-center gap-2 border-b-2 py-3 text-sm font-medium transition-colors ${
              tabActiva === 'aprobaciones'
                ? 'border-blue-600 text-blue-600 dark:border-blue-400 dark:text-blue-400'
                : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <UserCheck className="h-4 w-4 text-amber-500" />
            Bandeja de Aprobación y Pago ({gastosPendientesAprobacion.length})
          </button>

          <button
            onClick={() => setTabActiva('nuevo_gasto')}
            className={`flex items-center gap-2 border-b-2 py-3 text-sm font-medium transition-colors ${
              tabActiva === 'nuevo_gasto'
                ? 'border-blue-600 text-blue-600 dark:border-blue-400 dark:text-blue-400'
                : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <Plus className="h-4 w-4 text-blue-500" />
            Registrar Nuevo Gasto
          </button>

          <button
            onClick={() => setTabActiva('categorias')}
            className={`flex items-center gap-2 border-b-2 py-3 text-sm font-medium transition-colors ${
              tabActiva === 'categorias'
                ? 'border-blue-600 text-blue-600 dark:border-blue-400 dark:text-blue-400'
                : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <SlidersHorizontal className="h-4 w-4" />
            Categorías de Gasto ({categorias.length})
          </button>
        </nav>
      </div>

      {/* CONTENIDO DE TAB 1 Y 2: LISTADO DE GASTOS */}
      {(tabActiva === 'resumen' || tabActiva === 'aprobaciones' || tabActiva === 'mis_gastos') && (
        <div className="space-y-4">
          {/* Barra de Filtros */}
          <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-2 md:grid-cols-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-500">Buscar por Descripción o Colaborador</label>
              <div className="relative mt-1">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  placeholder="Ej: Refrigerio cuadrilla, Juan Perez..."
                  value={busquedaTexto}
                  onChange={(e) => setBusquedaTexto(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-xs text-slate-900 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-500">Estado</label>
              <select
                value={filtroEstado}
                onChange={(e) => setFiltroEstado(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                <option value="todos">Todos los estados</option>
                <option value="borrador">Borrador</option>
                <option value="enviado">Enviado a Revisión</option>
                <option value="aprobado">Aprobado</option>
                <option value="rechazado">Rechazado</option>
                <option value="contabilizado">Contabilizado / Pagado</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-500">Categoría</label>
              <select
                value={filtroCategoria}
                onChange={(e) => setFiltroCategoria(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                <option value="todos">Todas las categorías</option>
                {categorias.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nombre}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Tabla de Rendiciones */}
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Fecha Gasto</th>
                    <th className="px-4 py-3 font-semibold">Colaborador Titular</th>
                    <th className="px-4 py-3 font-semibold">Categoría</th>
                    <th className="px-4 py-3 font-semibold">Descripción / Justificación</th>
                    <th className="px-4 py-3 text-right font-semibold">Importe</th>
                    <th className="px-4 py-3 text-center font-semibold">Estado</th>
                    <th className="px-4 py-3 text-center font-semibold">Acciones Operativas</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {(tabActiva === 'aprobaciones' ? gastosPendientesAprobacion : gastosFiltrados).length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                        No se encontraron rendiciones de gastos registradas con los filtros actuales.
                      </td>
                    </tr>
                  ) : (
                    (tabActiva === 'aprobaciones' ? gastosPendientesAprobacion : gastosFiltrados).map((g) => {
                      return (
                        <tr
                          key={g.id}
                          className="transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/40"
                        >
                          <td className="whitespace-nowrap px-4 py-3 font-medium text-slate-700 dark:text-slate-300">
                            {g.fechaGasto}
                          </td>
                          <td className="px-4 py-3">
                            <p className="font-semibold text-slate-900 dark:text-slate-100">
                              {g.usuarioNombre || 'Usuario'}
                            </p>
                            <p className="font-mono text-[10px] text-slate-400">{g.usuarioCorreo}</p>
                          </td>
                          <td className="px-4 py-3 font-medium text-slate-600 dark:text-slate-400">
                            {g.categoriaNombre || 'General'}
                          </td>
                          <td className="max-w-xs truncate px-4 py-3 text-slate-800 dark:text-slate-200" title={g.descripcion}>
                            {g.descripcion}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-sm font-bold text-slate-900 dark:text-slate-100">
                            S/. {Number(g.importe).toFixed(2)}
                          </td>
                          <td className="px-4 py-3 text-center">
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                                g.estado === 'contabilizado'
                                  ? 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300'
                                  : g.estado === 'aprobado'
                                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                                    : g.estado === 'enviado'
                                      ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                                      : g.estado === 'rechazado'
                                        ? 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300'
                                        : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                              }`}
                            >
                              {g.estado === 'contabilizado'
                                ? 'PAGADO'
                                : g.estado === 'enviado'
                                  ? 'EN REVISIÓN'
                                  : g.estado.toUpperCase()}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-center">
                            <div className="flex items-center justify-center gap-1">
                              <button
                                onClick={() => verDetalleCompleto(g)}
                                title="Ver Detalle e Historial"
                                className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                              >
                                <Eye className="h-4 w-4" />
                              </button>

                              {/* Si está en borrador o rechazado: Enviar a Revisión */}
                              {(g.estado === 'borrador' || g.estado === 'rechazado') && (
                                <button
                                  onClick={() => handleEnviarGasto(g.id)}
                                  title="Enviar a Revisión"
                                  className="flex items-center gap-1 rounded bg-blue-50 px-2 py-0.5 text-[11px] font-bold text-blue-700 hover:bg-blue-100 dark:bg-blue-950/60 dark:text-blue-300"
                                >
                                  <Send className="h-3 w-3" />
                                  Enviar
                                </button>
                              )}

                              {/* Si está enviado: Aprobar o Rechazar */}
                              {g.estado === 'enviado' && (
                                <>
                                  <button
                                    onClick={() => {
                                      setGastoParaAprobar(g);
                                      setMotivoAccion('');
                                    }}
                                    title="Aprobar Rendición"
                                    className="rounded p-1 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/50"
                                  >
                                    <ThumbsUp className="h-4 w-4" />
                                  </button>
                                  <button
                                    onClick={() => {
                                      setGastoParaRechazar(g);
                                      setMotivoAccion('');
                                    }}
                                    title="Rechazar Rendición"
                                    className="rounded p-1 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/50"
                                  >
                                    <ThumbsDown className="h-4 w-4" />
                                  </button>
                                </>
                              )}

                              {/* Si está aprobado: Contabilizar y pagar */}
                              {g.estado === 'aprobado' && (
                                <button
                                  onClick={() => {
                                    setGastoParaContabilizar(g);
                                    setMotivoAccion('');
                                  }}
                                  title="Desembolsar y Contabilizar Movimiento Financiero"
                                  className="flex items-center gap-1 rounded bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white shadow-xs hover:bg-emerald-500"
                                >
                                  <CreditCard className="h-3.5 w-3.5" />
                                  Pagar / Contabilizar
                                </button>
                              )}
                            </div>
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

      {/* TAB 3: REGISTRO DE NUEVO GASTO */}
      {tabActiva === 'nuevo_gasto' && (
        <div className="max-w-2xl rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
            Registro de Gasto de Personal / Viático
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Registre consumos operativos, fletes locales, alimentación de cuadrilla o compras autorizadas. Se guardará
            inicialmente en estado Borrador para su posterior envío formal.
          </p>

          <form onSubmit={handleCrearGasto} className="mt-6 space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  Categoría de Gasto *
                </label>
                <select
                  value={formGasto.categoriaId}
                  onChange={(e) => setFormGasto((prev) => ({ ...prev, categoriaId: e.target.value }))}
                  required
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                >
                  <option value="">Seleccione categoría...</option>
                  {categorias.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nombre}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  Fecha del Gasto *
                </label>
                <input
                  type="date"
                  value={formGasto.fechaGasto}
                  onChange={(e) => setFormGasto((prev) => ({ ...prev, fechaGasto: e.target.value }))}
                  required
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </div>

              <div className="col-span-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  Importe Total (PEN S/.) *
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  placeholder="0.00"
                  value={formGasto.importe}
                  onChange={(e) => setFormGasto((prev) => ({ ...prev, importe: e.target.value }))}
                  required
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-base font-bold text-slate-900 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </div>

              <div className="col-span-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  Descripción y Justificación Operativa *
                </label>
                <textarea
                  rows={3}
                  placeholder="Detalle el motivo del gasto, cuadrilla involucrada, flete o comprobante..."
                  value={formGasto.descripcion}
                  onChange={(e) => setFormGasto((prev) => ({ ...prev, descripcion: e.target.value }))}
                  required
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white p-2.5 text-xs text-slate-900 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-4">
              <button
                type="button"
                onClick={() => setTabActiva('resumen')}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="flex items-center gap-1.5 rounded-lg bg-blue-600 px-5 py-2 text-xs font-bold text-white shadow-sm hover:bg-blue-500"
              >
                <CheckCircle2 className="h-4 w-4" />
                Guardar Borrador
              </button>
            </div>
          </form>
        </div>
      )}

      {/* TAB 4: CATEGORÍAS DE GASTOS */}
      {tabActiva === 'categorias' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Crear Categoría */}
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">Nueva Categoría de Rendición</h2>
            <p className="mt-1 text-xs text-slate-500">Agrupe los gastos por conceptos operativos.</p>

            <form onSubmit={handleCrearCategoria} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase text-slate-700 dark:text-slate-300">
                  Nombre de la Categoría *
                </label>
                <input
                  type="text"
                  placeholder="Ej: Movilidad Local y Pasajes"
                  value={formCat.nombre}
                  onChange={(e) => setFormCat((prev) => ({ ...prev, nombre: e.target.value }))}
                  required
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </div>

              <button
                type="submit"
                className="w-full rounded-lg bg-blue-600 py-2 text-xs font-bold text-white shadow-sm hover:bg-blue-500"
              >
                + Registrar Categoría
              </button>
            </form>
          </div>

          {/* Listado de Categorías */}
          <div className="lg:col-span-2">
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <div className="border-b border-slate-200 bg-slate-50 px-4 py-3 font-semibold text-slate-700 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-300">
                Categorías de Gastos Activas ({categorias.length})
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {categorias.map((c) => (
                  <div key={c.id} className="flex items-center justify-between p-4">
                    <div>
                      <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">{c.nombre}</h4>
                      {c.categoriaFinancieraNombre && (
                        <p className="text-xs text-slate-500">
                          Vinculada a Cuenta Financiera: {c.categoriaFinancieraNombre}
                        </p>
                      )}
                    </div>
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-400">
                      Activa
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL DETALLE DE GASTO E HISTORIAL DE DECISIONES */}
      {gastoDetalle && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Receipt className="h-5 w-5 text-blue-600" />
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Detalle de Rendición de Gasto
                </h3>
              </div>
              <button
                onClick={() => setGastoDetalle(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800"
              >
                <XCircle className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-3 text-xs">
              <div className="flex justify-between rounded-lg bg-slate-50 p-3 dark:bg-slate-800/50">
                <span className="font-medium text-slate-500">Importe a Rendir:</span>
                <span className="font-mono text-base font-black text-slate-900 dark:text-slate-100">
                  S/. {Number(gastoDetalle.importe).toFixed(2)}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 text-slate-600 dark:text-slate-400">
                <div>
                  <span className="font-semibold text-slate-500">Titular:</span>{' '}
                  <span className="font-bold text-slate-800 dark:text-slate-200">
                    {gastoDetalle.usuarioNombre || gastoDetalle.usuarioId}
                  </span>
                </div>
                <div>
                  <span className="font-semibold text-slate-500">Estado Actual:</span>{' '}
                  <span className="font-bold uppercase text-slate-800 dark:text-slate-200">{gastoDetalle.estado}</span>
                </div>
                <div>
                  <span className="font-semibold text-slate-500">Categoría:</span>{' '}
                  <span className="font-medium text-slate-800 dark:text-slate-200">{gastoDetalle.categoriaNombre}</span>
                </div>
                <div>
                  <span className="font-semibold text-slate-500">Fecha del Gasto:</span>{' '}
                  <span className="font-medium text-slate-800 dark:text-slate-200">{gastoDetalle.fechaGasto}</span>
                </div>
              </div>

              <div className="border-t border-slate-100 pt-2 dark:border-slate-800">
                <span className="font-semibold text-slate-500">Descripción / Justificación:</span>
                <p className="mt-1 rounded-lg bg-slate-50 p-2.5 font-medium text-slate-800 dark:bg-slate-800/40 dark:text-slate-200">
                  {gastoDetalle.descripcion}
                </p>
              </div>

              {gastoDetalle.movimientoFinancieroId && (
                <div className="rounded-lg border border-blue-100 bg-blue-50/50 p-3 text-blue-900 dark:border-blue-900/50 dark:bg-blue-950/30 dark:text-blue-200">
                  <p className="font-bold">Información de Contabilización:</p>
                  <p className="font-mono text-[11px]">Movimiento ID: {gastoDetalle.movimientoFinancieroId}</p>
                </div>
              )}

              {/* Trazabilidad Inmutable de Decisiones */}
              <div className="border-t border-slate-100 pt-3 dark:border-slate-800">
                <h4 className="font-bold text-slate-800 dark:text-slate-200">Historial Inmutable de Decisiones</h4>
                {gastoDetalle.decisiones && gastoDetalle.decisiones.length > 0 ? (
                  <div className="mt-2 space-y-2">
                    {gastoDetalle.decisiones.map((d) => (
                      <div
                        key={d.id}
                        className="rounded-lg border border-slate-100 bg-slate-50 p-2.5 text-[11px] dark:border-slate-800 dark:bg-slate-800/50"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                            {d.decision}
                          </span>
                          <span className="text-slate-400">{new Date(d.fechaCreacion).toLocaleString()}</span>
                        </div>
                        {d.motivo && <p className="mt-1 text-slate-600 dark:text-slate-400">"{d.motivo}"</p>}
                        {d.usuarioCreacionNombre && (
                          <p className="mt-0.5 text-[10px] text-slate-400">Por: {d.usuarioCreacionNombre}</p>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="mt-1 text-slate-400">Sin decisiones de jefatura registradas aún.</p>
                )}
              </div>
            </div>

            <div className="mt-6 flex justify-end border-t border-slate-100 pt-3 dark:border-slate-800">
              <button
                onClick={() => setGastoDetalle(null)}
                className="rounded-lg bg-slate-100 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL DE APROBACIÓN */}
      {gastoParaAprobar && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-emerald-200 bg-white p-6 shadow-xl dark:border-emerald-900/60 dark:bg-slate-900">
            <div className="flex items-center gap-3 text-emerald-600">
              <ThumbsUp className="h-6 w-6" />
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">Aprobar Rendición de Gasto</h3>
            </div>

            <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">
              ¿Confirmar la aprobación de la rendición de <strong>{gastoParaAprobar.usuarioNombre}</strong> por{' '}
              <strong>S/. {Number(gastoParaAprobar.importe).toFixed(2)}</strong>?
            </p>

            <div className="mt-4">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                Observación o Nota de Aprobación (Opcional)
              </label>
              <textarea
                rows={2}
                placeholder="Ej: Aprobado conforme a tarifario de cuadrillas..."
                value={motivoAccion}
                onChange={(e) => setMotivoAccion(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2.5 text-xs text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setGastoParaAprobar(null)}
                disabled={procesandoAccion}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmarAprobacion}
                disabled={procesandoAccion}
                className="flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-emerald-500"
              >
                {procesandoAccion ? 'Aprobando...' : 'Confirmar Aprobación'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL DE RECHAZO */}
      {gastoParaRechazar && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-red-200 bg-white p-6 shadow-xl dark:border-red-900/60 dark:bg-slate-900">
            <div className="flex items-center gap-3 text-red-600">
              <ThumbsDown className="h-6 w-6" />
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">Rechazar Rendición de Gasto</h3>
            </div>

            <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">
              La rendición por <strong>S/. {Number(gastoParaRechazar.importe).toFixed(2)}</strong> será devuelta al
              colaborador. Indique el motivo formal del rechazo.
            </p>

            <div className="mt-4">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                Motivo Obligatorio de Rechazo *
              </label>
              <textarea
                rows={3}
                placeholder="Indique las correcciones necesarias o justificación del rechazo..."
                value={motivoAccion}
                onChange={(e) => setMotivoAccion(e.target.value)}
                required
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2.5 text-xs text-slate-900 outline-none focus:border-red-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setGastoParaRechazar(null)}
                disabled={procesandoAccion}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmarRechazo}
                disabled={procesandoAccion}
                className="flex items-center gap-1.5 rounded-lg bg-red-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-red-500"
              >
                {procesandoAccion ? 'Rechazando...' : 'Confirmar Rechazo'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL DE CONTABILIZACIÓN / PAGO */}
      {gastoParaContabilizar && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-blue-200 bg-white p-6 shadow-xl dark:border-blue-900/60 dark:bg-slate-900">
            <div className="flex items-center gap-3 text-blue-600">
              <CreditCard className="h-6 w-6" />
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Desembolsar y Contabilizar Gasto
              </h3>
            </div>

            <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">
              Se generará un asiento de egreso en el módulo de Finanzas por el monto de{' '}
              <strong>S/. {Number(gastoParaContabilizar.importe).toFixed(2)}</strong>.
            </p>

            <div className="mt-4 space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                  Cuenta Financiera / Caja Chica de Desembolso *
                </label>
                <select
                  value={cuentaSeleccionadaId}
                  onChange={(e) => setCuentaSeleccionadaId(e.target.value)}
                  required
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                >
                  <option value="">Seleccione cuenta...</option>
                  {cuentas.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nombre} ({c.moneda}) — Saldo: S/. {Number(c.saldoActual).toFixed(2)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                  Glosa de Contabilización
                </label>
                <input
                  type="text"
                  placeholder="Ej: Liquidación viáticos cuadrilla turno noche"
                  value={motivoAccion}
                  onChange={(e) => setMotivoAccion(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setGastoParaContabilizar(null)}
                disabled={procesandoAccion}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmarContabilizacion}
                disabled={procesandoAccion}
                className="flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-blue-500"
              >
                {procesandoAccion ? 'Contabilizando...' : 'Ejecutar Desembolso'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
