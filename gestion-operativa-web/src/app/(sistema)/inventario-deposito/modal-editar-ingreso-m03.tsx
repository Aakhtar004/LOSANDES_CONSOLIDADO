'use client';

import React, { useEffect, useState } from 'react';
import { ClienteApi } from '@/compartido/cliente-api';
import { X, Save } from 'lucide-react';

interface PropsModalEditarIngreso {
  ingreso: any | null;
  onCerrar: () => void;
  onGuardado: () => Promise<void>;
}

export function ModalEditarIngresoM03({ ingreso, onCerrar, onGuardado }: PropsModalEditarIngreso) {
  const [numeroIngreso, setNumeroIngreso] = useState('');
  const [numeroManifiesto, setNumeroManifiesto] = useState('');
  const [clienteNombre, setClienteNombre] = useState('');
  const [clienteRuc, setClienteRuc] = useState('');
  const [observaciones, setObservaciones] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (ingreso) {
      setNumeroIngreso(ingreso.number || '');
      setNumeroManifiesto(ingreso.manifest || '');
      setClienteNombre(ingreso.client || '');
      setClienteRuc(ingreso.clienteRuc || '');
      setObservaciones(ingreso.observacionesGenerales || '');
      setError(null);
    }
  }, [ingreso]);

  if (!ingreso) return null;

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (guardando) return;
    setGuardando(true);
    setError(null);
    try {
      await ClienteApi.patch(`/inventario/ingresos-deposito/${ingreso.id}/informacion-general`, {
        numeroIngreso: numeroIngreso.trim() || undefined,
        numeroManifiesto: numeroManifiesto.trim() || undefined,
        clienteNombre: clienteNombre.trim() || undefined,
        clienteRuc: clienteRuc.trim() || undefined,
        observacionesGenerales: observaciones.trim() || undefined,
      });
      await onGuardado();
      onCerrar();
    } catch (err: any) {
      setError(err?.message || 'No se pudo actualizar la información del ingreso.');
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div
      id="modalEditarIngresoM03"
      data-testid="modal-editar-ingreso-m03"
      className="fixed inset-0 z-[1250] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
    >
      <form
        onSubmit={guardar}
        className="w-full max-w-lg overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900"
      >
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Editar información general · {ingreso.number}
          </h3>
          <button type="button" onClick={onCerrar} aria-label="Cerrar" className="text-slate-500 hover:text-slate-800">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="space-y-3 p-4 text-xs">
          {error && (
            <div className="rounded border border-red-200 bg-red-50 px-3 py-2 text-red-700">{error}</div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="font-medium text-slate-700 dark:text-slate-300">N.º de Ingreso</span>
              <input
                type="text"
                value={numeroIngreso}
                onChange={(e) => setNumeroIngreso(e.target.value)}
                className="w-full rounded border border-slate-300 px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-950"
              />
            </label>
            <label className="block space-y-1">
              <span className="font-medium text-slate-700 dark:text-slate-300">N.º de Manifiesto</span>
              <input
                type="text"
                value={numeroManifiesto}
                onChange={(e) => setNumeroManifiesto(e.target.value)}
                className="w-full rounded border border-slate-300 px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-950"
              />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="font-medium text-slate-700 dark:text-slate-300">Cliente / Consignatario</span>
              <input
                type="text"
                value={clienteNombre}
                onChange={(e) => setClienteNombre(e.target.value)}
                className="w-full rounded border border-slate-300 px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-950"
              />
            </label>
            <label className="block space-y-1">
              <span className="font-medium text-slate-700 dark:text-slate-300">RUC</span>
              <input
                type="text"
                value={clienteRuc}
                onChange={(e) => setClienteRuc(e.target.value)}
                className="w-full rounded border border-slate-300 px-2.5 py-1.5 font-mono dark:border-slate-700 dark:bg-slate-950"
              />
            </label>
          </div>
          <label className="block space-y-1">
            <span className="font-medium text-slate-700 dark:text-slate-300">Observaciones</span>
            <textarea
              rows={2}
              value={observaciones}
              onChange={(e) => setObservaciones(e.target.value)}
              className="w-full rounded border border-slate-300 px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-950"
            />
          </label>
          <p className="text-[11px] text-slate-500">
            Los cambios se sincronizan con la ficha compartida M03 ↔ M06 sin alterar saldos ni el libro mayor.
          </p>
        </div>
        <div className="flex justify-end gap-2 border-t border-slate-200 bg-slate-50 px-4 py-2.5 dark:border-slate-800 dark:bg-slate-900">
          <button
            type="button"
            onClick={onCerrar}
            className="rounded border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={guardando}
            className="inline-flex items-center gap-1.5 rounded bg-[#0f4c81] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#0a3958] disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" /> {guardando ? 'Guardando...' : 'Guardar cambios'}
          </button>
        </div>
      </form>
    </div>
  );
}
