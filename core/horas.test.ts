import { describe, expect, it } from "vitest";
import { duracionHoras, horasUnidas } from "./horas";

describe("horasUnidas", () => {
  const h = (n: number) => n * 3600000;
  it("lo que se pisa se cuenta una sola vez", () => {
    expect(horasUnidas([{ desde: h(10), hasta: h(12) }, { desde: h(11), hasta: h(13) }])).toBe(3);
  });
  it("intervalos separados se suman y uno contenido en otro no suma", () => {
    expect(horasUnidas([{ desde: h(1), hasta: h(2) }, { desde: h(5), hasta: h(8) }, { desde: h(6), hasta: h(7) }])).toBe(4);
  });
  it("sin intervalos o invertidos: 0", () => {
    expect(horasUnidas([])).toBe(0);
    expect(horasUnidas([{ desde: h(5), hasta: h(4) }])).toBe(0);
  });
});

describe("duracionHoras", () => {
  it("calcula una parada dentro del mismo dia", () => {
    expect(duracionHoras("13:00", "14:30")).toBe(1.5);
  });
  it("una parada que cruza la medianoche dura 1 h, no negativa", () => {
    expect(duracionHoras("23:30", "00:30")).toBe(1);
  });
  it("un formato invalido lanza error", () => {
    expect(() => duracionHoras("25:00", "26:00")).toThrow();
    expect(() => duracionHoras("tarde", "noche")).toThrow();
  });
});
