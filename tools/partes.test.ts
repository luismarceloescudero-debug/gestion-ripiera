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

  it("ripio sin medida se toma como 6/25 sin avisar (regla del dueño)", () => {
    const r = chat("12/03/26 18:40 - Beto Test HSV: JUEVES 12/03/2026.", "PRODUCCIÓN.", "40 PAL.RIPIO");
    expect(de(r.filas, "produccion")).toMatchObject([{ material: "ripio 6/25", cantidad: 40 }]);
    expect(r.avisos).toEqual([]);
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
  const mov = (r: ReturnType<typeof chat>) => de(r.filas, "movimientos").map((f) => f.tabla === "movimientos" && `${f.fecha} ${f.interno} ${f.destino} ${f.cantidad}`);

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
      { tabla: "consumos", fecha: "2026-03-12", tipo: "agua", cantidad: 4, unidad: "viajes", nota: "regador Scania, chofer Fede Test", interno: "MX-63" },
      { tabla: "consumos", fecha: "2026-03-12", tipo: "agua", cantidad: 1, unidad: "viajes", nota: "regador VW, chofer Fede Test", interno: "MX-89" },
      { tabla: "consumos", fecha: "2026-03-12", tipo: "agua", cantidad: 2, unidad: "viajes", nota: "regador VW, chofer Gabi Test", interno: "MX-89" },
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

describe("reglas del dueño para el chat viejo (15/12)", () => {
  const prod = (r: ReturnType<typeof chat>) => de(r.filas, "produccion");

  it("paladas sin material en el parte son crudo, repartido entre las dos Dibacco", () => {
    const r = chat("18/03/26 17:10 - Beto Test HSV: MIERCOLES 18/03/2026.", "PRODUCCIÓN:", " *PLANTA LAVADO.*", "    70 PALADAS.");
    expect(prod(r)).toEqual([{ tabla: "produccion", fecha: "2026-03-18", material: "crudo", cantidad: 70 }]);
    expect(r.consultas).toEqual([]);
  });

  it("la batea nunca es producción: no se carga y va a consultas por autor (¿es despacho?)", () => {
    const r = chat("18/03/26 17:10 - Beto Test HSV: MIERCOLES 18/03/2026.", "PRODUCCIÓN.", "  12 BATEAS RIPIO...", "DESPACHO.", "3 BATEAS A LAV.");
    expect(prod(r)).toEqual([]);
    expect(de(r.filas, "despachos")).toEqual([{ tabla: "despachos", fecha: "2026-03-18", material: "arena lavada", bateas: 3 }]);
    expect(r.consultas).toHaveLength(1);
    expect(r.consultas[0]).toMatchObject({ autor: "Beto Test HSV", fecha: "2026-03-18", hora: "17:10", tipo: "dato" });
    expect(r.consultas[0].texto).toContain("12 BATEAS RIPIO");
    expect(r.consultas[0].preguntas.join(" ")).toMatch(/12 bateas ripio.*despacho/i);
  });

  it("viajes a otra planta dentro del despacho no se cargan como bateas: consulta", () => {
    const r = chat("18/03/26 17:10 - Beto Test HSV: DESPACHO.", "PLANTA HORMIGON.", "6 VIAJES RIPIO 6/25", " DE 18 Mt3.cada uno");
    expect(de(r.filas, "despachos")).toEqual([]);
    expect(r.consultas[0].preguntas.join(" ")).toMatch(/6 viajes ripio/i);
  });

  it("un renglón con números que no se entiende dentro del parte no se pierde: consulta", () => {
    const r = chat("18/03/26 17:10 - Beto Test HSV: DESPACHO.", "4 BATEAS A.LAVADA.", "Quedaron 2 bateas de ripio");
    expect(de(r.filas, "despachos")).toHaveLength(1);
    expect(r.consultas[0].preguntas.join(" ")).toMatch(/quedaron 2/i);
  });

  it("paladas sueltas: con material van a ese material, sin material son crudo", () => {
    const r = chat(
      "18/03/26 03:40 - Sole Test HSV: 61 paladas arena lavada",
      "19/03/26 15:00 - Tito Test: Planta d lavado", "77 palada",
    );
    expect(prod(r)).toEqual([
      { tabla: "produccion", fecha: "2026-03-18", material: "arena lavada", cantidad: 61 },
      { tabla: "produccion", fecha: "2026-03-19", material: "crudo", cantidad: 77 },
    ]);
    expect(r.avisos).toEqual([]);
  });

  it("un total de paladas que no cierra va a consultas (la arena sin aclarar ya es común: dueño, 16/12)", () => {
    const r = chat("20/03/26 20:30 - Tito Test: Planta de lavado..", "41 paladas con arena 05 hasta el almuerzo", "21 paladas arena 07", "Total 61 paladas");
    expect(prod(r)).toEqual([]);
    expect(r.consultas[0].preguntas.join(" ")).toMatch(/total 61 pero suma 62/i);
  });

  it("las paladas con la cargadora siguen sin cargarse (decisión del 09/12)", () => {
    const r = chat("12/03/26 19:00 - Eli Test HSV: 33 paladas de crudo con la cargadora");
    expect(r.filas).toEqual([]);
    expect(r.consultas[0].preguntas.join(" ")).toMatch(/33 paladas/i);
  });

  it("una novedad debajo de las paladas no se descarta: consulta", () => {
    const r = chat("18/03/26 03:40 - Sole Test HSV: 51 paladas arena lavada", "Revisar tablero no funciona tornillo test");
    expect(prod(r)).toHaveLength(1);
    expect(r.consultas[0].preguntas.join(" ")).toMatch(/tablero/i);
  });

  it("parada sin hora: desde la hora del mensaje (1 h aproximada) y se pregunta cuánto duró", () => {
    const r = chat("18/03/26 10:15 - Sole Test HSV: Se paró la planta por rotura de cinta test");
    expect(de(r.filas, "paradas")).toEqual([{ tabla: "paradas", fecha: "2026-03-18", desde: "10:15", hasta: "11:15", motivo: "rotura", nota: "hora del mensaje, duración sin dato (1 h aprox.): Se paró la planta por rotura de cinta test" }]);
    expect(r.consultas[0].preguntas.join(" ")).toMatch(/cuánto duró/i);
  });

  it("parada sin hora publicada al final del turno: no se carga, consulta", () => {
    const r = chat("18/03/26 19:40 - Sole Test HSV: Se paró la planta por rotura de cinta test");
    expect(de(r.filas, "paradas")).toEqual([]);
    expect(r.consultas[0].preguntas.join(" ")).toMatch(/final del turno/i);
  });

  it("lo que no se carga queda como consulta con autor, fecha, hora y texto", () => {
    const r = chat("12/03/26 18:40 - Beto Test HSV: VIERNES 12/03/2026.", "PRODUCCIÓN.", "201 PAL.A.LAVADA.");
    expect(r.consultas).toEqual([{ autor: "Beto Test HSV", fecha: "2026-03-12", hora: "18:40", tipo: "dato", texto: "VIERNES 12/03/2026.\nPRODUCCIÓN.\n201 PAL.A.LAVADA.", preguntas: [expect.stringMatching(/viernes/i)] }]);
  });

  it("la charla no es consulta; un texto que no se entiende sí, y las fotos van aparte", () => {
    const r = chat(
      "12/03/26 19:00 - Ana Test HSV: Ok entendido",
      "12/03/26 19:01 - Ana Test HSV: 👍👍",
      "12/03/26 19:02 - Ana Test HSV: el lunes llega el repuesto test",
      "12/03/26 19:03 - Ana Test HSV: IMG-20260312-WA0001.jpg (archivo adjunto)",
    );
    expect(r.charla).toBe(2);
    expect(r.consultas.map((c) => c.tipo)).toEqual(["dato", "adjunto"]);
    expect(r.consultas[0].texto).toBe("el lunes llega el repuesto test");
  });
});

describe("formatos del chat viejo dentro del parte", () => {
  it("el material en un renglón y las paladas en el siguiente: no es crudo", () => {
    const r = chat("07/04/26 19:10 - Beto Test HSV: MARTES 07/04/26", "PRODUCCIÓN.", " ARENA.LAVADA.", "    81 PALADAS.", " RIPIO 6/25.", "    91 PALADAS.", "PLANTA LAVADORA.", "200 PALADAS.");
    expect(de(r.filas, "produccion")).toEqual([
      { tabla: "produccion", fecha: "2026-04-07", material: "arena lavada", cantidad: 81 },
      { tabla: "produccion", fecha: "2026-04-07", material: "ripio 6/25", cantidad: 91 },
      { tabla: "produccion", fecha: "2026-04-07", material: "crudo", cantidad: 200 },
    ]);
    expect(r.consultas).toEqual([]);
  });

  it("el material antes del número (a lavada 8 bateas) y el stock en m3 dentro del parte", () => {
    const r = chat("07/04/26 19:10 - Beto Test HSV: MARTES 07/04/26", "DESPACHO.", "a lavada : 8 bateas", "STOCK 07/04/26", "A.LAVADA.      3601 MT3.", "RIPIO 6/25   1201 MT3", "EQUIPOS.", "KTSU 320.", "CAT950.", "VL10.");
    expect(de(r.filas, "despachos")).toEqual([{ tabla: "despachos", fecha: "2026-04-07", material: "arena lavada", bateas: 8 }]);
    expect(de(r.filas, "stock_diario")).toEqual([
      { tabla: "stock_diario", fecha: "2026-04-07", material: "arena lavada", m3: 3601 },
      { tabla: "stock_diario", fecha: "2026-04-07", material: "ripio 6/25", m3: 1201 },
    ]);
    expect(r.consultas).toEqual([]);
  });

  it("un parte de viajes del camión con «Producción:» sigue siendo de viajes", () => {
    const r = chat("08/04/26 19:03 - Tito Test: 08/04", "Producción:", "VL10", "ZARANDA 22 viajes", "Acopio crudo 9");
    expect(de(r.filas, "movimientos")).toEqual([
      { tabla: "movimientos", fecha: "2026-04-08", interno: "VL-10", destino: "zaranda", cantidad: 22 },
      { tabla: "movimientos", fecha: "2026-04-08", interno: "VL-10", destino: "acopio", cantidad: 9 },
    ]);
  });
});

describe("respuestas del dueño (16/12)", () => {
  const prod = (r: ReturnType<typeof chat>) => de(r.filas, "produccion");

  it("arena sin aclarar es común; lavada solo si lo dice", () => {
    const r = chat("14/04/26 19:00 - Ana Test HSV: Stock 14/04", "Arena: 2050 m3", "Arena lavada: 900 m3");
    expect(de(r.filas, "stock_diario")).toEqual([
      { tabla: "stock_diario", fecha: "2026-04-14", material: "arena comun", m3: 2050 },
      { tabla: "stock_diario", fecha: "2026-04-14", material: "arena lavada", m3: 900 },
    ]);
    expect(r.consultas).toEqual([]);
    const p = chat("14/04/26 19:00 - Sole Test HSV: 40 paladas arena");
    expect(prod(p)).toEqual([{ tabla: "produccion", fecha: "2026-04-14", material: "arena comun", cantidad: 40 }]);
    expect(p.consultas).toEqual([]);
  });

  it("«PLANTA LAVADO N paladas» en un renglón es crudo que va a la zaranda", () => {
    const r = chat("14/04/26 19:00 - Beto Test HSV: MARTES 14/04/26", "PRODUCCIÓN.", "PLANTA LAVADO 120 PALADAS.", "PLANTA LAVADORA: 30 PALADAS");
    expect(prod(r)).toEqual([{ tabla: "produccion", fecha: "2026-04-14", material: "crudo", cantidad: 150 }]);
    expect(r.consultas).toEqual([]);
  });

  it("«RIPIO 6/30» no existe: es 6/25", () => {
    const r = chat("14/04/26 19:00 - Beto Test HSV: MARTES 14/04/26", "PRODUCCIÓN.", "RIPIO 6/30.", "50 PALADAS.", "STOCK", "RIPIO 6/30 1200 MT3");
    expect(prod(r)).toEqual([{ tabla: "produccion", fecha: "2026-04-14", material: "ripio 6/25", cantidad: 50 }]);
    expect(de(r.filas, "stock_diario")).toEqual([{ tabla: "stock_diario", fecha: "2026-04-14", material: "ripio 6/25", m3: 1200 }]);
    expect(r.consultas).toEqual([]);
  });

  it("«pozo» es el origen del crudo, no un destino: ese renglón va a consulta (dueño, 16/12)", () => {
    const r = chat("14/04/26 19:00 - Eli Test HSV: Camión vl 10", "30 viajes pozo", "12 viajes zaranda");
    expect(de(r.filas, "movimientos")).toEqual([{ tabla: "movimientos", fecha: "2026-04-14", interno: "VL-10", destino: "zaranda", cantidad: 12 }]);
    expect(r.consultas[0].preguntas.join(" ")).toMatch(/30 viajes pozo.*adónde/i);
  });

  it("la grilla es la parrilla de descarga de las Dibacco: viajes a la grilla son a la zaranda", () => {
    const r = chat("14/04/26 19:00 - Eli Test HSV: Camión vl 10", "8 viajes grilla");
    expect(de(r.filas, "movimientos")).toEqual([{ tabla: "movimientos", fecha: "2026-04-14", interno: "VL-10", destino: "zaranda", cantidad: 8 }]);
  });

  it("las horas trabajadas de los equipos son actividad: no dan viajes, agua ni paladas", () => {
    const r = chat(
      "14/04/26 19:52 - Max Test HSV: Horas trabajadas de los equipos ",
      "Ex 01: 7.00 a 18.15 (pozo)", "CF 27: fuera de servicio", "VL 10: 7.00 a 18.30 (pozo)",
      "VL 09: 7.00 a 12.20 (desacopio arena lavada) 12.20 a 14.20 (fuera de servicio) 14.20 a 18.30 (pozo)",
      "MX 63 regador: 7.30 a 14.45 (buscar agua)",
    );
    expect(r.filas.filter((f) => f.tabla !== "tramos")).toEqual([]);
    expect(r.consultas).toEqual([]);
  });

  it("el parte de actividad por hora no da paladas aunque nombre la producción", () => {
    const r = chat("14/04/26 19:35 - Max Test HSV: Producción planta de aridos 14/04/2026", "7.00 se comienza el turno", "7.20 se comienza la producción con 2 zarandas, 40 paladas", "19.00 fin del turno");
    expect(prod(r)).toEqual([]);
    expect(de(r.filas, "movimientos")).toEqual([]);
  });
});

describe("tramos horarios (horas reales, spec docs/specs/horas-reales.md)", () => {
  // Datos inventados con la forma del parte del 15/12.
  const HORARIO = [
    "14/04/26 19:35 - Max Test HSV: Producción planta de aridos 14/04/2026",
    "7.00 se comienza el turno y se revisa generador",
    "7.10 se revisan plantas de aridos",
    "7.20 se comienza la producción de aridos con las 2 zarandas y triturador",
    "10.00 desayuno",
    "10.15 se sigue la producción con las 2 zarandas y triturador",
    "13.00 almuerzo",
    "13.30 se sigue la producción con las 2 zarandas y triturador",
    "15.45 se para triturador porque la cinta de triturado dejo de funcionar (reductor se rompió)",
    "18.00 se para la producción para mantenimiento",
    "18.30 se cargo combustible para generador (234 LTS)",
    "19.00 fin del turno",
  ];
  const HORAS = [
    "14/04/26 19:52 - Max Test HSV: Horas trabajadas de los equipos ",
    "Ex 01: 7.00 a 18.15 (pozo)",
    "CF 27: fuera de servicio ",
    "VL 09: 7.00 a 12.20 (desacopio arena lavada) 12.20 a 14.20 (fuera de servicio por problema eléctrico) 14.20 a 18.30 (pozo)",
    "MX 63 regador: 7.30 a 14.45 (buscar agua)",
  ];
  type T = Extract<Fila, { tabla: "tramos" }>;
  const tramos = (r: ReturnType<typeof chat>, equipo?: string) =>
    de(r.filas, "tramos").filter((f): f is T => f.tabla === "tramos" && f.equipo === equipo).map((f) => `${f.desde}-${f.hasta} ${f.estado}${f.lugar ? ` ${f.lugar}` : ""}`);

  it("el horario da los tramos de la planta: revision, produccion, desayuno, almuerzo y la parada de mantenimiento", () => {
    expect(tramos(chat(...HORARIO))).toEqual([
      "07:00-07:20 mantenimiento revisión",
      "07:20-10:00 trabajando", "10:00-10:15 descanso desayuno", "10:15-13:00 trabajando", "13:00-13:30 descanso almuerzo",
      "13:30-18:00 trabajando", "18:00-19:00 mantenimiento",
    ]);
  });

  it("la trituradora trabaja con la planta hasta que se rompe; la planta sigue", () => {
    expect(tramos(chat(...HORARIO), "TRIT-PA04")).toEqual([
      "07:20-10:00 trabajando", "10:00-10:15 descanso desayuno", "10:15-13:00 trabajando", "13:00-13:30 descanso almuerzo",
      "13:30-15:45 trabajando", "15:45-19:00 rotura",
    ]);
  });

  it("las horas trabajadas dan los tramos de cada equipo, partidos por desayuno y almuerzo", () => {
    const r = chat(...HORARIO, ...HORAS);
    expect(tramos(r, "EX-01")).toEqual(["07:00-10:00 trabajando pozo", "10:00-10:15 descanso pozo", "10:15-13:00 trabajando pozo", "13:00-13:30 descanso pozo", "13:30-18:15 trabajando pozo"]);
    expect(tramos(r, "VL-09")).toEqual([
      "07:00-10:00 trabajando desacopio arena lavada", "10:00-10:15 descanso desacopio arena lavada", "10:15-12:20 trabajando desacopio arena lavada",
      "12:20-14:20 rotura", "14:20-18:30 trabajando pozo",
    ]);
    expect(tramos(r, "MX-63")).toEqual(["07:30-10:00 trabajando buscar agua", "10:00-10:15 descanso buscar agua", "10:15-13:00 trabajando buscar agua", "13:00-13:30 descanso buscar agua", "13:30-14:45 trabajando buscar agua"]);
    expect(de(r.filas, "tramos").find((f) => f.tabla === "tramos" && f.estado === "rotura" && f.equipo === "VL-09")).toMatchObject({ nota: expect.stringMatching(/problema el[eé]ctrico/) });
    expect(r.avisos.join("\n")).toMatch(/CF-27 fuera de servicio/);
    expect(r.consultas).toEqual([]);
  });

  it("sin parte de horario ese dia, los tramos van sin partir y se avisa", () => {
    const r = chat(...HORAS);
    expect(tramos(r, "EX-01")).toEqual(["07:00-18:15 trabajando pozo"]);
    expect(r.avisos.join("\n")).toMatch(/14\/04.*sin desayuno ni almuerzo/);
  });

  it("un tramo que se pisa con otro del mismo equipo se avisa", () => {
    const r = chat("14/04/26 19:52 - Max Test HSV: Horas trabajadas de los equipos", "VL 09: 7.00 a 12.20 (pozo) 12.00 a 14.20 (pozo)", "VL 10: 7.00 a 18.30 (pozo)");
    expect(r.avisos.join("\n")).toMatch(/VL-09: 12:00-14:20 se pisa con 07:00-12:20/);
  });

  it("formatear muestra los tramos por equipo", () => {
    expect(formatear(chat(...HORAS))).toMatch(/Tramos: .*EX-01 07:00-18:15 trabajando/);
  });
});

describe("ripio 6/38 es acopio, no produccion (dueño, 17/12)", () => {
  it("en produccion no se carga y queda como duda; despacho y stock de 6/38 si", () => {
    const r = chat(
      "12/03/26 18:40 - Beto Test HSV: JUEVES 12/03/2026.",
      "   PRODUCCIÓN.",
      "201 PAL.A.LAVADA.",
      "  40 RIPIO 6/38.",
      "   DESPACHO.",
      "  3 BATEAS RIPIO 6/38.",
    );
    expect(r.filas.filter((f) => f.tabla === "produccion").map((f) => f.material)).toEqual(["arena lavada"]);
    expect(r.filas.some((f) => f.tabla === "despachos" && f.material === "6.38")).toBe(true);
    expect(JSON.stringify(r.consultas)).toMatch(/6\/38.*acopio/i);
  });
  it("paladas sueltas de 6/38 tampoco son produccion", () => {
    const r = chat("12/03/26 18:40 - Beto Test HSV: 12/03 50 paladas ripio 6/38");
    expect(r.filas.filter((f) => f.tabla === "produccion")).toEqual([]);
    expect(JSON.stringify(r.consultas)).toMatch(/6\/38.*acopio/i);
  });
});
