import { describe, expect, it } from "vitest";
import { BOTON_AGREGAR, BOTON_MENU, SALIR_EDITAR, botonesLista, menuLista, menuPrincipal, parsearAnio, parsearCambios, parsearDni, parsearTelefono, ultimos3 } from "./editar";

const bytes = (s: string) => new TextEncoder().encode(s).length;

describe("parsearDni", () => {
  it.each([["12.345.678", "12345678"], ["12345678", "12345678"], [" 1234567 ", "1234567"], ["12 345 678", "12345678"]])("%s -> %s", (t, d) => {
    expect(parsearDni(t)).toBe(d);
  });
  it.each(["abc", "123", "", "1234567890", "12-345-678"])("%j no es un DNI", (t) => {
    expect(parsearDni(t)).toBeNull();
  });
});

describe("parsearTelefono", () => {
  it("acepta digitos, +, espacios y guiones", () => {
    expect(parsearTelefono("+54 9 261 000-0000")).toBe("+54 9 261 000-0000");
    expect(parsearTelefono("2610000000")).toBe("2610000000");
  });
  it.each(["abc", "12", "261-ABC-000", "", "1".repeat(21)])("%j no es un telefono", (t) => {
    expect(parsearTelefono(t)).toBeNull();
  });
});

describe("parsearAnio", () => {
  it("acepta de 1950 a 2100", () => {
    expect(parsearAnio("2008")).toBe(2008);
    expect(parsearAnio("1950")).toBe(1950);
  });
  it.each(["1800", "2101", "abc", "20.5", "", "-2008"])("%j no es un anio", (t) => {
    expect(parsearAnio(t)).toBeNull();
  });
});

describe("ultimos3", () => {
  it("muestra solo los ultimos 3 digitos", () => {
    expect(ultimos3("12345678")).toBe("***678");
    expect(ultimos3("")).toBe("***");
  });
});

describe("menuPrincipal", () => {
  it("ofrece las cuatro secciones y salir", () => {
    expect(menuPrincipal().botones).toEqual([["Servicios"], ["Choferes y personal"], ["Equipos"], ["Etiquetas"], ["Recetas de hormigón"], ["Productos"], [SALIR_EDITAR]]);
  });
});

describe("menuLista", () => {
  const items = Array.from({ length: 10 }, (_, i) => ({ texto: `Item ${i + 1}`, inactivo: i === 0 }));
  it("de a 8 por pagina, con inactivos marcados, Agregar, Siguiente y Menu", () => {
    const m = menuLista("Servicios", items, 0, true);
    const b = m.botones.flat();
    expect(m.paginas).toBe(2);
    expect(b).toContain("⏸ Item 1");
    expect(b).toContain("Item 8");
    expect(b).not.toContain("Item 9");
    expect(b).toContain(BOTON_AGREGAR);
    expect(b).toContain("Siguiente ▶");
    expect(m.botones[m.botones.length - 1]).toEqual([BOTON_MENU]);
  });
  it("la segunda pagina trae los que faltan y Anterior", () => {
    const b = menuLista("Servicios", items, 1, true).botones.flat();
    expect(b).toEqual(expect.arrayContaining(["Item 9", "Item 10", "◀ Anterior"]));
    expect(b).not.toContain("Siguiente ▶");
  });
  it("sin agregar no muestra el boton Agregar", () => {
    expect(menuLista("Etiquetas", items, 0, false).botones.flat()).not.toContain(BOTON_AGREGAR);
  });
  it("una pagina fuera de rango se ajusta", () => {
    expect(menuLista("X", items, 99, true).pagina).toBe(1);
  });
  it("los textos repetidos se desambiguan", () => {
    expect(botonesLista([{ texto: "Frenos" }, { texto: "Frenos" }, { texto: "Frenos", inactivo: true }])).toEqual(["Frenos", "Frenos (2)", "⏸ Frenos (3)"]);
  });
  it("sin items muestra el aviso y solo Agregar y Menu", () => {
    const m = menuLista("Equipos", [], 0, true);
    expect(m.texto).toMatch(/no hay/i);
    expect(m.botones).toEqual([[BOTON_AGREGAR], [BOTON_MENU]]);
  });
  it("ningun boton pasa de 64 bytes ni se repite", () => {
    const largos = Array.from({ length: 5 }, (_, i) => ({ texto: `PALA CARGADORA FRONTAL SOBRE RUEDAS: Cambio de aceite del motor ${i}` }));
    const b = menuLista("Servicios", largos, 0, true).botones.flat();
    expect(b.every((x) => bytes(x) < 64)).toBe(true);
    expect(new Set(b).size).toBe(b.length);
  });
  it("un item inactivo, largo y repetido sigue por debajo de 64 bytes", () => {
    const largo = "PALA CARGADORA FRONTAL SOBRE RUEDAS: Cambio de aceite del motor principal";
    const b = botonesLista(Array.from({ length: 12 }, () => ({ texto: largo, inactivo: true })));
    expect(b.every((x) => bytes(x) < 64)).toBe(true);
    expect(new Set(b).size).toBe(12);
  });
});

describe("parsearCambios (varios datos a la vez)", () => {
  const campos = [{ k: "nombre", label: "Nombre" }, { k: "dni", label: "DNI" }, { k: "telefono", label: "Teléfono" }, { k: "rol", label: "Cargo" }];
  it("lee una linea por dato, sin importar mayusculas, tildes ni : o =", () => {
    const r = parsearCambios("Nombre: Ana Pérez\ndni = 12.345.678\n\ntelefono: 261 555-1234\nCARGO: chofer", campos);
    expect(r.errores).toEqual([]);
    expect(r.pares).toEqual([
      { k: "nombre", texto: "Ana Pérez" }, { k: "dni", texto: "12.345.678" }, { k: "telefono", texto: "261 555-1234" }, { k: "rol", texto: "chofer" },
    ]);
  });
  it("corta en el primer separador y deja los : del valor", () => {
    expect(parsearCambios("Nombre: Ana: la de arriba", campos).pares).toEqual([{ k: "nombre", texto: "Ana: la de arriba" }]);
  });
  it("junta TODOS los errores: dato desconocido, repetido, linea sin separador", () => {
    const r = parsearCambios("Color: rojo\nNombre: A\nnombre: B\nsolo texto", campos);
    expect(r.errores).toHaveLength(3);
    expect(r.errores.join("\n")).toMatch(/Color/);
    expect(r.errores.join("\n")).toMatch(/Nombre/);
    expect(r.errores.join("\n")).toMatch(/solo texto/);
  });
  it("sin ninguna linea reconocible devuelve error y ningun par", () => {
    const r = parsearCambios("hola", campos);
    expect(r.pares).toEqual([]);
    expect(r.errores.length).toBeGreaterThan(0);
  });
});
