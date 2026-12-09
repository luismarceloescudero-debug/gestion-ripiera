import { describe, expect, it } from "vitest";
import { nuevaDb } from "../../../tests/db/helpers";
import { handleUpdate, secretoValido, tecladoSeguro, type TelegramUpdate } from "./handler";

const mensaje = (update_id: number, text: string, from = { id: 111, first_name: "Walter", last_name: "Testsson" }): TelegramUpdate => ({
  update_id, message: { message_id: update_id, chat: { id: 999 }, from, text, date: 1700000000 },
});

async function armar() {
  const db = await nuevaDb();
  await db.exec("insert into personas(nombre, rol) values ('Walter Testsson', 'jefe de turno')");
  const enviados: { chatId: number; texto: string }[] = [];
  const deps = { db, adminChatId: 5, enviar: async (chatId: number, texto: string) => { enviados.push({ chatId, texto }); } };
  return { db, deps, enviados };
}
const cuenta = async (db: Awaited<ReturnType<typeof nuevaDb>>, tabla: string) =>
  (await db.query<{ n: number }>(`select count(*)::int n from ${tabla}`)).rows[0].n;

describe("vinculacion de personas", () => {
  it("/start vincula a la persona importada aunque cambien tildes y mayusculas", async () => {
    const { db, deps, enviados } = await armar();
    await handleUpdate(mensaje(1, "/start", { id: 111, first_name: "walter", last_name: "TESTSSON" }), deps);
    const r = await db.query<{ telegram_id: string }>("select telegram_id from personas where nombre='Walter Testsson'");
    expect(Number(r.rows[0].telegram_id)).toBe(111);
    expect(enviados[0].texto).toContain("Walter Testsson");
  });

  it("/start de alguien desconocido queda pendiente de vincular y avisa al administrador", async () => {
    const { db, deps, enviados } = await armar();
    await handleUpdate(mensaje(2, "/start", { id: 222, first_name: "Nuevo", last_name: "Chofer" }), deps);
    const r = await db.query<{ rol: string }>("select rol from personas where telegram_id = 222");
    expect(r.rows[0].rol).toBe("pendiente_vincular");
    expect(enviados.some((e) => e.chatId === 5 && e.texto.includes("Nuevo Chofer"))).toBe(true);
  });

  it("una persona no vinculada que escribe recibe el pedido de /start y no se guarda nada", async () => {
    const { db, deps, enviados } = await armar();
    await handleUpdate(mensaje(3, "Ripio 17 bateas"), deps);
    expect(enviados[0].texto).toContain("/start");
    expect(await cuenta(db, "mensajes_originales")).toBe(0);
  });
});

describe("mensajes de personas vinculadas", () => {
  it("guarda el texto original", async () => {
    const { db, deps } = await armar();
    await handleUpdate(mensaje(10, "/start"), deps);
    await db.exec("update personas set habilitada = true");
    await handleUpdate(mensaje(11, "Ripio 17 bateas"), deps);
    const r = await db.query<{ texto: string }>("select texto from mensajes_originales");
    expect(r.rows.map((x) => x.texto)).toEqual(["Ripio 17 bateas"]);
  });

  it("el mismo update_id reenviado por Telegram no se guarda ni se responde dos veces", async () => {
    const { db, deps, enviados } = await armar();
    await handleUpdate(mensaje(10, "/start"), deps);
    await db.exec("update personas set habilitada = true");
    const antes = enviados.length;
    await handleUpdate(mensaje(11, "Ripio 17 bateas"), deps);
    await handleUpdate(mensaje(11, "Ripio 17 bateas"), deps);
    expect(await cuenta(db, "mensajes_originales")).toBe(1);
    expect(enviados.length - antes).toBe(1);
  });
});

describe("secretoValido", () => {
  it("solo acepta el secreto configurado y rechaza si falta", () => {
    expect(secretoValido("abc", "abc")).toBe(true);
    expect(secretoValido("abc", "xyz")).toBe(false);
    expect(secretoValido(null, "abc")).toBe(false);
    expect(secretoValido("abc", undefined)).toBe(false);
  });
});

describe("botones de mas de 64 bytes", () => {
  it("tecladoSeguro saca los botones largos del teclado y los ofrece en el texto", () => {
    const largo = "Camión ".padEnd(70, "ñ");
    const r = tecladoSeguro("Elegí", [["Uno", largo], ["Dos"]]);
    expect(r.botones).toEqual([["Uno"], ["Dos"]]);
    expect(r.texto).toContain(largo);
    expect(tecladoSeguro("x", [[largo]]).botones).toBeUndefined();
    expect(tecladoSeguro("x").texto).toBe("x");
  });

  it("/start con un nombre larguisimo manda un boton Habilitar de 64 bytes o menos que se puede tocar", async () => {
    const { db, deps } = await armar();
    const botones: string[][] = [];
    const d = { ...deps, enviar: async (_c: number, _t: string, b?: string[][]) => { if (b) botones.push(...b); } };
    await handleUpdate(mensaje(7, "/start", { id: 333, first_name: "Ñ".repeat(60), last_name: "Z".repeat(60) }), d);
    const hab = botones.flat().find((b) => b.startsWith("Habilitar"))!;
    expect(new TextEncoder().encode(hab).length).toBeLessThanOrEqual(64);
    const cb: TelegramUpdate = { update_id: 8, callback_query: { id: "c", from: { id: 5, first_name: "Admin" }, data: hab, message: { chat: { id: 5 } } } } as TelegramUpdate;
    await handleUpdate(cb, d);
    const r = await db.query<{ habilitada: boolean }>("select habilitada from personas where telegram_id = 333");
    expect(r.rows[0].habilitada).toBe(true);
  });
});
