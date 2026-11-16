import React from 'react';
import { FileSpreadsheet, AlertCircle, ArrowLeft } from 'lucide-react';
import Link from 'next/link';

export default function PaginaPendienteSimplificadas() {
  return (
    <div className="mx-auto max-w-2xl space-y-6 py-12">
      <div className="rounded-3xl border border-border bg-card p-8 shadow-sm text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-dorado-400/40 bg-dorado-50 text-dorado-700 dark:bg-dorado-100/20 dark:text-dorado-400">
          <FileSpreadsheet className="h-8 w-8" aria-hidden="true" />
        </div>

        <div className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-dorado-400/50 bg-dorado-50 px-3 py-1 text-xs font-bold uppercase tracking-wider text-dorado-800 dark:bg-dorado-100/25 dark:text-dorado-400">
          <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
          <span>M08 · Pendiente de Implementación</span>
        </div>

        <h1 className="mt-4 text-2xl font-bold text-foreground">
          Módulo Declaraciones Simplificadas
        </h1>

        <p className="mt-3 text-xs text-muted-foreground leading-relaxed">
          Este módulo administrará los trámites de Despacho Simplificado de Importación (DSI) y liquidaciones complementarias. Por especificación de alcance, permanece como apartado informativo sin persistencia ni endpoints operativos activos.
        </p>

        <div className="mt-8 border-t border-border pt-6">
          <Link
            href="/inicio"
            className="ds-btn-primary"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Volver al Inicio</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
