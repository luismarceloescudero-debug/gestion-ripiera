import type { Pregunta } from "./checklist.ts";

// ---------- /viajes: el chofer de volcador informa sus viajes por destino (spec docs/specs/checklist-bot.md) ----------

/** De donde carga el volcador y adonde puede llevarlo (dueño, 16/12/2026). Pozo es origen, nunca destino; la Zaranda (se
 * descarga en la grilla de las Dibacco) es la produccion del dia; el reproceso desvia la banda de una Dibacco al triturador. */
export const DESTINOS_DE: Record<string, string[]> = {
  Pozo: ["Zaranda", "Acopio de crudo"],
  "Acopio de crudo": ["Zaranda"],
  "Acopio de arena común": ["Reproceso (banda al triturador)"],
  Lavado: ["Acopio arena lavada (bateas)"],
  "Piletas (barro)": ["Rechazo / escombrera"],
  Destape: ["Rechazo / escombrera"],
};
export const ORIGENES = Object.keys(DESTINOS_DE);
export const OTRO_CAMION = "Otro / agregar";
const VOLVER = "Volver al resumen";

export type PasoViajes = "camion" | "camion_otro" | "origen" | "destino" | "cantidad" | "otro" | "resumen" | "corregir" | "corregir_cantidad" | "fin";
export type Viaje = { origen: string; destino: string; cantidad: number };
export type SesionViajes = {
  paso: PasoViajes;
  /** Internos de volcador de la base al abrir /viajes. */
  camiones: string[];
  camion?: string;
  /** Origen y destino elegidos a los que les falta la cantidad (o la linea que se corrige). */
  origen?: string;
  destino?: string;
  viajes: Viaje[];
  /** Lo ultimo anotado, para mostrarlo en la pregunta siguiente. */
  anotado?: string;
  /** El camion se cambio desde CORREGIR: al elegirlo se vuelve al resumen. */
  corrigiendo?: boolean;
};

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
const filas = (xs: string[], por: number): string[][] => Array.from({ length: Math.ceil(xs.length / por) }, (_, i) => xs.slice(i * por, i * por + por));
const lineaCamion = (c?: string) => `Camión: ${c}`;
const tramo = (v: { origen?: string; destino?: string }) => `${v.origen} → ${v.destino}`;
const lineaViaje = (v: Viaje) => `${tramo(v)}: ${v.cantidad}`;
const mismo = (v: Viaje, s: { origen?: string; destino?: string }) => v.origen === s.origen && v.destino === s.destino;

export const totalViajes = (s: SesionViajes) => s.viajes.reduce((t, v) => t + v.cantidad, 0);
export const inicialViajes = (camiones: string[]): SesionViajes => ({ paso: "camion", camiones, viajes: [] });

export function preguntaViajes(s: SesionViajes): Pregunta | undefined {
  const pre = s.anotado ? `Anotado: ${s.anotado}. ` : "";
  switch (s.paso) {
    case "camion": return { texto: "¿Con qué camión hiciste los viajes? Tocá el interno.", botones: filas([...s.camiones, OTRO_CAMION], 3) };
    case "camion_otro": return { texto: "Escribí el interno del camión, por ejemplo VL-12.", botones: [] };
    case "origen": return { texto: `${pre}¿De dónde cargaste los viajes de ${s.camion}?`, botones: filas(ORIGENES, 2) };
    case "destino": return { texto: `¿Adónde llevaste lo de ${s.origen}?`, botones: filas(DESTINOS_DE[s.origen!] ?? [], 2) };
    case "cantidad": return { texto: `¿Cuántos viajes de ${s.origen} a ${s.destino}? Escribí solo el número.`, botones: [] };
    case "otro": return { texto: `${pre}¿Otro viaje?`, botones: [["SÍ", "NO"]] };
    case "resumen": {
      const lineas = s.viajes.map((v) => `• ${tramo(v)}: ${v.cantidad} viajes`).join("\n");
      return { texto: `${pre}Entendí esto (camión ${s.camion}):\n${lineas || "• Sin viajes"}\nTotal: ${totalViajes(s)} viajes\n¿Está bien?`, botones: [["SÍ", "CORREGIR"]] };
    }
    case "corregir": return { texto: "¿Qué línea querés cambiar? Las demás quedan como están.", botones: [[lineaCamion(s.camion)], ...filas(s.viajes.map(lineaViaje), 2), [VOLVER]] };
    case "corregir_cantidad": return { texto: `¿Cuántos viajes de ${s.origen} a ${s.destino}? Escribí el número (0 para sacar la línea).`, botones: [] };
    case "fin": return undefined;
  }
}

