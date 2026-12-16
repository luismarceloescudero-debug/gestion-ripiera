import { describe, expect, it } from "vitest";
import { nuevaDb } from "../../../tests/db/helpers";
import type { Resultado } from "../../../core/interprete";
import { handleUpdate, type Deps } from "./handler";

const USER = { id: 111, first_name: "Walter", last_name: "Test" };
const HORMIGON: Resultado = { eventos: [{ tipo: "requerimiento", concepto: "requerido", planta: "Hormigonera Sur", m3Hormigon: 300 }, { tipo: "requerimiento", concepto: "en_planta", material: "granza", viajes: 5 }], faltan: [], confianza: 0.9 };

async function armar(interpretacion: Resultado = HORMIGON) {
  const db = await nuevaDb();
  await db.exec("insert into personas(nombre, rol) values ('Walter Test', 'jefe de turno')");
  const enviados: { texto: string; botones?: string[][] }[] = [];
  const deps: Deps = {
    db, adminChatId: 5, enviar: async (_c, texto, botones) => { enviados.push({ texto, botones }); },
    interpretar: async () => interpretacion, ahora: () => new Date("2026-11-17T20:00:00-03:00"),
  };
  let id = 0;
  const decir = (texto: string) => handleUpdate({ update_id: ++id, message: { message_id: id, chat: { id: 999 }, from: USER, text: texto, date: 1 } }, deps);
  await decir("/start");
  await db.exec("update personas set habilitada = true");
  enviados.length = 0;
  return { db, decir, enviados, ultimo: () => enviados[enviados.length - 1] };
}
const n = async (db: Awaited<ReturnType<typeof nuevaDb>>, tabla: string) => (await db.query<{ n: number }>(`select count(*)::int n from ${tabla}`)).rows[0].n;

describe("requerimiento de plantas de hormigon por texto libre", () => {
  it("no pregunta la planta de la ripiera, confirma y guarda con aviso de recetas vacias", async () => {
    const { db, decir, ultimo } = await armar();
    await decir("Mañana tiro 300 m3 de hormigon. Tengo 5 viajes de granza");
    expect(ultimo().texto).not.toMatch(/de qué planta/i);
    expect(ultimo().texto).toContain("300 m3 de hormigón");
    expect(ultimo().texto).toContain("granza");
    expect(ultimo().botones).toEqual([["SÍ", "CORREGIR"]]);
    expect(await n(db, "requerimientos")).toBe(0);
    await decir("SÍ");
    expect(ultimo().texto).toMatch(/guardado: 2/i);
    expect(ultimo().texto).toMatch(/no hay recetas/i);
    expect(await n(db, "requerimientos")).toBe(2);
    expect(await n(db, "jornadas")).toBe(0);
    const r = (await db.query<{ texto_original: string; fecha: string }>("select texto_original, to_char(fecha_objetivo,'YYYY-MM-DD') fecha from requerimientos limit 1")).rows[0];
    expect(r).toEqual({ texto_original: "Mañana tiro 300 m3 de hormigon. Tengo 5 viajes de granza", fecha: "2026-11-18" });
  });

  it("con recetas cargadas responde los viajes por material", async () => {
    const { db, decir, ultimo } = await armar();
    await db.exec("insert into recetas_hormigon(material, m3_por_m3) values ('Arena lavada', 0.5), ('Ripio 6/30', 0.7)");
    await decir("lo que sea");
    await decir("SÍ");
    expect(ultimo().texto).toContain("Arena lavada: 8 viajes");
    expect(ultimo().texto).toContain("Ripio 6/30: 11 viajes");
    expect(ultimo().texto).toContain("granza: 5 viajes en planta");
  });

  it("si el interprete devuelve la fecha global de mañana, el requerimiento queda para mañana y no para pasado mañana", async () => {
    const { db, decir } = await armar({ ...HORMIGON, fecha: "2026-11-18" });
    await decir("Mañana tiro 300 m3"); await decir("SÍ");
    expect((await db.query<{ f: string }>("select distinct to_char(fecha_objetivo,'YYYY-MM-DD') f from requerimientos")).rows).toEqual([{ f: "2026-11-18" }]);
  });

  it("CORREGIR no guarda nada", async () => {
    const { db, decir } = await armar();
    await decir("x"); await decir("CORREGIR");
    expect(await n(db, "requerimientos")).toBe(0);
  });

  it("si el informe mezcla requerimiento con datos de la ripiera, pregunta la planta y guarda todo", async () => {
    const mezcla: Resultado = { eventos: [{ tipo: "stock", material: "arena lavada", cantidad: 100 }, { tipo: "requerimiento", concepto: "requerido", m3Hormigon: 40 }], faltan: [], confianza: 0.9 };
    const { db, decir, ultimo } = await armar(mezcla);
    await decir("x");
    expect(ultimo().texto).toMatch(/de qué planta/i);
    await decir("Dibacco PA07");
    await decir("SÍ");
    expect(await n(db, "stock_diario")).toBe(1);
    expect(await n(db, "requerimientos")).toBe(1);
    expect((await db.query<{ planta_hormigon: string }>("select planta_hormigon from requerimientos")).rows[0].planta_hormigon).toBe("Walter Test");
  });

  it("/requerimiento muestra hoy contra lo producido y mañana", async () => {
    const { db, decir, ultimo } = await armar();
    await db.exec("insert into recetas_hormigon(material, m3_por_m3) values ('Arena lavada', 0.5)");
    await db.exec(`insert into requerimientos(fecha_objetivo, planta_hormigon, m3_hormigon) values ('2026-11-17','Norte',100), ('2026-11-18','Norte',300)`);
    await decir("/requerimiento");
    expect(ultimo().texto).toContain("para hoy");
    expect(ultimo().texto).toContain("Arena lavada: pedidos 3, producidos 0, faltan 3");
    expect(ultimo().texto).toContain("para mañana");
    expect(ultimo().texto).toContain("Arena lavada: 8 viajes");
  });
});
