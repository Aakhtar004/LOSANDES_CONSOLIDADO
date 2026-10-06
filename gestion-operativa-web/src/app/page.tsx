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
        router.push('/inicio');
      } else {
        router.push('/iniciar-sesion');
      }
    }
  }, [usuario, cargando, router]);

  return (
    <div className="flex min-h-screen items-center justify-center">
      <div className="flex flex-col items-center gap-3">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-blue-600 border-t-transparent"></div>
        <p className="text-sm text-slate-500">Cargando sistema...</p>
      </div>
    </div>
  );
}
