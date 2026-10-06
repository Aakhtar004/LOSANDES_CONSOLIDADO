'use client';

import React from 'react';
import { useAutenticacion } from '@/proveedores/proveedor-autenticacion';
import { Settings, Building, ShieldCheck, Database, Server } from 'lucide-react';

export default function PaginaConfiguracion() {
  const { organizacionActiva } = useAutenticacion();

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Configuración del Sistema</h1>
        <p className="text-xs text-slate-500">Parámetros organizacionales, técnicos y de infraestructura</p>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        {/* Parámetros de la Organización */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-100 text-blue-700 dark:bg-blue-950/70 dark:text-blue-300">
              <Building className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">Organización Activa</h2>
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
              <span className="font-semibold text-slate-900 dark:text-white">America/Lima (UTC-5)</span>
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
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">Persistencia Local</h2>
              <p className="text-[11px] text-slate-500">PostgreSQL 17 en Docker Compose</p>
            </div>
          </div>

          <div className="mt-4 space-y-3 rounded-xl bg-slate-50 p-4 text-xs dark:bg-slate-800/40">
            <div className="flex justify-between">
              <span className="text-slate-500">Host / Puerto:</span>
              <span className="font-mono font-semibold text-slate-900 dark:text-white">127.0.0.1:5433</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Base de Datos:</span>
              <span className="font-mono font-semibold text-slate-900 dark:text-white">gestion_operativa</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Línea Base Migraciones:</span>
              <span className="font-semibold text-emerald-600 dark:text-emerald-400">Etapas 01 a 10 aplicadas</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
