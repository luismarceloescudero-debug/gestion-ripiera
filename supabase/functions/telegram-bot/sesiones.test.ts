import { afterAll, describe, expect, it } from "vitest";
import { cerrarTodas, nuevaDb } from "../../../tests/db/helpers";
import { VENCE_SESION_MS, libreta } from "./sesiones";

afterAll(cerrarTodas);

const AHORA = new Date("2026-12-03T12:00:00Z");
type Estado = { modo: string; paso?: number };

async function armar() {
  const db = await nuevaDb();
  const r = await db.query<{ id: string }>("insert into personas(nombre, rol) values ('Walter Testsson', 'chofer') returning id");
  return { db, personaId: r.rows[0].id };
}

describe("libreta de la conversacion", () => {
  it("guarda y lee el estado de una persona", async () => {
    const { db, personaId } = await armar();
    const l = libreta<Estado>(db, personaId, AHORA);
    expect(await l.leer()).toBeNull();
    await l.guardar({ modo: "flota", paso: 1 });
    expect(await l.leer()).toEqual({ modo: "flota", paso: 1 });
  });

  it("una conversacion de mas de 6 horas se considera abandonada", async () => {
    const { db, personaId } = await armar();
    await libreta<Estado>(db, personaId, AHORA).guardar({ modo: "flota" });
    const despues = new Date(AHORA.getTime() + VENCE_SESION_MS + 1000);
    expect(await libreta<Estado>(db, personaId, despues).leer()).toBeNull();
    const antes = new Date(AHORA.getTime() + VENCE_SESION_MS - 1000);
    expect(await libreta<Estado>(db, personaId, antes).leer()).toEqual({ modo: "flota" });
  });

  it("cerrar borra la conversacion", async () => {
    const { db, personaId } = await armar();
    const l = libreta<Estado>(db, personaId, AHORA);
    await l.guardar({ modo: "flota" });
    await l.cerrar();
    expect(await l.leer()).toBeNull();
  });

  it("el mismo boton se toma una sola vez (doble toque)", async () => {
    const { db, personaId } = await armar();
    const l = libreta<Estado>(db, personaId, AHORA);
    await l.guardar({ modo: "flota" });
    expect(await l.tomarBoton("999:7:SÍ")).toBe(true);
    expect(await l.tomarBoton("999:7:SÍ")).toBe(false);
    expect(await l.tomarBoton("999:8:SÍ")).toBe(true);
  });

  it("guardar un paso nuevo no olvida el ultimo boton tomado", async () => {
    const { db, personaId } = await armar();
    const l = libreta<Estado>(db, personaId, AHORA);
    await l.guardar({ modo: "flota", paso: 1 });
    expect(await l.tomarBoton("999:7:CF-27")).toBe(true);
    await l.guardar({ modo: "flota", paso: 2 });
    expect(await l.tomarBoton("999:7:CF-27")).toBe(false);
  });

  it("sin conversacion abierta un boton siempre se procesa", async () => {
    const { db, personaId } = await armar();
    const l = libreta<Estado>(db, personaId, AHORA);
    expect(await l.tomarBoton("999:7:SÍ")).toBe(true);
    expect(await l.tomarBoton("999:7:SÍ")).toBe(true);
  });

  it("tomar para aplicar funciona una sola vez", async () => {
    const { db, personaId } = await armar();
    const l = libreta<Estado>(db, personaId, AHORA);
    await l.guardar({ modo: "importar" });
    expect(await l.tomarParaAplicar()).toBe(true);
    expect(await l.tomarParaAplicar()).toBe(false);
    expect(await l.leer()).toBeNull();
  });

  it("las libretas de dos personas no se mezclan", async () => {
    const { db, personaId } = await armar();
    const otra = (await db.query<{ id: string }>("insert into personas(nombre, rol) values ('Otra Persona', 'chofer') returning id")).rows[0].id;
    await libreta<Estado>(db, personaId, AHORA).guardar({ modo: "flota" });
    expect(await libreta<Estado>(db, otra, AHORA).leer()).toBeNull();
  });
});
