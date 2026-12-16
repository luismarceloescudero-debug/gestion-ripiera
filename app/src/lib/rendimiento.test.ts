import { describe, expect, it } from "vitest";
import { armarRendimiento, type DatosRendimiento, type TramoDb } from "./rendimiento";

// Datos inventados con la forma del dia del parte (jornada 7-19, desayuno 10:00-10:15, almuerzo 13:00-13:30).
const F = "2026-04-14";
const iso = (h: string) => new Date(`${F}T${h}:00-03:00`).toISOString();
const eq = (interno: string, tipo: string) => ({ equipo: { interno, tipo }, planta: null });
const pl = (nombre: string) => ({ equipo: null, planta: { nombre } });
const tr = (quien: ReturnType<typeof eq> | ReturnType<typeof pl>, d: string, h: string, estado: TramoDb["estado"], lugar: string | null = null): TramoDb =>
  ({ fecha: F, desde: iso(d), hasta: iso(h), estado, lugar, ...quien });
const dia = (quien: ReturnType<typeof eq> | ReturnType<typeof pl>, d: string, h: string, lugar: string | null = null): TramoDb[] => [
  tr(quien, d, "10:00", "trabajando", lugar), tr(quien, "10:00", "10:15", "descanso", lugar), tr(quien, "10:15", "13:00", "trabajando", lugar),
  tr(quien, "13:00", "13:30", "descanso", lugar), tr(quien, "13:30", h, "trabajando", lugar),
];
const VL = eq("VL-91", "CAMIÓN VOLCADOR");
const CF1 = eq("CF-91", "PALA CARGADORA FRONTAL SOBRE RUEDAS");
const CF2 = eq("CF-92", "PALA CARGADORA FRONTAL SOBRE RUEDAS");
const PA = pl("Dibacco PA07");
const DATOS: DatosRendimiento = {
  tramos: [
    tr(PA, "07:00", "07:20", "mantenimiento", "revisión"), ...dia(PA, "07:20", "18:00"), tr(PA, "18:00", "19:00", "mantenimiento"),
    ...dia(VL, "07:00", "18:30", "pozo"), ...dia(CF1, "08:00", "18:30", "plantas"), ...dia(CF2, "07:00", "18:30", "plantas"),
  ],
  viajes: [{ interno: "VL-91", cantidad: 53 }, { interno: "VL-91", cantidad: 2 }, { interno: "VL-99", cantidad: 9 }],
  paladas: 410,
  tn: { "Dibacco PA07": 595 },
  historia: [{ interno: "VL-91", fecha: "2026-04-13", horas: 10 }, { interno: "VL-91", fecha: F, horas: 10.75 }],
  lecturas: [{ interno: "VL-91", fecha: "2026-04-12", horas: 8000 }],
};

describe("armarRendimiento", () => {
  const r = armarRendimiento(DATOS);
  const fila = (q: string) => r.filas.find((f) => f.quien === q)!;

  it("la jornada de la planta: 12 h brutas y 11,25 netas", () => {
    expect(r.jornadas).toEqual([{ planta: "Dibacco PA07", brutas: 12, netas: 11.25 }]);
  });

  it("horas reales por estado de cada equipo", () => {
    expect(fila("VL-91").horas).toMatchObject({ trabajando: 10.75, descanso: 0.75 });
    expect(fila("Dibacco PA07").horas).toMatchObject({ trabajando: 9.92, mantenimiento: 1.33 });
    expect(fila("VL-91").lugares).toEqual(["pozo"]);
  });

  it("volcador: viajes por hora neta", () => {
    expect(fila("VL-91").indicador).toEqual({ valor: 5.12, unidad: "viajes/h", detalle: "55 viajes" });
  });

  it("cargadoras: paladas repartidas por horas (estimado) y por hora", () => {
    const a = fila("CF-91").indicador!;
    const b = fila("CF-92").indicador!;
    expect(a.unidad).toBe("paladas/h (est.)");
    expect(a.valor).toBe(b.valor);
    expect(a.valor).toBe(19.9);
  });

  it("planta: tn por hora de produccion", () => {
    expect(fila("Dibacco PA07").indicador).toEqual({ valor: 60, unidad: "tn/h", detalle: "595 tn" });
  });

  it("horometro: ultima lectura mas las horas de los dias posteriores", () => {
    expect(fila("VL-91").horometro).toEqual({ horas: 8020.75, estimado: true, conLectura: true });
    expect(fila("CF-91").horometro).toEqual({ horas: 0, estimado: true, conLectura: false });
    expect(fila("Dibacco PA07").horometro).toBeNull();
  });

  it("las plantas van primero y los equipos por interno", () => {
    expect(r.filas.map((f) => f.quien)).toEqual(["Dibacco PA07", "CF-91", "CF-92", "VL-91"]);
  });

  it("un dia sin tramos no tiene filas ni jornadas", () => {
    expect(armarRendimiento({ ...DATOS, tramos: [] })).toEqual({ jornadas: [], filas: [] });
  });
});