/** Avanza un paso. Una respuesta invalida deja el estado igual (el mismo objeto) y repite la pregunta. */
export function pasoViajes(s: SesionViajes, respuesta: string): { estado: SesionViajes; pregunta?: Pregunta } {
  const r = norm(respuesta);
  const entero = /^\d{1,4}$/.test(respuesta.trim()) ? Number(respuesta.trim()) : null;
  const ir = (cambios: Partial<SesionViajes>): SesionViajes => ({ ...s, anotado: undefined, ...cambios });
  const elegirCamion = (c: string) => ir({ camion: c, corrigiendo: false, paso: s.corrigiendo ? "resumen" : "origen" });
  let e = s;
  switch (s.paso) {
    case "camion": {
      if (r === norm(OTRO_CAMION)) { e = ir({ paso: "camion_otro" }); break; }
      const c = s.camiones.find((x) => norm(x) === r);
      if (c) e = elegirCamion(c);
      break;
    }
    case "camion_otro": {
      const m = /^([a-z]{1,4})[\s-]*(\d{1,4})$/i.exec(respuesta.trim());
      if (m) e = elegirCamion(`${m[1].toUpperCase()}-${m[2]}`);
      break;
    }
    case "origen": { const o = ORIGENES.find((x) => norm(x) === r); if (o) e = ir({ origen: o, paso: "destino" }); break; }
    case "destino": { const d = DESTINOS_DE[s.origen ?? ""]?.find((x) => norm(x) === r); if (d) e = ir({ destino: d, paso: "cantidad" }); break; }
    case "cantidad":
      if (entero && s.origen && s.destino) {
        const ya = s.viajes.find((v) => mismo(v, s));
        const viajes = ya ? s.viajes.map((v) => (v === ya ? { ...v, cantidad: v.cantidad + entero } : v)) : [...s.viajes, { origen: s.origen, destino: s.destino, cantidad: entero }];
        e = ir({ viajes, origen: undefined, destino: undefined, paso: "otro", anotado: `${entero} viajes de ${s.origen} a ${s.destino}${ya ? ` (en total ${ya.cantidad + entero})` : ""}` });
      }
      break;
    case "otro":
      if (r === "si") e = ir({ paso: "origen" });
      else if (r === "no") e = ir({ paso: "resumen" });
      break;
    case "resumen":
      if (r === "si") e = ir({ paso: "fin" });
      else if (r === "corregir") e = ir({ paso: "corregir" });
      break;
    case "corregir": {
      if (r === norm(VOLVER)) { e = ir({ paso: "resumen" }); break; }
      if (r === norm(lineaCamion(s.camion))) { e = ir({ paso: "camion", corrigiendo: true }); break; }
      const v = s.viajes.find((x) => norm(lineaViaje(x)) === r);
      if (v) e = ir({ origen: v.origen, destino: v.destino, paso: "corregir_cantidad" });
      break;
    }
    case "corregir_cantidad":
      if (entero !== null && s.destino) {
        const viajes = entero === 0 ? s.viajes.filter((v) => !mismo(v, s)) : s.viajes.map((v) => (mismo(v, s) ? { ...v, cantidad: entero } : v));
        e = ir({ viajes, origen: undefined, destino: undefined, paso: "resumen" });
      }
      break;
    case "fin": break;
  }
  return { estado: e, pregunta: preguntaViajes(e) };
}
