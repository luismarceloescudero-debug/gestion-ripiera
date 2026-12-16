import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { cerrarTodas, nuevaDb } from "./helpers";

afterAll(cerrarTodas);

// Datos inventados. La migracion 0012 saca Tecmaq y suma la trituradora de PA04 y los tres tornillos del lavado.
const MIGRACION = readFileSync(join(import.meta.dirname, "..", "..", "supabase", "migrations", "0012_estructura_ripiera.sql"), "utf8");
type Db = Awaited<ReturnType<typeof nuevaDb>>;
const filas = async <T>(db: Db, sql: string) => (await db.query<T>(sql)).rows;
const EQUIPOS = `select e.interno, e.tipo, e.marca, e.modelo, e.capacidad, p.nombre as planta from equipos e join plantas p on p.id = e.planta_id
  where e.interno in ('TRIT-PA04','TORN-1','TORN-2','TORN-3') order by e.interno`;
const ESPERADOS = [
  { interno: "TORN-1", tipo: "TORNILLO LAVADOR", marca: "a confirmar", modelo: "a confirmar", capacidad: "110 m3/turno", planta: "Lavado de arena" },
  { interno: "TORN-2", tipo: "TORNILLO LAVADOR", marca: "a confirmar", modelo: "a confirmar", capacidad: "110 m3/turno", planta: "Lavado de arena" },
  { interno: "TORN-3", tipo: "TORNILLO LAVADOR", marca: "a confirmar", modelo: "a confirmar", capacidad: "180 m3/turno", planta: "Lavado de arena" },
  { interno: "TRIT-PA04", tipo: "TRITURADORA", marca: "a confirmar", modelo: "a confirmar", capacidad: null, planta: "Dibacco PA04" },
];
const plantas = async (db: Db) => (await filas<{ nombre: string; activa: boolean }>(db, "select nombre, activa from plantas order by nombre"));

/** Como esta produccion hoy: Tecmaq existe y faltan los equipos nuevos. */
async function comoAntes(db: Db) {
  await db.exec(`insert into plantas(nombre) values ('Tecmaq'); delete from equipos where interno in ('TRIT-PA04','TORN-1','TORN-2','TORN-3');`);
}

describe("una base nueva", () => {
  it("trae las tres plantas de la Ripiera, sin Tecmaq, con la trituradora en PA04 y los tornillos en el lavado", async () => {
    const db = await nuevaDb();
    expect(await plantas(db)).toEqual([
      { nombre: "Dibacco PA04", activa: true }, { nombre: "Dibacco PA07", activa: true }, { nombre: "Lavado de arena", activa: true },
    ]);
    expect(await filas(db, EQUIPOS)).toEqual(ESPERADOS);
  });
});

describe("la base de producción", () => {
  it("borra Tecmaq si nada la usa y agrega los cuatro equipos", async () => {
    const db = await nuevaDb();
    await comoAntes(db);
    await db.exec(MIGRACION);
    expect((await plantas(db)).map((p) => p.nombre)).toEqual(["Dibacco PA04", "Dibacco PA07", "Lavado de arena"]);
    expect(await filas(db, EQUIPOS)).toEqual(ESPERADOS);
  });
  it("si Tecmaq tiene una jornada no se borra: queda inactiva y la jornada sigue", async () => {
    const db = await nuevaDb();
    await comoAntes(db);
    await db.exec("insert into jornadas(planta_id, fecha) select id, '2026-03-10' from plantas where nombre = 'Tecmaq'");
    await db.exec(MIGRACION);
    expect((await plantas(db)).find((p) => p.nombre === "Tecmaq")).toEqual({ nombre: "Tecmaq", activa: false });
    expect(await filas(db, "select 1 from jornadas")).toHaveLength(1);
  });
  it("repetirla no duplica ni pisa lo que ya se cargo a mano", async () => {
    const db = await nuevaDb();
    await comoAntes(db);
    await db.exec(MIGRACION);
    await db.exec("update equipos set marca = 'MARCA X' where interno = 'TORN-1'");
    await db.exec(MIGRACION);
    expect(await filas(db, "select 1 from equipos where interno like 'TORN-%'")).toHaveLength(3);
    expect((await filas<{ marca: string }>(db, "select marca from equipos where interno = 'TORN-1'"))[0].marca).toBe("MARCA X");
  });
});
