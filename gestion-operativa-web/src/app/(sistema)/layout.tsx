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
import { AsistenteLogisticoDrawer } from '@/compartido/componentes/asistente-logistico-drawer';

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
    const manejarTeclaEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPanelNotificacionesAbierto(false);
        setMenuUsuarioAbierto(false);
      }
    };
    window.addEventListener('keydown', manejarTeclaEscape);
    return () => window.removeEventListener('keydown', manejarTeclaEscape);
  }, []);

  useEffect(() => {
    if (!cargando && !usuario) {
      router.replace('/iniciar-sesion');
    }
  }, [cargando, usuario, router]);

  // Polling optimizado de notificaciones cada 10s (en paralelo, pausado en pestaña oculta y sin re-render si no hay cambios)
  useEffect(() => {
    if (!usuario) return;
    let cancelado = false;

    const cargarNotificaciones = async () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      try {
        const [cont, list] = await Promise.all([
          ClienteApi.get<{ totalNoLeidas: number }>('/notificaciones/no-leidas/contador'),
          ClienteApi.get<{ elementos: NotificacionResumen[] }>('/notificaciones', { limite: 5 }),
        ]);
        if (cancelado) return;
        const nuevoTotal = cont.totalNoLeidas || 0;
        const nuevosElems = list.elementos || [];
        setContadorNoLeidas((prev) => (prev === nuevoTotal ? prev : nuevoTotal));
        setUltimasNotificaciones((prev) => {
          if (
            prev.length === nuevosElems.length &&
            prev.every((p, idx) => p.id === nuevosElems[idx]?.id && p.estaLeida === nuevosElems[idx]?.estaLeida)
          ) {
            return prev;
          }
          return nuevosElems;
        });
      } catch {}
    };

    cargarNotificaciones();
    const interval = setInterval(cargarNotificaciones, 10000);
    return () => {
      cancelado = true;
      clearInterval(interval);
    };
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

  const rutaActualContexto = (() => {
    const mapaRutas: Array<[string, string]> = [
      ['/inicio', 'Inicio · Panel Operativo'],
      ['/ingresos-egresos', 'M00 · Ingresos y Egresos'],
      ['/gastos-usuarios', 'M01 · Gastos de Usuarios'],
      ['/asistencia', 'M02 · Asistencia Laboral'],
      ['/inventario-deposito', 'M03 · Depósito e Inventario'],
      ['/acceso-deposito', 'M04 · Acceso al Depósito'],
      ['/expedientes-sunat', 'M05 · Expedientes SUNAT'],
      ['/archivo-documental', 'M06 · Archivo Documental'],
      ['/pendientes/clave-sol', 'M07 · Clave SOL (Informativo)'],
      ['/pendientes/simplificadas', 'M08 · Simplificadas (Informativo)'],
      ['/notificaciones', 'Transversal · Centro de Avisos'],
      ['/auditoria', 'Transversal · Auditoría Integral'],
      ['/configuracion', 'Sistema · Configuración e IA'],
      ['/perfil', 'Cuenta · Mi Perfil'],
    ];
    const coincidencia = mapaRutas.find(([prefijo]) => pathname.startsWith(prefijo));
    return coincidencia ? coincidencia[1] : 'Sistema Operativo';
  })();

  return (
    <div className="flex min-h-screen bg-fondo text-foreground">
      {/* Backdrop móvil cuando la barra lateral está abierta en pantallas pequeñas */}
      {sidebarAbierto && (
        <div
          onClick={() => setSidebarAbierto(false)}
          className="fixed inset-0 z-30 bg-marino-950/60 backdrop-blur-xs md:hidden"
        />
      )}

      {/* Sidebar Corporativo V07 */}
      <aside
        aria-label="Navegación principal del sistema"
        onMouseEnter={() => {
          if (!sidebarFijado) setSidebarHover(true);
        }}
        onMouseLeave={() => {
          if (!sidebarFijado) setSidebarHover(false);
        }}
        style={{ backgroundColor: 'var(--ds-superficie-sidebar)' }}
        className={`fixed inset-y-0 left-0 z-40 flex flex-col border-r border-border transition-all duration-200 ${
          sidebarEfectivoAbierto && !sidebarFijado ? 'shadow-2xl' : 'shadow-lg md:shadow-none'
        } ${
          sidebarEfectivoAbierto ? 'w-64 translate-x-0' : '-translate-x-full md:translate-x-0 md:w-20'
        }`}
      >
        {/* Logo / Cabecera Sidebar Inteligente */}
        <div className="flex h-14 items-center justify-between border-b border-border/80 px-3">
          <Link href="/inicio" className="flex items-center gap-2.5 overflow-hidden rounded-lg px-0.5 py-1">
            <div
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border text-xs font-extrabold tracking-tight text-white shadow-sm"
              style={{
                background: 'linear-gradient(135deg, var(--ds-navy-900) 0%, var(--ds-petroleo-700) 100%)',
                borderColor: 'rgba(239, 177, 81, 0.55)',
              }}
            >
              LA
            </div>
            {sidebarEfectivoAbierto && (
              <div className="min-w-0">
                <span className="block truncate text-sm font-bold tracking-tight text-foreground leading-tight">
                  Los Andes
                </span>
                <span className="block truncate text-[10px] font-semibold uppercase tracking-wider text-petroleo-700 dark:text-petroleo-600">
                  Gestión Operativa
                </span>
              </div>
            )}
          </Link>
          <div className="flex items-center gap-1">
            {sidebarEfectivoAbierto && (
              <button
                id="btnFijarSidebar"
                type="button"
                aria-pressed={sidebarFijado}
                onClick={toggleFijarSidebar}
                className={`rounded-lg p-1.5 transition ${
                  sidebarFijado
                    ? 'bg-petroleo-50 text-petroleo-800 hover:bg-petroleo-100 dark:bg-petroleo-100/40 dark:text-petroleo-600'
                    : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                }`}
                title={sidebarFijado ? 'Barra fijada (clic para desfijar)' : 'Fijar barra lateral permanente (⚐)'}
              >
                {sidebarFijado ? <Pin className="h-4 w-4 fill-current rotate-45" /> : <PinOff className="h-4 w-4" />}
              </button>
            )}
            <button
              id="btnAlternarSidebar"
              type="button"
              aria-expanded={sidebarEfectivoAbierto}
              onClick={alternarSidebar}
              className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
              title={sidebarEfectivoAbierto ? 'Contraer barra lateral (☰)' : 'Expandir barra lateral (☰)'}
            >
              <Menu className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Enlaces de Navegación */}
        <nav aria-label="Módulos del sistema" className="flex-1 space-y-1 overflow-y-auto px-2.5 py-3.5">
          <Link
            href="/inicio"
            aria-current={pathname === '/inicio' ? 'page' : undefined}
            className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] font-medium transition ${
              pathname === '/inicio'
                ? 'bg-[var(--color-acento)] text-white shadow-sm'
                : 'text-foreground/85 hover:bg-muted hover:text-foreground'
            }`}
          >
            <LayoutDashboard className="h-4 w-4 shrink-0" />
            {sidebarEfectivoAbierto && <span>Inicio</span>}
          </Link>

          <div className="pt-3">
            {sidebarEfectivoAbierto && (
              <p className="px-3 pb-1.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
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
                  aria-current={activo ? 'page' : undefined}
                  className={`group relative flex items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] font-medium transition ${
                    activo
                      ? 'bg-[var(--color-acento)] text-white shadow-sm'
                      : 'text-foreground/85 hover:bg-muted hover:text-foreground'
                  }`}
                  title={!sidebarEfectivoAbierto ? `${mod.codigo} ${mod.nombre}` : undefined}
                >
                  <Icono className="h-4 w-4 shrink-0" />
                  {sidebarEfectivoAbierto && (
                    <div className="flex flex-1 items-center justify-between gap-1.5 overflow-hidden">
                      <span className="truncate">{mod.nombre}</span>
                      <span
                        className={`shrink-0 rounded px-1.5 py-0.5 text-[9px] font-bold uppercase ds-tabular ${
                          activo
                            ? 'bg-white/20 text-white'
                            : mod.etapa === 'Pendiente'
                            ? 'border border-dorado-400/50 bg-dorado-50 text-dorado-800 dark:bg-dorado-100/20 dark:text-dorado-400'
                            : 'bg-muted text-muted-foreground'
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
              <p className="px-3 pb-1.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                Transversales
              </p>
            )}
            <Link
              href="/notificaciones"
              aria-current={pathname === '/notificaciones' ? 'page' : undefined}
              className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] font-medium transition ${
                pathname === '/notificaciones'
                  ? 'bg-[var(--color-acento)] text-white shadow-sm'
                  : 'text-foreground/85 hover:bg-muted hover:text-foreground'
              }`}
            >
              <div className="relative">
                <Bell className="h-4 w-4 shrink-0" />
                {contadorNoLeidas > 0 && (
                  <span className="absolute -right-1.5 -top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-red-600 text-[9px] font-bold text-white ds-tabular">
                    {contadorNoLeidas > 9 ? '9+' : contadorNoLeidas}
                  </span>
                )}
              </div>
              {sidebarEfectivoAbierto && <span>Centro de Avisos</span>}
            </Link>

            <Link
              href="/auditoria"
              aria-current={pathname.startsWith('/auditoria') ? 'page' : undefined}
              className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] font-medium transition ${
                pathname.startsWith('/auditoria')
                  ? 'bg-[var(--color-acento)] text-white shadow-sm'
                  : 'text-foreground/85 hover:bg-muted hover:text-foreground'
              }`}
            >
              <History className="h-4 w-4 shrink-0" />
              {sidebarEfectivoAbierto && <span>Auditoría Integral</span>}
            </Link>
          </div>
        </nav>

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
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-3 border-b border-border bg-card/90 px-4 md:px-5 backdrop-blur-md">
          {/* Botón hamburguesa móvil + Organización y Contexto */}
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarAbierto(!sidebarAbierto)}
              aria-expanded={sidebarAbierto}
              className="md:hidden rounded-xl border border-border p-2 text-muted-foreground hover:bg-muted hover:text-foreground shadow-2xs"
              title="Abrir menú de navegación"
            >
              <Menu className="h-5 w-5" />
            </button>
            <Building2 className="hidden sm:block h-5 w-5 text-petroleo-700 dark:text-petroleo-600 shrink-0" aria-hidden="true" />
            <div className="flex min-w-0 flex-col max-w-[180px] sm:max-w-xs md:max-w-md">
              <div className="flex items-center gap-2 truncate">
                <span className="truncate text-xs font-bold text-foreground">
                  {organizacionActiva?.razonSocial || 'Los Andes de América'}
                </span>
                <span
                  data-testid="shell-context-breadcrumb"
                  className="hidden lg:inline-flex shrink-0 items-center rounded-md border border-petroleo-700/20 bg-petroleo-50 px-2 py-0.5 text-[10px] font-semibold text-petroleo-800 dark:border-petroleo-600/30 dark:bg-petroleo-100/30 dark:text-petroleo-600"
                >
                  {rutaActualContexto}
                </span>
              </div>
              <span className="truncate text-[10px] text-muted-foreground ds-tabular">
                RUC: {organizacionActiva?.ruc || 'N/D'} · {(organizacionActiva?.roles || usuario?.roles || ['Operador']).join(', ')}
              </span>
            </div>
          </div>

          {/* Acciones de Cabecera */}
          <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
            {/* Selector de Tema */}
            <button
              type="button"
              onClick={() => setTema(temaEfectivo === 'oscuro' ? 'claro' : 'oscuro')}
              aria-label="Cambiar tema"
              className="rounded-xl border border-border p-2 text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
              title="Cambiar tema"
            >
              {temaEfectivo === 'oscuro' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            {/* Campana de Notificaciones con Drawer */}
            <div className="relative">
              <button
                type="button"
                aria-expanded={panelNotificacionesAbierto}
                aria-haspopup="true"
                onClick={() => {
                  setMenuUsuarioAbierto(false);
                  setPanelNotificacionesAbierto(!panelNotificacionesAbierto);
                }}
                className="relative rounded-xl border border-border p-2 text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
                title="Notificaciones"
              >
                <Bell className="h-4 w-4" />
                {contadorNoLeidas > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-red-600 text-[10px] font-bold text-white shadow-sm ds-tabular">
                    {contadorNoLeidas}
                  </span>
                )}
              </button>

              {/* Panel Dropdown de Notificaciones */}
              {panelNotificacionesAbierto && (
                <div className="absolute right-0 mt-2 w-80 rounded-2xl border border-border bg-popover p-4 shadow-2xl">
                  <div className="flex items-center justify-between border-b border-border/80 pb-3">
                    <span className="text-xs font-bold uppercase tracking-wider text-foreground ds-tabular">
                      Avisos Recientes ({contadorNoLeidas} no leídos)
                    </span>
                    <Link
                      href="/notificaciones"
                      onClick={() => setPanelNotificacionesAbierto(false)}
                      className="text-xs font-semibold text-petroleo-700 hover:underline dark:text-petroleo-600"
                    >
                      Ver todos
                    </Link>
                  </div>

                  <div className="mt-3 space-y-2 max-h-72 overflow-y-auto">
                    {ultimasNotificaciones.length === 0 ? (
                      <p className="py-6 text-center text-xs text-muted-foreground">Sin notificaciones recientes</p>
                    ) : (
                      ultimasNotificaciones.map((n) => (
                        <div
                          key={n.id}
                          className={`rounded-xl p-2.5 text-xs transition ${
                            n.estaLeida
                              ? 'bg-muted/60'
                              : 'border border-petroleo-700/20 bg-petroleo-50/70 dark:border-petroleo-600/30 dark:bg-petroleo-100/20'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-foreground">{n.titulo}</span>
                            <span className="shrink-0 text-[10px] text-muted-foreground ds-tabular">
                              {new Date(n.fechaEntrega).toLocaleTimeString('es-PE', {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                          </div>
                          <p className="mt-1 text-muted-foreground line-clamp-2">{n.mensaje}</p>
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
                type="button"
                aria-expanded={menuUsuarioAbierto}
                aria-haspopup="menu"
                onClick={() => {
                  setPanelNotificacionesAbierto(false);
                  setMenuUsuarioAbierto(!menuUsuarioAbierto);
                }}
                className="flex items-center gap-2 rounded-xl border border-border px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-muted transition-colors"
              >
                <span>{(usuario?.nombreCompleto || 'Usuario').split(' ')[0]}</span>
                <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
              </button>

              {menuUsuarioAbierto && (
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-48 rounded-xl border border-border bg-popover p-1.5 shadow-xl"
                >
                  <Link
                    href="/perfil"
                    role="menuitem"
                    onClick={() => setMenuUsuarioAbierto(false)}
                    className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-foreground hover:bg-muted"
                  >
                    <User className="h-4 w-4 text-muted-foreground" />
                    Mi Perfil
                  </Link>
                  <Link
                    href="/configuracion"
                    role="menuitem"
                    onClick={() => setMenuUsuarioAbierto(false)}
                    className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-foreground hover:bg-muted"
                  >
                    <Settings className="h-4 w-4 text-muted-foreground" />
                    Configuración
                  </Link>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuUsuarioAbierto(false);
                      cerrarSesion();
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/50"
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
        <main className={`flex-1 ${pathname.startsWith('/inventario-deposito') ? 'p-2 lg:p-2.5' : 'p-4 lg:p-5'}`}>
          {children}
        </main>
      </div>

      {/* Asistente Flotante Global V09 (montado una sola vez en todo el shell autenticado, fuera de cabecera) */}
      <AsistenteLogisticoDrawer />
    </div>
  );
}
