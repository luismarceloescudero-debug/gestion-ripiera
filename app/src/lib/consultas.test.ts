import { describe, expect, it } from "vitest";
import { armarChat, armarFlota, armarPesadas, armarRequerimientoDia, filtrarEquipos, traerTodo, type EquipoFila, type GuiaDb, type PesadaDb, type RegistroDb } from "./consultas";

const pesada = (numero: number, patente: string, netoKg: number, apertura = "2026-11-17T10:00:00-03:00"): PesadaDb => ({
  numero, producto: "RIPIO 06/20", patente, chofer: "X", neto_kg: netoKg, apertura,
});
const guia = (patente: string, ejes: 2 | 5 | 6, fecha: string): GuiaDb => ({ patente, ejes, fecha });

describe("armarPesadas", () => {
  it("30.780 kg con guia de 5 ejes queda por debajo del tope de 42 tn", () => {
    const [p] = armarPesadas([pesada(1, "TST001", 30780)], [guia("TST001", 5, "2026-11-17")]);
    expect(p).toMatchObject({ ejes: 5, tope: 42, estado: "por_debajo" });
  });

  it("42.001 kg con 5 ejes se pasa del tope", () => {
    const [p] = armarPesadas([pesada(1, "TST001", 42001)], [guia("TST001", 5, "2026-11-17")]);
    expect(p.estado).toBe("excedido");
  });

  it("45.000 kg con 6 ejes esta justo en el tope", () => {
    const [p] = armarPesadas([pesada(1, "TST002", 45000)], [guia("TST002", 6, "2026-11-17")]);
    expect(p).toMatchObject({ tope: 45, estado: "ok" });
  });

  it("guia de 2 ejes (volcador VL-11) usa el tope de 15 tn y no rompe la pantalla", () => {
    const [p] = armarPesadas([pesada(1, "OJV377", 16000)], [guia("OJV377", 2, "2026-11-17")]);
    expect(p).toMatchObject({ ejes: 2, tope: 15, estado: "excedido" });
  });

  it("sin guia para la patente no se puede evaluar", () => {
    const [p] = armarPesadas([pesada(1, "ZZZ999", 30000)], [guia("TST001", 5, "2026-11-17")]);
    expect(p).toMatchObject({ ejes: null, tope: null, estado: "sin_guia" });
  });

  it("usa la guia mas reciente que no sea posterior a la pesada", () => {
    const guias = [guia("TST001", 6, "2026-11-01"), guia("TST001", 5, "2026-11-10"), guia("TST001", 6, "2026-11-20")];
    const [p] = armarPesadas([pesada(1, "TST001", 40000)], guias);
    expect(p.ejes).toBe(5);
  });
});

const reg = (equipo_id: string, fecha: string, tipo: string, extra: Partial<RegistroDb> = {}): RegistroDb => ({
  equipo_id, fecha, tipo, cantidad: null, servicio: null, km: null, horas: null, creada_en: `${fecha}T12:00:00Z`, ...extra,
});

