// El «avisador»: la unica pieza que sabe por donde sale un aviso. Hoy es Telegram.
// Si mas adelante se usa WhatsApp, se cambia este archivo (y el pegamento de index.ts) y nada mas.
export type Avisar = (texto: string, foto?: string) => Promise<void>;

type Opciones = { token: string; chatId: number | string; fetch?: typeof fetch };

/** Manda al grupo con sendMessage, o con sendPhoto si hay foto (URL). Si la foto falla, reintenta solo con el texto. Lanza si Telegram rechaza. */
export function avisadorTelegram({ token, chatId, fetch: f = fetch }: Opciones): Avisar {
  const llamar = async (metodo: string, body: Record<string, unknown>) => {
    const r = await f(`https://api.telegram.org/bot${token}/${metodo}`, {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ chat_id: chatId, ...body }),
    });
    if (!r.ok) throw new Error(`Telegram ${metodo} ${r.status}: ${await r.text().catch(() => "")}`);
  };
  return async (texto, foto) => {
    if (foto) {
      try { return await llamar("sendPhoto", { photo: foto, caption: texto }); } catch { /* la foto no salio: va el texto */ }
    }
    await llamar("sendMessage", { text: texto });
  };
}
