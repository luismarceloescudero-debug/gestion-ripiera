import { readFileSync } from "node:fs";
import type { Db } from "./db";
import { buscarPersona, parsearLineas, personaId } from "./importar-chat";

export type CargaChat = { mensajes: number; nuevos: number; personas: string[]; personasNuevas: string[] };

/**
 * Carga un chat de WhatsApp tal cual, sin IA: queda en `mensajes_originales` como `importado` y sin interpretar.
 * Se puede repetir sin duplicar. WhatsApp marca la hora solo al minuto, asi que dos mensajes iguales del mismo
 * minuto son legitimos: se comparan por cantidad (cuantos hay en el archivo contra cuantos ya estan guardados).
 * Con `simular` solo lee la base y cuenta lo que entraria: no crea personas ni mensajes.
 */
export async function cargarChatCrudo(rutaTxt: string, db: Db, opciones: { simular?: boolean } = {}): Promise<CargaChat> {
  const mensajes = parsearLineas(readFileSync(rutaTxt, "utf8"));
  const ids = new Map<string, string | null>();
  for (const autor of new Set(mensajes.map((m) => m.autor))) ids.set(autor, await buscarPersona(db, autor));
  const personasNuevas = [...ids].filter(([, id]) => id === null).map(([autor]) => autor).sort();
  if (!opciones.simular) for (const autor of personasNuevas) ids.set(autor, await personaId(db, autor));
  const enArchivo = new Map<string, { pid: string | null; iso: string; texto: string; cantidad: number }>();
  for (const m of mensajes) {
    const pid = ids.get(m.autor) ?? null;
    const iso = m.fecha.toISOString();
    const clave = `${pid ?? `nueva:${m.autor}`}|${iso}|${m.texto}`;
    const previo = enArchivo.get(clave);
    if (previo) previo.cantidad++;
    else enArchivo.set(clave, { pid, iso, texto: m.texto, cantidad: 1 });
  }
  let nuevos = 0;
  for (const g of enArchivo.values()) {
    const ya = g.pid === null ? 0 : (await db.query<{ n: number }>("select count(*)::int n from mensajes_originales where persona_id = $1 and recibido_en = $2 and texto = $3", [g.pid, g.iso, g.texto])).rows[0].n;
    for (let i = ya; i < g.cantidad; i++) {
      if (!opciones.simular) await db.query("insert into mensajes_originales(persona_id, texto, estado, recibido_en) values ($1,$2,'importado',$3)", [g.pid, g.texto, g.iso]);
      nuevos++;
    }
  }
  return { mensajes: mensajes.length, nuevos, personas: [...ids.keys()], personasNuevas };
}
