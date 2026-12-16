import { afterAll, describe, expect, it } from "vitest";
import { cerrarTodas, nuevaDb } from "../../../tests/db/helpers";
import { ACCIONES } from "../../../core/flota";
import { handleUpdate, type Deps } from "./handler";

afterAll(cerrarTodas);

// Personas e internos inventados. Spec: docs/specs/deshacer.md.
const CHOFER = { id: 222, first_name: "Chofer", last_name: "Prueba" };
const OTRO = { id: 333, first_name: "Otro", last_name: "Prueba" };
const TABLAS = ["movimientos", "registros_equipo", "novedades_equipo", "jornadas", "produccion", "despachos", "stock_diario", "paradas", "consumos", "requerimientos"];

async function armar() {
  const db = await nuevaDb();
  await db.exec("insert into personas(nombre, rol) values ('Chofer Prueba', 'chofer'), ('Otro Prueba', 'chofer')");
  await db.exec("insert into equipos(interno, tipo) values ('VL-91', 'CAMIÓN VOLCADOR'), ('VL-92', 'CAMIÓN VOLCADOR'), ('VL-93', 'CAMIÓN VOLCADOR')");
  const enviados: { texto: string; botones?: string[][] }[] = [];
  let ahora = new Date("2026-11-17T20:00:00-03:00");
  const deps: Deps = {
    db, adminChatId: 5,
    enviar: async (_c, texto, botones) => { enviados.push({ texto, botones }); },
    interpretar: async () => ({ eventos: [], faltan: [], confianza: 0 }),
    ahora: () => ahora,
  };
  let id = 0;
  const decirDe = (u: typeof CHOFER) => (texto: string) => handleUpdate({ update_id: ++id, message: { message_id: id, chat: { id: u.id }, from: u, text: texto, date: 1 } }, deps);
  const decir = decirDe(CHOFER);
  const tocarEn = (msgId: number, data: string) => handleUpdate({ update_id: ++id, callback_query: { id: String(id), from: CHOFER, data, message: { message_id: msgId, chat: { id: CHOFER.id } } } }, deps);
  await decir("/start");
  await decirDe(OTRO)("/start");
  await db.exec("update personas set habilitada = true");
  enviados.length = 0;
  const ultimo = () => enviados[enviados.length - 1];
  /** Todo lo que el bot pudo tocar, para comparar antes y despues. */
  const foto = async () => {
    const f: Record<string, unknown[]> = {};
    for (const t of TABLAS) f[t] = (await db.query(`select to_jsonb(x) j from ${t} x order by id`)).rows;
    return f;
  };
  const viajes = async (quien: (t: string) => Promise<void>, camion: string, cantidad: string) => {
    await quien("/viajes");
    for (const r of [camion, "Pozo", "Zaranda", cantidad, "NO", "SÍ"]) await quien(r);
  };
  const avanzarDia = () => { ahora = new Date(ahora.getTime() + 24 * 3600 * 1000); };
  return { db, decir, decirOtro: decirDe(OTRO), tocarEn, ultimo, foto, viajes, avanzarDia };
}

