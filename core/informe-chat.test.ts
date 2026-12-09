import { describe, expect, it } from "vitest";
import { anonimizar, armarInforme } from "./informe-chat";

const fila = (texto: string, recibido_en: string, autor: string | null) => ({ texto, recibido_en, autor });
const FILAS = [
  fila("salen 3 bateas con la TR-18", "2026-10-02T13:00:00Z", "persona-1"),
  fila("llueve, paro la planta", "2026-10-02T14:00:00Z", "persona-1"),
  fila("hormigon para manana", "2026-11-03T13:00:00Z", "persona-2"),
  fila("quedo stock de arena", "2026-11-03T13:30:00Z", null),
];

describe("armarInforme (puro, sin base de datos)", () => {
  it("cuenta mensajes, dias, meses, temas y equipos nombrados", () => {
    const i = armarInforme(FILAS, ["TR-18", "BA-15"]);
    expect(i.mensajes).toBe(4);
    expect(i.dias).toBe(2);
    expect(i.porMes).toEqual({ "2026-10": 2, "2026-11": 2 });
    expect(i.temas).toMatchObject({ bateas: 1, paros: 1, hormigon: 1, stock: 1 });
    expect(i.internos).toEqual([{ interno: "TR-18", menciones: 1 }]);
    expect(i.porAutor.map((a) => a.mensajes)).toEqual([2, 1, 1]);
  });
});

describe("anonimizar", () => {
  it("no deja nombres ni textos: solo cantidades de autores y su reparto", () => {
    const a = anonimizar(armarInforme(FILAS, ["TR-18"]));
    expect(a.autores).toBe(3);
    expect(a.repartoAutores).toEqual([2, 1, 1]);
    expect(a.porMes).toEqual([{ mes: "2026-10", mensajes: 2 }, { mes: "2026-11", mensajes: 2 }]);
    expect(a.temas.find((t) => t.tema === "bateas")).toEqual({ tema: "bateas", mensajes: 1 });
    expect(JSON.stringify(a)).not.toMatch(/persona-|llueve|salen/);
  });
});
