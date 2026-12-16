import { useEffect, useState } from 'react';
import { obtenerClima, type DatoClimaActual, type PronósticoHora } from '@/lib/clima';

type EstadoClima = {
  cargando: boolean;
  actual?: DatoClimaActual;
  pronostico: PronósticoHora[];
  extendido: PronósticoHora[];
  error?: string;
};

/** Pide el clima a MET Norway para las coordenadas dadas. Se recarga cada 30 minutos. */
export function useClima(lat: number, lon: number): EstadoClima {
  const [estado, setEstado] = useState<EstadoClima>({ cargando: true, pronostico: [], extendido: [] });

  useEffect(() => {
    let vivo = true;

    const pedir = () => {
      obtenerClima(lat, lon)
        .then(({ actual, pronostico, extendido }) => {
          if (vivo) setEstado({ cargando: false, actual, pronostico, extendido });
        })
        .catch((e: unknown) => {
          if (vivo) setEstado({ cargando: false, pronostico: [], extendido: [], error: e instanceof Error ? e.message : String(e) });
        });
    };

    pedir();
    const timer = setInterval(pedir, 30 * 60 * 1000);
    return () => { vivo = false; clearInterval(timer); };
  }, [lat, lon]);

  return estado;
}
