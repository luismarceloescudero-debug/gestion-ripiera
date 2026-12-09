import { afterAll, describe, expect, it } from "vitest";
import { cerrarTodas, nuevaDb } from "../../../tests/db/helpers";
import { ACCIONES, VOLVER } from "../../../core/flota";
import { handleUpdate, type Deps } from "./handler";

afterAll(cerrarTodas);

const USER = { id: 111, first_name: "Walter", last_name: "Test" };
const TIPO_CAMION = "CAMIÓN (0/11)";

async function armar() {
  const db = await nuevaDb();
  await db.exec("insert into personas(nombre, rol) values ('Walter Test', 'jefe de turno')");
  for (let i = 1; i <= 11; i++) await db.query("insert into equipos(interno, tipo) values ($1, 'CAMIÓN')", [`TR-${String(i).padStart(2, "0")}`]);
  await db.exec("insert into equipos(interno, tipo) values ('BA-90','BATEA')");
  const enviados: { texto: string; botones?: string[][] }[] = [];
  const deps: Deps = {
    db, adminChatId: 5,
    enviar: async (_c, texto, botones) => { enviados.push({ texto, botones }); },
    interpretar: async () => ({ eventos: [], faltan: [], confianza: 0 }),
    ahora: () => new Date("2026-11-17T20:00:00-03:00"),
  };
  let id = 0;
  const decir = (texto: string) => handleUpdate({ update_id: ++id, message: { message_id: id, chat: { id: 999 }, from: USER, text: texto, date: 1 } }, deps);
  const tocar = (data: string) => handleUpdate({ update_id: ++id, callback_query: { id: String(id), from: USER, data, message: { chat: { id: 999 } } } }, deps);
  const tocarEn = (msgId: number, data: string) => handleUpdate({ update_id: ++id, callback_query: { id: String(id), from: USER, data, message: { message_id: msgId, chat: { id: 999 } } } }, deps);
  await decir("/start");
  await db.exec("update personas set habilitada = true");
  enviados.length = 0;
  const ultimo = () => enviados[enviados.length - 1];
  const aEquipo = async (interno: string) => {
    await decir("/flota");
    await tocar(TIPO_CAMION);
    await tocar(interno);
  };
  const n = async (tabla: string) => (await db.query<{ n: number }>(`select count(*)::int n from ${tabla}`)).rows[0].n;
  return { db, decir, tocar, tocarEn, enviados, ultimo, aEquipo, n };
}

