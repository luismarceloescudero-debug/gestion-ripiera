import { describe, expect, it } from "vitest";
import { nuevaDb } from "./helpers";

type Resumen = {
  horas_jornada: number; horas_produccion: number; horas_parada: number;
  paradas_por_motivo: Record<string, number>; tn_producidas: number; tn_previstas: number;
  stock: { material: string; m3: number; tn: number | null }[];
  roturas_abiertas: { equipo: string; estado: string }[];
};

async function dia() {
  const db = await nuevaDb();
  await db.exec(`
    insert into jornadas(planta_id, fecha, turno, horas_jornada)
      select id, '2026-11-17', 'dia', 10 from plantas where nombre = 'Dibacco PA07';
    insert into paradas(jornada_id, desde, hasta, motivo) select id, '2026-11-17 10:00-03', '2026-11-17 13:00-03', 'clima' from jornadas;
    insert into paradas(jornada_id, desde, hasta, motivo) select id, '2026-11-17 15:00-03', '2026-11-17 16:00-03', 'rotura' from jornadas;
    insert into produccion(jornada_id, material_id, cantidad, unidad, tn)
      select j.id, m.id, 1850, 'tn', 1850 from jornadas j, materiales m where m.nombre = 'ripio 6/25';
    insert into previsto(planta_id, material_id, tn_dia) select p.id, m.id, 2200 from plantas p, materiales m where p.nombre = 'Dibacco PA07' and m.nombre = 'ripio 6/25';
    insert into stock_diario(planta_id, fecha, material_id, m3) select p.id, '2026-11-17', m.id, 850 from plantas p, materiales m where p.nombre = 'Dibacco PA07' and m.nombre = 'arena lavada';
  `);
  const planta = (await db.query<{ id: string }>("select id from plantas where nombre = 'Dibacco PA07'")).rows[0].id;
  const resumen = async (fecha = "2026-11-17"): Promise<Resumen> =>
    (await db.query<{ r: Resumen }>("select resumen_diario($1::uuid, $2::date) as r", [planta, fecha])).rows[0].r;
  return { db, resumen };
}

describe("resumen_diario", () => {
  it("una jornada de 10 h con 3 h de clima y 1 h de rotura produjo 6 h", async () => {
    const { resumen } = await dia();
    const r = await resumen();
    expect(r.horas_jornada).toBe(10);
    expect(r.horas_parada).toBe(4);
    expect(r.horas_produccion).toBe(6);
    expect(r.paradas_por_motivo).toEqual({ clima: 3, rotura: 1 });
  });

  it("paradas que se pisan cuentan una sola vez (por motivo y en total)", async () => {
    const { db, resumen } = await dia();
    await db.exec(`delete from paradas;
      insert into paradas(jornada_id, desde, hasta, motivo) select id, '2026-11-17 10:00-03', '2026-11-17 12:00-03', 'clima' from jornadas;
      insert into paradas(jornada_id, desde, hasta, motivo) select id, '2026-11-17 11:00-03', '2026-11-17 13:00-03', 'clima' from jornadas;
      insert into paradas(jornada_id, desde, hasta, motivo) select id, '2026-11-17 11:30-03', '2026-11-17 12:30-03', 'rotura' from jornadas;`);
    const r = await resumen();
    expect(r.paradas_por_motivo).toEqual({ clima: 3, rotura: 1 });
    expect(r.horas_parada).toBe(3);
    expect(r.horas_produccion).toBe(7);
  });

  it("suma las tn producidas, las previstas y el stock", async () => {
    const { resumen } = await dia();
    const r = await resumen();
    expect(r.tn_producidas).toBe(1850);
    expect(r.tn_previstas).toBe(2200);
    expect(r.stock).toEqual([{ material: "arena lavada", m3: 850, tn: null }]);
  });

  it("una rotura abierta aparece y una cerrada no", async () => {
    const { db, resumen } = await dia();
    await db.exec(`
      insert into equipos(interno, tipo) values ('CINTA DE LAVADO','PLANTA'), ('TOLVA','PLANTA');
      insert into novedades_equipo(equipo_id, tipo, estado) select id, 'rotura', 'en_reparacion' from equipos where interno = 'CINTA DE LAVADO';
      insert into novedades_equipo(equipo_id, tipo, estado, cerrada_en) select id, 'rotura', 'en_reparacion', now() from equipos where interno = 'TOLVA';
    `);
    const r = await resumen();
    expect(r.roturas_abiertas.map((x) => x.equipo)).toEqual(["CINTA DE LAVADO"]);
    expect(r.roturas_abiertas[0].estado).toBe("en_reparacion");
  });

  it("un dia sin datos devuelve ceros y listas vacias, no error", async () => {
    const { resumen } = await dia();
    const r = await resumen("2026-11-20");
    expect(r).toMatchObject({ horas_jornada: 0, horas_parada: 0, horas_produccion: 0, tn_producidas: 0, paradas_por_motivo: {}, stock: [] });
  });

  it("las horas de produccion nunca quedan negativas", async () => {
    const { db, resumen } = await dia();
    await db.exec("insert into paradas(jornada_id, desde, hasta, motivo) select id, '2026-11-17 00:00-03', '2026-11-17 12:00-03', 'otro' from jornadas");
    expect((await resumen()).horas_produccion).toBe(0);
  });

  it("una jornada con solo un consumo (sin produccion ni paradas) no cuenta horas de produccion", async () => {
    const { db, resumen } = await dia();
    await db.exec("delete from paradas; delete from produccion;");
    await db.exec("insert into consumos(jornada_id, tipo, cantidad) select id, 'combustible', 200 from jornadas");
    const r = await resumen();
    expect(r.horas_produccion).toBe(0);
    expect(r.horas_parada).toBe(0);
  });
});
