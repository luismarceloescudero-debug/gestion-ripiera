import { afterAll, describe, expect, it } from "vitest";
import { cerrarTodas, nuevaDb } from "./helpers";

afterAll(cerrarTodas);

async function conEquipo() {
  const db = await nuevaDb();
  await db.exec("insert into equipos(interno, tipo) values ('TR-90','CAMIÓN')");
  const eq = (await db.query<{ id: string }>("select id from equipos limit 1")).rows[0].id;
  return { db, eq };
}
const CHECK = /violates check constraint/;
const reg = (db: Awaited<ReturnType<typeof nuevaDb>>, eq: string, cols: string, vals: string) =>
  db.query(`insert into registros_equipo(equipo_id, fecha, ${cols}) values ($1, '2026-11-19', ${vals})`, [eq]);

describe("tipos de service", () => {
  it("la lista queda sembrada: 5 para camiones, 4 para palas, 3 para bateas, 2 para grupos", async () => {
    const db = await nuevaDb();
    const n = async (tipo: string) => (await db.query<{ n: number }>("select count(*)::int n from tipos_service where tipo_equipo = $1", [tipo])).rows[0].n;
    expect(await n("CAMIÓN")).toBe(5);
    expect(await n("CAMIÓN VOLCADOR")).toBe(5);
    expect(await n("PALA CARGADORA FRONTAL SOBRE RUEDAS")).toBe(4);
    expect(await n("EXCAVADORA SOBRE ORUGAS")).toBe(4);
    expect(await n("BATEA")).toBe(3);
    expect(await n("GRUPO ELECTRÓGENO")).toBe(2);
  });
});

describe("registros_equipo", () => {
  it("acepta un combustible con cantidad", async () => {
    const { db, eq } = await conEquipo();
    await reg(db, eq, "tipo, cantidad, unidad", "'combustible', 120, 'litros'");
    expect((await db.query<{ n: number }>("select count(*)::int n from registros_equipo")).rows[0].n).toBe(1);
  });
  it("cantidad negativa o cero se rechaza", async () => {
    const { db, eq } = await conEquipo();
    await expect(reg(db, eq, "tipo, cantidad", "'combustible', -5")).rejects.toThrow(CHECK);
    await expect(reg(db, eq, "tipo, cantidad", "'aceite', 0")).rejects.toThrow(CHECK);
  });
  it("combustible sin cantidad se rechaza", async () => {
    const { db, eq } = await conEquipo();
    await expect(reg(db, eq, "tipo", "'combustible'")).rejects.toThrow(CHECK);
  });
  it("service sin servicio se rechaza", async () => {
    const { db, eq } = await conEquipo();
    await expect(reg(db, eq, "tipo", "'service'")).rejects.toThrow(CHECK);
  });
  it("lectura sin km ni horas se rechaza", async () => {
    const { db, eq } = await conEquipo();
    await expect(reg(db, eq, "tipo", "'lectura'")).rejects.toThrow(CHECK);
  });
  it("lectura con solo horas se acepta", async () => {
    const { db, eq } = await conEquipo();
    await reg(db, eq, "tipo, horas", "'lectura', 3200");
    expect((await db.query<{ n: number }>("select count(*)::int n from registros_equipo")).rows[0].n).toBe(1);
  });
  it("tipo desconocido se rechaza", async () => {
    const { db, eq } = await conEquipo();
    await expect(reg(db, eq, "tipo", "'otro'")).rejects.toThrow(CHECK);
  });
  it("borrar el equipo borra sus registros", async () => {
    const { db, eq } = await conEquipo();
    await reg(db, eq, "tipo, cantidad", "'aceite', 5");
    await db.query("delete from equipos where id = $1", [eq]);
    expect((await db.query<{ n: number }>("select count(*)::int n from registros_equipo")).rows[0].n).toBe(0);
  });
});
