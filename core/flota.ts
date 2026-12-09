// Logica pura de /flota: menus con botones, paginas y lectura de numeros. Sin base de datos ni Telegram.
export type Pregunta = { texto: string; botones: string[][] };

export const VOLVER = "↩ Volver a flota";
export const ACCIONES = { combustible: "⛽ Combustible", aceite: "🛢 Aceite", service: "🔧 Service", lectura: "📏 Km y horas", rotura: "⚠ Rotura" } as const;
export const POR_PAGINA = 8;
/** Texto de todos los botones fijos: sirve para no confundir un boton viejo del chat con algo que la persona escribio. */
export const BOTONES_CONOCIDOS: readonly string[] = [...Object.values(ACCIONES), VOLVER, "Siguiente ▶", "◀ Anterior", "Omitir", "Fuera de servicio", "En reparación", "Operativo"];
const ANTERIOR = "◀ Anterior";
const SIGUIENTE = "Siguiente ▶";

/** 85000 -> "85.000"; 5.5 -> "5,5" (puntos de mil y coma decimal). */
export const formatoNumero = (n: number): string => new Intl.NumberFormat("de-DE", { maximumFractionDigits: 2 }).format(n);

/** Lee un numero positivo escrito a la argentina: 12,5 / 12.5 / 1.250 / 1.250,5 / 1 250. Si no es un numero valido devuelve null. */
export function parsearNumero(texto: string): number | null {
  const t = texto.trim();
  let limpio: string;
  if (/^\d{1,3}([. ]\d{3})+(,\d+)?$/.test(t)) limpio = t.replace(/[. ]/g, "").replace(",", ".");
  else if (/^\d+([.,]\d+)?$/.test(t)) limpio = t.replace(",", ".");
  else return null;
  const n = Number(limpio);
  return Number.isFinite(n) && n > 0 ? n : null;
}

export function menuTipos(tipos: { tipo: string; total: number; hoy: number }[]): Pregunta {
  const total = tipos.reduce((a, t) => a + t.total, 0);
  const hoy = tipos.reduce((a, t) => a + t.hoy, 0);
  return {
    texto: `Flota: hoy hubo carga en ${hoy} de ${total} equipos.\nElegí un tipo de equipo.`,
    botones: tipos.map((t) => [`${t.tipo} (${t.hoy}/${t.total})`]),
  };
}

/** "CAMIÓN (3/21)" -> "CAMIÓN". Null si el texto no es un boton de tipo. */
export function tipoDeBoton(texto: string): string | null {
  const m = /^(.+) \(\d+\/\d+\)$/.exec(texto.trim());
  return m ? m[1] : null;
}

export function menuEquipos(tipo: string, equipos: { interno: string; hoy: boolean }[], pagina: number): Pregunta & { pagina: number; paginas: number } {
  const paginas = Math.max(1, Math.ceil(equipos.length / POR_PAGINA));
  const p = Math.min(Math.max(0, pagina), paginas - 1);
  if (equipos.length === 0) return { texto: `${tipo}: no hay equipos de este tipo.`, botones: [[VOLVER]], pagina: 0, paginas: 1 };
  const botones: string[][] = [];
  const etiquetas = equipos.slice(p * POR_PAGINA, (p + 1) * POR_PAGINA).map((e) => (e.hoy ? `${e.interno} ✅` : e.interno));
  for (let i = 0; i < etiquetas.length; i += 2) botones.push(etiquetas.slice(i, i + 2));
  const nav = [...(p > 0 ? [ANTERIOR] : []), ...(p < paginas - 1 ? [SIGUIENTE] : [])];
  if (nav.length) botones.push(nav);
  botones.push([VOLVER]);
  return { texto: `${tipo} · página ${p + 1} de ${paginas}\nElegí un equipo (✅ = ya tiene carga hoy).`, botones, pagina: p, paginas };
}

/** "TR-18 ✅" -> "TR-18". */
export const internoDeBoton = (texto: string): string => texto.replace(/\s*✅\s*$/, "").trim();

export const NAV = { ANTERIOR, SIGUIENTE } as const;

export function menuEquipo(e: { interno: string; tipo: string }, hoy: string[], ultima: { km: number | null; horas: number | null }): Pregunta {
  const lect = [ultima.km !== null ? `${formatoNumero(ultima.km)} km` : null, ultima.horas !== null ? `${formatoNumero(ultima.horas)} h` : null].filter(Boolean);
  const texto = [
    `${e.interno} · ${e.tipo}`,
    hoy.length ? `Hoy: ${hoy.join(" · ")}` : "Hoy: sin cargas",
    `Última lectura: ${lect.length ? lect.join(" · ") : "sin lecturas"}`,
    "¿Qué querés cargar?",
  ].join("\n");
  return { texto, botones: [[ACCIONES.combustible, ACCIONES.aceite], [ACCIONES.service, ACCIONES.lectura], [ACCIONES.rotura], [VOLVER]] };
}

export function avisoLectura(nueva: number, anterior: number | null, unidad: "km" | "horas"): string | null {
  if (anterior === null || nueva >= anterior) return null;
  return `Ojo: ${formatoNumero(nueva)} ${unidad === "km" ? "km" : "h"} es menor que la última lectura (${formatoNumero(anterior)}). Lo guardé igual; si te equivocaste, cargalo de nuevo.`;
}

export type RegistroTexto = {
  tipo: "combustible" | "aceite" | "service" | "lectura" | "rotura";
  cantidad?: number | null; servicio?: string | null; km?: number | null; horas?: number | null; nota?: string | null;
};

export function describirRegistro(r: RegistroTexto): string {
  switch (r.tipo) {
    case "combustible": return `⛽ ${formatoNumero(r.cantidad ?? 0)} litros`;
    case "aceite": return `🛢 ${formatoNumero(r.cantidad ?? 0)} litros de aceite`;
    case "service": return `🔧 ${r.servicio ?? "service"}`;
    case "lectura": return `📏 ${[r.km != null ? `${formatoNumero(r.km)} km` : null, r.horas != null ? `${formatoNumero(r.horas)} h` : null].filter(Boolean).join(" · ")}`;
    case "rotura": return r.nota ? `⚠ Rotura: ${r.nota}` : "⚠ Rotura";
  }
}
