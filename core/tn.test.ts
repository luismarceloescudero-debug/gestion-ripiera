import { describe, expect, it } from "vitest";
import { aTn, estadoCarga, factoresPorViaje, topeGuiaTn } from "./tn";

describe("aTn", () => {
  it("convierte bateas a tn con el factor del material", () => {
    expect(aTn(10, "bateas", "ripio 6/25", { "ripio 6/25": { bateas: 29 } })).toBe(290);
  });
  it("sin factor para paladas devuelve null y no inventa", () => {
    expect(aTn(50, "paladas", "arena lavada", {})).toBeNull();
  });
  it("si ya viene en tn lo devuelve igual", () => {
    expect(aTn(12.5, "tn", "arena lavada", {})).toBe(12.5);
  });
});

describe("factoresPorViaje", () => {
  it("promedia el neto en tn por material", () => {
    expect(factoresPorViaje([{ material: "ripio", netoKg: 30780 }, { material: "ripio", netoKg: 25500 }])).toEqual({ ripio: 28.14 });
  });
});

describe("topes de guia de mineria", () => {
  it("6 ejes = 45 tn, 5 ejes = 42 tn y 2 ejes (volcador suelto VL-11) = 15 tn", () => {
    expect(topeGuiaTn(6)).toBe(45);
    expect(topeGuiaTn(5)).toBe(42);
    expect(topeGuiaTn(2)).toBe(15);
  });
  it("otra cantidad de ejes lanza error", () => {
    expect(() => topeGuiaTn(4 as never)).toThrow();
  });
  it("estadoCarga marca por debajo, ok y excedido", () => {
    expect(estadoCarga(30780, 5)).toBe("por_debajo");
    expect(estadoCarga(42000, 5)).toBe("ok");
    expect(estadoCarga(42001, 5)).toBe("excedido");
    expect(estadoCarga(45000, 6)).toBe("ok");
    expect(estadoCarga(15001, 2)).toBe("excedido");
    expect(estadoCarga(14000, 2)).toBe("ok");
  });
});
