'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useAutenticacion } from '@/proveedores/proveedor-autenticacion';
import { ClienteApi } from '@/compartido/cliente-api';
import {
  Building,
  Database,
  Sparkles,
  KeyRound,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Trash2,
  Eye,
  EyeOff,
  ShieldAlert,
  Play,
  Save,
  ExternalLink,
} from 'lucide-react';

export type CodigoProveedorIa = 'google' | 'openai' | 'anthropic';

export interface ModeloIaDisponible {
  id: string;
  nombre: string;
  proveedor: CodigoProveedorIa;
  soportaExtraccionEstructurada: boolean;
  soportaDocumentos: boolean;
  recomendado?: boolean;
  descripcion?: string;
}

export interface EstadoConfiguracionProveedorIa {
  proveedor: CodigoProveedorIa;
  nombreProveedor: string;
  habilitado: boolean;
  tieneCredencial: boolean;
  mascaraVisible: string | null;
  modeloSeleccionado: string | null;
  modelosDisponibles: ModeloIaDisponible[];
  estadoConexion: 'sin_configurar' | 'configurado' | 'validado' | 'error';
  ultimoMensajeValidacion: string | null;
  fechaUltimaValidacion: string | null;
  versionFila: number;
}

export function PanelIntegracionesIa() {
  const { usuario, organizacionActiva } = useAutenticacion();
  const [proveedores, setProveedores] = useState<EstadoConfiguracionProveedorIa[]>([]);
  const [cargando, setCargando] = useState(true);
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null);
  const [mensajeExito, setMensajeExito] = useState<string | null>(null);

  // Estado local de edición por proveedor
  const [apiKeysInput, setApiKeysInput] = useState<Record<string, string>>({});
  const [mostrarKey, setMostrarKey] = useState<Record<string, boolean>>({});
  const [modelosSeleccionados, setModelosSeleccionados] = useState<Record<string, string>>({});
  const [habilitadosLocal, setHabilitadosLocal] = useState<Record<string, boolean>>({});
  const [procesandoProveedor, setProcesandoProveedor] = useState<Record<string, string | null>>({});

  const roles = (usuario?.roles || organizacionActiva?.roles || []).map((r) => r.toLowerCase());
  const esAdmin =
    roles.includes('administracion') ||
    roles.includes('administrador') ||
    roles.includes('gerencia');

  const cargarConfiguraciones = useCallback(async () => {
    setCargando(true);
    setErrorGeneral(null);
    try {
      const data = await ClienteApi.get<EstadoConfiguracionProveedorIa[]>(
        '/configuracion/integraciones-ia',
      );
      setProveedores(data || []);
      const modMap: Record<string, string> = {};
      const habMap: Record<string, boolean> = {};
      (data || []).forEach((p) => {
        modMap[p.proveedor] = p.modeloSeleccionado || '';
        habMap[p.proveedor] = Boolean(p.habilitado);
      });
      setModelosSeleccionados(modMap);
      setHabilitadosLocal(habMap);
    } catch (err: any) {
      setErrorGeneral(err?.message || 'Error al consultar las configuraciones de proveedores de IA.');
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargarConfiguraciones();
  }, [cargarConfiguraciones]);

  const guardarProveedor = async (codigo: CodigoProveedorIa) => {
    setProcesandoProveedor((prev) => ({ ...prev, [codigo]: 'guardando' }));
    setErrorGeneral(null);
    setMensajeExito(null);
    try {
      const nuevaKey = (apiKeysInput[codigo] || '').trim();
      const modeloSel = modelosSeleccionados[codigo] || null;
      const hab = habilitadosLocal[codigo];

      const actualizado = await ClienteApi.put<EstadoConfiguracionProveedorIa>(
        `/configuracion/integraciones-ia/${codigo}`,
        {
          ...(nuevaKey ? { apiKey: nuevaKey } : {}),
          habilitado: hab,
          modeloSeleccionado: modeloSel || null,
          validarAlGuardar: true,
        },
      );

      setProveedores((prev) =>
        prev.map((p) => (p.proveedor === codigo ? actualizado : p)),
      );
      setApiKeysInput((prev) => ({ ...prev, [codigo]: '' }));
      setModelosSeleccionados((prev) => ({
        ...prev,
        [codigo]: actualizado.modeloSeleccionado || '',
      }));
      setHabilitadosLocal((prev) => ({
        ...prev,
        [codigo]: Boolean(actualizado.habilitado),
      }));
      setMensajeExito(
        `Configuración de ${actualizado.nombreProveedor} guardada correctamente (${
          actualizado.estadoConexion === 'validado' ? 'Conexión validada' : actualizado.estadoConexion
        }).`,
      );
    } catch (err: any) {
      setErrorGeneral(err?.message || 'Error al guardar la configuración del proveedor.');
    } finally {
      setProcesandoProveedor((prev) => ({ ...prev, [codigo]: null }));
    }
  };

  const validarYListarModelos = async (codigo: CodigoProveedorIa) => {
    setProcesandoProveedor((prev) => ({ ...prev, [codigo]: 'validando' }));
    setErrorGeneral(null);
    setMensajeExito(null);
    try {
      const nuevaKey = (apiKeysInput[codigo] || '').trim();
      let actualizado: EstadoConfiguracionProveedorIa;
      if (nuevaKey) {
        actualizado = await ClienteApi.put<EstadoConfiguracionProveedorIa>(
          `/configuracion/integraciones-ia/${codigo}`,
          {
            apiKey: nuevaKey,
            validarAlGuardar: true,
          },
        );
        setApiKeysInput((prev) => ({ ...prev, [codigo]: '' }));
      } else {
        actualizado = await ClienteApi.post<EstadoConfiguracionProveedorIa>(
          `/configuracion/integraciones-ia/${codigo}/validar`,
          {},
        );
      }

      setProveedores((prev) =>
        prev.map((p) => (p.proveedor === codigo ? actualizado : p)),
      );
      setModelosSeleccionados((prev) => ({
        ...prev,
        [codigo]: actualizado.modeloSeleccionado || '',
      }));
      setHabilitadosLocal((prev) => ({
        ...prev,
        [codigo]: Boolean(actualizado.habilitado),
      }));
      if (actualizado.estadoConexion === 'validado') {
        setMensajeExito(
          `${actualizado.nombreProveedor}: ${actualizado.ultimoMensajeValidacion || 'Validación exitosa.'}`,
        );
      } else {
        setErrorGeneral(
          `${actualizado.nombreProveedor}: ${actualizado.ultimoMensajeValidacion || 'Error de validación.'}`,
        );
      }
    } catch (err: any) {
      setErrorGeneral(err?.message || 'No se pudo validar la credencial del proveedor.');
    } finally {
      setProcesandoProveedor((prev) => ({ ...prev, [codigo]: null }));
    }
  };

  const probarModelo = async (codigo: CodigoProveedorIa) => {
    setProcesandoProveedor((prev) => ({ ...prev, [codigo]: 'probando' }));
    setErrorGeneral(null);
    setMensajeExito(null);
    try {
      const modeloSel = modelosSeleccionados[codigo];
      const res = await ClienteApi.post<{
        disponible: boolean;
        proveedor: CodigoProveedorIa;
        modelo: string;
        mensaje: string;
      }>(`/configuracion/integraciones-ia/${codigo}/probar`, {
        modelo: modeloSel || undefined,
      });

      if (res.disponible) {
        setMensajeExito(`Prueba exitosa (${res.modelo}): ${res.mensaje}`);
      } else {
        setErrorGeneral(`Modelo no disponible (${res.modelo}): ${res.mensaje}`);
      }
      await cargarConfiguraciones();
    } catch (err: any) {
      setErrorGeneral(err?.message || 'Error al probar disponibilidad del modelo.');
    } finally {
      setProcesandoProveedor((prev) => ({ ...prev, [codigo]: null }));
    }
  };

  const eliminarCredencial = async (codigo: CodigoProveedorIa, nombre: string) => {
    setProcesandoProveedor((prev) => ({ ...prev, [codigo]: 'eliminando' }));
    setErrorGeneral(null);
    setMensajeExito(null);
    try {
      const actualizado = await ClienteApi.delete<EstadoConfiguracionProveedorIa>(
        `/configuracion/integraciones-ia/${codigo}/credencial`,
      );
      setProveedores((prev) =>
        prev.map((p) => (p.proveedor === codigo ? actualizado : p)),
      );
      setApiKeysInput((prev) => ({ ...prev, [codigo]: '' }));
      setModelosSeleccionados((prev) => ({ ...prev, [codigo]: '' }));
      setHabilitadosLocal((prev) => ({ ...prev, [codigo]: false }));
      setMensajeExito(`Credencial de ${nombre} revocada y eliminada de forma segura.`);
    } catch (err: any) {
      setErrorGeneral(err?.message || 'No se pudo revocar la credencial.');
    } finally {
      setProcesandoProveedor((prev) => ({ ...prev, [codigo]: null }));
    }
  };

  return (
    <div
      data-testid="panel-integraciones-ia"
      className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4 dark:border-slate-800">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Integraciones de Inteligencia Artificial (Extracción Documental M06–M03)
            </h2>
            <p className="text-xs text-slate-500">
              Gestión segura multiproveedor (Google Gemini, OpenAI, Anthropic) con cifrado autenticado AES-256-GCM.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={cargarConfiguraciones}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${cargando ? 'animate-spin' : ''}`} />
          Actualizar Estado
        </button>
      </div>

      {!esAdmin && (
        <div
          data-testid="alerta-solo-admin-ia"
          className="mt-4 flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-300"
        >
          <ShieldAlert className="h-4 w-4 shrink-0" />
          <span>
            Vista de solo lectura: Únicamente los usuarios con rol de <strong>Administración</strong> pueden registrar, modificar o revocar credenciales API key.
          </span>
        </div>
      )}

      {errorGeneral && (
        <div
          data-testid="ia-mensaje-error"
          className="mt-4 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs font-medium text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
        >
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{errorGeneral}</span>
        </div>
      )}

      {mensajeExito && (
        <div
          data-testid="ia-mensaje-exito"
          className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs font-medium text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{mensajeExito}</span>
        </div>
      )}

      <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-3">
        {proveedores.map((prov) => {
          const opActual = procesandoProveedor[prov.proveedor];
          const badgeColor =
            prov.estadoConexion === 'validado'
              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300'
              : prov.estadoConexion === 'error'
              ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300'
              : prov.tieneCredencial
              ? 'bg-blue-100 text-blue-800 dark:bg-blue-950/70 dark:text-blue-300'
              : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400';

          const etiquetaEstado =
            prov.estadoConexion === 'validado'
              ? 'Validado y Activo'
              : prov.estadoConexion === 'error'
              ? 'Error de Conexión'
              : prov.tieneCredencial
              ? 'Credencial Guardada'
              : 'Sin Configurar';

          return (
            <div
              key={prov.proveedor}
              data-testid={`tarjeta-proveedor-ia-${prov.proveedor}`}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-slate-800/30"
            >
              <div className="space-y-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      {prov.nombreProveedor}
                    </h3>
                    <span className="font-mono text-[10px] uppercase text-slate-400">
                      Proveedor: {prov.proveedor}
                    </span>
                  </div>
                  <span
                    data-testid={`estado-proveedor-ia-${prov.proveedor}`}
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${badgeColor}`}
                  >
                    {etiquetaEstado}
                  </span>
                </div>

                {/* Estado de credencial enmascarada */}
                <div className="rounded-lg border border-slate-200/80 bg-white p-2.5 text-xs dark:border-slate-700/70 dark:bg-slate-900">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">Credencial actual:</span>
                    <span
                      data-testid={`mascara-key-${prov.proveedor}`}
                      className="font-mono font-semibold text-slate-800 dark:text-slate-200"
                    >
                      {prov.tieneCredencial && prov.mascaraVisible
                        ? prov.mascaraVisible
                        : 'No registrada'}
                    </span>
                  </div>
                  {prov.ultimoMensajeValidacion && (
                    <p
                      data-testid={`mensaje-validacion-${prov.proveedor}`}
                      className={`mt-1.5 text-[11px] leading-snug ${
                        prov.estadoConexion === 'error'
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {prov.ultimoMensajeValidacion}
                    </p>
                  )}
                </div>

                {/* Campo para ingresar/reemplazar API Key */}
                {esAdmin && (
                  <div className="space-y-1">
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                      {prov.tieneCredencial ? 'Reemplazar API Key:' : 'Registrar API Key:'}
                    </label>
                    <div className="relative flex items-center">
                      <KeyRound className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-slate-400" />
                      <input
                        type={mostrarKey[prov.proveedor] ? 'text' : 'password'}
                        data-testid={`input-apikey-${prov.proveedor}`}
                        value={apiKeysInput[prov.proveedor] || ''}
                        onChange={(e) =>
                          setApiKeysInput((prev) => ({
                            ...prev,
                            [prov.proveedor]: e.target.value,
                          }))
                        }
                        placeholder={
                          prov.tieneCredencial
                            ? 'Ingresar nueva llave para actualizar...'
                            : 'Pegar API key del proveedor...'
                        }
                        autoComplete="off"
                        className="w-full rounded-lg border border-slate-300 bg-white py-1.5 pr-8 pl-8 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setMostrarKey((prev) => ({
                            ...prev,
                            [prov.proveedor]: !prev[prov.proveedor],
                          }))
                        }
                        className="absolute right-2 text-slate-400 hover:text-slate-600"
                        title="Mostrar/ocultar caracteres temporalmente"
                      >
                        {mostrarKey[prov.proveedor] ? (
                          <EyeOff className="h-3.5 w-3.5" />
                        ) : (
                          <Eye className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                  </div>
                )}

                {/* Selector dinámico de modelo compatible */}
                <div className="space-y-1">
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                    Modelo Compatible para Extracción PDF:
                  </label>
                  <select
                    data-testid={`select-modelo-${prov.proveedor}`}
                    disabled={!esAdmin || prov.modelosDisponibles.length === 0}
                    value={modelosSeleccionados[prov.proveedor] || ''}
                    onChange={(e) =>
                      setModelosSeleccionados((prev) => ({
                        ...prev,
                        [prov.proveedor]: e.target.value,
                      }))
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 disabled:bg-slate-100 disabled:text-slate-400 dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:disabled:bg-slate-800"
                  >
                    {prov.modelosDisponibles.length === 0 ? (
                      <option value="">
                        {prov.tieneCredencial
                          ? 'Pulse «Validar y Listar Modelos»'
                          : 'Configure y valide una API key primero'}
                      </option>
                    ) : (
                      <>
                        <option value="">-- Seleccione un modelo compatible --</option>
                        {prov.modelosDisponibles.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.nombre} {m.recomendado ? '★ Recomendado' : ''}
                          </option>
                        ))}
                      </>
                    )}
                  </select>
                </div>

                {/* Toggle habilitar proveedor */}
                <label className="flex cursor-pointer items-center justify-between rounded-lg border border-slate-200/80 bg-white px-3 py-2 text-xs dark:border-slate-700/70 dark:bg-slate-900">
                  <span className="font-medium text-slate-700 dark:text-slate-300">
                    Habilitar para usuarios M06
                  </span>
                  <input
                    type="checkbox"
                    data-testid={`toggle-habilitado-${prov.proveedor}`}
                    disabled={!esAdmin}
                    checked={Boolean(habilitadosLocal[prov.proveedor])}
                    onChange={(e) =>
                      setHabilitadosLocal((prev) => ({
                        ...prev,
                        [prov.proveedor]: e.target.checked,
                      }))
                    }
                    className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                </label>
              </div>

              {/* Acciones del proveedor */}
              {esAdmin && (
                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-200/70 pt-3 dark:border-slate-800">
                  <button
                    type="button"
                    data-testid={`btn-guardar-ia-${prov.proveedor}`}
                    disabled={Boolean(opActual)}
                    onClick={() => guardarProveedor(prov.proveedor)}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                  >
                    <Save className="h-3.5 w-3.5" />
                    {opActual === 'guardando' ? 'Guardando...' : 'Guardar'}
                  </button>

                  <button
                    type="button"
                    data-testid={`btn-validar-ia-${prov.proveedor}`}
                    disabled={
                      Boolean(opActual) ||
                      (!prov.tieneCredencial && !(apiKeysInput[prov.proveedor] || '').trim())
                    }
                    onClick={() => validarYListarModelos(prov.proveedor)}
                    className="inline-flex items-center justify-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                    title="Validar conexión y consultar modelos compatibles"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${opActual === 'validando' ? 'animate-spin' : ''}`}
                    />
                    Modelos
                  </button>

                  {prov.tieneCredencial && prov.modelosDisponibles.length > 0 && (
                    <button
                      type="button"
                      data-testid={`btn-probar-ia-${prov.proveedor}`}
                      disabled={Boolean(opActual)}
                      onClick={() => probarModelo(prov.proveedor)}
                      className="inline-flex items-center justify-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1.5 text-xs font-medium text-emerald-800 hover:bg-emerald-100 disabled:opacity-50 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300"
                      title="Verificar disponibilidad del modelo seleccionado"
                    >
                      <Play className="h-3.5 w-3.5" />
                      Probar
                    </button>
                  )}

                  {prov.tieneCredencial && (
                    <button
                      type="button"
                      data-testid={`btn-eliminar-ia-${prov.proveedor}`}
                      disabled={Boolean(opActual)}
                      onClick={() => eliminarCredencial(prov.proveedor, prov.nombreProveedor)}
                      className="inline-flex items-center justify-center rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-600 hover:bg-rose-100 disabled:opacity-50 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-400"
                      title="Revocar y eliminar credencial cifrada"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function PaginaConfiguracion() {
  const { organizacionActiva } = useAutenticacion();

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            Configuración del Sistema
          </h1>
          <p className="text-xs text-slate-500">
            Parámetros organizacionales, infraestructura e integraciones multiproveedor de IA
          </p>
        </div>
        <Link
          href="/configuracion/integraciones-ia"
          className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 dark:border-indigo-900 dark:bg-indigo-950/60 dark:text-indigo-300"
        >
          <Sparkles className="h-4 w-4" />
          Vista dedicada Integraciones IA
          <ExternalLink className="h-3.5 w-3.5" />
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        {/* Parámetros de la Organización */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-100 text-blue-700 dark:bg-blue-950/70 dark:text-blue-300">
              <Building className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Organización Activa
              </h2>
              <p className="text-[11px] text-slate-500">Datos registrados en PostgreSQL</p>
            </div>
          </div>

          <div className="mt-4 space-y-3 rounded-xl bg-slate-50 p-4 text-xs dark:bg-slate-800/40">
            <div className="flex justify-between">
              <span className="text-slate-500">Razón Social:</span>
              <span className="font-semibold text-slate-900 dark:text-white">
                {organizacionActiva?.razonSocial || 'N/A'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">RUC:</span>
              <span className="font-mono font-semibold text-slate-900 dark:text-white">
                {organizacionActiva?.ruc || 'N/A'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Zona Horaria Oficial:</span>
              <span className="font-semibold text-slate-900 dark:text-white">
                America/Lima (UTC-5)
              </span>
            </div>
          </div>
        </div>

        {/* Infraestructura y Base de Datos */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300">
              <Database className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Persistencia Local
              </h2>
              <p className="text-[11px] text-slate-500">PostgreSQL 17 en Docker Compose</p>
            </div>
          </div>

          <div className="mt-4 space-y-3 rounded-xl bg-slate-50 p-4 text-xs dark:bg-slate-800/40">
            <div className="flex justify-between">
              <span className="text-slate-500">Host / Puerto:</span>
              <span className="font-mono font-semibold text-slate-900 dark:text-white">
                127.0.0.1:5433
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Base de Datos:</span>
              <span className="font-mono font-semibold text-slate-900 dark:text-white">
                gestion_operativa
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Línea Base Migraciones:</span>
              <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                Etapas 01 a 14 aplicadas
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Panel Multiproveedor de IA */}
      <PanelIntegracionesIa />
    </div>
  );
}
