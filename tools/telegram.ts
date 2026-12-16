// Herramientas para dejar listo el bot de Telegram. Ningun error incluye el token ni el secreto.
import { PERMISOS, type NombreComando } from "../supabase/functions/telegram-bot/portero.ts";

const API = "https://api.telegram.org";

async function llamar(token: string, metodo: string, f: typeof fetch, cuerpo?: Record<string, unknown>) {
  let r: Response;
  try {
    r = await f(`${API}/bot${token}/${metodo}`, cuerpo
      ? { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(cuerpo) }
      : undefined);
  } catch {
    throw new Error("No pude conectar con Telegram. Revisá la conexión a internet.");
  }
  const j = (await r.json().catch(() => ({}))) as { ok?: boolean; description?: string; result?: { username?: string } };
  return { ok: r.ok && j.ok === true, descripcion: j.description ?? `HTTP ${r.status}`, resultado: j.result };
}

/** Comprueba que el token es valido y devuelve el usuario del bot (por ejemplo "RipieraBot"). */
export async function verificarBot(token: string, f: typeof fetch = fetch): Promise<{ usuario: string }> {
  const r = await llamar(token, "getMe", f);
  if (!r.ok) throw new Error(`Telegram rechazó el token del bot: ${r.descripcion}. Revisalo en @BotFather.`);
  return { usuario: r.resultado?.username ?? "" };
}

/** Le dice a Telegram a que direccion mandar los mensajes del bot. Solo pide mensajes y botones. */
export async function configurarWebhook(p: { token: string; url: string; secreto: string }, f: typeof fetch = fetch): Promise<void> {
  if (!p.url.startsWith("https://")) throw new Error("La URL del webhook tiene que empezar con https://");
  const r = await llamar(p.token, "setWebhook", f, { url: p.url, secret_token: p.secreto, allowed_updates: ["message", "callback_query"] });
  if (!r.ok) throw new Error(`Telegram rechazó el webhook: ${r.descripcion}`);
}

/** Lo que muestra Telegram al escribir "/", en este orden (lo mas usado primero). Un comando nuevo en PERMISOS sin su texto aca no compila. */
export const MENU: Record<"start" | NombreComando, string> = {
  jornada: "Cargar el parte del día",
  flota: "Cargar combustible, aceite, service o rotura de un equipo",
  viajes: "Cargar los viajes del volcador por destino",
  requerimiento: "Ver el requerimiento de hormigón de hoy y de mañana",
  deshacer: "Borrar lo último que cargaste hoy",
  cancelar: "Dejar lo que estás cargando",
  chatid: "Ver el número de este chat",
  start: "Vincularte con tu nombre",
  editar: "Cambiar servicios, choferes, equipos, etiquetas o recetas",
  asignar: "Designar administrador: /asignar administrador <DNI o nombre>",
  quitar: "Sacar administrador: /quitar administrador <DNI o nombre>",
  importar: "Mandá la planilla con /importar como leyenda",
  invitar: "Enlace de invitación nuevo: /invitar <DNI o nombre>",
};

type Comando = { command: string; description: string };

/** Cada uno ve solo lo que puede usar: los de datos personales (soloPrivado) no se muestran en grupos. */
export function menusPorAlcance(): { todos: Comando[]; adminsDeGrupo: Comando[]; dueño: Comando[] } {
  const regla = (n: NombreComando): { quien: string; soloPrivado?: boolean } => PERMISOS[n];
  const lista = (incluir: (n: NombreComando) => boolean) => (Object.keys(MENU) as (keyof typeof MENU)[])
    .filter((n) => n === "start" || incluir(n))
    .map((n) => ({ command: n, description: MENU[n] }));
  return {
    todos: lista((n) => regla(n).quien === "todos"),
    adminsDeGrupo: lista((n) => !regla(n).soloPrivado),
    dueño: lista(() => true),
  };
}

/** Carga los tres menus: el de todos, el de los administradores de un grupo y el del chat del dueño. */
export async function configurarMenu(p: { token: string; chatDueño: number }, f: typeof fetch = fetch): Promise<void> {
  const m = menusPorAlcance();
  const cargas = [
    { scope: { type: "default" }, commands: m.todos },
    { scope: { type: "all_chat_administrators" }, commands: m.adminsDeGrupo },
    { scope: { type: "chat", chat_id: p.chatDueño }, commands: m.dueño },
  ];
  for (const c of cargas) {
    const r = await llamar(p.token, "setMyCommands", f, c);
    if (!r.ok) throw new Error(`Telegram rechazó el menú de comandos: ${r.descripcion}`);
  }
}
