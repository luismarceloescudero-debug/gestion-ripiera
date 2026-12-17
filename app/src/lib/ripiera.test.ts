import { describe, expect, it } from "vitest";
import type { ResumenDia } from "./consultas";
import { agruparPlantas, armarVistaDia, esParadaDePlanta, sumarPorFecha, zarandaPorDia, type DetalleDia, type ParadaDb } from "./ripiera";

// Datos inventados con la forma del 15/12 (spec docs/specs/ripiera-hormiserv-app.md).
const resumen = (tn: number, extra: Partial<ResumenDia> = {}): ResumenDia => ({
  horas_jornada: 12, horas_produccion: 0, horas_parada: 0, paradas_por_motivo: {}, tn_producidas: tn, tn_previstas: 0,
  stock: [{ material: "arena comun", m3: 100, tn: null }], roturas_abiertas: [], ...extra,
});
const TRIT: ParadaDb = { motivo: "rotura", desde: "2026-12-15T15:45:00-03:00", hasta: "2026-12-15T19:00:00-03:00", equipo: { interno: "TRIT-PA04", tipo: "TRITURADORA" } };
const LLUVIA: ParadaDb = { motivo: "clima", desde: "2026-12-15T10:00:00-03:00", hasta: "2026-12-15T12:00:00-03:00", equipo: null };
const VIAJES = [
  { origen: "VL-09", destino: "zaranda", cantidad: 16 },
  { origen: "VL-10", destino: "Zaranda", cantidad: "53" },
  { origen: "VL-10", destino: "acopio", cantidad: 4 },
];
const CONSUMOS_PA07 = [{ tipo: "agua", cantidad: 3, unidad: "viajes" }, { tipo: "gasoil", cantidad: "234", unidad: "litros" }];
const detalle = (d: Partial<DetalleDia>): DetalleDia => ({ paradas: [], viajes: [], consumos: [], ...d });

describe("agruparPlantas", () => {
  const plantas = [{ id: "a", nombre: "Dibacco PA07" }, { id: "b", nombre: "Dibacco PA04" }, { id: "c", nombre: "Lavado de arena" }];

  it("un solo botón RIPIERA HORMISERV con Total, PA04, PA07 y Lavado adentro (dueño 16/12)", () => {
    const g = agruparPlantas(plantas);
    expect(g.map((x) => x.nombre)).toEqual(["RIPIERA HORMISERV"]);
    expect(g[0].lugares.map((l) => [l.nombre, l.plantaIds, l.parteViajes, l.anexas])).toEqual([
      ["Total", ["b", "a"], 1, [{ id: "c", nombre: "Lavado de arena" }]],
      ["Dibacco PA04", ["b"], 0.5, []], ["Dibacco PA07", ["a"], 0.5, []], ["Lavado de arena", ["c"], 0, []],
    ]);
  });

  it("«Dibaco» con una c también es parte de la Ripiera", () => {
    expect(agruparPlantas([{ id: "x", nombre: "Dibaco" }])[0].nombre).toBe("RIPIERA HORMISERV");
  });
});

describe("esParadaDePlanta", () => {
  it("sin equipo o con un equipo PLANTA para la planta; la trituradora no", () => {
    expect(esParadaDePlanta(LLUVIA)).toBe(true);
    expect(esParadaDePlanta({ ...TRIT, equipo: { interno: "PA04", tipo: "PLANTA ZARANDA" } })).toBe(true);
    expect(esParadaDePlanta(TRIT)).toBe(false);
  });
});

