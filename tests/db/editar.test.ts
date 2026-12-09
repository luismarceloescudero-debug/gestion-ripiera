import { afterAll, describe, expect, it } from "vitest";
import { cerrarTodas, nuevaDb } from "./helpers";

afterAll(cerrarTodas);

describe("administradores y datos editables (migracion 0007)", () => {
  it("el DNI es unico: dos personas con el mismo se rechazan, varias sin DNI se aceptan", async () => {
    const db = await nuevaDb();
    await db.exec("insert into personas(nombre, dni) values ('Ana Test', '12345678')");
    await expect(db.query("insert into personas(nombre, dni) values ('Beto Test', '12345678')")).rejects.toThrow(/duplicate key|unique/i);
    await db.exec("insert into personas(nombre) values ('Cora Test'), ('Dani Test')");
    expect((await db.query<{ n: number }>("select count(*)::int n from personas")).rows[0].n).toBe(3);
  });

  it("una persona nueva no es administradora y esta activa", async () => {
    const db = await nuevaDb();
    await db.exec("insert into personas(nombre) values ('Ana Test')");
    expect((await db.query<{ es_admin: boolean; activa: boolean }>("select es_admin, activa from personas")).rows[0]).toEqual({ es_admin: false, activa: true });
  });

  it("un equipo nuevo esta activo", async () => {
    const db = await nuevaDb();
    await db.exec("insert into equipos(interno, tipo) values ('TR-90','CAMIÓN')");
    expect((await db.query<{ activo: boolean }>("select activo from equipos")).rows[0].activo).toBe(true);
  });

  it("el registro de cambios acepta las acciones validas y rechaza otras", async () => {
    const db = await nuevaDb();
    await db.exec("insert into cambios_admin(tabla, accion, antes, despues) values ('equipos','editar','{\"a\":1}'::jsonb,'{\"a\":2}'::jsonb)");
    await expect(db.query("insert into cambios_admin(tabla, accion) values ('equipos','explotar')")).rejects.toThrow(/violates check constraint/);
  });

  it("borrar a la persona no borra su historial de cambios", async () => {
    const db = await nuevaDb();
    await db.exec("insert into personas(nombre) values ('Ana Test')");
    const id = (await db.query<{ id: string }>("select id from personas")).rows[0].id;
    await db.query("insert into cambios_admin(persona_id, tabla, accion) values ($1,'equipos','agregar')", [id]);
    await db.query("delete from personas where id = $1", [id]);
    expect((await db.query<{ n: number; p: string | null }>("select count(*)::int n, max(persona_id::text) p from cambios_admin")).rows[0]).toEqual({ n: 1, p: null });
  });
});
