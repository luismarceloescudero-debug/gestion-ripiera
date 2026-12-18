// Edge Function `checklist`: unica puerta de escritura del check list (plan docs/planes/2026-12-18-checklist-equipos.md, T3).
import { afterAll, describe, expect, it } from "vitest";
import { cerrarTodas, nuevaDb } from "../../../tests/db/helpers";
import type { Hecho } from "../../../core/checklist-equipo";
import { manejar, type Deps } from "./handler";
import { avisadorTelegram } from "./avisador";

afterAll(cerrarTodas);

const H1 = "11111111-1111-4111-8111-111111111111";
const CODIGO = "codigo-de-prueba-001";
const PUNTOS = ["Neumáticos", "Frenos", "Luces", "Enganche y perno", "Compuerta/traba", "Pérdidas hidráulicas"];

async function armar(opciones: { avisoFalla?: boolean } = {}) {
  const db = await nuevaDb();
  await db.exec(`
    insert into equipos(interno, tipo, dominio) values ('BA-24', 'BATEA', 'AA111AA'), ('BA-25', 'BATEA', 'AA222AA'), ('BA-26', 'BATEA', 'AA333AA');
    update equipos set activo = false where interno = 'BA-25';
    update equipos set baja_en = '2026-01-01' where interno = 'BA-26';
    insert into personas(nombre, habilitada) values ('Ana Test', true), ('Beto Test', false);
    insert into checklist_enlaces(persona_id, codigo) select id, '${CODIGO}' from personas where nombre = 'Ana Test';
    insert into checklist_enlaces(persona_id, codigo) select id, 'codigo-beto-0002' from personas where nombre = 'Beto Test';
    insert into checklist_enlaces(persona_id, codigo, activo) select id, 'codigo-apagado-03', false from personas where nombre = 'Ana Test';`);
  const avisos: { texto: string; foto?: string }[] = [];
  const logs: unknown[][] = [];
  const deps: Deps = {
    db,
    avisar: async (texto, foto) => {
      if (opciones.avisoFalla) throw new Error("Telegram caido");
      avisos.push({ texto, foto });
    },
    urlFirmada: async (ruta) => `https://storage.test/subir/${ruta}?token=abc`,
    urlFoto: async (ruta) => `https://storage.test/ver/${ruta}`,
    ahora: () => new Date("2026-12-18T09:30:00-03:00"),
    log: (...a) => { logs.push(a); },
  };
  const ids = (await db.query<{ id: string }>("select id from equipos where interno = 'BA-24'")).rows[0].id;
  return { db, deps, avisos, logs, equipoId: ids };
}

const hecho = (equipoId: string, extra: Partial<Hecho> = {}): Hecho => ({
  id: H1, equipoId, fecha: "2026-12-18", turno: "dia", hora: "2026-12-18T06:12:00-03:00", origen: "web", tarde: false,
  respuestas: PUNTOS.map((punto) => ({ punto, estado: "bien" as const, grave: false })), ...extra,
});
const conFalla = (h: Hecho, punto: string, r: Partial<Hecho["respuestas"][number]>): Hecho =>
  ({ ...h, respuestas: h.respuestas.map((x) => (x.punto === punto ? { ...x, estado: "falla", ...r } : x)) });
const n = async (db: Awaited<ReturnType<typeof armar>>["db"], tabla: string) =>
  (await db.query<{ n: number }>(`select count(*)::int n from ${tabla}`)).rows[0].n;

