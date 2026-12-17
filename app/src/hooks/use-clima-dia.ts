import { useEffect, useState } from 'react';

import { useClima } from '@/hooks/use-clima';
import { climaPasado, diaDeFila, fechaMendoza, obtenerHistorico, resumirPronosticoDia, unirHorasDelDia, type FilaClimaHora } from '@/lib/clima';
import { elegirEscenario, fuenteDelDia, type ClimaDia } from '@/lib/escenario';
import { hoy } from '@/lib/consultas';
import { consultas } from '@/lib/supabase';

const PREFIJO = { ahora: 'Ahora', pronostico: 'Pronóstico', historico: 'Así estuvo', 'sin-dato': '' } as const;

/**
 * Clima del día elegido (spec clima-del-dia-en-la-escena): hoy en tiempo real, adelante el pronóstico de MET Norway,
 * atrás lo que guardó la base (MET hora por hora) y, si falta, el histórico de NASA POWER. Devuelve también el escenario que dibuja la escena y el cartel que lo explica.
 */
export function useClimaDia(lat: number, lon: number, fecha: string, oscuro: boolean) {
  const clima = useClima(lat, lon);
  const fuente = fuenteDelDia(fecha, hoy());
  const [historico, setHistorico] = useState<{ clave: string; dia?: ClimaDia; listo: boolean }>({ clave: '', listo: false });
  const [guardadas, setGuardadas] = useState<{ fecha: string; filas: FilaClimaHora[] }>({ fecha: '', filas: [] });
  const clave = `${lat},${lon},${fecha}`;

  useEffect(() => {
    if (fuente !== 'historico') return;
    let vivo = true;
    const listo = (dia?: ClimaDia) => { if (vivo) setHistorico({ clave, dia, listo: true }); };
    // Primero lo guardado en la base; si no hay, NASA POWER. Un fallo de cualquiera no rompe nada.
    consultas.climaDiario(fecha).then((f) => (f ? diaDeFila(f) : undefined)).catch(() => undefined)
      .then(async (guardado) => {
        if (guardado) return listo(climaPasado(guardado, undefined));
        listo(climaPasado(undefined, await obtenerHistorico(lat, lon, fecha).catch(() => undefined)));
      });
    return () => { vivo = false; };
  }, [fuente, lat, lon, fecha, clave]);

  // Horas que la base guardó de ese día (hoy: las que ya pasaron; día pasado: todas). Sirven para el detalle por hora.
  useEffect(() => {
    if (fuente !== 'ahora' && fuente !== 'historico') return;
    let vivo = true;
    const desde = new Date(`${fecha}T00:00:00-03:00`).toISOString();
    const hasta = new Date(new Date(desde).getTime() + 86_400_000).toISOString();
    consultas.climaHoras(desde, hasta).then((filas) => { if (vivo) setGuardadas({ fecha, filas }); })
      .catch(() => { if (vivo) setGuardadas({ fecha, filas: [] }); });
    return () => { vivo = false; };
  }, [fuente, fecha]);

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

  // Detalle por hora de todo el día elegido (al tocar la escena).
  const filasGuardadas = guardadas.fecha === fecha ? guardadas.filas : [];
  const horasDetalle = unirHorasDelDia(filasGuardadas, fuente === 'sin-dato' ? [] : clima.extendido, fecha);

  return { ...clima, fuente, dia, escenario, etiqueta, horasDelDia, horasDetalle };
}
