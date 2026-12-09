/**
 * Estado compartido del tema (Claro / Oscuro / Automático).
 * Vive aquí para que use-color-scheme.ts y use-color-scheme.web.ts lo importen sin duplicar.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';

export type ModoTema = 'claro' | 'oscuro' | 'auto';
type Valor = { modo: ModoTema; elegir: (m: ModoTema) => void };

const CLAVE = 'ripiera.tema';
const Ctx = createContext<Valor>({ modo: 'auto', elegir: () => {} });

export function TemaProvider({ children }: { children: React.ReactNode }) {
  const [modo, setModo] = useState<ModoTema>('auto');
  useEffect(() => {
    AsyncStorage.getItem(CLAVE)
      .then((v) => { if (v === 'claro' || v === 'oscuro' || v === 'auto') setModo(v); })
      .catch(() => {});
  }, []);
  const elegir = useCallback((m: ModoTema) => {
    setModo(m);
    AsyncStorage.setItem(CLAVE, m).catch(() => {});
  }, []);
  return React.createElement(Ctx.Provider, { value: { modo, elegir } }, children);
}

export function useModoTema() { return useContext(Ctx); }
