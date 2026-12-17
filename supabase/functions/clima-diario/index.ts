// Edge Function (Deno): cada hora guarda el clima de la hora en curso (MET Norway) y actualiza el resumen del dia.
// Solo se manda latitud y longitud de la Ripiera. Sin claves de terceros. La llama el cron de Supabase (supabase/cron-clima.sql).
import postgres from "npm:postgres@3";
import { filaDeMet } from "./met.ts";

const LAT = -33.04, LON = -68.88; // Lujan de Cuyo, donde esta la Ripiera
const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!);

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("solo POST", { status: 405 });
  try {
    const r = await fetch(`https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=${LAT.toFixed(4)}&lon=${LON.toFixed(4)}`,
      { headers: { "User-Agent": "GestionRipiera/1.0 github.com/luismarceloescudero-debug" } });
    if (!r.ok) return new Response(`MET Norway ${r.status}`, { status: 502 });
    const f = filaDeMet(await r.json(), new Date());
    if (!f) return new Response("sin hora en curso", { status: 502 });
    await sql`insert into clima_horas (hora, temperatura, lluvia_mm, viento_kmh, simbolo)
      values (${f.hora}, ${f.temperatura}, ${f.lluvia_mm}, ${f.viento_kmh}, ${f.simbolo})
      on conflict (hora) do update set temperatura = excluded.temperatura, lluvia_mm = excluded.lluvia_mm,
        viento_kmh = excluded.viento_kmh, simbolo = excluded.simbolo`;
    await sql`select resumir_clima_dia((${f.hora}::timestamptz at time zone 'America/Argentina/Mendoza')::date)`;
    return new Response(JSON.stringify({ ok: true, hora: f.hora }), { headers: { "content-type": "application/json" } });
  } catch (e) {
    console.error("clima-diario:", e);
    return new Response("error", { status: 500 });
  }
});
