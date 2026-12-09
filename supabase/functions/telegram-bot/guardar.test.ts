import { describe, expect, it } from "vitest";
import { nuevaDb } from "../../../tests/db/helpers";
import { guardarEventos } from "./guardar";

async function armar() {
  const db = await nuevaDb();
  await db.exec("insert into personas(nombre, telegram_id) values ('Walter Test', 111)");
  const personaId = (await db.query<{ id: string }>("select id from personas limit 1")).rows[0].id;
  return { db, base: { personaId, planta: "Tecmaq", fecha: "2026-11-17" } };
}
const n = async (db: Awaited<ReturnType<typeof nuevaDb>>, sql: string) => (await db.query<{ n: number }>(sql)).rows[0].n;

describe("guardarEventos", () => {
  it("guarda produccion, despacho y stock en sus tablas", async () => {
    const { db, base } = await armar();
    const r = await guardarEventos(db, { ...base, eventos: [
      { tipo: "produccion", material: "ripio 6/25", cantidad: 190, unidad: "paladas" },
      { tipo: "despacho", material: "ripio 6/25", cantidad: 9 },
      { tipo: "stock", material: "arena lavada", cantidad: 850 },
    ] });
    expect(r).toEqual({ guardados: 3, omitidos: [] });
    expect(await n(db, "select count(*)::int n from produccion")).toBe(1);
    expect(await n(db, "select count(*)::int n from despachos")).toBe(1);
    expect(await n(db, "select count(*)::int n from stock_diario")).toBe(1);
  });

  it("el stock del mismo dia se actualiza, no se duplica", async () => {
    const { db, base } = await armar();
    await guardarEventos(db, { ...base, eventos: [{ tipo: "stock", material: "arena lavada", cantidad: 850 }] });
    await guardarEventos(db, { ...base, eventos: [{ tipo: "stock", material: "arena lavada", cantidad: 800 }] });
    expect(await n(db, "select count(*)::int n from stock_diario")).toBe(1);
    expect(await n(db, "select m3::int n from stock_diario")).toBe(800);
  });

  it("una parada que cruza la medianoche dura 1 hora", async () => {
    const { db, base } = await armar();
    await guardarEventos(db, { ...base, eventos: [{ tipo: "parada", desde: "23:30", hasta: "00:30", motivo: "clima" }] });
    expect(await n(db, "select extract(epoch from hasta - desde)::int n from paradas")).toBe(3600);
  });

  it("una rotura crea el equipo de planta si no existe y abre una novedad; operativo la cierra", async () => {
    const { db, base } = await armar();
    await guardarEventos(db, { ...base, eventos: [{ tipo: "rotura", equipo: "Cinta de lavado", estado: "en_reparacion" }] });
    expect(await n(db, "select count(*)::int n from equipos where tipo = 'PLANTA'")).toBe(1);
    expect(await n(db, "select count(*)::int n from novedades_equipo where cerrada_en is null")).toBe(1);
    await guardarEventos(db, { ...base, eventos: [{ tipo: "rotura", equipo: "cinta de lavado", estado: "operativo" }] });
    expect(await n(db, "select count(*)::int n from novedades_equipo where cerrada_en is null")).toBe(0);
    expect(await n(db, "select count(*)::int n from equipos where tipo = 'PLANTA'")).toBe(1);
  });

  it("un material desconocido y una parada sin horario se omiten y se informan", async () => {
    const { db, base } = await armar();
    const r = await guardarEventos(db, { ...base, eventos: [
      { tipo: "produccion", material: "oro", cantidad: 5, unidad: "tn" },
      { tipo: "parada", desde: "13:00", motivo: "rotura" },
    ] });
    expect(r.guardados).toBe(0);
    expect(r.omitidos).toHaveLength(2);
    expect(await n(db, "select count(*)::int n from produccion")).toBe(0);
    expect(await n(db, "select count(*)::int n from paradas")).toBe(0);
  });

  it("la base calcula las toneladas: 190 paladas x 2 m3 x 1,55 tn/m3; en tn quedan tal cual", async () => {
    const { db, base } = await armar();
    await guardarEventos(db, { ...base, eventos: [
      { tipo: "produccion", material: "ripio 6/25", cantidad: 190, unidad: "paladas" },
      { tipo: "produccion", material: "arena lavada", cantidad: 12, unidad: "tn" },
    ] });
    const r = await db.query<{ tn: string | null; unidad: string }>("select tn, unidad from produccion order by unidad");
    expect(r.rows).toEqual([{ tn: "589", unidad: "paladas" }, { tn: "12", unidad: "tn" }]);
  });

  it("es atomico: si un evento revienta a la mitad no queda nada guardado (ni la jornada)", async () => {
    const { db, base } = await armar();
    await expect(guardarEventos(db, { ...base, eventos: [
      { tipo: "despacho", material: "ripio 6/25", cantidad: 9 },
      { tipo: "produccion", material: "ripio 6/25", cantidad: -5, unidad: "tn" },
    ] })).rejects.toThrow();
    expect(await n(db, "select count(*)::int n from despachos")).toBe(0);
    expect(await n(db, "select count(*)::int n from jornadas")).toBe(0);
  });

  it("guarda las horas de la jornada; sin dato usa 10 y un guardado posterior sin dato no las pisa", async () => {
    const { db, base } = await armar();
    const horas = async () => (await db.query<{ h: string }>("select horas_jornada::int::text as h from jornadas")).rows[0].h;
    await guardarEventos(db, { ...base, eventos: [{ tipo: "combustible", litros: 10 }] });
    expect(await horas()).toBe("10");
    await guardarEventos(db, { ...base, horasJornada: 12, eventos: [{ tipo: "combustible", litros: 10 }] });
    expect(await horas()).toBe("12");
    await guardarEventos(db, { ...base, eventos: [{ tipo: "combustible", litros: 5 }] });
    expect(await horas()).toBe("12");
  });
});

