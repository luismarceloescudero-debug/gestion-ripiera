import { describe, expect, it } from "vitest";
import { formatearViajes, nombreTema } from "./formato";

describe("formatearViajes", () => {
  it("singular, plural y coma decimal", () => {
    expect(formatearViajes(1)).toBe("1 viaje");
    expect(formatearViajes(8)).toBe("8 viajes");
    expect(formatearViajes(7.5)).toBe("7,5 viajes");
    expect(formatearViajes(0)).toBe("0 viajes");
  });
});

describe("nombreTema", () => {
  it("pone nombre legible a los temas del chat y deja pasar uno desconocido", () => {
    expect(nombreTema("hormigon")).toBe("Hormigón");
    expect(nombreTema("raro")).toBe("raro");
  });
});
