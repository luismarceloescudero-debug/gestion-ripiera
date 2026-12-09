import { afterAll, describe, expect, it } from "vitest";
import { cerrarTodas, nuevaDb } from "../tests/db/helpers";
import { formatearInforme, informarChat, mencionesDeEquipos, normalizarInterno } from "./informe-chat";

afterAll(cerrarTodas);

describe("normalizarInterno", () => {
  it("iguala mayusculas, guiones y espacios", () => {
    expect(["tr-18", "TR 18", "TR18"].map(normalizarInterno)).toEqual(["TR18", "TR18", "TR18"]);
  });
});

describe("mencionesDeEquipos", () => {
  it("reconoce internos escritos de otra forma", () => {
    expect(mencionesDeEquipos("sale el TR18 con la ba-15", ["TR-18", "BA-15", "BA-1"])).toEqual(["TR-18", "BA-15"]);
  });
  it("no confunde BA1 con BA15", () => {
    expect(mencionesDeEquipos("cargo la BA15", ["BA-1"])).toEqual([]);
  });
  it("devuelve vacio si no hay ninguno", () => {
    expect(mencionesDeEquipos("buenas noches", ["TR-18"])).toEqual([]);
  });
});

async function conChat() {
  const db = await nuevaDb();
  await db.exec("insert into equipos(interno, tipo) values ('TR-18','CAMION'),('BA-15','BATEA');");
  await db.exec("insert into personas(nombre) values ('Ana Test'),('Beto Test');");
  const a = (await db.query<{ id: string }>("select id from personas where nombre='Ana Test'")).rows[0].id;
  const b = (await db.query<{ id: string }>("select id from personas where nombre='Beto Test'")).rows[0].id;
  const ins = (p: string, f: string, t: string) => db.query("insert into mensajes_originales(persona_id, texto, estado, recibido_en) values ($1,$2,'importado',$3)", [p, t, f]);
  await ins(a, "2026-02-05T21:49:00Z", "Buenas noches, 17 bateas de ripio");
  await ins(a, "2026-02-05T22:00:00Z", "Se paró la planta por rotura del TR18");
  await ins(b, "2026-03-01T12:00:00Z", "Cargamos 300 litros de gasoil. Stock: 5 m3. Hormigón mañana");
  await ins(b, "2026-03-01T13:00:00Z", "Service de la BA-15 y engrase");
  return db;
}

describe("informarChat", () => {
  it("cuenta mensajes, dias, meses y autores", async () => {
    const i = await informarChat(await conChat());
    expect(i.mensajes).toBe(4);
    expect(i.dias).toBe(2);
    expect(i.porMes).toEqual({ "2026-02": 2, "2026-03": 2 });
    expect(i.porAutor).toEqual([{ autor: "Ana Test", mensajes: 2 }, { autor: "Beto Test", mensajes: 2 }]);
  });
  it("cuenta los temas", async () => {
    const i = await informarChat(await conChat());
    expect(i.temas).toEqual({ bateas: 1, hormigon: 1, paros: 1, combustible: 1, stock: 1, roturas: 1, service: 1 });
  });
  it("cuenta las menciones de internos", async () => {
    const i = await informarChat(await conChat());
    expect(i.internos).toEqual([{ interno: "BA-15", menciones: 1 }, { interno: "TR-18", menciones: 1 }]);
  });
  it("con la base vacia devuelve ceros", async () => {
    const i = await informarChat(await nuevaDb());
    expect(i).toMatchObject({ mensajes: 0, dias: 0, porMes: {}, porAutor: [], internos: [] });
  });
});

describe("formatearInforme", () => {
  it("arma un texto legible con los totales", async () => {
    const t = formatearInforme(await informarChat(await conChat()));
    expect(t).toContain("4 mensajes");
    expect(t).toContain("2 días");
    expect(t).toContain("bateas");
  });
});
