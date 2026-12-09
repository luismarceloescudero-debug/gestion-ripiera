import { afterAll, describe, expect, it } from "vitest";
import { cerrarTodas, nuevaDb } from "../tests/db/helpers";
import { cargarPartes } from "./partes-carga";
import type { Fila, Propuesta } from "./partes";

afterAll(cerrarTodas);

// Datos inventados: no salen del chat real.
const propuesta = (...filas: Fila[]): Propuesta => ({ filas, avisos: [], asistencia: [], sinReconocer: [] });
const DIA: Fila[] = [
  { tabla: "stock_diario", fecha: "2026-03-10", material: "arena lavada", m3: 410 },
  { tabla: "produccion", fecha: "2026-03-10", material: "ripio 6/25", cantidad: 99 },
  { tabla: "despachos", fecha: "2026-03-10", material: "arena lavada", bateas: 12 },
  { tabla: "jornadas", fecha: "2026-03-10", horas: 11.5 },
  { tabla: "paradas", fecha: "2026-03-10", desde: "10:00", hasta: "11:30", motivo: "rotura", nota: "se rompe la cinta" },
  { tabla: "consumos", fecha: "2026-03-10", tipo: "gasoil", cantidad: 120, unidad: "litros", nota: "generador" },
  { tabla: "movimientos", fecha: "2026-03-10", origen: "VL-07", destino: "zaranda", cantidad: 25 },
];
const contar = async (db: Awaited<ReturnType<typeof nuevaDb>>, tabla: string) =>
  (await db.query<{ n: number }>(`select count(*)::int as n from ${tabla}`)).rows[0].n;

describe("cargarPartes", () => {
  it("guarda cada fila en su tabla, en la jornada de la planta elegida", async () => {
    const db = await nuevaDb();
    const r = await cargarPartes(db, propuesta(...DIA), "Tecmaq");
    expect(r.nuevas).toEqual({ stock_diario: 1, produccion: 1, despachos: 1, jornadas: 1, paradas: 1, consumos: 1, movimientos: 1 });
    const j = (await db.query<{ planta: string; fecha: string; horas: string; informo: string | null }>(
      "select p.nombre as planta, j.fecha::text as fecha, j.horas_jornada::text as horas, j.informo_persona_id as informo from jornadas j join plantas p on p.id = j.planta_id")).rows;
    expect(j).toEqual([{ planta: "Tecmaq", fecha: "2026-03-10", horas: "11.5", informo: null }]);
    const pr = (await db.query<{ cantidad: string; unidad: string; tn: string | null }>("select cantidad::text, unidad, tn::text from produccion")).rows;
    expect(pr).toEqual([{ cantidad: "99", unidad: "paladas", tn: null }]);
    const pa = (await db.query<{ desde: string; hasta: string; motivo: string }>(
      "select to_char(desde at time zone 'America/Argentina/Mendoza', 'HH24:MI') as desde, to_char(hasta at time zone 'America/Argentina/Mendoza', 'HH24:MI') as hasta, motivo::text from paradas")).rows;
    expect(pa).toEqual([{ desde: "10:00", hasta: "11:30", motivo: "rotura" }]);
    const mv = (await db.query<{ origen: string; destino: string; cantidad: string; unidad: string }>("select origen, destino, cantidad::text, unidad from movimientos")).rows;
    expect(mv).toEqual([{ origen: "VL-07", destino: "zaranda", cantidad: "25", unidad: "viajes" }]);
  });

  it("cargar dos veces no duplica nada", async () => {
    const db = await nuevaDb();
    await cargarPartes(db, propuesta(...DIA), "Tecmaq");
    const r = await cargarPartes(db, propuesta(...DIA), "Tecmaq");
    expect(Object.values(r.nuevas).reduce((a, n) => a + n, 0)).toBe(0);
    expect(r.yaEstaban).toMatchObject({ stock_diario: 1, produccion: 1, paradas: 1, movimientos: 1 });
    for (const t of ["jornadas", "stock_diario", "produccion", "despachos", "paradas", "consumos", "movimientos"]) expect(await contar(db, t)).toBe(1);
  });

  it("simular cuenta lo mismo que la carga y no escribe", async () => {
    const db = await nuevaDb();
    const s = await cargarPartes(db, propuesta(...DIA), "Tecmaq", { simular: true });
    expect(s.nuevas).toMatchObject({ stock_diario: 1, produccion: 1, jornadas: 1, movimientos: 1 });
    for (const t of ["jornadas", "stock_diario", "produccion", "movimientos"]) expect(await contar(db, t)).toBe(0);
  });

  it("sin parte de horario la jornada nueva queda de 12 h", async () => {
    const db = await nuevaDb();
    await cargarPartes(db, propuesta(DIA[0], DIA[1]), "Dibaco");
    expect((await db.query<{ h: string }>("select horas_jornada::text as h from jornadas")).rows).toEqual([{ h: "12" }]);
  });

  it("una jornada que ya tiene producción no recibe más: se saltea con aviso", async () => {
    const db = await nuevaDb();
    await cargarPartes(db, propuesta(DIA[1]), "Tecmaq");
    const r = await cargarPartes(db, propuesta({ tabla: "produccion", fecha: "2026-03-10", material: "arena lavada", cantidad: 50 }), "Tecmaq");
    expect(r.nuevas.produccion).toBe(0);
    expect(r.avisos.join("\n")).toMatch(/10\/03.*produccion.*ya ten[ií]a/i);
    expect(await contar(db, "produccion")).toBe(1);
  });

  it("un material que no está en la base no se carga y avisa", async () => {
    const db = await nuevaDb();
    const r = await cargarPartes(db, propuesta({ tabla: "stock_diario", fecha: "2026-03-10", material: "granza fina", m3: 5 }), "Tecmaq");
    expect(r.nuevas.stock_diario).toBe(0);
    expect(r.avisos.join("\n")).toMatch(/granza fina/);
  });

  it("una parada que pasa la medianoche termina al día siguiente", async () => {
    const db = await nuevaDb();
    await cargarPartes(db, propuesta({ tabla: "paradas", fecha: "2026-03-10", desde: "23:00", hasta: "01:00", motivo: "clima", nota: "lluvia" }), "Tecmaq");
    const h = (await db.query<{ h: string }>("select (extract(epoch from hasta - desde) / 3600)::text as h from paradas")).rows[0].h;
    expect(Number(h)).toBe(2);
  });

  it("una planta que no existe no escribe nada", async () => {
    const db = await nuevaDb();
    await expect(cargarPartes(db, propuesta(...DIA), "Planta Test")).rejects.toThrow(/planta/i);
    expect(await contar(db, "jornadas")).toBe(0);
  });
});
