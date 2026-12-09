import { describe, expect, it } from "vitest";
import * as XLSX from "xlsx";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { nuevaDb } from "../tests/db/helpers";
import { importarEquipos, parsearEquipos } from "./importar-equipos";

const HOJA: unknown[][] = [
  [], ["EQUIPOS DE PRUEBA"],
  ["TIPO", "MARCA", "MODELO", "POTENCIA", "CAPACIDAD", "INTERNO", "DOMINIO", "AÑO"],
  ["BATEA", "MARCA-A", "MOD-1", null, "25 M3", "BA-90", "AAA111", 2010],
  ["CAMION", "MARCA-B", "MOD-2", "400 HP", null, "CA-91", "BBB222", 2015],
  ["GRUPO ELECTROGENO", "MARCA-C", "MOD-3", "100 KVA", null, "GE-92", null, null],
  [null, null, null, null, null, null, null, null],
];

function archivo(): string {
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(HOJA), "Hoja1");
  const ruta = join(mkdtempSync(join(tmpdir(), "rip-")), "equipos.xlsx");
  XLSX.writeFile(wb, ruta);
  return ruta;
}

describe("parsearEquipos", () => {
  it("encuentra el encabezado, lee 3 equipos y el de dominio vacio queda en null", () => {
    const filas = parsearEquipos(HOJA);
    expect(filas).toHaveLength(3);
    expect(filas[0]).toMatchObject({ interno: "BA-90", tipo: "BATEA", dominio: "AAA111", anio: 2010 });
    expect(filas[2]).toMatchObject({ interno: "GE-92", dominio: null, anio: null });
  });
});

describe("importarEquipos", () => {
  it("es idempotente: importar dos veces deja las mismas filas", async () => {
    const db = await nuevaDb();
    const ruta = archivo();
    const a = await importarEquipos(ruta, db);
    const b = await importarEquipos(ruta, db);
    expect(a.insertados).toBe(3);
    expect(b.insertados).toBe(3);
    const n = await db.query<{ n: number }>("select count(*)::int as n from equipos");
    expect(n.rows[0].n).toBe(3);
  });
});
