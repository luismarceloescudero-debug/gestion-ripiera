// Logica pura de /editar: lectura de datos y menus con botones. Sin base de datos ni Telegram.
import { NAV, type Pregunta } from "./flota.ts";

export const SALIR_EDITAR = "↩ Salir";
export const BOTON_MENU = "↩ Menú";
export const BOTON_AGREGAR = "➕ Agregar";
export const SECCIONES_BOTONES = { servicios: "Servicios", personal: "Choferes y personal", equipos: "Equipos", etiquetas: "Etiquetas", recetas: "Recetas de hormigón", productos: "Productos" } as const;
const POR_PAGINA = 8;

/** DNI: de 7 a 9 digitos (acepta puntos y espacios). Devuelve solo los digitos, o null. */
export function parsearDni(texto: string): string | null {
  const t = texto.trim();
  if (!/^[\d. ]+$/.test(t)) return null;
  const d = t.replace(/[. ]/g, "");
  return /^\d{7,9}$/.test(d) ? d : null;
}

/** Telefono: digitos, +, espacios y guiones; de 6 a 20 caracteres con al menos 6 digitos. */
export function parsearTelefono(texto: string): string | null {
  const t = texto.trim();
  if (!/^[\d+\- ]{6,20}$/.test(t)) return null;
  return (t.match(/\d/g) ?? []).length >= 6 ? t : null;
}

/** Anio: entero de 1950 a 2100. */
export function parsearAnio(texto: string): number | null {
  const t = texto.trim();
  if (!/^\d{4}$/.test(t)) return null;
  const n = Number(t);
  return n >= 1950 && n <= 2100 ? n : null;
}

/** Conversion de un producto (tn por m3, m3 por palada): numero mayor que 0 y hasta 10; acepta coma o punto. */
export function parsearConversion(texto: string): number | null {
  const t = texto.trim().replace(",", ".");
  if (!/^\d+(\.\d+)?$/.test(t)) return null;
  const n = Number(t);
  return n > 0 && n <= 10 ? n : null;
}

/** El DNI es un dato personal: en pantalla solo se ven los ultimos 3 digitos. */
export const ultimos3 = (dni: string): string => `***${dni.slice(-3)}`;

export function menuPrincipal(): Pregunta {
  return {
    texto: "¿Qué querés editar?",
    botones: [[SECCIONES_BOTONES.servicios], [SECCIONES_BOTONES.personal], [SECCIONES_BOTONES.equipos], [SECCIONES_BOTONES.etiquetas], [SECCIONES_BOTONES.recetas], [SECCIONES_BOTONES.productos], [SALIR_EDITAR]],
  };
}

type ItemLista = { texto: string; inactivo?: boolean };

const MAX_BYTES = 50;
/** Recorta el texto para que el boton entre en los 64 bytes de Telegram (con el prefijo y el numero de repetido). */
function recortar(texto: string): string {
  const enc = new TextEncoder();
  if (enc.encode(texto).length <= MAX_BYTES) return texto;
  let t = texto;
  while (enc.encode(t + "…").length > MAX_BYTES) t = t.slice(0, -1);
  return t.trimEnd() + "…";
}

/** Texto de cada boton de la lista, en orden: los inactivos llevan ⏸, los largos se recortan y los repetidos se numeran para que no haya dos botones iguales. */
export function botonesLista(items: ItemLista[]): string[] {
  const vistos = new Map<string, number>();
  return items.map((i) => {
    const base = recortar(i.texto);
    const n = (vistos.get(base) ?? 0) + 1;
    vistos.set(base, n);
    return `${i.inactivo ? "⏸ " : ""}${base}${n > 1 ? ` (${n})` : ""}`;
  });
}

export function menuLista(titulo: string, items: ItemLista[], pagina: number, agregar: boolean): Pregunta & { pagina: number; paginas: number } {
  const paginas = Math.max(1, Math.ceil(items.length / POR_PAGINA));
  const p = Math.min(Math.max(0, pagina), paginas - 1);
  const botones: string[][] = botonesLista(items).slice(p * POR_PAGINA, (p + 1) * POR_PAGINA).map((b) => [b]);
  if (agregar) botones.push([BOTON_AGREGAR]);
  const nav = [...(p > 0 ? [NAV.ANTERIOR] : []), ...(p < paginas - 1 ? [NAV.SIGUIENTE] : [])];
  if (nav.length) botones.push(nav);
  botones.push([BOTON_MENU]);
  const texto = items.length === 0
    ? `${titulo}: no hay nada cargado todavía.`
    : `${titulo} · página ${p + 1} de ${paginas}\nElegí uno (⏸ = inactivo).`;
  return { texto, botones, pagina: p, paginas };
}

const sinTildes = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
export const VACIOS = ["-", "vacio", "vacío", "nada"];
/** ¿El texto pide dejar el dato vacio? ("-", "vacío" o "nada"). */
export const esVacio = (t: string): boolean => VACIOS.includes(t.trim().toLowerCase());

/**
 * Lee "Dato: valor" (o "Dato = valor"), una por linea. Reconoce el dato por su rotulo o su clave sin mayusculas ni tildes.
 * Junta todos los errores (dato desconocido, repetido, linea sin separador) para mostrarlos juntos. No valida los valores.
 */
export function parsearCambios(texto: string, campos: { k: string; label: string }[]): { pares: { k: string; texto: string }[]; errores: string[] } {
  const pares: { k: string; texto: string }[] = [];
  const errores: string[] = [];
  const vistos = new Set<string>();
  for (const linea of texto.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)) {
    const m = /^([^:=]+)[:=](.*)$/.exec(linea);
    if (!m) { errores.push(`No entendí la línea "${linea}": escribila como Dato: valor.`); continue; }
    const nombre = sinTildes(m[1]);
    const c = campos.find((x) => sinTildes(x.label) === nombre || sinTildes(x.k) === nombre);
    if (!c) { errores.push(`No conozco el dato "${m[1].trim()}". Los datos son: ${campos.map((x) => x.label).join(", ")}.`); continue; }
    if (vistos.has(c.k)) { errores.push(`${c.label} aparece dos veces: dejá una sola línea.`); continue; }
    vistos.add(c.k);
    pares.push({ k: c.k, texto: m[2].trim() });
  }
  if (!pares.length && !errores.length) errores.push("No encontré ningún dato. Escribí uno por línea, por ejemplo: Nombre: Ana Pérez");
  return { pares, errores };
}
