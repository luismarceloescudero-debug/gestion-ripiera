import { describe, expect, it } from "vitest";
import { armarConjuntos, type ConjuntoDb, type EquipoConjunto } from "./conjuntos";
import { alternarItem, armarLista, combustiblePorEquipo, etiquetaEquipo, familiasDe, type Filtros, grupoDe, GRUPOS, SIN_FILTROS, itemsTildados, leerChecklist, type EquipoLista } from "./grupos";

const eq = (interno: string, extra: Partial<EquipoLista> = {}): EquipoLista & EquipoConjunto => ({
  id: interno, interno, dominio: null, ejes: null, capacidad: null, estado: "operativo", estadoDesde: null, nota: null, ubicacion: "Mendoza", ...extra,
});
const EQUIPOS = [
  eq("TR-1", { dominio: "AA111AA", ejes: 2 }), eq("BA-1", { ejes: 3 }), eq("TR-2", { ubicacion: "San Juan" }), eq("TO-1"),
  eq("TR-3", { estado: "en_reparacion" }), eq("BA-2", { ubicacion: "San Juan" }), eq("TR-4"), eq("TO-2"),
  eq("CF-27"), eq("MX-63", { dominio: "OXZ911" }), eq("MX-89"), eq("MX-10"), eq("VL-9"), eq("VL-8", { estado: "fuera_de_servicio" }), eq("ZZ-1", { estado: "baja" }),
];
const VIGENTES: ConjuntoDb[] = [
  { tractor_id: "TR-1", acoplado_id: "BA-1", chofer: null, desde: "2026-12-01" },
  { tractor_id: "TR-2", acoplado_id: "TO-1", chofer: null, desde: "2026-12-01" },
  { tractor_id: "TR-3", acoplado_id: "BA-2", chofer: null, desde: "2026-12-01" },
];
const vista = armarConjuntos(EQUIPOS, VIGENTES);

describe("etiquetaEquipo", () => {
  it("interno + dominio cuando hay dominio", () => expect(etiquetaEquipo("MX-63", "OXZ911")).toBe("MX-63 OXZ911"));
  it("solo el interno sin dominio, vacio o con espacios", () => {
    expect(etiquetaEquipo("CF-27", null)).toBe("CF-27");
    expect(etiquetaEquipo("CF-27", "")).toBe("CF-27");
    expect(etiquetaEquipo("CF-27", "  ")).toBe("CF-27");
  });
});

describe("grupoDe", () => {
  it("por prefijo", () => {
    for (const [i, g] of [["TR-1", "TR"], ["BA-3", "BA"], ["TO-2", "TO"], ["CF-27", "CF"], ["EX-5", "EX"], ["GE-1", "GE"], ["VL-9", "VL"], ["TP-1", "TP"], ["CH-1", "CH"], ["CM-2", "CM"], ["MX-10", "MX"]] as const) expect(grupoDe(i)).toBe(g);
  });
  it("MX-63 y MX-89 cambiaron de funcion: son regadores de agua", () => {
    expect(grupoDe("MX-63")).toBe("AG");
    expect(grupoDe("mx-89")).toBe("AG");
  });
  it("lo desconocido va a Otros", () => expect(grupoDe("ZZ-1")).toBe("OTROS"));
});

const F = (extra: Partial<Filtros> = {}): Filtros => ({ ...SIN_FILTROS, ...extra });
const lista = (f: Partial<Filtros> = {}) => armarLista(EQUIPOS, vista, F(f));
const sueltos = (f: Partial<Filtros> = {}) => lista(f).flatMap((s) => s.equipos.map((e) => e.interno));
const conj = (f: Partial<Filtros> = {}) => lista(f).flatMap((s) => s.conjuntos.map((c) => c.tractor.interno));