describe("/flota", () => {
  it("doble toque: el mismo boton del mismo mensaje se procesa una sola vez (en serie y a la vez)", async () => {
    const { decir, tocarEn, enviados } = await armar();
    await decir("/flota");
    const antes = enviados.length;
    await tocarEn(50, TIPO_CAMION);
    await tocarEn(50, TIPO_CAMION);
    expect(enviados.length - antes).toBe(1);
    await tocarEn(51, "TR-01");
    const despues = enviados.length;
    await Promise.all([tocarEn(52, ACCIONES.combustible), tocarEn(52, ACCIONES.combustible)]);
    expect(enviados.length - despues).toBe(1);
  });

  it("muestra los tipos con hoy/total", async () => {
    const { decir, ultimo } = await armar();
    await decir("/flota");
    expect(ultimo().texto).toContain("Flota");
    expect(ultimo().botones).toEqual([[TIPO_CAMION], ["BATEA (0/1)"]]);
  });

  it("tipo -> equipos -> equipo muestra las 5 acciones y Volver a flota", async () => {
    const { decir, tocar, ultimo } = await armar();
    await decir("/flota");
    await tocar(TIPO_CAMION);
    expect(ultimo().botones!.flat()).toContain("TR-08");
    expect(ultimo().botones!.flat()).not.toContain("TR-09");
    await tocar("TR-01");
    expect(ultimo().texto).toContain("TR-01");
    expect(ultimo().botones).toEqual([[ACCIONES.combustible, ACCIONES.aceite], [ACCIONES.service, ACCIONES.lectura], [ACCIONES.rotura], [VOLVER]]);
  });

  it("paginacion: 11 camiones muestran Siguiente y la segunda pagina", async () => {
    const { decir, tocar, ultimo } = await armar();
    await decir("/flota");
    await tocar(TIPO_CAMION);
    expect(ultimo().botones!.flat()).toContain("Siguiente ▶");
    await tocar("Siguiente ▶");
    const b = ultimo().botones!.flat();
    expect(b).toContain("TR-11");
    expect(b).toContain("◀ Anterior");
    expect(b).not.toContain("Siguiente ▶");
    await tocar("◀ Anterior");
    expect(ultimo().botones!.flat()).toContain("TR-01");
  });

  it("combustible: pide litros, guarda 120 y vuelve al equipo", async () => {
    const { db, aEquipo, tocar, decir, ultimo, n } = await armar();
    await aEquipo("TR-01");
    await tocar(ACCIONES.combustible);
    expect(ultimo().texto).toMatch(/litros/);
    await decir("120");
    expect(ultimo().texto).toContain("Guardé: ⛽ 120 litros");
    expect(ultimo().botones!.flat()).toContain(VOLVER);
    expect(await n("registros_equipo")).toBe(1);
    const r = (await db.query<{ cantidad: string; unidad: string; fecha: string; tipo: string }>("select cantidad::text, unidad, fecha::text, tipo from registros_equipo")).rows[0];
    expect(r).toEqual({ cantidad: "120", unidad: "litros", fecha: "2026-11-17", tipo: "combustible" });
  });

  it.each(["abc", "0", "-3"])("litros invalidos (%s) repiten la pregunta y no guardan", async (malo) => {
    const { aEquipo, tocar, decir, ultimo, n } = await armar();
    await aEquipo("TR-01");
    await tocar(ACCIONES.combustible);
    await decir(malo);
    expect(ultimo().texto).toContain("No entendí");
    expect(await n("registros_equipo")).toBe(0);
  });

  it("aceite guarda los litros", async () => {
    const { aEquipo, tocar, decir, ultimo } = await armar();
    await aEquipo("TR-01");
    await tocar(ACCIONES.aceite);
    await decir("5,5");
    expect(ultimo().texto).toContain("Guardé: 🛢 5,5 litros de aceite");
  });

  it("service con varios tipos pregunta cual y guarda el elegido", async () => {
    const { db, aEquipo, tocar, ultimo } = await armar();
    await aEquipo("TR-01");
    await tocar(ACCIONES.service);
    expect(ultimo().botones!.flat()).toEqual(expect.arrayContaining(["Frenos", "Filtros", "Engrase", VOLVER]));
    await tocar("Frenos");
    expect(ultimo().texto).toContain("Guardé: 🔧 Frenos");
    expect((await db.query<{ servicio: string }>("select servicio from registros_equipo")).rows).toEqual([{ servicio: "Frenos" }]);
  });

  it("service con un solo tipo guarda directo", async () => {
    const { db, aEquipo, tocar, ultimo } = await armar();
    await db.exec("update tipos_service set activo = false where tipo_equipo = 'CAMIÓN' and nombre <> 'Frenos'");
    await aEquipo("TR-01");
    await tocar(ACCIONES.service);
    expect(ultimo().texto).toContain("Guardé: 🔧 Frenos");
  });

  it("service sin tipos pide el nombre", async () => {
    const { db, aEquipo, tocar, decir, ultimo } = await armar();
    await db.exec("update tipos_service set activo = false where tipo_equipo = 'CAMIÓN'");
    await aEquipo("TR-01");
    await tocar(ACCIONES.service);
    expect(ultimo().texto).toMatch(/qué service/i);
    await decir("Cambio de correa");
    expect(ultimo().texto).toContain("Guardé: 🔧 Cambio de correa");
  });

  it("km y horas guardan una sola lectura", async () => {
    const { db, aEquipo, tocar, decir, ultimo, n } = await armar();
    await aEquipo("TR-01");
    await tocar(ACCIONES.lectura);
    expect(ultimo().texto).toMatch(/km/);
    await decir("85000");
    expect(ultimo().texto).toMatch(/horas/);
    await decir("3200");
    expect(ultimo().texto).toContain("Guardé: 📏 85.000 km · 3.200 h");
    expect(await n("registros_equipo")).toBe(1);
    expect((await db.query<{ km: string; horas: string }>("select km::text, horas::text from registros_equipo")).rows[0]).toEqual({ km: "85000", horas: "3200" });
  });

  it("un km menor al anterior avisa y guarda igual", async () => {
    const { aEquipo, tocar, decir, ultimo, n } = await armar();
    await aEquipo("TR-01");
    await tocar(ACCIONES.lectura); await decir("85000"); await tocar("Omitir");
    await tocar(ACCIONES.lectura); await decir("80000"); await tocar("Omitir");
    expect(ultimo().texto).toContain("menor");
    expect(await n("registros_equipo")).toBe(2);
  });

  it("km y horas omitidos no guardan nada", async () => {
    const { aEquipo, tocar, ultimo, n } = await armar();
    await aEquipo("TR-01");
    await tocar(ACCIONES.lectura); await tocar("Omitir"); await tocar("Omitir");
    expect(ultimo().texto).toContain("No cargaste nada");
    expect(await n("registros_equipo")).toBe(0);
  });

  it("rotura crea la novedad abierta", async () => {
    const { aEquipo, tocar, decir, ultimo, n } = await armar();
    await aEquipo("TR-01");
    await tocar(ACCIONES.rotura);
    expect(ultimo().botones!.flat()).toEqual(expect.arrayContaining(["Fuera de servicio", "En reparación", "Operativo"]));
    await tocar("Fuera de servicio");
    await decir("perdia aceite");
    expect(ultimo().texto).toContain("Guardé: ⚠ Rotura: perdia aceite");
    expect(await n("novedades_equipo")).toBe(1);
  });

  it("Volver a flota y cargar otro equipo: los dos quedan con tilde de hoy", async () => {
    const { aEquipo, tocar, decir, ultimo } = await armar();
    await aEquipo("TR-01");
    await tocar(ACCIONES.combustible); await decir("100");
    await tocar(VOLVER);
    expect(ultimo().botones![0]).toEqual(["CAMIÓN (1/11)"]);
    await tocar("CAMIÓN (1/11)");
    await tocar("TR-02");
    await tocar(ACCIONES.aceite); await decir("4");
    await tocar(VOLVER);
    await tocar("CAMIÓN (2/11)");
    expect(ultimo().botones![0]).toEqual(["TR-01 ✅", "TR-02 ✅"]);
  });

  it("un boton viejo o un texto raro repite el menu sin romper", async () => {
    const { decir, tocar, ultimo } = await armar();
    await decir("/flota");
    await tocar("TR-01");
    expect(ultimo().texto).toContain("No entendí");
    expect(ultimo().botones).toEqual([[TIPO_CAMION], ["BATEA (0/1)"]]);
  });

  it("/jornada y /flota se reemplazan entre si, y /cancelar sale de /flota", async () => {
    const { decir, ultimo } = await armar();
    await decir("/flota");
    await decir("/jornada");
    expect(ultimo().texto).toContain("Bienvenido");
    await decir("/flota");
    expect(ultimo().texto).toContain("Flota");
    await decir("/cancelar");
    expect(ultimo().texto).toContain("Cancelado");
    await decir(TIPO_CAMION);
    expect(ultimo().texto).toContain("No pude entenderlo");
  });
  it("si el equipo se borra con la sesion abierta, avisa y no se traba", async () => {
    const { db, aEquipo, tocar, decir, ultimo, n } = await armar();
    await aEquipo("TR-01");
    await tocar(ACCIONES.combustible);
    await db.exec("delete from equipos where interno = 'TR-01'");
    await decir("120");
    expect(ultimo().texto).toContain("ya no existe");
    expect(await n("registros_equipo")).toBe(0);
    await decir("/flota");
    expect(ultimo().texto).toContain("Flota");
  });

  it("tocar un boton viejo no se guarda como nombre de service ni como nota de rotura", async () => {
    const { db, aEquipo, tocar, decir, ultimo, n } = await armar();
    await db.exec("update tipos_service set activo = false where tipo_equipo = 'CAMIÓN'");
    await aEquipo("TR-01");
    await tocar(ACCIONES.service);
    await decir(ACCIONES.combustible);
    expect(ultimo().texto).toMatch(/con tus palabras/);
    expect(await n("registros_equipo")).toBe(0);
    await tocar(VOLVER);
    await tocar(TIPO_CAMION); await tocar("TR-01");
    await tocar(ACCIONES.rotura); await tocar("Fuera de servicio");
    await decir("Siguiente ▶");
    expect(ultimo().texto).toMatch(/con tus palabras/);
    expect((await db.query<{ n: number }>("select count(*)::int n from novedades_equipo")).rows[0].n).toBe(0);
  });
  it("un equipo inactivo no aparece en /flota ni cuenta en hoy/total", async () => {
    const { db, decir, tocar, ultimo } = await armar();
    await db.exec("update equipos set activo = false where interno = 'TR-11'");
    await decir("/flota");
    expect(ultimo().botones).toEqual([["CAMIÓN (0/10)"], ["BATEA (0/1)"]]);
    await tocar("CAMIÓN (0/10)");
    await tocar("Siguiente ▶");
    expect(ultimo().botones!.flat()).not.toContain("TR-11");
  });
});
