import { duracionHoras } from "./horas.ts";
import type { Evento, Motivo } from "./interprete.ts";
import type { Unidad } from "./tn.ts";

export type Paso =
  | "horas" | "planta" | "paro" | "motivo" | "equipo_parada" | "horario"
  | "prod_elegir" | "prod_cantidad" | "prod_unidad"
  | "desp_elegir" | "desp_cantidad" | "stock_elegir" | "stock_cantidad"
  | "combustible" | "rotura" | "rotura_equipo" | "rotura_estado" | "fin";
type Item = { material: string; cantidad: number; unidad?: Unidad };
export type SesionChecklist = {
  paso: Paso; nombre?: string; horas?: number; planta?: string; paro?: boolean; motivo?: Motivo; equipo?: string; desde?: string; hasta?: string;
  produccion: Item[]; despacho: Item[]; stock: Item[]; combustible?: number;
  rotura?: { equipo: string; estado?: "fuera_de_servicio" | "en_reparacion" };
  /** Materiales tildados en la pantalla de eleccion actual. */
  seleccion: string[];
  /** Materiales elegidos a los que todavia les falta la cantidad. */
  pendientes: string[];
  actual?: { material?: string; cantidad?: number };
  /** Lo ultimo que se anoto ("35 paladas de ripio 6/25"): se muestra en la pregunta siguiente para que quede claro. */
  anotado?: string;
};
export type Pregunta = { texto: string; botones: string[][] };

/** Lugar que agrupa las plantas (dueño, 15/12/2026: «Tecmaq ya no existe; es Ripiera»). */
export const LUGAR = "Ripiera";
export const PLANTAS = ["Dibacco PA07", "Dibacco PA04", "Lavado de arena"];
/** Equipos de cada planta para paradas y roturas: boton -> interno en la base. La zaranda va con su planta hasta que el dueño
 * diga si se separa. La trituradora la usan PA04 y PA07 (dueño, 16/12: se desvia la banda); los tornillos, solo del lavado. Los demas botones se guardan como texto. */
const EQUIPOS_DE: Record<string, Record<string, string>> = {
  "Dibacco PA07": { "Planta zaranda DB900": "PA07", Trituradora: "TRIT-PA04", Tolva: "Tolva", Cargadora: "Cargadora" },
  "Dibacco PA04": { "Planta zaranda DB600": "PA04", Trituradora: "TRIT-PA04", Tolva: "Tolva", Cargadora: "Cargadora" },
  "Lavado de arena": { "Tornillo 1 (110 m3)": "TORN-1", "Tornillo 2 (110 m3)": "TORN-2", "Tornillo 3 (180 m3)": "TORN-3", "Cinta de lavado": "Cinta de lavado" },
};
const equiposDe = (planta?: string) => Object.keys(EQUIPOS_DE[planta ?? ""] ?? {});
/** Interno del boton tocado en esa planta; lo escrito a mano queda tal cual. */
const internoDe = (planta: string | undefined, resp: string) => {
  const t = resp.trim();
  const k = equiposDe(planta).find((x) => norm(x) === norm(t));
  return k ? EQUIPOS_DE[planta!][k] : t;
};
export const MATERIALES = ["arena lavada", "arena comun", "ripio 6/25", "6.38", "estabilizado", "barro", "rechazo"];
/** Se despacha y se acopia, pero no se produce (dueño, 17/12): no se ofrece en Producción. */
export const SOLO_ACOPIO = ["6.38"];
const MOTIVOS: Record<string, Motivo> = {
  clima: "clima", rotura: "rotura", mantenimiento: "mantenimiento",
  "cambio de mallas": "cambio_mallas", "falta de personal": "falta_personal", otro: "otro",
};
const UNIDADES: Unidad[] = ["bateas", "paladas", "m3", "tn"];
const TILDE = "✔ ";

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
/** Numeros argentinos: "1.500" son mil quinientos (punto de miles), "1,5" es uno y medio, "1.500,5" mil quinientos y medio. */
const numero = (s: string): number | null => {
  const x = s.trim();
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(x)) return Number(x.replace(/\./g, "").replace(",", "."));
  return /^\d+([.,]\d+)?$/.test(x) ? Number(x.replace(",", ".")) : null;
};
const filas = (xs: string[], por = 2): string[][] =>
  Array.from({ length: Math.ceil(xs.length / por) }, (_, i) => xs.slice(i * por, i * por + por));

export function inicial(nombre?: string): SesionChecklist {
  return { paso: "horas", nombre, produccion: [], despacho: [], stock: [], seleccion: [], pendientes: [] };
}

/** Tipo de seccion que se carga por material: produccion, despacho (bateas) o stock (m3). */
const SECCIONES = {
  prod: { titulo: "Producción", elegir: "qué materiales se produjeron hoy", cantidad: (m?: string) => `¿Cuánto de ${m} se produjo? Escribí solo el número.` },
  desp: { titulo: "Despacho", elegir: "qué materiales se despacharon hoy (en bateas)", cantidad: (m?: string) => `¿Cuántas bateas de ${m} se despacharon? Escribí solo el número.` },
  stock: { titulo: "Stock al cierre", elegir: "de qué materiales querés informar el stock (en m3)", cantidad: (m?: string) => `¿Cuántos m3 quedan de ${m}? Escribí solo el número.` },
} as const;

