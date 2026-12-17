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
      { horario: "07:30–12:00", estado: "trabajando", lugar: null, horas: 4.5 }, { horario: "13:00–17:00", estado: "trabajando", lugar: "zaranda", horas: 4 },
    ]);
  });
  it("filtra por equipos y usa el nombre de la planta si no hay equipo", () => {
    const todos = [t("VL-09", "07:30", "12:00"), t(null, "07:00", "19:00")];
    expect(tramosPorEquipo(todos, ["VL-09"]).map((x) => x.quien)).toEqual(["VL-09"]);
    expect(tramosPorEquipo(todos).map((x) => x.quien)).toEqual(["Dibacco PA07", "VL-09"]);
  });
});
