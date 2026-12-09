import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { cerrarTodas, nuevaDb } from "./helpers";

afterAll(cerrarTodas);

describe("requerimientos y recetas de hormigon (migracion 0008)", () => {
  it("la receta nace vacia y el material es unico sin importar mayusculas ni espacios", async () => {
    const db = await nuevaDb();
    expect((await db.query<{ n: number }>("select count(*)::int n from recetas_hormigon")).rows[0].n).toBe(0);
    await db.exec("insert into recetas_hormigon(material, m3_por_m3) values ('Arena lavada', 0.5)");
    await expect(db.query("insert into recetas_hormigon(material, m3_por_m3) values ('  arena LAVADA ', 0.4)")).rejects.toThrow(/duplicate key|unique/i);
    await expect(db.query("insert into recetas_hormigon(material, m3_por_m3) values ('Granza', 0)")).rejects.toThrow(/violates check constraint/);
    await expect(db.query("insert into recetas_hormigon(material, m3_por_m3) values ('  ', 1)")).rejects.toThrow(/violates check constraint/);
    expect((await db.query<{ activo: boolean }>("select activo from recetas_hormigon")).rows[0].activo).toBe(true);
  });

  it("un requerimiento tiene m3 de hormigon o material con viajes; concepto valido; nada negativo", async () => {
    const db = await nuevaDb();
    await db.exec("insert into requerimientos(fecha_objetivo, planta_hormigon, m3_hormigon) values ('2026-11-20','Norte',300)");
    await db.exec("insert into requerimientos(fecha_objetivo, planta_hormigon, concepto, material, viajes) values ('2026-11-20','Norte','en_planta','Granza',5)");
    const mal = [
      "insert into requerimientos(fecha_objetivo, planta_hormigon) values ('2026-11-20','Norte')",
      "insert into requerimientos(fecha_objetivo, planta_hormigon, material) values ('2026-11-20','Norte','Granza')",
      "insert into requerimientos(fecha_objetivo, planta_hormigon, m3_hormigon) values ('2026-11-20','Norte',-1)",
      "insert into requerimientos(fecha_objetivo, planta_hormigon, material, viajes) values ('2026-11-20','Norte','Granza',-1)",
      "insert into requerimientos(fecha_objetivo, planta_hormigon, concepto, m3_hormigon) values ('2026-11-20','Norte','otro',10)",
      "insert into requerimientos(fecha_objetivo, planta_hormigon, concepto, m3_hormigon) values ('2026-11-20','Norte','en_planta',10)",
      "insert into requerimientos(fecha_objetivo, planta_hormigon, m3_hormigon) values ('2026-11-20','  ',10)",
    ];
    for (const sql of mal) await expect(db.query(sql), sql).rejects.toThrow(/violates check constraint|null value/);
    expect((await db.query<{ concepto: string }>("select concepto from requerimientos order by creada_en")).rows[0].concepto).toBe("requerido");
  });

  it("la tabla de requerimientos guarda quien informo y se conserva si la persona se borra", async () => {
    const db = await nuevaDb();
    const p = (await db.query<{ id: string }>("insert into personas(nombre) values ('Planta Test') returning id")).rows[0].id;
    await db.query("insert into requerimientos(fecha_objetivo, planta_hormigon, m3_hormigon, persona_id) values ('2026-11-20','Norte',50,$1)", [p]);
    await db.query("delete from personas where id = $1", [p]);
    expect((await db.query<{ persona_id: string | null }>("select persona_id from requerimientos")).rows[0].persona_id).toBeNull();
  });

  it("las dos tablas se leen con sesion, no sin ella, y no se escriben desde la app", async () => {
    const db = await nuevaDb();
    await db.exec("do $$ begin create role anon nologin; exception when duplicate_object then null; end $$; do $$ begin create role authenticated nologin; exception when duplicate_object then null; end $$;");
    await db.exec(readFileSync(join(import.meta.dirname, "..", "..", "supabase", "politicas.sql"), "utf8"));
    await db.exec("insert into requerimientos(fecha_objetivo, planta_hormigon, m3_hormigon) values ('2026-11-20','Norte',300); insert into recetas_hormigon(material, m3_por_m3) values ('Arena lavada', 0.5)");
    const como = async (rol: string, sql: string) => { await db.exec(`set role ${rol}`); try { return await db.query(sql); } finally { await db.exec("reset role"); } };
    for (const t of ["requerimientos", "recetas_hormigon"]) {
      await expect(como("anon", `select count(*)::int n from ${t}`)).rejects.toThrow(/permission denied/);
      await expect(como("authenticated", `select count(*)::int n from ${t}`)).resolves.toBeDefined();
      await expect(como("authenticated", `delete from ${t}`)).rejects.toThrow(/permission denied/);
    }
    // El texto original y quien informo no se leen desde la app.
    await expect(como("authenticated", "select texto_original from requerimientos")).rejects.toThrow(/permission denied/);
    await expect(como("authenticated", "select persona_id from requerimientos")).rejects.toThrow(/permission denied/);
    await expect(como("authenticated", "select fecha_objetivo, planta_hormigon, concepto, material, viajes, m3_hormigon, creada_en from requerimientos")).resolves.toBeDefined();
  });

  it("las invitaciones (codigos secretos) no se leen ni se escriben desde la app", async () => {
    const db = await nuevaDb();
    await db.exec("do $$ begin create role anon nologin; exception when duplicate_object then null; end $$; do $$ begin create role authenticated nologin; exception when duplicate_object then null; end $$;");
    await db.exec(readFileSync(join(import.meta.dirname, "..", "..", "supabase", "politicas.sql"), "utf8"));
    for (const rol of ["anon", "authenticated"]) {
      await db.exec(`set role ${rol}`);
      try { await expect(db.query("select codigo from invitaciones")).rejects.toThrow(/permission denied/); } finally { await db.exec("reset role"); }
    }
  });
});
