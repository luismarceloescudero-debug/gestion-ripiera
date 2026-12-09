import { describe, expect, it } from "vitest";
import { crearLlm, interpretar, llmClaude, llmDeepseek, type Llm } from "./interprete";

const falso = (respuesta: unknown): Llm & { vistos: { sistema: string; usuario: string }[] } => {
  const vistos: { sistema: string; usuario: string }[] = [];
  return { vistos, completarJson: async (sistema, usuario) => { vistos.push({ sistema, usuario }); return respuesta; } };
};

describe("interpretar", () => {
  it("despachado y stock restante en un mismo mensaje quedan como dos eventos, no uno de 22", async () => {
    const llm = falso({ confianza: 0.9, eventos: [
      { tipo: "despacho", material: "ripio 6/25", cantidad: 17 },
      { tipo: "stock", material: "ripio 6/25", cantidad: 5 },
    ] });
    const r = await interpretar("Ripio. 17 bateas. Quedaron 5", "2026-11-17", llm);
    expect(r.eventos).toEqual([
      { tipo: "despacho", material: "ripio 6/25", cantidad: 17 },
      { tipo: "stock", material: "ripio 6/25", cantidad: 5 },
    ]);
    expect(llm.vistos[0].sistema).toMatch(/quedaron/i);
    expect(llm.vistos[0].usuario).toContain("2026-11-17");
  });

  it("normaliza el motivo: lluvia pasa a clima y algo desconocido a otro", async () => {
    const llm = falso({ confianza: 0.9, eventos: [
      { tipo: "parada", desde: "13:00", hasta: "14:30", motivo: "lluvia" },
      { tipo: "parada", desde: "15:00", hasta: "16:00", motivo: "se fueron a ver el partido" },
    ] });
    const r = await interpretar("x", "2026-11-17", llm);
    expect(r.eventos.map((e) => (e.tipo === "parada" ? e.motivo : null))).toEqual(["clima", "otro"]);
  });

  it("una parada sin hasta pide ese dato en faltan", async () => {
    const llm = falso({ confianza: 0.8, eventos: [{ tipo: "parada", desde: "13:00", motivo: "rotura", equipo: "cinta de lavado" }] });
    const r = await interpretar("se rompio la cinta a las 13", "2026-11-17", llm);
    expect(r.faltan).toContain("hasta");
  });

  it("una hora con formato invalido cuenta como dato faltante", async () => {
    const llm = falso({ confianza: 0.8, eventos: [{ tipo: "parada", desde: "a la tarde", hasta: "14:30", motivo: "clima" }] });
    const r = await interpretar("x", "2026-11-17", llm);
    expect(r.faltan).toContain("desde");
  });

  it("si el LLM no devuelve algo valido, resultado vacio y sin error", async () => {
    expect(await interpretar("x", "2026-11-17", falso("esto no es json"))).toEqual({ eventos: [], faltan: [], confianza: 0, fallo: true });
    const roto: Llm = { completarJson: async () => { throw new Error("sin red"); } };
    expect(await interpretar("x", "2026-11-17", roto)).toEqual({ eventos: [], faltan: [], confianza: 0, fallo: true });
  });
});

