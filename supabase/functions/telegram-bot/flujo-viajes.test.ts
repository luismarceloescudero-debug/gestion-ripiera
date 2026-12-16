import { afterAll, describe, expect, it } from "vitest";
import { cerrarTodas, nuevaDb } from "../../../tests/db/helpers";
import { handleUpdate, type Deps } from "./handler";

afterAll(cerrarTodas);

// Chofer e internos inventados.
const USER = { id: 222, first_name: "Chofer", last_name: "Prueba" };

async function armar() {
  const db = await nuevaDb();
  await db.exec("insert into personas(nombre, rol) values ('Chofer Prueba', 'chofer')");
  await db.exec("insert into equipos(interno, tipo) values ('VL-91', 'CAMIÓN VOLCADOR'), ('VL-92', 'CAMIÓN VOLCADOR'), ('TR-91', 'CAMIÓN')");
  await db.exec("insert into equipos(interno, tipo, activo) values ('VL-99', 'CAMIÓN VOLCADOR', false)");
  const enviados: { texto: string; botones?: string[][] }[] = [];
  const deps: Deps = {
    db, adminChatId: 5,
    enviar: async (_c, texto, botones) => { enviados.push({ texto, botones }); },
    ahora: () => new Date("2026-11-17T20:00:00-03:00"),
  };
  let id = 0;
  const decir = (texto: string) => handleUpdate({ update_id: ++id, message: { message_id: id, chat: { id: 999 }, from: USER, text: texto, date: 1 } }, deps);
  await decir("/start");
  await db.exec("update personas set habilitada = true");
  enviados.length = 0;
  const ultimo = () => enviados[enviados.length - 1];
  const movimientos = async () => (await db.query<{ origen: string; destino: string; cantidad: string; unidad: string; fecha: string }>(
    "select origen, destino, cantidad::text, unidad, fecha::text from movimientos order by destino")).rows;
  return { db, decir, ultimo, movimientos };
}

describe("/viajes", () => {
  it("los botones son los volcadores activos de la base y [Otro / agregar]", async () => {
    const { decir, ultimo } = await armar();
    await decir("/viajes");
    const botones = ultimo().botones!.flat();
    expect(botones).toContain("VL-91");
    expect(botones).toContain("VL-92");
    expect(botones).not.toContain("VL-99");
    expect(botones).not.toContain("TR-91");
    expect(botones[botones.length - 1]).toBe("Otro / agregar");
    expect(ultimo().texto).toContain("/cancelar");
  });

  it("muestra el total, guarda en movimientos solo con SI y repetirlo no duplica", async () => {
    const { decir, ultimo, movimientos } = await armar();
    const cargar = async (zaranda: string) => {
      await decir("/viajes");
      for (const r of ["VL-91", "Zaranda", zaranda, "SÍ", "Acopio", "9", "NO"]) await decir(r);
    };
    await cargar("22");
    expect(ultimo().texto).toContain("Total: 31 viajes");
    expect(ultimo().botones).toEqual([["SÍ", "CORREGIR"]]);
    expect(await movimientos()).toEqual([]);
    await decir("SÍ");
    expect(ultimo().texto).toMatch(/guard/i);
    expect(await movimientos()).toEqual([
      { origen: "VL-91", destino: "acopio", cantidad: "9", unidad: "viajes", fecha: "2026-11-17" },
      { origen: "VL-91", destino: "zaranda", cantidad: "22", unidad: "viajes", fecha: "2026-11-17" },
    ]);
    await cargar("25");
    await decir("SÍ");
    const otra = await movimientos();
    expect(otra).toHaveLength(2);
    expect(otra.find((m) => m.destino === "zaranda")?.cantidad).toBe("25");
  });

  it("CORREGIR cambia una linea y guarda lo corregido", async () => {
    const { decir, ultimo, movimientos } = await armar();
    await decir("/viajes");
    for (const r of ["VL-92", "Grilla", "4", "NO", "CORREGIR", "Grilla: 4", "6"]) await decir(r);
    expect(ultimo().texto).toContain("Total: 6 viajes");
    await decir("SÍ");
    expect(await movimientos()).toEqual([{ origen: "VL-92", destino: "grilla", cantidad: "6", unidad: "viajes", fecha: "2026-11-17" }]);
  });
});
