import * as XLSX from "xlsx";
import { describe, expect, it } from "vitest";
import { parsearPlanilla } from "./importar";

/** Arma un .xlsx en memoria con las hojas dadas (cada una es una matriz de filas). Datos inventados. */
function planilla(hojas: Record<string, unknown[][]>): Uint8Array {
  const wb = XLSX.utils.book_new();
  for (const [n, filas] of Object.entries(hojas)) XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(filas), n);
  return new Uint8Array(XLSX.write(wb, { type: "array", bookType: "xlsx" }) as ArrayBuffer);
}

describe("parsearPlanilla flexible: telefonos y hojas extra", () => {
  it("acepta la columna 'Teléfono 1' y 'Teléfono 2' en vez de 'Teléfono'", () => {
    const P = ["Nombre", "DNI", "Teléfono 1", "Teléfono 2", "Cargo", "Etiquetas", "Invitar"];
    const r = parsearPlanilla(planilla({ Personal: [P, ["Cora Test", "11222333", "+54 9 261 555-1234", "", "CHOFER", "", "SI"]] }));
    expect(r.errores).toEqual([]);
    expect(r.personal).toHaveLength(1);
    expect(r.personal[0].telefono).toBe("+54 9 261 555-1234");
  });

  it("si el primer teléfono está vacío usa el segundo", () => {
    const P = ["Nombre", "DNI", "Teléfono 1", "Teléfono 2", "Cargo", "Etiquetas", "Invitar"];
    const r = parsearPlanilla(planilla({ Personal: [P, ["Cora Test", "", "", "+54 9 261 555-9999", "", "", ""]] }));
    expect(r.personal[0].telefono).toBe("+54 9 261 555-9999");
  });

  it("si hay un teléfono inválido en Teléfono 1 pero uno bueno en Teléfono 2, no da error", () => {
    const P = ["Nombre", "DNI", "Teléfono 1", "Teléfono 2", "Cargo", "Etiquetas", "Invitar"];
    const r = parsearPlanilla(planilla({ Personal: [P, ["Cora Test", "", "abc", "+54 9 261 555-9999", "", "", ""]] }));
    expect(r.errores).toEqual([]);
    expect(r.personal[0].telefono).toBe("+54 9 261 555-9999");
  });

  it("una hoja extra (Nómina ART, Contactos) se ignora sin error", () => {
    const r = parsearPlanilla(planilla({
      Personal: [["Nombre", "DNI", "Teléfono", "Cargo", "Etiquetas", "Invitar"], ["Cora Test", "", "", "", "", ""]],
      "Nómina ART": [["Nº", "C.U.I.L.", "Apellido y nombre"], [1, "20000000001", "PRUEBA JUAN"]],
      Contactos: [["First Name", "Phone 1 - Value"], ["Miguel", "+54 9 261 555-0101"]],
    }));
    expect(r.errores).toEqual([]);
    expect(r.personal).toHaveLength(1);
  });

  it("sin ninguna columna de teléfono sigue avisando cuál falta", () => {
    const r = parsearPlanilla(planilla({ Personal: [["Nombre", "DNI", "Cargo", "Etiquetas", "Invitar"], ["Cora Test", "", "", "", ""]] }));
    expect(r.errores.some((e) => /Teléfono/.test(e.motivo))).toBe(true);
  });
});
