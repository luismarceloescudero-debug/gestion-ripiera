import { z } from "zod";
import type { Unidad } from "./tn.ts";

export type Motivo = "clima" | "rotura" | "mantenimiento" | "cambio_mallas" | "falta_personal" | "otro";
export type Evento =
  | { tipo: "produccion"; material: string; cantidad: number; unidad: Unidad }
  | { tipo: "despacho"; material: string; cantidad: number }
  | { tipo: "stock"; material: string; cantidad: number }
  | { tipo: "parada"; desde?: string; hasta?: string; motivo: Motivo; equipo?: string }
  | { tipo: "rotura"; equipo: string; estado: "fuera_de_servicio" | "en_reparacion" | "operativo" }
  | { tipo: "combustible"; litros: number; equipo?: string }
  /** Informe de una planta de hormigon: m3 de hormigon a producir (objetivo del dia `fecha`) o viajes de un material (pedidos o ya en la planta). */
  | { tipo: "requerimiento"; concepto: "requerido" | "en_planta"; planta?: string; fecha?: string; material?: string; viajes?: number; m3Hormigon?: number };
/** `fecha` solo viene si el texto habla de otro dia (YYYY-MM-DD). `fallo` marca que el LLM no pudo responder (distinto de "no hay datos"). */
export type Resultado = { eventos: Evento[]; faltan: string[]; confianza: number; fecha?: string; fallo?: true };
export interface Llm { completarJson(sistema: string, usuario: string): Promise<unknown> }

const HORA = /^([01]?\d|2[0-3]):[0-5]\d$/;
const FECHA = /^\d{4}-\d{2}-\d{2}$/;
/** Fecha real (no 2026-13-45). */
const fechaReal = (s: string) => FECHA.test(s) && !Number.isNaN(Date.parse(`${s}T12:00:00Z`)) && new Date(`${s}T12:00:00Z`).toISOString().slice(0, 10) === s;

const SISTEMA = `Sos un asistente que ordena reportes de turno de una planta de aridos (ripiera) escritos en español rioplatense.
Devolve SOLO un JSON: {"confianza": 0..1, "fecha": "YYYY-MM-DD" (solo si el texto habla de otro dia, por ejemplo "ayer"), "eventos": [...]} donde cada evento es uno de:
- {"tipo":"produccion","material":string,"cantidad":number,"unidad":"bateas"|"paladas"|"m3"|"tn"}
- {"tipo":"despacho","material":string,"cantidad":number}   (bateas despachadas)
- {"tipo":"stock","material":string,"cantidad":number}      (m3 que quedan)
- {"tipo":"parada","desde":"HH:MM","hasta":"HH:MM","motivo":"clima"|"rotura"|"mantenimiento"|"cambio_mallas"|"falta_personal"|"otro","equipo":string}
- {"tipo":"rotura","equipo":string,"estado":"fuera_de_servicio"|"en_reparacion"|"operativo"}
- {"tipo":"combustible","litros":number,"equipo":string}
- {"tipo":"requerimiento","planta":string,"fecha":"YYYY-MM-DD","m3_hormigon":number}   (una planta de HORMIGON informa cuantos m3 de hormigon va a hacer; "fecha" solo si dice una fecha concreta o un dia de la semana; "manana" NO lleva fecha, se asume el dia siguiente; no uses la fecha global del reporte para estos eventos)
- {"tipo":"requerimiento","planta":string,"material":string,"viajes":number,"concepto":"requerido"|"en_planta"}   (un viaje = una batea de 20 m3; "tengo N viajes de X" es "en_planta"; "necesito/pido N viajes de X" es "requerido")
Reglas: "quedaron N" o "stock" es un evento de stock separado, NUNCA se suma a lo despachado ni a lo producido.
Materiales: arena lavada, arena comun, ripio 6/25, ripio 6/30, granza, triturado, 6.38, estabilizado, barro, rechazo.
Los informes de plantas de hormigon (cliente que pide aridos) son eventos "requerimiento", no produccion ni despacho: un evento por cada dato.
Si un dato no esta en el texto, omitilo: no lo adivines. No inventes eventos.`;

