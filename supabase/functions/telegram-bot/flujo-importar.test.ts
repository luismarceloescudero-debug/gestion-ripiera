import * as XLSX from "xlsx";
import { afterAll, describe, expect, it } from "vitest";
import { cerrarTodas, nuevaDb } from "../../../tests/db/helpers";
import { handleUpdate, type Deps, type TelegramUpdate } from "./handler";

afterAll(cerrarTodas);

const ADMIN = { id: 111, first_name: "Admin", last_name: "Test" };
const NUEVO = { id: 222, first_name: "Nueva", last_name: "Test" };

function planilla(): Uint8Array {
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([
    ["Nombre", "DNI", "Teléfono", "Cargo", "Etiquetas", "Invitar"],
    ["Nueva Test", "44444444", "+54 9 261 5550000", "CHOFER", "TURNO A", "SI"],
    ["Sin Tel Test", "", "", "", "", "SI"],
  ]), "Personal");
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([["Interno", "Tipo", "Marca", "Modelo", "Dominio", "Año", "Etiquetas"], ["TR-77", "CAMIÓN", "", "", "", "", ""]]), "Equipos");
  return new Uint8Array(XLSX.write(wb, { type: "array", bookType: "xlsx" }) as ArrayBuffer);
}

async function armar(opciones: { bytes?: Uint8Array; bot?: string } = {}) {
  const db = await nuevaDb();
  await db.exec("insert into personas(nombre, rol) values ('Admin Test', 'jefe')");
  const enviados: { chatId: number; texto: string; botones?: string[][] }[] = [];
  const descargas: string[] = [];
  const deps: Deps = {
    db, adminChatId: ADMIN.id,
    enviar: async (chatId, texto, botones) => { enviados.push({ chatId, texto, botones }); },
    descargarArchivo: async (id) => { descargas.push(id); return opciones.bytes ?? planilla(); },
    botUsername: async () => ("bot" in opciones ? opciones.bot : "ripiera_bot"),
    ahora: () => new Date("2026-11-19T15:00:00Z"),
  };
  let id = 0;
  const base = (from: typeof ADMIN, chat: number) => ({ update_id: ++id, message: { message_id: id, chat: { id: chat }, from, date: 1 } });
  const decir = (texto: string, from = ADMIN, chat = from.id) => handleUpdate({ ...base(from, chat), message: { ...base(from, chat).message, text: texto } } as TelegramUpdate, deps);
  const archivo = (caption: string, extra: { file_size?: number } = {}, chat = ADMIN.id) =>
    handleUpdate({ ...base(ADMIN, chat), message: { ...base(ADMIN, chat).message, caption, document: { file_id: "F1", file_name: "planilla.xlsx", ...extra } } } as TelegramUpdate, deps);
  await decir("/start");
  await db.exec("update personas set habilitada = true");
  enviados.length = 0;
  return { db, enviados, descargas, decir, archivo, ultimo: () => enviados[enviados.length - 1] };
}
const n = async (db: Awaited<ReturnType<typeof nuevaDb>>, sql: string) => (await db.query<{ n: number }>(sql)).rows[0].n;

