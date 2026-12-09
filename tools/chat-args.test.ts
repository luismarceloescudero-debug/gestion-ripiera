import { describe, expect, it } from "vitest";
import { parsearEtiquetar } from "./chat-args";

describe("parsearEtiquetar", () => {
  it("equipo, texto y grupo como cuarto argumento", () => {
    expect(parsearEtiquetar(["equipo", "TR-18", "CONJUNTO HABITUAL", "TR18+BA15"])).toEqual({ tipo: "equipo", destino: "TR-18", texto: "CONJUNTO HABITUAL", grupo: "TR18+BA15" });
  });
  it("sin grupo", () => {
    expect(parsearEtiquetar(["persona", "Ana Test", "CHOFER"])).toEqual({ tipo: "persona", destino: "Ana Test", texto: "CHOFER", grupo: undefined });
  });
  it("rechaza el tipo equivocado", () => {
    expect(() => parsearEtiquetar(["camion", "TR-18", "X"])).toThrow(/equipo o persona/);
  });
  it("rechaza si falta el destino o el texto", () => {
    expect(() => parsearEtiquetar(["equipo", "TR-18"])).toThrow(/texto/);
  });
  it("rechaza argumentos que empiezan con -- en vez de guardar mal (npm se los come)", () => {
    expect(() => parsearEtiquetar(["equipo", "TR-18", "X", "--grupo", "G"])).toThrow(/cuarto argumento/);
  });
  it("rechaza argumentos de sobra", () => {
    expect(() => parsearEtiquetar(["equipo", "TR-18", "X", "G", "otro"])).toThrow(/sobran/i);
  });
});
