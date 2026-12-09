import { useColorScheme as useRNColorScheme } from 'react-native';
import { useModoTema } from './tema';

export { TemaProvider, useModoTema, type ModoTema } from './tema';

/** Versión web: usa la preferencia guardada o sigue al sistema. */
export function useColorScheme(): 'light' | 'dark' {
  const { modo } = useModoTema();
  const sistema = useRNColorScheme();
  if (modo === 'claro') return 'light';
  if (modo === 'oscuro') return 'dark';
  return sistema === 'dark' ? 'dark' : 'light';
}
