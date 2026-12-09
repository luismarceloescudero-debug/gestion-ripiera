import { afterAll, describe, expect, it } from "vitest";
import { cerrarTodas, nuevaDb } from "../../../tests/db/helpers";
import { handleUpdate, type Deps, type TelegramUpdate } from "./handler";

afterAll(cerrarTodas);

const DUENO = { id: 5, first_name: "Dueno", last_name: "Test" };
const WALTER = { id: 111, first_name: "Walter", last_name: "Test" };
const NOADMIN = "Eso es solo para administradores.";

type Usuario = { id: number; first_name: string; last_name?: string };

async function armar(extra: Partial<Deps> = {}) {
  const db = await nuevaDb();
  await db.exec("insert into personas(nombre, rol) values ('Walter Test', 'jefe de turno'), ('Dueno Test', 'dueno')");
  await db.exec("insert into equipos(interno, tipo) values ('TR-90','CAMIÓN')");
  const enviados: { chatId: number; texto: string; botones?: string[][] }[] = [];
  const deps: Deps = {
    db, adminChatId: DUENO.id,
    enviar: async (chatId, texto, botones) => { enviados.push({ chatId, texto, botones }); },
    interpretar: async () => ({ eventos: [], faltan: [], confianza: 0 }),
    ahora: () => new Date("2026-11-17T20:00:00-03:00"),
    ...extra,
  };
  let id = 0;
  const decirComo = (u: Usuario, texto: string, chat = 999) => handleUpdate({ update_id: ++id, message: { message_id: id, chat: { id: chat }, from: u, text: texto, date: 1 } } as TelegramUpdate, deps);
  const tocarComo = (u: Usuario, data: string, chat = 999) => handleUpdate({ update_id: ++id, callback_query: { id: String(id), from: u, data, message: { chat: { id: chat } } } } as TelegramUpdate, deps);
  for (const u of [WALTER, DUENO]) await decirComo(u, "/start");
  await db.exec("update personas set habilitada = true");
  enviados.length = 0;
  const ultimo = () => enviados[enviados.length - 1];
  const n = async (sql: string) => (await db.query<{ n: number }>(sql)).rows[0].n;
  return { db, deps, decirComo, tocarComo, ultimo, n, enviados };
}

