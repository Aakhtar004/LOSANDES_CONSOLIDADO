'use client';

import React, { useEffect, useState } from 'react';
import { ClienteApi } from '@/compartido/cliente-api';
import {
  Bell,
  CheckCircle,
  Archive,
  Filter,
  CheckCheck,
  AlertTriangle,
  Info,
  XCircle,
  ExternalLink,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';

interface NotificacionItem {
  id: string;
  entregaId: string;
  modulo: string;
  severidad: 'informativa' | 'advertencia' | 'error' | 'critica';
  titulo: string;
  mensaje: string;
  entidadTipo: string | null;
  entidadClave: any;
  rutaDestino: string | null;
  estaLeida: boolean;
  fechaLectura: string | null;
  estaArchivada: boolean;
  fechaArchivo: string | null;
  fechaEntrega: string;
}

export default function PaginaNotificaciones() {
  const [notificaciones, setNotificaciones] = useState<NotificacionItem[]>([]);
  const [cargando, setCargando] = useState(true);
  const [total, setTotal] = useState(0);
  const [pagina, setPagina] = useState(1);
  const [moduloFiltro, setModuloFiltro] = useState<string>('');
  const [severidadFiltro, setSeveridadFiltro] = useState<string>('');
  const [soloNoLeidas, setSoloNoLeidas] = useState(false);
  const [incluirArchivadas, setIncluirArchivadas] = useState(false);
  const [notificacionSeleccionada, setNotificacionSeleccionada] = useState<NotificacionItem | null>(null);

  const cargarNotificaciones = async () => {
    setCargando(true);
    try {
      const res = await ClienteApi.get<{
        elementos: NotificacionItem[];
        total: number;
        pagina: number;
        totalPaginas: number;
      }>('/notificaciones', {
        pagina,
        limite: 15,
        modulo: moduloFiltro || undefined,
        severidad: severidadFiltro || undefined,
        soloNoLeidas: soloNoLeidas || undefined,
        incluirArchivadas: incluirArchivadas || undefined,
      });
      setNotificaciones(res.elementos || []);
      setTotal(res.total || 0);
    } catch {}
    finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    cargarNotificaciones();
  }, [pagina, moduloFiltro, severidadFiltro, soloNoLeidas, incluirArchivadas]);

  const toggleLectura = async (n: NotificacionItem, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await ClienteApi.patch(`/notificaciones/${n.id}/lectura`, { estaLeida: !n.estaLeida });
      setNotificaciones((prev) =>
        prev.map((item) => (item.id === n.id ? { ...item, estaLeida: !item.estaLeida } : item)),
      );
    } catch {}
  };

  const toggleArchivo = async (n: NotificacionItem, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await ClienteApi.patch(`/notificaciones/${n.id}/archivo`, { estaArchivada: !n.estaArchivada });
      cargarNotificaciones();
    } catch {}
  };

  const marcarTodasComoLeidas = async () => {
    try {
      await ClienteApi.post('/notificaciones/marcar-leidas', {});
      cargarNotificaciones();
    } catch {}
  };

  const iconoSeveridad = (sev: string) => {
    switch (sev) {
      case 'critica':
      case 'error':
        return <XCircle className="h-4 w-4 text-red-500" />;
      case 'advertencia':
        return <AlertTriangle className="h-4 w-4 text-amber-500" />;
      default:
        return <Info className="h-4 w-4 text-blue-500" />;
    }
  };

  return (
    <div className="space-y-6">
      {/* Cabecera */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Centro de Notificaciones</h1>
          <p className="text-xs text-slate-500">Historial transaccional de avisos y acontecimientos importantes</p>
        </div>

        <button
          onClick={marcarTodasComoLeidas}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <CheckCheck className="h-4 w-4 text-blue-600 dark:text-blue-400" />
          <span>Marcar todas como leídas</span>
        </button>
      </div>

      {/* Barra de Filtros */}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
          <Filter className="h-4 w-4" />
          <span>Filtros:</span>
        </div>

        <select
          value={moduloFiltro}
          onChange={(e) => {
            setModuloFiltro(e.target.value);
            setPagina(1);
          }}
          className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-700 dark:border-slate-800 dark:bg-slate-800 dark:text-slate-200"
        >
          <option value="">Todos los módulos</option>
          <option value="M03">M03 Depósito</option>
          <option value="M00">M00 Finanzas</option>
          <option value="M01">M01 Gastos</option>
          <option value="M02">M02 Asistencia</option>
          <option value="M04">M04 Accesos</option>
          <option value="M05">M05 Expedientes</option>
          <option value="M06">M06 Archivo</option>
          <option value="transversal">Transversal</option>
        </select>

        <select
          value={severidadFiltro}
          onChange={(e) => {
            setSeveridadFiltro(e.target.value);
            setPagina(1);
          }}
          className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-700 dark:border-slate-800 dark:bg-slate-800 dark:text-slate-200"
        >
          <option value="">Todas las severidades</option>
          <option value="informativa">Informativa</option>
          <option value="advertencia">Advertencia</option>
          <option value="error">Error</option>
          <option value="critica">Crítica</option>
        </select>

        <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
          <input
            type="checkbox"
            checked={soloNoLeidas}
            onChange={(e) => {
              setSoloNoLeidas(e.target.checked);
              setPagina(1);
            }}
            className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
          />
          <span>Solo no leídas</span>
        </label>

        <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
          <input
            type="checkbox"
            checked={incluirArchivadas}
            onChange={(e) => {
              setIncluirArchivadas(e.target.checked);
              setPagina(1);
            }}
            className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
          />
          <span>Incluir archivadas</span>
        </label>
      </div>

      {/* Lista de Notificaciones */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        {cargando ? (
          <div className="flex h-64 items-center justify-center">
            <div className="h-6 w-6 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" />
          </div>
        ) : notificaciones.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 dark:bg-slate-800">
              <Bell className="h-6 w-6 text-slate-400" />
            </div>
            <p className="mt-3 text-sm font-semibold text-slate-900 dark:text-white">Sin notificaciones</p>
            <p className="text-xs text-slate-500">No hay avisos que coincidan con los filtros seleccionados.</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {notificaciones.map((n) => (
              <div
                key={n.id}
                onClick={() => setNotificacionSeleccionada(n)}
                className={`flex cursor-pointer items-start gap-4 p-4 transition hover:bg-slate-50 dark:hover:bg-slate-800/60 ${
                  !n.estaLeida ? 'bg-blue-50/40 dark:bg-blue-950/20' : ''
                }`}
              >
                <div className="mt-0.5 shrink-0">{iconoSeveridad(n.severidad)}</div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                      {n.modulo}
                    </span>
                    <h3 className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                      {n.titulo}
                    </h3>
                    {!n.estaLeida && (
                      <span className="h-2 w-2 rounded-full bg-blue-600" title="No leída" />
                    )}
                  </div>
                  <p className="mt-1 text-xs text-slate-600 line-clamp-2 dark:text-slate-400">
                    {n.mensaje}
                  </p>
                  <p className="mt-1.5 text-[10px] text-slate-400">
                    {new Date(n.fechaEntrega).toLocaleString('es-PE')}
                  </p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    onClick={(e) => toggleLectura(n, e)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                    title={n.estaLeida ? 'Marcar como no leída' : 'Marcar como leída'}
                  >
                    <CheckCircle className={`h-4 w-4 ${n.estaLeida ? 'text-emerald-500' : ''}`} />
                  </button>
                  <button
                    onClick={(e) => toggleArchivo(n, e)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                    title={n.estaArchivada ? 'Desarchivar' : 'Archivar'}
                  >
                    <Archive className={`h-4 w-4 ${n.estaArchivada ? 'text-amber-500' : ''}`} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Paginación */}
        {total > 15 && (
          <div className="flex items-center justify-between border-t border-slate-100 p-4 dark:border-slate-800">
            <span className="text-xs text-slate-500">
              Mostrando {notificaciones.length} de {total} notificaciones
            </span>
            <div className="flex gap-2">
              <button
                disabled={pagina <= 1}
                onClick={() => setPagina((p) => Math.max(1, p - 1))}
                className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-800 dark:text-slate-300"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                disabled={pagina * 15 >= total}
                onClick={() => setPagina((p) => p + 1)}
                className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-800 dark:text-slate-300"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Modal de Detalle */}
      {notificacionSeleccionada && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-start justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
              <div className="flex items-center gap-2">
                {iconoSeveridad(notificacionSeleccionada.severidad)}
                <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                  {notificacionSeleccionada.modulo}
                </span>
              </div>
              <button
                onClick={() => setNotificacionSeleccionada(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                ✕
              </button>
            </div>

            <h2 className="mt-4 text-base font-bold text-slate-900 dark:text-white">
              {notificacionSeleccionada.titulo}
            </h2>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed dark:text-slate-300">
              {notificacionSeleccionada.mensaje}
            </p>

            <div className="mt-4 rounded-xl bg-slate-50 p-3 text-xs text-slate-500 dark:bg-slate-800/50 space-y-1">
              <p>
                <strong>Fecha de entrega:</strong>{' '}
                {new Date(notificacionSeleccionada.fechaEntrega).toLocaleString('es-PE')}
              </p>
              {notificacionSeleccionada.entidadTipo && (
                <p>
                  <strong>Entidad vinculada:</strong> {notificacionSeleccionada.entidadTipo}
                </p>
              )}
            </div>

            <div className="mt-6 flex justify-end gap-3">
              <button
                onClick={() => setNotificacionSeleccionada(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
