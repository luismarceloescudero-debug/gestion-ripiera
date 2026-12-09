import type { Db } from "../../../tools/db.ts";
import { parsearDni } from "../../../core/editar.ts";

// ---------- administradores del bot y registro de cambios ----------

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

export type AccionCambio = "agregar" | "editar" | "quitar" | "reactivar" | "asignar_admin" | "quitar_admin";

/**
 * Administrador = el dueño (TELEGRAM_ADMIN_CHAT_ID), una persona marcada `es_admin`, o quien figura como administrador
 * del grupo de Telegram **configurado** (`grupoChatId`; en cualquier otro chat o sin grupo configurado no cuenta, para que nadie se
 * haga administrador creando su propio grupo). Si Telegram falla o dice que no, se niega.
 */
export async function esAdmin(
  db: Db,
  p: { personaId: string; chatId: number; adminChatId?: number; grupoChatId?: number; esAdminDelGrupo?: (chatId: number, userId: number) => Promise<boolean> },
): Promise<boolean> {
  const f = (await db.query<{ tid: string | null; es_admin: boolean }>("select telegram_id::text as tid, es_admin from personas where id = $1", [p.personaId])).rows[0];
  if (!f) return false;
  if (p.adminChatId !== undefined && f.tid === String(p.adminChatId)) return true;
  if (f.es_admin) return true;
  if (p.chatId < 0 && p.grupoChatId !== undefined && p.chatId === p.grupoChatId && p.esAdminDelGrupo && f.tid) {
    try { return (await p.esAdminDelGrupo(p.chatId, Number(f.tid))) === true; } catch { return false; }
  }
  return false;
}

export async function registrarCambio(
  db: Db,
  c: { personaId: string; tabla: string; registro?: string; accion: AccionCambio; antes?: unknown; despues?: unknown },
): Promise<void> {
  const json = (v: unknown) => (v === undefined ? null : JSON.stringify(v));
  await db.query(
    "insert into cambios_admin(persona_id, tabla, registro, accion, antes, despues) values ($1,$2,$3,$4,$5::text::jsonb,$6::text::jsonb)",
    [c.personaId, c.tabla, c.registro ?? null, c.accion, json(c.antes), json(c.despues)],
  );
}

/** Busca personas activas por DNI (exacto) o, si no es un DNI, por nombre exacto y despues por parte del nombre. Devuelve las del primer criterio que acierte. */
export async function buscarPersona(db: Db, consulta: string, soloExacta = false): Promise<{ id: string; nombre: string }[]> {
  const todas = (await db.query<{ id: string; nombre: string; dni: string | null }>("select id, nombre, dni from personas where activa")).rows;
  const dni = parsearDni(consulta);
  if (dni) {
    const porDni = todas.filter((x) => x.dni === dni);
    if (porDni.length) return porDni.map(({ id, nombre }) => ({ id, nombre }));
  }
  const q = norm(consulta);
  if (!q) return [];
  const exactas = todas.filter((x) => norm(x.nombre) === q);
  const hallas = exactas.length || soloExacta ? exactas : todas.filter((x) => norm(x.nombre).includes(q));
  return hallas.map(({ id, nombre }) => ({ id, nombre }));
}

/** /asignar administrador y /quitar administrador. Devuelve el texto de respuesta; si hay mas de una coincidencia no cambia a nadie. */
export async function asignarAdmin(db: Db, quien: string, consulta: string, hacerAdmin: boolean): Promise<string> {
  if (!consulta.trim()) return "Escribí el DNI o el nombre: por ejemplo /asignar administrador 12345678";
  const hallas = await buscarPersona(db, consulta, true);
  if (hallas.length === 0) {
    // Una parte del nombre no alcanza para dar permisos: se sugiere y se pide el nombre completo o el DNI.
    const parecidas = await buscarPersona(db, consulta);
    if (parecidas.length === 1) return `¿Quisiste decir ${parecidas[0].nombre}? Escribí el nombre completo o el DNI.`;
    if (parecidas.length > 1) return `Hay varias personas: ${parecidas.map((h) => h.nombre).join(", ")}. Escribí el DNI.`;
    return `No encontré a nadie con "${consulta.trim()}".`;
  }
  if (hallas.length > 1) return `Hay varias personas: ${hallas.map((h) => h.nombre).join(", ")}. Escribí el DNI.`;
  const { id, nombre } = hallas[0];
  const actual = (await db.query<{ es_admin: boolean }>("select es_admin from personas where id = $1", [id])).rows[0].es_admin;
  if (actual === hacerAdmin) return `${nombre} ya ${hacerAdmin ? "era administrador/a" : "no era administrador/a"}.`;
  await db.query("update personas set es_admin = $2 where id = $1", [id, hacerAdmin]);
  await registrarCambio(db, { personaId: quien, tabla: "personas", registro: id, accion: hacerAdmin ? "asignar_admin" : "quitar_admin", antes: { es_admin: actual }, despues: { es_admin: hacerAdmin } });
  return hacerAdmin ? `Listo: ${nombre} ahora es administrador/a.` : `Listo: ${nombre} ya no es administrador/a.`;
}
