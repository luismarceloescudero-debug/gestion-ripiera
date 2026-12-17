import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { cerrarTodas, nuevaDb } from "./helpers";

afterAll(cerrarTodas);

// Datos inventados. Spec: docs/specs/clima-del-dia-en-la-escena.md (seccion 9).
const POLITICAS = readFileSync(join(import.meta.dirname, "..", "..", "supabase", "politicas.sql"), "utf8");
type Db = Awaited<ReturnType<typeof nuevaDb>>;

/** Una hora del 2026-12-16 (hora de Mendoza, UTC-3). */
const hora = (h: number, t: number, lluvia = 0, viento = 10, simbolo = "clearsky_day") =>
  `insert into clima_horas(hora, temperatura, lluvia_mm, viento_kmh, simbolo) values ('2026-12-16 ${String(h).padStart(2, "0")}:00-03', ${t}, ${lluvia}, ${viento}, '${simbolo}')`;
async function conHoras(n: number, db?: Db) {
  const d = db ?? (await nuevaDb());
  for (let h = 0; h < n; h++) await d.exec(hora(h, 10 + h, h === 3 ? 2.5 : 0, 10 + h, h < 8 ? "cloudy" : "clearsky_day"));
  return d;
}
const resumen = (db: Db) => db.query<Record<string, string | number | boolean>>(
  "select fecha::text, t_max::float t_max, t_min::float t_min, lluvia_mm::float lluvia_mm, viento_max_kmh::float viento_max_kmh, nublado, horas, fuente from clima_diario");

describe("clima_diario", () => {
  it("resume el dia de Mendoza: maxima, minima, lluvia sumada, viento maximo y si estuvo nublado", async () => {
    const db = await conHoras(12);
    await db.exec("select resumir_clima_dia('2026-12-16')");
    const f = (await resumen(db)).rows;
    expect(f).toHaveLength(1);
    expect(f[0]).toMatchObject({ fecha: "2026-12-16", t_max: 21, t_min: 10, lluvia_mm: 2.5, viento_max_kmh: 21, nublado: true, horas: 12, fuente: "MET Norway" });
  });

  it("no guarda resumen con menos de 6 horas", async () => {
    const db = await conHoras(5);
    await db.exec("select resumir_clima_dia('2026-12-16')");
    expect((await resumen(db)).rows).toHaveLength(0);
  });

  it("las 22 h de Mendoza cuentan para el dia de Mendoza, no para el siguiente en UTC", async () => {
    const db = await nuevaDb();
    for (let h = 17; h < 23; h++) await db.exec(hora(h, 20));
    await db.exec("select resumir_clima_dia('2026-12-16')");
    expect((await resumen(db)).rows[0].horas).toBe(6);
    await db.exec("select resumir_clima_dia('2026-12-17')");
    expect((await resumen(db)).rows).toHaveLength(1);
  });

  it("resumir otra vez actualiza la misma fila y una hora guardada dos veces no se duplica", async () => {
    const db = await conHoras(8);
    await db.exec("select resumir_clima_dia('2026-12-16')");
    await db.exec("insert into clima_horas(hora, temperatura, lluvia_mm, viento_kmh, simbolo) values ('2026-12-16 08:00-03', 40, 0, 5, 'clearsky_day') on conflict (hora) do update set temperatura = excluded.temperatura");
    await db.exec(hora(9, 11) + " on conflict (hora) do nothing");
    await db.exec("select resumir_clima_dia('2026-12-16')");
    const f = (await resumen(db)).rows;
    expect(f).toHaveLength(1);
    expect(f[0]).toMatchObject({ t_max: 40, horas: 10 });
  });
});

describe("clima: permisos de la app", () => {
  async function conRoles() {
    const db = await conHoras(8);
    await db.exec("do $$ begin create role anon nologin; exception when duplicate_object then null; end $$; do $$ begin create role authenticated nologin; exception when duplicate_object then null; end $$;");
    await db.exec(POLITICAS);
    await db.exec("select resumir_clima_dia('2026-12-16')");
    return db;
  }
  const como = async (db: Db, rol: string, sql: string) => {
    await db.exec(`set role ${rol}`);
    try { return await db.query<{ n: number }>(sql); } finally { await db.exec("reset role"); }
  };

  it("la app (authenticated) lee clima_diario y clima_horas", async () => {
    const db = await conRoles();
    expect((await como(db, "authenticated", "select count(*)::int n from clima_diario")).rows[0].n).toBe(1);
    expect((await como(db, "authenticated", "select count(*)::int n from clima_horas")).rows[0].n).toBe(8);
  });

  it("la app no escribe ni modifica el clima, y sin sesion no lee", async () => {
    const db = await conRoles();
    await expect(como(db, "authenticated", "delete from clima_diario")).rejects.toThrow(/permission denied/);
    await expect(como(db, "authenticated", "update clima_horas set temperatura = 0")).rejects.toThrow(/permission denied/);
    await expect(como(db, "authenticated", "select resumir_clima_dia('2026-12-16')")).rejects.toThrow(/permission denied/);
    await expect(como(db, "anon", "select count(*)::int n from clima_diario")).rejects.toThrow(/permission denied/);
  });
});