describe("/importar", () => {
  it("muestra la vista previa sin guardar nada, y el mensaje queda reservado", async () => {
    const { db, archivo, ultimo } = await armar();
    await archivo("/importar");
    expect(ultimo().texto).toMatch(/voy a hacer/i);
    expect(ultimo().texto).toContain("Nueva Test");
    expect(ultimo().texto).not.toMatch(/44444444|5550000/);
    expect(ultimo().botones).toEqual([["SÍ", "CORREGIR"]]);
    expect(await n(db, "select count(*)::int n from personas")).toBe(1);
    expect(await n(db, "select count(*)::int n from mensajes_originales where texto like '[reservado%'")).toBeGreaterThanOrEqual(1);
  });

  it("al confirmar aplica todo y entrega los enlaces de invitacion (WhatsApp con telefono, Telegram sin telefono)", async () => {
    const { db, enviados, archivo, decir } = await armar();
    await archivo("/importar");
    await decir("SÍ");
    expect(await n(db, "select count(*)::int n from personas")).toBe(3);
    expect(await n(db, "select count(*)::int n from equipos where interno = 'TR-77'")).toBe(1);
    expect(await n(db, "select count(*)::int n from invitaciones")).toBe(2);
    const todo = enviados.map((e) => e.texto).join("\n");
    expect(todo).toMatch(/wa\.me\/5492615550000/);
    expect(todo).toMatch(/t\.me\/ripiera_bot\?start=inv_/);
    expect(todo).toMatch(/borr/i);
  });

  it("CORREGIR descarta; sin usuario del bot avisa que faltan los enlaces", async () => {
    const a = await armar();
    await a.archivo("/importar"); await a.decir("CORREGIR");
    expect(await n(a.db, "select count(*)::int n from personas")).toBe(1);
    const b = await armar({ bot: undefined });
    await b.archivo("/importar"); await b.decir("SÍ");
    expect(b.enviados.map((e) => e.texto).join("\n")).toMatch(/TELEGRAM_BOT_USERNAME/);
  });

  it("se rechaza en un grupo, a quien no es administrador, sin archivo y un archivo muy grande; no se descarga nada", async () => {
    const { db, enviados, descargas, archivo, decir } = await armar();
    await archivo("/importar", {}, -100123);
    expect(enviados.pop()!.texto).toMatch(/chat privado/i);
    await decir("/importar");
    expect(enviados.pop()!.texto).toMatch(/\.xlsx/);
    await archivo("/importar", { file_size: 5 * 1024 * 1024 });
    expect(enviados.pop()!.texto).toMatch(/1 MB|grande/i);
    expect(descargas).toEqual([]);
    // Alguien que no es administrador.
    await db.exec("insert into personas(nombre, telegram_id, habilitada) values ('Peon Test', 333, true)");
    enviados.length = 0;
    await handleUpdate({ update_id: 900, message: { message_id: 1, chat: { id: 333 }, from: { id: 333, first_name: "Peon", last_name: "Test" }, caption: "/importar", document: { file_id: "F2" }, date: 1 } } as TelegramUpdate,
      { db, adminChatId: ADMIN.id, enviar: async (c, t) => { enviados.push({ chatId: c, texto: t }); }, descargarArchivo: async () => planilla() });
    expect(enviados[0].texto).toMatch(/administradores/i);
  });
});

describe("invitaciones: canje y /invitar", () => {
  it("quien abre el enlace queda vinculado y habilitado sin aprobacion; el administrador se entera; no se puede reusar", async () => {
    const { db, enviados, archivo, decir } = await armar();
    await archivo("/importar"); await decir("SÍ");
    const codigo = (await db.query<{ codigo: string }>("select i.codigo from invitaciones i join personas p on p.id = i.persona_id where p.nombre = 'Nueva Test'")).rows[0].codigo;
    enviados.length = 0;
    await decir(`/start inv_${codigo}`, NUEVO, NUEVO.id);
    expect(enviados[0]).toMatchObject({ chatId: NUEVO.id });
    expect(enviados[0].texto).toMatch(/habilitado/i);
    expect(enviados.some((e) => e.chatId === ADMIN.id && /Nueva Test/.test(e.texto))).toBe(true);
    expect((await db.query<{ telegram_id: string; habilitada: boolean }>("select telegram_id::text telegram_id, habilitada from personas where nombre = 'Nueva Test'")).rows[0]).toEqual({ telegram_id: "222", habilitada: true });
    enviados.length = 0;
    await decir(`/start inv_${codigo}`, { id: 333, first_name: "Otro", last_name: "X" }, 333);
    expect(enviados[0].texto).toMatch(/ya se us/i);
  });

  it("un codigo falso responde claro y no crea ni cambia nada", async () => {
    const { db, enviados, decir } = await armar();
    await decir("/start inv_NOEXISTE12345678", NUEVO, NUEVO.id);
    expect(enviados[0].texto).toMatch(/no existe|inv[aá]lid/i);
    expect(await n(db, "select count(*)::int n from personas")).toBe(1);
  });

  it("/invitar da un enlace nuevo, solo en el chat privado y solo a administradores", async () => {
    const { db, enviados, decir } = await armar();
    await db.exec("insert into personas(nombre, dni) values ('Beto Test', '33333333')");
    await decir("/invitar 33333333");
    expect(enviados.pop()!.texto).toMatch(/t\.me\/ripiera_bot\?start=inv_/);
    await decir("/invitar 33333333", ADMIN, -100123);
    expect(enviados.pop()!.texto).toMatch(/chat privado/i);
    expect(await n(db, "select count(*)::int n from invitaciones")).toBe(1);
  });
});
