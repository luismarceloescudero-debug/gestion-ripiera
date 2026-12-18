import { describe, expect, it } from "vitest";
import { editar, ELEMENTOS, GRUPOS_INFRA, leerEdiciones, valorDe } from "./infraestructura";

const cinta = ELEMENTOS.find((e) => e.grupo === "cintas")!;
const campo = cinta.campos[0];

describe("datos de referencia", () => {
  it("ids unicos, campos con referencia y fuente valida", () => {
    expect(new Set(ELEMENTOS.map((e) => e.id)).size).toBe(ELEMENTOS.length);
    for (const e of ELEMENTOS) {
      expect(e.campos.length).toBeGreaterThan(0);
      for (const c of e.campos) {
        expect(c.ref.trim(), `${e.id}.${c.clave}`).not.toBe("");
        expect(["referencia", "esquema"]).toContain(c.fuente);
      }
    }
  });
  it("estan todos los grupos que pidio el dueño", () => {
    for (const g of GRUPOS_INFRA) expect(ELEMENTOS.some((e) => e.grupo === g.id), g.id).toBe(true);
    expect(GRUPOS_INFRA.map((g) => g.id)).toEqual(["plantas", "tolvas", "cintas", "zarandas", "trituradora", "tornillos", "motores"]);
  });
  it("las dos Dibacco y los tres tornillos del esquema", () => {
    expect(ELEMENTOS.filter((e) => e.grupo === "plantas").map((e) => e.nombre)).toEqual(["Dibacco PA04", "Dibacco PA07"]);
    const t = ELEMENTOS.filter((e) => e.grupo === "tornillos");
    expect(t.map((e) => e.campos.find((c) => c.clave === "capacidad")!.ref)).toEqual(["110", "110", "180"]);
    expect(t[0].campos.find((c) => c.clave === "capacidad")!.fuente).toBe("esquema");
  });
});

describe("editar y valorDe", () => {
  it("sin edicion es la referencia", () => expect(valorDe({}, cinta.id, campo)).toEqual({ valor: campo.ref, editado: false }));
  it("con edicion es lo editado y queda marcado", () => {
    const e = editar({}, cinta.id, campo, "900");
    expect(valorDe(e, cinta.id, campo)).toEqual({ valor: "900", editado: true });
  });
  it("vacio o igual a la referencia vuelve a referencia", () => {
    const e = editar({}, cinta.id, campo, "900");
    expect(valorDe(editar(e, cinta.id, campo, "  "), cinta.id, campo).editado).toBe(false);
    expect(valorDe(editar(e, cinta.id, campo, campo.ref), cinta.id, campo).editado).toBe(false);
  });
  it("editar un elemento no cambia otro", () => {
    const otro = ELEMENTOS.find((e) => e.grupo === "cintas" && e.id !== cinta.id)!;
    const e = editar({}, cinta.id, campo, "900");
    expect(valorDe(e, otro.id, otro.campos[0]).editado).toBe(false);
  });
});

describe("leerEdiciones", () => {
  it("ignora lo roto", () => {
    expect(leerEdiciones(null)).toEqual({});
    expect(leerEdiciones("{x")).toEqual({});
    expect(leerEdiciones('{"a.b":"1","c.d":5}')).toEqual({ "a.b": "1" });
  });
});
