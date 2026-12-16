import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { cerrarTodas, nuevaDb } from "./helpers";

afterAll(cerrarTodas);

// Datos inventados. La migracion 0011 pasa la planta "Dibaco" (las dos zarandas juntas) a dos plantas.
const MIGRACION = readFileSync(join(import.meta.dirname, "..", "..", "supabase", "migrations", "0011_dibacco_dos_plantas.sql"), "utf8");
type Db = Awaited<ReturnType<typeof nuevaDb>>;
const filas = async <T>(db: Db, sql: string) => (await db.query<T>(sql)).rows;
const porPlanta = async (db: Db, sql: string) => Object.fromEntries((await filas<{ planta: string; v: string }>(db, sql)).map((x) => [x.planta, x.v]));
const DE_JORNADA = (col: string, tabla: string) =>
  `select p.nombre as planta, sum(${col})::text as v from ${tabla} t join jornadas j on j.id = t.jornada_id join plantas p on p.id = j.planta_id group by 1`;

const tnDia = async (db: Db, planta: string, fecha: string) =>
  Number((await filas<{ tn: string }>(db, `select (resumen_diario(id, '${fecha}') ->> 'tn_producidas') as tn from plantas where nombre = '${planta}'`))[0].tn);

/** Deja la base como estaba en produccion antes del cambio: una sola planta "Dibaco" con un dia cargado y la tn sin calcular. */
async function comoAntes(db: Db) {
  await db.exec(`
    delete from plantas where nombre = 'Dibacco PA04';
    update plantas set nombre = 'Dibaco' where nombre = 'Dibacco PA07';
    insert into jornadas(planta_id, fecha, turno, horas_jornada) select id, '2026-03-10', 'dia', 11 from plantas where nombre = 'Dibaco';
    insert into produccion(jornada_id, material_id, cantidad, unidad) select j.id, m.id, 11, 'paladas' from jornadas j, materiales m where m.nombre = 'arena lavada';
    insert into despachos(jornada_id, material_id, bateas, viajes) select j.id, m.id, 7, 5 from jornadas j, materiales m where m.nombre = 'ripio 6/25';
    insert into paradas(jornada_id, desde, hasta, motivo, nota) select id, '2026-03-10 10:00-03', '2026-03-10 11:00-03', 'rotura', 'test' from jornadas;
    insert into consumos(jornada_id, tipo, cantidad, unidad, nota) select id, 'gasoil', 80, 'litros', 'generador' from jornadas;
    insert into stock_diario(planta_id, fecha, material_id, m3) select p.id, '2026-03-10', m.id, 500 from plantas p, materiales m where p.nombre = 'Dibaco' and m.nombre = 'barro';
    update produccion set tn = null;
  `);
}

describe("una base nueva", () => {
  it("trae las dos plantas Dibacco y el material tierra de embanque", async () => {
    const db = await nuevaDb();
    expect((await filas<{ nombre: string }>(db, "select nombre from plantas order by nombre")).map((x) => x.nombre))
      .toEqual(["Dibacco PA04", "Dibacco PA07", "Lavado de arena"]);
    expect(await filas(db, "select 1 from materiales where nombre = 'tierra de embanque'")).toHaveLength(1);
  });

  it("las tn se calculan al sumar (resumen_diario): palada = 2 m3 x 1,55; m3 x 1,55; tn tal cual; las bateas no suman. La fila no guarda tn", async () => {
    const db = await nuevaDb();
    await db.exec(`
      insert into jornadas(planta_id, fecha) select id, '2026-03-11' from plantas where nombre = 'Lavado de arena';
      insert into produccion(jornada_id, material_id, cantidad, unidad, tn)
        select j.id, m.id, x.c, x.u, x.tn from jornadas j, materiales m,
        (values (10::numeric, 'paladas', null::numeric), (10, 'm3', null), (4, 'tn', 4), (4, 'bateas', null), (1, 'paladas', 9)) as x(c, u, tn)
        where m.nombre = 'barro';
    `);
    // 31 + 15,5 + 4 + 0 + 9 (la fila que ya trae su tn la conserva)
    expect(await tnDia(db, "Lavado de arena", "2026-03-11")).toBe(59.5);
    expect(await filas(db, "select 1 from produccion where tn is null and unidad = 'paladas'")).toHaveLength(1);
  });
});

