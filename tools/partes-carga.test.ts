import { afterAll, describe, expect, it } from "vitest";
import { cerrarTodas, nuevaDb } from "../tests/db/helpers";
import { cargarPartes } from "./partes-carga";
import type { Fila, Propuesta } from "./partes";

afterAll(cerrarTodas);

// Datos inventados: no salen del chat real.
const propuesta = (...filas: Fila[]): Propuesta => ({ filas, avisos: [], asistencia: [], sinReconocer: [], consultas: [], charla: 0 });
const DIA: Fila[] = [
  { tabla: "stock_diario", fecha: "2026-03-10", material: "arena lavada", m3: 410 },
  { tabla: "produccion", fecha: "2026-03-10", material: "ripio 6/25", cantidad: 99 },
  { tabla: "despachos", fecha: "2026-03-10", material: "arena lavada", bateas: 12 },
  { tabla: "jornadas", fecha: "2026-03-10", horas: 11.5 },
  { tabla: "paradas", fecha: "2026-03-10", desde: "10:00", hasta: "11:30", motivo: "rotura", nota: "se rompe la cinta" },
  { tabla: "consumos", fecha: "2026-03-10", tipo: "gasoil", cantidad: 120, unidad: "litros", nota: "generador" },
  { tabla: "movimientos", fecha: "2026-03-10", interno: "VL-07", destino: "zaranda", cantidad: 25 },
];
const contar = async (db: Awaited<ReturnType<typeof nuevaDb>>, tabla: string) =>
  (await db.query<{ n: number }>(`select count(*)::int as n from ${tabla}`)).rows[0].n;

