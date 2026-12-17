import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { cerrarTodas, nuevaDb } from "./helpers";

afterAll(cerrarTodas);

// Datos inventados. La migracion 0014 suma conjuntos tractor + acoplado con historia (desde/hasta) y la funcion cambiar_conjunto.
type Db = Awaited<ReturnType<typeof nuevaDb>>;
const filas = async <T>(db: Db, sql: string) => (await db.query<T>(sql)).rows;
const MIGRACION = readFileSync(join(import.meta.dirname, "..", "..", "supabase", "migrations", "0014_conjuntos.sql"), "utf8");

async function conEquipos() {
  const db = await nuevaDb();
  await db.exec("insert into equipos(interno, tipo, ejes) values ('TR-90','TRACTOR',2), ('TR-91','TRACTOR',3), ('BA-90','BATEA',3), ('BA-91','BATEA',3), ('ST-90','SEMI TANQUE',2)");
  return db;
}
const cambiar = (db: Db, tractor: string, acoplado: string, desde: string, chofer = "Chofer Ejemplo") =>
  db.query<{ r: string }>("select cambiar_conjunto($1, $2, $3, $4::date) as r", [tractor, acoplado, chofer, desde]);
const HISTORIA = `select t.interno as tractor, a.interno as acoplado, c.chofer, c.desde::text, c.hasta::text from conjuntos c
  join equipos t on t.id = c.tractor_id join equipos a on a.id = c.acoplado_id order by c.desde, t.interno`;

describe("conjuntos", () => {
  it("equipos tiene ejes y fecha de baja", async () => {
    const db = await conEquipos();
    await db.exec("update equipos set activo = false, baja_en = '2026-12-01' where interno = 'BA-91'");
    expect(await filas(db, "select interno, ejes, baja_en::text from equipos where interno in ('TR-90','BA-91') order by interno")).toEqual([
      { interno: "BA-91", ejes: 3, baja_en: "2026-12-01" }, { interno: "TR-90", ejes: 2, baja_en: null },
    ]);
  });

  it("cambiar un conjunto cierra el anterior con hasta y no borra nada", async () => {
    const db = await conEquipos();
    expect((await cambiar(db, "TR-90", "BA-90", "2026-12-01")).rows[0].r).toBe("cambiado");
    await cambiar(db, "TR-90", "BA-91", "2026-12-10", "Otro Chofer");
    expect(await filas(db, HISTORIA)).toEqual([
      { tractor: "TR-90", acoplado: "BA-90", chofer: "Chofer Ejemplo", desde: "2026-12-01", hasta: "2026-12-10" },
      { tractor: "TR-90", acoplado: "BA-91", chofer: "Otro Chofer", desde: "2026-12-10", hasta: null },
    ]);
  });

  it("si el acoplado estaba con otro tractor, ese conjunto se cierra (el otro tractor queda disponible)", async () => {
    const db = await conEquipos();
    await cambiar(db, "TR-90", "BA-90", "2026-12-01");
    await cambiar(db, "TR-91", "BA-90", "2026-12-05");
    expect(await filas(db, "select t.interno as tractor, c.hasta::text from conjuntos c join equipos t on t.id = c.tractor_id order by c.desde")).toEqual([
      { tractor: "TR-90", hasta: "2026-12-05" }, { tractor: "TR-91", hasta: null },
    ]);
  });

  it("cada cambio queda en cambios_admin, y repetir lo mismo no agrega nada", async () => {
    const db = await conEquipos();
    await cambiar(db, "TR-90", "ST-90", "2026-12-01");
    expect((await cambiar(db, "TR-90", "ST-90", "2026-12-02")).rows[0].r).toBe("sin cambios");
    expect(await filas(db, "select count(*)::int as n from conjuntos")).toEqual([{ n: 1 }]);
    const log = await filas<{ tabla: string; accion: string; despues: { tractor: string; acoplado: string } }>(db, "select tabla, accion, despues from cambios_admin where tabla = 'conjuntos'");
    expect(log).toHaveLength(1);
    expect(log[0]).toMatchObject({ tabla: "conjuntos", accion: "agregar", despues: { tractor: "TR-90", acoplado: "ST-90" } });
  });

  it("cerrar un conjunto anterior tambien queda anotado", async () => {
    const db = await conEquipos();
    await cambiar(db, "TR-90", "BA-90", "2026-12-01");
    await cambiar(db, "TR-90", "BA-91", "2026-12-10");
    expect(await filas(db, "select accion from cambios_admin where tabla = 'conjuntos' order by creada_en")).toEqual([
      { accion: "agregar" }, { accion: "editar" }, { accion: "agregar" },
    ]);
  });

  it("un equipo que no existe da error y no inventa nada", async () => {
    const db = await conEquipos();
    await expect(cambiar(db, "TR-99", "BA-90", "2026-12-01")).rejects.toThrow(/TR-99/);
    expect(await filas(db, "select count(*)::int as n from conjuntos")).toEqual([{ n: 0 }]);
  });

  it("imposible: dos conjuntos vigentes del mismo tractor, tractor igual al acoplado, hasta antes de desde", async () => {
    const db = await conEquipos();
    await cambiar(db, "TR-90", "BA-90", "2026-12-01");
    const ins = (t: string, a: string, extra = "") =>
      db.exec(`insert into conjuntos(tractor_id, acoplado_id, desde${extra ? ", hasta" : ""}) select t.id, a.id, '2026-12-03'${extra} from equipos t, equipos a where t.interno = '${t}' and a.interno = '${a}'`);
    await expect(ins("TR-90", "BA-91")).rejects.toThrow();
    await expect(ins("TR-91", "BA-90")).rejects.toThrow();
    await expect(ins("TR-91", "TR-91")).rejects.toThrow();
    await expect(ins("TR-91", "BA-91", ", '2026-12-01'")).rejects.toThrow();
  });

  it("aplicar la migracion otra vez no rompe ni borra", async () => {
    const db = await conEquipos();
    await cambiar(db, "TR-90", "BA-90", "2026-12-01");
    await db.exec(MIGRACION);
    expect(await filas(db, "select count(*)::int as n from conjuntos")).toEqual([{ n: 1 }]);
  });
});
