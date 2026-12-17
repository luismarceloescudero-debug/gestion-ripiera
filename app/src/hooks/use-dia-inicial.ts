import { useState } from 'react';

import { diaInicial, hoy } from '@/lib/consultas';
import { consultas } from '@/lib/supabase';
import { useCarga } from './use-carga';

/**
 * Dia que muestra una pantalla: el que elige la persona; mientras no elija, el ultimo con datos
 * (y no hoy, que a primera hora todavia no tiene nada cargado).
 */
export function useDiaInicial(): [string, (dia: string) => void] {
  const [elegido, setElegido] = useState<string>();
  const ultimo = useCarga(() => consultas.ultimoDia(), []);
  return [elegido ?? diaInicial(ultimo.datos, hoy()), setElegido];
}