const SINONIMOS: [RegExp, Motivo][] = [
  [/lluvia|llov|tormenta|viento|clima|nieve|granizo/i, "clima"],
  [/malla/i, "cambio_mallas"],
  [/personal|operario|gente/i, "falta_personal"],
  [/mantenim|service|engrase|limpieza/i, "mantenimiento"],
  [/rotur|averi|rompi|roto|falla|repar|descompu/i, "rotura"],
];
const motivo = (m: unknown): Motivo => {
  const s = String(m ?? "");
  if (["clima", "rotura", "mantenimiento", "cambio_mallas", "falta_personal", "otro"].includes(s)) return s as Motivo;
  return SINONIMOS.find(([re]) => re.test(s))?.[1] ?? "otro";
};

/** Numero valido y no negativo; null, vacio, texto o negativos devuelven null (nunca se inventa un 0). */
const cantidad = (v: unknown): number | null => {
  if (typeof v !== "number" && !(typeof v === "string" && v.trim() !== "")) return null;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : null;
};

const cruda = z.object({
  confianza: z.coerce.number().finite().min(0).max(1).default(0.5),
  fecha: z.string().optional(),
  eventos: z.array(z.record(z.string(), z.unknown())).default([]),
});
const unidad = z.enum(["bateas", "paladas", "m3", "tn"]);

function aEvento(e: Record<string, unknown>, faltan: Set<string>): Evento | null {
  const txt = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : undefined);
  switch (e.tipo) {
    case "produccion": {
      const u = unidad.safeParse(e.unidad); const c = cantidad(e.cantidad); const m = txt(e.material);
      return u.success && c !== null && m ? { tipo: "produccion", material: m, cantidad: c, unidad: u.data } : null;
    }
    case "despacho": case "stock": {
      const c = cantidad(e.cantidad); const m = txt(e.material);
      return c !== null && m ? { tipo: e.tipo, material: m, cantidad: c } : null;
    }
    case "parada": {
      const desde = txt(e.desde); const hasta = txt(e.hasta);
      if (!desde || !HORA.test(desde)) faltan.add("desde");
      if (!hasta || !HORA.test(hasta)) faltan.add("hasta");
      return { tipo: "parada", motivo: motivo(e.motivo), equipo: txt(e.equipo),
        desde: desde && HORA.test(desde) ? desde : undefined, hasta: hasta && HORA.test(hasta) ? hasta : undefined };
    }
    case "rotura": {
      const eq = txt(e.equipo);
      const est = z.enum(["fuera_de_servicio", "en_reparacion", "operativo"]).safeParse(e.estado);
      return eq ? { tipo: "rotura", equipo: eq, estado: est.success ? est.data : "fuera_de_servicio" } : null;
    }
    case "requerimiento": {
      const m3 = cantidad(e.m3_hormigon ?? e.m3Hormigon); const v = cantidad(e.viajes); const m = txt(e.material);
      const comun = { tipo: "requerimiento" as const, ...(txt(e.planta) ? { planta: txt(e.planta) } : {}), ...(typeof e.fecha === "string" && fechaReal(e.fecha) ? { fecha: e.fecha } : {}) };
      if (m3 !== null) return { ...comun, concepto: "requerido", m3Hormigon: m3 };
      if (m && v !== null) return { ...comun, concepto: e.concepto === "en_planta" ? "en_planta" : "requerido", material: m, viajes: v };
      return null;
    }
    case "combustible": {
      const l = cantidad(e.litros);
      return l !== null ? { tipo: "combustible", litros: l, equipo: txt(e.equipo) } : null;
    }
    default: return null;
  }
}

