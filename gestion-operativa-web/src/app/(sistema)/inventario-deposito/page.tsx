'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ClienteApi } from '@/compartido/cliente-api';
import {
  Boxes,
  Plus,
  Building,
  MapPin,
  Layers,
  Sparkles,
  ArrowRight,
  ShieldCheck,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';

interface AlmacenItem {
  id: string;
  codigo: string;
  nombre: string;
  direccion: string | null;
  estaActivo: boolean;
  fechaCreacion: string;
  versionFila: number;
}

export default function PaginaInventarioDeposito() {
  const [almacenes, setAlmacenes] = useState<AlmacenItem[]>([]);
  const [cargando, setCargando] = useState(true);
  const [modalCrearAbierto, setModalCrearAbierto] = useState(false);

  // Formulario nuevo almacén
  const [codigo, setCodigo] = useState('');
  const [nombre, setNombre] = useState('');
  const [direccion, setDireccion] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [errorForm, setErrorForm] = useState<string | null>(null);

  const cargarAlmacenes = async () => {
    setCargando(true);
    try {
      const data = await ClienteApi.get<AlmacenItem[]>('/almacenes');
      setAlmacenes(data || []);
    } catch {}
    finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    cargarAlmacenes();
  }, []);

  const manejarCrearAlmacen = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorForm(null);

    if (!codigo.trim() || !nombre.trim()) {
      setErrorForm('El código y el nombre son obligatorios');
      return;
    }

    setGuardando(true);
    try {
      await ClienteApi.post('/almacenes', {
        codigo: codigo.trim().toUpperCase(),
        nombre: nombre.trim(),
        direccion: direccion.trim() || undefined,
      });

      setModalCrearAbierto(false);
      setCodigo('');
      setNombre('');
      setDireccion('');
      cargarAlmacenes();
    } catch (err: any) {
      setErrorForm(err.message || 'No se pudo crear el almacén');
    } finally {
      setGuardando(false);
    }
  };

  if (cargando) {
    return (
      <div className="flex h-96 items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-blue-600 border-t-transparent" />
          <p className="text-sm text-slate-500">Cargando depósitos...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Cabecera del Módulo M03 */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-bold text-blue-800 dark:bg-blue-950/70 dark:text-blue-300">
            <Boxes className="h-3.5 w-3.5" />
            <span>M03 · Módulo Prioritario Activo</span>
          </div>
          <h1 className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
            Gestión Integral del Depósito
          </h1>
          <p className="text-xs text-slate-500">
            Resumen operativo, configuración de plano físico, zonas, ubicaciones e inventario
          </p>
        </div>

        <button
          onClick={() => setModalCrearAbierto(true)}
          className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white shadow-lg shadow-blue-600/30 transition hover:bg-blue-700"
        >
          <Plus className="h-4 w-4" />
          <span>Configurar Nuevo Almacén</span>
        </button>
      </div>

      {/* Estado Vacío Real si no hay almacenes configurados */}
      {almacenes.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-12 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400">
            <Building className="h-8 w-8" />
          </div>
          <h2 className="mt-4 text-lg font-bold text-slate-900 dark:text-white">
            Sin almacenes configurados en esta organización
          </h2>
          <p className="mx-auto mt-2 max-w-md text-xs text-slate-500 leading-relaxed">
            Para iniciar las operaciones del depósito, comience registrando las dimensiones y datos reales de su primer almacén físico.
          </p>
          <button
            onClick={() => setModalCrearAbierto(true)}
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-semibold text-white shadow-md shadow-blue-600/30 hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" />
            <span>Crear Primer Almacén</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {almacenes.map((alm) => (
            <div
              key={alm.id}
              className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-sm font-bold text-blue-600 dark:text-blue-400">
                  {alm.codigo}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                  <CheckCircle2 className="h-3 w-3" />
                  <span>Activo</span>
                </span>
              </div>

              <h3 className="mt-3 text-base font-bold text-slate-900 dark:text-white">{alm.nombre}</h3>
              {alm.direccion && (
                <p className="mt-1 flex items-center gap-1 text-xs text-slate-500">
                  <MapPin className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{alm.direccion}</span>
                </p>
              )}

              <div className="mt-6 border-t border-slate-100 pt-4 dark:border-slate-800">
                <div className="flex items-center justify-between text-xs font-medium text-slate-600 dark:text-slate-400">
                  <span>Revisión v{alm.versionFila}</span>
                  <Link
                    href={`/inventario-deposito/editor-plano?almacenId=${alm.id}`}
                    className="inline-flex items-center gap-1.5 font-bold text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
                  >
                    <span>Abrir Editor de Plano</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal de Creación de Almacén */}
      {modalCrearAbierto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Registrar Almacén Real
              </h2>
              <button
                onClick={() => setModalCrearAbierto(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                ✕
              </button>
            </div>

            {errorForm && (
              <div className="mt-4 flex items-center gap-2 rounded-xl bg-red-50 p-3 text-xs text-red-700 dark:bg-red-950/50 dark:text-red-300">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{errorForm}</span>
              </div>
            )}

            <form onSubmit={manejarCrearAlmacen} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  Código del Almacén *
                </label>
                <input
                  type="text"
                  required
                  placeholder="ALM-01"
                  value={codigo}
                  onChange={(e) => setCodigo(e.target.value.toUpperCase())}
                  className="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs uppercase text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  Nombre del Almacén *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Depósito Central Lurín"
                  value={nombre}
                  onChange={(e) => setNombre(e.target.value)}
                  className="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  Dirección Física (Opcional)
                </label>
                <input
                  type="text"
                  placeholder="Av. Industrial 1234, Lima"
                  value={direccion}
                  onChange={(e) => setDireccion(e.target.value)}
                  className="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              <div className="mt-6 flex justify-end gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setModalCrearAbierto(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={guardando}
                  className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-md shadow-blue-600/30 hover:bg-blue-700 disabled:opacity-50"
                >
                  {guardando ? 'Guardando...' : 'Guardar Almacén'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
