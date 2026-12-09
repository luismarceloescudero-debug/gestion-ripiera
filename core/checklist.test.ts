import { describe, expect, it } from "vitest";
import { MATERIALES, aEventos, inicial, preguntaDe, siguientePaso, type SesionChecklist } from "./checklist";

const responder = (s: SesionChecklist, ...resp: string[]) => resp.reduce((e, r) => siguientePaso(e, r).estado, s);
const arranque = (...resp: string[]) => responder(inicial("Pepe Test"), "10 horas", "Tecmaq", ...resp);

describe("bienvenida y horas de la jornada", () => {
  it("empieza saludando por el nombre y preguntando cuantas horas fue la jornada, con 10, 12 y 14 a mano", () => {
    const p = preguntaDe(inicial("Pepe Test"))!;
    expect(p.texto).toContain("Bienvenido Pepe Test");
    expect(p.texto).toMatch(/horas/i);
    expect(p.botones).toEqual([["10 horas", "12 horas", "14 horas"]]);
  });
  it("acepta un boton o cualquier numero de horas escrito, y sigue con la planta", () => {
    expect(siguientePaso(inicial("Pepe"), "12 horas").estado).toMatchObject({ horas: 12, paso: "planta" });
    expect(siguientePaso(inicial("Pepe"), "9").estado).toMatchObject({ horas: 9, paso: "planta" });
    expect(siguientePaso(inicial("Pepe"), "8,5 hs").estado.paso).toBe("horas");
  });
  it("rechaza horas imposibles y repite la pregunta", () => {
    for (const mal of ["0", "25", "mucho", ""]) expect(siguientePaso(inicial("Pepe"), mal).estado.paso).toBe("horas");
  });
});

describe("recorrido del checklist", () => {
  it("despues de la planta pregunta si paro", () => {
    const r = siguientePaso(responder(inicial("Pepe"), "10 horas"), "Tecmaq");
    expect(r.estado.planta).toBe("Tecmaq");
    expect(r.pregunta?.botones[0]).toEqual(["SÍ", "NO"]);
  });
  it("si no paro salta directo a elegir lo producido", () => {
    expect(arranque("NO")).toMatchObject({ paro: false, paso: "prod_elegir" });
  });
  it("si paro pasa por motivo, equipo y horario", () => {
    expect(arranque("SÍ").paso).toBe("motivo");
    expect(arranque("SÍ", "Rotura").paso).toBe("equipo_parada");
    expect(arranque("SÍ", "Rotura", "Cinta de lavado").paso).toBe("horario");
  });
  it("una respuesta invalida repite el paso con el mismo estado", () => {
    const r = siguientePaso(arranque("SÍ", "Rotura", "Cinta de lavado"), "a la tarde");
    expect(r.estado.paso).toBe("horario");
    expect(r.pregunta?.texto).toMatch(/13:00/);
    expect(siguientePaso(arranque("NO", "ripio 6/25", "Listo"), "muchas").estado.paso).toBe("prod_cantidad");
  });
});

describe("elegir los materiales al principio de cada seccion", () => {
  it("ofrece todos los tipos de arido juntos, mas el boton Listo", () => {
    const p = preguntaDe(arranque("NO"))!;
    expect(p.botones.flat()).toEqual([...MATERIALES, "Listo"]);
    expect(p.texto).toMatch(/producci/i);
  });
  it("tocar un material lo marca con tilde; tocarlo de nuevo lo saca; el texto lista lo elegido", () => {
    const uno = arranque("NO", "ripio 6/25");
    expect(preguntaDe(uno)!.botones.flat()).toContain("✔ ripio 6/25");
    expect(preguntaDe(uno)!.texto).toContain("ripio 6/25");
    expect(siguientePaso(uno, "✔ ripio 6/25").estado.seleccion).toEqual([]);
  });
  it("con Listo pregunta la cantidad de cada material elegido, uno por uno, y despues sigue con el despacho", () => {
    let e = arranque("NO", "ripio 6/25", "arena lavada", "Listo");
    expect(preguntaDe(e)!.texto).toContain("ripio 6/25");
    e = responder(e, "190", "paladas");
    expect(e.paso).toBe("prod_cantidad");
    expect(preguntaDe(e)!.texto).toContain("Anotado: 190 paladas de ripio 6/25");
    expect(preguntaDe(e)!.texto).toContain("arena lavada");
    e = responder(e, "40", "tn");
    expect(e.paso).toBe("desp_elegir");
    expect(preguntaDe(e)!.texto).toContain("Anotado: 40 tn de arena lavada");
  });
  it("con Listo sin haber elegido nada salta a la siguiente seccion", () => {
    expect(arranque("NO", "Listo").paso).toBe("desp_elegir");
    expect(arranque("NO", "Listo", "Listo").paso).toBe("stock_elegir");
  });
  it("los botones de unidad van en dos filas", () => {
    expect(preguntaDe(arranque("NO", "ripio 6/25", "Listo", "35"))!.botones).toEqual([["bateas", "paladas"], ["m3", "tn"]]);
  });
});

describe("sesion completa a eventos", () => {
  const completa = () =>
    arranque(
      "SÍ", "Rotura", "Cinta de lavado", "13:00 a 14:30",
      "ripio 6/25", "arena lavada", "Listo", "190", "paladas", "40", "tn",
      "ripio 6/25", "Listo", "9",
      "arena lavada", "Listo", "850",
      "96", "SÍ", "Tolva", "En reparación",
    );

  it("llega al fin y guarda las horas de la jornada", () => {
    expect(completa()).toMatchObject({ paso: "fin", horas: 10, planta: "Tecmaq" });
  });
  it("produce parada, produccion, despacho, stock, combustible y rotura", () => {
    expect(aEventos(completa())).toEqual([
      { tipo: "parada", motivo: "rotura", equipo: "Cinta de lavado", desde: "13:00", hasta: "14:30" },
      { tipo: "produccion", material: "ripio 6/25", cantidad: 190, unidad: "paladas" },
      { tipo: "produccion", material: "arena lavada", cantidad: 40, unidad: "tn" },
      { tipo: "despacho", material: "ripio 6/25", cantidad: 9 },
      { tipo: "stock", material: "arena lavada", cantidad: 850 },
      { tipo: "combustible", litros: 96 },
      { tipo: "rotura", equipo: "Tolva", estado: "en_reparacion" },
    ]);
  });
  it("sin paro, sin materiales, sin combustible y sin rotura no genera eventos", () => {
    const e = responder(inicial("X"), "12 horas", "Dibacco PA04", "NO", "Listo", "Listo", "Listo", "Omitir", "NO");
    expect(e.paso).toBe("fin");
    expect(aEventos(e)).toEqual([]);
  });
});

describe("numeros y horarios argentinos", () => {
  const enCombustible = () => arranque("NO", "Listo", "Listo", "Listo");
  it("1.500 es mil quinientos (punto de miles) y 1,5 es uno y medio", () => {
    expect(siguientePaso(enCombustible(), "1.500").estado.combustible).toBe(1500);
    expect(siguientePaso(enCombustible(), "1,5").estado.combustible).toBe(1.5);
    expect(siguientePaso(enCombustible(), "1.500,5").estado.combustible).toBe(1500.5);
  });
  it("un horario con la misma hora de inicio y fin no se acepta", () => {
    expect(siguientePaso(arranque("SÍ", "Rotura", "Tolva"), "13:00 a 13:00").estado.paso).toBe("horario");
  });
});
