'use client';

import React, { useEffect, useState } from 'react';
import { ClienteApi } from '@/compartido/cliente-api';
import { X, Plus, Search, Eye, Pencil, Archive, Trash2, RotateCcw, Building2, CheckCircle2, AlertTriangle } from 'lucide-react';

export interface DependenciasAlmacenUI {
  asignacionesActivasCount: number;
  asignacionesHistoricasCount: number;
  kardexSaldoPositivo: boolean;
  saldoTotalUnidades: number;
  bloqueosActivosCount: number;
  movimientosHistoricosCount: number;
  zonasActivasCount: number;
  zonasCadCount: number;
  estanteriasActivasCount: number;
  expedientesVinculadosCount: number;
  accesosVinculadosCount: number;
  visitasAbiertasCount: number;
  pisosActivosCount: number;
  tieneStockActivo: boolean;
  tieneOperacionesAbiertas: boolean;
  tieneHistorialInventario: boolean;
  puedeEliminarLimpiamente: boolean;
  puedeDesactivarConHistorial: boolean;
  puedeEditarGeometria: boolean;
}

export interface AlmacenAdminRow {
  id: string;
  codigo: string;
  nombre: string;
  direccion: string | null;
  forma: string;
  anchoMetros: number;
  largoMetros: number;
  alturaMetros?: number;
  cantidadPisos: number;
  pisosActivosCount?: number;
  superficieGeometricaM2?: number;
  superficieOcupadaM2?: number;
  superficieDisponibleM2?: number;
  porcentajeOcupacion?: number;
  zonasCount?: number;
  estaActivo: boolean;
  dependencias?: DependenciasAlmacenUI;
}

interface PropsModalGestionarAlmacenes {
  abierto: boolean;
  onCerrar: () => void;
  almacenActivoId: string | null;
  puedeConfigurar: boolean;
  onCrearNuevo: () => void;
  onSeleccionarAlmacen: (almacenId: string) => void;
  onEditarAlmacen: (almacenId: string) => void;
  onCatalogoActualizado: (almacenAfectadoId?: string, fueDesactivado?: boolean) => Promise<void>;
}

const ETIQUETA_FORMA: Record<string, string> = {
  rectangular: 'Rectangular',
  forma_l: 'Forma L',
  forma_t: 'Forma T',
  trapecio: 'Trapecio',
  poligono: 'Personalizado',
  poligono_libre: 'Personalizado',
};

