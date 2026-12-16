import { describe, expect, it } from "vitest";
import { nuevaDb } from "../../../tests/db/helpers";
import type { Resultado } from "../../../core/interprete";
import { handleUpdate, type Deps } from "./handler";

const ADMIN = { id: 5, first_name: "Admin" };
const USER = { id: 111, first_name: "Walter", last_name: "Test" };
const reloj = { ahora: new Date("2026-11-17T20:00:00-03:00") };

async function armar(interpretacion?: Resultado | (() => Promise<Resultado>)) {
  const db = await nuevaDb();
  await db.exec("insert into personas(nombre, rol) values ('Walter Test', 'jefe de turno')");
  const enviados: { chatId: number; texto: string; botones?: string[][] }[] = [];
  const deps: Deps = {
    db, adminChatId: 5,
    enviar: async (chatId, texto, botones) => { enviados.push({ chatId, texto, botones }); },
    interpretar: async () => (typeof interpretacion === "function" ? interpretacion() : interpretacion ?? { eventos: [], faltan: [], confianza: 0 }),
    ahora: () => reloj.ahora,
  };
  let id = 0;
  const como = (from: { id: number; first_name: string; last_name?: string }, texto: string, boton = false) =>
    handleUpdate(boton
      ? { update_id: ++id, callback_query: { id: String(id), from, data: texto, message: { chat: { id: from.id } } } }
      : { update_id: ++id, message: { message_id: id, chat: { id: from.id }, from, text: texto, date: 1 } }, deps);
  const n = async (tabla: string, donde = "true") => (await db.query<{ n: number }>(`select count(*)::int n from ${tabla} where ${donde}`)).rows[0].n;
  return { db, deps, enviados, como, n, ultimo: () => enviados[enviados.length - 1], reloj };
}

describe("habilitacion por el administrador", () => {
  it("tras /start la persona queda pendiente: no puede cargar ni guardar nada", async () => {
    const { como, n, enviados } = await armar();
    await como(USER, "/start");
    enviados.length = 0;
    await como(USER, "/jornada");
    await como(USER, "Ripio 17 bateas");
    expect(enviados.every((e) => /habilit/i.test(e.texto))).toBe(true);
    expect(await n("sesiones_bot")).toBe(0);
    expect(await n("mensajes_originales")).toBe(0);
  });

  it("/start avisa al administrador con botones y el boton Habilitar lo habilita", async () => {
    const { como, n, enviados } = await armar();
    await como(USER, "/start");
    const aviso = enviados.find((e) => e.chatId === 5)!;
    expect(aviso.botones?.flat()).toContain("Habilitar Walter Test (111)");
    await como(ADMIN, "Habilitar Walter Test (111)", true);
    expect(await n("personas", "habilitada")).toBe(1);
  });

  it("el boton Habilitar apretado por otra persona no hace nada", async () => {
    const { como, n } = await armar();
    await como(USER, "/start");
    await como({ id: 222, first_name: "Otro" }, "Habilitar Walter Test (111)", true);
    expect(await n("personas", "habilitada")).toBe(0);
  });

  it("Rechazar libera el vinculo de una persona importada y borra a una desconocida", async () => {
    const { como, n } = await armar();
    await como(USER, "/start");
    await como(ADMIN, "Rechazar Walter Test (111)", true);
    expect(await n("personas", "telegram_id is null and nombre = 'Walter Test'")).toBe(1);
    await como({ id: 222, first_name: "Nuevo", last_name: "Chofer" }, "/start");
    await como(ADMIN, "Rechazar Nuevo Chofer (222)", true);
    expect(await n("personas", "nombre = 'Nuevo Chofer'")).toBe(0);
  });

  it("alguien que ya estaba vinculado y repite /start no genera otro aviso falso al administrador", async () => {
    const { como, enviados } = await armar();
    await como(USER, "/start");
    const avisos = () => enviados.filter((e) => e.chatId === 5).length;
    const antes = avisos();
    await como(USER, "/start");
    expect(avisos()).toBe(antes);
  });

  it("con un nombre igual al de otra persona no se obtiene su cuenta sin aprobacion", async () => {
    const { como, n } = await armar();
    await como({ id: 999, first_name: "WALTER", last_name: "test" }, "/start");
    expect(await n("personas", "habilitada")).toBe(0);
  });
});

async function habilitada() {
  const x = await armar({ confianza: 0.9, faltan: [], eventos: [{ tipo: "produccion", material: "ripio 6/25", cantidad: 190, unidad: "paladas" }] });
  await x.como(USER, "/start");
  await x.db.exec("update personas set habilitada = true");
  x.enviados.length = 0;
  return x;
}