export async function interpretar(texto: string, fecha: string, llm: Llm): Promise<Resultado> {
  try {
    const crudo = cruda.parse(await llm.completarJson(SISTEMA, `Fecha del reporte: ${fecha}\nTexto:\n${texto}`));
    const faltan = new Set<string>();
    const eventos = crudo.eventos.map((e) => aEvento(e, faltan)).filter((e): e is Evento => e !== null);
    const otraFecha = crudo.fecha && FECHA.test(crudo.fecha) ? crudo.fecha : undefined;
    return { eventos, faltan: [...faltan], confianza: crudo.confianza, ...(otraFecha ? { fecha: otraFecha } : {}) };
  } catch {
    return { eventos: [], faltan: [], confianza: 0, fallo: true };
  }
}

export function llmClaude(apiKey: string, fetchFn: typeof fetch = fetch): Llm {
  return {
    async completarJson(sistema, usuario) {
      const r = await fetchFn("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "content-type": "application/json", "x-api-key": apiKey, "anthropic-version": "2023-06-01" },
        body: JSON.stringify({ model: "claude-haiku-5-5", max_tokens: 1024, system: sistema, messages: [{ role: "user", content: usuario }] }),
      });
      if (!r.ok) throw new Error(`Claude respondio ${r.status}`);
      const j = (await r.json()) as { content: { type: string; text?: string }[] };
      const t = j.content.find((c) => c.type === "text")?.text ?? "";
      const m = /\{[\s\S]*\}/.exec(t);
      if (!m) throw new Error("La respuesta no trae JSON");
      return JSON.parse(m[0]);
    },
  };
}

/** Proveedor compatible con OpenAI (DeepSeek). Pide la respuesta como JSON; ningun error incluye la clave. */
export function llmDeepseek(apiKey: string, fetchFn: typeof fetch = fetch, modelo = "deepseek-chat"): Llm {
  return {
    async completarJson(sistema, usuario) {
      const r = await fetchFn("https://api.deepseek.com/chat/completions", {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${apiKey}` },
        body: JSON.stringify({
          model: modelo, max_tokens: 1024, temperature: 0, response_format: { type: "json_object" },
          messages: [{ role: "system", content: sistema }, { role: "user", content: usuario }],
        }),
      });
      if (!r.ok) throw new Error(`DeepSeek respondio ${r.status}`);
      const j = (await r.json()) as { choices?: { message?: { content?: string } }[] };
      const m = /\{[\s\S]*\}/.exec(j.choices?.[0]?.message?.content ?? "");
      if (!m) throw new Error("La respuesta no trae JSON");
      return JSON.parse(m[0]);
    },
  };
}

/**
 * Elige el interprete segun las variables: LLM_PROVIDER = "claude" (por defecto) o "deepseek".
 * Claude usa ANTHROPIC_API_KEY; DeepSeek usa DEEPSEEK_API_KEY y, opcionalmente, LLM_MODEL.
 */
export function crearLlm(env: Record<string, string | undefined>, fetchFn: typeof fetch = fetch): Llm {
  const proveedor = (env.LLM_PROVIDER?.trim() || "claude").toLowerCase();
  if (proveedor === "claude") {
    if (!env.ANTHROPIC_API_KEY?.trim()) throw new Error("Falta ANTHROPIC_API_KEY (LLM_PROVIDER=claude).");
    return llmClaude(env.ANTHROPIC_API_KEY.trim(), fetchFn);
  }
  if (proveedor === "deepseek") {
    if (!env.DEEPSEEK_API_KEY?.trim()) throw new Error("Falta DEEPSEEK_API_KEY (LLM_PROVIDER=deepseek).");
    return llmDeepseek(env.DEEPSEEK_API_KEY.trim(), fetchFn, env.LLM_MODEL?.trim() || undefined);
  }
  throw new Error(`LLM_PROVIDER desconocido: "${proveedor}". Usá "claude" o "deepseek".`);
}
