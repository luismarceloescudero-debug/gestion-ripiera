import { afterAll, describe, expect, it } from "vitest";
import { cerrarTodas, nuevaDb } from "../../../tests/db/helpers";
import { asignarAdmin, buscarPersona, esAdmin, registrarCambio } from "./admin";

afterAll(cerrarTodas);

// Personas inventadas: Ana (telegram 111, DNI 12345678), Beto (telegram 222), Cora Perez y Cora Gomez (sin telegram).
async function armar() {
  const db = await nuevaDb();
  await db.exec(`insert into personas(nombre, dni, telegram_id) values ('Ana Test', '12345678', 111);
    insert into personas(nombre, telegram_id) values ('Beto Test', 222);
    insert into personas(nombre) values ('Cora Perez'), ('Cora Gomez');`);
  const id = async (n: string) => (await db.query<{ id: string }>("select id from personas where nombre = $1", [n])).rows[0].id;
  return { db, ana: await id("Ana Test"), beto: await id("Beto Test") };
}
const dueno = 999;

describe("esAdmin", () => {
  it("el dueno (adminChatId) es administrador", async () => {
    const { db } = await armar();
    await db.exec("update personas set telegram_id = 999 where nombre = 'Beto Test'");
    const beto = (await db.query<{ id: string }>("select id from personas where nombre = 'Beto Test'")).rows[0].id;
    expect(await esAdmin(db, { personaId: beto, chatId: 5, adminChatId: dueno })).toBe(true);
  });
  it("una persona marcada es_admin es administradora", async () => {
    const { db, ana } = await armar();
    await db.exec("update personas set es_admin = true where nombre = 'Ana Test'");
    expect(await esAdmin(db, { personaId: ana, chatId: 5, adminChatId: dueno })).toBe(true);
  });
  it("una persona comun no es administradora", async () => {
    const { db, beto } = await armar();
    expect(await esAdmin(db, { personaId: beto, chatId: 5, adminChatId: dueno })).toBe(false);
  });
  it("el administrador del grupo de Telegram es administrador, solo en un grupo (chat negativo)", async () => {
    const { db, beto } = await armar();
    const llamadas: number[] = [];
    const esAdminDelGrupo = async (_c: number, u: number) => { llamadas.push(u); return true; };
    expect(await esAdmin(db, { personaId: beto, chatId: -100, grupoChatId: -100, adminChatId: dueno, esAdminDelGrupo })).toBe(true);
    expect(llamadas).toEqual([222]);
    expect(await esAdmin(db, { personaId: beto, chatId: 222, adminChatId: dueno, esAdminDelGrupo })).toBe(false);
    expect(llamadas).toEqual([222]);
  });
  it("si Telegram falla o dice que no, se niega", async () => {
    const { db, beto } = await armar();
    expect(await esAdmin(db, { personaId: beto, chatId: -100, grupoChatId: -100, adminChatId: dueno, esAdminDelGrupo: async () => { throw new Error("sin red"); } })).toBe(false);
    expect(await esAdmin(db, { personaId: beto, chatId: -100, grupoChatId: -100, adminChatId: dueno, esAdminDelGrupo: async () => false })).toBe(false);
  });
  it("una persona que no existe no es administradora", async () => {
    const { db } = await armar();
    expect(await esAdmin(db, { personaId: "00000000-0000-0000-0000-000000000000", chatId: 5, adminChatId: dueno })).toBe(false);
  });
  it("solo cuenta el grupo configurado: otro grupo o sin grupo configurado no da permiso", async () => {
    const { db, beto } = await armar();
    const siempre = async () => true;
    expect(await esAdmin(db, { personaId: beto, chatId: -200, grupoChatId: -100, adminChatId: dueno, esAdminDelGrupo: siempre })).toBe(false);
    expect(await esAdmin(db, { personaId: beto, chatId: -100, adminChatId: dueno, esAdminDelGrupo: siempre })).toBe(false);
  });
});

