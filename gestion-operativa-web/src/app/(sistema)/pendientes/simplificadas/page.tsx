import React from 'react';
import { FileSpreadsheet, AlertCircle, ArrowLeft } from 'lucide-react';
import Link from 'next/link';

export default function PaginaPendienteSimplificadas() {
  return (
    <div className="mx-auto max-w-2xl space-y-6 py-12">
      <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm dark:border-slate-800 dark:bg-slate-900 text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400">
          <FileSpreadsheet className="h-8 w-8" />
        </div>

        <div className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-bold uppercase tracking-wider text-amber-800 dark:bg-amber-950/80 dark:text-amber-300">
          <AlertCircle className="h-3.5 w-3.5" />
          <span>M08 · Pendiente de Implementación</span>
        </div>

        <h1 className="mt-4 text-2xl font-bold text-slate-900 dark:text-white">
          Módulo Declaraciones Simplificadas
        </h1>

        <p className="mt-3 text-xs text-slate-600 leading-relaxed dark:text-slate-400">
          Este módulo administrará los trámites de Despacho Simplificado de Importación (DSI) y liquidaciones complementarias. Por especificación de alcance, permanece como apartado informativo sin persistencia ni endpoints operativos activos.
        </p>

        <div className="mt-8 border-t border-slate-100 pt-6 dark:border-slate-800">
          <Link
            href="/inicio"
            className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Volver al Inicio</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
