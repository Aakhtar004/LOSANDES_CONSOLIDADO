'use client';

import React from 'react';
import { AlertTriangle, Inbox, RotateCcw } from 'lucide-react';

export interface EstadoVacioProps {
  icono?: React.ElementType;
  titulo: string;
  descripcion: string;
  accion?: React.ReactNode;
  compacto?: boolean;
  className?: string;
}

/**
 * Estado vacío reutilizable para reflejar ausencia real de registros en PostgreSQL.
 */
export function EstadoVacio({
  icono: Icono = Inbox,
  titulo,
  descripcion,
  accion,
  compacto = false,
  className = '',
}: EstadoVacioProps) {
  return (
    <div
      className={`flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-card/60 text-center ${
        compacto ? 'px-4 py-8' : 'px-6 py-12'
      } ${className}`}
    >
      <div
        className="flex h-11 w-11 items-center justify-center rounded-xl border border-border bg-muted text-muted-foreground"
        aria-hidden="true"
      >
        <Icono className="h-5 w-5" />
      </div>
      <h3 className="mt-3 text-sm font-semibold text-foreground">{titulo}</h3>
      <p className="mt-1 max-w-md text-xs text-muted-foreground leading-relaxed">{descripcion}</p>
      {accion && <div className="mt-4">{accion}</div>}
    </div>
  );
}

export interface EstadoCargaSkeletonProps {
  filas?: number;
  tipo?: 'tabla' | 'tarjetas';
  etiqueta?: string;
  className?: string;
}

/**
 * Indicador de carga estructurado compatible con prefers-reduced-motion y lectores de pantalla.
 */
export function EstadoCargaSkeleton({
  filas = 5,
  tipo = 'tabla',
  etiqueta = 'Cargando información operativa...',
  className = '',
}: EstadoCargaSkeletonProps) {
  if (tipo === 'tarjetas') {
    return (
      <div role="status" aria-busy="true" aria-label={etiqueta} className={`grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3 ${className}`}>
        {Array.from({ length: filas }).map((_, idx) => (
          <div key={idx} className="ds-card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="h-10 w-10 rounded-xl bg-muted animate-pulse" />
              <div className="h-5 w-20 rounded-full bg-muted animate-pulse" />
            </div>
            <div className="h-4 w-2/3 rounded bg-muted animate-pulse" />
            <div className="h-14 w-full rounded-xl bg-muted/70 animate-pulse" />
          </div>
        ))}
        <span className="sr-only">{etiqueta}</span>
      </div>
    );
  }

  return (
    <div role="status" aria-busy="true" aria-label={etiqueta} className={`ds-card p-4 space-y-2.5 ${className}`}>
      <div className="h-8 w-full rounded-lg bg-muted animate-pulse" />
      {Array.from({ length: filas }).map((_, idx) => (
        <div key={idx} className="h-10 w-full rounded-lg bg-muted/60 animate-pulse" />
      ))}
      <span className="sr-only">{etiqueta}</span>
    </div>
  );
}

export interface EstadoErrorBloqueProps {
  titulo?: string;
  mensaje: string;
  onReintentar?: () => void;
  className?: string;
}

/**
 * Bloque de error operativo sin simular datos alternativos cuando falla una consulta real.
 */
export function EstadoErrorBloque({
  titulo = 'No se pudo cargar la información',
  mensaje,
  onReintentar,
  className = '',
}: EstadoErrorBloqueProps) {
  return (
    <div
      role="alert"
      className={`flex flex-col gap-3 rounded-xl border border-red-300 bg-red-50/90 p-4 text-red-900 dark:border-red-900/70 dark:bg-red-950/50 dark:text-red-200 sm:flex-row sm:items-center sm:justify-between ${className}`}
    >
      <div className="flex items-start gap-2.5">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400" aria-hidden="true" />
        <div className="text-xs">
          <p className="font-semibold">{titulo}</p>
          <p className="mt-0.5 opacity-90">{mensaje}</p>
        </div>
      </div>
      {onReintentar && (
        <button
          type="button"
          onClick={onReintentar}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-red-300 bg-white px-3 py-1.5 text-xs font-semibold text-red-800 hover:bg-red-50 dark:border-red-800 dark:bg-red-950 dark:text-red-200"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>Reintentar</span>
        </button>
      )}
    </div>
  );
}
