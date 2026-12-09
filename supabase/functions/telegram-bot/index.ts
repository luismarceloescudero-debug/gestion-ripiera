// Punto de entrada de la Edge Function (Deno). Pegamento fino: la logica esta en handler.ts (probada con vitest).
// SIN PROBAR en Deno todavia: se verifica en la Task 12 con el grupo de prueba.
import postgres from "npm:postgres@3";
import { crearLlm, interpretar } from "../../../core/interprete.ts";
import { handleUpdate, secretoValido, type Botones, type TelegramUpdate } from "./handler.ts";

const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!);
type Fila = { rows: never[] };
const envolver = (s: { unsafe: (q: string, p?: never[]) => Promise<unknown> }) => ({
  query: async (q: string, p?: unknown[]): Promise<Fila> => ({ rows: (await s.unsafe(q, p as never[])) as never[] }),
});
const db = {
  ...envolver(sql),
  transaccion: <T>(fn: (tx: ReturnType<typeof envolver>) => Promise<T>) => sql.begin((tx) => fn(envolver(tx as never))),
};
const TOKEN = Deno.env.get("TELEGRAM_BOT_TOKEN")!;
const llm = crearLlm({
  LLM_PROVIDER: Deno.env.get("LLM_PROVIDER"), LLM_MODEL: Deno.env.get("LLM_MODEL"),
  ANTHROPIC_API_KEY: Deno.env.get("ANTHROPIC_API_KEY"), DEEPSEEK_API_KEY: Deno.env.get("DEEPSEEK_API_KEY"),
});
const ADMIN = Number(Deno.env.get("TELEGRAM_ADMIN_CHAT_ID") ?? "") || undefined;
const GRUPO = Number(Deno.env.get("TELEGRAM_GROUP_CHAT_ID") ?? "") || undefined;

async function enviar(chatId: number, texto: string, botones?: Botones): Promise<void> {
  const body: Record<string, unknown> = { chat_id: chatId, text: texto };
  if (botones) body.reply_markup = { inline_keyboard: botones.map((f) => f.map((t) => ({ text: t, callback_data: t }))) };
  const url = `https://api.telegram.org/bot${TOKEN}/sendMessage`;
  const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  if (!r.ok && body.reply_markup) {
    // Telegram rechazo el teclado (por ejemplo un boton invalido): se reenvia el texto solo para que el mensaje llegue.
    console.error("sendMessage fallo con teclado:", r.status, await r.text().catch(() => ""));
    delete body.reply_markup;
    await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  }
}

/** Pregunta a Telegram si alguien es creador o administrador del grupo. Cualquier error o duda: falso. */
async function esAdminDelGrupo(chatId: number, userId: number): Promise<boolean> {
  try {
    const r = await fetch(`https://api.telegram.org/bot${TOKEN}/getChatMember?chat_id=${chatId}&user_id=${userId}`);
    const j = (await r.json()) as { ok?: boolean; result?: { status?: string } };
    return j.ok === true && (j.result?.status === "creator" || j.result?.status === "administrator");
  } catch {
    return false;
  }
}

/** Descarga un archivo que mando alguien: getFile da la ruta y despues se baja con el token del bot. */
async function descargarArchivo(fileId: string): Promise<Uint8Array> {
  const r = await fetch(`https://api.telegram.org/bot${TOKEN}/getFile?file_id=${encodeURIComponent(fileId)}`);
  const j = (await r.json()) as { ok?: boolean; result?: { file_path?: string } };
  if (!j.ok || !j.result?.file_path) throw new Error("Telegram no me dio el archivo");
  const f = await fetch(`https://api.telegram.org/file/bot${TOKEN}/${j.result.file_path}`);
  if (!f.ok) throw new Error("No pude descargar el archivo");
  return new Uint8Array(await f.arrayBuffer());
}

async function responderBoton(callbackId: string): Promise<void> {
  await fetch(`https://api.telegram.org/bot${TOKEN}/answerCallbackQuery`, {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ callback_query_id: callbackId }),
  });
}

/** Usuario del bot (sin @): de TELEGRAM_BOT_USERNAME o, si no esta, de getMe (se guarda en memoria). */
let usuarioBot: string | undefined = Deno.env.get("TELEGRAM_BOT_USERNAME")?.trim().replace(/^@/, "") || undefined;
async function botUsername(): Promise<string | undefined> {
  if (usuarioBot) return usuarioBot;
  try {
    const j = (await (await fetch(`https://api.telegram.org/bot${TOKEN}/getMe`)).json()) as { result?: { username?: string } };
    usuarioBot = j.result?.username;
  } catch { /* sin usuario: el bot avisa */ }
  return usuarioBot;
}

Deno.serve(async (req) => {
  if (!secretoValido(req.headers.get("x-telegram-bot-api-secret-token"), Deno.env.get("TELEGRAM_WEBHOOK_SECRET"))) {
    return new Response("no autorizado", { status: 401 });
  }
  const update = (await req.json()) as TelegramUpdate;
  await handleUpdate(update, { db, enviar, adminChatId: ADMIN, grupoChatId: GRUPO, esAdminDelGrupo, descargarArchivo, botUsername, responderBoton, interpretar: (texto, fecha) => interpretar(texto, fecha, llm) });
  return new Response("ok");
});
