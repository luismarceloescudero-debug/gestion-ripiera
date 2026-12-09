import { describe, expect, it } from "vitest";
import { ACCIONES, POR_PAGINA, VOLVER, avisoLectura, describirRegistro, internoDeBoton, menuEquipo, menuEquipos, menuTipos, parsearNumero, tipoDeBoton } from "./flota";

const bytes = (s: string) => new TextEncoder().encode(s).length;
const todosLosBotones = (p: { botones: string[][] }) => p.botones.flat();

describe("parsearNumero", () => {
  it.each([["1.250,5", 1250.5], ["12,5", 12.5], ["12.5", 12.5], ["1.250", 1250], ["1 250", 1250], ["120", 120], [" 85000 ", 85000]])("%s -> %s", (t, n) => {
    expect(parsearNumero(t)).toBe(n);
  });
  it.each(["abc", "0", "-3", "", "  ", "12 litros", "1,2,3"])("%j no es un numero valido", (t) => {
    expect(parsearNumero(t)).toBeNull();
  });
});

describe("menuTipos", () => {
  const m = menuTipos([{ tipo: "CAMIÓN", total: 21, hoy: 3 }, { tipo: "BATEA", total: 13, hoy: 0 }]);
  it("un boton por tipo con hoy/total y un boton por fila", () => {
    expect(m.botones).toEqual([["CAMIÓN (3/21)"], ["BATEA (0/13)"]]);
  });
  it("la cabecera dice cuantos equipos tuvieron carga hoy", () => {
    expect(m.texto).toContain("3 de 34");
  });
  it("tipoDeBoton recupera el tipo", () => {
    expect(tipoDeBoton("CAMIÓN (3/21)")).toBe("CAMIÓN");
    expect(tipoDeBoton("PALA CARGADORA FRONTAL SOBRE RUEDAS (0/14)")).toBe("PALA CARGADORA FRONTAL SOBRE RUEDAS");
    expect(tipoDeBoton("hola")).toBeNull();
  });
});

describe("menuEquipos", () => {
  const equipos = Array.from({ length: 21 }, (_, i) => ({ interno: `TR-${String(i + 1).padStart(2, "0")}`, hoy: i === 0 }));
  it("la primera pagina trae 8 equipos, Siguiente y no Anterior", () => {
    const m = menuEquipos("CAMIÓN", equipos, 0);
    const b = todosLosBotones(m);
    expect(POR_PAGINA).toBe(8);
    expect(b.filter((x) => x.startsWith("TR-"))).toHaveLength(8);
    expect(b).toContain("Siguiente ▶");
    expect(b).not.toContain("◀ Anterior");
    expect(m.paginas).toBe(3);
  });
  it("marca con tilde el equipo con carga de hoy", () => {
    expect(todosLosBotones(menuEquipos("CAMIÓN", equipos, 0))).toContain("TR-01 ✅");
  });
  it("la ultima pagina trae 5, Anterior y no Siguiente", () => {
    const m = menuEquipos("CAMIÓN", equipos, 2);
    const b = todosLosBotones(m);
    expect(b.filter((x) => x.startsWith("TR-"))).toHaveLength(5);
    expect(b).toContain("◀ Anterior");
    expect(b).not.toContain("Siguiente ▶");
  });
  it("una pagina fuera de rango se ajusta", () => {
    expect(menuEquipos("CAMIÓN", equipos, 99).pagina).toBe(2);
    expect(menuEquipos("CAMIÓN", equipos, -4).pagina).toBe(0);
  });
  it("siempre termina con Volver a flota", () => {
    const m = menuEquipos("CAMIÓN", equipos, 1);
    expect(m.botones[m.botones.length - 1]).toEqual([VOLVER]);
  });
  it("internoDeBoton quita el tilde", () => {
    expect(internoDeBoton("TR-18 ✅")).toBe("TR-18");
    expect(internoDeBoton("TR-18")).toBe("TR-18");
  });
  it("sin equipos igual muestra Volver", () => {
    expect(menuEquipos("TOPADOR", [], 0).botones).toEqual([[VOLVER]]);
  });
});

describe("menuEquipo", () => {
  const m = menuEquipo({ interno: "TR-18", tipo: "CAMIÓN" }, ["⛽ 120 litros"], { km: 85000, horas: null });
  it("muestra interno, tipo, lo de hoy y la ultima lectura", () => {
    expect(m.texto).toContain("TR-18");
    expect(m.texto).toContain("CAMIÓN");
    expect(m.texto).toContain("⛽ 120 litros");
    expect(m.texto).toContain("85.000");
  });
  it("ofrece las cinco acciones y Volver a flota", () => {
    expect(m.botones).toEqual([[ACCIONES.combustible, ACCIONES.aceite], [ACCIONES.service, ACCIONES.lectura], [ACCIONES.rotura], [VOLVER]]);
  });
});

describe("avisoLectura", () => {
  it("avisa si el numero nuevo es menor", () => {
    expect(avisoLectura(100, 200, "km")).toMatch(/menor/);
  });
  it("no avisa si es mayor, igual o no hay anterior", () => {
    expect(avisoLectura(300, 200, "km")).toBeNull();
    expect(avisoLectura(200, 200, "horas")).toBeNull();
    expect(avisoLectura(5, null, "horas")).toBeNull();
  });
});

describe("describirRegistro", () => {
  it("describe cada tipo", () => {
    expect(describirRegistro({ tipo: "combustible", cantidad: 120 })).toBe("⛽ 120 litros");
    expect(describirRegistro({ tipo: "aceite", cantidad: 5.5 })).toBe("🛢 5,5 litros de aceite");
    expect(describirRegistro({ tipo: "service", servicio: "Frenos" })).toBe("🔧 Frenos");
    expect(describirRegistro({ tipo: "lectura", km: 85000, horas: 3200 })).toBe("📏 85.000 km · 3.200 h");
    expect(describirRegistro({ tipo: "lectura", horas: 3200 })).toBe("📏 3.200 h");
    expect(describirRegistro({ tipo: "rotura", nota: "perdia aceite" })).toBe("⚠ Rotura: perdia aceite");
    expect(describirRegistro({ tipo: "rotura" })).toBe("⚠ Rotura");
  });
});

describe("botones", () => {
  it("ningun boton pasa de 64 bytes ni se repite en una pantalla", () => {
    const equipos = [{ interno: "TR-18", hoy: true }, { interno: "TR-19", hoy: false }];
    for (const p of [menuTipos([{ tipo: "PALA CARGADORA FRONTAL SOBRE RUEDAS", total: 14, hoy: 14 }]), menuEquipos("X", equipos, 0), menuEquipo({ interno: "TR-18", tipo: "X" }, [], { km: null, horas: null })]) {
      const b = todosLosBotones(p);
      expect(b.every((x) => bytes(x) < 64)).toBe(true);
      expect(new Set(b).size).toBe(b.length);
    }
  });
});
