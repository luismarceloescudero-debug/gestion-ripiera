// MET Norway Locationforecast 2.0 -> la fila de la hora en curso. Logica pura, probada con vitest (met.test.ts).
export type FilaHora = { hora: string; temperatura: number; lluvia_mm: number; viento_kmh: number; simbolo: string };

type Entrada = {
  time?: string;
  data?: {
    instant?: { details?: { air_temperature?: number; wind_speed?: number } };
    next_1_hours?: { summary?: { symbol_code?: string }; details?: { precipitation_amount?: number } };
  };
};

/** La hora en curso (la ultima entrada que ya empezo, de hace menos de 1 h). Respuesta rota o sin horas cerca: undefined. */
export function filaDeMet(json: unknown, ahora: Date): FilaHora | undefined {
  const series = (json as { properties?: { timeseries?: Entrada[] } } | null)?.properties?.timeseries;
  if (!Array.isArray(series)) return undefined;
  let mejor: Entrada | undefined;
  let dif = Infinity;
  for (const e of series.slice(0, 6)) {
    const d = ahora.getTime() - Date.parse(e.time ?? "");
    if (d >= 0 && d < dif) { dif = d; mejor = e; }
  }
  const t = mejor?.data?.instant?.details?.air_temperature;
  const v = mejor?.data?.instant?.details?.wind_speed;
  if (!mejor?.time || dif >= 3_600_000 || typeof t !== "number" || typeof v !== "number") return undefined;
  return {
    hora: new Date(mejor.time).toISOString(),
    temperatura: t,
    lluvia_mm: mejor.data?.next_1_hours?.details?.precipitation_amount ?? 0,
    viento_kmh: Math.round(v * 3.6),
    simbolo: mejor.data?.next_1_hours?.summary?.symbol_code ?? "",
  };
}
