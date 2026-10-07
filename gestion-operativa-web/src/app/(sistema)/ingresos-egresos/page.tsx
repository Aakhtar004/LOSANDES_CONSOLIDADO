'use client';

import React, { useState, useEffect, useTransition } from 'react';
import { ClienteApi } from '@/compartido/cliente-api';
import {
  DollarSign,
  TrendingUp,
  TrendingDown,
  ArrowRightLeft,
  Wallet,
  Building,
  Plus,
  RefreshCw,
  Search,
  Filter,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  FileText,
  CreditCard,
  Ban,
  Eye,
  SlidersHorizontal,
  ChevronRight,
  Landmark,
  Receipt,
  HelpCircle,
} from 'lucide-react';

interface CuentaFinanciera {
  id: string;
  codigo: string;
  nombre: string;
  tipo: 'banco' | 'caja_chica' | 'tarjeta' | 'billetera_digital';
  banco?: string;
  numeroCuenta?: string;
  numeroCci?: string;
  moneda: 'PEN' | 'USD';
  saldoActual: number;
  esActiva: boolean;
  descripcion?: string;
  creadoEn: string;
}

interface CategoriaFinanciera {
  id: string;
  codigo: string;
  nombre: string;
  tipo: 'ingreso' | 'egreso' | 'ambos';
  esActiva: boolean;
  descripcion?: string;
}

interface MovimientoFinanciero {
  id: string;
  numeroOperacionInterna: string;
  tipoMovimiento: 'ingreso' | 'egreso' | 'transferencia_salida' | 'transferencia_entrada';
  cuentaId: string;
  cuentaNombre?: string;
  categoriaId?: string;
  categoriaNombre?: string;
  monto: number;
  moneda: 'PEN' | 'USD';
  tipoCambio: number;
  tipoComprobante?: string;
  serieComprobante?: string;
  numeroComprobante?: string;
  rucContraparte?: string;
  razonSocialContraparte?: string;
  medioPago?: string;
  numeroOperacionBancaria?: string;
  concepto: string;
  fechaOperacion: string;
  estado: 'pendiente' | 'contabilizado' | 'anulado';
  motivoAnulacion?: string;
  anuladoEn?: string;
  creadoEn: string;
}

interface ResumenFinanciero {
  saldoTotalPEN: number;
  saldoTotalUSD: number;
  totalCuentas: number;
  cuentas: CuentaFinanciera[];
}

