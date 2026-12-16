import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { cerrarTodas, nuevaDb } from "./helpers";

afterAll(cerrarTodas);

// Datos inventados. La migracion 0015 separa el camion (interno) del origen del viaje (dueño, 16/12: Pozo es origen).
const MIGRACION = readFileSync(join(import.meta.dirname, "..", "..", "supabase", "migrations", "0015_viajes_origen.sql"), "utf8");

describe("movimientos con camion aparte del origen", () => {
  it("una base nueva trae la columna interno", async () => {
    const db = await nuevaDb();
    await db.exec("insert into movimientos(fecha, interno, origen, destino, cantidad, unidad) values ('2026-04-14', 'VL-91', 'pozo', 'zaranda', 3, 'viajes')");
    expect((await db.query("select interno, origen from movimientos")).rows).toEqual([{ interno: "VL-91", origen: "pozo" }]);
  });

  it("los viajes viejos pasan el camion a interno con origen «sin dato»; Pozo como destino pasa a origen; repetirla no cambia nada", async () => {
    const db = await nuevaDb();
    await db.exec(`insert into movimientos(fecha, origen, destino, cantidad, unidad) values
      ('2026-04-14', 'VL-91', 'zaranda', 16, 'viajes'), ('2026-04-14', 'VL-92', 'pozo', 2, 'viajes'), ('2026-04-14', 'acopio', 'lavado', 5, 'm3')`);
    await db.exec("update movimientos set interno = null");
    await db.exec(MIGRACION);
    await db.exec(MIGRACION);
    const filas = (await db.query("select interno, origen, destino from movimientos order by cantidad")).rows;
    expect(filas).toEqual([
      { interno: "VL-92", origen: "pozo", destino: "sin dato" },
      { interno: null, origen: "acopio", destino: "lavado" },
      { interno: "VL-91", origen: "sin dato", destino: "zaranda" },
    ]);
  });
});