describe("armarVistaDia", () => {
  it("PA04: la trituradora parada no baja Trabajó y se lista como equipo que paró", () => {
    const v = armarVistaDia([resumen(0)], detalle({ paradas: [TRIT], viajes: VIAJES }), 0.5);
    expect(v).toMatchObject({ horas_jornada: 12, horas_produccion: 12, horas_parada: 0, paradas_por_motivo: {} });
    expect(v.paradas_equipo).toEqual([{ equipo: "TRIT-PA04", motivo: "rotura", horas: 3.25 }]);
  });

  it("una parada de planta sí descuenta de Trabajó", () => {
    const v = armarVistaDia([resumen(50)], detalle({ paradas: [LLUVIA, TRIT] }), 0.5);
    expect(v).toMatchObject({ horas_produccion: 10, horas_parada: 2, paradas_por_motivo: { clima: 2 } });
  });

  it("viajes a zaranda: 69 en el Total y 34,5 en cada planta; acopio solo en el Total", () => {
    const total = armarVistaDia([resumen(0), resumen(0)], detalle({ viajes: VIAJES }), 1);
    expect(total.viajes_zaranda).toBe(69);
    expect(total.viajes_otros).toEqual([{ destino: "acopio", viajes: 4 }]);
    expect(total.viajes_camion).toEqual([{ interno: "VL-09", viajes: 16 }, { interno: "VL-10", viajes: 57 }]);
    const pa04 = armarVistaDia([resumen(0)], detalle({ viajes: VIAJES }), 0.5);
    expect(pa04.viajes_zaranda).toBe(34.5);
    expect(pa04.viajes_otros).toEqual([]);
    expect(pa04.viajes_camion).toEqual([]);
  });

  it("con la migración 0015 el camión viene en interno y el origen es un lugar (pozo)", () => {
    const v = armarVistaDia([resumen(0)], detalle({ viajes: [
      { origen: "pozo", interno: "VL-09", destino: "zaranda", cantidad: 10 }, { origen: "sin dato", interno: "VL-10", destino: "zaranda", cantidad: 5 },
    ] }), 1);
    expect(v.viajes_zaranda).toBe(15);
    expect(v.viajes_camion).toEqual([{ interno: "VL-09", viajes: 10 }, { interno: "VL-10", viajes: 5 }]);
  });

  it("con viajes a zaranda y sin parte de producción, la planta trabajó la jornada", () => {
    expect(armarVistaDia([resumen(0)], detalle({ viajes: VIAJES }), 0.5).horas_produccion).toBe(12);
    expect(armarVistaDia([resumen(0)], detalle({}), 0.5).horas_produccion).toBe(0);
  });

  it("Lavado no recibe los viajes de la zaranda", () => {
    expect(armarVistaDia([resumen(0)], detalle({ viajes: VIAJES }), 0).viajes_zaranda).toBe(0);
  });

  it("Total: tn = PA04 + PA07 sin volver a partir; la parada repetida en las dos cuenta una vez", () => {
    const v = armarVistaDia([resumen(100), resumen(100)], detalle({ paradas: [LLUVIA, LLUVIA, TRIT] }), 1);
    expect(v.tn_producidas).toBe(200);
    expect(v).toMatchObject({ horas_jornada: 12, horas_parada: 2, horas_produccion: 10 });
    expect(v.paradas_equipo).toEqual([{ equipo: "TRIT-PA04", motivo: "rotura", horas: 3.25 }]);
    expect(v.stock).toEqual([{ material: "arena comun", m3: 100, tn: null }]);
  });

  it("agua en viajes y gasoil en litros; sin consumos da 0", () => {
    expect(armarVistaDia([resumen(0)], detalle({ consumos: CONSUMOS_PA07 }), 0.5)).toMatchObject({ agua_viajes: 3, gasoil_litros: 234 });
    expect(armarVistaDia([resumen(0)], detalle({}), 0.5)).toMatchObject({ agua_viajes: 0, gasoil_litros: 0 });
  });

  it("sin resúmenes no se rompe", () => {
    expect(armarVistaDia([], detalle({}), 1)).toMatchObject({ horas_jornada: 0, tn_producidas: 0, stock: [] });
  });
});

describe("armarVistaDia con el Lavado en el Total", () => {
  const lavado = { id: "c", nombre: "Lavado de arena", resumen: resumen(40, { stock: [{ material: "arena lavada", m3: 50, tn: null }] }) };
  const paradaLavado: ParadaDb = { ...LLUVIA, plantaId: "c" };

  it("las tn del Lavado no se suman: van aparte; su parada va a Equipos que pararon", () => {
    const v = armarVistaDia([resumen(100), resumen(100)], detalle({ paradas: [paradaLavado] }), 1, [lavado]);
    expect(v.tn_producidas).toBe(200);
    expect(v.anexas_tn).toEqual([{ nombre: "Lavado de arena", tn: 40 }]);
    expect(v).toMatchObject({ horas_parada: 0, horas_produccion: 12, paradas_por_motivo: {} });
    expect(v.paradas_equipo).toEqual([{ equipo: "Lavado de arena", motivo: "clima", horas: 2 }]);
  });

  it("el stock del Total junta los materiales de las zarandas y del Lavado", () => {
    const v = armarVistaDia([resumen(0), resumen(0)], detalle({}), 1, [lavado]);
    expect(v.stock.map((s) => s.material)).toEqual(["arena comun", "arena lavada"]);
  });
});

