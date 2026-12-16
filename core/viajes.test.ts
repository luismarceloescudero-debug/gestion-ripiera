import { describe, expect, it } from "vitest";
import { DESTINOS_DE, ORIGENES, OTRO_CAMION, inicialViajes, pasoViajes, preguntaViajes, totalViajes, type SesionViajes } from "./viajes";

// Internos inventados.
const CAMIONES = ["VL-91", "VL-92"];
const responder = (s: SesionViajes, ...rs: string[]) => rs.reduce((e, r) => pasoViajes(e, r).estado, s);
const cargado = () => responder(inicialViajes(CAMIONES), "VL-91", "Pozo", "Zaranda", "22", "SÍ", "Pozo", "Acopio de crudo", "9", "NO");

describe("/viajes paso a paso", () => {
  it("pregunta el camion con los internos de la base y [Otro / agregar]", () => {
    const p = preguntaViajes(inicialViajes(CAMIONES))!;
    expect(p.botones.flat()).toEqual([...CAMIONES, OTRO_CAMION]);
  });

  it("recorre camion, origen, destino y cantidad y el bot suma el total", () => {
    const s = cargado();
    expect(s.paso).toBe("resumen");
    expect(s.camion).toBe("VL-91");
    expect(s.viajes).toEqual([{ origen: "Pozo", destino: "Zaranda", cantidad: 22 }, { origen: "Pozo", destino: "Acopio de crudo", cantidad: 9 }]);
    expect(totalViajes(s)).toBe(31);
    const p = preguntaViajes(s)!;
    expect(p.texto).toContain("VL-91");
    expect(p.texto).toContain("Pozo → Zaranda: 22 viajes");
    expect(p.texto).toContain("Total: 31 viajes");
    expect(p.botones).toEqual([["SÍ", "CORREGIR"]]);
    expect(pasoViajes(s, "SÍ").estado.paso).toBe("fin");
  });

  it("los origenes son los del dueño y Pozo es origen, nunca destino", () => {
    const s = responder(inicialViajes(CAMIONES), "VL-91");
    expect(preguntaViajes(s)!.texto).toMatch(/de dónde/i);
    expect(preguntaViajes(s)!.botones.flat()).toEqual(ORIGENES);
    expect(ORIGENES).toEqual(["Pozo", "Acopio de crudo", "Acopio de arena común", "Lavado", "Piletas (barro)", "Destape"]);
    expect(Object.values(DESTINOS_DE).flat()).not.toContain("Pozo");
  });

  it("solo ofrece los destinos que tienen sentido para cada origen (dueño, 16/12)", () => {
    expect(DESTINOS_DE).toEqual({
      Pozo: ["Zaranda", "Acopio de crudo"],
      "Acopio de crudo": ["Zaranda"],
      "Acopio de arena común": ["Reproceso (banda al triturador)"],
      Lavado: ["Acopio arena lavada (bateas)"],
      "Piletas (barro)": ["Rechazo / escombrera"],
      Destape: ["Rechazo / escombrera"],
    });
    const s = responder(inicialViajes(CAMIONES), "VL-91", "Acopio de crudo");
    expect(preguntaViajes(s)!.texto).toMatch(/adónde/i);
    expect(preguntaViajes(s)!.botones.flat()).toEqual(["Zaranda"]);
    expect(pasoViajes(s, "Acopio de crudo").estado).toBe(s);
  });

  it("anota lo ultimo antes de preguntar otro viaje", () => {
    const otro = responder(inicialViajes(CAMIONES), "VL-91", "Destape", "Rechazo / escombrera", "3");
    expect(otro.paso).toBe("otro");
    expect(preguntaViajes(otro)!.texto).toContain("3 viajes de Destape a Rechazo / escombrera");
    expect(preguntaViajes(otro)!.texto).toContain("¿Otro viaje?");
  });

  it("nunca acepta 'el camion' a secas ni una cantidad que no sea un numero entero", () => {
    const ini = inicialViajes(CAMIONES);
    expect(pasoViajes(ini, "el camión").estado).toBe(ini);
    const enCantidad = responder(ini, "VL-91", "Pozo", "Zaranda");
    for (const r of ["muchos", "2,5", "0", "-3"]) expect(pasoViajes(enCantidad, r).estado).toBe(enCantidad);
  });

  it("[Otro / agregar] pide el interno y lo escribe con guion y en mayusculas", () => {
    const s = responder(inicialViajes(CAMIONES), OTRO_CAMION);
    expect(s.paso).toBe("camion_otro");
    expect(pasoViajes(s, "el de Juan").estado).toBe(s);
    expect(responder(s, "vl 95").camion).toBe("VL-95");
  });

  it("el mismo origen y destino dos veces se suma; otro origen al mismo destino es otra linea", () => {
    const s = responder(inicialViajes(CAMIONES), "VL-91", "Pozo", "Zaranda", "10", "SÍ", "Pozo", "Zaranda", "5", "SÍ", "Acopio de crudo", "Zaranda", "4", "NO");
    expect(s.viajes).toEqual([{ origen: "Pozo", destino: "Zaranda", cantidad: 15 }, { origen: "Acopio de crudo", destino: "Zaranda", cantidad: 4 }]);
  });
});

describe("CORREGIR en /viajes cambia una sola linea", () => {
  it("muestra las lineas con botones, cambia una y vuelve al resumen sin perder las demas", () => {
    const c = pasoViajes(cargado(), "CORREGIR").estado;
    expect(c.paso).toBe("corregir");
    expect(preguntaViajes(c)!.botones.flat()).toEqual(["Camión: VL-91", "Pozo → Zaranda: 22", "Pozo → Acopio de crudo: 9", "Volver al resumen"]);
    const s = responder(c, "Pozo → Zaranda: 22", "30");
    expect(s.paso).toBe("resumen");
    expect(s.viajes).toEqual([{ origen: "Pozo", destino: "Zaranda", cantidad: 30 }, { origen: "Pozo", destino: "Acopio de crudo", cantidad: 9 }]);
    expect(totalViajes(s)).toBe(39);
  });

  it("con 0 saca esa linea y el resto queda", () => {
    const s = responder(cargado(), "CORREGIR", "Pozo → Acopio de crudo: 9", "0");
    expect(s.viajes).toEqual([{ origen: "Pozo", destino: "Zaranda", cantidad: 22 }]);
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
