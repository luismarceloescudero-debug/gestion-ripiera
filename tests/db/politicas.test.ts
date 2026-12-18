import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { nuevaDb } from "./helpers";

/** Base con los roles de Supabase (anon / authenticated) y las politicas aplicadas. */
async function conPoliticas() {
  const db = await nuevaDb();
  // Los roles son del servidor (no del esquema): al reusar la base pueden existir ya.
  await db.exec("do $$ begin create role anon nologin; exception when duplicate_object then null; end $$; do $$ begin create role authenticated nologin; exception when duplicate_object then null; end $$;");
  await db.exec(readFileSync(join(import.meta.dirname, "..", "..", "supabase", "politicas.sql"), "utf8"));
  await db.exec("insert into equipos(interno, tipo) values ('BA-90','BATEA'); insert into personas(nombre, telefono) values ('Ana Test', '+54 9 261 000-0000');");
  return db;
}
const como = async (db: Awaited<ReturnType<typeof nuevaDb>>, rol: string, sql: string) => {
  await db.exec(`set role ${rol}`);
  try { return await db.query<{ n: number }>(sql); } finally { await db.exec("reset role"); }
};

describe("politicas de acceso", () => {
  it("sin sesion (anon) no se puede leer nada", async () => {
    const db = await conPoliticas();
    await expect(como(db, "anon", "select count(*)::int n from equipos")).rejects.toThrow(/permission denied/);
  });

  it("con sesion (authenticated) se pueden leer los equipos", async () => {
    const db = await conPoliticas();
    expect((await como(db, "authenticated", "select count(*)::int n from equipos")).rows[0].n).toBe(1);
  });

  it("los telefonos de las personas y las sesiones del bot no se pueden leer desde la app", async () => {
    const db = await conPoliticas();
    await expect(como(db, "authenticated", "select count(*)::int n from personas")).rejects.toThrow(/permission denied/);
    await expect(como(db, "authenticated", "select count(*)::int n from sesiones_bot")).rejects.toThrow(/permission denied/);
  });

  it("desde la app no se puede escribir, ni modificar ni borrar", async () => {
    const db = await conPoliticas();
    await expect(como(db, "authenticated", "insert into equipos(interno, tipo) values ('X','Y')")).rejects.toThrow(/permission denied/);
    await expect(como(db, "authenticated", "update equipos set tipo = 'Z'")).rejects.toThrow(/permission denied/);
    await expect(como(db, "authenticated", "delete from equipos")).rejects.toThrow(/permission denied/);
  });

  it("con sesion se puede pedir el resumen diario, sin sesion no", async () => {
    const db = await conPoliticas();
    const sql = "select resumen_diario(gen_random_uuid(), '2026-11-17') is not null as n";
    expect((await db.query<{ n: boolean }>("select 1 as n")).rows.length).toBe(1);
    await expect(como(db, "anon", sql)).rejects.toThrow(/permission denied/);
    await expect(como(db, "authenticated", sql)).resolves.toBeDefined();
  });
  it("las etiquetas se leen con sesion, no sin ella, y no se escriben desde la app", async () => {
    const db = await conPoliticas();
    await db.exec("insert into etiquetas(equipo_id, texto) select id, 'X' from equipos limit 1");
    await expect(como(db, "anon", "select count(*)::int n from etiquetas")).rejects.toThrow(/permission denied/);
    expect((await como(db, "authenticated", "select count(*)::int n from etiquetas")).rows[0].n).toBe(1);
    await expect(como(db, "authenticated", "delete from etiquetas")).rejects.toThrow(/permission denied/);
  });
  it("los viajes (movimientos) y los consumos se leen con sesion, no sin ella, y no se escriben desde la app", async () => {
    const db = await conPoliticas();
    await db.exec("insert into movimientos(fecha, origen, destino, cantidad, unidad) values ('2026-12-15', 'VL-90', 'zaranda', 3, 'viajes')");
    await expect(como(db, "anon", "select count(*)::int n from movimientos")).rejects.toThrow(/permission denied/);
    expect((await como(db, "authenticated", "select count(*)::int n from movimientos")).rows[0].n).toBe(1);
    expect((await como(db, "authenticated", "select count(*)::int n from consumos")).rows[0].n).toBe(0);
    await expect(como(db, "authenticated", "delete from movimientos")).rejects.toThrow(/permission denied/);
  });
  it("los conjuntos se leen con sesion, no sin ella, y no se escriben desde la app", async () => {
    const db = await conPoliticas();
    await expect(como(db, "anon", "select count(*)::int n from conjuntos")).rejects.toThrow(/permission denied/);
    expect((await como(db, "authenticated", "select count(*)::int n from conjuntos")).rows[0].n).toBe(0);
    await expect(como(db, "authenticated", "delete from conjuntos")).rejects.toThrow(/permission denied/);
    await expect(como(db, "authenticated", "select cambiar_conjunto('TR-1','BA-1',null,'2026-12-01')")).rejects.toThrow(/permission denied/);
  });
  it("las politicas se pueden aplicar dos veces sin error y siguen igual", async () => {
    const db = await conPoliticas();
    await db.exec(readFileSync(join(import.meta.dirname, "..", "..", "supabase", "politicas.sql"), "utf8"));
    expect((await como(db, "authenticated", "select count(*)::int n from equipos")).rows[0].n).toBe(1);
    await expect(como(db, "anon", "select count(*)::int n from equipos")).rejects.toThrow(/permission denied/);
  });
  it("la flota (tipos de service y registros) se lee con sesion, no sin ella, y no se escribe desde la app", async () => {
    const db = await conPoliticas();
    await db.exec("insert into registros_equipo(equipo_id, fecha, tipo, cantidad) select id, '2026-11-19', 'aceite', 5 from equipos limit 1");
    for (const t of ["tipos_service", "registros_equipo"]) {
      await expect(como(db, "anon", `select count(*)::int n from ${t}`)).rejects.toThrow(/permission denied/);
      await expect(como(db, "authenticated", `select count(*)::int n from ${t}`)).resolves.toBeDefined();
      await expect(como(db, "authenticated", `delete from ${t}`)).rejects.toThrow(/permission denied/);
    }
  });
  it("el registro de cambios (cambios_admin) no se puede leer ni escribir desde la app", async () => {
    const db = await conPoliticas();
    for (const rol of ["anon", "authenticated"]) {
      await expect(como(db, rol, "select count(*)::int n from cambios_admin")).rejects.toThrow(/permission denied/);
      await expect(como(db, rol, "delete from cambios_admin")).rejects.toThrow(/permission denied/);
    }
  });
});
