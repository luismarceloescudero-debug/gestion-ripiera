import { describe, expect, it } from "vitest";
import {
  horasJornada, horasPorEstado, horometro, partirPorPausas, porHora, problemas, repartirPorHoras,
  type Pausa, type Tramo,
} from "./rendimiento";

// Un dia de prueba con la forma del parte del 15/12 (datos inventados).
const PAUSAS: Pausa[] = [
  { desde: "10:00", hasta: "10:15", tipo: "desayuno" },
  { desde: "13:00", hasta: "13:30", tipo: "almuerzo" },
];
const JORNADA = { desde: "07:00", hasta: "19:00" };
const t = (quien: string, desde: string, hasta: string, estado: Tramo["estado"] = "trabajando", lugar?: string): Tramo => ({ quien, desde, hasta, estado, ...(lugar ? { lugar } : {}) });
const total = (ts: Tramo[]) => Object.values(horasPorEstado(ts)).reduce((a, h) => a + h, 0);

describe("jornada", () => {
  it("12 h brutas son 11,25 h netas sin desayuno ni almuerzo", () => {
    expect(horasJornada(JORNADA, PAUSAS)).toEqual({ brutas: 12, pausas: 0.75, netas: 11.25 });
  });
  it("una pausa que se pisa con otra o que cae fuera del turno se cuenta una sola vez y solo adentro", () => {
    const r = horasJornada(JORNADA, [...PAUSAS, { desde: "13:15", hasta: "13:45", tipo: "almuerzo" }, { desde: "06:00", hasta: "07:30", tipo: "desayuno" }]);
    expect(r.pausas).toBe(1.5);
    expect(r.netas).toBe(10.5);
  });
  it("un turno que cruza la medianoche suma bien", () => {
    expect(horasJornada({ desde: "19:00", hasta: "07:00" }, []).brutas).toBe(12);
  });
});

describe("partir por pausas", () => {
  it("el tramo trabajando de un equipo pierde desayuno y almuerzo", () => {
    const r = partirPorPausas([t("MX-63", "07:30", "14:45", "trabajando", "buscar agua")], PAUSAS);
    expect(horasPorEstado(r)).toEqual({ trabajando: 6.5, descanso: 0.75 });
    expect(r.filter((x) => x.estado === "trabajando").every((x) => x.lugar === "buscar agua")).toBe(true);
  });
  it("si el equipo estaba roto en el almuerzo, queda rotura (no se descuenta dos veces)", () => {
    const vl09 = [t("VL-09", "07:00", "12:20", "trabajando", "desacopio"), t("VL-09", "12:20", "14:20", "rotura"), t("VL-09", "14:20", "18:30", "trabajando", "pozo")];
    const r = partirPorPausas(vl09, PAUSAS);
    expect(horasPorEstado(r)).toEqual({ trabajando: 9.25, rotura: 2, descanso: 0.25 });
  });
  it("no cambia el total de horas del equipo", () => {
    const ts = [t("EX-01", "07:00", "18:15"), t("CF-25", "08:00", "18:30"), t("CF-37", "07:00", "18:30")];
    expect(total(partirPorPausas(ts, PAUSAS))).toBe(total(ts));
  });
  it("da las horas netas del ejemplo del 15/12", () => {
    const netas = (q: string, d: string, h: string) => horasPorEstado(partirPorPausas([t(q, d, h)], PAUSAS)).trabajando;
    expect(netas("EX-01", "07:00", "18:15")).toBe(10.5);
    expect(netas("CF-25", "08:00", "18:30")).toBe(9.75);
    expect(netas("CF-37", "07:00", "18:30")).toBe(10.75);
    expect(netas("PA04", "07:20", "18:00")).toBeCloseTo(9.92, 2);
    expect(netas("TRIT-PA04", "07:20", "15:45")).toBeCloseTo(7.67, 2);
  });
});

describe("problemas (invariantes)", () => {
  it("un tramo que se pisa con otro del mismo equipo se avisa", () => {
    expect(problemas([t("VL-09", "07:00", "12:20"), t("VL-09", "12:00", "14:00", "rotura")], JORNADA)).toEqual([
      "VL-09: 12:00-14:00 se pisa con 07:00-12:20",
    ]);
  });
  it("equipos distintos a la misma hora no se pisan", () => {
    expect(problemas([t("VL-09", "07:00", "12:00"), t("VL-10", "07:00", "12:00")], JORNADA)).toEqual([]);
  });
  it("un tramo fuera de la jornada se avisa", () => {
    expect(problemas([t("EX-01", "06:30", "18:00")], JORNADA)).toEqual(["EX-01: 06:30-18:00 sale de la jornada (07:00-19:00)"]);
  });
  it("un tramo sin duracion se avisa", () => {
    expect(problemas([t("EX-01", "08:00", "08:00")], JORNADA)).toEqual(["EX-01: 08:00-08:00 no dura nada"]);
  });
  it("las horas netas de un equipo nunca superan la jornada neta", () => {
    const r = partirPorPausas([t("EX-01", "07:00", "19:00")], PAUSAS);
    expect(horasPorEstado(r).trabajando).toBeLessThanOrEqual(horasJornada(JORNADA, PAUSAS).netas);
  });
});

describe("rendimiento", () => {
  it("viajes por hora con dos decimales", () => {
    expect(porHora(53, 10.75)).toBe(4.93);
  });
  it("sin horas no hay rendimiento", () => {
    expect(porHora(10, 0)).toBeNull();
  });
  it("las paladas de la planta se reparten entre cargadoras por horas y conservan el total", () => {
    const r = repartirPorHoras(100, { "CF-25": 9.75, "CF-37": 10.75 });
    expect(r["CF-25"] + r["CF-37"]).toBeCloseTo(100, 9);
    expect(r["CF-37"]).toBeGreaterThan(r["CF-25"]);
  });
  it("sin horas de nadie no se reparte nada", () => {
    expect(repartirPorHoras(100, { "CF-25": 0 })).toEqual({ "CF-25": 0 });
  });
});

describe("horometro estimado", () => {
  const dias = [{ fecha: "2026-12-14", horas: 10 }, { fecha: "2026-12-15", horas: 10.5 }, { fecha: "2026-12-16", horas: 9 }];
  it("suma a la ultima lectura las horas netas de los dias posteriores", () => {
    expect(horometro({ fecha: "2026-12-14", horas: 5000 }, dias)).toEqual({ horas: 5019.5, estimado: true, conLectura: true });
  });
  it("sin lectura cuenta desde el primer tramo", () => {
    expect(horometro(null, dias)).toEqual({ horas: 29.5, estimado: true, conLectura: false });
  });
  it("con la lectura del ultimo dia no hay nada que estimar", () => {
    expect(horometro({ fecha: "2026-12-16", horas: 5100 }, dias)).toEqual({ horas: 5100, estimado: false, conLectura: true });
  });
});