describe("comandos, sesiones y fechas", () => {
  it("en un grupo el comando llega con el nombre del bot (/jornada@RipieraBot) y funciona igual", async () => {
    const { como, ultimo, n } = await habilitada();
    await como(USER, "/jornada@RipieraBot");
    expect(ultimo().texto).toMatch(/Bienvenido/);
    expect(await n("sesiones_bot")).toBe(1);
  });

  it("una sesion abandonada hace mas de 6 horas se ignora y el texto se interpreta como reporte nuevo", async () => {
    const { como, db, ultimo } = await habilitada();
    await como(USER, "/jornada");
    await db.exec("update sesiones_bot set actualizado_en = '2026-11-17T10:00:00-03:00'");
    await como(USER, "190 paladas de ripio");
    expect(ultimo().texto).toMatch(/planta/i);
  });

  it("el checklist que arranca a las 23:50 y se confirma pasada la medianoche se guarda en el dia en que empezo", async () => {
    const { como, db, reloj } = await habilitada();
    reloj.ahora = new Date("2026-11-17T23:50:00-03:00");
    await como(USER, "/jornada");
    for (const r of ["10 horas", "Dibacco PA07", "NO", "ripio 6/25", "Listo", "190", "paladas", "Listo", "Listo", "Omitir", "NO"]) await como(USER, r);
    reloj.ahora = new Date("2026-11-18T00:10:00-03:00");
    await como(USER, "SÍ");
    const f = await db.query<{ fecha: string }>("select to_char(fecha, 'YYYY-MM-DD') as fecha from jornadas");
    expect(f.rows[0].fecha).toBe("2026-11-17");
  });

  it("si el texto habla de otro dia (ayer) se guarda en esa fecha", async () => {
    const x = await armar({ confianza: 0.9, faltan: [], fecha: "2026-11-16", eventos: [{ tipo: "produccion", material: "ripio 6/25", cantidad: 190, unidad: "paladas" }] });
    await x.como(USER, "/start");
    await x.db.exec("update personas set habilitada = true");
    await x.como(USER, "ayer produje 190 paladas de ripio");
    await x.como(USER, "Dibacco PA07");
    await x.como(USER, "SÍ");
    const f = await x.db.query<{ fecha: string }>("select to_char(fecha, 'YYYY-MM-DD') as fecha from jornadas");
    expect(f.rows[0].fecha).toBe("2026-11-16");
  });

  it("un checklist sin ningun dato no crea jornada ni pide confirmar", async () => {
    const { como, ultimo, n } = await habilitada();
    await como(USER, "/jornada");
    for (const r of ["10 horas", "Dibacco PA07", "NO", "Listo", "Listo", "Listo", "Omitir", "NO"]) await como(USER, r);
    expect(ultimo().texto).toMatch(/no cargaste/i);
    expect(await n("jornadas")).toBe(0);
    expect(await n("sesiones_bot")).toBe(0);
  });
});

describe("fallas al procesar", () => {
  it("si el interprete falla, no se pierde el mensaje: se libera el update_id y el reintento se procesa", async () => {
    let falla = true;
    const x = await armar(async () => (falla ? { eventos: [], faltan: [], confianza: 0, fallo: true as const } : { confianza: 0.9, faltan: [], eventos: [{ tipo: "produccion", material: "ripio 6/25", cantidad: 5, unidad: "tn" }] }));
    await x.como(USER, "/start");
    await x.db.exec("update personas set habilitada = true");
    const msg = { update_id: 900, message: { message_id: 900, chat: { id: 111 }, from: USER, text: "ripio 5 tn", date: 1 } };
    await handleUpdate(msg, x.deps);
    expect(x.ultimo().texto).toMatch(/no pude procesar/i);
    expect(await x.n("mensajes_originales")).toBe(0);
    falla = false;
    await handleUpdate(msg, x.deps);
    expect(x.ultimo().texto).toMatch(/planta/i);
  });

  it("si algo revienta, el update_id queda libre para el reintento de Telegram", async () => {
    const x = await armar(async () => { throw new Error("se cayo"); });
    await x.como(USER, "/start");
    await x.db.exec("update personas set habilitada = true");
    await expect(x.como(USER, "ripio 5 tn")).rejects.toThrow("se cayo");
    expect(await x.n("mensajes_originales")).toBe(0);
  });
});