describe("quien puede usar /editar, /asignar y /quitar", () => {
  it("un no administrador es rechazado en los tres comandos y no cambia nada", async () => {
    const { decirComo, ultimo, n } = await armar();
    for (const c of ["/editar", "/asignar administrador Walter Test", "/quitar administrador Walter Test"]) {
      await decirComo(WALTER, c);
      expect(ultimo().texto).toBe(NOADMIN);
    }
    expect(await n("select count(*)::int n from personas where es_admin")).toBe(0);
    expect(await n("select count(*)::int n from cambios_admin")).toBe(0);
  });

  it("el dueno abre /editar y ve el menu", async () => {
    const { decirComo, ultimo } = await armar();
    await decirComo(DUENO, "/editar");
    expect(ultimo().botones!.flat()).toEqual(expect.arrayContaining(["Servicios", "Equipos", "Etiquetas"]));
  });

  it("un administrador del grupo entra en el grupo; si Telegram falla se niega; en privado no cuenta", async () => {
    const llamadas: number[][] = [];
    const ok = await armar({ grupoChatId: -100, esAdminDelGrupo: async (c, u) => { llamadas.push([c, u]); return true; } });
    await ok.decirComo(WALTER, "/editar", -100);
    expect(ok.ultimo().botones!.flat()).toContain("Servicios");
    expect(llamadas).toEqual([[-100, 111]]);
    await ok.decirComo(WALTER, "/cancelar", -100);
    await ok.decirComo(WALTER, "/editar", 111);
    expect(ok.ultimo().texto).toBe(NOADMIN);

    const falla = await armar({ grupoChatId: -100, esAdminDelGrupo: async () => { throw new Error("sin red"); } });
    await falla.decirComo(WALTER, "/editar", -100);
    expect(falla.ultimo().texto).toBe(NOADMIN);
  });

  it("el dueno asigna administrador por nombre y esa persona puede usar /editar en privado", async () => {
    const { decirComo, ultimo, n } = await armar();
    await decirComo(DUENO, "/asignar administrador Walter Test");
    expect(ultimo().texto).toContain("Walter Test");
    expect(await n("select count(*)::int n from personas where es_admin and nombre = 'Walter Test'")).toBe(1);
    await decirComo(WALTER, "/editar", 111);
    expect(ultimo().botones!.flat()).toContain("Servicios");
    await decirComo(DUENO, "/quitar administrador Walter Test");
    await decirComo(WALTER, "/cancelar", 111);
    await decirComo(WALTER, "/editar", 111);
    expect(ultimo().texto).toBe(NOADMIN);
  });

  it("/asignar sin la palabra administrador explica como se usa", async () => {
    const { decirComo, ultimo } = await armar();
    await decirComo(DUENO, "/asignar Walter Test");
    expect(ultimo().texto).toMatch(/\/asignar administrador/);
  });

  it("una sesion de /editar abierta deja de servir si a la persona le quitan el permiso", async () => {
    const { db, decirComo, tocarComo, ultimo } = await armar();
    await db.exec("update personas set es_admin = true where nombre = 'Walter Test'");
    await decirComo(WALTER, "/editar", 111);
    await db.exec("update personas set es_admin = false where nombre = 'Walter Test'");
    await tocarComo(WALTER, "Servicios", 111);
    expect(ultimo().texto).toBe(NOADMIN);
  });

  it("el administrador de OTRO grupo, o de cualquier grupo si no hay grupo configurado, no es administrador", async () => {
    const otro = await armar({ grupoChatId: -100, esAdminDelGrupo: async () => true });
    await otro.decirComo(WALTER, "/editar", -200);
    expect(otro.ultimo().texto).toBe(NOADMIN);
    const sinConfig = await armar({ esAdminDelGrupo: async () => true });
    await sinConfig.decirComo(WALTER, "/editar", -100);
    expect(sinConfig.ultimo().texto).toBe(NOADMIN);
  });

  it("nadie puede quitar al dueno ni quitarse a si mismo desde /editar", async () => {
    const { db, decirComo, tocarComo, ultimo, n } = await armar();
    await db.exec("update personas set es_admin = true where nombre = 'Walter Test'");
    await decirComo(WALTER, "/editar", 111);
    await tocarComo(WALTER, "Choferes y personal", 111);
    await tocarComo(WALTER, "Dueno Test", 111);
    await tocarComo(WALTER, "🗑 Quitar", 111);
    expect(ultimo().texto).toMatch(/no se puede/i);
    await decirComo(DUENO, "/editar", 5);
    await tocarComo(DUENO, "Choferes y personal", 5);
    await tocarComo(DUENO, "Dueno Test", 5);
    await tocarComo(DUENO, "🗑 Quitar", 5);
    expect(ultimo().texto).toMatch(/no se puede/i);
    expect(await n("select count(*)::int n from personas where nombre = 'Dueno Test' and activa and habilitada")).toBe(1);
  });

  it("el dueno entra aunque su persona figure sin habilitar", async () => {
    const { db, decirComo, ultimo } = await armar();
    await db.exec("update personas set habilitada = false where nombre = 'Dueno Test'");
    await decirComo(DUENO, "/editar", 5);
    expect(ultimo().botones!.flat()).toContain("Servicios");
  });
});

