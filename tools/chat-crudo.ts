import { readFileSync } from "node:fs";
import type { Db } from "./db";
import { parsearLineas, personaId } from "./importar-chat";

/**
 * Carga un chat de WhatsApp tal cual, sin IA: queda en `mensajes_originales` como `importado` y sin interpretar.
 * Se puede repetir sin duplicar. WhatsApp marca la hora solo al minuto, asi que dos mensajes iguales del mismo
 * minuto son legitimos: se comparan por cantidad (cuantos hay en el archivo contra cuantos ya estan guardados).
 */
export async function cargarChatCrudo(rutaTxt: string, db: Db): Promise<{ mensajes: number; nuevos: number; personas: string[] }> {
  const mensajes = parsearLineas(readFileSync(rutaTxt, "utf8"));
  const personas = new Set<string>();
  const enArchivo = new Map<string, { pid: string; iso: string; texto: string; cantidad: number }>();
  for (const m of mensajes) {
    personas.add(m.autor);
    const pid = await personaId(db, m.autor);
    const iso = m.fecha.toISOString();
    const clave = `${pid}|${iso}|${m.texto}`;
    const previo = enArchivo.get(clave);
    if (previo) previo.cantidad++;
    else enArchivo.set(clave, { pid, iso, texto: m.texto, cantidad: 1 });
  }
  let nuevos = 0;
  for (const g of enArchivo.values()) {
    const ya = (await db.query<{ n: number }>("select count(*)::int n from mensajes_originales where persona_id = $1 and recibido_en = $2 and texto = $3", [g.pid, g.iso, g.texto])).rows[0].n;
    for (let i = ya; i < g.cantidad; i++) {
      await db.query("insert into mensajes_originales(persona_id, texto, estado, recibido_en) values ($1,$2,'importado',$3)", [g.pid, g.texto, g.iso]);
      nuevos++;
    }
  }
  return { mensajes: mensajes.length, nuevos, personas: [...personas] };
}
