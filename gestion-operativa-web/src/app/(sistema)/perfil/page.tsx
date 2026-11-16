'use client';

import React, { useState } from 'react';
import { useAutenticacion } from '@/proveedores/proveedor-autenticacion';
import { useTema } from '@/proveedores/proveedor-tema';
import { ClienteApi } from '@/compartido/cliente-api';
import { User, Lock, Moon, Sun, Monitor, Shield, CheckCircle2, AlertCircle } from 'lucide-react';
import { CabeceraPagina } from '@/compartido/componentes/cabecera-pagina';

export default function PaginaPerfil() {
  const { usuario, organizacionActiva } = useAutenticacion();
  const { tema, setTema } = useTema();

  const [contrasenaActual, setContrasenaActual] = useState('');
  const [contrasenaNueva, setContrasenaNueva] = useState('');
  const [confirmarContrasena, setConfirmarContrasena] = useState('');
  const [cargando, setCargando] = useState(false);
  const [mensajeExito, setMensajeExito] = useState<string | null>(null);
  const [mensajeError, setMensajeError] = useState<string | null>(null);

  const manejarCambioContrasena = async (e: React.FormEvent) => {
    e.preventDefault();
    setMensajeExito(null);
    setMensajeError(null);

    if (contrasenaNueva !== confirmarContrasena) {
      setMensajeError('La nueva contraseña y su confirmación no coinciden');
      return;
    }

    if (contrasenaNueva.length < 15) {
      setMensajeError('La nueva contraseña debe tener al menos 15 caracteres');
      return;
    }

    setCargando(true);
    try {
      const res = await ClienteApi.post<{ mensaje: string }>('/autenticacion/cambiar-contrasena', {
        contrasenaActual,
        contrasenaNueva,
      });
      setMensajeExito(res.mensaje || 'Contraseña cambiada exitosamente');
      setContrasenaActual('');
      setContrasenaNueva('');
      setConfirmarContrasena('');
    } catch (err: any) {
      setMensajeError(err.message || 'Error al cambiar la contraseña');
    } finally {
      setCargando(false);
    }
  };

  if (!usuario) return null;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <CabeceraPagina
        codigoModulo="Perfil"
        estadoEtapa="transversal"
        titulo="Mi Perfil y Preferencias"
        subtitulo="Datos personales, seguridad de la cuenta y configuración de contraste visual."
        icono={User}
      />

      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        {/* Tarjeta de Identidad */}
        <div className="ds-card p-6">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-petroleo-700/20 bg-petroleo-50 text-xl font-bold text-petroleo-800 dark:bg-petroleo-100/30 dark:text-petroleo-600">
            {(usuario?.nombreCompleto || 'US').substring(0, 2).toUpperCase()}
          </div>

          <h2 className="mt-4 text-base font-bold text-slate-900 dark:text-white">
            {usuario?.nombreCompleto || 'Usuario'}
          </h2>
          <p className="text-xs text-slate-500">{usuario?.correo}</p>

          <div className="mt-6 border-t border-slate-100 pt-4 dark:border-slate-800 space-y-2">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Organización</p>
              <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                {organizacionActiva?.razonSocial || 'Los Andes de América'}
              </p>
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Rol asignado</p>
              <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                {(usuario?.roles?.length ? usuario.roles : organizacionActiva?.roles?.length ? organizacionActiva.roles : ['Administrador']).join(', ')}
              </p>
            </div>
          </div>
        </div>

        {/* Preferencia de Tema y Seguridad */}
        <div className="space-y-6 md:col-span-2">
          {/* Selector de Tema */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Tema Visual de la Interfaz</h3>
            <p className="text-xs text-slate-500">Seleccione el modo de contraste deseado</p>

            <div className="mt-4 grid grid-cols-3 gap-3">
              <button
                type="button"
                aria-pressed={tema === 'claro'}
                onClick={() => setTema('claro')}
                className={`flex flex-col items-center gap-2 rounded-xl border p-3 text-xs font-medium transition ${
                  tema === 'claro'
                    ? 'border-petroleo-700 bg-petroleo-50 text-petroleo-800 dark:border-petroleo-600 dark:bg-petroleo-100/30 dark:text-petroleo-600'
                    : 'border-border hover:bg-muted'
                }`}
              >
                <Sun className="h-5 w-5" aria-hidden="true" />
                <span>Claro</span>
              </button>

              <button
                type="button"
                aria-pressed={tema === 'oscuro'}
                onClick={() => setTema('oscuro')}
                className={`flex flex-col items-center gap-2 rounded-xl border p-3 text-xs font-medium transition ${
                  tema === 'oscuro'
                    ? 'border-petroleo-700 bg-petroleo-50 text-petroleo-800 dark:border-petroleo-600 dark:bg-petroleo-100/30 dark:text-petroleo-600'
                    : 'border-border hover:bg-muted'
                }`}
              >
                <Moon className="h-5 w-5" aria-hidden="true" />
                <span>Oscuro</span>
              </button>

              <button
                type="button"
                aria-pressed={tema === 'sistema'}
                onClick={() => setTema('sistema')}
                className={`flex flex-col items-center gap-2 rounded-xl border p-3 text-xs font-medium transition ${
                  tema === 'sistema'
                    ? 'border-petroleo-700 bg-petroleo-50 text-petroleo-800 dark:border-petroleo-600 dark:bg-petroleo-100/30 dark:text-petroleo-600'
                    : 'border-border hover:bg-muted'
                }`}
              >
                <Monitor className="h-5 w-5" aria-hidden="true" />
                <span>Sistema</span>
              </button>
            </div>
          </div>

          {/* Formulario de Cambio de Contraseña */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Cambiar Contraseña</h3>
            <p className="text-xs text-slate-500">
              La nueva contraseña se almacena con cifrado Argon2id (mínimo 15 caracteres)
            </p>

            {mensajeExito && (
              <div className="mt-4 flex items-center gap-2 rounded-xl bg-emerald-50 p-3 text-xs text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{mensajeExito}</span>
              </div>
            )}

            {mensajeError && (
              <div className="mt-4 flex items-center gap-2 rounded-xl bg-red-50 p-3 text-xs text-red-700 dark:bg-red-950/50 dark:text-red-300">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{mensajeError}</span>
              </div>
            )}

            <form onSubmit={manejarCambioContrasena} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  Contraseña Actual *
                </label>
                <input
                  type="password"
                  required
                  value={contrasenaActual}
                  onChange={(e) => setContrasenaActual(e.target.value)}
                  className="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  Nueva Contraseña (Mínimo 15 caracteres) *
                </label>
                <input
                  type="password"
                  required
                  minLength={15}
                  value={contrasenaNueva}
                  onChange={(e) => setContrasenaNueva(e.target.value)}
                  className="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  Confirmar Nueva Contraseña *
                </label>
                <input
                  type="password"
                  required
                  minLength={15}
                  value={confirmarContrasena}
                  onChange={(e) => setConfirmarContrasena(e.target.value)}
                  className="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              <button
                type="submit"
                disabled={cargando}
                className="ds-btn-primary mt-2 py-2.5"
              >
                {cargando ? 'Actualizando...' : 'Actualizar Contraseña'}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
