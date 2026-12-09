// Herramientas para dejar listo el bot de Telegram. Ningun error incluye el token ni el secreto.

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
