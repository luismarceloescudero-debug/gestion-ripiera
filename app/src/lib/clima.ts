/**
 * Clima: MET Norway Locationforecast 2.0 (gratis, sin clave, CC BY 4.0).
 * Atribución: api.met.no · Límite: 20 req/s, cachear por Expires.
 * Coordenadas provisorias hasta que el dueño confirme cada planta.
 */

export const PLANTAS_COORDS: Record<string, { lat: number; lon: number }> = {
  default: { lat: -32.89, lon: -68.84 },
  mendoza: { lat: -32.89, lon: -68.84 },
  'san juan': { lat: -31.54, lon: -68.54 },
};

export type CondicionClima = 'despejado' | 'nublado' | 'lluvia' | 'viento' | 'tormenta' | 'niebla' | 'nieve';

export type DatoClimaActual = {
  temperatura: number;
  sensacion: number;
  condicion: CondicionClima;
  viento: number;   // km/h
  lluvia: number;   // mm/h
};

export type PronósticoHora = {
  hora: Date;
  temperatura: number;
  condicion: CondicionClima;
  lluvia: number;   // mm/h
  viento: number;   // km/h
};

/** MET Norway symbol_code (clearsky_day, rain, thunder, fog…) → condición local. */
export function mapearSimboloACondicion(simbolo: string): CondicionClima {
  const s = simbolo.toLowerCase();
  if (s.includes('thunder')) return 'tormenta';
  if (s.includes('fog')) return 'niebla';
  if (s.includes('snow') || s.includes('sleet')) return 'nieve';
  if (s.includes('rain') || s.includes('shower') || s.includes('drizzle')) return 'lluvia';
  if (s.includes('cloudy') || s.includes('overcast') || s.includes('partlycloudy')) return 'nublado';
  return 'despejado';
}

type MetEntry = {
  time: string;
  data: {
    instant: { details: { air_temperature: number; wind_speed: number } };
    next_1_hours?: { summary: { symbol_code: string }; details: { precipitation_amount: number } };
  };
};
type MetResponse = { properties: { timeseries: MetEntry[] } };

const USER_AGENT = 'GestionRipiera/1.0 github.com/luismarceloescudero-debug';

/** Trae el pronóstico de MET Norway para la ubicación dada. Lanza un error si falla la red. */
export async function obtenerClima(
  lat: number, lon: number,
): Promise<{ actual: DatoClimaActual; pronostico: PronósticoHora[] }> {
  const url = `https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=${lat.toFixed(4)}&lon=${lon.toFixed(4)}`;
  const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT } });
  if (!res.ok) throw new Error(`MET Norway ${res.status}`);
  const json: MetResponse = await res.json();
  return parsearRespuesta(json);
}

/** Convierte la respuesta cruda de MET Norway a nuestros tipos. Separado para poder testearla. */
export function parsearRespuesta(
  json: MetResponse,
): { actual: DatoClimaActual; pronostico: PronósticoHora[] } {
  const series = json.properties.timeseries;
  const ahora = Date.now();

  // Entrada más cercana a la hora actual (dentro de las primeras 6)
  let entradaActual = series[0];
  let minDiff = Infinity;
  for (const e of series.slice(0, 6)) {
    const diff = Math.abs(new Date(e.time).getTime() - ahora);
    if (diff < minDiff) { minDiff = diff; entradaActual = e; }
  }

  const d = entradaActual.data;
  const simbolo = d.next_1_hours?.summary.symbol_code ?? 'clearsky_day';
  const condicionBase = mapearSimboloACondicion(simbolo);
  const vientoMs = d.instant.details.wind_speed;
  // Viento fuerte sin lluvia → condición "viento"
  const condicion: CondicionClima =
    vientoMs > 10 && condicionBase === 'despejado' ? 'viento' : condicionBase;

  const actual: DatoClimaActual = {
    temperatura: Math.round(d.instant.details.air_temperature),
    sensacion: calcularSensacion(d.instant.details.air_temperature, vientoMs),
    condicion,
    viento: Math.round(vientoMs * 3.6),
    lluvia: d.next_1_hours?.details.precipitation_amount ?? 0,
  };

  const pronostico: PronósticoHora[] = series
    .slice(0, 24)
    .filter((e) => e.data.next_1_hours != null)
    .map((e) => ({
      hora: new Date(e.time),
      temperatura: Math.round(e.data.instant.details.air_temperature),
      condicion: mapearSimboloACondicion(e.data.next_1_hours!.summary.symbol_code),
      lluvia: e.data.next_1_hours!.details.precipitation_amount,
      viento: Math.round(e.data.instant.details.wind_speed * 3.6),
    }));

  return { actual, pronostico };
}

/** Sensación térmica (Steadman) para temperaturas < 10 °C con viento > 1,3 m/s. */
function calcularSensacion(tempC: number, vientoMs: number): number {
  if (tempC > 10 || vientoMs < 1.3) return Math.round(tempC);
  const v = Math.pow(vientoMs, 0.16);
  return Math.round(13.12 + 0.6215 * tempC - 11.37 * v + 0.3965 * tempC * v);
}
