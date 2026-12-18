import { describe, expect, it } from "vitest";
import { armarChecklistDia } from "./checklist-vista";
import { satelites, tituloDe, type Ctx } from "./mapa";

const t = (interno: string | null, tipo: string, desde: string, hasta: string, estado = "trabajando", planta = "Dibacco PA04") =>
  ({ fecha: "2026-12-16", desde: `2026-12-16T${desde}:00-03:00`, hasta: `2026-12-16T${hasta}:00-03:00`, estado: estado as never, lugar: null, equipo: interno ? { interno, tipo } : null, planta: interno ? null : { nombre: planta } });
const ctx = (extra: Partial<Ctx> = {}): Ctx => ({
  r: { viajes_ruta: [{ interno: "VL-09", origen: "pozo", destino: "destape", viajes: 25 }, { interno: "VL-09", origen: "pozo", destino: "zaranda", viajes: 35 }, { interno: "VL-10", origen: "pozo", destino: "zaranda", viajes: 75 }],
    gasoil_por_equipo: [{ equipo: "VL-10", litros: 120 }, { equipo: null, litros: 100 }], agua_por_equipo: [], paradas_equipo: [{ equipo: "VL-09", motivo: "almuerzo", horas: 1 }], roturas_abiertas: [] } as never,
  tramos: [t(null, "", "07:00", "19:00"), t(null, "", "07:00", "19:00", "trabajando", "Dibacco PA07"), t("ZAR-1", "ZARANDA", "07:00", "12:00"), t("TRIT-PA04", "TRITURADORA", "07:00", "12:00"), t("VL-09", "CAMION", "07:30", "12:00"), t("CF-27", "CAMION", "08:00", "09:00")],
  regs: [{ interno: "VL-10", tipo: "combustible", cantidad: 120, servicio: null, km: null, horas: null }, { interno: "VL-09", tipo: "service", cantidad: null, servicio: "Frenos", km: null, horas: null }],
  prod: [{ planta: "Dibacco PA04", material: "arena lavada", cantidad: 300, unidad: "tn", tn: 300 }],
  ...extra,
});
const ids = (n: Parameters<typeof satelites>[0], c = ctx()) => satelites(n, c).map((s) => `${s.nodo.k}:${"q" in s.nodo ? s.nodo.q : ""}`);

describe("satelites", () => {
  it("producción: plantas, zarandas y trituradora de los horarios del día", () => {
    expect(ids({ k: "produccion" })).toEqual(expect.arrayContaining(["planta:Dibacco PA04", "planta:Dibacco PA07", "equipo:ZAR-1", "equipo:TRIT-PA04"]));
    expect(ids({ k: "produccion" })).not.toContain("equipo:VL-09");
  });
  it("producción sin horarios: ninguna", () => expect(satelites({ k: "produccion" }, ctx({ tramos: [] }))).toEqual([]));
  it("equipo: solo satélites con dato (VL-09 tiene viajes, paradas, service y hora; no combustible)", () => {
    const x = ids({ k: "equipo", q: "VL-09" });
    expect(x).toEqual(expect.arrayContaining(["viajes:VL-09", "paradas:VL-09", "mantenimiento:VL-09", "hora:"]));
    expect(x).not.toContain("combustible:VL-09");
  });
  it("equipo con gasoil: combustible con litros", () => {
    const s = satelites({ k: "equipo", q: "VL-10" }, ctx()).find((x) => x.nodo.k === "combustible");
    expect(s?.dato).toBe("120 litros");
  });
  it("planta: suma los materiales que produjo", () => expect(ids({ k: "planta", q: "Dibacco PA04" })).toContain("material:arena lavada"));
  it("surtidor: un equipo por cada uno que cargó, sin «sin informar»", () => expect(ids({ k: "combustible" })).toEqual(["equipo:VL-10"]));
  it("viajes sin equipo: los camiones; con equipo: sus destinos con cifra", () => {
    expect(ids({ k: "viajes" })).toEqual(expect.arrayContaining(["equipo:VL-09", "equipo:VL-10"]));
    expect(satelites({ k: "viajes", q: "VL-09" }, ctx()).map((s) => [s.nodo.k, s.dato])).toEqual([["destino", "25 viajes"], ["destino", "35 viajes"]]);
  });
  it("destino: los camiones que fueron", () => expect(ids({ k: "destino", q: "zaranda" })).toEqual(["equipo:VL-10", "equipo:VL-09"]));
  it("hora: quién estaba trabajando", () => expect(ids({ k: "hora", t: "2026-12-16T08:30:00-03:00" })).toEqual(expect.arrayContaining(["equipo:VL-09", "equipo:CF-27"])));
  it("nunca más de 8", () => {
    const muchos = Array.from({ length: 12 }, (_, i) => t(`EQ-${i}`, "ZARANDA", "07:00", "12:00"));
    expect(satelites({ k: "produccion" }, ctx({ tramos: muchos })).length).toBe(8);
  });
});

describe("satelites: check list", () => {
  const hecho = (interno: string, extra = {}) => ({ hecho_id: `h-${interno}`, interno, hora: "2026-12-18T09:12:00Z", quien: "Juan", fallas: 0, graves: 0, ...extra });
  const chk = (filas: ReturnType<typeof hecho>[], fallas: string[] = []) => armarChecklistDia(filas, fallas.map((p) => ({ hecho_id: filas[0].hecho_id, punto: p, estado: "falla", grave: false, nota: "n", foto: null })));
  const icono = (c: Ctx["checklist"], q = "VL-09") => satelites({ k: "equipo", q }, ctx({ checklist: c })).filter((s) => ["✅", "⚠️"].includes(s.icono) && s.etiqueta === "Check list");
  it("sin check list: no hay ícono (ni ✅)", () => { expect(icono(undefined)).toEqual([]); expect(icono(chk([hecho("CF-27")]))).toEqual([]); });
  it("todo bien: ✅ con la hora", () => expect(icono(chk([hecho("VL-09")])).map((s) => [s.icono, s.dato])).toEqual([["✅", "06:12"]]));
  it("con fallas: ⚠️", () => expect(icono(chk([hecho("VL-09", { fallas: 1 })], ["Frenos"])).map((s) => s.icono)).toEqual(["⚠️"]));
  it("el ícono abre el mantenimiento del equipo", () => expect(icono(chk([hecho("VL-09")]))[0].nodo).toEqual({ k: "mantenimiento", q: "VL-09" }));
  it("nunca más de 8, con el check list incluido", () => {
    const muchos = Array.from({ length: 12 }, (_, i) => t(`EQ-${i}`, "ZARANDA", "07:00", "12:00"));
    expect(satelites({ k: "produccion" }, ctx({ tramos: muchos, checklist: chk([hecho("EQ-0")]) })).length).toBeLessThanOrEqual(8);
    expect(satelites({ k: "equipo", q: "VL-09" }, ctx({ checklist: chk([hecho("VL-09")]) })).length).toBeLessThanOrEqual(8);
  });
});

describe("tituloDe", () => {
  it("títulos cortos para el camino", () => {
    expect(tituloDe({ k: "produccion" })).toBe("Producción del día");
    expect(tituloDe({ k: "combustible" })).toBe("Cargas de combustible");
    expect(tituloDe({ k: "viajes", q: "VL-09" })).toBe("Viajes de VL-09");
    expect(tituloDe({ k: "hora", t: "2026-12-16T08:30:00-03:00" })).toBe("A las 08:30");
  });
});