describe("/deshacer (dueño, 16/12)", () => {
  it("muestra lo ultimo que guardo esa persona y con SÍ lo borra: las tablas quedan como antes", async () => {
    const { db, decir, ultimo, foto, viajes } = await armar();
    const antes = await foto();
    await viajes(decir, "VL-91", "56");
    expect((await db.query("select * from movimientos")).rows).toHaveLength(1);
    await decir("/deshacer");
    expect(ultimo().texto).toContain("56 viajes de VL-91");
    expect(ultimo().texto).toContain("Pozo → Zaranda");
    expect(ultimo().botones).toEqual([["SÍ", "NO"]]);
    await decir("SÍ");
    expect(ultimo().texto).toMatch(/^Borrado: 56 viajes de VL-91/);
    expect(await foto()).toEqual(antes);
    const c = (await db.query<{ accion: string; tabla: string }>("select accion, tabla from cambios_admin")).rows;
    expect(c).toEqual([{ accion: "deshacer", tabla: "cargas_bot" }]);
    expect((await db.query("select 1 from cargas_bot where deshecha_en is not null")).rows).toHaveLength(1);
  });

  it("NO no borra nada; sin cargas de hoy avisa; lo ya deshecho no vuelve", async () => {
    const { db, decir, ultimo, viajes } = await armar();
    await decir("/deshacer");
    expect(ultimo().texto).toBe("No tenés cargas de hoy para deshacer.");
    await viajes(decir, "VL-91", "5");
    await decir("/deshacer");
    await decir("NO");
    expect(ultimo().texto).toMatch(/no borré nada/i);
    expect((await db.query("select * from movimientos")).rows).toHaveLength(1);
    await decir("/deshacer");
    await decir("SÍ");
    await decir("/deshacer");
    expect(ultimo().texto).toBe("No tenés cargas de hoy para deshacer.");
  });

  it("solo lo propio y solo lo de hoy; un segundo /deshacer ofrece la carga anterior", async () => {
    const { db, decir, decirOtro, ultimo, viajes, avanzarDia } = await armar();
    await viajes(decir, "VL-91", "3");
    avanzarDia();
    await viajes(decir, "VL-92", "4");
    await viajes(decir, "VL-91", "7");
    await viajes(decirOtro, "VL-93", "9");
    await decir("/deshacer");
    expect(ultimo().texto).toContain("7 viajes de VL-91");
    await decir("SÍ");
    await decir("/deshacer");
    expect(ultimo().texto).toContain("4 viajes de VL-92");
    await decir("SÍ");
    await decir("/deshacer");
    expect(ultimo().texto).toBe("No tenés cargas de hoy para deshacer.");
    const quedan = (await db.query<{ interno: string; cantidad: string; fecha: string }>("select interno, cantidad::text, fecha::text from movimientos order by fecha, interno")).rows;
    expect(quedan).toEqual([{ interno: "VL-91", cantidad: "3", fecha: "2026-11-17" }, { interno: "VL-93", cantidad: "9", fecha: "2026-11-18" }]);
  });

  it("todo o nada: si otra carga cambio la fila despues, no borra nada y avisa", async () => {
    const { db, decir, decirOtro, ultimo, viajes } = await armar();
    await viajes(decir, "VL-91", "56");
    await viajes(decirOtro, "VL-91", "30");
    await decir("/deshacer");
    await decir("SÍ");
    expect(ultimo().texto).toMatch(/otra carga/);
    expect((await db.query<{ c: string }>("select cantidad::text c from movimientos")).rows).toEqual([{ c: "30" }]);
    expect((await db.query("select 1 from cargas_bot where deshecha_en is not null")).rows).toHaveLength(0);
    // El otro deshace lo suyo: vuelve la cantidad anterior (no se borra la fila) y despues el primero puede deshacer.
    await decirOtro("/deshacer");
    await decirOtro("SÍ");
    expect((await db.query<{ c: string }>("select cantidad::text c from movimientos")).rows).toEqual([{ c: "56" }]);
    await decir("/deshacer");
    await decir("SÍ");
    expect((await db.query("select 1 from movimientos")).rows).toHaveLength(0);
  });

  it("doble toque en SÍ deshace una sola vez", async () => {
    const { db, decir, tocarEn, viajes } = await armar();
    await viajes(decir, "VL-91", "3");
    await viajes(decir, "VL-92", "4");
    await decir("/deshacer");
    await Promise.all([tocarEn(70, "SÍ"), tocarEn(70, "SÍ")]);
    await tocarEn(71, "SÍ");
    expect((await db.query<{ interno: string }>("select interno from movimientos")).rows).toEqual([{ interno: "VL-91" }]);
  });

  it("/flota: deshace una carga de combustible y una rotura (vuelve a abrir la novedad que cerro)", async () => {
    const { db, decir, ultimo, foto } = await armar();
    const vl = (await db.query<{ id: string }>("select id from equipos where interno = 'VL-91'")).rows[0].id;
    await db.query("insert into novedades_equipo(equipo_id, tipo, estado) values ($1, 'rotura', 'en_reparacion')", [vl]);
    const antes = await foto();
    await decir("/flota");
    for (const r of ["CAMIÓN VOLCADOR (0/3)", "VL-91", ACCIONES.combustible, "200"]) await decir(r);
    for (const r of [ACCIONES.rotura, "Fuera de servicio", "Omitir"]) await decir(r);
    await decir("/deshacer");
    expect(ultimo().texto).toContain("VL-91");
    expect(ultimo().texto).toContain("Rotura");
    await decir("SÍ");
    await decir("/deshacer");
    expect(ultimo().texto).toContain("200 litros");
    await decir("SÍ");
    expect(await foto()).toEqual(antes);
  });

  it("parte del dia: deshace la jornada entera; la jornada que otra carga uso no se borra", async () => {
    const { db, decir, decirOtro, ultimo, foto } = await armar();
    const parte = async (quien: (t: string) => Promise<void>, cantidad: string) => {
      await quien("/jornada");
      for (const r of ["10 horas", "Dibacco PA07", "NO", "ripio 6/25", "Listo", cantidad, "paladas", "Listo", "Listo", "Omitir", "NO", "SÍ"]) await quien(r);
    };
    const antes = await foto();
    await parte(decir, "190");
    await decir("/deshacer");
    expect(ultimo().texto).toContain("Dibacco PA07");
    await decir("SÍ");
    expect(await foto()).toEqual(antes);
    await parte(decir, "100");
    await parte(decirOtro, "50");
    await decir("/deshacer");
    await decir("SÍ");
    expect((await db.query<{ c: string }>("select cantidad::text c from produccion")).rows).toEqual([{ c: "50" }]);
    expect((await db.query("select 1 from jornadas")).rows).toHaveLength(1);
  });
});
