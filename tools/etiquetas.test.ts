import { afterAll, describe, expect, it } from "vitest";
import { cerrarTodas, nuevaDb } from "../tests/db/helpers";
import { etiquetar, listarEtiquetas } from "./etiquetas";

afterAll(cerrarTodas);

async function conDatos() {
  const db = await nuevaDb();
  await db.exec("insert into equipos(interno, tipo) values ('TR-18','CAMION'),('BA-15','BATEA'); insert into personas(nombre) values ('Ana Test');");
  return db;
}

describe("etiquetar", () => {
  it("encuentra el equipo aunque se escriba tr-18", async () => {
    const db = await conDatos();
    await etiquetar(db, { equipo: "tr 18" }, "CONJUNTO HABITUAL 5 EJES 2+3");
    expect(await listarEtiquetas(db)).toEqual([{ destino: "TR-18", tipo: "equipo", texto: "CONJUNTO HABITUAL 5 EJES 2+3", grupo: null }]);
  });
  it("el mismo grupo une camion y batea", async () => {
    const db = await conDatos();
    await etiquetar(db, { equipo: "TR-18" }, "CONJUNTO HABITUAL", "TR18+BA15");
    await etiquetar(db, { equipo: "BA-15" }, "CONJUNTO HABITUAL", "TR18+BA15");
    const l = await listarEtiquetas(db);
    expect(l.map((x) => x.destino).sort()).toEqual(["BA-15", "TR-18"]);
    expect(l.every((x) => x.grupo === "TR18+BA15")).toBe(true);
  });
  it("etiqueta a una persona", async () => {
    const db = await conDatos();
    await etiquetar(db, { persona: "Ana Test" }, "OPERARIO LNC E1");
    expect(await listarEtiquetas(db)).toEqual([{ destino: "Ana Test", tipo: "persona", texto: "OPERARIO LNC E1", grupo: null }]);
  });
  it("un equipo que no existe da un error claro", async () => {
    const db = await conDatos();
    await expect(etiquetar(db, { equipo: "XX-99" }, "algo")).rejects.toThrow("No existe el equipo XX-99");
  });
  it("una persona que no existe da un error claro", async () => {
    const db = await conDatos();
    await expect(etiquetar(db, { persona: "Nadie" }, "algo")).rejects.toThrow("No existe la persona Nadie");
  });
  it("un texto vacio se rechaza", async () => {
    const db = await conDatos();
    await expect(etiquetar(db, { equipo: "TR-18" }, "   ")).rejects.toThrow("texto");
  });
});