describe("acceso con el codigo personal", () => {
  it("un codigo falso, apagado, de persona no habilitada o sin codigo da 401", async () => {
    const { deps, equipoId } = await armar();
    for (const codigo of ["falso-falso-falso", "codigo-apagado-03", "codigo-beto-0002", "", undefined as unknown as string]) {
      for (const accion of ["inicio", "guardar", "foto"]) {
        const r = await manejar({ accion, codigo, hecho: hecho(equipoId), hechoId: H1, punto: "Frenos" }, deps);
        expect(r.status, `${accion} con ${String(codigo)}`).toBe(401);
        expect(r.json).toEqual({ errores: ["enlace no válido"] });
      }
    }
  });

  it("una persona inactiva (activa=false) da 401", async () => {
    const { db, deps } = await armar();
    await db.exec("update personas set activa = false where nombre = 'Ana Test'");
    expect((await manejar({ accion: "inicio", codigo: CODIGO }, deps)).status).toBe(401);
  });

  it("una accion desconocida o un cuerpo roto da 400", async () => {
    const { deps } = await armar();
    expect((await manejar({ accion: "borrar", codigo: CODIGO }, deps)).status).toBe(400);
    expect((await manejar("hola", deps)).status).toBe(400);
  });
});

describe("accion inicio", () => {
  it("devuelve la persona, solo los equipos activos y de alta, los puntos activos y la ultima lectura", async () => {
    const { db, deps, equipoId } = await armar();
    await db.exec(`insert into registros_equipo(equipo_id, fecha, tipo, horas) values ('${equipoId}', '2026-12-17', 'lectura', 4500)`);
    await db.exec(`insert into registros_equipo(equipo_id, fecha, tipo, km) values ('${equipoId}', '2026-12-17', 'lectura', 90210)`);
    await db.exec("update checklist_puntos set activo = false where tipo = 'BA' and punto = 'Luces'");
    const r = await manejar({ accion: "inicio", codigo: CODIGO }, deps);
    expect(r.status).toBe(200);
    const j = r.json as { persona: { nombre: string }; equipos: { id: string; interno: string; dominio: string; estado: string; ultima: { horometro?: number; km?: number } }[]; puntos: { tipo: string; punto: string; activo: boolean }[]; ultimoEquipoId?: string };
    expect(j.persona).toEqual({ nombre: "Ana Test" });
    expect(j.equipos.map((e) => e.interno)).toEqual(["BA-24"]);
    expect(j.equipos[0]).toMatchObject({ id: equipoId, dominio: "AA111AA", estado: "operativo", ultima: { horometro: 4500, km: 90210 } });
    expect(j.puntos.every((p) => p.activo)).toBe(true);
    expect(j.puntos.some((p) => p.tipo === "BA" && p.punto === "Luces")).toBe(false);
    expect(j.puntos.some((p) => p.tipo === "BA" && p.punto === "Frenos")).toBe(true);
    expect(j.ultimoEquipoId).toBeUndefined();
  });

  it("los equipos fuera de servicio vienen con su estado y ultimoEquipoId es el del ultimo check list de esa persona", async () => {
    const { db, deps, equipoId } = await armar();
    await db.exec(`insert into novedades_equipo(equipo_id, tipo, estado) values ('${equipoId}', 'rotura', 'fuera_de_servicio')`);
    expect((await manejar({ accion: "guardar", codigo: CODIGO, hecho: hecho(equipoId) }, deps)).status).toBe(200);
    const j = (await manejar({ accion: "inicio", codigo: CODIGO }, deps)).json as { equipos: { estado: string }[]; ultimoEquipoId?: string };
    expect(j.equipos[0].estado).toBe("fuera_de_servicio");
    expect(j.ultimoEquipoId).toBe(equipoId);
  });
});

