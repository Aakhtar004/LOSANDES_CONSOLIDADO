'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { PanelIntegracionesIa } from '../panel-integraciones-ia';

export default function PaginaIntegracionesIa() {
  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <Link
              href="/configuracion"
              className="inline-flex items-center gap-1 hover:text-indigo-600"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Configuración
            </Link>
            <span>/</span>
            <span className="font-semibold text-slate-700 dark:text-slate-300">
              Integraciones IA
            </span>
          </div>
          <h1 className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">
            Integraciones de Inteligencia Artificial
          </h1>
          <p className="text-xs text-slate-500">
            Administración segura de credenciales API key y modelos compatibles para extracción documental asistida en M06.
          </p>
        </div>
      </div>

      <PanelIntegracionesIa />
    </div>
  );
}