export function ModalGestionarAlmacenes({
  abierto,
  onCerrar,
  almacenActivoId,
  puedeConfigurar,
  onCrearNuevo,
  onSeleccionarAlmacen,
  onEditarAlmacen,
  onCatalogoActualizado,
}: PropsModalGestionarAlmacenes) {
  const [almacenes, setAlmacenes] = useState<AlmacenAdminRow[]>([]);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [busqueda, setBusqueda] = useState('');
  const [filtroEstado, setFiltroEstado] = useState<'todos' | 'activos' | 'inactivos'>('todos');
  const [detalle, setDetalle] = useState<any | null>(null);
  const [cargandoDetalle, setCargandoDetalle] = useState(false);
  const [procesandoId, setProcesandoId] = useState<string | null>(null);
  const [confirmacion, setConfirmacion] = useState<{
    tipo: 'desactivar' | 'archivar' | 'eliminar' | 'reactivar';
    almacen: AlmacenAdminRow;
    motivo: string;
  } | null>(null);

  const cargar = async () => {
    setCargando(true);
    setError(null);
    try {
      const res = await ClienteApi.get<AlmacenAdminRow[]>('/almacenes?incluirInactivos=true');
      setAlmacenes(Array.isArray(res) ? res : []);
    } catch (e: any) {
      setError(e?.message || 'No se pudo cargar el catálogo de almacenes.');
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    if (abierto) {
      setAviso(null);
      setError(null);
      setDetalle(null);
      setConfirmacion(null);
      cargar();
    }
  }, [abierto]);

  if (!abierto) return null;

  const filtrados = almacenes.filter((a) => {
    if (filtroEstado === 'activos' && !a.estaActivo) return false;
    if (filtroEstado === 'inactivos' && a.estaActivo) return false;
    if (busqueda.trim()) {
      const q = busqueda.trim().toLowerCase();
      return (
        a.codigo.toLowerCase().includes(q) ||
        a.nombre.toLowerCase().includes(q) ||
        (a.direccion || '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  const verDetalle = async (almacenId: string) => {
    setCargandoDetalle(true);
    setError(null);
    try {
      const d = await ClienteApi.get<any>(`/almacenes/${almacenId}/detalle`);
      setDetalle(d);
    } catch (e: any) {
      setError(e?.message || 'No se pudo consultar el detalle del almacén.');
    } finally {
      setCargandoDetalle(false);
    }
  };

  const ejecutarConfirmacion = async () => {
    if (!confirmacion || procesandoId) return;
    const { tipo, almacen, motivo } = confirmacion;
    setProcesandoId(almacen.id);
    setError(null);
    setAviso(null);
    try {
      let msg = '';
      if (tipo === 'eliminar') {
        const res = await ClienteApi.delete<{ mensaje: string }>(`/almacenes/${almacen.id}`);
        msg = res?.mensaje || `Almacén ${almacen.codigo} eliminado lógicamente.`;
      } else if (tipo === 'desactivar' || tipo === 'archivar') {
        const res = await ClienteApi.patch<{ mensaje: string }>(`/almacenes/${almacen.id}/estado`, {
          estaActivo: false,
          confirmarConHistorial: tipo === 'archivar',
          motivo: motivo.trim() || undefined,
        });
        msg = res?.mensaje || `Almacén ${almacen.codigo} desactivado.`;
      } else {
        const res = await ClienteApi.patch<{ mensaje: string }>(`/almacenes/${almacen.id}/estado`, {
          estaActivo: true,
        });
        msg = res?.mensaje || `Almacén ${almacen.codigo} reactivado.`;
      }
      setAviso(msg);
      setConfirmacion(null);
      if (detalle?.almacen?.id === almacen.id) setDetalle(null);
      await cargar();
      await onCatalogoActualizado(almacen.id, tipo !== 'reactivar');
    } catch (e: any) {
      setError(e?.message || 'La operación no pudo completarse.');
    } finally {
      setProcesandoId(null);
    }
  };

  return (
    <div
      id="warehouseManagerModal"
      data-testid="modal-gestionar-almacenes"
      className="fixed inset-0 z-[1200] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Gestionar almacenes"
    >
      <div className="flex max-h-[90vh] w-full max-w-6xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900">
        {/* Cabecera */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-5 py-3.5 dark:border-slate-800 dark:bg-slate-900/90">
          <div className="flex items-center gap-2.5">
            <Building2 className="h-5 w-5 text-sky-700 dark:text-sky-400" />
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Gestionar almacenes</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Catálogo operativo e histórico con control de pisos, ocupación y restricciones transaccionales
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {puedeConfigurar && (
              <button
                type="button"
                id="wmBtnNuevoAlmacen"
                data-testid="wm-btn-nuevo"
                onClick={() => {
                  onCerrar();
                  onCrearNuevo();
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0f4c81] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#0a3958]"
              >
                <Plus className="h-3.5 w-3.5" /> Nuevo almacén
              </button>
            )}
            <button
              type="button"
              id="wmBtnCerrar"
              onClick={onCerrar}
              aria-label="Cerrar administrador de almacenes"
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200/70 hover:text-slate-800 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Filtros y mensajes */}
        <div className="border-b border-slate-200 px-5 py-3 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[220px] flex-1">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
              <input
                type="search"
                id="wmSearch"
                data-testid="wm-search"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                placeholder="Buscar por código, nombre o dirección..."
                className="w-full rounded-lg border border-slate-300 bg-white py-1.5 pl-8 pr-3 text-xs text-slate-900 focus:border-sky-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-xs dark:border-slate-700 dark:bg-slate-800">
              {(['todos', 'activos', 'inactivos'] as const).map((est) => (
                <button
                  key={est}
                  type="button"
                  data-testid={`wm-filtro-${est}`}
                  onClick={() => setFiltroEstado(est)}
                  className={`rounded-md px-2.5 py-1 font-medium capitalize ${
                    filtroEstado === est
                      ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-slate-100'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
                  }`}
                >
                  {est === 'todos' ? 'Todos' : est === 'activos' ? 'Operativos' : 'Inactivos'}
                </button>
              ))}
            </div>
            <span className="text-xs text-slate-500 ds-tabular">
              {filtrados.length} de {almacenes.length} almacén(es)
            </span>
          </div>

          {error && (
            <div data-testid="wm-error" className="mt-2.5 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}
          {aviso && (
            <div data-testid="wm-aviso" className="mt-2.5 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              <span>{aviso}</span>
            </div>
          )}
        </div>

        {/* Cuerpo principal: tabla compacta + panel opcional de detalle */}
        <div className="flex min-h-0 flex-1 overflow-hidden">
          <div className="flex-1 overflow-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="sticky top-0 z-10 border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                <tr>
                  <th className="px-3 py-2.5">Código</th>
                  <th className="px-3 py-2.5">Nombre</th>
                  <th className="px-3 py-2.5">Forma</th>
                  <th className="px-3 py-2.5">Dimensiones</th>
                  <th className="px-3 py-2.5 text-right">Superficie</th>
                  <th className="px-3 py-2.5 text-center">Pisos</th>
                  <th className="px-3 py-2.5">Ocupación</th>
                  <th className="px-3 py-2.5 text-center">Estado</th>
                  <th className="px-3 py-2.5 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {cargando ? (
                  <tr>
                    <td colSpan={9} className="px-4 py-10 text-center text-slate-500">
                      Cargando almacenes reales desde PostgreSQL...
                    </td>
                  </tr>
                ) : filtrados.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="px-4 py-10 text-center text-slate-500">
                      No se encontraron almacenes que coincidan con el filtro aplicado.
                    </td>
                  </tr>
                ) : (
                  filtrados.map((a) => {
                    const deps = a.dependencias;
                    const esActivoSel = a.id === almacenActivoId;
                    return (
                      <tr
                        key={a.id}
                        data-testid={`wm-row-${a.codigo}`}
                        className={`hover:bg-slate-50/80 dark:hover:bg-slate-800/50 ${
                          esActivoSel ? 'bg-sky-50/60 dark:bg-sky-950/30' : ''
                        }`}
                      >
                        <td className="px-3 py-2.5 font-mono font-semibold text-slate-900 dark:text-slate-100">
                          {a.codigo}
                        </td>
                        <td className="max-w-[200px] px-3 py-2.5">
                          <div className="truncate font-medium text-slate-900 dark:text-slate-100">{a.nombre}</div>
                          {a.direccion && (
                            <div className="truncate text-[10px] text-slate-500">{a.direccion}</div>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-slate-600 dark:text-slate-300">
                          {ETIQUETA_FORMA[a.forma] || a.forma}
                        </td>
                        <td className="px-3 py-2.5 font-mono text-slate-700 ds-tabular dark:text-slate-300">
                          {Number(a.anchoMetros).toFixed(1)} × {Number(a.largoMetros).toFixed(1)} m
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono text-slate-800 ds-tabular dark:text-slate-200">
                          {Number(a.superficieGeometricaM2 || a.anchoMetros * a.largoMetros).toFixed(2)} m²
                        </td>
                        <td className="px-3 py-2.5 text-center ds-tabular text-slate-700 dark:text-slate-300">
                          {a.pisosActivosCount ?? a.cantidadPisos}
                        </td>
                        <td className="px-3 py-2.5 ds-tabular">
                          <div className="text-[11px] font-medium text-slate-800 dark:text-slate-200">
                            {Number(a.superficieOcupadaM2 || 0).toFixed(2)} m² ocup. ·{' '}
                            {Number(a.superficieDisponibleM2 || 0).toFixed(2)} m² disp.
                          </div>
                          <div className="mt-0.5 h-1.5 w-28 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                            <div
                              className="h-full rounded-full bg-amber-500"
                              style={{ width: `${Math.min(100, Number(a.porcentajeOcupacion || 0))}%` }}
                            />
                          </div>
                        </td>
                        <td className="px-3 py-2.5 text-center">
                          <span
                            className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                              a.estaActivo
                                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                                : 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-300'
                            }`}
                          >
                            {a.estaActivo ? 'Operativo' : 'Inactivo'}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          <div className="inline-flex items-center justify-end gap-1">
                            {a.estaActivo && (
                              <button
                                type="button"
                                data-testid={`wm-usar-${a.codigo}`}
                                onClick={() => {
                                  onSeleccionarAlmacen(a.id);
                                  onCerrar();
                                }}
                                title="Abrir en el plano operativo"
                                className="rounded border border-slate-300 px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-800"
                              >
                                Abrir
                              </button>
                            )}
                            <button
                              type="button"
                              data-testid={`wm-detalle-${a.codigo}`}
                              onClick={() => verDetalle(a.id)}
                              title="Ver detalle, pisos y dependencias"
                              className="rounded border border-slate-200 p-1 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                            >
                              <Eye className="h-3.5 w-3.5" />
                            </button>
                            {puedeConfigurar && (
                              <button
                                type="button"
                                data-testid={`wm-editar-${a.codigo}`}
                                onClick={() => {
                                  onCerrar();
                                  onEditarAlmacen(a.id);
                                }}
                                title="Editar datos del almacén"
                                className="rounded border border-slate-200 p-1 text-sky-700 hover:bg-sky-50 dark:border-slate-700 dark:text-sky-400 dark:hover:bg-sky-950/40"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                            )}
                            {puedeConfigurar && a.estaActivo && (
                              <>
                                {deps?.puedeEliminarLimpiamente ? (
                                  <button
                                    type="button"
                                    data-testid={`wm-eliminar-${a.codigo}`}
                                    onClick={() => setConfirmacion({ tipo: 'eliminar', almacen: a, motivo: '' })}
                                    title="Eliminar lógicamente (sin dependencias)"
                                    className="rounded border border-red-200 p-1 text-red-600 hover:bg-red-50 dark:border-red-900/50 dark:text-red-400"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    data-testid={`wm-archivar-${a.codigo}`}
                                    onClick={() =>
                                      setConfirmacion({
                                        tipo: deps?.tieneHistorialInventario || (deps?.zonasCadCount || 0) > 0 ? 'archivar' : 'desactivar',
                                        almacen: a,
                                        motivo: '',
                                      })
                                    }
                                    title={
                                      deps?.tieneStockActivo
                                        ? 'Bloqueado: posee mercancía activa'
                                        : 'Desactivar / archivar preservando historial'
                                    }
                                    className={`rounded border p-1 ${
                                      deps?.tieneStockActivo || deps?.tieneOperacionesAbiertas
                                        ? 'border-amber-200 text-amber-600 hover:bg-amber-50 dark:border-amber-900/50'
                                        : 'border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300'
                                    }`}
                                  >
                                    <Archive className="h-3.5 w-3.5" />
                                  </button>
                                )}
                              </>
                            )}
                            {puedeConfigurar && !a.estaActivo && (
                              <button
                                type="button"
                                data-testid={`wm-reactivar-${a.codigo}`}
                                onClick={() => setConfirmacion({ tipo: 'reactivar', almacen: a, motivo: '' })}
                                title="Reactivar almacén"
                                className="rounded border border-emerald-200 p-1 text-emerald-700 hover:bg-emerald-50 dark:border-emerald-900/50 dark:text-emerald-400"
                              >
                                <RotateCcw className="h-3.5 w-3.5" />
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

          {/* Panel lateral de detalle */}
          {(detalle || cargandoDetalle) && (
            <aside className="w-80 shrink-0 overflow-y-auto border-l border-slate-200 bg-slate-50 p-4 text-xs dark:border-slate-800 dark:bg-slate-900/60">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="font-semibold text-slate-900 dark:text-slate-100">Detalle del almacén</h3>
                <button type="button" onClick={() => setDetalle(null)} className="text-slate-400 hover:text-slate-700">
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              {cargandoDetalle ? (
                <p className="text-slate-500">Cargando detalle...</p>
              ) : detalle ? (
                <div className="space-y-3">
                  <div>
                    <div className="font-mono text-xs font-bold text-sky-700 dark:text-sky-400">
                      {detalle.almacen.codigo}
                    </div>
                    <div className="font-medium text-slate-900 dark:text-slate-100">{detalle.almacen.nombre}</div>
                    <div className="text-[11px] text-slate-500">
                      {ETIQUETA_FORMA[detalle.almacen.forma] || detalle.almacen.forma} ·{' '}
                      {Number(detalle.almacen.anchoMetros).toFixed(1)} × {Number(detalle.almacen.largoMetros).toFixed(1)} m ·{' '}
                      {Number(detalle.almacen.superficieGeometricaM2).toFixed(2)} m²
                    </div>
                  </div>
                  <div className="rounded-lg border border-slate-200 bg-white p-2.5 dark:border-slate-700 dark:bg-slate-800/70">
                    <div className="mb-1.5 font-semibold text-slate-700 dark:text-slate-200">Dependencias reales</div>
                    <ul className="space-y-1 text-[11px] text-slate-600 ds-tabular dark:text-slate-300">
                      <li>Asignaciones activas: <strong>{detalle.dependencias.asignacionesActivasCount}</strong></li>
                      <li>Saldo Kardex positivo: <strong>{detalle.dependencias.saldoTotalUnidades}</strong></li>
                      <li>Bloqueos abiertos: <strong>{detalle.dependencias.bloqueosActivosCount}</strong></li>
                      <li>Movimientos históricos: <strong>{detalle.dependencias.movimientosHistoricosCount}</strong></li>
                      <li>Zonas CAD configuradas: <strong>{detalle.dependencias.zonasCadCount}</strong></li>
                      <li>Expedientes M06: <strong>{detalle.dependencias.expedientesVinculadosCount}</strong></li>
                      <li>Registros M04: <strong>{detalle.dependencias.accesosVinculadosCount}</strong></li>
                    </ul>
                  </div>
                  <div className="rounded-lg border border-slate-200 bg-white p-2.5 dark:border-slate-700 dark:bg-slate-800/70">
                    <div className="mb-1.5 font-semibold text-slate-700 dark:text-slate-200">
                      Pisos activos ({detalle.pisos.length})
                    </div>
                    <ul className="space-y-1.5">
                      {detalle.pisos.map((p: any) => (
                        <li key={p.id} className="text-[11px] text-slate-600 dark:text-slate-300">
                          <strong>Piso {p.pisoNumero} ({p.codigo})</strong>: {p.nombre} · alt. {Number(p.alturaMetros).toFixed(1)} m · ret. {Number(p.retiroMetros).toFixed(1)} m
                          <div className="text-[10px] text-slate-500">
                            {(detalle.zonasPorPiso[String(p.pisoNumero)] || []).length} zona(s) CAD
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              ) : null}
            </aside>
          )}
        </div>

        {/* Diálogo inline de confirmación */}
        {confirmacion && (
          <div className="border-t border-slate-200 bg-amber-50/80 px-5 py-3 dark:border-slate-700 dark:bg-slate-800">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-slate-800 dark:text-slate-100">
                <strong>
                  {confirmacion.tipo === 'eliminar'
                    ? `Eliminar lógicamente ${confirmacion.almacen.codigo}`
                    : confirmacion.tipo === 'archivar'
                    ? `Archivar ${confirmacion.almacen.codigo} (preservando historial)`
                    : confirmacion.tipo === 'desactivar'
                    ? `Desactivar ${confirmacion.almacen.codigo}`
                    : `Reactivar ${confirmacion.almacen.codigo}`}
                </strong>
                <div className="text-[11px] text-slate-600 dark:text-slate-300">
                  {confirmacion.tipo === 'reactivar'
                    ? 'Se revalidará su geometría y pisos antes de habilitarlo nuevamente.'
                    : 'El servidor verificará concurrentemente stock activo, bloqueos y dependencias antes de confirmar.'}
                </div>
              </div>
              <div className="flex items-center gap-2">
                {(confirmacion.tipo === 'archivar' || confirmacion.tipo === 'desactivar') && (
                  <input
                    type="text"
                    placeholder="Motivo (opcional)"
                    value={confirmacion.motivo}
                    onChange={(e) => setConfirmacion({ ...confirmacion, motivo: e.target.value })}
                    className="rounded border border-slate-300 bg-white px-2.5 py-1 text-xs dark:border-slate-600 dark:bg-slate-900"
                  />
                )}
                <button
                  type="button"
                  onClick={() => setConfirmacion(null)}
                  className="rounded border border-slate-300 bg-white px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  data-testid="wm-btn-confirmar-accion"
                  disabled={procesandoId === confirmacion.almacen.id}
                  onClick={ejecutarConfirmacion}
                  className={`rounded px-3 py-1 text-xs font-medium text-white disabled:opacity-50 ${
                    confirmacion.tipo === 'reactivar'
                      ? 'bg-emerald-700 hover:bg-emerald-800'
                      : 'bg-red-700 hover:bg-red-800'
                  }`}
                >
                  {procesandoId === confirmacion.almacen.id ? 'Procesando...' : 'Confirmar'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
