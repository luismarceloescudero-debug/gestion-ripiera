import { describe, expect, it } from "vitest";
import { configurarWebhook, verificarBot } from "./telegram";

const TOKEN = "123456:TOKEN-DE-PRUEBA";
type Pedido = { url: string; metodo?: string; cuerpo?: Record<string, unknown> };

function falso(respuesta: unknown, ok = true) {
  const pedidos: Pedido[] = [];
  const f = (async (url: string, init?: { method?: string; body?: string }) => {
    pedidos.push({ url, metodo: init?.method, cuerpo: init?.body ? JSON.parse(init.body) : undefined });
    return { ok, status: ok ? 200 : 401, json: async () => respuesta };
  }) as unknown as typeof fetch;
  return { f, pedidos };
}

describe("verificarBot", () => {
  it("devuelve el usuario del bot", async () => {
    const { f, pedidos } = falso({ ok: true, result: { username: "RipieraBot" } });
    expect(await verificarBot(TOKEN, f)).toEqual({ usuario: "RipieraBot" });
    expect(pedidos[0].url).toBe(`https://api.telegram.org/bot${TOKEN}/getMe`);
  });

  it("un token invalido da un error claro que no contiene el token", async () => {
    const { f } = falso({ ok: false, description: "Unauthorized" }, false);
    const error = await verificarBot(TOKEN, f).catch((e: Error) => e);
    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toMatch(/Unauthorized|token/i);
    expect((error as Error).message).not.toContain(TOKEN);
  });
});

describe("configurarWebhook", () => {
  it("registra la URL con el secreto y solo pide mensajes y botones", async () => {
    const { f, pedidos } = falso({ ok: true, result: true });
    await configurarWebhook({ token: TOKEN, url: "https://x.functions.supabase.co/telegram-bot", secreto: "S3CRETO" }, f);
    expect(pedidos[0].url).toBe(`https://api.telegram.org/bot${TOKEN}/setWebhook`);
    expect(pedidos[0].metodo).toBe("POST");
    expect(pedidos[0].cuerpo).toEqual({
      url: "https://x.functions.supabase.co/telegram-bot", secret_token: "S3CRETO", allowed_updates: ["message", "callback_query"],
    });
  });

  it("si Telegram rechaza, lanza un error sin el token ni el secreto", async () => {
    const { f } = falso({ ok: false, description: "Bad Request: bad webhook" }, false);
    const error = await configurarWebhook({ token: TOKEN, url: "https://x.functions.supabase.co/telegram-bot", secreto: "S3CRETO" }, f).catch((e: Error) => e);
    expect((error as Error).message).toMatch(/bad webhook/i);
    expect((error as Error).message).not.toContain(TOKEN);
    expect((error as Error).message).not.toContain("S3CRETO");
  });

  it("exige una URL https", async () => {
    const { f } = falso({ ok: true });
    await expect(configurarWebhook({ token: TOKEN, url: "http://inseguro", secreto: "S" }, f)).rejects.toThrow(/https/i);
  });
});
