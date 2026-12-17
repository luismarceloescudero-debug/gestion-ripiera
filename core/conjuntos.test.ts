import { describe, expect, it } from "vitest";
import { armarConjuntos, clase, type EquipoConjunto } from "./conjuntos";

// Datos inventados: internos, dominios y choferes no son reales.
const eq = (interno: string, extra: Partial<EquipoConjunto> = {}): EquipoConjunto => ({
  id: interno, interno, dominio: `D-${interno}`, ejes: interno.startsWith("TR") ? 2 : 3, capacidad: interno.startsWith("BA") ? "25 m3" : null,
  estado: "operativo", estadoDesde: null, nota: null, ...extra,
});
const c = (tractor: string, acoplado: string, chofer: string | null = "Chofer Ejemplo") => ({ tractor_id: tractor, acoplado_id: acoplado, chofer, desde: "2026-12-01" });

describe("clase de equipo", () => {
  it("TR es tractor; BA, ST y TO (tolva, desde el 17/12) son acoplados; lo demás queda afuera", () => {
    expect(clase("TR-90")).toBe("tractor");
    expect(clase("BA-90")).toBe("acoplado");
    expect(clase("ST-90")).toBe("acoplado");
    expect(clase("TO-90")).toBe("acoplado");
    expect(clase("PC-950")).toBeNull();
  });
});

describe("armarConjuntos", () => {
  it("los dos operativos: completo, con los ejes sumados y el chofer", () => {
    const v = armarConjuntos([eq("TR-90"), eq("BA-90")], [c("TR-90", "BA-90")]);
    expect(v.conjuntos).toHaveLength(1);
    expect(v.conjuntos[0]).toMatchObject({ chofer: "Chofer Ejemplo", ejes: 5, completo: true, motivo: null, desde: "2026-12-01" });
    expect(v.conjuntos[0].tractor.interno).toBe("TR-90");
    expect(v.conjuntos[0].acoplado.interno).toBe("BA-90");
    expect(v.disponibles).toEqual({ tractores: [], acoplados: [] });
  });

  it("un equipo en taller: incompleto, y el otro NO queda disponible", () => {
    const v = armarConjuntos([eq("TR-90"), eq("BA-90", { estado: "en_reparacion", estadoDesde: "2026-12-10" })], [c("TR-90", "BA-90")]);
    expect(v.conjuntos[0]).toMatchObject({ completo: false, motivo: "BA-90 en taller" });
    expect(v.disponibles).toEqual({ tractores: [], acoplados: [] });
  });

  it("un equipo fuera de servicio o de baja: incompleto, y el compañero queda disponible", () => {
    const v = armarConjuntos(
      [eq("TR-90", { estado: "fuera_de_servicio" }), eq("BA-90"), eq("TR-91"), eq("BA-91", { estado: "baja" })],
      [c("TR-90", "BA-90"), c("TR-91", "BA-91")],
    );
    expect(v.conjuntos.map((x) => [x.tractor.interno, x.completo, x.motivo])).toEqual([
      ["TR-90", false, "TR-90 fuera de servicio"], ["TR-91", false, "BA-91 de baja"],
    ]);
    expect(v.disponibles.tractores.map((e) => e.interno)).toEqual(["TR-91"]);
    expect(v.disponibles.acoplados.map((e) => e.interno)).toEqual(["BA-90"]);
  });

  it("tractor sin acoplado y acoplado sin tractor van a disponibles, ordenados; las tolvas ahora entran", () => {
    const v = armarConjuntos([eq("TR-92"), eq("TR-90"), eq("BA-90"), eq("ST-90"), eq("TO-90"), eq("PC-950")], [c("TR-90", "ST-90")]);
    expect(v.conjuntos.map((x) => x.acoplado.interno)).toEqual(["ST-90"]);
    expect(v.disponibles.tractores.map((e) => e.interno)).toEqual(["TR-92"]);
    expect(v.disponibles.acoplados.map((e) => e.interno)).toEqual(["BA-90", "TO-90"]);
  });

  it("ejes sin dato: no se suman", () => {
    const v = armarConjuntos([eq("TR-90", { ejes: null }), eq("BA-90")], [c("TR-90", "BA-90")]);
    expect(v.conjuntos[0].ejes).toBeNull();
  });

  it("un conjunto con un equipo que no está en la lista (dado de baja sin fecha) no se muestra", () => {
    const v = armarConjuntos([eq("TR-90")], [c("TR-90", "BA-99")]);
    expect(v.conjuntos).toEqual([]);
    expect(v.disponibles.tractores.map((e) => e.interno)).toEqual(["TR-90"]);
  });

  it("los conjuntos salen ordenados por tractor", () => {
    const v = armarConjuntos([eq("TR-95"), eq("TR-90"), eq("BA-90"), eq("BA-91")], [c("TR-95", "BA-90"), c("TR-90", "BA-91")]);
    expect(v.conjuntos.map((x) => x.tractor.interno)).toEqual(["TR-90", "TR-95"]);
  });
});
