import { describe, expect, it } from "vitest";
import { lineasConsumo, lineasViajesCamion, tramosPorEquipo } from "./tarjetas";

describe("lineasViajesCamion", () => {
  it("una línea por camión con sus destinos y el total", () => {
    const ruta = [
      { interno: "VL-09", origen: "pozo", destino: "destape", viajes: 25 }, { interno: "VL-09", origen: "pozo", destino: "zaranda", viajes: 35 },
      { interno: "VL-10", origen: "pozo", destino: "zaranda", viajes: 75 },
    ];
    expect(lineasViajesCamion(ruta)).toEqual(["VL-09: 25 a destape · 35 a zaranda (60 viajes)", "VL-10: 75 a zaranda (75 viajes)"]);
  });
  it("sin viajes no hay líneas", () => expect(lineasViajesCamion([])).toEqual([]));
});

describe("lineasConsumo", () => {
  it("gasoil con equipo o «equipo sin informar»", () => {
    expect(lineasConsumo([{ equipo: "CF-27", cantidad: 120 }, { equipo: null, cantidad: 200 }], "litros")).toEqual(["CF-27: 120 litros", "Equipo sin informar: 200 litros"]);
  });
  it("agua en viajes, singular y plural", () => {
    expect(lineasConsumo([{ equipo: "MX-63", cantidad: 1 }], "viajes")).toEqual(["MX-63: 1 viaje"]);
    expect(lineasConsumo([{ equipo: null, cantidad: 5 }], "viajes")).toEqual(["Equipo sin informar: 5 viajes"]);
  });
});

describe("tramosPorEquipo", () => {
  const t = (interno: string | null, desde: string, hasta: string, estado = "trabajando", lugar: string | null = null) =>
    ({ fecha: "2026-12-16", desde: `2026-12-16T${desde}:00-03:00`, hasta: `2026-12-16T${hasta}:00-03:00`, estado: estado as never, lugar, equipo: interno ? { interno, tipo: "X" } : null, planta: interno ? null : { nombre: "Dibacco PA07" } });
  it("agrupa por equipo, ordena por hora y da «07:30–12:00»", () => {
    const r = tramosPorEquipo([t("VL-10", "13:00", "17:00", "trabajando", "zaranda"), t("VL-09", "07:30", "12:00"), t("VL-10", "07:30", "12:00")]);
    expect(r.map((x) => x.quien)).toEqual(["VL-09", "VL-10"]);
    expect(r[1].tramos).toEqual([
      { desde: "2026-12-16T07:30:00-03:00", horario: "07:30–12:00", estado: "trabajando", lugar: null, horas: 4.5 }, { desde: "2026-12-16T13:00:00-03:00", horario: "13:00–17:00", estado: "trabajando", lugar: "zaranda", horas: 4 },
    ]);
  });
  it("filtra por equipos y usa el nombre de la planta si no hay equipo", () => {
    const todos = [t("VL-09", "07:30", "12:00"), t(null, "07:00", "19:00")];
    expect(tramosPorEquipo(todos, ["VL-09"]).map((x) => x.quien)).toEqual(["VL-09"]);
    expect(tramosPorEquipo(todos).map((x) => x.quien)).toEqual(["Dibacco PA07", "VL-09"]);
  });
});

import { quienEstabaA, resumenDeEquipo, rutaDeDestino } from "./tarjetas";
import type { VistaDia } from "./ripiera";

