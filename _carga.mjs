import postgres from "postgres";
const sql = postgres(process.env.DATABASE_URL, { ssl: "require", max: 1, onnotice: () => {} });
const u = "https://api.open-meteo.com/v1/forecast?latitude=-33.04&longitude=-68.88&hourly=temperature_2m,precipitation,wind_speed_10m,weather_code&past_days=45&forecast_days=1&timezone=GMT&wind_speed_unit=kmh";
const h = (await (await fetch(u)).json()).hourly;
const simbolo = (c) => c <= 1 ? "clearsky_day" : c === 2 ? "partlycloudy_day" : c === 3 ? "cloudy" : c === 45 || c === 48 ? "fog"
  : c >= 95 ? "rainandthunder" : (c >= 71 && c <= 77) || c === 85 || c === 86 ? "snow" : c >= 51 ? "rain" : "cloudy";
const dias = new Set(); let n = 0;
for (let i = 0; i < h.time.length; i++) {
  const hora = new Date(h.time[i] + "Z");
  const f = new Date(hora.getTime() - 3 * 3600e3).toISOString().slice(0, 10);
  if (f < "2026-11-10" || f > "2026-12-15" || h.temperature_2m[i] == null) continue;
  const r = await sql`insert into clima_horas (hora, temperatura, lluvia_mm, viento_kmh, simbolo)
    values (${hora.toISOString()}, ${h.temperature_2m[i]}, ${h.precipitation[i] ?? 0}, ${Math.round(h.wind_speed_10m[i])}, ${simbolo(h.weather_code[i])})
    on conflict (hora) do nothing`;
  n += r.count; dias.add(f);
}
for (const d of dias) await sql`select resumir_clima_dia(${d}::date)`;
await sql`update clima_diario set fuente = 'Open-Meteo (carga unica)' where fecha <= '2026-12-16'`;
console.log("horas:", n, "dias:", dias.size);
console.log(await sql`select min(fecha)::text desde, max(fecha)::text hasta, count(*)::int dias from clima_diario`);
await sql.end();
