/**
 * Clima: MET Norway Locationforecast 2.0 (gratis, sin clave, CC BY 4.0).
 * Atribución: api.met.no · Límite: 20 req/s, cachear por Expires.
 * Coordenadas provisorias hasta que el dueño confirme cada planta.
 * Días pasados: NASA POWER (ver obtenerHistorico).
 */
import { condicionDiaria, type ClimaDia } from './escenario';


export const PLANTAS_COORDS: Record<string, { lat: number; lon: number }> = {
  // La Ripiera está en Luján de Cuyo (spec clima-del-dia-en-la-escena).
  default: { lat: -33.04, lon: -68.88 },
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
    next_6_hours?: { summary: { symbol_code: string }; details: { precipitation_amount: number } };
  };
};
type MetResponse = { properties: { timeseries: MetEntry[] } };

const USER_AGENT = 'GestionRipiera/1.0 github.com/luismarceloescudero-debug';

/** Trae el pronóstico de MET Norway para la ubicación dada. Lanza un error si falla la red. */
export async function obtenerClima(
  lat: number, lon: number,
): Promise<ClimaParseado> {
  const url = `https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=${lat.toFixed(4)}&lon=${lon.toFixed(4)}`;
  const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT } });
  if (!res.ok) throw new Error(`MET Norway ${res.status}`);
  const json: MetResponse = await res.json();
  return parsearRespuesta(json);
}

/** Convierte la respuesta cruda de MET Norway a nuestros tipos. Separado para poder testearla. */
type ClimaParseado = { actual: DatoClimaActual; pronostico: PronósticoHora[]; extendido: PronósticoHora[] };

export function parsearRespuesta(json: MetResponse): ClimaParseado {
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

  // Todos los días que trae MET (horas sueltas primero, después de a 6 h) para el pronóstico por día.
  const extendido: PronósticoHora[] = series.flatMap((e) => {
    const p = e.data.next_1_hours ?? e.data.next_6_hours;
    return p ? [{
      hora: new Date(e.time),
      temperatura: Math.round(e.data.instant.details.air_temperature),
      condicion: mapearSimboloACondicion(p.summary.symbol_code),
      lluvia: p.details.precipitation_amount,
      viento: Math.round(e.data.instant.details.wind_speed * 3.6),
    }] : [];
  });

  return { actual, pronostico, extendido };
}

/** Fecha AAAA-MM-DD en Mendoza (UTC-3, sin horario de verano). */
export const fechaMendoza = (d: Date) => new Date(d.getTime() - 3 * 3_600_000).toISOString().slice(0, 10);

/** Junta las horas del pronóstico de un día de Mendoza en un solo clima del día. */
export function resumirPronosticoDia(horas: PronósticoHora[], fecha: string): ClimaDia | undefined {
  const delDia = horas.filter((h) => fechaMendoza(h.hora) === fecha);
  if (delDia.length === 0) return undefined;
  const temps = delDia.map((h) => h.temperatura);
  const nubladas = delDia.filter((h) => h.condicion !== 'despejado' && h.condicion !== 'viento').length;
  const base = {
    tMax: Math.max(...temps),
    tMin: Math.min(...temps),
    lluviaMm: Math.round(delDia.reduce((s, h) => s + h.lluvia, 0) * 10) / 10,
    vientoMaxKmh: Math.max(...delDia.map((h) => h.viento)),
  };
  const tormenta = delDia.some((h) => h.condicion === 'tormenta');
  const niebla = delDia.filter((h) => h.condicion === 'niebla').length * 2 > delDia.length;
  const condicion = tormenta && base.lluviaMm >= 2 ? 'tormenta'
    : niebla ? 'niebla'
    : condicionDiaria({ ...base, cubierto: nubladas * 2 > delDia.length });
  return { ...base, condicion };
}

// ── histórico: NASA POWER Daily (sin clave; dato con 2-3 días de atraso; -999 = sin dato) ──

type PowerResponse = { properties: { parameter: Record<string, Record<string, number>> } };

