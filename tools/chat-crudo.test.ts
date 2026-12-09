import { afterAll, describe, expect, it } from "vitest";
import { writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { cerrarTodas, nuevaDb } from "../tests/db/helpers";
import { cargarChatCrudo } from "./chat-crudo";
import type { Db } from "./db";

afterAll(cerrarTodas);

const CHAT = [
  "5/2/2026, 9:47 p. m. - Los mensajes y las llamadas están cifrados de extremo a extremo.",
  "5/2/2026, 9:49 p. m. - Ana Test: Buenas noches",
  "Por acá informamos la producción",
  "5/2/2026, 9:51 p. m. - Beto Test: Ripio 17 bateas. Quedaron 5",
  "6/2/2026, 1:52 a. m. - Beto Test: ‎IMG-20260212-WA0052.jpg (archivo adjunto)",
  "6/2/2026, 4:00 p. m. - +54 9 261 000-0000: ok",
].join("\n");

function archivo(): string {
  const ruta = join(mkdtempSync(join(tmpdir(), "chat-")), "chat.txt");
  writeFileSync(ruta, CHAT, "utf8");
  return ruta;
}

describe("cargarChatCrudo", () => {
  it("guarda todos los mensajes sin interpretar", async () => {
    const db = await nuevaDb();
    const r = await cargarChatCrudo(archivo(), db);
    expect(r).toMatchObject({ mensajes: 4, nuevos: 4 });
    const f = await db.query<{ estado: string; interpretado: unknown; confianza: unknown }>("select estado, interpretado, confianza from mensajes_originales");
    expect(f.rows).toHaveLength(4);
    expect(f.rows.every((x) => x.estado === "importado" && x.interpretado === null && x.confianza === null)).toBe(true);
  });

  it("guarda completo el mensaje de varias lineas y el adjunto", async () => {
    const db = await nuevaDb();
    await cargarChatCrudo(archivo(), db);
    const t = (await db.query<{ texto: string }>("select texto from mensajes_originales order by recibido_en")).rows.map((x) => x.texto);
    expect(t[0]).toBe("Buenas noches\nPor acá informamos la producción");
    expect(t[2]).toContain("(archivo adjunto)");
  });

  it("crea una persona por autor y guarda el telefono del autor numerico", async () => {
    const db = await nuevaDb();
    const r = await cargarChatCrudo(archivo(), db);
    expect(r.personas.sort()).toEqual(["+54 9 261 000-0000", "Ana Test", "Beto Test"]);
    const tel = await db.query<{ telefono: string }>("select telefono from personas where nombre = '+54 9 261 000-0000'");
    expect(tel.rows[0].telefono).toBe("+54 9 261 000-0000");
    expect((await db.query<{ n: number }>("select count(*)::int n from personas")).rows[0].n).toBe(3);
  });

  it("correrlo dos veces no duplica mensajes ni personas", async () => {
    const db = await nuevaDb();
    await cargarChatCrudo(archivo(), db);
    const r2 = await cargarChatCrudo(archivo(), db);
    expect(r2).toMatchObject({ mensajes: 4, nuevos: 0 });
    expect((await db.query<{ n: number }>("select count(*)::int n from mensajes_originales")).rows[0].n).toBe(4);
    expect((await db.query<{ n: number }>("select count(*)::int n from personas")).rows[0].n).toBe(3);
  });
  it("no pierde mensajes iguales del mismo minuto y tampoco los duplica al repetir", async () => {
    const db = await nuevaDb();
    const ruta = join(mkdtempSync(join(tmpdir(), "chat-")), "rep.txt");
    writeFileSync(ruta, ["5/2/2026, 9:49 p. m. - Ana Test: ok", "5/2/2026, 9:49 p. m. - Ana Test: ok", "5/2/2026, 9:49 p. m. - Ana Test: ok"].join("\n"), "utf8");
    expect(await cargarChatCrudo(ruta, db)).toMatchObject({ mensajes: 3, nuevos: 3 });
    expect(await cargarChatCrudo(ruta, db)).toMatchObject({ mensajes: 3, nuevos: 0 });
    expect((await db.query<{ n: number }>("select count(*)::int n from mensajes_originales")).rows[0].n).toBe(3);
  });
});

describe("cargarChatCrudo: el mismo autor con otro nombre en otra exportacion", () => {
  function escribir(nombre: string, lineas: string[]): string {
    const ruta = join(mkdtempSync(join(tmpdir(), "chat-")), nombre);
    writeFileSync(ruta, lineas.join("\n"), "utf8");
    return ruta;
  }
  const VIEJO = escribir("viejo.txt", ["17/3/2026, 8:17 p. m. - Ana Test: Parte 17/3", "17/3/2026, 8:20 p. m. - Dario Tést: Stock 10"]);
  const NUEVO = escribir("nuevo.txt", [
    "17/3/26 20:17 - Ana Test HSV: Parte 17/3",
    "18/3/26 18:00 - Ana Test HSV: Parte 18/3",
    "18/3/26 18:05 - DARIO TEST HSV: Stock 12",
    "18/3/26 18:10 - Eva Test HSV: Asistencia",
    "18/3/26 18:15 - Fede Test HSV: Viajes 3",
  ]);
  const personas = async (db: Db) => (await db.query<{ nombre: string }>("select nombre from personas order by nombre")).rows.map((r) => r.nombre);

  it("usa la persona que ya existe: sin HSV, sin importar tildes ni mayusculas, y prefiere el nombre limpio", async () => {
    const db = await nuevaDb();
    await cargarChatCrudo(VIEJO, db);
    await db.query("insert into personas(nombre) values ('Eva Test'), ('Eva Test Hormiserv')");
    const r = await cargarChatCrudo(NUEVO, db);
    expect(r).toMatchObject({ mensajes: 5, nuevos: 4, personasNuevas: ["Fede Test HSV"] });
    expect(await personas(db)).toEqual(["Ana Test", "Dario Tést", "Eva Test", "Eva Test Hormiserv", "Fede Test HSV"]);
    const eva = await db.query<{ nombre: string }>("select p.nombre from mensajes_originales m join personas p on p.id = m.persona_id where m.texto = 'Asistencia'");
    expect(eva.rows[0].nombre).toBe("Eva Test");
  });

  it("simular cuenta lo que entraria sin escribir nada en la base", async () => {
    const db = await nuevaDb();
    await cargarChatCrudo(VIEJO, db);
    const antes = await personas(db);
    const r = await cargarChatCrudo(NUEVO, db, { simular: true });
    expect(r).toMatchObject({ mensajes: 5, nuevos: 4, personasNuevas: ["Eva Test HSV", "Fede Test HSV"] });
    expect(await personas(db)).toEqual(antes);
    expect((await db.query<{ n: number }>("select count(*)::int n from mensajes_originales")).rows[0].n).toBe(2);
    expect(await cargarChatCrudo(NUEVO, db)).toMatchObject({ nuevos: 4 });
  });
});
