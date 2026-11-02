'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useAutenticacion } from '@/proveedores/proveedor-autenticacion';
import { useTema } from '@/proveedores/proveedor-tema';
import { ClienteApi } from '@/compartido/cliente-api';
import {
  LayoutDashboard,
  Boxes,
  DollarSign,
  Receipt,
  CalendarCheck,
  ShieldAlert,
  FileText,
  Archive,
  Key,
  FileSpreadsheet,
  Bell,
  History,
  User,
  Settings,
  LogOut,
  Moon,
  Sun,
  Menu,
  X,
  Building2,
  ChevronDown,
  CheckCircle2,
  AlertTriangle,
  Info,
  Pin,
  PinOff,
} from 'lucide-react';

interface NotificacionResumen {
  id: string;
  modulo: string;
  severidad: string;
  titulo: string;
  mensaje: string;
  estaLeida: boolean;
  fechaEntrega: string;
}

export default function LayoutSistema({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { usuario, organizaciones, organizacionActiva, cambiarOrganizacion, cerrarSesion, cargando } =
    useAutenticacion();
  const { temaEfectivo, setTema } = useTema();

  const [sidebarAbierto, setSidebarAbierto] = useState(true);
  const [sidebarFijado, setSidebarFijado] = useState(true);
  const [sidebarHover, setSidebarHover] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      if (window.innerWidth < 768) {
        setSidebarAbierto(false);
      } else {
        const guardadoFijado = localStorage.getItem('sgo_sidebar_fijado');
        const guardadoAbierto = localStorage.getItem('sgo_sidebar_abierto');
        if (guardadoFijado !== null) {
          setSidebarFijado(guardadoFijado === 'true');
        }
        if (guardadoAbierto !== null) {
          setSidebarAbierto(guardadoAbierto === 'true');
        }
      }

      const manejarResize = () => {
        if (window.innerWidth < 768) {
          setSidebarAbierto(false);
          setSidebarHover(false);
        }
      };
      window.addEventListener('resize', manejarResize);
      return () => window.removeEventListener('resize', manejarResize);
    }
  }, []);

  const alternarSidebar = () => {
    const actualmenteAbierto = sidebarAbierto || (sidebarHover && !sidebarFijado);
    const nuevo = !actualmenteAbierto;
    setSidebarAbierto(nuevo);
    if (!nuevo) {
      setSidebarHover(false);
    }
    if (typeof window !== 'undefined') {
      localStorage.setItem('sgo_sidebar_abierto', String(nuevo));
    }
  };

  const toggleFijarSidebar = () => {
    setSidebarFijado((prev) => {
      const nuevo = !prev;
      if (typeof window !== 'undefined') {
        localStorage.setItem('sgo_sidebar_fijado', String(nuevo));
      }
      if (nuevo) {
        setSidebarAbierto(true);
        if (typeof window !== 'undefined') {
          localStorage.setItem('sgo_sidebar_abierto', 'true');
        }
      } else {
        setSidebarAbierto(false);
        setSidebarHover(true);
        if (typeof window !== 'undefined') {
          localStorage.setItem('sgo_sidebar_abierto', 'false');
        }
      }
      return nuevo;
    });
  };

  const sidebarEfectivoAbierto = sidebarAbierto || (sidebarHover && !sidebarFijado);

  const [panelNotificacionesAbierto, setPanelNotificacionesAbierto] = useState(false);
  const [contadorNoLeidas, setContadorNoLeidas] = useState(0);
  const [ultimasNotificaciones, setUltimasNotificaciones] = useState<NotificacionResumen[]>([]);
  const [menuUsuarioAbierto, setMenuUsuarioAbierto] = useState(false);

  useEffect(() => {
    if (!cargando && !usuario) {
      router.replace('/iniciar-sesion');
    }
  }, [cargando, usuario, router]);

  // Polling de notificaciones cada 10 segundos
  useEffect(() => {
    if (!usuario) return;

    const cargarNotificaciones = async () => {
      try {
        const cont = await ClienteApi.get<{ totalNoLeidas: number }>('/notificaciones/no-leidas/contador');
        setContadorNoLeidas(cont.totalNoLeidas || 0);

        const list = await ClienteApi.get<{ elementos: NotificacionResumen[] }>('/notificaciones', {
          limite: 5,
        });
        setUltimasNotificaciones(list.elementos || []);
      } catch {}
    };

    cargarNotificaciones();
    const interval = setInterval(cargarNotificaciones, 10000);
    return () => clearInterval(interval);
  }, [usuario, organizacionActiva]);

  if (cargando || !usuario) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 dark:bg-slate-950">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-blue-600 border-t-transparent" />
          <p className="text-sm font-medium text-slate-500">Cargando sesión...</p>
        </div>
      </div>
    );
  }

  const modulos = [
    {
      codigo: 'M00',
      nombre: 'Ingresos y Egresos',
      ruta: '/ingresos-egresos',
      icono: DollarSign,
      etapa: 'Operativo',
    },
    {
      codigo: 'M01',
      nombre: 'Gastos de Usuarios',
      ruta: '/gastos-usuarios',
      icono: Receipt,
      etapa: 'Operativo',
    },
    {
      codigo: 'M02',
      nombre: 'Asistencia Laboral',
      ruta: '/asistencia',
      icono: CalendarCheck,
      etapa: 'Operativo',
    },
    {
      codigo: 'M03',
      nombre: 'Depósito e Inventario',
      ruta: '/inventario-deposito',
      icono: Boxes,
      etapa: 'Operativo',
    },
    {
      codigo: 'M04',
      nombre: 'Acceso al Depósito',
      ruta: '/acceso-deposito',
      icono: ShieldAlert,
      etapa: 'Operativo',
    },
    {
      codigo: 'M05',
      nombre: 'Expedientes SUNAT',
      ruta: '/expedientes-sunat',
      icono: FileText,
      etapa: 'Operativo',
    },
    {
      codigo: 'M06',
      nombre: 'Archivo Documental',
      ruta: '/archivo-documental',
      icono: Archive,
      etapa: 'Operativo',
    },
    {
      codigo: 'M07',
      nombre: 'Clave SOL',
      ruta: '/pendientes/clave-sol',
      icono: Key,
      etapa: 'Pendiente',
    },
    {
      codigo: 'M08',
      nombre: 'Simplificadas',
      ruta: '/pendientes/simplificadas',
      icono: FileSpreadsheet,
      etapa: 'Pendiente',
    },
  ];

  return (
    <div className="flex min-h-screen bg-slate-50 dark:bg-slate-950">
      {/* Backdrop móvil cuando la barra lateral está abierta en pantallas pequeñas */}
      {sidebarAbierto && (
        <div
          onClick={() => setSidebarAbierto(false)}
          className="fixed inset-0 z-30 bg-slate-950/60 backdrop-blur-xs md:hidden"
        />
      )}

      {/* Sidebar */}
      <aside
        onMouseEnter={() => {
          if (!sidebarFijado) setSidebarHover(true);
        }}
        onMouseLeave={() => {
          if (!sidebarFijado) setSidebarHover(false);
        }}
        className={`fixed inset-y-0 left-0 z-40 flex flex-col border-r border-slate-200 bg-white transition-all duration-300 dark:border-slate-800 dark:bg-slate-900 ${
          sidebarEfectivoAbierto && !sidebarFijado ? 'shadow-2xl' : 'shadow-xl md:shadow-none'
        } ${
          sidebarEfectivoAbierto ? 'w-64 translate-x-0' : '-translate-x-full md:translate-x-0 md:w-20'
        }`}
      >
        {/* Logo / Cabecera Sidebar Inteligente */}
        <div className="flex h-16 items-center justify-between border-b border-slate-200 px-3.5 dark:border-slate-800">
          <Link href="/inicio" className="flex items-center gap-2.5 overflow-hidden">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-600 font-bold text-white shadow-md shadow-blue-500/20">
              LA
            </div>
            {sidebarEfectivoAbierto && (
              <span className="truncate text-sm font-bold tracking-tight text-slate-900 dark:text-white">
                Los Andes
              </span>
            )}
          </Link>
          <div className="flex items-center gap-1">
            {sidebarEfectivoAbierto && (
              <button
                id="btnFijarSidebar"
                onClick={toggleFijarSidebar}
                className={`rounded-lg p-1.5 transition ${
                  sidebarFijado
                    ? 'text-blue-600 bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/50 dark:text-blue-400'
                    : 'text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-300'
                }`}
                title={sidebarFijado ? 'Barra fijada (clic para desfijar)' : 'Fijar barra lateral permanente (⚐)'}
              >
                {sidebarFijado ? <Pin className="h-4 w-4 fill-current rotate-45" /> : <PinOff className="h-4 w-4" />}
              </button>
            )}
            <button
              id="btnAlternarSidebar"
              onClick={alternarSidebar}
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
              title={sidebarEfectivoAbierto ? 'Contraer barra lateral (☰)' : 'Expandir barra lateral (☰)'}
            >
              <Menu className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Enlaces de Navegación */}
        <div className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          <Link
            href="/inicio"
            className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
              pathname === '/inicio'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20'
                : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            <LayoutDashboard className="h-5 w-5 shrink-0" />
            {sidebarEfectivoAbierto && <span>Inicio</span>}
          </Link>

          <div className="pt-3">
            {sidebarEfectivoAbierto && (
              <p className="px-3 pb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                Módulos de Gestión
              </p>
            )}

            {modulos.map((mod) => {
              const Icono = mod.icono;
              const activo = pathname.startsWith(mod.ruta);
              return (
                <Link
                  key={mod.codigo}
                  href={mod.ruta}
                  className={`group relative flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition ${
                    activo
                      ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20'
                      : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                  title={!sidebarEfectivoAbierto ? `${mod.codigo} ${mod.nombre}` : undefined}
                >
                  <Icono className="h-5 w-5 shrink-0" />
                  {sidebarEfectivoAbierto && (
                    <div className="flex flex-1 items-center justify-between overflow-hidden">
                      <span className="truncate">{mod.nombre}</span>
                      <span
                        className={`ml-2 rounded px-1.5 py-0.5 text-[9px] font-semibold uppercase ${
                          mod.etapa === 'Sprint 1'
                            ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/60 dark:text-blue-300'
                            : mod.etapa === 'Sprint 2'
                            ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/60 dark:text-amber-300'
                            : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                        }`}
                      >
                        {mod.codigo}
                      </span>
                    </div>
                  )}
                </Link>
              );
            })}
          </div>

          <div className="pt-3">
            {sidebarEfectivoAbierto && (
              <p className="px-3 pb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                Transversales
              </p>
            )}
            <Link
              href="/notificaciones"
              className={`flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition ${
                pathname === '/notificaciones'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              <div className="relative">
                <Bell className="h-5 w-5 shrink-0" />
                {contadorNoLeidas > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-red-600 text-[10px] font-bold text-white">
                    {contadorNoLeidas > 9 ? '9+' : contadorNoLeidas}
                  </span>
                )}
              </div>
              {sidebarEfectivoAbierto && <span>Centro de Avisos</span>}
            </Link>

            <Link
              href="/auditoria"
              className={`flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition ${
                pathname.startsWith('/auditoria')
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              <History className="h-5 w-5 shrink-0" />
              {sidebarEfectivoAbierto && <span>Auditoría Integral</span>}
            </Link>
          </div>
        </div>

        {/* Pie de Sidebar */}
        <div className="border-t border-slate-200 p-3 dark:border-slate-800">
          <Link
            href="/perfil"
            className="flex items-center gap-3 rounded-xl p-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-200 font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
              {(usuario?.nombreCompleto || 'US').substring(0, 2).toUpperCase()}
            </div>
            {sidebarEfectivoAbierto && (
              <div className="truncate">
                <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                  {usuario?.nombreCompleto || 'Usuario'}
                </p>
                <p className="truncate text-[10px] text-slate-500">
                  {(usuario?.roles?.length ? usuario.roles : organizacionActiva?.roles?.length ? organizacionActiva.roles : ['Administrador']).join(', ')}
                </p>
              </div>
            )}
          </Link>
        </div>
      </aside>

      {/* Contenido Principal */}
      <div
        className={`flex min-h-screen min-w-0 max-w-full flex-1 flex-col overflow-x-hidden transition-all duration-300 ${
          sidebarFijado && sidebarAbierto ? 'md:pl-64 pl-0' : 'md:pl-20 pl-0'
        }`}
      >
        {/* Cabecera Superior */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200 bg-white/90 px-4 md:px-6 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/90">
          {/* Botón hamburguesa móvil + Selector de Organización */}
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarAbierto(!sidebarAbierto)}
              className="md:hidden rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800 shadow-2xs"
              title="Abrir menú de navegación"
            >
              <Menu className="h-5 w-5" />
            </button>
            <Building2 className="h-5 w-5 text-slate-400 shrink-0" />
            <div className="flex flex-col truncate max-w-[170px] sm:max-w-xs md:max-w-none">
              <span className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                {organizacionActiva?.razonSocial || 'Los Andes de América'}
              </span>
              <span className="truncate text-[10px] text-slate-500">
                RUC: {organizacionActiva?.ruc || 'N/D'} · {(organizacionActiva?.roles || usuario?.roles || ['Administrador']).join(', ')}
              </span>
            </div>
          </div>

          {/* Acciones de Cabecera */}
          <div className="flex items-center gap-3">
            {/* Selector de Tema */}
            <button
              onClick={() => setTema(temaEfectivo === 'oscuro' ? 'claro' : 'oscuro')}
              className="rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800"
              title="Cambiar tema"
            >
              {temaEfectivo === 'oscuro' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            {/* Campana de Notificaciones con Drawer */}
            <div className="relative">
              <button
                onClick={() => setPanelNotificacionesAbierto(!panelNotificacionesAbierto)}
                className="relative rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800"
                title="Notificaciones"
              >
                <Bell className="h-4 w-4" />
                {contadorNoLeidas > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-red-600 text-[10px] font-bold text-white shadow-sm">
                    {contadorNoLeidas}
                  </span>
                )}
              </button>

              {/* Panel Dropdown de Notificaciones */}
              {panelNotificacionesAbierto && (
                <div className="absolute right-0 mt-2 w-80 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">
                      Avisos Recientes ({contadorNoLeidas} no leídos)
                    </span>
                    <Link
                      href="/notificaciones"
                      onClick={() => setPanelNotificacionesAbierto(false)}
                      className="text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
                    >
                      Ver todos
                    </Link>
                  </div>

                  <div className="mt-3 space-y-2 max-h-72 overflow-y-auto">
                    {ultimasNotificaciones.length === 0 ? (
                      <p className="py-6 text-center text-xs text-slate-400">Sin notificaciones recientes</p>
                    ) : (
                      ultimasNotificaciones.map((n) => (
                        <div
                          key={n.id}
                          className={`rounded-xl p-2.5 text-xs transition ${
                            n.estaLeida
                              ? 'bg-slate-50 dark:bg-slate-800/40'
                              : 'border border-blue-200 bg-blue-50/70 dark:border-blue-900/50 dark:bg-blue-950/40'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-semibold text-slate-900 dark:text-white">{n.titulo}</span>
                            <span className="text-[10px] text-slate-400">
                              {new Date(n.fechaEntrega).toLocaleTimeString('es-PE', {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                          </div>
                          <p className="mt-1 text-slate-600 dark:text-slate-400 line-clamp-2">{n.mensaje}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Menú de Usuario / Salir */}
            <div className="relative">
              <button
                onClick={() => setMenuUsuarioAbierto(!menuUsuarioAbierto)}
                className="flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <span>{(usuario?.nombreCompleto || 'Usuario').split(' ')[0]}</span>
                <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
              </button>

              {menuUsuarioAbierto && (
                <div className="absolute right-0 mt-2 w-48 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl dark:border-slate-800 dark:bg-slate-900">
                  <Link
                    href="/perfil"
                    onClick={() => setMenuUsuarioAbierto(false)}
                    className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    <User className="h-4 w-4" />
                    Mi Perfil
                  </Link>
                  <Link
                    href="/configuracion"
                    onClick={() => setMenuUsuarioAbierto(false)}
                    className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    <Settings className="h-4 w-4" />
                    Configuración
                  </Link>
                  <button
                    onClick={() => {
                      setMenuUsuarioAbierto(false);
                      cerrarSesion();
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-red-600 hover:bg-red-50 dark:hover:bg-red-950/50"
                  >
                    <LogOut className="h-4 w-4" />
                    Cerrar Sesión
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Contenido Dinámico */}
        <main className="flex-1 p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
