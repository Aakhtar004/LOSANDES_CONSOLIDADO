'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAutenticacion } from '@/proveedores/proveedor-autenticacion';
import { ClienteApi, ErrorApi } from '@/compartido/cliente-api';
import { ShieldCheck, Lock, Mail, Eye, EyeOff, Building, User, AlertCircle, CheckCircle2 } from 'lucide-react';
import { useTema } from '@/proveedores/proveedor-tema';

export default function PaginaIniciarSesion() {
  const router = useRouter();
  const { usuario, cargando: cargandoSesion, iniciarSesionExitoso } = useAutenticacion();
  const { temaEfectivo, setTema, tema } = useTema();

  // Estados de Login
  const [correo, setCorreo] = useState('');
  const [contrasena, setContrasena] = useState('');
  const [mostrarContrasena, setMostrarContrasena] = useState(false);
  const [cargando, setCargando] = useState(false);
  const [errorMensaje, setErrorMensaje] = useState<string | null>(null);

  // Estados de Configuración Inicial (si la base está vacía)
  const [esEstadoInicial, setEsEstadoInicial] = useState(false);
  const [verificandoInicial, setVerificandoInicial] = useState(true);
  const [nombreCompleto, setNombreCompleto] = useState('');
  const [razonSocial, setRazonSocial] = useState('');
  const [ruc, setRuc] = useState('');
  const [exitoInicial, setExitoInicial] = useState(false);

  useEffect(() => {
    if (!cargandoSesion && usuario) {
      router.push('/inicio');
    }
  }, [usuario, cargandoSesion, router]);

  useEffect(() => {
    // Comprobar si es necesario el alta inicial de administrador
    ClienteApi.get<{ inicializado: boolean }>('/autenticacion/estado-inicial')
      .then((res) => {
        setEsEstadoInicial(!res.inicializado);
      })
      .catch(() => {})
      .finally(() => setVerificandoInicial(false));
  }, []);

  const manejarInicioSesion = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMensaje(null);

    if (!correo.trim() || !contrasena) {
      setErrorMensaje('Por favor complete todos los campos obligatorios');
      return;
    }

    setCargando(true);
    try {
      const data = await ClienteApi.post<{
        token: string;
        usuario: any;
        organizaciones: any[];
        organizacionActivaId: string;
      }>('/autenticacion/iniciar-sesion', {
        correo: correo.trim(),
        contrasena,
      });

      iniciarSesionExitoso(data);
    } catch (err: any) {
      if (err instanceof ErrorApi) {
        setErrorMensaje(err.message);
      } else {
        setErrorMensaje('Error de conexión con el servidor. Intente nuevamente.');
      }
    } finally {
      setCargando(false);
    }
  };

  const manejarAltaInicial = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMensaje(null);

    if (!correo.trim() || !nombreCompleto.trim() || !razonSocial.trim() || !ruc.trim() || !contrasena) {
      setErrorMensaje('Por favor complete todos los campos obligatorios');
      return;
    }

    if (contrasena.length < 15) {
      setErrorMensaje('La contraseña debe tener al menos 15 caracteres para seguridad administrativa');
      return;
    }

    if (!/^\d{11}$/.test(ruc.trim())) {
      setErrorMensaje('El RUC debe tener exactamente 11 dígitos numéricos');
      return;
    }

    setCargando(true);
    try {
      await ClienteApi.post('/autenticacion/inicializar-administrador', {
        correo: correo.trim(),
        nombreCompleto: nombreCompleto.trim(),
        razonSocial: razonSocial.trim(),
        ruc: ruc.trim(),
        contrasena,
      });

      setExitoInicial(true);
      setTimeout(async () => {
        // Iniciar sesión automáticamente
        const loginData = await ClienteApi.post<{
          token: string;
          usuario: any;
          organizaciones: any[];
          organizacionActivaId: string;
        }>('/autenticacion/iniciar-sesion', {
          correo: correo.trim(),
          contrasena,
        });
        iniciarSesionExitoso(loginData);
      }, 1500);
    } catch (err: any) {
      setErrorMensaje(err.message || 'No se pudo completar el alta inicial');
    } finally {
      setCargando(false);
    }
  };

  if (cargandoSesion || verificandoInicial) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 dark:bg-slate-950">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-blue-600 border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col justify-center bg-slate-50 py-12 dark:bg-slate-950 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <div className="flex justify-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-600 text-white shadow-lg shadow-blue-500/30">
            <ShieldCheck className="h-8 w-8" />
          </div>
        </div>
        <h2 className="mt-4 text-center text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Los Andes de América
        </h2>
        <p className="mt-1 text-center text-sm font-medium text-slate-600 dark:text-slate-400">
          {esEstadoInicial
            ? 'Configuración Inicial del Sistema'
            : 'Sistema de Gestión Operativa Integral'}
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-xl dark:border-slate-800 dark:bg-slate-900">
          {errorMensaje && (
            <div className="mb-6 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/50 dark:text-red-300">
              <AlertCircle className="h-5 w-5 shrink-0 text-red-500" />
              <div>
                <p className="font-semibold">Atención</p>
                <p className="mt-0.5">{errorMensaje}</p>
              </div>
            </div>
          )}

          {exitoInicial && (
            <div className="mb-6 flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/50 dark:text-emerald-300">
              <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-500" />
              <div>
                <p className="font-semibold">Alta inicial confirmada</p>
                <p className="mt-0.5">Iniciando sesión en el sistema...</p>
              </div>
            </div>
          )}

          {esEstadoInicial ? (
            <form onSubmit={manejarAltaInicial} className="space-y-4">
              <div className="rounded-lg bg-blue-50 p-3 text-xs text-blue-800 dark:bg-blue-950/60 dark:text-blue-200">
                La base de datos está lista. Por favor registre la organización y cuenta del administrador real.
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  Razón Social de la Organización *
                </label>
                <div className="relative mt-1">
                  <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                    <Building className="h-4 w-4" />
                  </span>
                  <input
                    type="text"
                    required
                    value={razonSocial}
                    onChange={(e) => setRazonSocial(e.target.value)}
                    placeholder="Los Andes de América S.A.C."
                    className="block w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-3 text-sm text-slate-900 placeholder-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  RUC (11 dígitos) *
                </label>
                <input
                  type="text"
                  required
                  maxLength={11}
                  value={ruc}
                  onChange={(e) => setRuc(e.target.value.replace(/\D/g, ''))}
                  placeholder="20123456789"
                  className="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  Nombre Completo del Administrador *
                </label>
                <div className="relative mt-1">
                  <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                    <User className="h-4 w-4" />
                  </span>
                  <input
                    type="text"
                    required
                    value={nombreCompleto}
                    onChange={(e) => setNombreCompleto(e.target.value)}
                    placeholder="Juan Pérez"
                    className="block w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-3 text-sm text-slate-900 placeholder-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  Correo Electrónico *
                </label>
                <div className="relative mt-1">
                  <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                    <Mail className="h-4 w-4" />
                  </span>
                  <input
                    type="email"
                    required
                    value={correo}
                    onChange={(e) => setCorreo(e.target.value)}
                    placeholder="admin@losandes.pe"
                    className="block w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-3 text-sm text-slate-900 placeholder-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  Contraseña Personal (Mínimo 15 caracteres) *
                </label>
                <div className="relative mt-1">
                  <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                    <Lock className="h-4 w-4" />
                  </span>
                  <input
                    type={mostrarContrasena ? 'text' : 'password'}
                    required
                    minLength={15}
                    maxLength={128}
                    value={contrasena}
                    onChange={(e) => setContrasena(e.target.value)}
                    placeholder="Contraseña segura"
                    className="block w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-10 text-sm text-slate-900 placeholder-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                  <button
                    type="button"
                    onClick={() => setMostrarContrasena(!mostrarContrasena)}
                    className="absolute inset-y-0 right-0 flex items-center pr-3 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  >
                    {mostrarContrasena ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={cargando || exitoInicial}
                className="mt-6 flex w-full justify-center rounded-xl bg-blue-600 py-3 text-sm font-semibold text-white shadow-lg shadow-blue-600/30 transition hover:bg-blue-700 disabled:opacity-50"
              >
                {cargando ? 'Configurando...' : 'Crear Organización y Administrador Real'}
              </button>
            </form>
          ) : (
            <form onSubmit={manejarInicioSesion} className="space-y-5">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  Correo Electrónico *
                </label>
                <div className="relative mt-1">
                  <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                    <Mail className="h-4 w-4" />
                  </span>
                  <input
                    type="email"
                    required
                    autoFocus
                    value={correo}
                    onChange={(e) => setCorreo(e.target.value)}
                    placeholder="usuario@losandes.pe"
                    className="block w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-3 text-sm text-slate-900 placeholder-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  Contraseña *
                </label>
                <div className="relative mt-1">
                  <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                    <Lock className="h-4 w-4" />
                  </span>
                  <input
                    type={mostrarContrasena ? 'text' : 'password'}
                    required
                    value={contrasena}
                    onChange={(e) => setContrasena(e.target.value)}
                    placeholder="••••••••••••"
                    className="block w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-10 text-sm text-slate-900 placeholder-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                  <button
                    type="button"
                    onClick={() => setMostrarContrasena(!mostrarContrasena)}
                    className="absolute inset-y-0 right-0 flex items-center pr-3 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  >
                    {mostrarContrasena ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={cargando}
                className="mt-6 flex w-full justify-center rounded-xl bg-blue-600 py-3 text-sm font-semibold text-white shadow-lg shadow-blue-600/30 transition hover:bg-blue-700 disabled:opacity-50"
              >
                {cargando ? 'Verificando...' : 'Iniciar Sesión'}
              </button>
            </form>
          )}

          <div className="mt-6 flex items-center justify-between border-t border-slate-200 pt-4 text-xs text-slate-500 dark:border-slate-800">
            <span>Autenticación local segura (Argon2id)</span>
            <button
              onClick={() => setTema(temaEfectivo === 'oscuro' ? 'claro' : 'oscuro')}
              className="font-medium text-blue-600 hover:underline dark:text-blue-400"
            >
              Tema: {temaEfectivo === 'oscuro' ? 'Oscuro' : 'Claro'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
