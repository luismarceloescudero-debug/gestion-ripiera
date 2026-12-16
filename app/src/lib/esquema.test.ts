import { describe, expect, it } from "vitest";
import { ALTO, ANCHO, ESQUEMA_INICIAL, agregarFlecha, borrarFlecha, invertirFlecha, leerGuardado, moverCaja, puntoDeBorde } from "./esquema";

const id = (desde: string, hasta: string) => ESQUEMA_INICIAL.flechas.find((f) => f.desde === desde && f.hasta === hasta)?.id;

describe("esquema inicial", () => {
  it("tiene la estructura confirmada por el dueño", () => {
    const nombres = ESQUEMA_INICIAL.cajas.map((c) => c.id);
    for (const n of ["pozo", "pa04", "pa07", "zar04", "zar07", "trit", "torn1", "torn2", "torn3", "pil1", "ripio", "arena"]) expect(nombres).toContain(n);
    expect(id("pozo", "pa04")).toBeDefined();
    expect(id("pozo", "pa07")).toBeDefined();
    expect(id("pa04", "zar04")).toBeDefined();
  });
  it("no tiene flechas a cajas que no existen ni repetidas", () => {
    const ids = new Set(ESQUEMA_INICIAL.cajas.map((c) => c.id));
    for (const f of ESQUEMA_INICIAL.flechas) expect(ids.has(f.desde) && ids.has(f.hasta)).toBe(true);
    const pares = ESQUEMA_INICIAL.flechas.map((f) => `${f.desde}>${f.hasta}`);
    expect(new Set(pares).size).toBe(pares.length);
  });
  it("todas las cajas entran en el lienzo", () => {
    for (const c of ESQUEMA_INICIAL.cajas) {
      expect(c.x >= 0 && c.y >= 0 && c.x + c.ancho <= ANCHO && c.y + c.alto <= ALTO).toBe(true);
    }
  });
});

describe("mover", () => {
  it("cambia la posición de una sola caja", () => {
    const e = moverCaja(ESQUEMA_INICIAL, "pozo", 100, 50);
    const c = e.cajas.find((x) => x.id === "pozo")!;
    expect([c.x, c.y]).toEqual([100, 50]);
    expect(e.cajas.find((x) => x.id === "pa04")).toEqual(ESQUEMA_INICIAL.cajas.find((x) => x.id === "pa04"));
  });
  it("no deja la caja fuera del lienzo", () => {
    const c = moverCaja(ESQUEMA_INICIAL, "pozo", -50, ALTO + 500).cajas.find((x) => x.id === "pozo")!;
    expect(c.x).toBe(0);
    expect(c.y + c.alto).toBe(ALTO);
  });
});

describe("flechas", () => {
  it("agrega una flecha nueva", () => {
    const e = agregarFlecha(ESQUEMA_INICIAL, "pa07", "ripio");
    expect(e.flechas.length).toBe(ESQUEMA_INICIAL.flechas.length + 1);
    expect(e.flechas.at(-1)).toMatchObject({ desde: "pa07", hasta: "ripio" });
  });
  it("no une una caja consigo misma ni repite una flecha", () => {
    expect(agregarFlecha(ESQUEMA_INICIAL, "pa04", "pa04")).toBe(ESQUEMA_INICIAL);
    expect(agregarFlecha(ESQUEMA_INICIAL, "pozo", "pa04")).toBe(ESQUEMA_INICIAL);
  });
  it("invierte el sentido", () => {
    const e = invertirFlecha(ESQUEMA_INICIAL, id("pozo", "pa04")!);
    expect(e.flechas.find((f) => f.id === id("pozo", "pa04"))).toMatchObject({ desde: "pa04", hasta: "pozo" });
  });
  it("no invierte si ya existe la del otro sentido", () => {
    const con = agregarFlecha(ESQUEMA_INICIAL, "pa04", "pozo");
    expect(invertirFlecha(con, id("pozo", "pa04")!)).toBe(con);
  });
  it("borra una flecha", () => {
    const e = borrarFlecha(ESQUEMA_INICIAL, id("pozo", "pa04")!);
    expect(e.flechas.some((f) => f.desde === "pozo" && f.hasta === "pa04")).toBe(false);
    expect(e.flechas.length).toBe(ESQUEMA_INICIAL.flechas.length - 1);
  });
});

describe("guardado", () => {
  it("vuelve igual lo que se guardó", () => {
    const e = agregarFlecha(moverCaja(ESQUEMA_INICIAL, "pozo", 10, 20), "pa07", "ripio");
    expect(leerGuardado(JSON.stringify(e))).toEqual(e);
  });
  it("lo roto o vacío da el original", () => {
    expect(leerGuardado(null)).toBe(ESQUEMA_INICIAL);
    expect(leerGuardado("{no es json")).toBe(ESQUEMA_INICIAL);
    expect(leerGuardado(JSON.stringify({ version: 999, cajas: [], flechas: [] }))).toBe(ESQUEMA_INICIAL);
  });
  it("descarta flechas a cajas que no existen y toma solo posiciones de cajas conocidas", () => {
    const g = { ...ESQUEMA_INICIAL, cajas: [{ id: "pozo", x: 5, y: 6 }, { id: "fantasma", x: 1, y: 1 }], flechas: [{ id: "f1", desde: "pozo", hasta: "fantasma" }, { id: "f2", desde: "pozo", hasta: "pa07" }] };
    const e = leerGuardado(JSON.stringify(g));
    expect(e.cajas.length).toBe(ESQUEMA_INICIAL.cajas.length);
    expect(e.cajas.find((c) => c.id === "pozo")).toMatchObject({ x: 5, y: 6, nombre: ESQUEMA_INICIAL.cajas[0].nombre });
    expect(e.flechas.map((f) => f.id)).toEqual(["f2"]);
  });
});

describe("puntoDeBorde", () => {
  it("la flecha sale del borde de la caja, no del centro", () => {
    const caja = { x: 0, y: 0, ancho: 100, alto: 40 };
    expect(puntoDeBorde(caja, { x: 50, y: 500 })).toEqual({ x: 50, y: 40 });
    expect(puntoDeBorde(caja, { x: 500, y: 20 })).toEqual({ x: 100, y: 20 });
  });
});
