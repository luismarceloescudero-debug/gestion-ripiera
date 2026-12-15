import { describe, expect, it } from "vitest";
import { parsearLineas } from "./importar-chat";
import { formatear, proponer, type Fila } from "./partes";

// Datos inventados: nombres "Test" y numeros que no salen del chat real.
const chat = (...lineas: string[]) => proponer(parsearLineas(lineas.join("\n")));
const de = (filas: Fila[], tabla: Fila["tabla"]) => filas.filter((f) => f.tabla === tabla);

describe("stock en m3", () => {
  it("lee el material antes o despues del numero y la fecha del encabezado", () => {
    const r = chat(
      "11/03/26 19:00 - Ana Test HSV: 10/03",
      "Stock materiales",
      "Arena lavada 410m3",
      "6/25. 1230m3",
      "870 m3 arena común",
    );
    expect(de(r.filas, "stock_diario")).toEqual([
      { tabla: "stock_diario", fecha: "2026-03-10", material: "arena lavada", m3: 410 },
      { tabla: "stock_diario", fecha: "2026-03-10", material: "ripio 6/25", m3: 1230 },
      { tabla: "stock_diario", fecha: "2026-03-10", material: "arena comun", m3: 870 },
    ]);
    expect(r.avisos).toEqual([]);
  });

  it("sin fecha en el texto usa el dia de Mendoza del mensaje, aunque en UTC ya sea el dia siguiente", () => {
    const r = chat("11/03/26 22:30 - Ana Test HSV: Stock materiales", "Arena lavada 400m3", "6/25 1200m3");
    expect(de(r.filas, "stock_diario").map((f) => f.fecha)).toEqual(["2026-03-11", "2026-03-11"]);
  });

  it("un material repetido no se carga y avisa", () => {
    const r = chat("11/03/26 19:00 - Ana Test HSV: Stock materiales", "300m3 arena lavada", "1100m3 6/25", "2100m3 arena lavada");
    expect(de(r.filas, "stock_diario").map((f) => "material" in f && f.material)).toEqual(["ripio 6/25"]);
    expect(r.avisos.join("\n")).toMatch(/11\/03.*arena lavada.*repetid/i);
  });
});

