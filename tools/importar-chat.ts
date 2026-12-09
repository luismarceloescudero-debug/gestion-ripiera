import { readFileSync } from "node:fs";
import { interpretar, type Llm } from "../core/interprete";
import type { Db } from "./db";

export type MensajeChat = { fecha: Date; autor: string; texto: string; adjunto: boolean };

const CABECERA = /^\u200e?(\d{1,2})\/(\d{1,2})\/(\d{4}), (\d{1,2}):(\d{2})\s*([ap])\.\s?m\.\s-\s(.*)$/;
const pad = (n: number | string) => String(n).padStart(2, "0");

const SISTEMA = /(?<!\p{L})(cambi[oó]|cre[oó]|a[nñ]adi[oó]|agreg[oó]|elimin[oó]|sali[oó]|se uni[oó]|fij[oó]|restableci[oó])(?!\p{L})/iu;
/** Un autor real es un nombre o telefono corto, sin comillas ni verbos de aviso del sistema ("X cambió el asunto de "A" a "B: C""). */
const autorValido = (a: string) => a.length > 0 && a.length <= 60 && !/["“”«»]/.test(a) && !SISTEMA.test(a);

/** Fecha del chat (hora de Mendoza, UTC-3) a Date. */
function aFecha(d: string, mes: string, a: string, h: string, mi: string, ap: string): Date {
  let hh = Number(h) % 12;
  if (ap === "p") hh += 12;
  return new Date(`${a}-${pad(mes)}-${pad(d)}T${pad(hh)}:${mi}:00-03:00`);
}

/** Lee un chat exportado de WhatsApp. Ignora los mensajes de sistema y une las lineas de continuacion. */
export function parsearLineas(txt: string): MensajeChat[] {
  const out: MensajeChat[] = [];
  let actual: MensajeChat | null = null;
  for (const linea of txt.replace(/\r/g, "").split("\n")) {
    const c = CABECERA.exec(linea);
    if (c) {
      const resto = c[7];
      const sep = resto.indexOf(": ");
      if (sep < 0 || !autorValido(resto.slice(0, sep).replace(/‎/g, "").trim())) { actual = null; continue; } // mensaje de sistema (aunque contenga ": ")
      const texto = resto.slice(sep + 2).replace(/<Se editó este mensaje\.>/g, "").replace(/‎/g, "").trim();
      actual = { fecha: aFecha(c[1], c[2], c[3], c[4], c[5], c[6]), autor: resto.slice(0, sep).replace(/‎/g, "").trim(), texto, adjunto: /\(archivo adjunto\)\s*$/.test(texto) };
      out.push(actual);
    } else if (actual) {
      actual.texto = `${actual.texto}\n${linea}`.trim();
    }
  }
  return out;
}

export async function personaId(db: Db, nombre: string): Promise<string> {
  const e = await db.query<{ id: string }>("select id from personas where nombre = $1 limit 1", [nombre]);
  if (e.rows[0]) return e.rows[0].id;
  const tel = nombre.startsWith("+") ? nombre : null;
  const n = await db.query<{ id: string }>("insert into personas(nombre, telefono) values ($1,$2) returning id", [nombre, tel]);
  return n.rows[0].id;
}

export async function importarChat(rutaTxt: string, db: Db, llm: Llm): Promise<{ mensajes: number; aRevisar: number; fallidos: number; personas: string[] }> {
  const mensajes = parsearLineas(readFileSync(rutaTxt, "utf8"));
  const personas = new Set<string>();
  let aRevisar = 0;
  let fallidos = 0;
  for (const m of mensajes) {
    personas.add(m.autor);
    const pid = await personaId(db, m.autor);
    const iso = m.fecha.toISOString();
    const ya = await db.query("select 1 from mensajes_originales where persona_id = $1 and recibido_en = $2 and texto = $3", [pid, iso, m.texto]);
    if (ya.rows.length > 0) { continue; }
    let estado = "importado";
    let interpretado: unknown = null;
    let confianza: number | null = null;
    if (!m.adjunto) {
      const r = await interpretar(m.texto, iso.slice(0, 10), llm);
      // Si el LLM fallo no es "charla": no se guarda, asi la proxima corrida lo vuelve a intentar.
      if (r.fallo) { fallidos++; continue; }
      interpretado = r; confianza = r.confianza;
      // Sin eventos es charla (ok, gracias): no hay nada que revisar.
      if (r.eventos.length > 0 && (r.confianza < 0.7 || r.faltan.length > 0)) estado = "a_revisar";
    }
    if (estado === "a_revisar") aRevisar++;
    await db.query(
      "insert into mensajes_originales(persona_id, texto, interpretado, confianza, estado, recibido_en) values ($1,$2,$3::text::jsonb,$4,$5,$6)",
      [pid, m.texto, interpretado === null ? null : JSON.stringify(interpretado), confianza, estado, iso],
    );
  }
  return { mensajes: mensajes.length, aRevisar, fallidos, personas: [...personas] };
}
