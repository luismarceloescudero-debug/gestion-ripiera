import { useEffect, useState } from 'react';
import { obtenerClima, type DatoClimaActual, type PronósticoHora } from '@/lib/clima';

type EstadoClima = {
  cargando: boolean;
  actual?: DatoClimaActual;
  pronostico: PronósticoHora[];
  error?: string;
};

/** Pide el clima a MET Norway para las coordenadas dadas. Se recarga cada 30 minutos. */
export function useClima(lat: number, lon: number): EstadoClima {
  const [estado, setEstado] = useState<EstadoClima>({ cargando: true, pronostico: [] });

  useEffect(() => {
    let vivo = true;

    const pedir = () => {
      obtenerClima(lat, lon)
        .then(({ actual, pronostico }) => {
          if (vivo) setEstado({ cargando: false, actual, pronostico });
        })
        .catch((e: unknown) => {
          if (vivo) setEstado({ cargando: false, pronostico: [], error: e instanceof Error ? e.message : String(e) });
        });
    };

    pedir();
    const timer = setInterval(pedir, 30 * 60 * 1000);
    return () => { vivo = false; clearInterval(timer); };
  }, [lat, lon]);

  return estado;
}