describe("cargarPartes", () => {
  it("guarda cada fila en su tabla, en la jornada de la planta elegida", async () => {
    const db = await nuevaDb();
    const r = await cargarPartes(db, propuesta(...DIA), "Dibacco PA07");
    expect(r.nuevas).toEqual({ stock_diario: 1, produccion: 1, despachos: 1, jornadas: 1, paradas: 1, consumos: 1, movimientos: 1, tramos: 0 });
    const j = (await db.query<{ planta: string; fecha: string; horas: string; informo: string | null }>(
      "select p.nombre as planta, j.fecha::text as fecha, j.horas_jornada::text as horas, j.informo_persona_id as informo from jornadas j join plantas p on p.id = j.planta_id")).rows;
    expect(j).toEqual([{ planta: "Dibacco PA07", fecha: "2026-03-10", horas: "11.5", informo: null }]);
    const pr = (await db.query<{ cantidad: string; unidad: string; tn: string | null }>("select cantidad::text, unidad, tn::text from produccion")).rows;
    expect(pr).toEqual([{ cantidad: "99", unidad: "paladas", tn: null }]);
    // Las tn salen al sumar: 99 paladas x 2 m3 x 1,55 tn/m3
    const tn = (await db.query<{ tn: string }>("select resumen_diario(id, '2026-03-10') ->> 'tn_producidas' as tn from plantas where nombre = 'Dibacco PA07'")).rows[0].tn;
    expect(Number(tn)).toBe(306.9);
    const pa = (await db.query<{ desde: string; hasta: string; motivo: string }>(
      "select to_char(desde at time zone 'America/Argentina/Mendoza', 'HH24:MI') as desde, to_char(hasta at time zone 'America/Argentina/Mendoza', 'HH24:MI') as hasta, motivo::text from paradas")).rows;
    expect(pa).toEqual([{ desde: "10:00", hasta: "11:30", motivo: "rotura" }]);
    const mv = (await db.query<{ interno: string; origen: string; destino: string; cantidad: string; unidad: string }>("select interno, origen, destino, cantidad::text, unidad from movimientos")).rows;
    expect(mv).toEqual([{ interno: "VL-07", origen: "sin dato", destino: "zaranda", cantidad: "25", unidad: "viajes" }]);
  });

  it("cargar dos veces no duplica nada", async () => {
    const db = await nuevaDb();
    await cargarPartes(db, propuesta(...DIA), "Dibacco PA07");
    const r = await cargarPartes(db, propuesta(...DIA), "Dibacco PA07");
    expect(Object.values(r.nuevas).reduce((a, n) => a + n, 0)).toBe(0);
    expect(r.yaEstaban).toMatchObject({ stock_diario: 1, produccion: 1, paradas: 1, movimientos: 1 });
    for (const t of ["jornadas", "stock_diario", "produccion", "despachos", "paradas", "consumos", "movimientos"]) expect(await contar(db, t)).toBe(1);
  });

  it("simular cuenta lo mismo que la carga y no escribe", async () => {
    const db = await nuevaDb();
    const s = await cargarPartes(db, propuesta(...DIA), "Dibacco PA07", { simular: true });
    expect(s.nuevas).toMatchObject({ stock_diario: 1, produccion: 1, jornadas: 1, movimientos: 1 });
    for (const t of ["jornadas", "stock_diario", "produccion", "movimientos"]) expect(await contar(db, t)).toBe(0);
  });

  it("sin parte de horario la jornada nueva queda de 12 h", async () => {
    const db = await nuevaDb();
    await cargarPartes(db, propuesta(DIA[0], DIA[1]), "Dibacco PA04");
    expect((await db.query<{ h: string }>("select horas_jornada::text as h from jornadas")).rows).toEqual([{ h: "12" }]);
  });

  it("una jornada que ya tiene producción no recibe más: se saltea con aviso", async () => {
    const db = await nuevaDb();
    await cargarPartes(db, propuesta(DIA[1]), "Dibacco PA07");
    const r = await cargarPartes(db, propuesta({ tabla: "produccion", fecha: "2026-03-10", material: "arena lavada", cantidad: 50 }), "Dibacco PA07");
    expect(r.nuevas.produccion).toBe(0);
    expect(r.avisos.join("\n")).toMatch(/10\/03.*produccion.*ya ten[ií]a/i);
    expect(await contar(db, "produccion")).toBe(1);
  });

  it("un material que no está en la base no se carga y avisa", async () => {
    const db = await nuevaDb();
    const r = await cargarPartes(db, propuesta({ tabla: "stock_diario", fecha: "2026-03-10", material: "granza fina", m3: 5 }), "Dibacco PA07");
    expect(r.nuevas.stock_diario).toBe(0);
    expect(r.avisos.join("\n")).toMatch(/granza fina/);
  });

  it("el material crudo existe en la base (paladas sin material del chat viejo)", async () => {
    const db = await nuevaDb();
    const r = await cargarPartes(db, propuesta({ tabla: "produccion", fecha: "2026-03-10", material: "crudo", cantidad: 70 }), "Dibacco PA07");
    expect(r.nuevas.produccion).toBe(1);
    expect(r.avisos).toEqual([]);
  });

  it("el agua del regador queda con su camión por el interno; un interno que no está avisa y se carga sin camión", async () => {
    const db = await nuevaDb();
    await db.query("insert into equipos(interno, tipo) values ('MX-77', 'camion regador test')");
    const r = await cargarPartes(db, propuesta(
      { tabla: "consumos", fecha: "2026-03-10", tipo: "agua", cantidad: 3, unidad: "viajes", nota: "regador VW", interno: "MX-77" },
      { tabla: "consumos", fecha: "2026-03-10", tipo: "agua", cantidad: 1, unidad: "viajes", nota: "regador Scania", interno: "MX-00" },
    ), "Dibacco PA07");
    expect(r.nuevas.consumos).toBe(2);
    const filas = (await db.query<{ nota: string; interno: string | null }>(
      "select c.nota, e.interno from consumos c left join equipos e on e.id = c.equipo_id order by c.cantidad desc")).rows;
    expect(filas).toEqual([{ nota: "regador VW", interno: "MX-77" }, { nota: "regador Scania", interno: null }]);
    expect(r.avisos.join("\n")).toMatch(/MX-00/);
  });

  it("una parada que pasa la medianoche termina al día siguiente", async () => {
    const db = await nuevaDb();
    await cargarPartes(db, propuesta({ tabla: "paradas", fecha: "2026-03-10", desde: "23:00", hasta: "01:00", motivo: "clima", nota: "lluvia" }), "Dibacco PA07");
    const h = (await db.query<{ h: string }>("select (extract(epoch from hasta - desde) / 3600)::text as h from paradas")).rows[0].h;
    expect(Number(h)).toBe(2);
  });

  it("una planta que no existe no escribe nada", async () => {
    const db = await nuevaDb();
    await expect(cargarPartes(db, propuesta(...DIA), "Planta Test")).rejects.toThrow(/planta/i);
    expect(await contar(db, "jornadas")).toBe(0);
  });
});

