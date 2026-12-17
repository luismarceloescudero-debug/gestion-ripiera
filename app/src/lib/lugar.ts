/** Busca un lugar por nombre (Open-Meteo, gratis y sin clave). Solo se manda el nombre que escribió la persona. */
export type Lugar = { lat: number; lon: number; nombre: string };
type Respuesta = { results?: { name: string; admin1?: string; latitude: number; longitude: number }[] };

/** Primer lugar que coincide. Vacío, sin resultados o con error de red: undefined (nunca lanza). */
export async function buscarLugar(texto: string, pedir: typeof fetch = fetch): Promise<Lugar | undefined> {
  const nombre = texto.trim();
  if (!nombre) return undefined;
  try {
    const res = await pedir(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(nombre)}&count=1&language=es&format=json`);
    if (!res.ok) return undefined;
    const r = ((await res.json()) as Respuesta).results?.[0];
    return r ? { lat: r.latitude, lon: r.longitude, nombre: r.admin1 ? `${r.name}, ${r.admin1}` : r.name } : undefined;
  } catch {
    return undefined;
  }
}