describe("armarLista", () => {
  it("sin filtros: conjuntos primero, luego sueltos y el resto por grupo, en orden", () => {
    expect(lista().map((s) => s.grupo)).toEqual(["TR+BA", "TR+TO", "TR", "TO", "CF", "VL", "MX", "AG", "OTROS"]);
  });
  it("TR+BA y TR+TO forman conjuntos; los sueltos quedan en TR, BA y TO", () => {
    const l = lista();
    expect(l.find((s) => s.grupo === "TR+BA")!.conjuntos.map((c) => c.tractor.interno)).toEqual(["TR-1", "TR-3"]);
    expect(l.find((s) => s.grupo === "TR+TO")!.conjuntos.map((c) => c.acoplado.interno)).toEqual(["TO-1"]);
    expect(l.find((s) => s.grupo === "TR")!.equipos.map((e) => e.interno)).toEqual(["TR-4"]);
    expect(l.find((s) => s.grupo === "TO")!.equipos.map((e) => e.interno)).toEqual(["TO-2"]);
  });
  it("cada equipo aparece una sola vez, dentro de un conjunto o suelto", () => {
    const vistos = lista().flatMap((s) => [...s.conjuntos.flatMap((c) => [c.tractor.interno, c.acoplado.interno]), ...s.equipos.map((e) => e.interno)]);
    expect(vistos.sort()).toEqual(EQUIPOS.map((e) => e.interno).sort());
  });
  it("CF es cargadora frontal, no camioneta", () => {
    expect(GRUPOS.find(([g]) => g === "CF")![1]).toMatch(/Cargadoras frontales/);
  });

  describe("ubicacion", () => {
    it("Mendoza: lo de Mendoza, el conjunto por la ubicacion del tractor", () => {
      expect(conj({ ubicacion: "Mendoza" })).toEqual(["TR-1", "TR-3"]);
      expect(sueltos({ ubicacion: "Mendoza" })).toContain("CF-27");
      expect(sueltos({ ubicacion: "Mendoza" })).not.toContain("BA-2");
    });
    it("San Juan: el conjunto TR-2 y el acoplado que quedo suelto (su tractor esta en Mendoza)", () => {
      expect(conj({ ubicacion: "San Juan" })).toEqual(["TR-2"]);
      expect(sueltos({ ubicacion: "San Juan" })).toEqual(["BA-2"]);
    });
  });

  describe("familia", () => {
    it("Conjuntos: solo conjuntos, sin sueltos", () => {
      expect(lista({ familia: "conjuntos" }).map((s) => s.grupo)).toEqual(["TR+BA", "TR+TO"]);
      expect(sueltos({ familia: "conjuntos" })).toEqual([]);
    });
    it("una familia: solo ese grupo", () => {
      expect(lista({ familia: "CF" }).map((s) => s.grupo)).toEqual(["CF"]);
      expect(sueltos({ familia: "VL" })).toEqual(["VL-8", "VL-9"]);
    });
    it("Regadores (AG) son MX-63 y MX-89", () => expect(sueltos({ familia: "AG" })).toEqual(["MX-63", "MX-89"]));
    it("Tractores: todos, tambien los que estan en un conjunto, sin conjuntos", () => {
      expect(sueltos({ familia: "TR" })).toEqual(["TR-1", "TR-2", "TR-3", "TR-4"]);
      expect(conj({ familia: "TR" })).toEqual([]);
    });
  });

  describe("estado", () => {
    it("Operativos: conjuntos completos y equipos operativos (el acoplado del conjunto roto queda suelto)", () => {
      expect(conj({ estado: "operativo" })).toEqual(["TR-1", "TR-2"]);
      expect(sueltos({ estado: "operativo" })).toContain("BA-2");
      expect(sueltos({ estado: "operativo" })).not.toContain("TR-3");
      expect(sueltos({ estado: "operativo" })).not.toContain("VL-8");
    });
    it("En taller: solo los equipos en reparacion, sin agrupar", () => {
      expect(sueltos({ estado: "en_reparacion" })).toEqual(["TR-3"]);
      expect(conj({ estado: "en_reparacion" })).toEqual([]);
    });
    it("Fuera de servicio: solo esos equipos", () => expect(sueltos({ estado: "fuera_de_servicio" })).toEqual(["VL-8"]));
    it("De baja: solo esos equipos", () => expect(sueltos({ estado: "baja" })).toEqual(["ZZ-1"]));
  });

  it("los filtros se combinan: Mendoza + Cargadoras frontales + operativos", () => {
    expect(sueltos({ ubicacion: "Mendoza", familia: "CF", estado: "operativo" })).toEqual(["CF-27"]);
    expect(sueltos({ ubicacion: "San Juan", familia: "CF" })).toEqual([]);
  });
});

describe("familiasDe", () => {
  it("solo las familias que existen, en orden, con nombre corto", () => {
    expect(familiasDe(EQUIPOS)).toEqual([["TR", "Tractores"], ["BA", "Bateas"], ["TO", "Tolvas"], ["CF", "Cargadoras frontales"], ["VL", "Volcadores"], ["MX", "Mixers"], ["AG", "Regadores"], ["OTROS", "Otros"]]);
  });
});

describe("combustiblePorEquipo", () => {
  const regs = [
    { equipo_id: "A", fecha: "2026-12-10", tipo: "combustible", cantidad: 100, creada_en: "x" },
    { equipo_id: "A", fecha: "2026-12-16", tipo: "combustible", cantidad: 80, creada_en: "x" },
    { equipo_id: "A", fecha: "2026-10-01", tipo: "combustible", cantidad: 500, creada_en: "x" },
    { equipo_id: "A", fecha: "2026-12-16", tipo: "aceite", cantidad: 3, creada_en: "x" },
  ];
  it("ultima carga y litros de los ultimos 30 dias", () => {
    expect(combustiblePorEquipo(regs, "2026-12-17").A).toEqual({ ultima: { litros: 80, fecha: "2026-12-16" }, litros30: 180 });
  });
  it("sin cargas no hay entrada", () => expect(combustiblePorEquipo(regs, "2026-12-17").B).toBeUndefined());
});

describe("checklist", () => {
  it("tildar y destildar es reversible", () => {
    const a = alternarItem({}, "TR-1", "2026-12-17", "aceite");
    expect(itemsTildados(a, "TR-1", "2026-12-17")).toEqual(["aceite"]);
    expect(itemsTildados(alternarItem(a, "TR-1", "2026-12-17", "aceite"), "TR-1", "2026-12-17")).toEqual([]);
  });
  it("otro dia arranca vacio y se descarta lo viejo", () => {
    const a = alternarItem({}, "TR-1", "2026-12-16", "aceite");
    expect(itemsTildados(a, "TR-1", "2026-12-17")).toEqual([]);
    expect(Object.keys(alternarItem(a, "TR-2", "2026-12-17", "luces"))).toEqual(["2026-12-17|TR-2"]);
  });
  it("lo roto o viejo se ignora", () => {
    expect(leerChecklist(null)).toEqual({});
    expect(leerChecklist("{no es json")).toEqual({});
    expect(leerChecklist('{"a":[1,"aceite"],"b":"x"}')).toEqual({ a: ["aceite"] });
  });
});