describe("accion guardar", () => {
  it("todo bien: guarda hecho y respuestas, calcula tarde en el servidor y no avisa", async () => {
    const { db, deps, avisos, equipoId } = await armar();
    const r = await manejar({ accion: "guardar", codigo: CODIGO, hecho: hecho(equipoId, { tarde: true, horometro: 4600 }) }, deps);
    expect(r).toEqual({ status: 200, json: { ok: true, duplicado: false, avisos: [] } });
    expect(await n(db, "checklist_hechos")).toBe(1);
    expect(await n(db, "checklist_respuestas")).toBe(PUNTOS.length);
    const h = (await db.query<{ tarde: boolean; persona: string }>("select h.tarde, p.nombre persona from checklist_hechos h join personas p on p.id = h.persona_id")).rows[0];
    expect(h).toEqual({ tarde: false, persona: "Ana Test" }); // la persona sale del codigo; tarde lo calcula la funcion
    expect(avisos).toEqual([]);
  });

  it("cargado a las 20 h para un turno de dia queda marcado tarde", async () => {
    const { db, deps, equipoId } = await armar();
    await manejar({ accion: "guardar", codigo: CODIGO, hecho: hecho(equipoId, { hora: "2026-12-18T20:00:00-03:00" }) }, deps);
    expect((await db.query<{ tarde: boolean }>("select tarde from checklist_hechos")).rows[0].tarde).toBe(true);
  });

  it("invariante 1: respuestas que faltan o sobran dan 400 y no se guarda nada", async () => {
    const { db, deps, equipoId } = await armar();
    const h = hecho(equipoId);
    const faltante = await manejar({ accion: "guardar", codigo: CODIGO, hecho: { ...h, respuestas: h.respuestas.slice(1) } }, deps);
    expect(faltante.status).toBe(400);
    expect((faltante.json as { errores: string[] }).errores.join(" ")).toContain("Neumáticos");
    const repetida = await manejar({ accion: "guardar", codigo: CODIGO, hecho: { ...h, respuestas: [...h.respuestas, h.respuestas[0]] } }, deps);
    expect(repetida.status).toBe(400);
    expect(await n(db, "checklist_hechos")).toBe(0);
  });

  it("una falla sin nota ni foto da 400", async () => {
    const { db, deps, equipoId } = await armar();
    const r = await manejar({ accion: "guardar", codigo: CODIGO, hecho: conFalla(hecho(equipoId), "Frenos", {}) }, deps);
    expect(r.status).toBe(400);
    expect(await n(db, "checklist_hechos")).toBe(0);
  });

  it("equipo inexistente, de baja o inactivo da 400; un id que no es uuid, tambien", async () => {
    const { db, deps } = await armar();
    const ids = (await db.query<{ id: string; interno: string }>("select id, interno from equipos")).rows;
    for (const e of ids.filter((x) => x.interno !== "BA-24")) {
      const r = await manejar({ accion: "guardar", codigo: CODIGO, hecho: hecho(e.id) }, deps);
      expect(r.status, e.interno).toBe(400);
    }
    expect((await manejar({ accion: "guardar", codigo: CODIGO, hecho: hecho("99999999-9999-4999-8999-999999999999") }, deps)).status).toBe(400);
    expect((await manejar({ accion: "guardar", codigo: CODIGO, hecho: { ...hecho(ids[0].id), id: "no-es-uuid" } }, deps)).status).toBe(400);
    expect(await n(db, "checklist_hechos")).toBe(0);
  });

  it("invariante 8: horometro menor que la ultima lectura se guarda y vuelve como aviso", async () => {
    const { db, deps, equipoId } = await armar();
    await db.exec(`insert into registros_equipo(equipo_id, fecha, tipo, horas) values ('${equipoId}', '2026-12-17', 'lectura', 4500)`);
    const r = await manejar({ accion: "guardar", codigo: CODIGO, hecho: hecho(equipoId, { horometro: 4400 }) }, deps);
    expect(r.status).toBe(200);
    expect((r.json as { avisos: string[] }).avisos[0]).toContain("4500");
  });

  it("con horometro o km agrega una lectura en registros_equipo; sin ellos, no", async () => {
    const { db, deps, equipoId } = await armar();
    await manejar({ accion: "guardar", codigo: CODIGO, hecho: hecho(equipoId, { horometro: 4600, km: 91000 }) }, deps);
    const l = (await db.query<{ horas: string; km: string; fecha: string; persona: string }>(
      "select r.horas, r.km, r.fecha::text, p.nombre persona from registros_equipo r join personas p on p.id = r.persona_id where r.tipo = 'lectura'")).rows;
    expect(l).toHaveLength(1);
    expect(l[0]).toMatchObject({ horas: "4600", km: "91000", fecha: "2026-12-18", persona: "Ana Test" });
    const s = await armar();
    await manejar({ accion: "guardar", codigo: CODIGO, hecho: hecho(s.equipoId) }, s.deps);
    expect(await n(s.db, "registros_equipo")).toBe(0);
  });

  it("invariante 3: el mismo hecho mandado 5 veces se guarda una vez y los repetidos dicen duplicado", async () => {
    const { db, deps, equipoId } = await armar();
    const h = hecho(equipoId, { horometro: 4600 });
    const rs = [];
    for (let i = 0; i < 5; i++) rs.push(await manejar({ accion: "guardar", codigo: CODIGO, hecho: h }, deps));
    expect(rs.map((r) => (r.json as { duplicado: boolean }).duplicado)).toEqual([false, true, true, true, true]);
    expect(rs.every((r) => r.status === 200)).toBe(true);
    expect(await n(db, "checklist_hechos")).toBe(1);
    expect(await n(db, "checklist_respuestas")).toBe(PUNTOS.length);
    expect(await n(db, "registros_equipo")).toBe(1);
  });
});

