import { describe, expect, it } from "vitest";
import { consultasHtml } from "./consultas";
import type { Consulta } from "./partes";

// Datos inventados.
const C = (autor: string, fecha: string, extra: Partial<Consulta> = {}): Consulta =>
  ({ autor, fecha, hora: "18:40", tipo: "dato", texto: "12 BATEAS RIPIO <b>", preguntas: ["¿es despacho?"], ...extra });

describe("consultasHtml", () => {
  it("una sección por autor, en orden de fecha, con el texto escapado y la pregunta", () => {
    const html = consultasHtml([C("Beto Test", "2026-03-12"), C("Ana Test", "2026-03-11"), C("Beto Test", "2026-03-10")], "Chat test");
    expect(html).toMatch(/^<!DOCTYPE html>/);
    expect(html).toContain('<meta name="viewport"');
    expect(html.indexOf("Ana Test")).toBeLessThan(html.indexOf("Beto Test"));
    expect(html).toContain("Beto Test (2)");
    expect(html.indexOf("10/03/2026")).toBeLessThan(html.indexOf("12/03/2026"));
    expect(html).toContain("12 BATEAS RIPIO &lt;b&gt;");
    expect(html).toContain("¿es despacho?");
    expect(html).toContain('<a href="#a1">Beto Test (2)</a>');
  });

  it("las fotos y audios sin texto van al final de cada autor, aparte", () => {
    const html = consultasHtml([C("Ana Test", "2026-03-11", { tipo: "adjunto", texto: "IMG-1.jpg", preguntas: ["¿qué muestra?"] }), C("Ana Test", "2026-03-12")], "Chat test");
    expect(html.indexOf("12/03/2026")).toBeLessThan(html.indexOf("IMG-1.jpg"));
    expect(html).toMatch(/Fotos y audios/);
  });
});
