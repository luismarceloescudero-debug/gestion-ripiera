import { readFileSync } from "node:fs";
import { interpretar, type Llm } from "../core/interprete";
import type { Db } from "./db";

export type MensajeChat = { fecha: Date; autor: string; texto: string; adjunto: boolean };

const CABECERA = /^\u200e?(\d{1,2})\/(\d{1,2})\/(\d{4}), (\d{1,2}):(\d{2})\s*([ap])\.\s?m\.\s-\s(.*)$/;
/** Formato corto de otros telefonos: `17/11/26 20:17 - Autor: texto` (año de 2 cifras, reloj de 24 h). */
const CABECERA_24H = /^‎?(\d{1,2})\/(\d{1,2})\/(\d{2}) (\d{1,2}):(\d{2}) - (.*)$/;
/** Export de iPhone: `[11/17/26, 8:17:09 PM] Autor: texto` (MES primero, entre corchetes, con segundos y AM/PM; la hora puede traer un espacio fino). */
const CABECERA_IPHONE = /^[\u200e\u200f]?\[(\d{1,2})\/(\d{1,2})\/(\d{2,4}), (\d{1,2}):(\d{2})(?::\d{2})?\s*([AaPp])\.?[Mm]\.?\]\s(?:-\s)?(.*)$/;
/** Lo que WhatsApp deja en lugar de un mensaje borrado: no es un dato. */
const ELIMINADO = /^(Se eliminó este mensaje|Eliminaste este mensaje)\.$/;
const pad = (n: number | string) => String(n).padStart(2, "0");

const SISTEMA = /(?<!\p{L})(cambi[oó]|cre[oó]|a[nñ]adi[oó]|agreg[oó]|elimin[oó]|sali[oó]|se uni[oó]|fij[oó]|restableci[oó])(?!\p{L})/iu;
/** Un autor real es un nombre o telefono corto, sin comillas ni verbos de aviso del sistema ("X cambió el asunto de "A" a "B: C""). */
const autorValido = (a: string) => a.length > 0 && a.length <= 60 && !/["“”«»]/.test(a) && !SISTEMA.test(a);

/** Fecha del chat (hora de Mendoza, UTC-3) a Date. `ap` vacio = reloj de 24 h; año de 2 cifras = 20xx. */
function aFecha(d: string, mes: string, a: string, h: string, mi: string, ap: string): Date {
  let hh = ap ? Number(h) % 12 : Number(h);
  if (ap === "p") hh += 12;
  return new Date(`${a.length === 2 ? `20${a}` : a}-${pad(mes)}-${pad(d)}T${pad(hh)}:${mi}:00-03:00`);
}

/** Cabecera de un mensaje en cualquiera de los dos formatos: [dia, mes, año, hora, minuto, "a"|"p"|"", resto]. */
function cabecera(linea: string): string[] | null {
  const c = CABECERA.exec(linea);
  if (c) return c.slice(1);
  const ip = CABECERA_IPHONE.exec(linea);
  if (ip) return [ip[2], ip[1], ip[3], ip[4], ip[5], ip[6].toLowerCase(), ip[7]]; // mes y dia vienen al reves: se dan vuelta
  const c24 = CABECERA_24H.exec(linea);
  return c24 ? [...c24.slice(1, 6), "", c24[6]] : null;
}

/** Lee un chat exportado de WhatsApp (los tres formatos de fecha: dia primero en Android, 24 h, y mes primero del iPhone). Ignora los avisos del sistema, los mensajes eliminados y los vacios, y une las lineas de continuacion. */
export function parsearLineas(txt: string): MensajeChat[] {
  const out: MensajeChat[] = [];
  let actual: MensajeChat | null = null;
  for (const linea of txt.replace(/\r/g, "").split("\n")) {
    const c = cabecera(linea);
    if (c) {
      const resto = c[6];
      const sep = resto.indexOf(": ");
      if (sep < 0 || !autorValido(resto.slice(0, sep).replace(/‎/g, "").trim())) { actual = null; continue; } // mensaje de sistema (aunque contenga ": ")
      const texto = resto.slice(sep + 2).replace(/<Se editó este mensaje\.>/g, "").replace(/‎/g, "").trim();
      actual = { fecha: aFecha(c[0], c[1], c[2], c[3], c[4], c[5]), autor: resto.slice(0, sep).replace(/‎/g, "").trim(), texto, adjunto: /\(archivo adjunto\)\s*$/.test(texto) };
      out.push(actual);
    } else if (actual) {
      actual.texto = `${actual.texto}\n${linea}`.trim();
    }
  }
  return out.filter((m) => m.texto !== "" && !ELIMINADO.test(m.texto));
}

const sinTildes = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/\s+/g, " ").trim();
/** Clave para reconocer a la misma persona entre exportaciones: sin tildes, mayusculas ni la empresa al final (HSV, Hormiserv). */
const clavePersona = (nombre: string) => sinTildes(nombre).replace(/( (hsv|hormiserv))+$/, "");

/** Ultimos 10 digitos de un telefono (sin +54 9 ni separadores); null si tiene menos. */
const claveTelefono = (t: string) => { const d = t.replace(/\D/g, ""); return d.length >= 10 ? d.slice(-10) : null; };

/** Persona ya guardada con ese nombre, con el mismo escrito de otra forma (si hay varias, la que no lleva la empresa) o, si el autor es un telefono ("+54 9 ..."), la que tiene ese telefono cargado. */
export async function buscarPersona(db: Db, nombre: string): Promise<string | null> {
  const e = await db.query<{ id: string }>("select id from personas where nombre = $1 limit 1", [nombre]);
  if (e.rows[0]) return e.rows[0].id;
  const tel = nombre.startsWith("+") ? claveTelefono(nombre) : null;
  if (tel) {
    const conTel = (await db.query<{ id: string; telefono: string }>("select id, telefono from personas where telefono is not null order by nombre")).rows;
    const p = conTel.find((x) => claveTelefono(x.telefono) === tel);
    if (p) return p.id;
  }
  const k = clavePersona(nombre);
  const iguales = (await db.query<{ id: string; nombre: string }>("select id, nombre from personas order by nombre")).rows.filter((p) => clavePersona(p.nombre) === k);
  return (iguales.find((p) => sinTildes(p.nombre) === k) ?? iguales[0])?.id ?? null;
}

export async function personaId(db: Db, nombre: string): Promise<string> {
  const ya = await buscarPersona(db, nombre);
  if (ya) return ya;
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
