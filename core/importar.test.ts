import { readFileSync } from "node:fs";
import { join } from "node:path";
import * as XLSX from "xlsx";
import { describe, expect, it } from "vitest";
import { MAX_BYTES, MAX_FILAS, parsearPlanilla } from "./importar";

/** Arma un .xlsx en memoria con las hojas dadas (cada una es una matriz de filas). */
function planilla(hojas: Record<string, unknown[][]>): Uint8Array {
  const wb = XLSX.utils.book_new();
  for (const [n, filas] of Object.entries(hojas)) XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(filas), n);
  return new Uint8Array(XLSX.write(wb, { type: "array", bookType: "xlsx" }) as ArrayBuffer);
}
const P = ["Nombre", "DNI", "Teléfono", "Cargo", "Etiquetas", "Invitar"];
const E = ["Interno", "Tipo", "Marca", "Modelo", "Dominio", "Año", "Etiquetas"];
const S = ["Tipo de equipo", "Servicio"];

describe("parsearPlanilla con la plantilla real", () => {
  it("la plantilla en blanco da 0 filas validas: los EJEMPLO se ignoran", () => {
    const r = parsearPlanilla(new Uint8Array(readFileSync(join(import.meta.dirname, "..", "docs", "plantillas", "plantilla-importacion.xlsx"))));
    expect(r.personal).toEqual([]);
    expect(r.equipos).toEqual([]);
    expect(r.servicios).toEqual([]);
    expect(r.errores).toEqual([]);
  });
});

describe("parsearPlanilla: Personal", () => {
  it("lee nombre, DNI (aunque venga como numero o con puntos), telefono, cargo, etiquetas e invitar", () => {
    const r = parsearPlanilla(planilla({ Personal: [P,
      ["Ana Test", 12345678, "+54 9 261 5550000", "CHOFER", "CONJUNTO A; ; TR18+BA15 ", "SI"],
      ["Beto Test", "12.345.679", "", "", "", "no"],
      ["Cora Test", "", "", "", "", ""],
    ] }));
    expect(r.errores).toEqual([]);
    expect(r.personal).toEqual([
      { fila: 2, nombre: "Ana Test", dni: "12345678", telefono: "+54 9 261 5550000", cargo: "CHOFER", etiquetas: ["CONJUNTO A", "TR18+BA15"], invitar: true },
      { fila: 3, nombre: "Beto Test", dni: "12345679", telefono: null, cargo: null, etiquetas: [], invitar: false },
      { fila: 4, nombre: "Cora Test", dni: null, telefono: null, cargo: null, etiquetas: [], invitar: false },
    ]);
  });

  it("informa con numero de fila: DNI o telefono invalido, invitar raro, sin nombre; ignora EJEMPLO y filas vacias", () => {
    const r = parsearPlanilla(planilla({ Personal: [P,
      ["EJEMPLO Ana", "12345678", "", "", "", "SI"],
      ["", "", "", "", "", ""],
      ["Dani Test", "123", "", "", "", ""],
      ["Eva Test", "", "abc", "", "", ""],
      ["Fede Test", "", "", "", "", "tal vez"],
      ["", "12345678", "", "", "", ""],
      ["Gabi Test", "", "", "", "", "si"],
    ] }));
    expect(r.personal.map((x) => x.nombre)).toEqual(["Gabi Test"]);
    expect(r.errores.map((e) => [e.hoja, e.fila])).toEqual([["Personal", 4], ["Personal", 5], ["Personal", 6], ["Personal", 7]]);
    expect(r.errores[0].motivo).toMatch(/DNI/);
    expect(r.errores[1].motivo).toMatch(/tel[eé]fono/i);
    expect(r.errores[2].motivo).toMatch(/invitar/i);
    expect(r.errores[3].motivo).toMatch(/nombre/i);
  });
});

describe("parsearPlanilla: Equipos y Servicios", () => {
  it("lee equipos (interno, tipo y dominio en mayusculas, anio numerico) y servicios", () => {
    const r = parsearPlanilla(planilla({
      Equipos: [E, ["tr 90", "camión", "Marca", "Modelo", "aa000aa", 2015, "CONJUNTO; X"], ["BA-90", "BATEA", "", "", "", "", ""]],
      Servicios: [S, ["CAMIÓN", "Cambio de correa"], ["EJEMPLO CAMIÓN", "x"]],
    }));
    expect(r.errores).toEqual([]);
    expect(r.equipos).toEqual([
      { fila: 2, interno: "TR 90", tipo: "CAMIÓN", marca: "Marca", modelo: "Modelo", dominio: "AA000AA", anio: 2015, etiquetas: ["CONJUNTO", "X"] },
      { fila: 3, interno: "BA-90", tipo: "BATEA", marca: null, modelo: null, dominio: null, anio: null, etiquetas: [] },
    ]);
    expect(r.servicios).toEqual([{ fila: 2, tipoEquipo: "CAMIÓN", servicio: "Cambio de correa" }]);
  });

  it("errores: equipo sin interno o tipo, anio fuera de rango, servicio incompleto", () => {
    const r = parsearPlanilla(planilla({
      Equipos: [E, ["", "BATEA", "", "", "", "", ""], ["TR-1", "", "", "", "", "", ""], ["TR-2", "CAMIÓN", "", "", "", 1800, ""]],
      Servicios: [S, ["CAMIÓN", ""], ["", "Frenos"]],
    }));
    expect(r.errores.map((e) => `${e.hoja}:${e.fila}`)).toEqual(["Equipos:2", "Equipos:3", "Equipos:4", "Servicios:2", "Servicios:3"]);
  });
});

describe("parsearPlanilla: limites y archivos invalidos", () => {
  it("mas de 500 filas en una hoja se rechaza entera con un error", () => {
    const filas = [P, ...Array.from({ length: MAX_FILAS + 1 }, (_, i) => [`Persona ${i}`, "", "", "", "", ""])];
    const r = parsearPlanilla(planilla({ Personal: filas }));
    expect(r.personal).toEqual([]);
    expect(r.errores[0].motivo).toMatch(/500/);
  });

  it("un archivo que no es una planilla da un error claro, sin romper", () => {
    const r = parsearPlanilla(new TextEncoder().encode("esto no es un excel"));
    expect(r.errores[0].motivo).toMatch(/planilla|excel|leer/i);
  });

  it("si faltan las hojas o las columnas avisa cual", () => {
    const r = parsearPlanilla(planilla({ Personal: [["Nombre", "DNI"], ["Ana", ""]] }));
    expect(r.errores.some((e) => /columna/i.test(e.motivo))).toBe(true);
    expect(parsearPlanilla(planilla({ Otra: [["x"]] })).errores[0].motivo).toMatch(/hojas/i);
  });
});

describe("parsearPlanilla: archivos hostiles", () => {
  it("un archivo mas grande que el maximo se rechaza sin leerlo", () => {
    const r = parsearPlanilla(new Uint8Array(MAX_BYTES + 1));
    expect(r.errores[0].motivo).toMatch(/grande/i);
  });
});