describe("falla grave", () => {
  const grave = (equipoId: string) => conFalla(hecho(equipoId), "Frenos", { grave: true, nota: "no frena", foto: "h/frenos.jpg" });

  it("invariante 2: abre UNA novedad fuera de servicio con el id del check list y manda UN aviso, aunque llegue 3 veces", async () => {
    const { db, deps, avisos, equipoId } = await armar();
    for (let i = 0; i < 3; i++) expect((await manejar({ accion: "guardar", codigo: CODIGO, hecho: grave(equipoId) }, deps)).status).toBe(200);
    const nov = (await db.query<{ tipo: string; estado: string; nota: string; cerrada_en: string | null }>("select tipo::text, estado::text, nota, cerrada_en::text from novedades_equipo")).rows;
    expect(nov).toHaveLength(1);
    expect(nov[0]).toMatchObject({ tipo: "rotura", estado: "fuera_de_servicio", cerrada_en: null });
    expect(nov[0].nota).toContain(H1);
    expect(avisos).toHaveLength(1);
    expect(avisos[0].texto).toContain("BA-24");
    expect(avisos[0].texto).toContain("Frenos");
    expect(avisos[0].foto).toBe("https://storage.test/ver/h/frenos.jpg");
  });

  it("no abre otra novedad si ya hay una abierta para ese check list", async () => {
    const { db, deps, avisos, equipoId } = await armar();
    await db.exec(`insert into novedades_equipo(equipo_id, tipo, estado, nota) values ('${equipoId}', 'rotura', 'fuera_de_servicio', 'Check list ${H1}')`);
    await manejar({ accion: "guardar", codigo: CODIGO, hecho: grave(equipoId) }, deps);
    expect(await n(db, "novedades_equipo")).toBe(1);
    expect(avisos).toHaveLength(0);
  });

  it("una falla que no es grave no abre novedad ni avisa", async () => {
    const { db, deps, avisos, equipoId } = await armar();
    await manejar({ accion: "guardar", codigo: CODIGO, hecho: conFalla(hecho(equipoId), "Luces", { nota: "una baliza quemada" }) }, deps);
    expect(await n(db, "novedades_equipo")).toBe(0);
    expect(avisos).toHaveLength(0);
    expect(await n(db, "checklist_respuestas")).toBe(PUNTOS.length);
  });

  it("si el aviso falla, lo guardado no se pierde y queda en el log", async () => {
    const { db, deps, logs, equipoId } = await armar({ avisoFalla: true });
    const r = await manejar({ accion: "guardar", codigo: CODIGO, hecho: grave(equipoId) }, deps);
    expect(r).toEqual({ status: 200, json: { ok: true, duplicado: false, avisos: [] } });
    expect(await n(db, "checklist_hechos")).toBe(1);
    expect(await n(db, "novedades_equipo")).toBe(1);
    expect(logs.flat().join(" ")).toContain("Telegram caido");
  });

  it("si la foto del aviso no se puede firmar, el aviso sale igual sin foto", async () => {
    const { deps, avisos, equipoId } = await armar();
    deps.urlFoto = async () => { throw new Error("sin storage"); };
    await manejar({ accion: "guardar", codigo: CODIGO, hecho: grave(equipoId) }, deps);
    expect(avisos).toHaveLength(1);
    expect(avisos[0].foto).toBeUndefined();
  });
});