describe("datos invalidos del LLM", () => {
  it("una cantidad negativa o nula se descarta, no se convierte en 0", async () => {
    const llm = falso({ confianza: 0.9, eventos: [
      { tipo: "despacho", material: "ripio 6/25", cantidad: -5 },
      { tipo: "stock", material: "ripio 6/25", cantidad: null },
      { tipo: "despacho", material: "ripio 6/25", cantidad: 3 },
    ] });
    const r = await interpretar("x", "2026-11-17", llm);
    expect(r.eventos).toEqual([{ tipo: "despacho", material: "ripio 6/25", cantidad: 3 }]);
  });
  it("una falla del LLM se marca como fallo; una charla sin datos no", async () => {
    const roto: Llm = { completarJson: async () => { throw new Error("429"); } };
    expect((await interpretar("x", "2026-11-17", roto)).fallo).toBe(true);
    expect((await interpretar("ok gracias", "2026-11-17", falso({ confianza: 0.9, eventos: [] }))).fallo).toBeUndefined();
  });
  it("si el texto habla de otro dia, devuelve esa fecha; una fecha mal escrita se ignora", async () => {
    expect((await interpretar("ayer paro la cinta", "2026-11-17", falso({ confianza: 0.8, fecha: "2026-11-16", eventos: [] }))).fecha).toBe("2026-11-16");
    expect((await interpretar("x", "2026-11-17", falso({ confianza: 0.8, fecha: "ayer", eventos: [] }))).fecha).toBeUndefined();
  });
});

describe("requerimiento de las plantas de hormigon", () => {
  it("m3 de hormigon programados quedan como requerimiento, con la fecha objetivo y la planta si las dicen", async () => {
    const llm = falso({ confianza: 0.9, eventos: [{ tipo: "requerimiento", planta: "Hormigonera Sur", fecha: "2026-11-20", m3_hormigon: 300 }] });
    const r = await interpretar("Manana tiro 300 m3 de hormigon", "2026-11-19", llm);
    expect(r.eventos).toEqual([{ tipo: "requerimiento", concepto: "requerido", planta: "Hormigonera Sur", fecha: "2026-11-20", m3Hormigon: 300 }]);
    expect(llm.vistos[0].sistema).toMatch(/requerimiento/);
    expect(llm.vistos[0].sistema).toMatch(/en_planta/);
  });

  it("viajes de un material: requerido o en planta; sin concepto se toma como requerido", async () => {
    const llm = falso({ confianza: 0.9, eventos: [
      { tipo: "requerimiento", material: "arena lavada", viajes: 5, concepto: "en_planta" },
      { tipo: "requerimiento", material: "ripio 6/30", viajes: 10 },
    ] });
    const r = await interpretar("x", "2026-11-19", llm);
    expect(r.eventos).toEqual([
      { tipo: "requerimiento", concepto: "en_planta", material: "arena lavada", viajes: 5 },
      { tipo: "requerimiento", concepto: "requerido", material: "ripio 6/30", viajes: 10 },
    ]);
  });

  it("se descartan los incompletos o invalidos (sin numeros, negativos, material sin viajes) y una fecha mal escrita se ignora", async () => {
    const llm = falso({ confianza: 0.9, eventos: [
      { tipo: "requerimiento" }, { tipo: "requerimiento", material: "granza" }, { tipo: "requerimiento", material: "granza", viajes: -2 },
      { tipo: "requerimiento", m3_hormigon: "mucho" }, { tipo: "requerimiento", m3_hormigon: 120, fecha: "pasado manana" }, { tipo: "requerimiento", m3_hormigon: 120, fecha: "2026-13-45" },
    ] });
    const r = await interpretar("x", "2026-11-19", llm);
    expect(r.eventos).toEqual([{ tipo: "requerimiento", concepto: "requerido", m3Hormigon: 120 }, { tipo: "requerimiento", concepto: "requerido", m3Hormigon: 120 }]);
  });
});

describe("llmClaude", () => {
  it("llama a la API con el modelo claude-haiku-5-5 y devuelve el JSON de la respuesta", async () => {
    let pedido: { url: string; body: { model: string; system: string } } | undefined;
    const fetchFalso = (async (url: string, init: { body: string }) => {
      pedido = { url, body: JSON.parse(init.body) };
      return { ok: true, json: async () => ({ content: [{ type: "text", text: '{"eventos":[],"confianza":1}' }] }) };
    }) as unknown as typeof fetch;
    const r = await llmClaude("clave-de-prueba", fetchFalso).completarJson("sist", "user");
    expect(r).toEqual({ eventos: [], confianza: 1 });
    expect(pedido?.url).toBe("https://api.anthropic.com/v1/messages");
    expect(pedido?.body.model).toBe("claude-haiku-5-5");
  });
});

