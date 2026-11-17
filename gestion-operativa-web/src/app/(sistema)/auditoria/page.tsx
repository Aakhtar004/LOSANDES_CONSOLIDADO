'use client';

import React, { useEffect, useState } from 'react';
import { ClienteApi } from '@/compartido/cliente-api';
import { CabeceraPagina } from '@/compartido/componentes/cabecera-pagina';
import { EstadoVacio, EstadoCargaSkeleton } from '@/compartido/componentes/estado-bloque';
import {
  History,
  Download,
  Filter,
  Search,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  Eye,
  FileCode,
  CheckCircle2,
  XCircle,
} from 'lucide-react';

interface EventoAuditoriaItem {
  id: string;
  modulo: string;
  nombreTabla: string;
  entidadTipo: string;
  operacion: string;
  resultado: string;
  actorNombre?: string;
  actorCorreo?: string;
  actorTipo: string;
  actorTecnico?: string;
  fechaCambio: string;
  solicitudId?: string;
  camposModificados: string[];
  valoresAnteriores: any;
  valoresPosteriores: any;
  camposRedactados: string[];
}

export default function PaginaAuditoria() {
  const [eventos, setEventos] = useState<EventoAuditoriaItem[]>([]);
  const [cargando, setCargando] = useState(true);
  const [total, setTotal] = useState(0);
  const [pagina, setPagina] = useState(1);
  const [moduloFiltro, setModuloFiltro] = useState<string>('');
  const [resultadoFiltro, setResultadoFiltro] = useState<string>('');
  const [busqueda, setBusqueda] = useState<string>('');
  const [eventoSeleccionado, setEventoSeleccionado] = useState<EventoAuditoriaItem | null>(null);
  const [exportando, setExportando] = useState(false);
  const [errorExportacion, setErrorExportacion] = useState<string | null>(null);

  const cargarAuditoria = async () => {
    setCargando(true);
    try {
      const res = await ClienteApi.get<{
        elementos: EventoAuditoriaItem[];
        total: number;
        pagina: number;
        totalPaginas: number;
      }>('/auditoria', {
        pagina,
        limite: 20,
        modulo: moduloFiltro || undefined,
        resultado: resultadoFiltro || undefined,
        busqueda: busqueda || undefined,
      });
      setEventos(res.elementos || []);
      setTotal(res.total || 0);
    } catch {}
    finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    cargarAuditoria();
  }, [pagina, moduloFiltro, resultadoFiltro]);

  const manejarBusqueda = (e: React.FormEvent) => {
    e.preventDefault();
    setPagina(1);
    cargarAuditoria();
  };

  const exportarAuditoria = async () => {
    setExportando(true);
    setErrorExportacion(null);
    try {
      const token = localStorage.getItem('sesion_token');
      const orgId = localStorage.getItem('organizacion_activa_id');

      const params = new URLSearchParams();
      if (moduloFiltro) params.append('modulo', moduloFiltro);
      if (resultadoFiltro) params.append('resultado', resultadoFiltro);
      if (busqueda) params.append('busqueda', busqueda);

      const res = await fetch(`/api/v1/auditoria/exportaciones?${params.toString()}`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'x-organizacion-id': orgId || '',
        },
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }

      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `auditoria-${new Date().toISOString().split('T')[0]}.csv`;
      a.click();
      window.URL.revokeObjectURL(url);
    } catch {
      setErrorExportacion('No se pudo generar la exportación de auditoría. Inténtalo nuevamente.');
    } finally {
      setExportando(false);
    }
  };

  return (
    <div className="space-y-6">
      {errorExportacion && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-700 dark:text-rose-300"
        >
          <span>{errorExportacion}</span>
          <button
            type="button"
            aria-label="Cerrar error de exportación"
            onClick={() => setErrorExportacion(null)}
            className="rounded-lg px-2 py-0.5 text-xs font-semibold hover:bg-rose-500/15"
          >
            ✕
          </button>
        </div>
      )}
      {/* Cabecera V07 */}
      <CabeceraPagina
        codigoModulo="Auditoría"
        estadoEtapa="transversal"
        titulo="Auditoría Integral"
        subtitulo="Registro durable, inmutable y saneado de mutaciones y accesos del sistema."
        icono={History}
        acciones={
          <button
            type="button"
            onClick={exportarAuditoria}
            disabled={exportando}
            className="ds-btn-secondary"
          >
            <Download className="h-4 w-4 text-petroleo-700 dark:text-petroleo-600" aria-hidden="true" />
            <span>{exportando ? 'Exportando CSV...' : 'Exportar Auditoría CSV'}</span>
          </button>
        }
      />

      {/* Barra de Búsqueda y Filtros */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <form onSubmit={manejarBusqueda} className="flex flex-1 items-center gap-2">
          <div className="relative flex-1 max-w-md">
            <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
              <Search className="h-4 w-4" />
            </span>
            <input
              type="text"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar por tabla, actor o solicitud ID..."
              className="block w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs text-slate-900 placeholder-slate-400 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <button
            type="submit"
            className="ds-btn-primary"
          >
            Buscar
          </button>
        </form>

        <div className="flex items-center gap-2">
          <select
            value={moduloFiltro}
            onChange={(e) => {
              setModuloFiltro(e.target.value);
              setPagina(1);
            }}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700 dark:border-slate-800 dark:bg-slate-800 dark:text-slate-200"
          >
            <option value="">Todos los módulos</option>
            <option value="M03">M03 Depósito</option>
            <option value="M00">M00 Finanzas</option>
            <option value="M01">M01 Gastos</option>
            <option value="M02">M02 Asistencia</option>
            <option value="M04">M04 Accesos</option>
            <option value="M05">M05 Expedientes</option>
            <option value="M06">M06 Archivo</option>
            <option value="transversal">Transversal / Seguridad</option>
          </select>

          <select
            value={resultadoFiltro}
            onChange={(e) => {
              setResultadoFiltro(e.target.value);
              setPagina(1);
            }}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700 dark:border-slate-800 dark:bg-slate-800 dark:text-slate-200"
          >
            <option value="">Todos los resultados</option>
            <option value="exitoso">Exitoso</option>
            <option value="rechazado">Rechazado</option>
            <option value="fallido">Fallido</option>
          </select>
        </div>
      </div>

      {/* Tabla de Eventos */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs ds-tabular">
            <thead className="border-b border-border bg-muted/60 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-4 py-3">Fecha y Hora</th>
                <th className="px-4 py-3">Módulo</th>
                <th className="px-4 py-3">Tabla / Entidad</th>
                <th className="px-4 py-3">Operación</th>
                <th className="px-4 py-3">Actor Responsable</th>
                <th className="px-4 py-3">Resultado</th>
                <th className="px-4 py-3 text-right">Detalle</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/70">
              {cargando ? (
                <tr>
                  <td colSpan={7} className="p-4">
                    <EstadoCargaSkeleton filas={5} etiqueta="Cargando eventos de auditoría..." />
                  </td>
                </tr>
              ) : eventos.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-4">
                    <EstadoVacio
                      icono={History}
                      titulo="No se encontraron registros de auditoría"
                      descripcion="Ajusta los filtros de búsqueda, módulo o resultado para consultar el historial."
                      compacto
                    />
                  </td>
                </tr>
              ) : (
                eventos.map((ev) => (
                  <tr
                    key={ev.id}
                    className="transition hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                  >
                    <td className="whitespace-nowrap px-4 py-3 text-slate-600 dark:text-slate-300">
                      {new Date(ev.fechaCambio).toLocaleString('es-PE')}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-semibold text-slate-900 dark:text-white">
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold dark:bg-slate-800">
                        {ev.modulo}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-slate-700 dark:text-slate-300">
                      {ev.nombreTabla}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                          ev.operacion === 'INSERT'
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                            : ev.operacion === 'UPDATE'
                            ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300'
                            : 'bg-red-50 text-red-700 dark:bg-red-950/50 dark:text-red-300'
                        }`}
                      >
                        {ev.operacion}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <div className="flex flex-col">
                        <span className="font-semibold text-slate-900 dark:text-white">
                          {ev.actorNombre || ev.actorTecnico || 'Sistema'}
                        </span>
                        {ev.actorCorreo && (
                          <span className="text-[10px] text-slate-400">{ev.actorCorreo}</span>
                        )}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>{ev.resultado}</span>
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      <button
                        onClick={() => setEventoSeleccionado(ev)}
                        className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800"
                        title="Ver diferencias y evidencia JSON"
                      >
                        <Eye className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Paginación */}
        {total > 20 && (
          <div className="flex items-center justify-between border-t border-slate-100 p-4 dark:border-slate-800">
            <span className="text-xs text-slate-500">
              Mostrando {eventos.length} de {total} eventos registrados
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                aria-label="Página anterior de auditoría"
                title="Página anterior"
                disabled={pagina <= 1}
                onClick={() => setPagina((p) => Math.max(1, p - 1))}
                className="rounded-lg border border-border p-1.5 text-foreground/80 hover:bg-muted disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label="Página siguiente de auditoría"
                title="Página siguiente"
                disabled={pagina * 20 >= total}
                onClick={() => setPagina((p) => p + 1)}
                className="rounded-lg border border-border p-1.5 text-foreground/80 hover:bg-muted disabled:opacity-40"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Modal de Detalle y Diff JSON */}
      {eventoSeleccionado && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
          <div className="flex max-h-[90vh] w-full max-w-3xl flex-col rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-100 p-5 dark:border-slate-800">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Detalle del Evento de Auditoría #{eventoSeleccionado.id}
                </h2>
                <p className="text-xs text-slate-500">
                  {eventoSeleccionado.modulo} · {eventoSeleccionado.nombreTabla} · {eventoSeleccionado.operacion}
                </p>
              </div>
              <button
                onClick={() => setEventoSeleccionado(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                ✕
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-4">
              {eventoSeleccionado.camposRedactados && eventoSeleccionado.camposRedactados.length > 0 && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-200">
                  <p className="font-semibold">Secretos Protegidos</p>
                  <p className="mt-0.5">
                    Campos redactados automáticamente por seguridad: {eventoSeleccionado.camposRedactados.join(', ')}
                  </p>
                </div>
              )}

              <div className="grid grid-cols-2 gap-4">
                {/* Valores Anteriores */}
                <div>
                  <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                    Valores Anteriores (Pre-mutación)
                  </h3>
                  <pre className="max-h-80 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-3 font-mono text-[11px] text-slate-800 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200">
                    {eventoSeleccionado.valoresAnteriores
                      ? JSON.stringify(eventoSeleccionado.valoresAnteriores, null, 2)
                      : 'null (Nuevo registro)'}
                  </pre>
                </div>

                {/* Valores Posteriores */}
                <div>
                  <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                    Valores Posteriores (Confirmados)
                  </h3>
                  <pre className="max-h-80 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-3 font-mono text-[11px] text-slate-800 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200">
                    {eventoSeleccionado.valoresPosteriores
                      ? JSON.stringify(eventoSeleccionado.valoresPosteriores, null, 2)
                      : 'null (Registro eliminado)'}
                  </pre>
                </div>
              </div>

              {eventoSeleccionado.camposModificados && eventoSeleccionado.camposModificados.length > 0 && (
                <div className="rounded-xl bg-slate-50 p-3 text-xs text-slate-700 dark:bg-slate-800/50 dark:text-slate-300">
                  <p className="font-semibold">Campos con modificación detectada:</p>
                  <p className="mt-1 font-mono text-blue-600 dark:text-blue-400">
                    {eventoSeleccionado.camposModificados.join(', ')}
                  </p>
                </div>
              )}
            </div>

            <div className="flex justify-end border-t border-slate-100 p-4 dark:border-slate-800">
              <button
                onClick={() => setEventoSeleccionado(null)}
                className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white"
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