describe("accion foto", () => {
  it("devuelve una URL firmada y una ruta dentro del check list", async () => {
    const { deps } = await armar();
    const r = await manejar({ accion: "foto", codigo: CODIGO, hechoId: H1, punto: "Frenos" }, deps);
    expect(r.status).toBe(200);
    const j = r.json as { subirA: string; ruta: string };
    expect(j.ruta.startsWith(`${H1}/`)).toBe(true);
    expect(j.ruta.endsWith(".jpg")).toBe(true);
    expect(j.subirA).toContain(j.ruta);
  });

  it("rechaza un hechoId que no es uuid (no se puede escapar de la carpeta)", async () => {
    const { deps } = await armar();
    expect((await manejar({ accion: "foto", codigo: CODIGO, hechoId: "../otro", punto: "Frenos" }, deps)).status).toBe(400);
  });
});

describe("avisador de Telegram", () => {
  it("manda sendMessage al chat de CHECKLIST_AVISOS_CHAT_ID y sendPhoto si hay foto", async () => {
    const llamadas: { url: string; body: Record<string, unknown> }[] = [];
    const fetchFalso = (async (url: string, init: { body: string }) => {
      llamadas.push({ url, body: JSON.parse(init.body) });
      return { ok: true, text: async () => "" };
    }) as unknown as typeof fetch;
    const avisar = avisadorTelegram({ token: "TOK", chatId: -100123, fetch: fetchFalso });
    await avisar("hola");
    await avisar("con foto", "https://x/y.jpg");
    expect(llamadas[0].url).toBe("https://api.telegram.org/botTOK/sendMessage");
    expect(llamadas[0].body).toMatchObject({ chat_id: -100123, text: "hola" });
    expect(llamadas[1].url).toBe("https://api.telegram.org/botTOK/sendPhoto");
    expect(llamadas[1].body).toMatchObject({ chat_id: -100123, photo: "https://x/y.jpg", caption: "con foto" });
  });

  it("si Telegram contesta error, lanza (el handler lo anota en el log)", async () => {
    const fetchFalso = (async () => ({ ok: false, status: 400, text: async () => "chat not found" })) as unknown as typeof fetch;
    await expect(avisadorTelegram({ token: "T", chatId: 1, fetch: fetchFalso })("x")).rejects.toThrow("chat not found");
  });

  it("si sendPhoto falla, reintenta como texto para que el aviso llegue igual", async () => {
    const urls: string[] = [];
    const fetchFalso = (async (url: string) => {
      urls.push(url);
      return url.endsWith("sendPhoto") ? { ok: false, status: 400, text: async () => "bad url" } : { ok: true, text: async () => "" };
    }) as unknown as typeof fetch;
    await avisadorTelegram({ token: "T", chatId: 1, fetch: fetchFalso })("x", "https://x/y.jpg");
    expect(urls.map((u) => u.split("/").pop())).toEqual(["sendPhoto", "sendMessage"]);
  });
});