describe("registrarCambio", () => {
  it("guarda quien, que y el antes y despues", async () => {
    const { db, ana } = await armar();
    await registrarCambio(db, { personaId: ana, tabla: "equipos", registro: "TR-90", accion: "editar", antes: { anio: 2008 }, despues: { anio: 2009 } });
    const f = (await db.query<{ tabla: string; accion: string; antes: { anio: number }; despues: { anio: number } }>("select tabla, accion, antes, despues from cambios_admin")).rows[0];
    expect(f).toEqual({ tabla: "equipos", accion: "editar", antes: { anio: 2008 }, despues: { anio: 2009 } });
  });
});

describe("buscarPersona", () => {
  it("por DNI con puntos", async () => {
    const { db } = await armar();
    expect((await buscarPersona(db, "12.345.678")).map((p) => p.nombre)).toEqual(["Ana Test"]);
  });
  it("por nombre sin tildes ni mayusculas", async () => {
    const { db } = await armar();
    expect((await buscarPersona(db, "BETO test")).map((p) => p.nombre)).toEqual(["Beto Test"]);
  });
  it("por parte del nombre devuelve todas las que coinciden", async () => {
    const { db } = await armar();
    expect((await buscarPersona(db, "cora")).map((p) => p.nombre).sort()).toEqual(["Cora Gomez", "Cora Perez"]);
  });
  it("no encuentra a quien no esta", async () => {
    const { db } = await armar();
    expect(await buscarPersona(db, "Nadie")).toEqual([]);
  });
});

describe("asignarAdmin", () => {
  it("por DNI la hace administradora y lo registra", async () => {
    const { db, beto } = await armar();
    const r = await asignarAdmin(db, beto, "12345678", true);
    expect(r).toContain("Ana Test");
    expect((await db.query<{ es_admin: boolean }>("select es_admin from personas where nombre = 'Ana Test'")).rows[0].es_admin).toBe(true);
    expect((await db.query<{ accion: string }>("select accion from cambios_admin")).rows).toEqual([{ accion: "asignar_admin" }]);
  });
  it("quitar la deja sin permisos y lo registra", async () => {
    const { db, beto } = await armar();
    await asignarAdmin(db, beto, "12345678", true);
    await asignarAdmin(db, beto, "Ana Test", false);
    expect((await db.query<{ es_admin: boolean }>("select es_admin from personas where nombre = 'Ana Test'")).rows[0].es_admin).toBe(false);
    expect((await db.query<{ accion: string }>("select accion from cambios_admin order by creada_en")).rows.map((x) => x.accion)).toEqual(["asignar_admin", "quitar_admin"]);
  });
  it("un nombre que coincide con dos personas pide aclarar y no asigna a ninguna", async () => {
    const { db, beto } = await armar();
    const r = await asignarAdmin(db, beto, "Cora", true);
    expect(r).toMatch(/varias/i);
    expect(r).toContain("Cora Perez");
    expect((await db.query<{ n: number }>("select count(*)::int n from personas where es_admin")).rows[0].n).toBe(0);
  });
  it("alguien que no existe", async () => {
    const { db, beto } = await armar();
    expect(await asignarAdmin(db, beto, "Nadie", true)).toMatch(/no encontr/i);
  });
  it("si ya era administradora lo dice y no repite el registro", async () => {
    const { db, beto } = await armar();
    await asignarAdmin(db, beto, "12345678", true);
    expect(await asignarAdmin(db, beto, "12345678", true)).toMatch(/ya era/i);
    expect((await db.query<{ n: number }>("select count(*)::int n from cambios_admin")).rows[0].n).toBe(1);
  });
  it("una parte del nombre con una sola coincidencia no asigna: sugiere el nombre completo", async () => {
    const { db, beto } = await armar();
    const r = await asignarAdmin(db, beto, "bet", true);
    expect(r).toMatch(/quisiste decir Beto Test/i);
    expect((await db.query<{ n: number }>("select count(*)::int n from personas where es_admin")).rows[0].n).toBe(0);
  });
});
