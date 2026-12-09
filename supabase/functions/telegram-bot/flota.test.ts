import { afterAll, describe, expect, it } from "vitest";
import { cerrarTodas, nuevaDb } from "../../../tests/db/helpers";
import { datosEquipo, equiposDelTipo, existeEquipo, guardarRegistro, guardarRotura, resumenPorTipo, tiposServiceDe } from "./flota";

afterAll(cerrarTodas);

async function armar() {
  const db = await nuevaDb();
  await db.exec("insert into equipos(interno, tipo) values ('TR-90','CAMIÓN'),('TR-91','CAMIÓN'),('BA-90','BATEA'); insert into personas(nombre) values ('Ana Test');");
  const id = async (i: string) => (await db.query<{ id: string }>("select id from equipos where interno = $1", [i])).rows[0].id;
  const personaId = (await db.query<{ id: string }>("select id from personas limit 1")).rows[0].id;
  return { db, tr90: await id("TR-90"), tr91: await id("TR-91"), ba90: await id("BA-90"), personaId };
}
const HOY = "2026-11-19";
const AYER = "2026-11-18";

describe("resumenPorTipo y equiposDelTipo", () => {
  it("cuenta equipos con carga hoy, no los de ayer", async () => {
    const { db, tr90, tr91, personaId } = await armar();
    await guardarRegistro(db, { equipoId: tr90, fecha: HOY, tipo: "combustible", cantidad: 120, unidad: "litros", personaId });
    await guardarRegistro(db, { equipoId: tr91, fecha: AYER, tipo: "combustible", cantidad: 80, unidad: "litros", personaId });
    const r = await resumenPorTipo(db, HOY);
    expect(r).toEqual([{ tipo: "CAMIÓN", total: 2, hoy: 1 }, { tipo: "BATEA", total: 1, hoy: 0 }]);
  });
  it("lista los equipos del tipo con el tilde de hoy, ordenados por interno", async () => {
    const { db, tr91, personaId } = await armar();
    await guardarRegistro(db, { equipoId: tr91, fecha: HOY, tipo: "aceite", cantidad: 5, unidad: "litros", personaId });
    const l = await equiposDelTipo(db, "CAMIÓN", HOY);
    expect(l.map((e) => [e.interno, e.hoy])).toEqual([["TR-90", false], ["TR-91", true]]);
  });
});

describe("datosEquipo", () => {
  it("devuelve lo de hoy y la ultima lectura de km y de horas por separado", async () => {
    const { db, tr90, personaId } = await armar();
    await guardarRegistro(db, { equipoId: tr90, fecha: AYER, tipo: "lectura", km: 85000, personaId });
    await guardarRegistro(db, { equipoId: tr90, fecha: HOY, tipo: "lectura", horas: 3200, personaId });
    await guardarRegistro(db, { equipoId: tr90, fecha: HOY, tipo: "combustible", cantidad: 120, unidad: "litros", personaId });
    const d = await datosEquipo(db, tr90, HOY);
    expect(d).toMatchObject({ interno: "TR-90", tipo: "CAMIÓN", ultima: { km: 85000, horas: 3200 } });
    expect(d!.hoy).toEqual(["📏 3.200 h", "⛽ 120 litros"]);
  });
  it("un equipo que no existe da null", async () => {
    const { db } = await armar();
    expect(await datosEquipo(db, "00000000-0000-0000-0000-000000000000", HOY)).toBeNull();
  });
});

describe("tiposServiceDe", () => {
  it("camion en cualquier forma da los 5 nombres; batea 3; desconocido []", async () => {
    const { db } = await armar();
    expect(await tiposServiceDe(db, "camion")).toHaveLength(5);
    expect(await tiposServiceDe(db, "CAMIÓN")).toHaveLength(5);
    expect(await tiposServiceDe(db, "BATEA")).toHaveLength(3);
    expect(await tiposServiceDe(db, "NAVE ESPACIAL")).toEqual([]);
  });
  it("no devuelve los inactivos", async () => {
    const { db } = await armar();
    await db.exec("update tipos_service set activo = false where tipo_equipo = 'BATEA' and nombre = 'Frenos'");
    expect(await tiposServiceDe(db, "BATEA")).toEqual(["Engrase", "Neumáticos"]);
  });
});

describe("guardar", () => {
  it("guardarRotura crea la novedad abierta y cuenta como carga de hoy", async () => {
    const { db, tr90, personaId } = await armar();
    await guardarRotura(db, { equipoId: tr90, fecha: HOY, estado: "fuera_de_servicio", nota: "perdia aceite", personaId });
    const n = await db.query<{ estado: string; tipo: string; cerrada_en: string | null }>("select estado, tipo, cerrada_en from novedades_equipo");
    expect(n.rows).toEqual([{ estado: "fuera_de_servicio", tipo: "rotura", cerrada_en: null }]);
    expect((await datosEquipo(db, tr90, HOY))!.hoy).toEqual(["⚠ Rotura: perdia aceite"]);
  });
  it("guardarRegistro lanza si falta la cantidad de un combustible", async () => {
    const { db, tr90, personaId } = await armar();
    await expect(guardarRegistro(db, { equipoId: tr90, fecha: HOY, tipo: "combustible", personaId })).rejects.toThrow();
  });
  it("Operativo cierra la novedad abierta y no deja otra abierta", async () => {
    const { db, tr90, personaId } = await armar();
    await guardarRotura(db, { equipoId: tr90, fecha: HOY, estado: "fuera_de_servicio", personaId });
    await guardarRotura(db, { equipoId: tr90, fecha: HOY, estado: "operativo", personaId });
    const n = await db.query<{ abiertas: number; total: number }>("select count(*) filter (where cerrada_en is null)::int abiertas, count(*)::int total from novedades_equipo");
    expect(n.rows[0]).toEqual({ abiertas: 0, total: 1 });
  });
  it("cambiar de estado cierra la anterior y deja una sola abierta", async () => {
    const { db, tr90, personaId } = await armar();
    await guardarRotura(db, { equipoId: tr90, fecha: HOY, estado: "fuera_de_servicio", personaId });
    await guardarRotura(db, { equipoId: tr90, fecha: HOY, estado: "en_reparacion", personaId });
    const n = await db.query<{ estado: string }>("select estado from novedades_equipo where cerrada_en is null");
    expect(n.rows).toEqual([{ estado: "en_reparacion" }]);
    expect((await db.query<{ n: number }>("select count(*)::int n from novedades_equipo")).rows[0].n).toBe(2);
  });
  it("existeEquipo dice si el equipo esta", async () => {
    const { db, tr90 } = await armar();
    expect(await existeEquipo(db, tr90)).toBe(true);
    expect(await existeEquipo(db, "00000000-0000-0000-0000-000000000000")).toBe(false);
  });
  it("tiposServiceDe no repite un servicio escrito dos veces (tildes o mayusculas)", async () => {
    const { db } = await armar();
    await db.exec("insert into tipos_service(tipo_equipo, nombre) values ('CAMION', 'frenos'), ('CAMIÓN', 'FRENOS')");
    const l = await tiposServiceDe(db, "CAMIÓN");
    expect(l.filter((x) => x.toLowerCase() === "frenos")).toHaveLength(1);
  });
});