export function preguntaDe(s: SesionChecklist): Pregunta | undefined {
  const pre = s.anotado ? `Anotado: ${s.anotado}. ` : "";
  const elegir = (k: keyof typeof SECCIONES): Pregunta => {
    const sel = s.seleccion ?? [];
    const lista = k === "prod" ? MATERIALES.filter((m) => !SOLO_ACOPIO.includes(m)) : MATERIALES;
    const botones = filas([...lista.map((m) => (sel.includes(m) ? TILDE + m : m)), "Listo"]);
    const elegidos = sel.length ? ` Elegidos hasta ahora: ${sel.join(", ")}.` : "";
    return {
      texto: `${pre}${SECCIONES[k].titulo}: tocá ${SECCIONES[k].elegir}. Volvé a tocar uno para sacarlo.${elegidos} Cuando termines tocá Listo (si no hubo nada, tocá Listo directo).`,
      botones,
    };
  };
  switch (s.paso) {
    case "horas": return { texto: `Bienvenido${s.nombre ? ` ${s.nombre}` : ""}. ¿De cuántas horas fue tu jornada de hoy? Tocá una opción o escribí el número.`, botones: [["10 horas", "12 horas", "14 horas"]] };
    case "planta": return { texto: `${pre}¿De qué planta de la ${LUGAR} es el parte?`, botones: filas(PLANTAS, 3) };
    case "paro": return { texto: "¿Paró la planta hoy?", botones: [["SÍ", "NO"]] };
    case "motivo": return { texto: "¿Por qué motivo?", botones: filas(["Clima", "Rotura", "Mantenimiento", "Cambio de mallas", "Falta de personal", "Otro"]) };
    case "equipo_parada": return { texto: "¿Qué equipo fue?", botones: filas([...equiposDe(s.planta), "Ninguno"]) };
    case "horario": return { texto: "¿Desde qué hora hasta qué hora? Escribilo así: 13:00 a 14:30", botones: [] };
    case "prod_elegir": return elegir("prod");
    case "prod_cantidad": return { texto: pre + SECCIONES.prod.cantidad(s.actual?.material), botones: [] };
    case "prod_unidad": return { texto: "¿En qué unidad?", botones: filas(UNIDADES.slice(), 2) };
    case "desp_elegir": return elegir("desp");
    case "desp_cantidad": return { texto: pre + SECCIONES.desp.cantidad(s.actual?.material), botones: [] };
    case "stock_elegir": return elegir("stock");
    case "stock_cantidad": return { texto: pre + SECCIONES.stock.cantidad(s.actual?.material), botones: [] };
    case "combustible": return { texto: `${pre}¿Cuántos litros de combustible se cargaron?`, botones: [["Omitir"]] };
    case "rotura": return { texto: "¿Hay algún equipo roto o fuera de servicio?", botones: [["SÍ", "NO"]] };
    case "rotura_equipo": return { texto: "¿Qué equipo?", botones: filas(equiposDe(s.planta)) };
    case "rotura_estado": return { texto: "¿En qué estado está?", botones: [["Fuera de servicio", "En reparación"]] };
    case "fin": return undefined;
  }
}

