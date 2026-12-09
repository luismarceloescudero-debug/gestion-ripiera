import { afterAll, describe, expect, it } from "vitest";
import { cerrarTodas, nuevaDb } from "./helpers";

afterAll(cerrarTodas);

async function conDatos() {
  const db = await nuevaDb();
  await db.exec("insert into equipos(interno, tipo) values ('TR-90','CAMION'); insert into personas(nombre) values ('Ana Test');");
  const eq = (await db.query<{ id: string }>("select id from equipos limit 1")).rows[0].id;
  const pe = (await db.query<{ id: string }>("select id from personas limit 1")).rows[0].id;
  return { db, eq, pe };
}

describe("etiquetas de texto libre", () => {
  it("acepta una etiqueta puesta a un equipo", async () => {
    const { db, eq } = await conDatos();
    await db.query("insert into etiquetas(equipo_id, texto, grupo) values ($1, 'CONJUNTO HABITUAL 5 EJES 2+3', 'TR90+BA90')", [eq]);
    expect((await db.query<{ n: number }>("select count(*)::int n from etiquetas")).rows[0].n).toBe(1);
  });

  it("acepta una etiqueta puesta a una persona", async () => {
    const { db, pe } = await conDatos();
    await db.query("insert into etiquetas(persona_id, texto) values ($1, 'OPERARIO LNC E1')", [pe]);
    expect((await db.query<{ n: number }>("select count(*)::int n from etiquetas")).rows[0].n).toBe(1);
  });

  it("rechaza una etiqueta con equipo y persona a la vez", async () => {
    const { db, eq, pe } = await conDatos();
    await expect(db.query("insert into etiquetas(equipo_id, persona_id, texto) values ($1,$2,'X')", [eq, pe])).rejects.toThrow(/violates check constraint/);
  });

  it("rechaza una etiqueta sin destino", async () => {
    const { db } = await conDatos();
    await expect(db.query("insert into etiquetas(texto) values ('X')")).rejects.toThrow(/violates check constraint/);
  });

  it("rechaza texto vacio o solo espacios", async () => {
    const { db, eq } = await conDatos();
    await expect(db.query("insert into etiquetas(equipo_id, texto) values ($1,'   ')", [eq])).rejects.toThrow(/violates check constraint/);
    await expect(db.query("insert into etiquetas(equipo_id, texto) values ($1,'')", [eq])).rejects.toThrow(/violates check constraint/);
  });

  it("borrar el equipo borra sus etiquetas", async () => {
    const { db, eq } = await conDatos();
    await db.query("insert into etiquetas(equipo_id, texto) values ($1,'X')", [eq]);
    await db.query("delete from equipos where id = $1", [eq]);
    expect((await db.query<{ n: number }>("select count(*)::int n from etiquetas")).rows[0].n).toBe(0);
  });
});
