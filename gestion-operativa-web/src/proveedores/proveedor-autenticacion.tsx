'use client';

import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { ClienteApi, ErrorApi } from '@/compartido/cliente-api';

export interface UsuarioAutenticado {
  id: string;
  correo: string;
  nombreCompleto: string;
  roles: string[];
  permisos: Array<{ modulo: string; accion: string; alcance: 'propios' | 'todos' }>;
}

export interface OrganizacionPerfil {
  organizacionId: string;
  razonSocial: string;
  ruc: string;
  nombreVisible: string;
  roles: string[];
  permisos: Array<{ modulo: string; accion: string; alcance: 'propios' | 'todos' }>;
}

interface ContextoAutenticacionTipo {
  usuario: UsuarioAutenticado | null;
  organizaciones: OrganizacionPerfil[];
  organizacionActiva: OrganizacionPerfil | null;
  cargando: boolean;
  cambiarOrganizacion: (orgId: string) => void;
  iniciarSesionExitoso: (datos: {
    token: string;
    usuario: any;
    organizaciones: OrganizacionPerfil[];
    organizacionActivaId: string;
  }) => void;
  cerrarSesion: () => Promise<void>;
  recargarSesion: () => Promise<void>;
}

const ContextoAutenticacion = createContext<ContextoAutenticacionTipo>({
  usuario: null,
  organizaciones: [],
  organizacionActiva: null,
  cargando: true,
  cambiarOrganizacion: () => {},
  iniciarSesionExitoso: () => {},
  cerrarSesion: async () => {},
  recargarSesion: async () => {},
});

export function ProveedorAutenticacion({ children }: { children: React.ReactNode }) {
  const [usuario, setUsuario] = useState<UsuarioAutenticado | null>(null);
  const [organizaciones, setOrganizaciones] = useState<OrganizacionPerfil[]>([]);
  const [organizacionActiva, setOrganizacionActiva] = useState<OrganizacionPerfil | null>(null);
  const [cargando, setCargando] = useState(true);

  const router = useRouter();
  const pathname = usePathname();

  const recargarSesion = useCallback(async () => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('sesion_token') : null;
    if (!token) {
      setUsuario(null);
      setOrganizaciones([]);
      setOrganizacionActiva(null);
      setCargando(false);
      if (pathname && !pathname.startsWith('/iniciar-sesion')) {
        router.replace('/iniciar-sesion');
      }
      return;
    }

    try {
      const data = await ClienteApi.get<{
        usuario: UsuarioAutenticado;
        organizacionActivaId: string;
        organizaciones: OrganizacionPerfil[];
      }>('/autenticacion/sesion');

      const guardadaOrgId = localStorage.getItem('organizacion_activa_id');
      const orgActual =
        data.organizaciones.find((o) => o.organizacionId === guardadaOrgId) ||
        data.organizaciones.find((o) => o.organizacionId === data.organizacionActivaId) ||
        data.organizaciones[0] ||
        null;

      const usuarioCompleto: UsuarioAutenticado = {
        ...data.usuario,
        roles: data.usuario?.roles || orgActual?.roles || [],
        permisos: data.usuario?.permisos || orgActual?.permisos || [],
      };

      setUsuario(usuarioCompleto);
      setOrganizaciones(data.organizaciones || []);
      setOrganizacionActiva(orgActual);
      if (orgActual) {
        localStorage.setItem('organizacion_activa_id', orgActual.organizacionId);
      }
    } catch (err) {
      setUsuario(null);
      setOrganizaciones([]);
      setOrganizacionActiva(null);
      localStorage.removeItem('sesion_token');
      localStorage.removeItem('organizacion_activa_id');

      if (pathname && !pathname.startsWith('/iniciar-sesion')) {
        router.replace('/iniciar-sesion');
      }
    } finally {
      setCargando(false);
    }
  }, [pathname, router]);

  useEffect(() => {
    recargarSesion();
  }, [recargarSesion]);

  const cambiarOrganizacion = (orgId: string) => {
    const org = organizaciones.find((o) => o.organizacionId === orgId);
    if (org) {
      setOrganizacionActiva(org);
      localStorage.setItem('organizacion_activa_id', orgId);
      window.location.reload();
    }
  };

  const iniciarSesionExitoso = (datos: {
    token: string;
    usuario: any;
    organizaciones: OrganizacionPerfil[];
    organizacionActivaId: string;
  }) => {
    localStorage.setItem('sesion_token', datos.token);
    localStorage.setItem('organizacion_activa_id', datos.organizacionActivaId);

    const orgActual =
      datos.organizaciones.find((o) => o.organizacionId === datos.organizacionActivaId) ||
      datos.organizaciones[0] ||
      null;

    const usuarioCompleto: UsuarioAutenticado = {
      ...datos.usuario,
      roles: datos.usuario?.roles || orgActual?.roles || [],
      permisos: datos.usuario?.permisos || orgActual?.permisos || [],
    };

    setUsuario(usuarioCompleto);
    setOrganizaciones(datos.organizaciones || []);
    setOrganizacionActiva(orgActual);

    router.push('/inicio');
  };

  const cerrarSesion = async () => {
    try {
      await ClienteApi.post('/autenticacion/cerrar-sesion');
    } catch {}
    localStorage.removeItem('sesion_token');
    localStorage.removeItem('organizacion_activa_id');
    setUsuario(null);
    setOrganizaciones([]);
    setOrganizacionActiva(null);
    router.push('/iniciar-sesion');
  };

  return (
    <ContextoAutenticacion.Provider
      value={{
        usuario,
        organizaciones,
        organizacionActiva,
        cargando,
        cambiarOrganizacion,
        iniciarSesionExitoso,
        cerrarSesion,
        recargarSesion,
      }}
    >
      {children}
    </ContextoAutenticacion.Provider>
  );
}

export function useAutenticacion() {
  return useContext(ContextoAutenticacion);
}
