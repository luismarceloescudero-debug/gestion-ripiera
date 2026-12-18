import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { cerrarTodas, nuevaDb } from "./helpers";

afterAll(cerrarTodas);

// Datos inventados. Check list de equipos (plan docs/planes/2026-12-18-checklist-equipos.md, invariantes 1, 3 y 6).
const RAIZ = join(import.meta.dirname, "..", "..");
const MIGRACION = readFileSync(join(RAIZ, "supabase", "migrations", "0022_checklist.sql"), "utf8");
const H1 = "11111111-1111-4111-8111-111111111111";

async function base() {
  const db = await nuevaDb();
  await db.exec("do $$ begin create role anon nologin; exception when duplicate_object then null; end $$; do $$ begin create role authenticated nologin; exception when duplicate_object then null; end $$;");
  await db.exec(readFileSync(join(RAIZ, "supabase", "politicas.sql"), "utf8"));
  await db.exec("insert into equipos(interno, tipo) values ('VL-91', 'CAMIÓN VOLCADOR'); insert into personas(nombre) values ('Ana Test');");
  return db;
}
const hecho = (id = H1) =>
  `insert into checklist_hechos(id, equipo_id, persona_id, fecha, turno, hora, origen) select '${id}', e.id, p.id, '2026-12-18', 'dia', '2026-12-18 06:12-03', 'web' from equipos e, personas p where e.interno = 'VL-91'`;
const resp = (punto: string, estado: string, extra = "", cols = "") =>
  `insert into checklist_respuestas(hecho_id, punto, estado${cols ? ", " + cols : ""}) values ('${H1}', '${punto}', '${estado}'${extra ? ", " + extra : ""})`;
const como = async (db: Awaited<ReturnType<typeof base>>, rol: string, sql: string) => {
  await db.exec(`set role ${rol}`);
  try { return await db.query<{ n: number }>(sql); } finally { await db.exec("reset role"); }
};

describe("checklist: plantilla de puntos", () => {
  it("carga los puntos iniciales de cada tipo del plan", async () => {
    const db = await base();
    const r = await db.query<{ tipo: string; n: number }>("select tipo, count(*)::int n from checklist_puntos where activo group by tipo");
    const por = Object.fromEntries(r.rows.map((x) => [x.tipo, x.n]));
    expect(por).toMatchObject({ TR: 10, VL: 10, MX: 10, AG: 10, CM: 10, CH: 10, BA: 6, ST: 6, TO: 6, CF: 9, EX: 9, TP: 9, GE: 5, zaranda: 6, trituradora: 5, planta: 6 });
  });

  it("no repite un punto dentro de un tipo y repetir la migracion no duplica", async () => {
    const db = await base();
    await expect(db.exec("insert into checklist_puntos(tipo, punto, orden) values ('GE', 'Aceite', 99)")).rejects.toThrow();
    const antes = (await db.query<{ n: number }>("select count(*)::int n from checklist_puntos")).rows[0].n;
    await db.exec(MIGRACION);
    expect((await db.query<{ n: number }>("select count(*)::int n from checklist_puntos")).rows[0].n).toBe(antes);
  });
});

describe("checklist: respuestas", () => {
  it("invariante 1: un punto tiene una sola respuesta por check list", async () => {
    const db = await base();
    await db.exec(hecho());
    await db.exec(resp("Frenos", "bien"));
    await expect(db.exec(resp("Frenos", "falla", "'se pierde aire'", "nota"))).rejects.toThrow();
    await db.exec(resp("Luces", "bien")); // otro punto del mismo hecho sí
  });

  it("invariante 3: el mismo id de check list dos veces no duplica", async () => {
    const db = await base();
    await db.exec(hecho());
    await expect(db.exec(hecho())).rejects.toThrow();
    expect((await db.query<{ n: number }>("select count(*)::int n from checklist_hechos")).rows[0].n).toBe(1);
  });

  it("una falla pide nota o foto", async () => {
    const db = await base();
    await db.exec(hecho());
    await expect(db.exec(resp("Frenos", "falla"))).rejects.toThrow();
    await db.exec(resp("Frenos", "falla", "'pierde aire'", "nota"));
    await db.exec(resp("Luces", "falla", "'checklist-fotos/a.jpg'", "foto"));
  });

  it("una falla grave tiene que ser falla", async () => {
    const db = await base();
    await db.exec(hecho());
    await expect(db.exec(resp("Frenos", "bien", "true", "grave"))).rejects.toThrow();
    await db.exec(resp("Frenos", "falla", "true, 'sin frenos'", "grave, nota"));
  });

  it("rechaza un estado que no existe y un origen que no existe", async () => {
    const db = await base();
    await db.exec(hecho());
    await expect(db.exec(resp("Frenos", "regular"))).rejects.toThrow();
    await expect(db.exec(hecho("22222222-2222-4222-8222-222222222222").replace("'web'", "'fax'"))).rejects.toThrow();
  });
});

describe("checklist: vista del dia", () => {
  it("cuenta fallas y graves por check list", async () => {
    const db = await base();
    await db.exec(hecho());
    await db.exec(resp("Aceite motor", "bien"));
    await db.exec(resp("Frenos", "falla", "true, 'sin frenos'", "grave, nota"));
    await db.exec(resp("Luces", "falla", "false, 'una quemada'", "grave, nota"));
    const r = await db.query<{ interno: string; fallas: number; graves: number }>("select interno, fallas::int, graves::int from checklist_del_dia");
    expect(r.rows).toEqual([{ interno: "VL-91", fallas: 2, graves: 1 }]);
  });
});

describe("checklist: seguridad", () => {
  it("invariante 6: desde la app se lee pero no se escribe", async () => {
    const db = await base();
    await db.exec(hecho());
    for (const t of ["checklist_puntos", "checklist_hechos", "checklist_respuestas", "checklist_del_dia"])
      await como(db, "authenticated", `select count(*)::int n from ${t}`);
    const escrituras = [
      "insert into checklist_puntos(tipo, punto, orden) values ('GE', 'X', 1)",
      "update checklist_puntos set activo = false",
      `insert into checklist_respuestas(hecho_id, punto, estado) values ('${H1}', 'X', 'bien')`,
      "delete from checklist_hechos",
      "update checklist_hechos set horometro = 1",
    ];
    for (const s of escrituras) await expect(como(db, "authenticated", s)).rejects.toThrow(/permission denied/);
  });

  it("nadie lee los enlaces personales desde la app, y sin sesion no se lee nada", async () => {
    const db = await base();
    await db.exec("insert into checklist_enlaces(persona_id, codigo) select id, 'codigo-secreto-123' from personas");
    await expect(como(db, "authenticated", "select count(*)::int n from checklist_enlaces")).rejects.toThrow(/permission denied/);
    await expect(como(db, "authenticated", "insert into checklist_enlaces(persona_id, codigo) select id, 'otro-codigo-1234' from personas")).rejects.toThrow(/permission denied/);
    await expect(como(db, "anon", "select count(*)::int n from checklist_hechos")).rejects.toThrow(/permission denied/);
    await expect(db.exec("insert into checklist_enlaces(persona_id, codigo) select id, 'corto' from personas")).rejects.toThrow();
  });
});
