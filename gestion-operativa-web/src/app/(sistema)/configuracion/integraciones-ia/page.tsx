'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowLeft, Sparkles } from 'lucide-react';
import { CabeceraPagina } from '@/compartido/componentes/cabecera-pagina';
import { PanelIntegracionesIa } from '../panel-integraciones-ia';

export default function PaginaIntegracionesIa() {
  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <CabeceraPagina
        codigoModulo="Sistema · IA"
        estadoEtapa="transversal"
        titulo="Integraciones de Inteligencia Artificial"
        subtitulo="Administración segura de credenciales API key y modelos compatibles para extracción documental asistida en M06."
        icono={Sparkles}
        migasPan={[
          { etiqueta: 'Configuración', ruta: '/configuracion' },
          { etiqueta: 'Integraciones IA' },
        ]}
        acciones={
          <Link href="/configuracion" className="ds-btn-secondary">
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Volver a Configuración</span>
          </Link>
        }
      />

      <PanelIntegracionesIa />
    </div>
  );
}