describe("Histórico", () => {
  it("sumarPorFecha suma las tn de las dos plantas día por día", () => {
    expect(sumarPorFecha([[{ fecha: "2026-12-15", tn: 10 }], [{ fecha: "2026-12-14", tn: 3 }, { fecha: "2026-12-15", tn: 5 }]]))
      .toEqual([{ fecha: "2026-12-14", tn: 3 }, { fecha: "2026-12-15", tn: 15 }]);
  });

  it("zarandaPorDia cuenta solo la zaranda y aplica la parte", () => {
    const filas = [{ fecha: "2026-12-15", destino: "zaranda", cantidad: 69 }, { fecha: "2026-12-15", destino: "acopio", cantidad: 4 }];
    expect(zarandaPorDia(filas, 1)).toEqual({ "2026-12-15": 69 });
    expect(zarandaPorDia(filas, 0.5)).toEqual({ "2026-12-15": 34.5 });
  });
});

describe("armarVistaDia · cada dato con su equipo (bloque 2)", () => {
  const VIAJES_RUTA = [
    { origen: "pozo", interno: "VL-09", destino: "Zaranda", cantidad: 35 },
    { origen: "pozo", interno: "VL-09", destino: "destape", cantidad: 25 },
    { origen: "pozo", interno: "VL-10", destino: "zaranda", cantidad: "40" },
    { origen: "pozo", interno: "VL-10", destino: "destape", cantidad: 35 },
  ];

  it("viajes_ruta: camión × origen × destino, ordenado por camión y destino, sumando repetidos", () => {
    const v = armarVistaDia([resumen(0)], detalle({ viajes: [...VIAJES_RUTA, { origen: "pozo", interno: "VL-09", destino: "destape", cantidad: 5 }] }), 1);
    expect(v.viajes_ruta).toEqual([
      { interno: "VL-09", origen: "pozo", destino: "destape", viajes: 30 }, { interno: "VL-09", origen: "pozo", destino: "zaranda", viajes: 35 },
      { interno: "VL-10", origen: "pozo", destino: "destape", viajes: 35 }, { interno: "VL-10", origen: "pozo", destino: "zaranda", viajes: 40 },
    ]);
  });

  it("sin la columna interno el camión es el origen y el lugar queda en null", () => {
    expect(armarVistaDia([resumen(0)], detalle({ viajes: VIAJES }), 1).viajes_ruta[0]).toEqual({ interno: "VL-09", origen: null, destino: "zaranda", viajes: 16 });
  });

  it("en una sola planta (parte de viajes < 1) no hay viajes_ruta, igual que viajes_camion", () => {
    expect(armarVistaDia([resumen(0)], detalle({ viajes: VIAJES_RUTA }), 0.5).viajes_ruta).toEqual([]);
  });

  it("gasoil y agua por equipo; sin equipo se dice null (equipo sin informar)", () => {
    const consumos = [
      { tipo: "gasoil", cantidad: 120, unidad: "litros", equipo: { interno: "CF-27" } },
      { tipo: "gasoil", cantidad: "80", unidad: "litros", equipo: null },
      { tipo: "gasoil", cantidad: 30, unidad: "litros", equipo: [{ interno: "CF-27" }] },
      { tipo: "agua", cantidad: 5, unidad: "viajes", equipo: { interno: "MX-63" } },
    ];
    const v = armarVistaDia([resumen(0)], detalle({ consumos }), 1);
    expect(v.gasoil_por_equipo).toEqual([{ equipo: "CF-27", litros: 150 }, { equipo: null, litros: 80 }]);
    expect(v.agua_por_equipo).toEqual([{ equipo: "MX-63", viajes: 5 }]);
    expect(v).toMatchObject({ gasoil_litros: 230, agua_viajes: 5 });
  });

  it("consumos sin la clave equipo (datos viejos) quedan como equipo sin informar", () => {
    expect(armarVistaDia([resumen(0)], detalle({ consumos: CONSUMOS_PA07 }), 0.5).gasoil_por_equipo).toEqual([{ equipo: null, litros: 234 }]);
  });
});
