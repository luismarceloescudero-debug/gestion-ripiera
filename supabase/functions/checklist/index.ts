// Punto de entrada de la Edge Function `checklist` (Deno). Pegamento fino: la logica esta en handler.ts (probada con vitest).
// Se despliega con --no-verify-jwt: la pagina del chofer no tiene login, se identifica con su codigo personal.
// SIN PROBAR en Deno todavia: se verifica al desplegar (lo hace la sesion que orquesta, con OK del dueño).
import postgres from "npm:postgres@3";
import { createClient } from "npm:@supabase/supabase-js@2";
import { manejar } from "./handler.ts";
import { avisadorTelegram } from "./avisador.ts";

const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!);
type Fila = { rows: never[] };
const envolver = (s: { unsafe: (q: string, p?: never[]) => Promise<unknown> }) => ({
  query: async (q: string, p?: unknown[]): Promise<Fila> => ({ rows: (await s.unsafe(q, p as never[])) as never[] }),
});
const db = {
  ...envolver(sql),
  transaccion: <T>(fn: (tx: ReturnType<typeof envolver>) => Promise<T>) => sql.begin((tx) => fn(envolver(tx as never))),
};

const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const BUCKET = "checklist-fotos";

// Aviso al grupo: CHECKLIST_AVISOS_CHAT_ID, o el del bot si no esta. Sin ninguno, el aviso se anota en el log.
const CHAT = Deno.env.get("CHECKLIST_AVISOS_CHAT_ID") || Deno.env.get("TELEGRAM_GROUP_CHAT_ID");
const TOKEN = Deno.env.get("TELEGRAM_BOT_TOKEN");
const avisar = CHAT && TOKEN
  ? avisadorTelegram({ token: TOKEN, chatId: CHAT })
  : async (texto: string) => { throw new Error(`sin chat de avisos configurado; aviso perdido: ${texto}`); };

const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "content-type, authorization, apikey, x-client-info",
  "access-control-allow-methods": "POST, OPTIONS",
};
const responder = (status: number, json: unknown) =>
  new Response(JSON.stringify(json), { status, headers: { ...CORS, "content-type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (req.method !== "POST") return responder(405, { errores: ["solo POST"] });
  let body: unknown;
  try { body = await req.json(); } catch { return responder(400, { errores: ["JSON inválido"] }); }
  try {
    const r = await manejar(body, {
      db, avisar,
      urlFirmada: async (ruta) => {
        const { data, error } = await supabase.storage.from(BUCKET).createSignedUploadUrl(ruta);
        if (error || !data) throw new Error(error?.message ?? "sin URL firmada");
        return data.signedUrl;
      },
      urlFoto: async (ruta) => {
        const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(ruta, 3600);
        if (error || !data) throw new Error(error?.message ?? "sin URL de foto");
        return data.signedUrl;
      },
    });
    return responder(r.status, r.json);
  } catch (e) {
    console.error("checklist: error inesperado:", String(e));
    return responder(500, { errores: ["error del servidor, probá de nuevo"] });
  }
});