describe("guardarEventos: requerimiento de plantas de hormigon", () => {
  it("guarda el requerimiento para el dia siguiente, con el nombre de quien informa si no dice la planta, sin crear jornada", async () => {
    const { db, base } = await armar();
    const r = await guardarEventos(db, { ...base, planta: "", texto: "mañana 300 m3", eventos: [
      { tipo: "requerimiento", concepto: "requerido", m3Hormigon: 300 },
      { tipo: "requerimiento", concepto: "en_planta", planta: "Hormigonera Sur", material: "granza", viajes: 5 },
    ] });
    expect(r).toEqual({ guardados: 2, omitidos: [] });
    expect(await n(db, "select count(*)::int n from jornadas")).toBe(0);
    const f = (await db.query<{ fecha_objetivo: Date | string; planta_hormigon: string; concepto: string; m3_hormigon: string | null; viajes: string | null; texto_original: string | null; persona_id: string | null }>(
      "select to_char(fecha_objetivo,'YYYY-MM-DD') fecha_objetivo, planta_hormigon, concepto, m3_hormigon, viajes, texto_original, persona_id from requerimientos order by concepto desc")).rows;
    expect(f[0]).toMatchObject({ fecha_objetivo: "2026-11-18", planta_hormigon: "Walter Test", concepto: "requerido", texto_original: "mañana 300 m3" });
    expect(Number(f[0].m3_hormigon)).toBe(300);
    expect(f[0].persona_id).not.toBeNull();
    expect(f[1]).toMatchObject({ planta_hormigon: "Hormigonera Sur", concepto: "en_planta" });
    expect(Number(f[1].viajes)).toBe(5);
  });

  it("respeta la fecha pedida y descarta una fecha anterior al dia del informe", async () => {
    const { db, base } = await armar();
    const r = await guardarEventos(db, { ...base, planta: "", eventos: [
      { tipo: "requerimiento", concepto: "requerido", m3Hormigon: 10, fecha: "2026-11-25" },
      { tipo: "requerimiento", concepto: "requerido", m3Hormigon: 20, fecha: "2026-11-01" },
    ] });
    expect(r.guardados).toBe(1);
    expect(r.omitidos).toEqual([expect.stringMatching(/ya pas/i)]);
    expect((await db.query<{ f: string }>("select to_char(fecha_objetivo,'YYYY-MM-DD') f from requerimientos")).rows).toEqual([{ f: "2026-11-25" }]);
  });

  it("junto con otros datos de la ripiera guarda todo en una sola operacion", async () => {
    const { db, base } = await armar();
    const r = await guardarEventos(db, { ...base, eventos: [
      { tipo: "stock", material: "arena lavada", cantidad: 850 }, { tipo: "requerimiento", concepto: "requerido", m3Hormigon: 40 },
    ] });
    expect(r.guardados).toBe(2);
    expect(await n(db, "select count(*)::int n from stock_diario")).toBe(1);
    expect(await n(db, "select count(*)::int n from requerimientos")).toBe(1);
  });
});

describe("guardarEventos: requerimiento, casos borde", () => {
  it("una fecha demasiado lejana se descarta con aviso", async () => {
    const { db, base } = await armar();
    const r = await guardarEventos(db, { ...base, planta: "", eventos: [{ tipo: "requerimiento", concepto: "requerido", m3Hormigon: 10, fecha: "2027-06-01" }] });
    expect(r.guardados).toBe(0);
    expect(r.omitidos).toEqual([expect.stringMatching(/lejos/i)]);
  });

  it("sin nombre de planta reutiliza la ultima planta que informo esa persona (no duplica m3)", async () => {
    const { db, base } = await armar();
    await guardarEventos(db, { ...base, planta: "", eventos: [{ tipo: "requerimiento", concepto: "requerido", planta: "Hormigonera Sur", m3Hormigon: 300 }] });
    await guardarEventos(db, { ...base, planta: "", eventos: [{ tipo: "requerimiento", concepto: "requerido", m3Hormigon: 100 }] });
    expect((await db.query<{ p: string }>("select distinct planta_hormigon p from requerimientos")).rows).toEqual([{ p: "Hormigonera Sur" }]);
  });
});

