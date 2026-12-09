import type { Db } from "../../../tools/db.ts";
import { buscarPersona, registrarCambio } from "./admin.ts";

// ---------- invitaciones: un enlace de un solo uso para que alguien se vincule al bot ----------

const VENCE_MS = 7 * 86400000;
const ALFABETO = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // sin 0/O/1/I para que no se confundan

/** Codigo al azar (16 caracteres, ~80 bits). */
function generarCodigo(): string {
  const b = new Uint8Array(16);
  crypto.getRandomValues(b);
  return [...b].map((x) => ALFABETO[x % ALFABETO.length]).join("");
}

/** Crea una invitacion nueva y deja sin efecto las anteriores sin usar de esa persona. Devuelve el codigo. */
export async function crearInvitacion(db: Db, personaId: string, creadaPor: string | null, ahora: Date): Promise<string> {
  await db.query("update invitaciones set vence_en = $2 where persona_id = $1 and usada_en is null and vence_en > $2", [personaId, ahora.toISOString()]);
  const codigo = generarCodigo();
  await db.query("insert into invitaciones(persona_id, codigo, creada_por, vence_en) values ($1,$2,$3,$4)",
    [personaId, codigo, creadaPor, new Date(ahora.getTime() + VENCE_MS).toISOString()]);
  return codigo;
}

export type Canje = { ok: boolean; mensaje: string; personaNombre?: string };

/** /start inv_<codigo>: vincula a la persona invitada con el Telegram de quien abrio el enlace y la habilita (la invito un administrador). */
export async function canjearInvitacion(db: Db, codigo: string, usuario: { id: number; nombre: string }, ahora: Date): Promise<Canje> {
  const run = async (tx: Db): Promise<Canje> => {
    const inv = (await tx.query<{ id: string; persona_id: string; vence: Date | string; usada: Date | string | null; nombre: string; tid: string | null; activa: boolean }>(
      `select i.id::text id, i.persona_id::text persona_id, i.vence_en vence, i.usada_en usada, p.nombre, p.telegram_id::text tid, p.activa
         from invitaciones i join personas p on p.id = i.persona_id where i.codigo = $1`, [codigo])).rows[0];
    if (!inv) return { ok: false, mensaje: "Ese enlace de invitación no existe o es inválido. Pedile uno nuevo al administrador." };
    if (inv.usada) return { ok: false, mensaje: "Ese enlace de invitación ya se usó. Si necesitás otro, pedíselo al administrador." };
    if (new Date(inv.vence).getTime() <= ahora.getTime()) return { ok: false, mensaje: "Ese enlace de invitación venció. Pedile uno nuevo al administrador." };
    if (!inv.activa) return { ok: false, mensaje: "Esa invitación ya no está vigente. Hablá con el administrador." };
    if (inv.tid !== null && inv.tid !== String(usuario.id)) return { ok: false, mensaje: "Esa persona ya está vinculada a otro Telegram. Hablá con el administrador." };
    const otra = (await tx.query<{ id: string; rol: string | null; habilitada: boolean }>("select id::text id, rol, habilitada from personas where telegram_id = $1 and id <> $2", [usuario.id, inv.persona_id])).rows[0];
    // Quien toco /start antes de ser invitado tiene una fila pendiente: se la libera para vincularlo a la persona invitada.
    if (otra && otra.rol === "pendiente_vincular" && !otra.habilitada) await tx.query("update personas set telegram_id = null where id = $1", [otra.id]);
    else if (otra) return { ok: false, mensaje: "Tu Telegram ya está vinculado a otra persona. Hablá con el administrador." };
    // El update condicional es el candado: si dos personas abren el enlace a la vez, solo una lo gana.
    const gano = await tx.query("update invitaciones set usada_en = $2 where id = $1 and usada_en is null returning id", [inv.id, ahora.toISOString()]);
    if (gano.rows.length === 0) return { ok: false, mensaje: "Ese enlace de invitación ya se usó. Si necesitás otro, pedíselo al administrador." };
    await tx.query("update personas set telegram_id = $2, habilitada = true where id = $1", [inv.persona_id, usuario.id]);
    await registrarCambio(tx, { personaId: inv.persona_id, tabla: "invitaciones", registro: inv.id, accion: "editar", antes: { vinculada: false }, despues: { vinculada: true, habilitada: true } });
    return { ok: true, personaNombre: inv.nombre, mensaje: `Listo, ${inv.nombre}: ya estás vinculado y habilitado. Con /jornada cargás el parte del día.` };
  };
  return db.transaccion ? db.transaccion(run) : run(db);
}

/** Enlace para mandarle la invitacion: WhatsApp con el mensaje listo si hay telefono; si no, el enlace de Telegram suelto. */
export function enlaceInvitacion(p: { nombre: string; telefono: string | null; codigo: string; bot: string }): { url: string; texto: string } {
  const tg = `https://t.me/${p.bot}?start=inv_${p.codigo}`;
  const texto = `Hola ${p.nombre}, te invito al bot de la ripiera. Tocá este enlace y después "Iniciar": ${tg}`;
  let d = (p.telefono ?? "").replace(/\D/g, "");
  if (d.length < 6) return { url: tg, texto };
  if (d.length === 10) d = `549${d}`; // numero local de Argentina sin codigo de pais
  return { url: `https://wa.me/${d}?text=${encodeURIComponent(texto)}`, texto };
}

/** /invitar <DNI o nombre>: enlace nuevo para una persona (deja sin efecto los anteriores). Devuelve el texto de respuesta. */
export async function invitarPersona(db: Db, consulta: string, quien: string, bot: string | undefined, ahora: Date): Promise<string> {
  if (!consulta.trim()) return "Escribí el DNI o el nombre: por ejemplo /invitar 12345678";
  if (!bot) return "No sé el usuario del bot: configurá TELEGRAM_BOT_USERNAME y volvé a desplegar.";
  const hallas = await buscarPersona(db, consulta);
  if (hallas.length === 0) return `No encontré a nadie con "${consulta.trim()}".`;
  if (hallas.length > 1) return `Hay varias personas: ${hallas.map((h) => h.nombre).join(", ")}. Escribí el DNI.`;
  const p = (await db.query<{ id: string; nombre: string; telefono: string | null; tid: string | null }>("select id, nombre, telefono, telegram_id::text tid from personas where id = $1", [hallas[0].id])).rows[0];
  if (p.tid) return `${p.nombre} ya usa el bot (ya está vinculado a un Telegram).`;
  const codigo = await crearInvitacion(db, p.id, quien, ahora);
  const e = enlaceInvitacion({ nombre: p.nombre, telefono: p.telefono, codigo, bot });
  return `Invitación para ${p.nombre} (vence en 7 días, un solo uso; deja sin efecto las anteriores):\n${e.url}\n\nBorrá este mensaje cuando termines.`;
}

/** Junta lineas en mensajes de hasta `max` caracteres (Telegram corta en 4096) sin partir una linea. */
export function partirMensajes(lineas: string[], max = 3500): string[] {
  const partes: string[] = [];
  let actual = "";
  for (const l of lineas) {
    if (actual && actual.length + 1 + l.length > max) { partes.push(actual); actual = l; }
    else actual = actual ? `${actual}\n${l}` : l;
  }
  if (actual) partes.push(actual);
  return partes;
}