describe("produccion en paladas y despacho en bateas", () => {
  const PARTE = [
    "12/03/26 18:40 - Beto Test HSV: JUEVES 12/03/2026.",
    "   PRODUCCIÓN.",
    "201 PAL.A.LAVADA.",
    "  99  RIPIO 6/25.",
    "  31 PAL.A.COMUN.",
    "  11 PAL.BARRO.",
    "   7 PAL.BARRO.",
    "  14 PAL RECHAZO.",
    "   DESPACHO.",
    "12 BATEAS A.LAVADA.",
    " 5. BATEAS RIPIO 6/25",
    "  3 BATEAS RIPIO 6/38.",
    "  1 BATEA T.EMBANQUE.",
  ];

  it("paladas por material (con o sin PAL) y bateas por material", () => {
    const r = chat(...PARTE);
    expect(de(r.filas, "produccion")).toEqual([
      { tabla: "produccion", fecha: "2026-03-12", material: "arena lavada", cantidad: 201 },
      { tabla: "produccion", fecha: "2026-03-12", material: "ripio 6/25", cantidad: 99 },
      { tabla: "produccion", fecha: "2026-03-12", material: "arena comun", cantidad: 31 },
      { tabla: "produccion", fecha: "2026-03-12", material: "barro", cantidad: 18 },
      { tabla: "produccion", fecha: "2026-03-12", material: "rechazo", cantidad: 14 },
    ]);
    expect(de(r.filas, "despachos")).toEqual([
      { tabla: "despachos", fecha: "2026-03-12", material: "arena lavada", bateas: 12 },
      { tabla: "despachos", fecha: "2026-03-12", material: "ripio 6/25", bateas: 5 },
      { tabla: "despachos", fecha: "2026-03-12", material: "6.38", bateas: 3 },
      { tabla: "despachos", fecha: "2026-03-12", material: "tierra de embanque", bateas: 1 },
    ]);
  });

  it("avisa el material desconocido y el que aparece dos veces", () => {
    const avisos = chat(...PARTE, "  2 BATEAS GRANZA TEST.").avisos.join("\n");
    expect(avisos).toMatch(/granza test.*material desconocido/i);
    expect(avisos).not.toMatch(/embanque/i);
    expect(avisos).toMatch(/barro.*dos veces/i);
  });

  it("una línea que nombra la planta (PA07/DB900 o PA04/DB600) manda lo que sigue entero a esa planta", () => {
    const r = chat(
      "12/03/26 18:40 - Beto Test HSV: JUEVES 12/03/2026.", "PRODUCCIÓN.", "40 PAL.A.LAVADA.",
      "Planta PA07", "20 PAL.RIPIO 6/25.", "DB 600", "10 PAL.RIPIO 6/25.", "DESPACHO.", "pa04", "3 BATEAS A.LAVADA.",
    );
    expect(de(r.filas, "produccion")).toEqual([
      { tabla: "produccion", fecha: "2026-03-12", material: "arena lavada", cantidad: 40 },
      { tabla: "produccion", fecha: "2026-03-12", material: "ripio 6/25", cantidad: 20, planta: "PA07" },
      { tabla: "produccion", fecha: "2026-03-12", material: "ripio 6/25", cantidad: 10, planta: "PA04" },
    ]);
    expect(de(r.filas, "despachos")).toEqual([{ tabla: "despachos", fecha: "2026-03-12", material: "arena lavada", bateas: 3, planta: "PA04" }]);
  });

  it("un dia de la semana que no coincide con la fecha no se carga", () => {
    const r = chat("12/03/26 18:40 - Beto Test HSV: VIERNES 12/03/2026.", "PRODUCCIÓN.", "201 PAL.A.LAVADA.");
    expect(r.filas).toEqual([]);
    expect(r.avisos.join("\n")).toMatch(/viernes.*12\/03/i);
  });

  it("un despacho en paladas no se carga y avisa", () => {
    const r = chat("14/03/26 11:00 - Beto Test HSV: SABADO 14/03/2026.", "Despacho.", "6 PAL.A.LAVADA.");
    expect(de(r.filas, "despachos")).toEqual([]);
    expect(r.avisos.join("\n")).toMatch(/paladas/i);
  });

  it("ripio sin medida se toma como 6/25 y avisa", () => {
    const r = chat("12/03/26 18:40 - Beto Test HSV: JUEVES 12/03/2026.", "PRODUCCIÓN.", "40 PAL.RIPIO");
    expect(de(r.filas, "produccion")).toMatchObject([{ material: "ripio 6/25", cantidad: 40 }]);
    expect(r.avisos.join("\n")).toMatch(/ripio sin medida/i);
  });

  it("dos partes del mismo dia se suman y avisa", () => {
    const r = chat(
      "12/03/26 18:40 - Beto Test HSV: JUEVES 12/03/2026.", "DESPACHO.", "4 BATEAS A.LAVADA.",
      "14/03/26 09:00 - Beto Test HSV: DESPACHO.", "Entre jueves 12/03 a la noche y viernes 13/03.", "2 BATEAS A.LAVADA.",
    );
    expect(de(r.filas, "despachos")).toEqual([{ tabla: "despachos", fecha: "2026-03-12", material: "arena lavada", bateas: 6 }]);
    expect(r.avisos.join("\n")).toMatch(/12\/03.*se suman/i);
  });
});

