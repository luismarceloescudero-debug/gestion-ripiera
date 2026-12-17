import { describe, expect, it } from "vitest";
import { writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { nuevaDb } from "../tests/db/helpers";
import type { Llm } from "../core/interprete";
import { buscarPersona, importarChat, parsearLineas, personaId } from "./importar-chat";

const CHAT = [
  "5/2/2026, 9:47 p. m. - Los mensajes y las llamadas están cifrados de extremo a extremo.",
  "5/2/2026, 9:49 p. m. - Ana Test: Buenas noches",
  "Por acá informamos la producción",
  "5/2/2026, 9:51 p. m. - Beto Test: Ripio 17 bateas. Quedaron 5",
  "6/2/2026, 1:52 a. m. - Beto Test: ‎IMG-20260212-WA0052.jpg (archivo adjunto)",
  "6/2/2026, 4:00 p. m. - +54 9 261 000-0000: ok",
].join("\n");

const llm: Llm = {
  completarJson: async (_s, u) =>
    u.includes("Ripio")
      ? { confianza: 0.9, eventos: [{ tipo: "despacho", material: "ripio 6/25", cantidad: 17 }, { tipo: "stock", material: "ripio 6/25", cantidad: 5 }] }
      : { confianza: 0.9, eventos: [] },
};

describe("parsearLineas: mensajes de sistema con dos puntos", () => {
  it("no crea un autor falso", () => {
    const txt = [
      '5/2/2026, 9:49 p. m. - Ana Test: hola',
      '5/2/2026, 9:50 p. m. - Ana Test cambió el asunto de "A" a "Planta: Norte"',
      "5/2/2026, 9:51 p. m. - Ana Test añadió a Beto Test: hola",
      "5/2/2026, 9:52 p. m. - Beto Test: chau",
    ].join("\n");
    const m = parsearLineas(txt);
    expect(m.map((x) => x.autor)).toEqual(["Ana Test", "Beto Test"]);
  });
});

describe("parsearLineas", () => {
  it("ignora el mensaje de sistema, une las lineas de continuacion y marca los adjuntos", () => {
    const m = parsearLineas(CHAT);
    expect(m).toHaveLength(4);
    expect(m[0]).toMatchObject({ autor: "Ana Test", texto: "Buenas noches\nPor acá informamos la producción", adjunto: false });
    expect(m[2].adjunto).toBe(true);
  });
  it("convierte p. m. y a. m. a hora de Mendoza (UTC-3)", () => {
    const m = parsearLineas(CHAT);
    expect(m[0].fecha.toISOString()).toBe("2026-02-06T00:49:00.000Z"); // 21:49 -03:00
    expect(m[2].fecha.toISOString()).toBe("2026-02-06T04:52:00.000Z"); // 01:52 -03:00
  });
});

describe("parsearLineas con el formato real de WhatsApp", () => {
  it("acepta espacios especiales (U+202F y U+00A0) entre hora, p. y m.", () => {
    const real = "5/2/2026, 9:49\u202fp.\u00a0m. - Ana Test: Buenas noches\n6/2/2026, 1:52\u202fa.\u00a0m. - Beto Test: Hola";
    const m = parsearLineas(real);
    expect(m.map((x) => x.autor)).toEqual(["Ana Test", "Beto Test"]);
    expect(m[0].fecha.toISOString()).toBe("2026-02-06T00:49:00.000Z");
  });
});

describe("importarChat", () => {
  it("guarda los mensajes, crea las personas sin repetir y es idempotente", async () => {
    const db = await nuevaDb();
    const ruta = join(mkdtempSync(join(tmpdir(), "rip-")), "chat.txt");
    writeFileSync(ruta, CHAT, "utf8");
    await importarChat(ruta, db, llm);
    const r = await importarChat(ruta, db, llm);
    expect(r.mensajes).toBe(4);
    expect(r.personas.sort()).toEqual(["+54 9 261 000-0000", "Ana Test", "Beto Test"]);
    expect((await db.query<{ n: number }>("select count(*)::int n from mensajes_originales")).rows[0].n).toBe(4);
    expect((await db.query<{ n: number }>("select count(*)::int n from personas")).rows[0].n).toBe(3);
  });
  it("un mensaje con confianza baja va a revisar; uno sin datos no", async () => {
    const db = await nuevaDb();
    const ruta = join(mkdtempSync(join(tmpdir(), "rip-")), "chat.txt");
    writeFileSync(ruta, "5/2/2026, 9:51 p. m. - Beto Test: Ripio 17 bateas\n5/2/2026, 9:52 p. m. - Beto Test: ok gracias", "utf8");
    const dudoso: Llm = { completarJson: async (_s, u) => (u.includes("Ripio") ? { confianza: 0.4, eventos: [{ tipo: "despacho", material: "ripio 6/25", cantidad: 17 }] } : { confianza: 0.9, eventos: [] }) };
    const r = await importarChat(ruta, db, dudoso);
    expect(r.aRevisar).toBe(1);
  });
});

describe("fallas del interprete al importar", () => {
  it("un mensaje que fallo no se guarda como charla: se saltea y la proxima corrida lo procesa", async () => {
    const db = await nuevaDb();
    const ruta = join(mkdtempSync(join(tmpdir(), "rip-")), "chat.txt");
    writeFileSync(ruta, "5/2/2026, 9:51 p. m. - Beto Test: Ripio 17 bateas", "utf8");
    const roto: Llm = { completarJson: async () => { throw new Error("429"); } };
    const r1 = await importarChat(ruta, db, roto);
    expect(r1.fallidos).toBe(1);
    expect((await db.query<{ n: number }>("select count(*)::int n from mensajes_originales")).rows[0].n).toBe(0);
    const bueno: Llm = { completarJson: async () => ({ confianza: 0.9, eventos: [{ tipo: "despacho", material: "ripio 6/25", cantidad: 17 }] }) };
    const r2 = await importarChat(ruta, db, bueno);
    expect(r2.fallidos).toBe(0);
    expect((await db.query<{ n: number }>("select count(*)::int n from mensajes_originales")).rows[0].n).toBe(1);
  });
});

describe("parsearLineas con el formato corto (año de 2 cifras y reloj de 24 h)", () => {
  const CORTO = [
    '5/2/26 21:47 - \u200eAna Test HSV creó el grupo "Planta Prueba".',
    "17/3/26 20:17 - Ana Test HSV: Parte de prueba 17/3/2026",
    "7.00 se comienza el turno",
    "19.05 fin del turno",
    "18/3/26 07:06 - Beto Test HSV: Se eliminó este mensaje.",
    "18/3/26 07:08 - Beto Test HSV: Zaranda 12 viajes <Se editó este mensaje.>",
    "18/3/26 09:27 - \u200eCarla Test HSV te añadió",
    "18/3/26 09:27 - Carla Test HSV: ",
  ].join("\n");

  it("lee fecha, hora de 24 h y autor, y une las lineas del parte", () => {
    const m = parsearLineas(CORTO);
    expect(m[0]).toMatchObject({ autor: "Ana Test HSV", texto: "Parte de prueba 17/3/2026\n7.00 se comienza el turno\n19.05 fin del turno" });
    expect(m[0].fecha.toISOString()).toBe("2026-03-17T23:17:00.000Z"); // 20:17 -03:00
    expect(m[1]).toMatchObject({ autor: "Beto Test HSV", texto: "Zaranda 12 viajes" });
    expect(m[1].fecha.toISOString()).toBe("2026-03-18T10:08:00.000Z");
  });

  it("no guarda avisos del sistema, mensajes eliminados ni mensajes vacios", () => {
    expect(parsearLineas(CORTO).map((x) => x.texto.split("\n")[0])).toEqual(["Parte de prueba 17/3/2026", "Zaranda 12 viajes"]);
  });
});

describe("buscarPersona con un autor que es un telefono", () => {
  async function conAna(telefono: string) {
    const db = await nuevaDb();
    const ana = (await db.query<{ id: string }>("insert into personas(nombre, telefono) values ('Ana Test', $1) returning id", [telefono])).rows[0].id;
    return { db, ana };
  }

  it("reconoce a la persona que tiene ese mismo telefono cargado", async () => {
    const { db, ana } = await conAna("+54 9 261 555-0101");
    expect(await buscarPersona(db, "+54 9 261 555-0101")).toBe(ana);
  });

  it("compara los ultimos 10 digitos, sin importar como se escribio el telefono", async () => {
    const { db, ana } = await conAna("261 5550101");
    expect(await buscarPersona(db, "+54 9 261 555-0101")).toBe(ana);
  });

  it("no crea una persona nueva para ese autor", async () => {
    const { db, ana } = await conAna("+54 9 261 555-0101");
    expect(await personaId(db, "+54 9 261 555-0101")).toBe(ana);
    expect((await db.query("select id from personas")).rows).toHaveLength(1);
  });

  it("un telefono distinto o uno corto no se confunde con Ana", async () => {
    const { db } = await conAna("+54 9 261 555-0101");
    expect(await buscarPersona(db, "+54 9 261 555-0202")).toBeNull();
    await db.query("insert into personas(nombre, telefono) values ('Beto Test', '0101')");
    expect(await buscarPersona(db, "+0101")).toBeNull();
  });
});

describe("parsearLineas: export de iPhone (mes primero, entre corchetes)", () => {
  const IPHONE = [
    "[2/5/26, 9:47:55 PM] - Ana Test creó el grupo",
    "[11/17/26, 8:17:09 PM] Ana Test: Producción planta de aridos 17/11/2026",
    "7.00 se comienza el turno",
    "\u200e[12/16/26, 9:25:14\u202fPM] Beto Test: ok",
    "[12/1/26, 12:05:00 AM] Beto Test: medianoche",
    "[12/1/26, 12:30:00 PM] Beto Test: mediodia",
  ].join("\n");
  it("lee mes primero, une continuaciones e ignora el aviso del grupo", () => {
    const m = parsearLineas(IPHONE);
    expect(m.map((x) => x.autor)).toEqual(["Ana Test", "Beto Test", "Beto Test", "Beto Test"]);
    expect(m[0].texto).toBe("Producción planta de aridos 17/11/2026\n7.00 se comienza el turno");
    expect(m[0].fecha.toISOString()).toBe("2026-11-17T23:17:00.000Z"); // 17/11 20:17 -03:00 (los segundos no se usan)
    expect(m[1].fecha.toISOString()).toBe("2026-12-17T00:25:00.000Z"); // 16/12 21:25 -03:00
  });
  it("12 AM es medianoche y 12 PM es mediodia; 12/1 es 1 de diciembre, no 12 de enero", () => {
    const m = parsearLineas(IPHONE);
    expect(m[2].fecha.toISOString()).toBe("2026-12-01T03:05:00.000Z"); // 00:05 -03:00
    expect(m[3].fecha.toISOString()).toBe("2026-12-01T15:30:00.000Z"); // 12:30 -03:00
  });
});
