import { describe, expect, it } from "vitest";
import { filaDeMet } from "./met.ts";

// Datos inventados con la forma de MET Norway Locationforecast 2.0 (compact).
const entrada = (time: string, temp: number, viento: number, simbolo: string, lluvia: number) => ({
  time,
  data: { instant: { details: { air_temperature: temp, wind_speed: viento } }, next_1_hours: { summary: { symbol_code: simbolo }, details: { precipitation_amount: lluvia } } },
});

describe("filaDeMet", () => {
  const json = { properties: { timeseries: [
    entrada("2026-12-17T14:00:00Z", 28.4, 5, "clearsky_day", 0),
    entrada("2026-12-17T15:00:00Z", 29.1, 10, "rain", 1.2),
  ] } };

  it("toma la hora en curso: temperatura, lluvia de esa hora, viento en km/h y simbolo", () => {
    const f = filaDeMet(json, new Date("2026-12-17T14:20:00Z"));
    expect(f).toEqual({ hora: "2026-12-17T14:00:00.000Z", temperatura: 28.4, lluvia_mm: 0, viento_kmh: 18, simbolo: "clearsky_day" });
  });

  it("si la hora en curso es la siguiente, usa esa", () => {
    expect(filaDeMet(json, new Date("2026-12-17T15:40:00Z"))).toMatchObject({ hora: "2026-12-17T15:00:00.000Z", lluvia_mm: 1.2, viento_kmh: 36, simbolo: "rain" });
  });

  it("respuesta rota o sin horas cerca: sin fila (y no revienta)", () => {
    expect(filaDeMet({}, new Date())).toBeUndefined();
    expect(filaDeMet({ properties: { timeseries: [] } }, new Date())).toBeUndefined();
    expect(filaDeMet(json, new Date("2026-12-18T14:00:00Z"))).toBeUndefined();
  });
});