type Pedido = { url: string; headers: Record<string, string>; body: { model: string; messages: unknown; response_format?: unknown } };
function fetchQueResponde(json: unknown, ok = true) {
  const pedidos: Pedido[] = [];
  const f = (async (url: string, init: { headers: Record<string, string>; body: string }) => {
    pedidos.push({ url, headers: init.headers, body: JSON.parse(init.body) });
    return { ok, status: ok ? 200 : 401, json: async () => json };
  }) as unknown as typeof fetch;
  return { f, pedidos };
}
const RESP_DEEPSEEK = { choices: [{ message: { content: 'Aca va: {"eventos":[],"confianza":1}' } }] };

describe("llmDeepseek", () => {
  it("llama a la API compatible con OpenAI y devuelve el JSON de la respuesta", async () => {
    const { f, pedidos } = fetchQueResponde(RESP_DEEPSEEK);
    const r = await llmDeepseek("clave-de-prueba", f, "modelo-x").completarJson("sist", "user");
    expect(r).toEqual({ eventos: [], confianza: 1 });
    expect(pedidos[0].url).toBe("https://api.deepseek.com/chat/completions");
    expect(pedidos[0].headers.authorization).toBe("Bearer clave-de-prueba");
    expect(pedidos[0].body.model).toBe("modelo-x");
    expect(pedidos[0].body.messages).toEqual([{ role: "system", content: "sist" }, { role: "user", content: "user" }]);
    expect(pedidos[0].body.response_format).toEqual({ type: "json_object" });
  });
  it("un error de la API se informa sin incluir la clave", async () => {
    const { f } = fetchQueResponde({}, false);
    const e = await llmDeepseek("clave-secreta", f).completarJson("s", "u").catch((x: Error) => x);
    expect((e as Error).message).toMatch(/401/);
    expect((e as Error).message).not.toContain("clave-secreta");
  });
});

describe("crearLlm", () => {
  it("por defecto usa Claude y exige ANTHROPIC_API_KEY", async () => {
    const { f, pedidos } = fetchQueResponde({ content: [{ type: "text", text: '{"eventos":[],"confianza":1}' }] });
    await crearLlm({ ANTHROPIC_API_KEY: "k" }, f).completarJson("s", "u");
    expect(pedidos[0].url).toBe("https://api.anthropic.com/v1/messages");
    expect(() => crearLlm({}, f)).toThrow(/ANTHROPIC_API_KEY/);
  });
  it("LLM_PROVIDER=deepseek usa DeepSeek con su clave y el modelo configurado", async () => {
    const { f, pedidos } = fetchQueResponde(RESP_DEEPSEEK);
    await crearLlm({ LLM_PROVIDER: "deepseek", DEEPSEEK_API_KEY: "k", LLM_MODEL: "otro-modelo" }, f).completarJson("s", "u");
    expect(pedidos[0].url).toBe("https://api.deepseek.com/chat/completions");
    expect(pedidos[0].body.model).toBe("otro-modelo");
  });
  it("sin modelo configurado usa deepseek-chat y sin la clave del proveedor lanza un error claro", async () => {
    const { f, pedidos } = fetchQueResponde(RESP_DEEPSEEK);
    await crearLlm({ LLM_PROVIDER: "deepseek", DEEPSEEK_API_KEY: "k" }, f).completarJson("s", "u");
    expect(pedidos[0].body.model).toBe("deepseek-chat");
    expect(() => crearLlm({ LLM_PROVIDER: "deepseek" }, f)).toThrow(/DEEPSEEK_API_KEY/);
    expect(() => crearLlm({ LLM_PROVIDER: "otro" }, f)).toThrow(/LLM_PROVIDER/);
  });
});
