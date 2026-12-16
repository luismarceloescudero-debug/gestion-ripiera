import { describe, expect, it } from "vitest";
import { desplazamientoPestana } from "./pestanas";

// 10 pestañas de 84 px en un celular de 390 px: la barra mide 840 px y se ve de a 390.
const ANCHO = 84, TOTAL = 10, VISIBLE = 390;

describe("desplazamientoPestana", () => {
  it("las primeras pestañas no desplazan: la barra queda pegada a la izquierda", () => {
    expect(desplazamientoPestana(0, ANCHO, TOTAL, VISIBLE)).toBe(0);
    expect(desplazamientoPestana(1, ANCHO, TOTAL, VISIBLE)).toBe(0);
  });
  it("una pestaña del medio queda centrada", () => {
    expect(desplazamientoPestana(5, ANCHO, TOTAL, VISIBLE)).toBe(5 * 84 + 42 - 195);
  });
  it("las ultimas pestañas no pasan del final de la barra", () => {
    expect(desplazamientoPestana(9, ANCHO, TOTAL, VISIBLE)).toBe(TOTAL * ANCHO - VISIBLE);
  });
  it("si todas entran no hay desplazamiento", () => {
    expect(desplazamientoPestana(3, 84, 4, 390)).toBe(0);
  });
});