describe("recorrido enlazado: equipo, destino y hora", () => {
  const tr = (interno: string | null, desde: string, hasta: string, estado = "trabajando", lugar: string | null = null) =>
    ({ fecha: "2026-12-16", desde: `2026-12-16T${desde}:00-03:00`, hasta: `2026-12-16T${hasta}:00-03:00`, estado: estado as never, lugar, equipo: interno ? { interno, tipo: "X" } : null, planta: interno ? null : { nombre: "Dibacco PA07" } });
  const vista = {
    viajes_ruta: [
      { interno: "VL-09", origen: "pozo", destino: "zaranda", viajes: 35 }, { interno: "VL-09", origen: "pozo", destino: "destape", viajes: 25 },
      { interno: "VL-10", origen: "pozo", destino: "zaranda", viajes: 40 },
    ],
    gasoil_por_equipo: [{ equipo: "VL-09", litros: 90 }, { equipo: null, litros: 10 }], agua_por_equipo: [{ equipo: "MX-63", viajes: 5 }],
    paradas_equipo: [{ equipo: "VL-09", motivo: "rotura", horas: 2 }], roturas_abiertas: [{ equipo: "VL-09", estado: "en_reparacion", desde: "2026-12-15T08:00:00-03:00" }],
  } as unknown as VistaDia;
  const tramos = [tr("VL-09", "07:30", "12:00"), tr("VL-10", "07:30", "12:00", "descanso"), tr(null, "07:00", "19:00")];

  it("resumenDeEquipo junta todo lo del día de ese equipo", () => {
    const e = resumenDeEquipo(vista, tramos, "VL-09");
    expect(e.viajes.map((v) => [v.destino, v.viajes])).toEqual([["zaranda", 35], ["destape", 25]]);
    expect(e).toMatchObject({ gasoil: 90, agua: 0, paradas: [{ motivo: "rotura", horas: 2 }], rotura: { estado: "en_reparacion" } });
    expect(e.tramos).toHaveLength(1);
  });
  it("un equipo sin nada da todo vacío (no inventa)", () => {
    expect(resumenDeEquipo(vista, tramos, "XX-01")).toMatchObject({ viajes: [], gasoil: 0, agua: 0, paradas: [], rotura: null, tramos: [] });
  });
  it("rutaDeDestino: total y camiones que fueron ahí", () => {
    expect(rutaDeDestino(vista, "zaranda")).toEqual({ total: 75, filas: [{ interno: "VL-09", origen: "pozo", viajes: 35 }, { interno: "VL-10", origen: "pozo", viajes: 40 }] });
    expect(rutaDeDestino(vista, "nada")).toEqual({ total: 0, filas: [] });
  });
  it("quienEstabaA: quién hacía qué en ese instante (hasta exclusivo)", () => {
    const a = quienEstabaA(tramos, "2026-12-16T08:00:00-03:00");
    expect(a.map((x) => [x.quien, x.estado])).toEqual([["Dibacco PA07", "trabajando"], ["VL-09", "trabajando"], ["VL-10", "descanso"]]);
    expect(quienEstabaA(tramos, "2026-12-16T12:00:00-03:00").map((x) => x.quien)).toEqual(["Dibacco PA07"]);
  });
});

import { produccionDeMaterial, registrosDeEquipo } from "./tarjetas";

describe("recorrido de un producto y cargas de un equipo", () => {
  const prod = [
    { planta: "Dibacco PA04", material: "Arena Lavada", cantidad: 300, unidad: "tn", tn: 300 },
    { planta: "Dibacco PA07", material: "arena lavada", cantidad: 250, unidad: "tn", tn: 250 },
    { planta: "Dibacco PA07", material: "ripio 6/25", cantidad: 90, unidad: "m3", tn: null },
  ];
  it("produccionDeMaterial: junta por planta sin importar mayúsculas y da el total", () => {
    expect(produccionDeMaterial(prod, "arena lavada")).toEqual({
      total: 550, filas: [{ planta: "Dibacco PA04", cantidad: 300, unidad: "tn" }, { planta: "Dibacco PA07", cantidad: 250, unidad: "tn" }],
    });
  });
  it("material sin producción hoy: vacío, no inventa", () => expect(produccionDeMaterial(prod, "arena comun")).toEqual({ total: 0, filas: [] }));

  it("registrosDeEquipo: solo los del equipo, con texto legible", () => {
    const regs = [
      { interno: "VL-10", tipo: "combustible", cantidad: 120, servicio: null, km: null, horas: null },
      { interno: "VL-10", tipo: "lectura", cantidad: null, servicio: null, km: 85000, horas: null },
      { interno: "CF-27", tipo: "service", cantidad: null, servicio: "Frenos", km: null, horas: null },
    ];
    expect(registrosDeEquipo(regs, "VL-10")).toEqual(["⛽ 120 litros", "📏 85.000 km"]);
    expect(registrosDeEquipo(regs, "XX")).toEqual([]);
  });
});
