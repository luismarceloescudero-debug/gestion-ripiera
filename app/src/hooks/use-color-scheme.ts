import { useColorScheme as useRNColorScheme } from 'react-native';
import { useModoTema } from './tema';

export { TemaProvider, useModoTema, type ModoTema } from './tema';

/** Devuelve 'light' o 'dark' teniendo en cuenta la preferencia guardada y el sistema. */
export function useColorScheme(): 'light' | 'dark' {
  const { modo } = useModoTema();
  const sistema = useRNColorScheme();
  if (modo === 'claro') return 'light';
  if (modo === 'oscuro') return 'dark';
  return sistema === 'dark' ? 'dark' : 'light';
}
