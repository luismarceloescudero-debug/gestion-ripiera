import { describe, expect, it } from "vitest";
import type { Db } from "../../../tools/db";
import type { Evento } from "../../../core/interprete";
import { PLANTAS } from "../../../core/checklist";
import { abrirJornada, desdeTextoLibre, pasoJornada, type EstadoJornada } from "./jornada-pasos";

// Los pasos que no guardan nada no tocan la base.
const sinBase = {} as Db;
const ctx = { personaId: "p1", hoy: "2026-12-03" };
const FECHA = "2026-12-03";
const parada: Evento = { tipo: "parada", motivo: "rotura", desde: undefined, hasta: undefined } as unknown as Evento;
const produccion: Evento = { tipo: "produccion", material: "ripio 6/25", cantidad: 17, unidad: "bateas" } as Evento;

describe("abrir el parte del dia", () => {
  it("arranca el checklist saludando por el nombre y con /cancelar a mano", () => {
    const sal = abrirJornada("Walter", FECHA);
    expect(sal.guardar?.modo).toBe("checklist");
    expect(sal.mensajes[0].texto).toContain("Walter");
    expect(sal.mensajes[0].texto).toContain("/cancelar");
  });
});

describe("texto libre", () => {
  it("si falta la planta, la pregunta con botones", () => {
    const sal = desdeTextoLibre([produccion], [], FECHA, "Ripio 17 bateas");
    expect(sal.guardar).toMatchObject({ modo: "planta", fecha: FECHA, texto: "Ripio 17 bateas" });
    expect(sal.mensajes[0]).toEqual({ texto: "¿De qué planta es? (Con /cancelar salís.)", botones: [PLANTAS] });
  });

  it("el informe de plantas de hormigon va directo a confirmar, sin planta", () => {
    const req = { tipo: "requerimiento", concepto: "requerido", planta: "Hormigonera", material: "arena lavada", viajes: 3, fecha: "2026-12-04" } as unknown as Evento;
    const sal = desdeTextoLibre([req], [], FECHA, "mañana 3 viajes");
    expect(sal.guardar).toMatchObject({ modo: "confirmar", planta: "" });
    expect(sal.mensajes[0].texto).toContain("informe de plantas de hormigón");
    expect(sal.mensajes[0].botones).toEqual([["SÍ", "CORREGIR"]]);
  });
});

describe("pasos", () => {
  const enPlanta: EstadoJornada = { modo: "planta", eventos: [parada], faltan: ["desde", "hasta"], fecha: FECHA };

  it("una planta que no existe se vuelve a preguntar sin cambiar nada", async () => {
    const sal = await pasoJornada(sinBase, enPlanta, "Otra", ctx);
    expect(sal.guardar).toBeUndefined();
    expect(sal.cerrar).toBeFalsy();
    expect(sal.mensajes[0].texto).toContain("Tocá una opción");
  });

  it("con la planta elegida pregunta la primera hora que falta", async () => {
    const sal = await pasoJornada(sinBase, enPlanta, "dibacco pa07", ctx);
    expect(sal.guardar).toMatchObject({ modo: "completar", planta: "Dibacco PA07", faltan: ["desde", "hasta"] });
    expect(sal.mensajes[0].texto).toContain("(desde)");
  });

  it("una hora mal escrita se vuelve a pedir", async () => {
    const completar: EstadoJornada = { modo: "completar", planta: "Dibacco PA07", eventos: [parada], faltan: ["desde"], fecha: FECHA };
    const sal = await pasoJornada(sinBase, completar, "a las dos", ctx);
    expect(sal.guardar).toBeUndefined();
    expect(sal.mensajes[0].texto).toContain("No entendí la hora");
  });

  it("con todas las horas muestra el resumen para confirmar", async () => {
    const completar: EstadoJornada = { modo: "completar", planta: "Dibacco PA07", eventos: [parada], faltan: ["desde"], fecha: FECHA };
    const sal = await pasoJornada(sinBase, completar, "9:30", ctx);
    expect(sal.guardar).toMatchObject({ modo: "confirmar", planta: "Dibacco PA07" });
    expect(sal.guardar?.modo === "confirmar" && sal.guardar.eventos[0]).toMatchObject({ desde: "09:30" });
    expect(sal.mensajes[0].texto).toContain("¿Está bien?");
  });

  it("una respuesta que no es SI ni CORREGIR vuelve a preguntar", async () => {
    const confirmar: EstadoJornada = { modo: "confirmar", planta: "Dibacco PA07", eventos: [produccion], fecha: FECHA };
    const otra = await pasoJornada(sinBase, confirmar, "quizas", ctx);
    expect(otra.cerrar).toBeFalsy();
    expect(otra.guardar).toBeUndefined();
    expect(otra.mensajes[0].botones).toEqual([["SÍ", "CORREGIR"]]);
  });
});