describe("parte horario de la planta", () => {
  const HORARIO = [
    "13/03/26 07:10 - Caro Test HSV: Producción planta de aridos 12/03/2026",
    "7.00 se comienza el turno y se revisa generador",
    "7.10 se revisan plantas de aridos",
    "7.25 se comienza la producción con las 2 zarandas y triturador",
    "10.00 desayuno",
    "10.15 se sigue la producción con las 2 zarandas",
    "11.40 se paró compresor y viene personal del taller",
    "12.05 se busca el otro compresor",
    "12.20 se puso en marcha el otro compresor y se sigue la producción",
    "13.00 almuerzo",
    "13.30 se sigue la producción",
    "16.00 se para la producción por lluvia",
    "16.20 se hace limpieza y mantenimiento",
    "17.00 se para la planta de lavado por falta de agua, pero se sigue con el ripio",
    "18.10 se para la producción para mantenimiento",
    " 18.40 se cargo combustible para generador (*321 lts*)",
    "19.00 fin del turno",
    "Observaciones: *se paró 2 veces la producción*",
  ];

  it("arma las paradas con su motivo, sin contar desayuno ni almuerzo", () => {
    const r = chat(...HORARIO);
    expect(de(r.filas, "paradas").map((f) => f.tabla === "paradas" && [f.desde, f.hasta, f.motivo])).toEqual([
      ["11:40", "12:20", "rotura"],
      ["16:00", "16:20", "clima"],
      ["16:20", "17:00", "mantenimiento"],
      ["18:10", "19:00", "mantenimiento"],
    ]);
    expect(de(r.filas, "paradas")[0]).toMatchObject({ fecha: "2026-03-12", nota: expect.stringMatching(/compresor/) });
  });

  it("guarda el gasoil del generador y las horas de la jornada", () => {
    const r = chat(...HORARIO);
    expect(de(r.filas, "consumos")).toEqual([{ tabla: "consumos", fecha: "2026-03-12", tipo: "gasoil", cantidad: 321, unidad: "litros", nota: "generador" }]);
    expect(de(r.filas, "jornadas")).toEqual([{ tabla: "jornadas", fecha: "2026-03-12", horas: 12 }]);
  });

  it("avisa la observacion sin horario", () => {
    expect(chat(...HORARIO).avisos.join("\n")).toMatch(/12\/03.*observaci/i);
  });

  it("lee horas con am/pm pegado (7.10am, 18.48pm, 13.55pmse) y pasa pm a 24 h", () => {
    const r = chat(
      "13/03/26 19:30 - Caro Test HSV: Producción planta de aridos 14/03/2026",
      "7.00am se comienza el turno",
      "7.10am se reviso generador y se cargo combustible (96lts)",
      "7.30am se comienza la producción con las 2 zarandas",
      "1.30pm se para la producción para mantenimiento",
      "13.55pmse sigue la producción",
      "6.48pm se agrega combustible al generador (180lts)",
      "19.00pm fin del turno",
    );
    expect(r.avisos.join("\n")).not.toMatch(/sin hora/);
    expect(de(r.filas, "paradas").map((f) => f.tabla === "paradas" && [f.desde, f.hasta, f.motivo])).toEqual([["13:30", "13:55", "mantenimiento"]]);
    expect(de(r.filas, "consumos").map((f) => f.tabla === "consumos" && f.cantidad)).toEqual([96, 180]);
    expect(de(r.filas, "jornadas")).toEqual([{ tabla: "jornadas", fecha: "2026-03-14", horas: 12 }]);
  });

  it("un motivo por falta de maquinas queda como otro", () => {
    const r = chat(
      "13/03/26 19:00 - Caro Test HSV: Producción planta de aridos 13/03/2026",
      "7.00 se comienza el turno",
      "7.20 se hace limpieza porque no hay máquinas cargadoras",
      "11.00 se comienza la producción con las 2 zarandas",
      "19.00 fin del turno",
    );
    expect(de(r.filas, "paradas")).toMatchObject([{ desde: "07:20", hasta: "11:00", motivo: "otro" }]);
  });
});

