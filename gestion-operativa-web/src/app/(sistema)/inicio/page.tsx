'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ClienteApi } from '@/compartido/cliente-api';
import {
  Boxes,
  DollarSign,
  Receipt,
  CalendarCheck,
  ShieldAlert,
  FileText,
  Archive,
  Key,
  FileSpreadsheet,
  ArrowRight,
  Sparkles,
} from 'lucide-react';

interface ResumenModulo {
  codigo: string;
  nombre: string;
  etapa: string;
  disponible: boolean;
  ruta: string;
  metricas: {
    etiquetaPrincipal: string;
    valorPrincipal: string;
    detalleSecundario?: string;
    estadoVacio: boolean;
  };
}

const ICONOS: Record<string, any> = {
  M03: Boxes,
  M00: DollarSign,
  M01: Receipt,
  M02: CalendarCheck,
  M04: ShieldAlert,
  M05: FileText,
  M06: Archive,
  M07: Key,
  M08: FileSpreadsheet,
};

export default function PaginaInicio() {
  const [modulos, setModulos] = useState<ResumenModulo[]>([]);
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    ClienteApi.get<ResumenModulo[]>('/inicio/resumen')
      .then((data) => setModulos(data))
      .catch(() => {})
      .finally(() => setCargando(false));
  }, []);

  if (cargando) {
    return (
      <div className="flex h-96 items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-blue-600 border-t-transparent" />
          <p className="text-sm text-slate-500">Cargando métricas del sistema...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Banner de Bienvenida */}
      <div className="relative overflow-hidden rounded-3xl border border-blue-100 bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-700 p-8 text-white shadow-xl shadow-blue-500/10 dark:border-slate-800">
        <div className="relative z-10 max-w-2xl">
          <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold backdrop-blur-md">
            <Sparkles className="h-3.5 w-3.5 text-blue-200" />
            <span>Gestión Operativa · Sprint 1 Activo</span>
          </div>
          <h1 className="mt-4 text-3xl font-extrabold tracking-tight">
            Panel de Control Operativo
          </h1>
          <p className="mt-2 text-sm text-blue-100 leading-relaxed">
            Consolidación integral de inventario, finanzas, asistencia, accesos y archivo documental.
            El desarrollo inicia prioritariamente con la configuración del depósito (M03).
          </p>
        </div>
      </div>

      {/* Grid de 9 Módulos (M00 a M08) */}
      <div>
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">Módulos del Sistema</h2>
            <p className="text-xs text-slate-500">Estado operativo y métricas calculadas desde PostgreSQL</p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {modulos.map((mod) => {
            const Icono = ICONOS[mod.codigo] || Boxes;
            const esM03 = mod.codigo === 'M03';

            return (
              <div
                key={mod.codigo}
                className={`relative flex flex-col justify-between rounded-2xl border bg-white p-6 shadow-sm transition hover:shadow-md dark:bg-slate-900 ${
                  esM03
                    ? 'border-blue-500/50 ring-1 ring-blue-500/20 dark:border-blue-500/40'
                    : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <div
                      className={`flex h-12 w-12 items-center justify-center rounded-2xl ${
                        esM03
                          ? 'bg-blue-600 text-white shadow-md shadow-blue-500/30'
                          : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      <Icono className="h-6 w-6" />
                    </div>

                    <span
                      className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${
                        mod.etapa === 'Sprint 1'
                          ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/70 dark:text-blue-300'
                          : mod.etapa === 'Sprint 2'
                          ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/70 dark:text-amber-300'
                          : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                      }`}
                    >
                      {mod.codigo} · {mod.etapa}
                    </span>
                  </div>

                  <h3 className="mt-4 text-base font-bold text-slate-900 dark:text-white">
                    {mod.nombre}
                  </h3>

                  <div className="mt-3 rounded-xl bg-slate-50 p-3.5 dark:bg-slate-800/50">
                    <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      {mod.metricas.etiquetaPrincipal}
                    </p>
                    <p
                      className={`mt-1 text-lg font-bold ${
                        mod.metricas.estadoVacio
                          ? 'text-slate-400 dark:text-slate-500'
                          : 'text-slate-900 dark:text-white'
                      }`}
                    >
                      {mod.metricas.valorPrincipal}
                    </p>
                    {mod.metricas.detalleSecundario && (
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        {mod.metricas.detalleSecundario}
                      </p>
                    )}
                  </div>
                </div>

                <div className="mt-5 border-t border-slate-100 pt-4 dark:border-slate-800">
                  <Link
                    href={mod.ruta}
                    className={`inline-flex items-center gap-2 text-xs font-semibold transition ${
                      esM03
                        ? 'text-blue-600 hover:text-blue-700 dark:text-blue-400'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                    }`}
                  >
                    <span>{mod.disponible ? 'Ingresar al módulo' : 'Ver detalle'}</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