describe("CORREGIR cambia una sola linea", () => {
  const despacho: Evento = { tipo: "despacho", material: "arena lavada", cantidad: 4 } as Evento;
  const paradaOk: Evento = { tipo: "parada", motivo: "clima", desde: "10:00", hasta: "11:00" } as Evento;
  const confirmar: EstadoJornada = { modo: "confirmar", planta: "Dibacco PA07", eventos: [produccion, despacho, paradaOk], fecha: FECHA, horas: 12 };
  const elegir = async () => (await pasoJornada(sinBase, confirmar, "CORREGIR", ctx)).guardar!;

  it("no descarta: muestra las lineas numeradas con un boton por linea", async () => {
    const sal = await pasoJornada(sinBase, confirmar, "CORREGIR", ctx);
    expect(sal.cerrar).toBeFalsy();
    expect(sal.guardar).toMatchObject({ modo: "corregir", eventos: confirmar.eventos, horas: 12 });
    expect(sal.mensajes[0].texto).toContain("1. Producción: ripio 6/25, 17 bateas");
    expect(sal.mensajes[0].texto).toContain("2. Despacho: arena lavada, 4 bateas");
    expect(sal.mensajes[0].botones?.flat()).toEqual(["1", "2", "3", "Volver al resumen"]);
  });

  it("cambia la cantidad de una linea y vuelve al resumen con las demas iguales", async () => {
    const linea = await pasoJornada(sinBase, await elegir(), "2", ctx);
    expect(linea.guardar).toMatchObject({ modo: "corregir_linea", indice: 1 });
    expect(linea.mensajes[0].texto).toContain("bateas");
    const sal = await pasoJornada(sinBase, linea.guardar!, "6", ctx);
    expect(sal.guardar).toMatchObject({ modo: "confirmar", horas: 12 });
    const ev = sal.guardar?.modo === "confirmar" ? sal.guardar.eventos : [];
    expect(ev).toEqual([produccion, { ...despacho, cantidad: 6 }, paradaOk]);
    expect(sal.mensajes[0].texto).toContain("¿Está bien?");
    expect(sal.mensajes[0].botones).toEqual([["SÍ", "CORREGIR"]]);
  });

  it("una parada se corrige con el horario nuevo", async () => {
    const linea = await pasoJornada(sinBase, await elegir(), "3", ctx);
    const sal = await pasoJornada(sinBase, linea.guardar!, "13:00 a 14:30", ctx);
    const ev = sal.guardar?.modo === "confirmar" ? sal.guardar.eventos : [];
    expect(ev[2]).toMatchObject({ desde: "13:00", hasta: "14:30" });
  });

  it("Borrar línea la saca y un dato que no se entiende se vuelve a pedir", async () => {
    const linea = (await pasoJornada(sinBase, await elegir(), "1", ctx)).guardar!;
    const mal = await pasoJornada(sinBase, linea, "mucho", ctx);
    expect(mal.guardar).toBeUndefined();
    expect(mal.mensajes[0].texto).toContain("No entendí");
    const sal = await pasoJornada(sinBase, linea, "Borrar línea", ctx);
    const ev = sal.guardar?.modo === "confirmar" ? sal.guardar.eventos : [];
    expect(ev).toEqual([despacho, paradaOk]);
  });

  it("Volver al resumen deja todo igual", async () => {
    const sal = await pasoJornada(sinBase, await elegir(), "Volver al resumen", ctx);
    expect(sal.guardar).toMatchObject({ modo: "confirmar", eventos: confirmar.eventos });
  });
});
