import { describe, expect, it } from "vitest";
import { M3_POR_VIAJE, armarDia, armarRequerimiento, compararConProduccion, parsearM3PorM3, textoDia, viajesProducidos, type FilaRequerimiento } from "./requerimiento.ts";

const f = (x: Partial<FilaRequerimiento>): FilaRequerimiento => ({
  planta: "Planta Norte", concepto: "requerido", material: null, viajes: null, m3Hormigon: null, creada: "2026-11-19T20:00:00Z", ...x,
});
const RECETAS = [{ material: "Arena lavada", m3PorM3: 0.5 }, { material: "Ripio 6/30", m3PorM3: 0.7 }];

describe("armarRequerimiento", () => {
  it("un viaje son 20 m3", () => expect(M3_POR_VIAJE).toBe(20));

  it("sin recetas guarda los m3 de hormigon pero no calcula viajes", () => {
    const r = armarRequerimiento([f({ m3Hormigon: 300 })], []);
    expect(r.m3Hormigon).toBe(300);
    expect(r.sinReceta).toBe(true);
    expect(r.materiales).toEqual([]);
  });

  it("con recetas calcula viajes por material y redondea hacia arriba", () => {
    const r = armarRequerimiento([f({ m3Hormigon: 300 })], RECETAS);
    expect(r.sinReceta).toBe(false);
    expect(r.materiales).toEqual([
      { material: "Arena lavada", requerido: 8, enPlanta: 0 }, // 150 m3 / 20 = 7,5 -> 8
      { material: "Ripio 6/30", requerido: 11, enPlanta: 0 }, // 210 m3 / 20 = 10,5 -> 11
    ]);
  });

  it("suma varias plantas antes de redondear y mezcla con viajes pedidos a mano (sin importar tildes ni mayusculas)", () => {
    const r = armarRequerimiento([
      f({ planta: "A", m3Hormigon: 100 }), f({ planta: "B", m3Hormigon: 100 }),
      f({ planta: "A", material: "arena LAVADA", viajes: 2 }),
    ], RECETAS);
    expect(r.m3Hormigon).toBe(200);
    expect(r.materiales.find((m) => m.material === "Arena lavada")?.requerido).toBe(7); // 100 m3 + 40 m3 = 140 / 20
  });

  it("si una planta informa de nuevo, vale el ultimo informe", () => {
    const r = armarRequerimiento([
      f({ m3Hormigon: 300, creada: "2026-11-19T20:00:00Z" }), f({ m3Hormigon: 100, creada: "2026-11-19T21:00:00Z" }),
      f({ material: "Ripio", viajes: 9, creada: "2026-11-19T20:00:00Z" }), f({ material: "ripio", viajes: 4, creada: "2026-11-19T22:00:00Z" }),
    ], []);
    expect(r.m3Hormigon).toBe(100);
    expect(r.materiales).toEqual([{ material: "Ripio", requerido: 4, enPlanta: 0 }]);
  });

  it("lo que hay en planta queda aparte y no suma al requerido", () => {
    const r = armarRequerimiento([f({ concepto: "en_planta", material: "Granza", viajes: 5 })], []);
    expect(r.materiales).toEqual([{ material: "Granza", requerido: 0, enPlanta: 5 }]);
  });

  it("ignora recetas con cero o negativas y filas vacias", () => {
    const r = armarRequerimiento([f({ m3Hormigon: 40 }), f({})], [{ material: "X", m3PorM3: 0 }]);
    expect(r.materiales).toEqual([]);
    expect(r.sinReceta).toBe(true);
  });
});

describe("viajesProducidos", () => {
  it("bateas son viajes, m3 se divide por 20 y paladas o tn se avisan sin convertir", () => {
    const r = viajesProducidos([
      { material: "arena lavada", cantidad: 3, unidad: "bateas" }, { material: "Arena Lavada", cantidad: 40, unidad: "m3" },
      { material: "ripio 6/30", cantidad: 50, unidad: "paladas" }, { material: "ripio 6/30", cantidad: 100, unidad: "tn" },
    ]);
    expect(r.porMaterial).toEqual([{ material: "arena lavada", viajes: 5 }]);
    expect(r.sinConvertir).toBe(2);
  });
});