/** Avanza un paso. Una respuesta invalida deja el estado igual y repite la pregunta. */
export function siguientePaso(s: SesionChecklist, respuesta: string): { estado: SesionChecklist; pregunta?: Pregunta } {
  const r = norm(respuesta);
  const ir = (cambios: Partial<SesionChecklist>): SesionChecklist => ({ ...s, seleccion: s.seleccion ?? [], pendientes: s.pendientes ?? [], anotado: undefined, ...cambios });
  const mat = MATERIALES.find((m) => norm(m) === norm(respuesta.replace(/^✔\s*/, "")));
  const n = numero(respuesta);
  const sel = s.seleccion ?? [];
  const pend = s.pendientes ?? [];

  /** Termina la eleccion: arranca con la cantidad del primero, o salta a la siguiente seccion si no se eligio nada. */
  const empezar = (cantidad: Paso, siguiente: Paso): SesionChecklist =>
    sel.length ? ir({ actual: { material: sel[0] }, pendientes: sel.slice(1), seleccion: [], paso: cantidad }) : ir({ seleccion: [], paso: siguiente });
  /** Despues de anotar un material: sigue con el proximo elegido, o con la siguiente seccion. */
  const tras = (cambios: Partial<SesionChecklist>, cantidad: Paso, siguiente: Paso): SesionChecklist =>
    pend.length ? ir({ ...cambios, actual: { material: pend[0] }, pendientes: pend.slice(1), paso: cantidad }) : ir({ ...cambios, actual: undefined, paso: siguiente });
  const alternar = (): SesionChecklist => ir({ seleccion: sel.includes(mat!) ? sel.filter((x) => x !== mat) : [...sel, mat!] });

  let e: SesionChecklist = s;
  switch (s.paso) {
    case "horas": {
      const m = /^\s*(\d{1,2})\s*(horas|hs|h)?\s*$/i.exec(respuesta);
      if (m && Number(m[1]) >= 1 && Number(m[1]) <= 24) e = ir({ horas: Number(m[1]), paso: "planta" });
      break;
    }
    case "planta": { const p = PLANTAS.find((x) => norm(x) === r); if (p) e = ir({ planta: p, paso: "paro" }); break; }
    case "paro":
      if (r === "si") e = ir({ paro: true, paso: "motivo" });
      else if (r === "no") e = ir({ paro: false, paso: "prod_elegir" });
      break;
    case "motivo": if (MOTIVOS[r]) e = ir({ motivo: MOTIVOS[r], paso: "equipo_parada" }); break;
    case "equipo_parada": if (r) e = ir({ equipo: r === "ninguno" ? undefined : internoDe(s.planta, respuesta), paso: "horario" }); break;
    case "horario": {
      const m = /(\d{1,2}:\d{2})\D+(\d{1,2}:\d{2})/.exec(respuesta);
      if (m) {
        try { if (duracionHoras(m[1], m[2]) > 0) e = ir({ desde: m[1], hasta: m[2], paso: "prod_elegir" }); } catch { /* hora invalida: repite */ }
      }
      break;
    }
    case "prod_elegir":
      if (r === "listo") e = empezar("prod_cantidad", "desp_elegir");
      else if (mat && !SOLO_ACOPIO.includes(mat)) e = alternar();
      break;
    case "prod_cantidad": if (n !== null) e = ir({ actual: { ...s.actual, cantidad: n }, paso: "prod_unidad" }); break;
    case "prod_unidad": {
      const u = UNIDADES.find((x) => x === r);
      if (u && s.actual?.material && s.actual.cantidad !== undefined) {
        e = tras({ produccion: [...s.produccion, { material: s.actual.material, cantidad: s.actual.cantidad, unidad: u }], anotado: `${s.actual.cantidad} ${u} de ${s.actual.material}` }, "prod_cantidad", "desp_elegir");
      }
      break;
    }
    case "desp_elegir":
      if (r === "listo") e = empezar("desp_cantidad", "stock_elegir");
      else if (mat) e = alternar();
      break;
    case "desp_cantidad":
      if (n !== null && s.actual?.material) e = tras({ despacho: [...s.despacho, { material: s.actual.material, cantidad: n }], anotado: `${n} bateas de ${s.actual.material}` }, "desp_cantidad", "stock_elegir");
      break;
    case "stock_elegir":
      if (r === "listo") e = empezar("stock_cantidad", "combustible");
      else if (mat) e = alternar();
      break;
    case "stock_cantidad":
      if (n !== null && s.actual?.material) e = tras({ stock: [...s.stock, { material: s.actual.material, cantidad: n }], anotado: `${n} m3 de ${s.actual.material}` }, "stock_cantidad", "combustible");
      break;
    case "combustible":
      if (r === "omitir") e = ir({ paso: "rotura" });
      else if (n !== null) e = ir({ combustible: n, paso: "rotura" });
      break;
    case "rotura":
      if (r === "si") e = ir({ paso: "rotura_equipo" });
      else if (r === "no") e = ir({ paso: "fin" });
      break;
    case "rotura_equipo": if (r) e = ir({ rotura: { equipo: internoDe(s.planta, respuesta) }, paso: "rotura_estado" }); break;
    case "rotura_estado":
      if (r === "fuera de servicio" || r === "en reparacion") {
        e = ir({ rotura: { equipo: s.rotura?.equipo ?? "", estado: r === "fuera de servicio" ? "fuera_de_servicio" : "en_reparacion" }, paso: "fin" });
      }
      break;
    case "fin": break;
  }
  return { estado: e, pregunta: preguntaDe(e) };
}

export function aEventos(s: SesionChecklist): Evento[] {
  const ev: Evento[] = [];
  if (s.paro && s.motivo) ev.push({ tipo: "parada", motivo: s.motivo, equipo: s.equipo, desde: s.desde, hasta: s.hasta });
  for (const p of s.produccion) ev.push({ tipo: "produccion", material: p.material, cantidad: p.cantidad, unidad: p.unidad as Unidad });
  for (const d of s.despacho) ev.push({ tipo: "despacho", material: d.material, cantidad: d.cantidad });
  for (const t of s.stock) ev.push({ tipo: "stock", material: t.material, cantidad: t.cantidad });
  if (s.combustible !== undefined) ev.push({ tipo: "combustible", litros: s.combustible });
  if (s.rotura?.estado) ev.push({ tipo: "rotura", equipo: s.rotura.equipo, estado: s.rotura.estado });
  return ev;
}
