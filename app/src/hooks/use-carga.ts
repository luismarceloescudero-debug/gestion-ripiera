import { useEffect, useState } from 'react';

type Resultado<T> = { clave: string; datos?: T; error?: string };
type Estado<T> = { datos?: T; cargando: boolean; error?: string };

/**
 * Carga datos asincronos y expone { datos, cargando, error }. Se vuelve a cargar cuando cambian las dependencias.
 * Mientras llega la nueva respuesta se siguen mostrando los datos anteriores.
 */
export function useCarga<T>(cargar: () => Promise<T>, deps: unknown[]): Estado<T> {
  const clave = JSON.stringify(deps);
  const [resultado, setResultado] = useState<Resultado<T>>();

  useEffect(() => {
    let vivo = true;
    cargar()
      .then((datos) => vivo && setResultado({ clave, datos }))
      .catch((e: unknown) => vivo && setResultado({ clave, error: e instanceof Error ? e.message : String(e) }));
    return () => {
      vivo = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clave]);

  const actual = resultado?.clave === clave;
  return { datos: resultado?.datos, cargando: !actual, error: actual ? resultado?.error : undefined };
}