describe("la base de producción con la planta Dibaco", () => {
  it("la pasa a Dibacco PA07 y PA04: reparte 50/50 producción y despachos, copia jornada, paradas y stock; el gasoil queda en PA07", async () => {
    const db = await nuevaDb();
    await comoAntes(db);
    const idAntes = (await filas<{ id: string }>(db, "select id from plantas where nombre = 'Dibaco'"))[0].id;
    await db.exec(MIGRACION);
    expect((await filas<{ id: string }>(db, "select id from plantas where nombre = 'Dibacco PA07'"))[0].id).toBe(idAntes);
    expect(await filas(db, "select 1 from plantas where nombre = 'Dibaco'")).toHaveLength(0);
    expect(await porPlanta(db, DE_JORNADA("cantidad", "produccion"))).toEqual({ "Dibacco PA07": "5.5", "Dibacco PA04": "5.5" });
    expect(await tnDia(db, "Dibacco PA07", "2026-03-10")).toBe(17.05);
    expect(await tnDia(db, "Dibacco PA04", "2026-03-10")).toBe(17.05);
    expect(await porPlanta(db, DE_JORNADA("bateas", "despachos"))).toEqual({ "Dibacco PA07": "3.5", "Dibacco PA04": "3.5" });
    expect(await porPlanta(db, DE_JORNADA("viajes", "despachos"))).toEqual({ "Dibacco PA07": "2", "Dibacco PA04": "3" });
    expect(await porPlanta(db, DE_JORNADA("1", "paradas"))).toEqual({ "Dibacco PA07": "1", "Dibacco PA04": "1" });
    expect(await porPlanta(db, DE_JORNADA("cantidad", "consumos"))).toEqual({ "Dibacco PA07": "80" });
    expect(await porPlanta(db, "select p.nombre as planta, horas_jornada::text as v from jornadas j join plantas p on p.id = j.planta_id"))
      .toEqual({ "Dibacco PA07": "11", "Dibacco PA04": "11" });
    expect(await porPlanta(db, "select p.nombre as planta, sum(m3)::text as v from stock_diario s join plantas p on p.id = s.planta_id group by 1"))
      .toEqual({ "Dibacco PA07": "500", "Dibacco PA04": "500" });
  });

  it("carga los equipos PA07 (DIBACCO DB900) y PA04 (DIBACCO DB600), cada uno en su planta", async () => {
    const db = await nuevaDb();
    await comoAntes(db);
    await db.exec(MIGRACION);
    expect(await filas(db, "select e.interno, e.marca, e.modelo, p.nombre as planta from equipos e join plantas p on p.id = e.planta_id order by interno")).toEqual([
      { interno: "PA04", marca: "DIBACCO", modelo: "DB600", planta: "Dibacco PA04" },
      { interno: "PA07", marca: "DIBACCO", modelo: "DB900", planta: "Dibacco PA07" },
    ]);
  });

  it("correrla otra vez no cambia nada", async () => {
    const db = await nuevaDb();
    await comoAntes(db);
    await db.exec(MIGRACION);
    await db.exec(MIGRACION);
    expect(await porPlanta(db, DE_JORNADA("cantidad", "produccion"))).toEqual({ "Dibacco PA07": "5.5", "Dibacco PA04": "5.5" });
    expect(await filas(db, "select 1 from jornadas")).toHaveLength(2);
  });
});

describe("el bot", () => {
  it("ofrece las mismas plantas que hay en la base", async () => {
    const { PLANTAS } = await import("../../core/checklist");
    const db = await nuevaDb();
    expect([...PLANTAS].sort()).toEqual((await filas<{ nombre: string }>(db, "select nombre from plantas")).map((x) => x.nombre).sort());
  });
});