export default function PaginaIngresosEgresos() {
  const [tabActiva, setTabActiva] = useState<
    'resumen' | 'movimientos' | 'nuevo_movimiento' | 'transferencia' | 'cuentas' | 'categorias'
  >('resumen');

  const [resumen, setResumen] = useState<ResumenFinanciero | null>(null);
  const [cuentas, setCuentas] = useState<CuentaFinanciera[]>([]);
  const [categorias, setCategorias] = useState<CategoriaFinanciera[]>([]);
  const [movimientos, setMovimientos] = useState<MovimientoFinanciero[]>([]);
  const [cargando, setCargando] = useState(true);
  const [isPending, startTransition] = useTransition();

  // Filtros de movimientos
  const [filtroTipo, setFiltroTipo] = useState<string>('todos');
  const [filtroCuenta, setFiltroCuenta] = useState<string>('todos');
  const [filtroEstado, setFiltroEstado] = useState<string>('todos');
  const [busquedaTexto, setBusquedaTexto] = useState<string>('');

  // Notificaciones locales
  const [mensajeExito, setMensajeExito] = useState<string | null>(null);
  const [mensajeError, setMensajeError] = useState<string | null>(null);

  // Modal de Detalle
  const [movimientoSeleccionado, setMovimientoSeleccionado] = useState<MovimientoFinanciero | null>(null);

  // Modal de Anulación
  const [movimientoParaAnular, setMovimientoParaAnular] = useState<MovimientoFinanciero | null>(null);
  const [motivoAnulacion, setMotivoAnulacion] = useState<string>('');
  const [anulando, setAnulando] = useState(false);

  // Formulario Nuevo Movimiento
  const [formMov, setFormMov] = useState({
    tipoMovimiento: 'ingreso' as 'ingreso' | 'egreso',
    cuentaId: '',
    categoriaId: '',
    monto: '',
    moneda: 'PEN' as 'PEN' | 'USD',
    tipoCambio: '3.75',
    tipoComprobante: 'factura',
    serieComprobante: '',
    numeroComprobante: '',
    rucContraparte: '',
    razonSocialContraparte: '',
    medioPago: 'transferencia',
    numeroOperacionBancaria: '',
    concepto: '',
    fechaOperacion: new Date().toISOString().split('T')[0],
  });

  // Formulario Transferencia
  const [formTransf, setFormTransf] = useState({
    cuentaOrigenId: '',
    cuentaDestinoId: '',
    monto: '',
    moneda: 'PEN' as 'PEN' | 'USD',
    numeroOperacion: '',
    concepto: 'Traspaso de fondos operativo',
    fechaOperacion: new Date().toISOString().split('T')[0],
  });

  // Formulario Nueva Cuenta
  const [formCuenta, setFormCuenta] = useState({
    codigo: '',
    nombre: '',
    tipo: 'banco' as 'banco' | 'caja_chica' | 'tarjeta' | 'billetera_digital',
    banco: 'BCP',
    numeroCuenta: '',
    numeroCci: '',
    moneda: 'PEN' as 'PEN' | 'USD',
    saldoInicial: '0',
    descripcion: '',
  });

  // Formulario Nueva Categoría
  const [formCat, setFormCat] = useState({
    codigo: '',
    nombre: '',
    tipo: 'ingreso' as 'ingreso' | 'egreso' | 'ambos',
    descripcion: '',
  });

  const cargarDatos = async () => {
    setCargando(true);
    setMensajeError(null);
    try {
      const [resResumen, resCuentas, resCategorias, resMovs] = await Promise.all([
        ClienteApi.get<ResumenFinanciero>('/finanzas/resumen'),
        ClienteApi.get<CuentaFinanciera[]>('/finanzas/cuentas'),
        ClienteApi.get<CategoriaFinanciera[]>('/finanzas/categorias'),
        ClienteApi.get<MovimientoFinanciero[]>('/finanzas/movimientos', { limite: 100 }),
      ]);

      setResumen(resResumen);
      setCuentas(resCuentas || []);
      setCategorias(resCategorias || []);
      setMovimientos(resMovs || []);

      if (resCuentas && resCuentas.length > 0) {
        if (!formMov.cuentaId) setFormMov((prev) => ({ ...prev, cuentaId: resCuentas[0].id }));
        if (!formTransf.cuentaOrigenId) setFormTransf((prev) => ({ ...prev, cuentaOrigenId: resCuentas[0].id }));
        if (!formTransf.cuentaDestinoId && resCuentas.length > 1) {
          setFormTransf((prev) => ({ ...prev, cuentaDestinoId: resCuentas[1].id }));
        }
      }
      if (resCategorias && resCategorias.length > 0 && !formMov.categoriaId) {
        setFormMov((prev) => ({ ...prev, categoriaId: resCategorias[0].id }));
      }
    } catch (err: any) {
      setMensajeError(err.message || 'Error al sincronizar datos financieros con el servidor');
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

  const handleCrearMovimiento = async (e: React.FormEvent) => {
    e.preventDefault();
    setMensajeError(null);
    try {
      if (!formMov.cuentaId) throw new Error('Debe seleccionar una cuenta bancaria o caja');
      if (!formMov.monto || parseFloat(formMov.monto) <= 0) throw new Error('El monto debe ser mayor a cero');
      if (!formMov.concepto.trim()) throw new Error('Debe ingresar un concepto claro');

      await ClienteApi.post('/finanzas/movimientos', {
        tipoMovimiento: formMov.tipoMovimiento,
        cuentaId: formMov.cuentaId,
        categoriaId: formMov.categoriaId || undefined,
        monto: parseFloat(formMov.monto),
        moneda: formMov.moneda,
        tipoCambio: parseFloat(formMov.tipoCambio) || 1.0,
        tipoComprobante: formMov.tipoComprobante || undefined,
        serieComprobante: formMov.serieComprobante || undefined,
        numeroComprobante: formMov.numeroComprobante || undefined,
        rucContraparte: formMov.rucContraparte || undefined,
        razonSocialContraparte: formMov.razonSocialContraparte || undefined,
        medioPago: formMov.medioPago || undefined,
        numeroOperacionBancaria: formMov.numeroOperacionBancaria || undefined,
        concepto: formMov.concepto.trim(),
        fechaOperacion: formMov.fechaOperacion,
      });

      notificarExito(`Movimiento de ${formMov.tipoMovimiento.toUpperCase()} registrado exitosamente.`);
      setFormMov((prev) => ({
        ...prev,
        monto: '',
        serieComprobante: '',
        numeroComprobante: '',
        rucContraparte: '',
        razonSocialContraparte: '',
        numeroOperacionBancaria: '',
        concepto: '',
      }));
      setTabActiva('movimientos');
      await cargarDatos();
    } catch (err: any) {
      setMensajeError(err.message || 'Error al registrar el movimiento');
    }
  };

  const handleCrearTransferencia = async (e: React.FormEvent) => {
    e.preventDefault();
    setMensajeError(null);
    try {
      if (!formTransf.cuentaOrigenId || !formTransf.cuentaDestinoId) {
        throw new Error('Debe seleccionar cuenta de origen y destino');
      }
      if (formTransf.cuentaOrigenId === formTransf.cuentaDestinoId) {
        throw new Error('La cuenta de origen y destino no pueden ser la misma');
      }
      if (!formTransf.monto || parseFloat(formTransf.monto) <= 0) {
        throw new Error('El monto a transferir debe ser mayor a cero');
      }

      await ClienteApi.post('/finanzas/transferencias', {
        cuentaOrigenId: formTransf.cuentaOrigenId,
        cuentaDestinoId: formTransf.cuentaDestinoId,
        monto: parseFloat(formTransf.monto),
        moneda: formTransf.moneda,
        numeroOperacion: formTransf.numeroOperacion || undefined,
        concepto: formTransf.concepto.trim(),
        fechaOperacion: formTransf.fechaOperacion,
      });

      notificarExito(`Transferencia entre cuentas ejecutada exitosamente.`);
      setFormTransf((prev) => ({ ...prev, monto: '', numeroOperacion: '' }));
      setTabActiva('movimientos');
      await cargarDatos();
    } catch (err: any) {
      setMensajeError(err.message || 'Error al ejecutar la transferencia');
    }
  };

  const handleCrearCuenta = async (e: React.FormEvent) => {
    e.preventDefault();
    setMensajeError(null);
    try {
      if (!formCuenta.codigo.trim() || !formCuenta.nombre.trim()) {
        throw new Error('El código y nombre de cuenta son obligatorios');
      }

      await ClienteApi.post('/finanzas/cuentas', {
        codigo: formCuenta.codigo.trim().toUpperCase(),
        nombre: formCuenta.nombre.trim(),
        tipo: formCuenta.tipo,
        banco: formCuenta.tipo === 'banco' ? formCuenta.banco : undefined,
        numeroCuenta: formCuenta.numeroCuenta || undefined,
        numeroCci: formCuenta.numeroCci || undefined,
        moneda: formCuenta.moneda,
        saldoInicial: parseFloat(formCuenta.saldoInicial) || 0,
        descripcion: formCuenta.descripcion || undefined,
      });

      notificarExito(`Cuenta ${formCuenta.nombre} creada exitosamente.`);
      setFormCuenta({
        codigo: '',
        nombre: '',
        tipo: 'banco',
        banco: 'BCP',
        numeroCuenta: '',
        numeroCci: '',
        moneda: 'PEN',
        saldoInicial: '0',
        descripcion: '',
      });
      setTabActiva('resumen');
      await cargarDatos();
    } catch (err: any) {
      setMensajeError(err.message || 'Error al crear la cuenta financiera');
    }
  };

  const handleCrearCategoria = async (e: React.FormEvent) => {
    e.preventDefault();
    setMensajeError(null);
    try {
      if (!formCat.codigo.trim() || !formCat.nombre.trim()) {
        throw new Error('El código y nombre de la categoría son obligatorios');
      }

      await ClienteApi.post('/finanzas/categorias', {
        codigo: formCat.codigo.trim().toUpperCase(),
        nombre: formCat.nombre.trim(),
        tipo: formCat.tipo,
        descripcion: formCat.descripcion || undefined,
      });

      notificarExito(`Categoría ${formCat.nombre} registrada exitosamente.`);
      setFormCat({
        codigo: '',
        nombre: '',
        tipo: 'ingreso',
        descripcion: '',
      });
      await cargarDatos();
    } catch (err: any) {
      setMensajeError(err.message || 'Error al registrar la categoría');
    }
  };

  const handleAnularMovimiento = async () => {
    if (!movimientoParaAnular) return;
    if (!motivoAnulacion.trim() || motivoAnulacion.trim().length < 5) {
      setMensajeError('Debe ingresar un motivo de anulación detallado (mínimo 5 caracteres)');
      return;
    }

    setAnulando(true);
    setMensajeError(null);
    try {
      await ClienteApi.post(`/finanzas/movimientos/${movimientoParaAnular.id}/anular`, {
        motivo: motivoAnulacion.trim(),
      });

      notificarExito(`Movimiento ${movimientoParaAnular.numeroOperacionInterna} anulado y saldo revertido.`);
      setMovimientoParaAnular(null);
      setMotivoAnulacion('');
      await cargarDatos();
    } catch (err: any) {
      setMensajeError(err.message || 'Error al anular el movimiento');
    } finally {
      setAnulando(false);
    }
  };

  // Filtrado de movimientos
  const movimientosFiltrados = movimientos.filter((m) => {
    if (filtroTipo !== 'todos' && m.tipoMovimiento !== filtroTipo) return false;
    if (filtroCuenta !== 'todos' && m.cuentaId !== filtroCuenta) return false;
    if (filtroEstado !== 'todos' && m.estado !== filtroEstado) return false;
    if (busquedaTexto.trim()) {
      const q = busquedaTexto.toLowerCase();
      const matchConcepto = m.concepto.toLowerCase().includes(q);
      const matchOp = m.numeroOperacionInterna?.toLowerCase().includes(q);
      const matchBco = m.numeroOperacionBancaria?.toLowerCase().includes(q);
      const matchRuc = m.rucContraparte?.toLowerCase().includes(q);
      const matchRazon = m.razonSocialContraparte?.toLowerCase().includes(q);
      const matchDoc = `${m.serieComprobante || ''}-${m.numeroComprobante || ''}`.toLowerCase().includes(q);
      if (!matchConcepto && !matchOp && !matchBco && !matchRuc && !matchRazon && !matchDoc) return false;
    }
    return true;
  });

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <span className="rounded bg-emerald-100 px-2 py-0.5 text-xs font-bold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
              M00
            </span>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              Ingresos y Egresos (Finanzas)
            </h1>
          </div>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Control de cuentas bancarias, caja chica, facturación comercial, cobros y traspasos operativos.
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
            onClick={() => setTabActiva('nuevo_movimiento')}
            className="flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-emerald-500"
          >
            <Plus className="h-4 w-4" />
            Nuevo Movimiento
          </button>
          <button
            onClick={() => setTabActiva('transferencia')}
            className="flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-blue-500"
          >
            <ArrowRightLeft className="h-4 w-4" />
            Transferencia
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

      {/* Resumen Superior */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Saldo Total Soles</span>
            <div className="rounded-lg bg-emerald-50 p-2 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400">
              <DollarSign className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3">
            <span className="text-2xl font-extrabold text-slate-900 dark:text-white">
              S/. {(resumen?.saldoTotalPEN ?? 0).toLocaleString('es-PE', { minimumFractionDigits: 2 })}
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500">Consolidado en cuentas PEN activas</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Saldo Total Dólares</span>
            <div className="rounded-lg bg-blue-50 p-2 text-blue-600 dark:bg-blue-950 dark:text-blue-400">
              <Landmark className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3">
            <span className="text-2xl font-extrabold text-slate-900 dark:text-white">
              $ {(resumen?.saldoTotalUSD ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500">Consolidado en cuentas USD activas</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Cuentas Financieras</span>
            <div className="rounded-lg bg-purple-50 p-2 text-purple-600 dark:bg-purple-950 dark:text-purple-400">
              <Wallet className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3">
            <span className="text-2xl font-extrabold text-slate-900 dark:text-white">{cuentas.length}</span>
          </div>
          <p className="mt-1 text-xs text-slate-500">Bancos y Cajas Chicas operativas</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Movimientos Registrados</span>
            <div className="rounded-lg bg-amber-50 p-2 text-amber-600 dark:bg-amber-950 dark:text-amber-400">
              <Receipt className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3">
            <span className="text-2xl font-extrabold text-slate-900 dark:text-white">{movimientos.length}</span>
          </div>
          <p className="mt-1 text-xs text-slate-500">Historial transaccional auditado</p>
        </div>
      </div>

      {/* Tabs Principales */}
      <div className="border-b border-slate-200 dark:border-slate-800">
        <nav className="-mb-px flex space-x-6 overflow-x-auto text-sm font-medium">
          <button
            onClick={() => setTabActiva('resumen')}
            className={`flex items-center gap-2 border-b-2 py-3 text-sm font-medium transition-colors ${
              tabActiva === 'resumen'
                ? 'border-emerald-600 text-emerald-600 dark:border-emerald-400 dark:text-emerald-400'
                : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <Wallet className="h-4 w-4" />
            Cuentas y Saldos
          </button>

          <button
            onClick={() => setTabActiva('movimientos')}
            className={`flex items-center gap-2 border-b-2 py-3 text-sm font-medium transition-colors ${
              tabActiva === 'movimientos'
                ? 'border-emerald-600 text-emerald-600 dark:border-emerald-400 dark:text-emerald-400'
                : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <Receipt className="h-4 w-4" />
            Libro Diario / Movimientos ({movimientos.length})
          </button>

          <button
            onClick={() => setTabActiva('nuevo_movimiento')}
            className={`flex items-center gap-2 border-b-2 py-3 text-sm font-medium transition-colors ${
              tabActiva === 'nuevo_movimiento'
                ? 'border-emerald-600 text-emerald-600 dark:border-emerald-400 dark:text-emerald-400'
                : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <TrendingUp className="h-4 w-4 text-emerald-500" />
            Registrar Ingreso / Egreso
          </button>

          <button
            onClick={() => setTabActiva('transferencia')}
            className={`flex items-center gap-2 border-b-2 py-3 text-sm font-medium transition-colors ${
              tabActiva === 'transferencia'
                ? 'border-emerald-600 text-emerald-600 dark:border-emerald-400 dark:text-emerald-400'
                : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <ArrowRightLeft className="h-4 w-4 text-blue-500" />
            Transferencia entre Cuentas
          </button>

          <button
            onClick={() => setTabActiva('cuentas')}
            className={`flex items-center gap-2 border-b-2 py-3 text-sm font-medium transition-colors ${
              tabActiva === 'cuentas'
                ? 'border-emerald-600 text-emerald-600 dark:border-emerald-400 dark:text-emerald-400'
                : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <Building className="h-4 w-4" />
            Configurar Cuentas
          </button>

          <button
            onClick={() => setTabActiva('categorias')}
            className={`flex items-center gap-2 border-b-2 py-3 text-sm font-medium transition-colors ${
              tabActiva === 'categorias'
                ? 'border-emerald-600 text-emerald-600 dark:border-emerald-400 dark:text-emerald-400'
                : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <SlidersHorizontal className="h-4 w-4" />
            Categorías Presupuestales
          </button>
        </nav>
      </div>

      {/* CONTENIDO DE TABS */}

      {/* TAB 1: RESUMEN Y CUENTAS */}
      {tabActiva === 'resumen' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">Cuentas Bancarias y Cajas Chicas</h2>
            <button
              onClick={() => setTabActiva('cuentas')}
              className="flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <Plus className="h-3.5 w-3.5" />
              Nueva Cuenta
            </button>
          </div>

          {cuentas.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center dark:border-slate-700">
              <Wallet className="mx-auto h-12 w-12 text-slate-400" />
              <h3 className="mt-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                No hay cuentas financieras creadas
              </h3>
              <p className="mt-1 text-xs text-slate-500">
                Configure su primera cuenta corriente, cuenta de ahorros o caja chica para comenzar a registrar
                movimientos.
              </p>
              <button
                onClick={() => setTabActiva('cuentas')}
                className="mt-4 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
              >
                Crear Cuenta Ahora
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
              {cuentas.map((c) => (
                <div
                  key={c.id}
                  className="relative flex flex-col justify-between overflow-hidden rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition-all hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                        {c.tipo === 'banco' ? (c.banco ? `Banco ${c.banco}` : 'Banco') : 'Caja Chica'}
                      </span>
                      <h3 className="mt-1 text-base font-bold text-slate-900 dark:text-white">{c.nombre}</h3>
                      <p className="font-mono text-xs text-slate-500">{c.codigo}</p>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                        c.moneda === 'PEN'
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                          : 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300'
                      }`}
                    >
                      {c.moneda}
                    </span>
                  </div>

                  <div className="my-5 rounded-lg bg-slate-50 p-3.5 dark:bg-slate-800/50">
                    <span className="text-xs font-medium text-slate-500">Saldo Disponible</span>
                    <div className="mt-1 text-2xl font-black text-slate-900 dark:text-slate-100">
                      {c.moneda === 'PEN' ? 'S/. ' : '$ '}
                      {Number(c.saldoActual).toLocaleString('es-PE', { minimumFractionDigits: 2 })}
                    </div>
                  </div>

                  <div className="space-y-1.5 border-t border-slate-100 pt-3 text-xs text-slate-500 dark:border-slate-800">
                    {c.numeroCuenta && (
                      <div className="flex justify-between">
                        <span>N° Cuenta:</span>
                        <span className="font-mono font-medium text-slate-700 dark:text-slate-300">
                          {c.numeroCuenta}
                        </span>
                      </div>
                    )}
                    {c.numeroCci && (
                      <div className="flex justify-between">
                        <span>CCI:</span>
                        <span className="font-mono font-medium text-slate-700 dark:text-slate-300">{c.numeroCci}</span>
                      </div>
                    )}
                  </div>

                  <div className="mt-4 flex gap-2 pt-2">
                    <button
                      onClick={() => {
                        setFormMov((prev) => ({ ...prev, cuentaId: c.id, moneda: c.moneda }));
                        setTabActiva('nuevo_movimiento');
                      }}
                      className="flex-1 rounded-lg border border-slate-200 bg-white py-1.5 text-center text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                    >
                      + Movimiento
                    </button>
                    <button
                      onClick={() => {
                        setFiltroCuenta(c.id);
                        setTabActiva('movimientos');
                      }}
                      className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                    >
                      Ver Kardex
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: LIBRO DIARIO / MOVIMIENTOS */}
      {tabActiva === 'movimientos' && (
        <div className="space-y-4">
          {/* Barra de Filtros */}
          <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-2 md:grid-cols-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-500">Buscar por Glosa, Doc, RUC o N° Op</label>
              <div className="relative mt-1">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  placeholder="Ej: F001-442, 20601234567, Flete..."
                  value={busquedaTexto}
                  onChange={(e) => setBusquedaTexto(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-xs text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-500">Tipo Movimiento</label>
              <select
                value={filtroTipo}
                onChange={(e) => setFiltroTipo(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                <option value="todos">Todos los tipos</option>
                <option value="ingreso">Ingresos (+)</option>
                <option value="egreso">Egresos (-)</option>
                <option value="transferencia_salida">Traspaso Salida</option>
                <option value="transferencia_entrada">Traspaso Entrada</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-500">Cuenta</label>
              <select
                value={filtroCuenta}
                onChange={(e) => setFiltroCuenta(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                <option value="todos">Todas las cuentas</option>
                {cuentas.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nombre} ({c.moneda})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-500">Estado</label>
              <select
                value={filtroEstado}
                onChange={(e) => setFiltroEstado(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                <option value="todos">Todos los estados</option>
                <option value="contabilizado">Contabilizado</option>
                <option value="pendiente">Pendiente</option>
                <option value="anulado">Anulado</option>
              </select>
            </div>
          </div>

          {/* Tabla de Movimientos */}
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300">
                  <tr>
                    <th className="px-4 py-3 font-semibold">N° Operación</th>
                    <th className="px-4 py-3 font-semibold">Fecha</th>
                    <th className="px-4 py-3 font-semibold">Cuenta</th>
                    <th className="px-4 py-3 font-semibold">Concepto / Glosa</th>
                    <th className="px-4 py-3 font-semibold">Contraparte / Doc</th>
                    <th className="px-4 py-3 font-semibold">Tipo</th>
                    <th className="px-4 py-3 text-right font-semibold">Monto</th>
                    <th className="px-4 py-3 text-center font-semibold">Estado</th>
                    <th className="px-4 py-3 text-center font-semibold">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {movimientosFiltrados.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="px-4 py-8 text-center text-slate-500">
                        No se encontraron movimientos financieros con los filtros seleccionados.
                      </td>
                    </tr>
                  ) : (
                    movimientosFiltrados.map((m) => {
                      const esIngreso = m.tipoMovimiento === 'ingreso' || m.tipoMovimiento === 'transferencia_entrada';
                      const esAnulado = m.estado === 'anulado';

                      return (
                        <tr
                          key={m.id}
                          className={`transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/40 ${
                            esAnulado ? 'bg-red-50/30 opacity-70 dark:bg-red-950/10' : ''
                          }`}
                        >
                          <td className="px-4 py-3 font-mono font-semibold text-slate-900 dark:text-slate-100">
                            {m.numeroOperacionInterna}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-slate-600 dark:text-slate-300">
                            {m.fechaOperacion}
                          </td>
                          <td className="px-4 py-3 font-medium text-slate-700 dark:text-slate-300">
                            {m.cuentaNombre || 'Cuenta'}
                          </td>
                          <td className="max-w-xs truncate px-4 py-3 font-medium text-slate-900 dark:text-slate-100" title={m.concepto}>
                            {m.concepto}
                            {m.categoriaNombre && (
                              <span className="ml-1.5 inline-block rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600 dark:bg-slate-800 dark:text-slate-400">
                                {m.categoriaNombre}
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-slate-600 dark:text-slate-400">
                            {m.razonSocialContraparte ? (
                              <div>
                                <p className="font-semibold text-slate-800 dark:text-slate-200">
                                  {m.razonSocialContraparte}
                                </p>
                                <p className="font-mono text-[10px] text-slate-400">
                                  {m.rucContraparte && `RUC: ${m.rucContraparte} `}
                                  {m.serieComprobante && `${m.serieComprobante}-${m.numeroComprobante}`}
                                </p>
                              </div>
                            ) : m.serieComprobante ? (
                              <span className="font-mono">
                                {m.serieComprobante}-{m.numeroComprobante}
                              </span>
                            ) : (
                              <span className="text-slate-400">-</span>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold ${
                                m.tipoMovimiento === 'ingreso'
                                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                                  : m.tipoMovimiento === 'egreso'
                                    ? 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300'
                                    : 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300'
                              }`}
                            >
                              {esIngreso ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
                              {m.tipoMovimiento === 'ingreso'
                                ? 'INGRESO'
                                : m.tipoMovimiento === 'egreso'
                                  ? 'EGRESO'
                                  : m.tipoMovimiento === 'transferencia_salida'
                                    ? 'TRASP. SALIDA'
                                    : 'TRASP. ENTRADA'}
                            </span>
                          </td>
                          <td
                            className={`whitespace-nowrap px-4 py-3 text-right font-mono font-bold ${
                              esAnulado
                                ? 'text-slate-400 line-through'
                                : esIngreso
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-red-600 dark:text-red-400'
                            }`}
                          >
                            {esIngreso ? '+ ' : '- '}
                            {m.moneda === 'PEN' ? 'S/. ' : '$ '}
                            {Number(m.monto).toLocaleString('es-PE', { minimumFractionDigits: 2 })}
                          </td>
                          <td className="px-4 py-3 text-center">
                            <span
                              className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                                m.estado === 'contabilizado'
                                  ? 'bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-300'
                                  : m.estado === 'anulado'
                                    ? 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300'
                                    : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                              }`}
                            >
                              {m.estado}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-center">
                            <div className="flex items-center justify-center gap-1">
                              <button
                                onClick={() => setMovimientoSeleccionado(m)}
                                title="Ver Detalle Transacción"
                                className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                              >
                                <Eye className="h-3.5 w-3.5" />
                              </button>
                              {m.estado !== 'anulado' && (
                                <button
                                  onClick={() => setMovimientoParaAnular(m)}
                                  title="Anular Transacción y Revertir Saldo"
                                  className="rounded p-1 text-red-500 hover:bg-red-50 hover:text-red-700 dark:hover:bg-red-950/50"
                                >
                                  <Ban className="h-3.5 w-3.5" />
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

      {/* TAB 3: NUEVO MOVIMIENTO (INGRESO / EGRESO) */}
      {tabActiva === 'nuevo_movimiento' && (
        <div className="max-w-4xl rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
            Registro de Movimiento Financiero (Flujo de Caja)
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Registre cobros por servicios logísticos, ventas, pagos a proveedores o gastos de depósito con impacto
            inmediato en saldo.
          </p>

          <form onSubmit={handleCrearMovimiento} className="mt-6 space-y-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {/* Tipo Movimiento */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  Tipo de Operación *
                </label>
                <div className="mt-1.5 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setFormMov((prev) => ({ ...prev, tipoMovimiento: 'ingreso' }))}
                    className={`flex items-center justify-center gap-2 rounded-lg border py-2.5 text-xs font-bold transition-all ${
                      formMov.tipoMovimiento === 'ingreso'
                        ? 'border-emerald-600 bg-emerald-50 text-emerald-700 shadow-sm dark:bg-emerald-950 dark:text-emerald-300'
                        : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    <TrendingUp className="h-4 w-4" />
                    INGRESO (+)
                  </button>
                  <button
                    type="button"
                    onClick={() => setFormMov((prev) => ({ ...prev, tipoMovimiento: 'egreso' }))}
                    className={`flex items-center justify-center gap-2 rounded-lg border py-2.5 text-xs font-bold transition-all ${
                      formMov.tipoMovimiento === 'egreso'
                        ? 'border-red-600 bg-red-50 text-red-700 shadow-sm dark:bg-red-950 dark:text-red-300'
                        : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    <TrendingDown className="h-4 w-4" />
                    EGRESO (-)
                  </button>
                </div>
              </div>

              {/* Cuenta Bancaria */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  Cuenta / Caja Destino *
                </label>
                <select
                  value={formMov.cuentaId}
                  onChange={(e) => {
                    const c = cuentas.find((x) => x.id === e.target.value);
                    setFormMov((prev) => ({
                      ...prev,
                      cuentaId: e.target.value,
                      moneda: c?.moneda || prev.moneda,
                    }));
                  }}
                  required
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                >
                  <option value="">Seleccione cuenta...</option>
                  {cuentas.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nombre} — {c.moneda} (Saldo: {c.moneda === 'PEN' ? 'S/.' : '$'}{' '}
                      {Number(c.saldoActual).toFixed(2)})
                    </option>
                  ))}
                </select>
              </div>

              {/* Categoría */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  Categoría Presupuestal
                </label>
                <select
                  value={formMov.categoriaId}
                  onChange={(e) => setFormMov((prev) => ({ ...prev, categoriaId: e.target.value }))}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                >
                  <option value="">(Sin categoría específica)</option>
                  {categorias
                    .filter((c) => c.tipo === formMov.tipoMovimiento || c.tipo === 'ambos')
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nombre} ({c.codigo})
                      </option>
                    ))}
                </select>
              </div>

              {/* Monto y Moneda */}
              <div className="grid grid-cols-3 gap-2">
                <div className="col-span-2">
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                    Monto Total *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    placeholder="0.00"
                    value={formMov.monto}
                    onChange={(e) => setFormMov((prev) => ({ ...prev, monto: e.target.value }))}
                    required
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm font-bold text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                    Moneda
                  </label>
                  <select
                    value={formMov.moneda}
                    onChange={(e) => setFormMov((prev) => ({ ...prev, moneda: e.target.value as 'PEN' | 'USD' }))}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  >
                    <option value="PEN">PEN (S/.)</option>
                    <option value="USD">USD ($)</option>
                  </select>
                </div>
              </div>

              {/* Concepto / Glosa */}
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  Concepto / Glosa de Operación *
                </label>
                <input
                  type="text"
                  placeholder="Ej: Cobro de almacenaje régimen 70 cliente Importadora Los Andes..."
                  value={formMov.concepto}
                  onChange={(e) => setFormMov((prev) => ({ ...prev, concepto: e.target.value }))}
                  required
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </div>

              {/* Comprobante */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  Comprobante Comercial
                </label>
                <div className="mt-1.5 grid grid-cols-3 gap-2">
                  <select
                    value={formMov.tipoComprobante}
                    onChange={(e) => setFormMov((prev) => ({ ...prev, tipoComprobante: e.target.value }))}
                    className="rounded-lg border border-slate-300 bg-white px-2 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  >
                    <option value="factura">Factura</option>
                    <option value="boleta">Boleta</option>
                    <option value="recibo_honorarios">R.X.H</option>
                    <option value="nota_credito">N. Crédito</option>
                    <option value="ninguno">Ninguno</option>
                  </select>
                  <input
                    type="text"
                    placeholder="Serie (F001)"
                    value={formMov.serieComprobante}
                    onChange={(e) => setFormMov((prev) => ({ ...prev, serieComprobante: e.target.value.toUpperCase() }))}
                    className="rounded-lg border border-slate-300 bg-white px-2 py-2 text-xs uppercase text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  />
                  <input
                    type="text"
                    placeholder="Número (001245)"
                    value={formMov.numeroComprobante}
                    onChange={(e) => setFormMov((prev) => ({ ...prev, numeroComprobante: e.target.value }))}
                    className="rounded-lg border border-slate-300 bg-white px-2 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  />
                </div>
              </div>

              {/* Contraparte */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  Cliente / Proveedor
                </label>
                <div className="mt-1.5 grid grid-cols-3 gap-2">
                  <input
                    type="text"
                    placeholder="RUC / DNI"
                    value={formMov.rucContraparte}
                    onChange={(e) => setFormMov((prev) => ({ ...prev, rucContraparte: e.target.value }))}
                    className="rounded-lg border border-slate-300 bg-white px-2 py-2 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  />
                  <input
                    type="text"
                    placeholder="Razón Social o Nombre"
                    value={formMov.razonSocialContraparte}
                    onChange={(e) => setFormMov((prev) => ({ ...prev, razonSocialContraparte: e.target.value }))}
                    className="col-span-2 rounded-lg border border-slate-300 bg-white px-2 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  />
                </div>
              </div>

              {/* Medio de Pago y Número de Operación */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  Medio de Pago
                </label>
                <select
                  value={formMov.medioPago}
                  onChange={(e) => setFormMov((prev) => ({ ...prev, medioPago: e.target.value }))}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                >
                  <option value="transferencia">Transferencia Bancaria</option>
                  <option value="deposito">Depósito en Cuenta</option>
                  <option value="efectivo">Efectivo / Caja</option>
                  <option value="tarjeta">Tarjeta Débito/Crédito</option>
                  <option value="cheque">Cheque de Gerencia</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  N° Operación Bancaria / Voucher
                </label>
                <input
                  type="text"
                  placeholder="Ej: 00984512"
                  value={formMov.numeroOperacionBancaria}
                  onChange={(e) => setFormMov((prev) => ({ ...prev, numeroOperacionBancaria: e.target.value }))}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  Fecha de Operación *
                </label>
                <input
                  type="date"
                  value={formMov.fechaOperacion}
                  onChange={(e) => setFormMov((prev) => ({ ...prev, fechaOperacion: e.target.value }))}
                  required
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-4">
              <button
                type="button"
                onClick={() => setTabActiva('movimientos')}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="flex items-center gap-1.5 rounded-lg bg-emerald-600 px-5 py-2 text-xs font-bold text-white shadow-sm hover:bg-emerald-500"
              >
                <CheckCircle2 className="h-4 w-4" />
                Registrar y Contabilizar
              </button>
            </div>
          </form>
        </div>
      )}

      {/* TAB 4: TRANSFERENCIA ENTRE CUENTAS */}
      {tabActiva === 'transferencia' && (
        <div className="max-w-2xl rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
            Transferencia / Traspaso entre Cuentas
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Fondeo de Caja Chica, traspaso entre bancos o concentración de fondos con doble asiento automático.
          </p>

          <form onSubmit={handleCrearTransferencia} className="mt-6 space-y-5">
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  Cuenta Origen (Salida de Fondos) *
                </label>
                <select
                  value={formTransf.cuentaOrigenId}
                  onChange={(e) => setFormTransf((prev) => ({ ...prev, cuentaOrigenId: e.target.value }))}
                  required
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                >
                  <option value="">Seleccione cuenta origen...</option>
                  {cuentas.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nombre} — {c.moneda} (Saldo: {c.moneda === 'PEN' ? 'S/.' : '$'}{' '}
                      {Number(c.saldoActual).toFixed(2)})
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex justify-center">
                <div className="rounded-full bg-slate-100 p-2 text-slate-500 dark:bg-slate-800">
                  <ArrowRightLeft className="h-5 w-5" />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  Cuenta Destino (Entrada de Fondos) *
                </label>
                <select
                  value={formTransf.cuentaDestinoId}
                  onChange={(e) => setFormTransf((prev) => ({ ...prev, cuentaDestinoId: e.target.value }))}
                  required
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                >
                  <option value="">Seleccione cuenta destino...</option>
                  {cuentas.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nombre} — {c.moneda} (Saldo: {c.moneda === 'PEN' ? 'S/.' : '$'}{' '}
                      {Number(c.saldoActual).toFixed(2)})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                    Monto a Transferir *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    placeholder="0.00"
                    value={formTransf.monto}
                    onChange={(e) => setFormTransf((prev) => ({ ...prev, monto: e.target.value }))}
                    required
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm font-bold text-slate-900 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                    Moneda
                  </label>
                  <select
                    value={formTransf.moneda}
                    onChange={(e) => setFormTransf((prev) => ({ ...prev, moneda: e.target.value as 'PEN' | 'USD' }))}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-900 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  >
                    <option value="PEN">PEN (S/.)</option>
                    <option value="USD">USD ($)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  Concepto / Justificación *
                </label>
                <input
                  type="text"
                  value={formTransf.concepto}
                  onChange={(e) => setFormTransf((prev) => ({ ...prev, concepto: e.target.value }))}
                  required
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                    N° Operación Bancaria
                  </label>
                  <input
                    type="text"
                    placeholder="Ej: BCP-TR-99412"
                    value={formTransf.numeroOperacion}
                    onChange={(e) => setFormTransf((prev) => ({ ...prev, numeroOperacion: e.target.value }))}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                    Fecha de Operación *
                  </label>
                  <input
                    type="date"
                    value={formTransf.fechaOperacion}
                    onChange={(e) => setFormTransf((prev) => ({ ...prev, fechaOperacion: e.target.value }))}
                    required
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  />
                </div>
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
                <ArrowRightLeft className="h-4 w-4" />
                Ejecutar Traspaso
              </button>
            </div>
          </form>
        </div>
      )}

      {/* TAB 5: CONFIGURACIÓN DE CUENTAS */}
      {tabActiva === 'cuentas' && (
        <div className="max-w-2xl rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">Crear Nueva Cuenta Financiera</h2>
          <p className="mt-1 text-xs text-slate-500">
            Añada cuentas bancarias operativas (BCP, BBVA, Interbank) o fondos fijos de caja chica.
          </p>

          <form onSubmit={handleCrearCuenta} className="mt-6 space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  Código de Cuenta *
                </label>
                <input
                  type="text"
                  placeholder="Ej: BCP-PEN-01"
                  value={formCuenta.codigo}
                  onChange={(e) => setFormCuenta((prev) => ({ ...prev, codigo: e.target.value.toUpperCase() }))}
                  required
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs uppercase text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  Tipo de Cuenta *
                </label>
                <select
                  value={formCuenta.tipo}
                  onChange={(e) =>
                    setFormCuenta((prev) => ({
                      ...prev,
                      tipo: e.target.value as any,
                    }))
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                >
                  <option value="banco">Banco / Cuenta Corriente</option>
                  <option value="caja_chica">Caja Chica / Efectivo</option>
                  <option value="tarjeta">Tarjeta Corporativa</option>
                  <option value="billetera_digital">Billetera Digital (Yape / Plin)</option>
                </select>
              </div>

              <div className="col-span-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  Nombre Descriptivo *
                </label>
                <input
                  type="text"
                  placeholder="Ej: Cuenta Corriente BCP Soles Depósito Lurín"
                  value={formCuenta.nombre}
                  onChange={(e) => setFormCuenta((prev) => ({ ...prev, nombre: e.target.value }))}
                  required
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </div>

              {formCuenta.tipo === 'banco' && (
                <>
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                      Entidad Financiera
                    </label>
                    <select
                      value={formCuenta.banco}
                      onChange={(e) => setFormCuenta((prev) => ({ ...prev, banco: e.target.value }))}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                    >
                      <option value="BCP">Banco de Crédito del Perú (BCP)</option>
                      <option value="BBVA">BBVA Perú</option>
                      <option value="Interbank">Interbank</option>
                      <option value="Scotiabank">Scotiabank</option>
                      <option value="BanBif">BanBif</option>
                      <option value="Banco de la Nación">Banco de la Nación</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                      N° Cuenta Bancaria
                    </label>
                    <input
                      type="text"
                      placeholder="191-xxxxxxxx-0-xx"
                      value={formCuenta.numeroCuenta}
                      onChange={(e) => setFormCuenta((prev) => ({ ...prev, numeroCuenta: e.target.value }))}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                    />
                  </div>
                  <div className="col-span-2">
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                      Código de Cuenta Interbancario (CCI)
                    </label>
                    <input
                      type="text"
                      placeholder="002-191-xxxxxxxxxxxx-xx"
                      value={formCuenta.numeroCci}
                      onChange={(e) => setFormCuenta((prev) => ({ ...prev, numeroCci: e.target.value }))}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                    />
                  </div>
                </>
              )}

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  Moneda *
                </label>
                <select
                  value={formCuenta.moneda}
                  onChange={(e) => setFormCuenta((prev) => ({ ...prev, moneda: e.target.value as 'PEN' | 'USD' }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                >
                  <option value="PEN">Soles (PEN)</option>
                  <option value="USD">Dólares (USD)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  Saldo Inicial
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={formCuenta.saldoInicial}
                  onChange={(e) => setFormCuenta((prev) => ({ ...prev, saldoInicial: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs font-bold text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </div>

              <div className="col-span-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  Observaciones / Notas
                </label>
                <textarea
                  rows={2}
                  placeholder="Detalles sobre uso de la cuenta, custodio responsable..."
                  value={formCuenta.descripcion}
                  onChange={(e) => setFormCuenta((prev) => ({ ...prev, descripcion: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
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
                className="flex items-center gap-1.5 rounded-lg bg-emerald-600 px-5 py-2 text-xs font-bold text-white shadow-sm hover:bg-emerald-500"
              >
                <CheckCircle2 className="h-4 w-4" />
                Guardar Cuenta
              </button>
            </div>
          </form>
        </div>
      )}

      {/* TAB 6: CATEGORÍAS */}
      {tabActiva === 'categorias' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Formulario Nueva Categoría */}
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">Nueva Categoría Presupuestal</h2>
            <form onSubmit={handleCrearCategoria} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase text-slate-700 dark:text-slate-300">Código *</label>
                <input
                  type="text"
                  placeholder="Ej: CAT-ALM-01"
                  value={formCat.codigo}
                  onChange={(e) => setFormCat((prev) => ({ ...prev, codigo: e.target.value.toUpperCase() }))}
                  required
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs uppercase text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-slate-700 dark:text-slate-300">Nombre *</label>
                <input
                  type="text"
                  placeholder="Ej: Cobro Servicios Almacenaje"
                  value={formCat.nombre}
                  onChange={(e) => setFormCat((prev) => ({ ...prev, nombre: e.target.value }))}
                  required
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-slate-700 dark:text-slate-300">
                  Aplica Para *
                </label>
                <select
                  value={formCat.tipo}
                  onChange={(e) => setFormCat((prev) => ({ ...prev, tipo: e.target.value as any }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                >
                  <option value="ingreso">Solo Ingresos (+)</option>
                  <option value="egreso">Solo Egresos (-)</option>
                  <option value="ambos">Ambos (Ingreso y Egreso)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-slate-700 dark:text-slate-300">
                  Descripción
                </label>
                <textarea
                  rows={2}
                  placeholder="Finalidad del concepto de gasto o ingreso..."
                  value={formCat.descripcion}
                  onChange={(e) => setFormCat((prev) => ({ ...prev, descripcion: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
              </div>

              <button
                type="submit"
                className="w-full rounded-lg bg-emerald-600 py-2 text-xs font-bold text-white shadow-sm hover:bg-emerald-500"
              >
                + Registrar Categoría
              </button>
            </form>
          </div>

          {/* Listado de Categorías */}
          <div className="lg:col-span-2">
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <div className="border-b border-slate-200 bg-slate-50 px-4 py-3 font-semibold text-slate-700 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-300">
                Catálogo de Categorías Activas ({categorias.length})
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {categorias.map((c) => (
                  <div key={c.id} className="flex items-center justify-between p-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-slate-900 dark:text-slate-100">{c.codigo}</span>
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                            c.tipo === 'ingreso'
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                              : c.tipo === 'egreso'
                                ? 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300'
                                : 'bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300'
                          }`}
                        >
                          {c.tipo}
                        </span>
                      </div>
                      <p className="mt-1 text-sm font-semibold text-slate-800 dark:text-slate-200">{c.nombre}</p>
                      {c.descripcion && <p className="text-xs text-slate-500">{c.descripcion}</p>}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL DE DETALLE DE MOVIMIENTO */}
      {movimientoSeleccionado && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <FileText className="h-5 w-5 text-emerald-600" />
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Detalle de Transacción {movimientoSeleccionado.numeroOperacionInterna}
                </h3>
              </div>
              <button
                onClick={() => setMovimientoSeleccionado(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800"
              >
                <XCircle className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-3 text-xs">
              <div className="flex justify-between rounded-lg bg-slate-50 p-3 dark:bg-slate-800/50">
                <span className="font-medium text-slate-500">Monto Transaccionado:</span>
                <span className="font-mono text-base font-black text-slate-900 dark:text-slate-100">
                  {movimientoSeleccionado.moneda === 'PEN' ? 'S/. ' : '$ '}
                  {Number(movimientoSeleccionado.monto).toFixed(2)}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 text-slate-600 dark:text-slate-400">
                <div>
                  <span className="font-semibold text-slate-500">Tipo:</span>{' '}
                  <span className="font-bold uppercase text-slate-800 dark:text-slate-200">
                    {movimientoSeleccionado.tipoMovimiento}
                  </span>
                </div>
                <div>
                  <span className="font-semibold text-slate-500">Estado:</span>{' '}
                  <span className="font-bold uppercase text-slate-800 dark:text-slate-200">
                    {movimientoSeleccionado.estado}
                  </span>
                </div>
                <div>
                  <span className="font-semibold text-slate-500">Cuenta:</span>{' '}
                  <span className="font-medium text-slate-800 dark:text-slate-200">
                    {movimientoSeleccionado.cuentaNombre || movimientoSeleccionado.cuentaId}
                  </span>
                </div>
                <div>
                  <span className="font-semibold text-slate-500">Fecha Operación:</span>{' '}
                  <span className="font-medium text-slate-800 dark:text-slate-200">
                    {movimientoSeleccionado.fechaOperacion}
                  </span>
                </div>
              </div>

              <div className="border-t border-slate-100 pt-2 dark:border-slate-800">
                <span className="font-semibold text-slate-500">Concepto / Glosa:</span>
                <p className="mt-1 font-medium text-slate-800 dark:text-slate-200">
                  {movimientoSeleccionado.concepto}
                </p>
              </div>

              {(movimientoSeleccionado.razonSocialContraparte || movimientoSeleccionado.serieComprobante) && (
                <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
                  <span className="font-bold text-slate-700 dark:text-slate-300">Datos del Comprobante:</span>
                  <div className="mt-1.5 space-y-1">
                    {movimientoSeleccionado.razonSocialContraparte && (
                      <p>
                        <strong className="text-slate-500">Contraparte:</strong>{' '}
                        {movimientoSeleccionado.razonSocialContraparte} ({movimientoSeleccionado.rucContraparte})
                      </p>
                    )}
                    {movimientoSeleccionado.serieComprobante && (
                      <p>
                        <strong className="text-slate-500">Comprobante:</strong>{' '}
                        {movimientoSeleccionado.tipoComprobante?.toUpperCase()}{' '}
                        {movimientoSeleccionado.serieComprobante}-{movimientoSeleccionado.numeroComprobante}
                      </p>
                    )}
                    {movimientoSeleccionado.numeroOperacionBancaria && (
                      <p>
                        <strong className="text-slate-500">N° Op Bancaria / Voucher:</strong>{' '}
                        {movimientoSeleccionado.numeroOperacionBancaria}
                      </p>
                    )}
                  </div>
                </div>
              )}

              {movimientoSeleccionado.estado === 'anulado' && (
                <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-red-800 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
                  <p className="font-bold">Motivo de Anulación:</p>
                  <p className="mt-0.5">{movimientoSeleccionado.motivoAnulacion || 'No especificado'}</p>
                </div>
              )}
            </div>

            <div className="mt-6 flex justify-end border-t border-slate-100 pt-3 dark:border-slate-800">
              <button
                onClick={() => setMovimientoSeleccionado(null)}
                className="rounded-lg bg-slate-100 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL DE CONFIRMACIÓN DE ANULACIÓN */}
      {movimientoParaAnular && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-red-200 bg-white p-6 shadow-xl dark:border-red-900/60 dark:bg-slate-900">
            <div className="flex items-center gap-3 text-red-600">
              <AlertTriangle className="h-6 w-6" />
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                ¿Anular Transacción Financiera?
              </h3>
            </div>

            <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">
              Esta acción revertirá el saldo de la cuenta{' '}
              <strong>{movimientoParaAnular.cuentaNombre || movimientoParaAnular.cuentaId}</strong> por el importe de{' '}
              <strong>
                {movimientoParaAnular.moneda} {Number(movimientoParaAnular.monto).toFixed(2)}
              </strong>
              . El registro quedará marcado como ANULADO en auditoría.
            </p>

            <div className="mt-4">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                Motivo Obligatorio de Anulación *
              </label>
              <textarea
                rows={3}
                placeholder="Indique la justificación contable para anular esta operación..."
                value={motivoAnulacion}
                onChange={(e) => setMotivoAnulacion(e.target.value)}
                required
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2.5 text-xs text-slate-900 outline-none focus:border-red-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setMovimientoParaAnular(null)}
                disabled={anulando}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleAnularMovimiento}
                disabled={anulando}
                className="flex items-center gap-1.5 rounded-lg bg-red-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-red-500 disabled:opacity-50"
              >
                {anulando ? 'Anulando...' : 'Confirmar Anulación'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
