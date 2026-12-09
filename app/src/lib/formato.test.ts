import { describe, expect, it } from "vitest";
import { formatearFecha, formatearHoras, formatearTn, moverDia, nombreMotivo, porcentaje } from "./formato";

describe("formatearTn", () => {
  it("usa punto de miles y la unidad tn", () => {
    expect(formatearTn(1850)).toBe("1.850 tn");
    expect(formatearTn(28.14)).toBe("28,14 tn");
    expect(formatearTn(0)).toBe("0 tn");
  });
});

describe("porcentaje", () => {
  it("redondea y no divide por cero", () => {
    expect(porcentaje(1850, 2200)).toBe(84);
    expect(porcentaje(5, 0)).toBe(0);
  });
  it("puede pasar del 100 %", () => {
    expect(porcentaje(2300, 2200)).toBe(105);
  });
});

describe("formatearHoras", () => {
  it("muestra horas enteras o con media hora", () => {
    expect(formatearHoras(6)).toBe("6 h");
    expect(formatearHoras(1.5)).toBe("1,5 h");
  });
});

describe("nombreMotivo", () => {
  it("traduce el motivo de parada a texto para la gente", () => {
    expect(nombreMotivo("cambio_mallas")).toBe("Cambio de mallas");
    expect(nombreMotivo("clima")).toBe("Clima");
  });
});

describe("fechas", () => {
  it("moverDia suma y resta dias, tambien al cambiar de mes", () => {
    expect(moverDia("2026-11-30", 1)).toBe("2026-12-01");
    expect(moverDia("2026-11-01", -1)).toBe("2026-10-31");
  });
  it("formatearFecha muestra el dia de la semana y dd/mm", () => {
    expect(formatearFecha("2026-11-17")).toBe("Martes 17/11");
    expect(formatearFecha("2026-11-22")).toBe("Domingo 22/11");
  });
});
