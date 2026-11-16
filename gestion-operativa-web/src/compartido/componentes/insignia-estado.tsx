'use client';

import React from 'react';
import {
  Loader2,
  CheckCircle2,
  Check,
  AlertCircle,
  AlertTriangle,
  RotateCcw,
  Clock,
  User,
  Info,
  ShieldCheck,
} from 'lucide-react';

export type VarianteEstadoSemantico =
  | 'exito'
  | 'advertencia'
  | 'error'
  | 'info'
  | 'neutro'
  | 'petroleo'
  | 'dorado';

export interface InsigniaEstadoSemanticoProps {
  variante: VarianteEstadoSemantico;
  etiqueta: string;
  icono?: React.ElementType;
  className?: string;
}

const ESTILOS_SEMANTICOS: Record<VarianteEstadoSemantico, string> = {
  exito:
    'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800/70 dark:bg-emerald-950/60 dark:text-emerald-300',
  advertencia:
    'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-800/70 dark:bg-amber-950/60 dark:text-amber-300',
  error:
    'border-red-200 bg-red-50 text-red-800 dark:border-red-800/70 dark:bg-red-950/60 dark:text-red-300',
  info:
    'border-blue-200 bg-blue-50 text-blue-800 dark:border-blue-800/70 dark:bg-blue-950/60 dark:text-blue-300',
  neutro:
    'border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300',
  petroleo:
    'border-petroleo-700/20 bg-petroleo-50 text-petroleo-800 dark:border-petroleo-600/30 dark:bg-petroleo-100/40 dark:text-petroleo-600',
  dorado:
    'border-dorado-400/50 bg-dorado-50 text-dorado-800 dark:border-dorado-600/40 dark:bg-dorado-100/30 dark:text-dorado-400',
};

/**
 * Badge semántico accesible (siempre comunica estado mediante ícono o marca visual + texto).
 */
export function InsigniaEstadoSemantico({
  variante,
  etiqueta,
  icono: IconoPersonalizado,
  className = '',
}: InsigniaEstadoSemanticoProps) {
  const IconoPorDefecto =
    variante === 'exito'
      ? CheckCircle2
      : variante === 'advertencia' || variante === 'dorado'
      ? AlertCircle
      : variante === 'error'
      ? AlertTriangle
      : variante === 'petroleo'
      ? ShieldCheck
      : Info;
  const Icono = IconoPersonalizado || IconoPorDefecto;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ds-tabular ${ESTILOS_SEMANTICOS[variante]} ${className}`}
    >
      <Icono className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>{etiqueta}</span>
    </span>
  );
}

export type EstadoOperacion =
  | 'inactivo'
  | 'guardando'
  | 'guardado'
  | 'cambios_guardados'
  | 'sin_guardar'
  | 'error';

export interface InsigniaEstadoOperacionProps {
  estado: EstadoOperacion;
  mensajeError?: string | null;
  ultimaModificacion?: string | Date | null;
  ultimaActualizacionVista?: string | Date | null;
  responsable?: string | null;
  idRegistro?: string | null;
  onReintentar?: () => void;
  className?: string;
  modoCompacto?: boolean;
}

export function InsigniaEstadoOperacion({
  estado,
  mensajeError,
  ultimaModificacion,
  ultimaActualizacionVista,
  responsable,
  idRegistro,
  onReintentar,
  className = '',
  modoCompacto = false,
}: InsigniaEstadoOperacionProps) {
  if (estado === 'inactivo' && !ultimaModificacion && !ultimaActualizacionVista) {
    return null;
  }

  const formatearFechaHora = (valor: string | Date | null | undefined): string => {
    if (!valor) return 'No disponible';
    try {
      const d = typeof valor === 'string' ? new Date(valor) : valor;
      if (isNaN(d.getTime())) return String(valor);
      return d.toLocaleString('es-PE', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: true,
      });
    } catch {
      return String(valor);
    }
  };

  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      {/* Badge Principal del Estado */}
      <div className="flex items-center gap-2 flex-wrap">
        {estado === 'guardando' && (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-900 dark:bg-amber-950/80 dark:text-amber-300 border border-amber-300 dark:border-amber-700 shadow-2xs">
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            <span>Guardando...</span>
          </span>
        )}

        {estado === 'guardado' && (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-900 dark:bg-emerald-950/80 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700 shadow-2xs">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Registro guardado</span>
          </span>
        )}

        {estado === 'cambios_guardados' && (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-blue-100 text-blue-900 dark:bg-blue-950/80 dark:text-blue-300 border border-blue-300 dark:border-blue-700 shadow-2xs">
            <Check className="w-3.5 h-3.5" />
            <span>Cambios guardados</span>
          </span>
        )}

        {estado === 'sin_guardar' && (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-900 dark:bg-amber-950/80 dark:text-amber-300 border border-amber-300 dark:border-amber-700 shadow-2xs">
            <AlertCircle className="w-3.5 h-3.5" />
            <span>Cambios sin guardar</span>
          </span>
        )}

        {estado === 'error' && (
          <div className="flex items-center gap-2 flex-wrap">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-rose-100 text-rose-900 dark:bg-rose-950/80 dark:text-rose-300 border border-rose-300 dark:border-rose-700 shadow-2xs">
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>Error al guardar</span>
            </span>
            {onReintentar && (
              <button
                type="button"
                onClick={onReintentar}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold rounded-lg bg-rose-600 hover:bg-rose-700 text-white shadow-sm transition-colors"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reintentar</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Mensaje de error detallado */}
      {estado === 'error' && mensajeError && (
        <p className="text-xs font-medium text-rose-800 dark:text-rose-200 bg-rose-50 dark:bg-rose-950/50 p-2.5 rounded-lg border border-rose-300 dark:border-rose-800">
          {mensajeError}
        </p>
      )}

      {/* Metadatos Temporales y Responsable */}
      {!modoCompacto && (ultimaModificacion || ultimaActualizacionVista || responsable) && (
        <div className="flex flex-col gap-0.5 text-[11px] text-slate-600 dark:text-slate-400 pt-1 border-t border-slate-200 dark:border-slate-800">
          {ultimaModificacion && (
            <div className="flex items-center gap-1.5">
              <Clock className="w-3 h-3 text-slate-400 shrink-0" />
              <span>
                <strong className="font-semibold text-slate-800 dark:text-slate-200">Última modificación:</strong>{' '}
                {formatearFechaHora(ultimaModificacion)}
              </span>
            </div>
          )}

          {responsable && (
            <div className="flex items-center gap-1.5">
              <User className="w-3 h-3 text-slate-400 shrink-0" />
              <span>
                <strong className="font-semibold text-slate-800 dark:text-slate-200">Responsable:</strong>{' '}
                {responsable}
              </span>
            </div>
          )}

          {idRegistro && (
            <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400 truncate">
              ID Registro: {idRegistro}
            </div>
          )}

          {ultimaActualizacionVista && (
            <div className="flex items-center gap-1.5 text-[10px] text-slate-500 dark:text-slate-400 italic pt-0.5">
              <span>
                Última actualización de la vista: {formatearFechaHora(ultimaActualizacionVista)}
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