describe("armarFlota", () => {
  const equipos = [
    { id: "t1", interno: "TR-90", tipo: "CAMIÓN" },
    { id: "t2", interno: "TR-91", tipo: "CAMIÓN" },
    { id: "b1", interno: "BA-90", tipo: "BATEA" },
  ];

  it("marca hoy, toma el ultimo km y las ultimas horas aunque esten en registros distintos, y el ultimo service", () => {
    const filas = armarFlota(equipos, [
      reg("t1", "2026-11-16", "lectura", { km: 85000 }),
      reg("t1", "2026-11-17", "lectura", { horas: 3200 }),
      reg("t1", "2026-11-10", "service", { servicio: "Frenos" }),
      reg("t1", "2026-11-17", "service", { servicio: "Filtros" }),
      reg("t1", "2026-11-17", "combustible", { cantidad: 120 }),
    ], "2026-11-17");
    expect(filas.find((f) => f.interno === "TR-90")).toEqual({
      id: "t1", interno: "TR-90", tipo: "CAMIÓN", hoy: true, ultimaCarga: "2026-11-17",
      ultimoKm: 85000, ultimasHoras: 3200, ultimoService: { servicio: "Filtros", fecha: "2026-11-17" },
    });
  });

  it("un equipo sin registros queda con todo en null y hoy false", () => {
    const f = armarFlota(equipos, [], "2026-11-17").find((x) => x.interno === "TR-91")!;
    expect(f).toMatchObject({ hoy: false, ultimaCarga: null, ultimoKm: null, ultimasHoras: null, ultimoService: null });
  });

  it("una carga de ayer no cuenta como hoy", () => {
    const f = armarFlota(equipos, [reg("b1", "2026-11-16", "aceite", { cantidad: 4 })], "2026-11-17").find((x) => x.interno === "BA-90")!;
    expect(f).toMatchObject({ hoy: false, ultimaCarga: "2026-11-16" });
  });

  it("ordena por tipo y despues por interno", () => {
    expect(armarFlota(equipos, [], "2026-11-17").map((f) => f.interno)).toEqual(["BA-90", "TR-90", "TR-91"]);
  });

describe("traerTodo", () => {
  const pagina = (desde: number, hasta: number) => Array.from({ length: hasta - desde + 1 }, (_, i) => desde + i);
  it("junta las paginas hasta que una viene incompleta", async () => {
    const pedidas: number[][] = [];
    const todo = await traerTodo(async (d, h) => { pedidas.push([d, h]); return pagina(d, Math.min(h, 24)); }, 10);
    expect(todo).toHaveLength(25);
    expect(pedidas).toEqual([[0, 9], [10, 19], [20, 29]]);
  });
  it("si la ultima pagina viene justa pide una mas y termina", async () => {
    const todo = await traerTodo(async (d, h) => (d >= 20 ? [] : pagina(d, h)), 10);
    expect(todo).toHaveLength(20);
  });
  it("respeta el maximo de paginas", async () => {
    const todo = await traerTodo(async (d, h) => pagina(d, h), 10, 3);
    expect(todo).toHaveLength(30);
  });
});
});

describe("armarRequerimientoDia", () => {
  it("convierte los numeros que llegan como texto, calcula viajes con la receta y compara con la produccion", () => {
    const d = armarRequerimientoDia(
      [{ planta_hormigon: "Norte", concepto: "requerido", material: null, viajes: null, m3_hormigon: "300", creada_en: "2026-11-17T20:00:00Z" }],
      [{ material: "Arena lavada", m3_por_m3: "0.5" }],
      [{ material: "arena lavada", cantidad: "3", unidad: "bateas" }],
    );
    expect(d.plantas).toEqual([{ planta: "Norte", m3Hormigon: 300 }]);
    expect(d.comparacion).toEqual([{ material: "Arena lavada", requerido: 8, enPlanta: 0, producido: 3, faltan: 5, cumplido: false }]);
  });
  it("sin recetas avisa y no calcula viajes", () => {
    const d = armarRequerimientoDia([{ planta_hormigon: "Norte", concepto: "requerido", material: null, viajes: null, m3_hormigon: 50, creada_en: "2026-11-17T20:00:00Z" }], [], []);
    expect(d).toMatchObject({ sinReceta: true, comparacion: [] });
  });
});

describe("armarChat", () => {
  it("arma el informe sin nombres: el autor es un id opaco y no sale en el resultado", () => {
    const c = armarChat([
      { texto: "3 bateas TR-18", recibido_en: "2026-11-03T13:00:00Z", persona_id: "uuid-1" },
      { texto: "paro por lluvia", recibido_en: "2026-11-03T14:00:00Z", persona_id: null },
    ], ["TR-18"]);
    expect(c).toMatchObject({ mensajes: 2, autores: 2, internos: [{ interno: "TR-18", menciones: 1 }] });
    expect(JSON.stringify(c)).not.toMatch(/uuid-1|lluvia/);
  });
});

describe("filtrarEquipos", () => {
  // Datos inventados.
  const e = (interno: string, estado: EquipoFila["estado"], ubicacion = "Mendoza"): EquipoFila =>
    ({ id: interno, interno, tipo: "X", marca: null, modelo: null, dominio: null, ubicacion, estado });
  const lista = [e("A-1", "operativo"), e("A-2", "en_reparacion"), e("A-3", "baja", "San Juan"), e("A-4", "operativo", "San Juan")];
  it("solo operativos deja los que andan; con problemas, el resto; ubicacion filtra por lugar", () => {
    expect(filtrarEquipos(lista, { soloOperativos: true }).map((x) => x.interno)).toEqual(["A-1", "A-4"]);
    expect(filtrarEquipos(lista, { soloConProblemas: true }).map((x) => x.interno)).toEqual(["A-2", "A-3"]);
    expect(filtrarEquipos(lista, { ubicacion: "San Juan", soloOperativos: true }).map((x) => x.interno)).toEqual(["A-4"]);
    expect(filtrarEquipos(lista)).toHaveLength(4);
  });
});
