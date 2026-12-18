import { describe, expect, it } from "vitest";
import { nuevaDb } from "./helpers";

const TABLAS = ["plantas","equipos","materiales","personas","jornadas","produccion","despachos","paradas",
  "novedades_equipo","stock_diario","consumos","gastos","movimientos","previsto","configuraciones_eje",
  "guias","pesadas","mensajes_originales","etiquetas","tipos_service","registros_equipo","cambios_admin"];

describe("esquema de la ripiera", () => {
  it.each(TABLAS)("existe la tabla %s", async (t) => {
    const db = await nuevaDb();
    const r = await db.query<{ n: number }>(
      "select count(*)::int as n from information_schema.tables where table_schema='public' and table_name=$1", [t]);
    expect(r.rows[0].n).toBe(1);
  });

  // 2 ejes = 15 tn (0024): solo el volcador suelto VL-11; los ejes de la guia salen del vehiculo, no de lo que dice la guia.
  it("los topes de guia son 6 ejes = 45 tn, 5 ejes = 42 tn y 2 ejes = 15 tn", async () => {
    const db = await nuevaDb();
    const r = await db.query<{ ejes: number; tope: number }>("select ejes, tope_tn::int as tope from configuraciones_eje order by ejes");
    expect(r.rows).toEqual([{ ejes: 2, tope: 15 }, { ejes: 5, tope: 42 }, { ejes: 6, tope: 45 }]);
  });

  it("hay 9 materiales iniciales (con tierra de embanque y crudo) y 3 plantas (las dos Dibacco y el lavado; Tecmaq ya no)", async () => {
    const db = await nuevaDb();
    expect((await db.query<{ n: number }>("select count(*)::int n from materiales")).rows[0].n).toBe(9);
    expect((await db.query<{ n: number }>("select count(*)::int n from plantas")).rows[0].n).toBe(3);
  });

  it("el update_id de Telegram no se puede repetir", async () => {
    const db = await nuevaDb();
    await db.exec("insert into mensajes_originales(telegram_update_id, texto) values (1, 'a')");
    await expect(db.exec("insert into mensajes_originales(telegram_update_id, texto) values (1, 'b')")).rejects.toThrow();
  });

  it("el numero de ticket de una pesada no se puede repetir", async () => {
    const db = await nuevaDb();
    const ins = "insert into pesadas(numero, movimiento, producto, patente, chofer, apertura, cierre, bruto_kg, tara_kg, neto_kg) values (86143,'IN','RIPIO 06/20','TST001','X', now(), now(), 49180, 18400, 30780)";
    await db.exec(ins);
    await expect(db.exec(ins)).rejects.toThrow();
  });

  it("el motivo de parada es un conjunto cerrado: clima si, lluvia no", async () => {
    const db = await nuevaDb();
    await db.exec("insert into jornadas(planta_id, fecha, turno) select id, '2026-11-17', 'dia' from plantas limit 1");
    const ins = (m: string) => `insert into paradas(jornada_id, desde, hasta, motivo) select id, '2026-11-17 13:00-03', '2026-11-17 14:30-03', '${m}' from jornadas limit 1`;
    await expect(db.exec(ins("lluvia"))).rejects.toThrow();
    await db.exec(ins("clima"));
  });
});