describe("viajes de camion por interno", () => {
  const mov = (r: ReturnType<typeof chat>) => de(r.filas, "movimientos").map((f) => f.tabla === "movimientos" && `${f.fecha} ${f.origen} ${f.destino} ${f.cantidad}`);

  it("lee el formato de una linea y el de una linea por destino", () => {
    expect(mov(chat("12/03/26 19:00 - Dani Test HSV: 12/03 producción ZARANDA 21 viajes acopio crudo 3 viajes VL10"))).toEqual([
      "2026-03-12 VL-10 zaranda 21", "2026-03-12 VL-10 acopio 3",
    ]);
    expect(mov(chat("12/03/26 19:00 - Eli Test HSV: Camión vl 9", "22 viajes saranda", "Acopio 4", "6 viajes destape", "2 viajes de arena lavada"))).toEqual([
      "2026-03-12 VL-09 zaranda 22", "2026-03-12 VL-09 acopio 4", "2026-03-12 VL-09 destape 6", "2026-03-12 VL-09 arena lavada 2",
    ]);
  });

  it("lee el destino en una linea y los viajes en la siguiente", () => {
    expect(mov(chat("12/03/26 19:00 - Beto Test HSV: CAMION TEST  VL9", "12/03/2026. JUEVES.", "  ZARANDA", "19 VIAJES.", "  A.CRUDO.", "  5 VIAJES.", " DESACOPIO  A.LAVADA", "8 VIAJES."))).toEqual([
      "2026-03-12 VL-09 zaranda 19", "2026-03-12 VL-09 acopio 5", "2026-03-12 VL-09 desacopio arena lavada 8",
    ]);
  });

  it("una linea con otro interno es de ese camion", () => {
    expect(mov(chat("12/03/26 19:00 - Eli Test HSV: Camión vl 10", "30 viajes destape", "11 viajes de destape en el camión VL 9"))).toEqual([
      "2026-03-12 VL-10 destape 30", "2026-03-12 VL-09 destape 11",
    ]);
  });

  it("un total que no da avisa y no carga ese parte", () => {
    const r = chat("12/03/26 19:00 - Eli Test HSV: Camión vl 9 20 viajes saranda", "5 viajes acopio", "Total 28 viajes");
    expect(mov(r)).toEqual([]);
    expect(r.avisos.join("\n")).toMatch(/total 28.*25/i);
  });

  it("dos partes del mismo camion el mismo dia no se cargan y avisa", () => {
    const r = chat(
      "12/03/26 19:00 - Dani Test HSV: 12/03 producción ZARANDA 21 viajes VL 10",
      "12/03/26 19:30 - Eli Test HSV: Camión vl 10", "18 viajes saranda",
    );
    expect(mov(r)).toEqual([]);
    expect(r.avisos.join("\n")).toMatch(/VL-10.*dos partes/i);
  });

  it("las paladas sueltas no son viajes: avisa", () => {
    const r = chat("12/03/26 19:00 - Eli Test HSV: 33 paladas de crudo con la cargadora");
    expect(mov(r)).toEqual([]);
    expect(r.avisos.join("\n")).toMatch(/33 paladas/i);
  });
});

describe("viajes de agua del regador", () => {
  it("un consumo de agua por camion, con su chofer", () => {
    const r = chat(
      "12/03/26 20:00 - Fede Test HSV: 12/03",
      "-Camión regador Scania 4 viajes de agua",
      "-Camión vw regador 1 viaje de agua",
      "Chofer: Fede Test",
      "",
      "-Camion VW regador 2 viajes de agua",
      "Chofer: Gabi Test",
    );
    expect(de(r.filas, "consumos")).toEqual([
      { tabla: "consumos", fecha: "2026-03-12", tipo: "agua", cantidad: 4, unidad: "viajes", nota: "regador Scania, chofer Fede Test" },
      { tabla: "consumos", fecha: "2026-03-12", tipo: "agua", cantidad: 1, unidad: "viajes", nota: "regador VW, chofer Fede Test" },
      { tabla: "consumos", fecha: "2026-03-12", tipo: "agua", cantidad: 2, unidad: "viajes", nota: "regador VW, chofer Gabi Test" },
    ]);
  });
});

describe("asistencia y charla", () => {
  it("la asistencia se muestra pero no tiene tabla", () => {
    const r = chat("12/03/26 19:00 - Ana Test HSV: Asistencia", "Contratista 5 personas", "Propio: completo");
    expect(r.filas).toEqual([]);
    expect(r.asistencia).toEqual([{ fecha: "2026-03-12", texto: "Contratista 5 personas · Propio: completo" }]);
  });

  it("lo que no es un parte queda como sin reconocer", () => {
    const r = chat("12/03/26 19:00 - Ana Test HSV: buenas tardes a todos");
    expect(r.filas).toEqual([]);
    expect(r.sinReconocer).toEqual(["12/03 Ana Test HSV: buenas tardes a todos"]);
  });
});

describe("formatear", () => {
  it("muestra dia por dia lo que se cargaria, la asistencia, los avisos y el total por tabla", () => {
    const txt = formatear(chat(
      "11/03/26 19:00 - Ana Test HSV: Stock materiales", "300m3 arena lavada", "1100m3 6/25",
      "11/03/26 19:01 - Ana Test HSV: Asistencia", "Propio completo",
      "11/03/26 19:05 - Eli Test HSV: Camión vl 9 20 viajes saranda", "5 viajes acopio", "Total 28 viajes",
    ));
    expect(txt).toContain("11/03\n  Stock (m3): arena lavada 300 · ripio 6/25 1100\n  Asistencia (no se guarda): Propio completo");
    expect(txt).toMatch(/Avisos.*\n.*total 28/);
    expect(txt).toContain("Filas propuestas: 2 (stock_diario 2)");
  });
});
