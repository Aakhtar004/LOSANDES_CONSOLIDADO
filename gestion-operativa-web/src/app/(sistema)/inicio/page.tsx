'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ClienteApi } from '@/compartido/cliente-api';
import { EstadoCargaSkeleton, EstadoErrorBloque } from '@/compartido/componentes/estado-bloque';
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
  Building2,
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
  const [errorCarga, setErrorCarga] = useState<string | null>(null);

  const cargarResumen = () => {
    setCargando(true);
    setErrorCarga(null);
    ClienteApi.get<ResumenModulo[]>('/inicio/resumen')
      .then((data) => setModulos(data))
      .catch((err: any) => setErrorCarga(err?.message || 'No se pudo consultar el resumen operativo'))
      .finally(() => setCargando(false));
  };

  useEffect(() => {
    cargarResumen();
  }, []);

  if (cargando) {
    return (
      <div className="space-y-6">
        <div className="h-36 rounded-2xl bg-muted animate-pulse" />
        <EstadoCargaSkeleton filas={6} tipo="tarjetas" etiqueta="Cargando resumen operativo de módulos..." />
      </div>
    );
  }

  return (
    <div className="space-y-7">
      {/* Encabezado Ejecutivo Corporativo Los Andes */}
      <section
        className="relative overflow-hidden rounded-2xl border p-6 sm:p-7 text-white shadow-md"
        style={{
          background: 'linear-gradient(135deg, var(--ds-navy-950) 0%, var(--ds-navy-800) 55%, var(--ds-petroleo-800) 100%)',
          borderColor: 'rgba(239, 177, 81, 0.35)',
        }}
      >
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-dorado-400/40 bg-white/10 px-3 py-1 text-[11px] font-semibold tracking-wide text-dorado-400">
              <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>LOS ANDES DE AMÉRICA · OPERACIÓN ADUANERA Y WMS</span>
            </div>
            <h1 className="mt-3 text-2xl sm:text-3xl font-bold tracking-tight text-white">
              Panel de Control Operativo
            </h1>
            <p className="mt-1.5 text-xs sm:text-sm text-slate-200/90 leading-relaxed">
              Consolidación operativa en tiempo real de depósito, custodia documental, control aduanero, tesorería, asistencia y garita desde PostgreSQL.
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap gap-2.5">
            <Link
              href="/inventario-deposito"
              className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-xs font-bold text-marino-900 shadow-sm transition hover:bg-slate-100"
            >
              <Boxes className="h-4 w-4 text-petroleo-700" aria-hidden="true" />
              <span>Abrir Depósito (M03)</span>
            </Link>
            <Link
              href="/archivo-documental"
              className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-white/20"
            >
              <Archive className="h-4 w-4" aria-hidden="true" />
              <span>Archivo Documental (M06)</span>
            </Link>
          </div>
        </div>
      </section>

      {errorCarga && <EstadoErrorBloque mensaje={errorCarga} onReintentar={cargarResumen} />}

      {/* Grid de 9 Módulos (M00 a M08) */}
      <section aria-labelledby="titulo-modulos-sistema">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 id="titulo-modulos-sistema" className="text-lg font-bold text-foreground">
              Módulos del Sistema
            </h2>
            <p className="text-xs text-muted-foreground">
              Estado operativo e indicadores reales consultados desde PostgreSQL
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {modulos.map((mod) => {
            const Icono = ICONOS[mod.codigo] || Boxes;
            const esM03 = mod.codigo === 'M03';
            const esPendiente = !mod.disponible || mod.codigo === 'M07' || mod.codigo === 'M08';
            const etiquetaEstado = esPendiente ? 'Pendiente' : 'Operativo';

            return (
              <div
                key={mod.codigo}
                className={`relative flex flex-col justify-between rounded-2xl border bg-card p-5 shadow-xs transition hover:shadow-sm ${
                  esM03
                    ? 'border-petroleo-700/45 ring-1 ring-petroleo-700/15 dark:border-petroleo-600/40'
                    : 'border-border'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div
                      className={`flex h-11 w-11 items-center justify-center rounded-xl ${
                        esM03
                          ? 'bg-[var(--color-acento)] text-white shadow-xs'
                          : 'bg-muted text-petroleo-800 dark:text-petroleo-600'
                      }`}
                      aria-hidden="true"
                    >
                      <Icono className="h-5 w-5" />
                    </div>

                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ds-tabular ${
                        esPendiente
                          ? 'border-dorado-400/50 bg-dorado-50 text-dorado-800 dark:bg-dorado-100/20 dark:text-dorado-400'
                          : 'border-petroleo-700/20 bg-petroleo-50 text-petroleo-800 dark:border-petroleo-600/30 dark:bg-petroleo-100/30 dark:text-petroleo-600'
                      }`}
                    >
                      {mod.codigo} · {etiquetaEstado}
                    </span>
                  </div>

                  <h3 className="mt-4 text-base font-bold text-foreground">
                    {mod.nombre}
                  </h3>

                  <div className="mt-3 rounded-xl border border-border/60 bg-muted/40 p-3.5">
                    <p className="text-[11px] font-medium text-muted-foreground">
                      {mod.metricas.etiquetaPrincipal}
                    </p>
                    <p
                      className={`mt-1 text-lg font-bold ds-tabular ${
                        mod.metricas.estadoVacio
                          ? 'text-muted-foreground'
                          : 'text-foreground'
                      }`}
                    >
                      {mod.metricas.valorPrincipal}
                    </p>
                    {mod.metricas.detalleSecundario && (
                      <p className="mt-0.5 text-[11px] text-muted-foreground">
                        {mod.metricas.detalleSecundario}
                      </p>
                    )}
                  </div>
                </div>

                <div className="mt-4 border-t border-border/70 pt-3.5">
                  <Link
                    href={mod.ruta}
                    className={`inline-flex items-center gap-1.5 text-xs font-semibold transition ${
                      esM03
                        ? 'text-petroleo-700 hover:text-petroleo-800 dark:text-petroleo-600'
                        : 'text-foreground/80 hover:text-foreground'
                    }`}
                  >
                    <span>{mod.disponible ? 'Ingresar al módulo' : 'Ver detalle informativo'}</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
