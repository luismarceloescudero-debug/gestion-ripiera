import { describe, expect, it } from "vitest";
import { DESTINOS, OTRO_CAMION, inicialViajes, pasoViajes, preguntaViajes, totalViajes, type SesionViajes } from "./viajes";

// Internos inventados.
const CAMIONES = ["VL-91", "VL-92"];
const responder = (s: SesionViajes, ...rs: string[]) => rs.reduce((e, r) => pasoViajes(e, r).estado, s);
const cargado = () => responder(inicialViajes(CAMIONES), "VL-91", "Zaranda", "22", "SÍ", "Acopio", "9", "NO");

describe("/viajes paso a paso", () => {
  it("pregunta el camion con los internos de la base y [Otro / agregar]", () => {
    const p = preguntaViajes(inicialViajes(CAMIONES))!;
    expect(p.botones.flat()).toEqual([...CAMIONES, OTRO_CAMION]);
  });

  it("recorre camion, destinos y cantidades y el bot suma el total", () => {
    const s = cargado();
    expect(s.paso).toBe("resumen");
    expect(s.camion).toBe("VL-91");
    expect(s.viajes).toEqual([{ destino: "Zaranda", cantidad: 22 }, { destino: "Acopio", cantidad: 9 }]);
    expect(totalViajes(s)).toBe(31);
    const p = preguntaViajes(s)!;
    expect(p.texto).toContain("VL-91");
    expect(p.texto).toContain("Total: 31 viajes");
    expect(p.botones).toEqual([["SÍ", "CORREGIR"]]);
    expect(pasoViajes(s, "SÍ").estado.paso).toBe("fin");
  });

  it("los destinos son los de la spec y anota lo ultimo antes de preguntar otro", () => {
    const s = responder(inicialViajes(CAMIONES), "VL-91");
    expect(preguntaViajes(s)!.botones.flat()).toEqual(DESTINOS);
    expect(DESTINOS).toEqual(["Zaranda", "Acopio", "Destape", "Rechazo", "Desacopio arena lavada", "Grilla", "Pozo"]);
    const otro = responder(s, "Grilla", "3");
    expect(otro.paso).toBe("otro");
    expect(preguntaViajes(otro)!.texto).toContain("3 viajes a Grilla");
  });

  it("nunca acepta 'el camion' a secas ni una cantidad que no sea un numero entero", () => {
    const ini = inicialViajes(CAMIONES);
    expect(pasoViajes(ini, "el camión").estado).toBe(ini);
    const enCantidad = responder(ini, "VL-91", "Zaranda");
    for (const r of ["muchos", "2,5", "0", "-3"]) expect(pasoViajes(enCantidad, r).estado).toBe(enCantidad);
  });

  it("[Otro / agregar] pide el interno y lo escribe con guion y en mayusculas", () => {
    const s = responder(inicialViajes(CAMIONES), OTRO_CAMION);
    expect(s.paso).toBe("camion_otro");
    expect(pasoViajes(s, "el de Juan").estado).toBe(s);
    expect(responder(s, "vl 95").camion).toBe("VL-95");
  });

  it("el mismo destino dos veces se suma", () => {
    const s = responder(inicialViajes(CAMIONES), "VL-91", "Zaranda", "10", "SÍ", "Zaranda", "5", "NO");
    expect(s.viajes).toEqual([{ destino: "Zaranda", cantidad: 15 }]);
  });
});

describe("CORREGIR en /viajes cambia una sola linea", () => {
  it("muestra las lineas con botones, cambia una y vuelve al resumen sin perder las demas", () => {
    const c = pasoViajes(cargado(), "CORREGIR").estado;
    expect(c.paso).toBe("corregir");
    expect(preguntaViajes(c)!.botones.flat()).toEqual(["Camión: VL-91", "Zaranda: 22", "Acopio: 9", "Volver al resumen"]);
    const s = responder(c, "Zaranda: 22", "30");
    expect(s.paso).toBe("resumen");
    expect(s.viajes).toEqual([{ destino: "Zaranda", cantidad: 30 }, { destino: "Acopio", cantidad: 9 }]);
    expect(totalViajes(s)).toBe(39);
  });

  it("con 0 saca esa linea y el resto queda", () => {
    const s = responder(cargado(), "CORREGIR", "Acopio: 9", "0");
    expect(s.viajes).toEqual([{ destino: "Zaranda", cantidad: 22 }]);
  });

  it("cambiar el camion conserva los viajes", () => {
    const s = responder(cargado(), "CORREGIR", "Camión: VL-91", "VL-92");
    expect(s.paso).toBe("resumen");
    expect(s.camion).toBe("VL-92");
    expect(totalViajes(s)).toBe(31);
  });

  it("Volver al resumen no cambia nada", () => {
    const s = responder(cargado(), "CORREGIR", "Volver al resumen");
    expect(s.paso).toBe("resumen");
    expect(s.viajes).toEqual(cargado().viajes);
  });
});

describe("destino Pozo (dueño, 16/12)", () => {
  it("se elige como cualquier destino: es de donde se saca el crudo", () => {
    const s = responder(inicialViajes(CAMIONES), "VL-91", "Pozo", "14", "NO");
    expect(s.viajes).toEqual([{ destino: "Pozo", cantidad: 14 }]);
    expect(preguntaViajes(s)!.texto).toContain("Pozo: 14 viajes");
  });
});
