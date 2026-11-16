'use client';

import React from 'react';
import Link from 'next/link';
import { ChevronRight } from 'lucide-react';

export interface MigaPanItem {
  etiqueta: string;
  ruta?: string;
}

export interface CabeceraPaginaProps {
  codigoModulo?: string;
  estadoEtapa?: 'operativo' | 'pendiente' | 'transversal';
  titulo: string;
  subtitulo?: string;
  migasPan?: MigaPanItem[];
  icono?: React.ElementType;
  acciones?: React.ReactNode;
  insigniaEstado?: React.ReactNode;
  compacta?: boolean;
  className?: string;
}

/**
 * Encabezado corporativo unificado (Design System V07 — Los Andes de América).
 * Centraliza jerarquía tipográfica, insignia de módulo, breadcrumbs y barra de acciones.
 */
export function CabeceraPagina({
  codigoModulo,
  estadoEtapa = 'operativo',
  titulo,
  subtitulo,
  migasPan,
  icono: Icono,
  acciones,
  insigniaEstado,
  compacta = false,
  className = '',
}: CabeceraPaginaProps) {
  const estiloBadge =
    estadoEtapa === 'pendiente'
      ? 'border-dorado-400/50 bg-dorado-50 text-dorado-800 dark:border-dorado-600/40 dark:bg-dorado-900/30 dark:text-dorado-400'
      : estadoEtapa === 'transversal'
      ? 'border-border bg-muted text-muted-foreground'
      : 'border-petroleo-700/20 bg-petroleo-50 text-petroleo-800 dark:border-petroleo-600/30 dark:bg-petroleo-100/40 dark:text-petroleo-600';

  return (
    <header
      className={`flex flex-col gap-3 border-b border-border/80 ${
        compacta ? 'pb-3' : 'pb-4'
      } sm:flex-row sm:items-center sm:justify-between ${className}`}
    >
      <div className="min-w-0 flex-1 space-y-1">
        {migasPan && migasPan.length > 0 && (
          <nav aria-label="Ruta de navegación" className="flex flex-wrap items-center gap-1 text-[11px] font-medium text-muted-foreground">
            {migasPan.map((item, idx) => (
              <React.Fragment key={`${item.etiqueta}-${idx}`}>
                {idx > 0 && <ChevronRight className="h-3 w-3 shrink-0 opacity-60" aria-hidden="true" />}
                {item.ruta ? (
                  <Link href={item.ruta} className="hover:text-foreground transition-colors">
                    {item.etiqueta}
                  </Link>
                ) : (
                  <span className="text-foreground font-semibold">{item.etiqueta}</span>
                )}
              </React.Fragment>
            ))}
          </nav>
        )}

        <div className="flex items-start gap-3">
          {Icono && (
            <div
              className="hidden sm:flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-petroleo-700/15 bg-petroleo-50 text-petroleo-800 dark:border-petroleo-600/30 dark:bg-petroleo-100/30 dark:text-petroleo-600"
              aria-hidden="true"
            >
              <Icono className="h-5 w-5" />
            </div>
          )}

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              {codigoModulo && (
                <span
                  className={`inline-flex shrink-0 items-center rounded-md border px-2 py-0.5 text-[11px] font-bold tracking-wide uppercase ds-tabular ${estiloBadge}`}
                >
                  {codigoModulo}
                </span>
              )}
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground leading-tight">
                {titulo}
              </h1>
              {insigniaEstado}
            </div>
            {subtitulo && (
              <p className="mt-1 text-xs sm:text-[13px] text-muted-foreground leading-relaxed max-w-3xl">
                {subtitulo}
              </p>
            )}
          </div>
        </div>
      </div>

      {acciones && (
        <div className="flex shrink-0 flex-wrap items-center gap-2 self-start sm:self-center">
          {acciones}
        </div>
      )}
    </header>
  );
}
