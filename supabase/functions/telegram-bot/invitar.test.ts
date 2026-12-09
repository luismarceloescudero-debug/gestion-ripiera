import { afterAll, describe, expect, it } from "vitest";
import { cerrarTodas, nuevaDb } from "../../../tests/db/helpers";
import { canjearInvitacion, crearInvitacion, enlaceInvitacion, invitarPersona, partirMensajes } from "./invitar";

afterAll(cerrarTodas);
const AHORA = new Date("2026-11-19T15:00:00Z");
const DIA = 86400000;

async function armar() {
  const db = await nuevaDb();
  await db.exec(`insert into personas(nombre, dni, telefono) values ('Admin Test', '11111111', null), ('Ana Test', '22222222', '+54 9 261 5550000'), ('Beto Test', '33333333', null);`);
  const id = async (n: string) => (await db.query<{ id: string }>("select id from personas where nombre = $1", [n])).rows[0].id;
  return { db, admin: await id("Admin Test"), ana: await id("Ana Test"), beto: await id("Beto Test") };
}

describe("crearInvitacion", () => {
  it("genera un codigo largo que vence a los 7 dias y deja sin efecto el anterior sin usar", async () => {
    const { db, admin, ana } = await armar();
    const c1 = await crearInvitacion(db, ana, admin, AHORA);
    const c2 = await crearInvitacion(db, ana, admin, AHORA);
    expect(c1.length).toBeGreaterThanOrEqual(12);
    expect(c1).not.toBe(c2);
    const v = (await db.query<{ codigo: string; vence: string }>("select codigo, extract(epoch from vence_en)::bigint::text vence from invitaciones")).rows;
    expect(Number(v.find((x) => x.codigo === c2)!.vence) * 1000).toBe(AHORA.getTime() + 7 * DIA);
    expect(Number(v.find((x) => x.codigo === c1)!.vence) * 1000).toBeLessThanOrEqual(AHORA.getTime());
    expect((await canjearInvitacion(db, c1, { id: 777, nombre: "Ana" }, AHORA)).ok).toBe(false);
    expect((await canjearInvitacion(db, c2, { id: 777, nombre: "Ana" }, AHORA)).ok).toBe(true);
  });
});

describe("canjearInvitacion", () => {
  it("vincula a la persona con el Telegram de quien abrio el enlace y la habilita sin aprobacion, y lo registra", async () => {
    const { db, admin, ana } = await armar();
    const c = await crearInvitacion(db, ana, admin, AHORA);
    const r = await canjearInvitacion(db, c, { id: 777, nombre: "Ana T" }, AHORA);
    expect(r).toMatchObject({ ok: true, personaNombre: "Ana Test" });
    expect((await db.query<{ telegram_id: string; habilitada: boolean }>("select telegram_id::text telegram_id, habilitada from personas where id = $1", [ana])).rows[0]).toEqual({ telegram_id: "777", habilitada: true });
    expect((await db.query<{ n: number }>("select count(*)::int n from cambios_admin where tabla = 'invitaciones'")).rows[0].n).toBe(1);
    expect((await db.query<{ u: unknown }>("select usada_en u from invitaciones")).rows[0].u).not.toBeNull();
  });

  it("un codigo no se puede usar dos veces, ni vencido, ni inexistente, y no cambia nada", async () => {
    const { db, admin, ana, beto } = await armar();
    const c = await crearInvitacion(db, ana, admin, AHORA);
    await canjearInvitacion(db, c, { id: 777, nombre: "Ana" }, AHORA);
    expect((await canjearInvitacion(db, c, { id: 888, nombre: "Otro" }, AHORA)).mensaje).toMatch(/ya se us/i);
    const v = await crearInvitacion(db, beto, admin, AHORA);
    expect((await canjearInvitacion(db, v, { id: 888, nombre: "Beto" }, new Date(AHORA.getTime() + 8 * DIA))).mensaje).toMatch(/venci/i);
    expect((await canjearInvitacion(db, "noexiste123456", { id: 888, nombre: "X" }, AHORA)).mensaje).toMatch(/no existe|inv[aá]lid/i);
    expect((await db.query<{ t: string | null }>("select telegram_id::text t from personas where id = $1", [beto])).rows[0].t).toBeNull();
  });

  it("no vincula si la persona ya esta con otro Telegram ni si ese Telegram ya es de otra persona", async () => {
    const { db, admin, ana, beto } = await armar();
    await db.exec(`update personas set telegram_id = 555 where nombre = 'Ana Test'`);
    const cAna = await crearInvitacion(db, ana, admin, AHORA);
    expect((await canjearInvitacion(db, cAna, { id: 999, nombre: "Intruso" }, AHORA)).mensaje).toMatch(/otro Telegram|ya est/i);
    const cBeto = await crearInvitacion(db, beto, admin, AHORA);
    expect((await canjearInvitacion(db, cBeto, { id: 555, nombre: "Ana" }, AHORA)).mensaje).toMatch(/ya est[aá] vinculado/i);
    expect((await db.query<{ t: string | null }>("select telegram_id::text t from personas where id = $1", [beto])).rows[0].t).toBeNull();
  });

  it("quien ya habia tocado /start (fila pendiente de vincular) puede canjear: se libera esa fila", async () => {
    const { db, admin, beto } = await armar();
    await db.exec("insert into personas(nombre, rol, telegram_id, habilitada) values ('Beto Perfil', 'pendiente_vincular', 888, false)");
    const c = await crearInvitacion(db, beto, admin, AHORA);
    expect((await canjearInvitacion(db, c, { id: 888, nombre: "Beto Perfil" }, AHORA)).ok).toBe(true);
    expect((await db.query<{ t: string }>("select telegram_id::text t from personas where id = $1", [beto])).rows[0].t).toBe("888");
  });

  it("dos canjes a la vez: solo uno gana", async () => {
    const { db, admin, beto } = await armar();
    const c = await crearInvitacion(db, beto, admin, AHORA);
    const [a, b] = await Promise.all([canjearInvitacion(db, c, { id: 801, nombre: "A" }, AHORA), canjearInvitacion(db, c, { id: 802, nombre: "B" }, AHORA)]);
    expect([a.ok, b.ok].filter(Boolean).length).toBe(1);
  });

  it("una persona inactiva no puede canjear", async () => {
    const { db, admin, beto } = await armar();
    const c = await crearInvitacion(db, beto, admin, AHORA);
    await db.query("update personas set activa = false where id = $1", [beto]);
    expect((await canjearInvitacion(db, c, { id: 888, nombre: "B" }, AHORA)).ok).toBe(false);
  });
});

