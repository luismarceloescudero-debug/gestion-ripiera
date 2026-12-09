import { PGlite } from "@electric-sql/pglite";
import { afterEach, describe, expect, it } from "vitest";
import { aplicarSql, type DbScript } from "./aplicar-sql";

const abiertas: PGlite[] = [];
afterEach(async () => { for (const d of abiertas.splice(0)) await d.close().catch(() => undefined); });
const nueva = () => { const d = new PGlite(); abiertas.push(d); return d as unknown as DbScript; };
const filas = async (db: DbScript, tabla: string) => (await db.query<{ n: number }>(`select count(*)::int n from ${tabla}`)).rows[0].n;

describe("aplicarSql", () => {
  const archivos = [
    { nombre: "0001_tabla.sql", sql: "create table x(a int);" },
    { nombre: "0002_fila.sql", sql: "insert into x values (1);" },
  ];

  it("aplica los archivos en orden y los anota", async () => {
    const db = nueva();
    const r = await aplicarSql(db, archivos);
    expect(r).toEqual({ aplicados: ["0001_tabla.sql", "0002_fila.sql"], omitidos: [] });
    expect(await filas(db, "x")).toBe(1);
  });

  it("correrlo de nuevo no repite nada (se puede ejecutar las veces que haga falta)", async () => {
    const db = nueva();
    await aplicarSql(db, archivos);
    const r = await aplicarSql(db, archivos);
    expect(r).toEqual({ aplicados: [], omitidos: ["0001_tabla.sql", "0002_fila.sql"] });
    expect(await filas(db, "x")).toBe(1);
  });

  it("un archivo marcado como siempre se vuelve a aplicar (las politicas de tablas nuevas)", async () => {
    const db = nueva();
    const cfg = [{ nombre: "0001_tabla.sql", sql: "create table x(a int);" }, { nombre: "politicas.sql", sql: "insert into x values (1);", siempre: true }];
    await aplicarSql(db, cfg);
    const r = await aplicarSql(db, cfg);
    expect(r).toEqual({ aplicados: ["politicas.sql"], omitidos: ["0001_tabla.sql"] });
    expect(await filas(db, "x")).toBe(2);
  });

  it("si un archivo falla, corta ahi y no lo anota como aplicado", async () => {
    const db = nueva();
    await expect(aplicarSql(db, [archivos[0], { nombre: "0002_rota.sql", sql: "esto no es sql;" }, { nombre: "0003.sql", sql: "select 1;" }])).rejects.toThrow();
    const hechos = await db.query<{ nombre: string }>("select nombre from _aplicadas order by nombre");
    expect(hechos.rows.map((x) => x.nombre)).toEqual(["0001_tabla.sql"]);
  });

  it("un archivo que falla a la mitad no deja cambios parciales", async () => {
    const db = nueva();
    await expect(aplicarSql(db, [{ nombre: "0001.sql", sql: "create table y(a int); insert into y values ('no es numero');" }])).rejects.toThrow();
    await expect(db.query("select * from y")).rejects.toThrow(/does not exist/);
  });
});
