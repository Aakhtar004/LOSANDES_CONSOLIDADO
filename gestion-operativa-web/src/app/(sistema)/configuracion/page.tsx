'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useAutenticacion } from '@/proveedores/proveedor-autenticacion';
import { ClienteApi } from '@/compartido/cliente-api';
import {
  Building,
  Database,
  Sparkles,
  KeyRound,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Trash2,
  Eye,
  EyeOff,
  ShieldAlert,
  Play,
  Save,
  ExternalLink,
} from 'lucide-react';

import { PanelIntegracionesIa } from './panel-integraciones-ia';
import { CabeceraPagina } from '@/compartido/componentes/cabecera-pagina';

export default function PaginaConfiguracion() {
  const { organizacionActiva } = useAutenticacion();

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <CabeceraPagina
        codigoModulo="Sistema"
        estadoEtapa="transversal"
        titulo="Configuración del Sistema"
        subtitulo="Parámetros organizacionales, infraestructura e integraciones multiproveedor de IA."
        icono={Building}
        acciones={
          <Link
            href="/configuracion/integraciones-ia"
            className="ds-btn-secondary"
          >
            <Sparkles className="h-4 w-4 text-petroleo-700 dark:text-petroleo-600" aria-hidden="true" />
            <span>Vista dedicada Integraciones IA</span>
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        }
      />

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        {/* Parámetros de la Organización */}
        <div className="ds-card p-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-petroleo-50 text-petroleo-800 dark:bg-petroleo-100/30 dark:text-petroleo-600">
              <Building className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-foreground">
                Organización Activa
              </h2>
              <p className="text-[11px] text-muted-foreground">Datos registrados en PostgreSQL</p>
            </div>
          </div>

          <div className="mt-4 space-y-3 rounded-xl bg-muted/40 p-4 text-xs ds-tabular">
            <div className="flex justify-between gap-2">
              <span className="text-muted-foreground">Razón Social:</span>
              <span className="font-semibold text-foreground">
                {organizacionActiva?.razonSocial || 'N/A'}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-muted-foreground">RUC:</span>
              <span className="font-mono font-semibold text-foreground">
                {organizacionActiva?.ruc || 'N/A'}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-muted-foreground">Zona Horaria Oficial:</span>
              <span className="font-semibold text-foreground">
                America/Lima (UTC-5)
              </span>
            </div>
          </div>
        </div>

        {/* Infraestructura y Base de Datos */}
        <div className="ds-card p-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300">
              <Database className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-foreground">
                Persistencia Local
              </h2>
              <p className="text-[11px] text-muted-foreground">PostgreSQL 17 en Docker Compose</p>
            </div>
          </div>

          <div className="mt-4 space-y-3 rounded-xl bg-muted/40 p-4 text-xs ds-tabular">
            <div className="flex justify-between gap-2">
              <span className="text-muted-foreground">Motor / Contenedor:</span>
              <span className="font-mono font-semibold text-foreground">
                PostgreSQL 17 · RLS Activo
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-muted-foreground">Base de Datos:</span>
              <span className="font-mono font-semibold text-foreground">
                gestion_operativa
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-muted-foreground">Esquema y Auditoría:</span>
              <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                Migraciones versionadas activas
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Panel Multiproveedor de IA */}
      <PanelIntegracionesIa />
    </div>
  );
}