describe("cargarPartes en las dos plantas Dibacco", () => {
  const DOS = ["Dibacco PA07", "Dibacco PA04"];
  const porPlanta = async (db: Awaited<ReturnType<typeof nuevaDb>>, sql: string) =>
    Object.fromEntries((await db.query<{ planta: string; v: string }>(sql)).rows.map((x) => [x.planta, x.v]));
  const DE_JORNADA = (col: string, tabla: string) =>
    `select p.nombre as planta, sum(${col})::text as v from ${tabla} t join jornadas j on j.id = t.jornada_id join plantas p on p.id = j.planta_id group by 1`;

  it("reparte producción y despachos 50/50; jornada, paradas y stock van a las dos; gasoil y viajes una sola vez", async () => {
    const db = await nuevaDb();
    const r = await cargarPartes(db, propuesta(...DIA), DOS);
    expect(r.nuevas).toEqual({ stock_diario: 2, produccion: 2, despachos: 2, jornadas: 2, paradas: 2, consumos: 1, movimientos: 1, tramos: 0 });
    expect(await porPlanta(db, DE_JORNADA("cantidad", "produccion"))).toEqual({ "Dibacco PA07": "49.5", "Dibacco PA04": "49.5" });
    expect(await porPlanta(db, "select nombre as planta, resumen_diario(id, '2026-03-10') ->> 'tn_producidas' as v from plantas where nombre like 'Dibacco%'"))
      .toEqual({ "Dibacco PA07": "153.45", "Dibacco PA04": "153.45" });
    expect(await porPlanta(db, DE_JORNADA("bateas", "despachos"))).toEqual({ "Dibacco PA07": "6", "Dibacco PA04": "6" });
    expect(await porPlanta(db, DE_JORNADA("1", "paradas"))).toEqual({ "Dibacco PA07": "1", "Dibacco PA04": "1" });
    expect(await porPlanta(db, DE_JORNADA("cantidad", "consumos"))).toEqual({ "Dibacco PA07": "120" });
    expect(await porPlanta(db, "select p.nombre as planta, sum(m3)::text as v from stock_diario s join plantas p on p.id = s.planta_id group by 1"))
      .toEqual({ "Dibacco PA07": "410", "Dibacco PA04": "410" });
    expect(await porPlanta(db, "select p.nombre as planta, horas_jornada::text as v from jornadas j join plantas p on p.id = j.planta_id"))
      .toEqual({ "Dibacco PA07": "11.5", "Dibacco PA04": "11.5" });
    expect(await contar(db, "movimientos")).toBe(1);
  });

  it("lo que el mensaje dice de qué planta es va entero a esa", async () => {
    const db = await nuevaDb();
    await cargarPartes(db, propuesta(
      { tabla: "produccion", fecha: "2026-03-10", material: "ripio 6/25", cantidad: 30, planta: "PA04" },
      { tabla: "despachos", fecha: "2026-03-10", material: "arena lavada", bateas: 5, planta: "PA07" },
    ), DOS);
    expect(await porPlanta(db, DE_JORNADA("cantidad", "produccion"))).toEqual({ "Dibacco PA04": "30" });
    expect(await porPlanta(db, DE_JORNADA("bateas", "despachos"))).toEqual({ "Dibacco PA07": "5" });
  });

  it("repetir la carga en las dos plantas da 0 filas nuevas", async () => {
    const db = await nuevaDb();
    await cargarPartes(db, propuesta(...DIA), DOS);
    const r = await cargarPartes(db, propuesta(...DIA), DOS, { simular: true });
    expect(Object.values(r.nuevas).reduce((a, n) => a + n, 0)).toBe(0);
  });
});

