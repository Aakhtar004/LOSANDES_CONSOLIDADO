'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';

type Tema = 'claro' | 'oscuro' | 'sistema';

interface ContextoTemaTipo {
  tema: Tema;
  temaEfectivo: 'claro' | 'oscuro';
  setTema: (tema: Tema) => void;
}

const ContextoTema = createContext<ContextoTemaTipo>({
  tema: 'sistema',
  temaEfectivo: 'claro',
  setTema: () => {},
});

export function ProveedorTema({ children }: { children: React.ReactNode }) {
  const [tema, setTemaState] = useState<Tema>('sistema');
  const [temaEfectivo, setTemaEfectivo] = useState<'claro' | 'oscuro'>('claro');

  useEffect(() => {
    const temaGuardado = (localStorage.getItem('tema_preferido') as Tema) || 'sistema';
    setTemaState(temaGuardado);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');

    const aplicar = () => {
      let oscuro = false;
      if (tema === 'sistema') {
        oscuro = mediaQuery.matches;
      } else {
        oscuro = tema === 'oscuro';
      }

      setTemaEfectivo(oscuro ? 'oscuro' : 'claro');
      if (oscuro) {
        root.classList.add('dark');
      } else {
        root.classList.remove('dark');
      }
    };

    aplicar();
    mediaQuery.addEventListener('change', aplicar);
    return () => mediaQuery.removeEventListener('change', aplicar);
  }, [tema]);

  const setTema = (nuevoTema: Tema) => {
    setTemaState(nuevoTema);
    localStorage.setItem('tema_preferido', nuevoTema);
  };

  return (
    <ContextoTema.Provider value={{ tema, temaEfectivo, setTema }}>
      {children}
    </ContextoTema.Provider>
  );
}

export function useTema() {
  return useContext(ContextoTema);
}