/** Clima de un día pasado según NASA POWER. undefined si todavía no hay dato. */
export function parsearHistorico(json: PowerResponse, fecha: string): ClimaDia | undefined {
  const clave = fecha.replaceAll('-', '');
  const valor = (p: string) => {
    const v = json.properties.parameter[p]?.[clave];
    return v === undefined || v <= -999 ? undefined : v;
  };
  const tMax = valor('T2M_MAX'), tMin = valor('T2M_MIN'), lluvia = valor('PRECTOTCORR'), viento = valor('WS10M_MAX');
  if (tMax === undefined || tMin === undefined || lluvia === undefined || viento === undefined) return undefined;
  const kt = valor('ALLSKY_KT');
  const base = { tMax: Math.round(tMax), tMin: Math.round(tMin), lluviaMm: lluvia, vientoMaxKmh: Math.round(viento * 3.6) };
  return { ...base, condicion: condicionDiaria({ ...base, cubierto: kt !== undefined && kt < 0.35 }) };
}

/** Pide a NASA POWER el día pasado. Solo se manda latitud, longitud y fecha. */
export async function obtenerHistorico(lat: number, lon: number, fecha: string): Promise<ClimaDia | undefined> {
  const f = fecha.replaceAll('-', '');
  const url = 'https://power.larc.nasa.gov/api/temporal/daily/point?parameters=T2M_MAX,T2M_MIN,PRECTOTCORR,WS10M_MAX,ALLSKY_KT'
    + `&community=AG&latitude=${lat.toFixed(2)}&longitude=${lon.toFixed(2)}&start=${f}&end=${f}&format=JSON`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`NASA POWER ${res.status}`);
  return parsearHistorico(await res.json(), fecha);
}


// ── clima guardado por la base (migración 0019; spec sección 9) ──

/** Fila de `clima_diario` tal como llega de la base (los numeric pueden venir como texto). */
export type FilaClimaDia = {
  fecha: string; t_max: number | string; t_min: number | string; lluvia_mm: number | string;
  viento_max_kmh: number | string; nublado: boolean; horas: number; fuente: string;
};
/** Fila de `clima_horas`. */
export type FilaClimaHora = { hora: string; temperatura: number | string; lluvia_mm: number | string; viento_kmh: number | string; simbolo: string };

/** Clima de un día pasado según lo que guardó la base. */
export function diaDeFila(f: FilaClimaDia): ClimaDia {
  const base = { tMax: Math.round(Number(f.t_max)), tMin: Math.round(Number(f.t_min)), lluviaMm: Number(f.lluvia_mm), vientoMaxKmh: Math.round(Number(f.viento_max_kmh)) };
  return { ...base, condicion: condicionDiaria({ ...base, cubierto: f.nublado }) };
}

/** Día pasado: primero lo guardado en la base, después NASA POWER, si no hay ninguno «sin dato». */
export const climaPasado = (guardado: ClimaDia | undefined, nasa: ClimaDia | undefined): ClimaDia | undefined => guardado ?? nasa;

/** Una hora guardada, con la forma del pronóstico. */
export function horaDeFila(f: FilaClimaHora): PronósticoHora {
  return {
    hora: new Date(f.hora), temperatura: Math.round(Number(f.temperatura)), condicion: mapearSimboloACondicion(f.simbolo),
    lluvia: Number(f.lluvia_mm), viento: Math.round(Number(f.viento_kmh)),
  };
}

/** Horas de un día de Mendoza: las guardadas (ya pasaron) y el pronóstico (lo que falta), sin repetir hora y ordenadas. */
export function unirHorasDelDia(guardadas: FilaClimaHora[], pronostico: PronósticoHora[], fecha: string): PronósticoHora[] {
  const porHora = new Map<number, PronósticoHora>();
  for (const p of pronostico) porHora.set(p.hora.getTime(), p);
  for (const f of guardadas) { const h = horaDeFila(f); porHora.set(h.hora.getTime(), h); }
  return [...porHora.values()].filter((h) => fechaMendoza(h.hora) === fecha).sort((a, b) => a.hora.getTime() - b.hora.getTime());
}

/** Sensación térmica (Steadman) para temperaturas < 10 °C con viento > 1,3 m/s. */
function calcularSensacion(tempC: number, vientoMs: number): number {
  if (tempC > 10 || vientoMs < 1.3) return Math.round(tempC);
  const v = Math.pow(vientoMs, 0.16);
  return Math.round(13.12 + 0.6215 * tempC - 11.37 * v + 0.3965 * tempC * v);
}