describe("enlaceInvitacion", () => {
  it("con telefono arma un enlace de WhatsApp con el mensaje listo; sin telefono, el enlace de Telegram", () => {
    const con = enlaceInvitacion({ nombre: "Ana Test", telefono: "+54 9 261 5550000", codigo: "ABCDEFGHJK23", bot: "ripiera_bot" });
    expect(con.url).toMatch(/^https:\/\/wa\.me\/5492615550000\?text=/);
    expect(decodeURIComponent(con.url.split("?text=")[1])).toContain("https://t.me/ripiera_bot?start=inv_ABCDEFGHJK23");
    const sin = enlaceInvitacion({ nombre: "Beto Test", telefono: null, codigo: "ABCDEFGHJK23", bot: "ripiera_bot" });
    expect(sin.url).toBe("https://t.me/ripiera_bot?start=inv_ABCDEFGHJK23");
  });
  it("un telefono local de 10 digitos recibe el prefijo 549 de Argentina", () => {
    expect(enlaceInvitacion({ nombre: "A", telefono: "261 555-0000", codigo: "ABCDEFGHJK23", bot: "b" }).url).toMatch(/wa\.me\/5492615550000/);
  });
});

describe("invitarPersona (/invitar)", () => {
  it("por DNI o nombre devuelve el enlace nuevo; avisa si ya usa el bot o no existe", async () => {
    const { db, admin, ana, beto } = await armar();
    expect(await invitarPersona(db, "33333333", admin, "ripiera_bot", AHORA)).toMatch(/t\.me\/ripiera_bot\?start=inv_/);
    expect(await invitarPersona(db, "Ana Test", admin, "ripiera_bot", AHORA)).toMatch(/wa\.me\/54/);
    await db.query("update personas set telegram_id = 5 where id = $1", [beto]);
    expect(await invitarPersona(db, "Beto Test", admin, "ripiera_bot", AHORA)).toMatch(/ya usa el bot/i);
    expect(await invitarPersona(db, "Nadie", admin, "ripiera_bot", AHORA)).toMatch(/no encontr/i);
    expect(await invitarPersona(db, "Ana Test", admin, undefined, AHORA)).toMatch(/TELEGRAM_BOT_USERNAME|usuario del bot/i);
    void ana;
  });
});

describe("partirMensajes", () => {
  it("parte en mensajes de hasta el maximo sin cortar lineas", () => {
    const lineas = Array.from({ length: 10 }, (_, i) => `linea ${i} ${"x".repeat(40)}`);
    const partes = partirMensajes(lineas, 120);
    expect(partes.length).toBeGreaterThan(1);
    expect(partes.every((p) => p.length <= 120)).toBe(true);
    expect(partes.join("\n").split("\n")).toEqual(lineas);
  });
});