describe("compararConProduccion", () => {
  it("calcula lo que falta y marca lo cumplido", () => {
    const req = armarRequerimiento([f({ material: "Arena lavada", viajes: 8 }), f({ material: "Ripio", viajes: 3 })], []);
    const c = compararConProduccion(req, [{ material: "arena lavada", viajes: 5 }, { material: "estabilizado", viajes: 2 }]);
    expect(c).toEqual([
      { material: "Arena lavada", requerido: 8, enPlanta: 0, producido: 5, faltan: 3, cumplido: false },
      { material: "Ripio", requerido: 3, enPlanta: 0, producido: 0, faltan: 3, cumplido: false },
    ]);
  });
  it("cumplido cuando se produjo igual o mas, y faltan nunca es negativo", () => {
    const req = armarRequerimiento([f({ material: "Ripio", viajes: 3 })], []);
    expect(compararConProduccion(req, [{ material: "ripio", viajes: 4 }])[0]).toMatchObject({ faltan: 0, cumplido: true });
  });
});

describe("parsearM3PorM3", () => {
  it("acepta coma o punto y entre 0 (sin incluir) y 5", () => {
    expect(parsearM3PorM3("0,45")).toBe(0.45);
    expect(parsearM3PorM3(" 0.7 ")).toBe(0.7);
    expect(parsearM3PorM3("1")).toBe(1);
    for (const mal of ["0", "-1", "5,1", "abc", "", "1,2,3"]) expect(parsearM3PorM3(mal)).toBeNull();
  });
});

describe("armarDia y textoDia", () => {
  const filas = [f({ planta: "Norte", m3Hormigon: 300 }), f({ planta: "Sur", m3Hormigon: 20 }), f({ planta: "Sur", concepto: "en_planta", material: "Granza", viajes: 5 })];
  const prod = [{ material: "arena lavada", cantidad: 5, unidad: "bateas" }, { material: "x", cantidad: 9, unidad: "paladas" }];

  it("lista las plantas con sus m3 y compara con la produccion", () => {
    const d = armarDia(filas, RECETAS, prod);
    expect(d.plantas).toEqual([{ planta: "Norte", m3Hormigon: 300 }, { planta: "Sur", m3Hormigon: 20 }]);
    expect(d.comparacion.find((c) => c.material === "Arena lavada")).toMatchObject({ requerido: 8, producido: 5, faltan: 3 });
    expect(d.sinConvertir).toBe(1);
  });

  it("un dia futuro muestra solo los viajes pedidos y el aviso de recetas vacias", () => {
    const t = textoDia(armarDia(filas, [], prod), "2026-11-20", "2026-11-19");
    expect(t).toContain("mañana");
    expect(t).toContain("Norte: 300 m3 de hormigón");
    expect(t).toMatch(/no hay recetas/i);
    expect(t).toContain("Granza: 5 viajes en planta");
    expect(t).not.toMatch(/producidos/);
  });

  it("hoy muestra pedidos, producidos y lo que falta", () => {
    const t = textoDia(armarDia(filas, RECETAS, prod), "2026-11-19", "2026-11-19");
    expect(t).toContain("Arena lavada: pedidos 8, producidos 5, faltan 3");
    expect(t).toContain("Ripio 6/30: pedidos 12, producidos 0, faltan 12");
    expect(t).toMatch(/paladas o toneladas/);
  });

  it("sin informes lo dice", () => {
    expect(textoDia(armarDia([], RECETAS, []), "2026-11-20", "2026-11-19")).toMatch(/nadie inform/i);
  });
});

describe("redondeo de flotantes", () => {
  it("varias cargas en m3 que suman justo lo pedido cuentan como cumplido", () => {
    const req = armarRequerimiento([f({ material: "Ripio", viajes: 3 })], []);
    const prod = viajesProducidos(Array.from({ length: 3 }, () => ({ material: "ripio", cantidad: 20 * 0.1 * 10 / 3, unidad: "m3" })));
    const c = compararConProduccion(req, [{ material: "ripio", viajes: 2.9999999999999996 }])[0];
    expect(prod.porMaterial.length).toBe(1);
    expect(c).toMatchObject({ faltan: 0, cumplido: true });
  });
});