describe("cargarPartes: tramos horarios", () => {
  const T = (desde: string, hasta: string, estado: "trabajando" | "descanso" | "rotura", equipo?: string, lugar?: string): Fila =>
    ({ tabla: "tramos", fecha: "2026-03-10", desde, hasta, estado, nota: "parte de prueba", ...(equipo ? { equipo } : {}), ...(lugar ? { lugar } : {}) });
  const TRAMOS: Fila[] = [
    T("07:20", "10:00", "trabajando"), T("10:00", "10:15", "descanso", undefined, "desayuno"),
    T("07:00", "10:00", "trabajando", "VL-71", "pozo"), T("10:00", "10:15", "descanso", "VL-71", "pozo"), T("10:15", "12:00", "rotura", "VL-71"),
    T("07:00", "09:00", "trabajando", "ZZ-99", "pozo"),
  ];
  const leer = async (db: Awaited<ReturnType<typeof nuevaDb>>) => (await db.query<{ quien: string; desde: string; hasta: string; estado: string; lugar: string | null }>(
    `select coalesce(e.interno, p.nombre) as quien, to_char(t.desde at time zone 'America/Argentina/Mendoza', 'HH24:MI') as desde,
            to_char(t.hasta at time zone 'America/Argentina/Mendoza', 'HH24:MI') as hasta, t.estado::text as estado, t.lugar
     from tramos t left join equipos e on e.id = t.equipo_id left join plantas p on p.id = t.planta_id order by quien, t.desde`)).rows;

  it("los de la planta van a cada planta elegida y los del equipo una vez; el equipo que no esta se avisa", async () => {
    const db = await nuevaDb();
    await db.exec("insert into equipos(interno, tipo) values ('VL-71', 'CAMIÓN VOLCADOR')");
    const r = await cargarPartes(db, propuesta(...TRAMOS), ["Dibacco PA07", "Dibacco PA04"]);
    expect(r.nuevas.tramos).toBe(7);
    expect(r.avisos.join("\n")).toMatch(/ZZ-99 no está en la base/);
    const filas = await leer(db);
    expect(filas.filter((f) => f.quien === "VL-71").map((f) => `${f.desde}-${f.hasta} ${f.estado} ${f.lugar ?? ""}`.trim())).toEqual([
      "07:00-10:00 trabajando pozo", "10:00-10:15 descanso pozo", "10:15-12:00 rotura",
    ]);
    expect(filas.filter((f) => f.quien === "Dibacco PA04")).toHaveLength(2);
    expect(filas.filter((f) => f.quien === "Dibacco PA07")).toHaveLength(2);
  });

  it("cargar dos veces no duplica: lo que ya estaba se cuenta", async () => {
    const db = await nuevaDb();
    await db.exec("insert into equipos(interno, tipo) values ('VL-71', 'CAMIÓN VOLCADOR')");
    await cargarPartes(db, propuesta(...TRAMOS), ["Dibacco PA07", "Dibacco PA04"]);
    const r = await cargarPartes(db, propuesta(...TRAMOS), ["Dibacco PA07", "Dibacco PA04"]);
    expect(r.nuevas.tramos).toBe(0);
    expect(r.yaEstaban.tramos).toBe(7);
    expect(await contar(db, "tramos")).toBe(7);
  });

  it("simular no escribe", async () => {
    const db = await nuevaDb();
    await db.exec("insert into equipos(interno, tipo) values ('VL-71', 'CAMIÓN VOLCADOR')");
    const r = await cargarPartes(db, propuesta(...TRAMOS), "Dibacco PA07", { simular: true });
    expect(r.nuevas.tramos).toBe(5);
    expect(await contar(db, "tramos")).toBe(0);
  });
});
