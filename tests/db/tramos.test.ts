import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { cerrarTodas, nuevaDb } from "./helpers";

afterAll(cerrarTodas);

// Datos inventados. Tramos horarios por equipo o planta (spec docs/specs/horas-reales.md).
const MIGRACION = readFileSync(join(import.meta.dirname, "..", "..", "supabase", "migrations", "0016_tramos.sql"), "utf8");

async function base() {
  const db = await nuevaDb();
  await db.exec("insert into equipos(interno, tipo) values ('VL-91', 'CAMIÓN VOLCADOR'), ('VL-92', 'CAMIÓN VOLCADOR')");
  return db;
}
const tramo = (quien: string, desde: string, hasta: string, estado = "trabajando") =>
  `insert into tramos(fecha, equipo_id, desde, hasta, estado) select '2026-04-14', id, '2026-04-14 ${desde}-03', '2026-04-14 ${hasta}-03', '${estado}' from equipos where interno = '${quien}'`;

describe("tramos", () => {
  it("guarda tramos seguidos del mismo equipo y de equipos distintos a la misma hora", async () => {
    const db = await base();
    await db.exec(tramo("VL-91", "07:00", "12:20"));
    await db.exec(tramo("VL-91", "12:20", "14:20", "rotura"));
    await db.exec(tramo("VL-92", "07:00", "12:20"));
    expect((await db.query<{ n: number }>("select count(*)::int as n from tramos")).rows[0].n).toBe(3);
  });

  it("rechaza un tramo que se pisa con otro del mismo equipo", async () => {
    const db = await base();
    await db.exec(tramo("VL-91", "07:00", "12:20"));
    await expect(db.exec(tramo("VL-91", "12:00", "13:00", "rotura"))).rejects.toThrow(/se pisa/);
  });

  it("rechaza un tramo que se pisa con otro de la misma planta", async () => {
    const db = await base();
    const planta = (d: string, h: string) => `insert into tramos(fecha, planta_id, desde, hasta, estado) select '2026-04-14', id, '2026-04-14 ${d}-03', '2026-04-14 ${h}-03', 'trabajando' from plantas where nombre = 'Dibacco PA07'`;
    await db.exec(planta("07:00", "10:00"));
    await expect(db.exec(planta("09:00", "11:00"))).rejects.toThrow(/se pisa/);
  });

  it("rechaza hasta <= desde, un estado que no existe y un tramo sin equipo ni planta", async () => {
    const db = await base();
    await expect(db.exec(tramo("VL-91", "10:00", "10:00"))).rejects.toThrow();
    await expect(db.exec(tramo("VL-91", "07:00", "08:00", "durmiendo"))).rejects.toThrow();
    await expect(db.exec("insert into tramos(fecha, desde, hasta, estado) values ('2026-04-14', '2026-04-14 07:00-03', '2026-04-14 08:00-03', 'trabajando')")).rejects.toThrow();
  });

  it("repetir la migracion no rompe ni borra nada", async () => {
    const db = await base();
    await db.exec(tramo("VL-91", "07:00", "08:00"));
    await db.exec(MIGRACION);
    expect((await db.query<{ n: number }>("select count(*)::int as n from tramos")).rows[0].n).toBe(1);
  });
});
