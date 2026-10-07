'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAutenticacion } from '@/proveedores/proveedor-autenticacion';

export default function PaginaRaiz() {
  const { usuario, cargando } = useAutenticacion();
  const router = useRouter();

  useEffect(() => {
    if (!cargando) {
      if (usuario) {
        router.replace('/inicio');
      } else {
        router.replace('/iniciar-sesion');
      }
    }
  }, [usuario, cargando, router]);

  // Fallback por si la hidratacion tarda
  useEffect(() => {
    const timer = setTimeout(() => {
      const token = typeof window !== 'undefined' ? localStorage.getItem('sesion_token') : null;
      if (!token) {
        window.location.href = '/iniciar-sesion';
      }
    }, 1500);
    return () => clearTimeout(timer);
  }, []);

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 dark:bg-slate-950">
      <div className="flex flex-col items-center gap-3">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-blue-600 border-t-transparent"></div>
        <p className="text-sm font-medium text-slate-500">Cargando sistema...</p>
      </div>
    </div>
  );
}
