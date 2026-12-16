import { useEffect, useState } from 'react';

import { useClima } from '@/hooks/use-clima';
import { fechaMendoza, obtenerHistorico, resumirPronosticoDia } from '@/lib/clima';
import { elegirEscenario, fuenteDelDia, type ClimaDia } from '@/lib/escenario';
import { hoy } from '@/lib/consultas';

const PREFIJO = { ahora: 'Ahora', pronostico: 'Pronóstico', historico: 'Así estuvo', 'sin-dato': '' } as const;

/**
 * Clima del día elegido (spec clima-del-dia-en-la-escena): hoy en tiempo real, adelante el pronóstico de MET Norway,
 * atrás el histórico de NASA POWER. Devuelve también el escenario que dibuja la escena y el cartel que lo explica.
 */
export function useClimaDia(lat: number, lon: number, fecha: string, oscuro: boolean) {
  const clima = useClima(lat, lon);
  const fuente = fuenteDelDia(fecha, hoy());
  const [historico, setHistorico] = useState<{ clave: string; dia?: ClimaDia; listo: boolean }>({ clave: '', listo: false });
  const clave = `${lat},${lon},${fecha}`;

  useEffect(() => {
    if (fuente !== 'historico') return;
    let vivo = true;
    obtenerHistorico(lat, lon, fecha)
      .then((dia) => { if (vivo) setHistorico({ clave, dia, listo: true }); })
      .catch(() => { if (vivo) setHistorico({ clave, listo: true }); });
    return () => { vivo = false; };
  }, [fuente, lat, lon, fecha, clave]);

  const a = clima.actual;
  const dia: ClimaDia | undefined =
    fuente === 'ahora' ? (a && { condicion: a.condicion, tMin: a.temperatura, lluviaMm: a.lluvia, vientoMaxKmh: a.viento })
    : fuente === 'pronostico' ? resumirPronosticoDia(clima.extendido, fecha)
    : fuente === 'historico' && historico.clave === clave ? historico.dia
    : undefined;
  const cargandoDia = fuente === 'ahora' || fuente === 'pronostico' ? clima.cargando : fuente === 'historico' && historico.clave !== clave;

  // Hoy, la hora real de Mendoza; otro día, se dibuja a mediodía.
  const hora = fuente === 'ahora' ? (new Date().getUTCHours() + 21) % 24 : 12;
  const escenario = elegirEscenario(dia, hora, oscuro);
  const temps = fuente === 'ahora' && a ? ` ${a.temperatura}°`
    : dia?.tMax !== undefined ? ` ${dia.tMax}° / ${dia.tMin}°` : '';
  const etiqueta = cargandoDia ? 'Buscando el clima…'
    : !dia ? (fuente === 'historico' ? 'Sin dato del clima de este día todavía' : 'Sin dato del clima de este día')
    : `${PREFIJO[fuente]}: ${escenario.titulo.toLowerCase()}${temps}`;

  const horasDelDia = fuente === 'ahora' ? clima.pronostico
    : fuente === 'pronostico' ? clima.extendido.filter((p) => fechaMendoza(p.hora) === fecha) : [];

  return { ...clima, fuente, dia, escenario, etiqueta, horasDelDia };
}