describe("/editar de punta a punta", () => {
  it("agrega un servicio desde el bot y el registro de cambios queda", async () => {
    const { decirComo, tocarComo, ultimo, n } = await armar();
    await decirComo(DUENO, "/editar");
    await tocarComo(DUENO, "Servicios");
    await tocarComo(DUENO, "➕ Agregar");
    await decirComo(DUENO, "camion");
    await decirComo(DUENO, "Cambio de correa");
    expect(ultimo().botones).toEqual([["SÍ", "CORREGIR"]]);
    await tocarComo(DUENO, "SÍ");
    expect(ultimo().texto).toContain("Listo");
    expect(await n("select count(*)::int n from tipos_service where nombre = 'Cambio de correa'")).toBe(1);
    expect(await n("select count(*)::int n from cambios_admin")).toBe(1);
  });

  it("Salir termina la sesion y /cancelar tambien", async () => {
    const { decirComo, tocarComo, ultimo, n } = await armar();
    await decirComo(DUENO, "/editar");
    await tocarComo(DUENO, "↩ Salir");
    expect(ultimo().texto).toMatch(/salí/i);
    expect(await n("select count(*)::int n from sesiones_bot")).toBe(0);
    await decirComo(DUENO, "/editar");
    await decirComo(DUENO, "/cancelar");
    expect(ultimo().texto).toContain("Cancelado");
  });

  it("los DNI y telefonos escritos en /editar o /asignar no quedan en mensajes_originales", async () => {
    const { db, decirComo, tocarComo, n } = await armar();
    await decirComo(DUENO, "/editar");
    await tocarComo(DUENO, "Choferes y personal");
    await tocarComo(DUENO, "➕ Agregar");
    await decirComo(DUENO, "Cora Test");
    await decirComo(DUENO, "11.222.333");
    await decirComo(DUENO, "+54 9 261 555-1234");
    await decirComo(DUENO, "/asignar administrador 11222333");
    const textos = (await db.query<{ texto: string }>("select texto from mensajes_originales")).rows.map((r) => r.texto).join(" | ");
    expect(textos).not.toContain("11.222.333");
    expect(textos).not.toContain("555-1234");
    expect(textos).not.toContain("11222333");
    expect(await n("select count(*)::int n from mensajes_originales")).toBeGreaterThan(3);
  });

  it("/jornada, /flota y /cancelar siguen funcionando con /editar abierto", async () => {
    const { decirComo, ultimo } = await armar();
    await decirComo(DUENO, "/editar");
    await decirComo(DUENO, "/flota");
    expect(ultimo().texto).toContain("Flota");
    await decirComo(DUENO, "/editar");
    await decirComo(DUENO, "/jornada");
    expect(ultimo().texto).toContain("Bienvenido");
  });

  it("un boton Habilitar viejo no le devuelve el acceso a una persona quitada", async () => {
    const { db, tocarComo } = await armar();
    await db.exec("insert into personas(nombre, telegram_id, activa, habilitada) values ('Ines Test', 333, false, false)");
    await tocarComo(DUENO, "Habilitar Ines Test (333)", 5);
    expect((await db.query<{ habilitada: boolean }>("select habilitada from personas where nombre = 'Ines Test'")).rows[0].habilitada).toBe(false);
  });

  it("un texto que parece DNI o telefono no se guarda tal cual aunque no haya sesion", async () => {
    const { db, decirComo } = await armar();
    await decirComo(WALTER, "11222333", 111);
    await decirComo(WALTER, "+54 9 261 555-1234", 111);
    const textos = (await db.query<{ texto: string }>("select texto from mensajes_originales")).rows.map((r) => r.texto).join(" | ");
    expect(textos).not.toContain("11222333");
    expect(textos).not.toContain("555-1234");
  });

  it("/chatid dice el ID del chat (para configurar el grupo)", async () => {
    const { decirComo, ultimo } = await armar();
    await decirComo(WALTER, "/chatid", -100);
    expect(ultimo().texto).toContain("-100");
  });
});

describe("/editar con varios datos, por el chat", () => {
  it("un mensaje con varios datos se confirma una vez y no se guarda en mensajes_originales", async () => {
    const { db, decirComo, tocarComo, ultimo, n } = await armar();
    await db.exec("insert into personas(nombre, dni) values ('Ana Test', '12345678')");
    await decirComo(DUENO, "/editar", 5);
    await decirComo(DUENO, "Choferes y personal", 5);
    await decirComo(DUENO, "Ana Test (***678)", 5);
    await decirComo(DUENO, "✏ Editar dato", 5);
    await decirComo(DUENO, "DNI: 23456789\nTeléfono: 261 555-1234", 5);
    expect(ultimo().botones!.flat()).toContain("SÍ");
    await decirComo(DUENO, "SÍ", 5);
    expect(await n("select count(*)::int n from personas where dni = '23456789' and telefono = '261 555-1234'")).toBe(1);
    expect(await n("select count(*)::int n from mensajes_originales where texto like '%23456789%' or texto like '%555-1234%'")).toBe(0);
    void tocarComo;
  });
});
