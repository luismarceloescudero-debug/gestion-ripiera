import { describe, expect, it } from "vitest";
import { nuevaDb } from "../../../tests/db/helpers";
import type { Resultado } from "../../../core/interprete";
import { handleUpdate, type Deps, type TelegramUpdate } from "./handler";

const USER = { id: 111, first_name: "Walter", last_name: "Test" };

async function armar(interpretacion?: Resultado) {
  const db = await nuevaDb();
  await db.exec("insert into personas(nombre, rol) values ('Walter Test', 'jefe de turno')");
  const enviados: { chatId: number; texto: string; botones?: string[][] }[] = [];
  const deps: Deps = {
    db, adminChatId: 5,
    enviar: async (chatId, texto, botones) => { enviados.push({ chatId, texto, botones }); },
    interpretar: async () => interpretacion ?? { eventos: [], faltan: [], confianza: 0 },
    ahora: () => new Date("2026-11-17T20:00:00-03:00"),
  };
  let id = 0;
  const decir = (texto: string) => handleUpdate({ update_id: ++id, message: { message_id: id, chat: { id: 999 }, from: USER, text: texto, date: 1 } }, deps);
  const tocar = (data: string) => handleUpdate({ update_id: ++id, callback_query: { id: String(id), from: USER, data, message: { chat: { id: 999 } } } }, deps);
  await decir("/start");
  await db.exec("update personas set habilitada = true");
  enviados.length = 0;
  const ultimo = () => enviados[enviados.length - 1];
  return { db, deps, enviados, decir, tocar, ultimo };
}
const n = async (db: Awaited<ReturnType<typeof nuevaDb>>, tabla: string) =>
  (await db.query<{ n: number }>(`select count(*)::int n from ${tabla}`)).rows[0].n;

describe("checklist /jornada", () => {
  it("recorre el checklist, muestra el resumen y guarda solo con SI", async () => {
    const { db, decir, ultimo } = await armar();
    await decir("/jornada");
    expect(ultimo().texto).toContain("Bienvenido Walter Test");
    for (const r of ["10 horas", "Dibacco PA07", "NO", "ripio 6/25", "Listo", "190", "paladas", "Listo", "Listo", "Omitir", "NO"]) await decir(r);
    expect(ultimo().texto).toContain("Entendí esto");
    expect(ultimo().texto).toContain("190 paladas");
    expect(ultimo().botones).toEqual([["SÍ", "CORREGIR"]]);
    expect(await n(db, "produccion")).toBe(0);
    await decir("SÍ");
    expect(ultimo().texto).toMatch(/guard/i);
    expect(await n(db, "produccion")).toBe(1);
  });

  it("CORREGIR cambia una sola linea, vuelve al resumen y guarda lo corregido", async () => {
    const { db, decir, ultimo } = await armar();
    await decir("/jornada");
    for (const r of ["10 horas", "Dibacco PA07", "NO", "ripio 6/25", "Listo", "190", "paladas", "Listo", "Listo", "Omitir", "NO", "CORREGIR"]) await decir(r);
    expect(ultimo().texto).toContain("1. Producción: ripio 6/25, 190 paladas");
    await decir("1");
    await decir("200");
    expect(ultimo().texto).toContain("200 paladas");
    expect(ultimo().botones).toEqual([["SÍ", "CORREGIR"]]);
    expect(await n(db, "produccion")).toBe(0);
    await decir("SÍ");
    const r = await db.query<{ cantidad: string }>("select cantidad::text from produccion");
    expect(r.rows).toEqual([{ cantidad: "200" }]);
  });

  it("los botones llegan como callback_query y funcionan igual que el texto", async () => {
    const { decir, tocar, ultimo } = await armar();
    await decir("/jornada");
    await tocar("10 horas");
    expect(ultimo().texto).toMatch(/planta/i);
  });

  it("/cancelar borra la sesion", async () => {
    const { db, decir, ultimo } = await armar();
    await decir("/jornada");
    await decir("/cancelar");
    expect(ultimo().texto).toMatch(/cancel/i);
    expect(await n(db, "sesiones_bot")).toBe(0);
  });
});

describe("texto libre", () => {
  const despachoYStock: Resultado = { confianza: 0.9, faltan: [], eventos: [
    { tipo: "despacho", material: "ripio 6/25", cantidad: 17 },
    { tipo: "stock", material: "ripio 6/25", cantidad: 5 },
  ] };

  it("interpreta, pregunta la planta, confirma y recien ahi guarda", async () => {
    const { db, decir, ultimo } = await armar(despachoYStock);
    await decir("Ripio 17 bateas. Quedaron 5");
    expect(ultimo().texto).toMatch(/planta/i);
    await decir("Dibacco PA07");
    expect(ultimo().texto).toContain("17 bateas");
    expect(ultimo().texto).toContain("5 m3");
    expect(await n(db, "despachos")).toBe(0);
    await decir("SÍ");
    expect(await n(db, "despachos")).toBe(1);
    expect(await n(db, "stock_diario")).toBe(1);
  });

  it("si falta un dato lo pregunta antes de confirmar", async () => {
    const parada: Resultado = { confianza: 0.8, faltan: ["hasta"], eventos: [{ tipo: "parada", desde: "13:00", motivo: "rotura", equipo: "cinta de lavado" }] };
    const { db, decir, ultimo } = await armar(parada);
    await decir("se rompio la cinta a las 13");
    await decir("Dibacco PA07");
    expect(ultimo().texto).toMatch(/hasta/i);
    await decir("14:30");
    expect(ultimo().texto).toContain("14:30");
    await decir("SÍ");
    expect(await n(db, "paradas")).toBe(1);
  });

  it("si no entiende nada deja el mensaje a revisar y no abre sesion", async () => {
    const { db, decir, ultimo } = await armar();
    await decir("jajaja buenisimo");
    expect(ultimo().texto).toMatch(/revisar/i);
    expect(await n(db, "sesiones_bot")).toBe(0);
    expect((await db.query<{ n: number }>("select count(*)::int n from mensajes_originales where estado='a_revisar'")).rows[0].n).toBe(1);
  });
});

describe("horas de la jornada", () => {
  it("las horas elegidas al empezar se muestran en el resumen y quedan guardadas en la jornada", async () => {
    const { db, decir, ultimo } = await armar();
    await decir("/jornada");
    for (const r of ["12 horas", "Dibacco PA07", "NO", "ripio 6/25", "Listo", "190", "paladas", "Listo", "Listo", "Omitir", "NO"]) await decir(r);
    expect(ultimo().texto).toContain("jornada de 12 h");
    await decir("SÍ");
    const j = await db.query<{ h: string }>("select horas_jornada::int::text as h from jornadas");
    expect(j.rows[0].h).toBe("12");
  });
});
