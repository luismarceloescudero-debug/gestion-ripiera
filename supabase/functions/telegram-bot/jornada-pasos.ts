import type { Db } from "../../../tools/db.ts";
import type { Evento } from "../../../core/interprete.ts";
import { PLANTAS, aEventos, inicial, preguntaDe, siguientePaso, type SesionChecklist } from "../../../core/checklist.ts";
import { parsearNumero } from "../../../core/flota.ts";
import { duracionHoras } from "../../../core/horas.ts";
import { guardarEventos } from "./guardar.ts";
import { textoDeFecha } from "./requerimiento.ts";

// ---------- el parte del dia: /jornada (checklist) o texto libre, hasta confirmar y guardar ----------
// Misma forma que /flota y /editar: abrir y paso devuelven que guardar en la libreta y que contestar.

type Marco = { fecha: string };
/** Lo que se esta por confirmar: CORREGIR lo conserva entero y cambia una sola linea. */
type Resumen = { planta: string; eventos: Evento[]; horas?: number; texto?: string };
export type EstadoJornada = Marco & (
  | { modo: "checklist"; sesion: SesionChecklist }
  | { modo: "planta"; eventos: Evento[]; faltan: string[]; texto?: string }
  | { modo: "completar"; planta: string; eventos: Evento[]; faltan: string[]; texto?: string }
  | ({ modo: "confirmar" } & Resumen)
  | ({ modo: "corregir" } & Resumen)
  | ({ modo: "corregir_linea"; indice: number } & Resumen)
);
export type MensajeJornada = { texto: string; botones?: string[][] };
/** guardar = paso nuevo para la libreta; cerrar = termina la conversacion; ninguno = la libreta queda igual. */
export type SalidaJornada = { guardar?: EstadoJornada; cerrar?: boolean; mensajes: MensajeJornada[] };
type Ctx = { personaId: string; hoy: string };

export const SALIR = " (Con /cancelar salís.)";
export const SI_CORREGIR = [["SÍ", "CORREGIR"]];
const HORA = /^([01]?\d|2[0-3]):[0-5]\d$/;
const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
export const diaSiguiente = (fecha: string) => new Date(Date.parse(`${fecha}T12:00:00Z`) + 86400000).toISOString().slice(0, 10);

export function describir(e: Evento): string {
  switch (e.tipo) {
    case "produccion": return `• Producción: ${e.material}, ${e.cantidad} ${e.unidad}`;
    case "despacho": return `• Despacho: ${e.material}, ${e.cantidad} bateas`;
    case "stock": return `• Stock: ${e.material}, ${e.cantidad} m3`;
    case "parada": return `• Parada por ${e.motivo.replace("_", " ")}${e.equipo ? ` (${e.equipo})` : ""}: ${e.desde ?? "?"} a ${e.hasta ?? "?"}`;
    case "rotura": return `• Equipo ${e.equipo}: ${e.estado.replace(/_/g, " ")}`;
    case "combustible": return `• Combustible: ${e.litros} litros${e.equipo ? ` (${e.equipo})` : ""}`;
    case "requerimiento": {
      const quien = e.planta ? ` de ${e.planta}` : "";
      const para = e.fecha ? ` para el ${e.fecha}` : " para mañana";
      if (e.m3Hormigon !== undefined) return `• Requerimiento${quien}${para}: ${e.m3Hormigon} m3 de hormigón`;
      return e.concepto === "en_planta" ? `• Tiene en planta${quien}: ${e.viajes} viajes de ${e.material}` : `• Requerimiento${quien}${para}: ${e.viajes} viajes de ${e.material}`;
    }
  }
}
const resumen = (planta: string, fecha: string, eventos: Evento[], horas?: number) =>
  `Entendí esto (${planta ? `planta ${planta}, ` : "informe de plantas de hormigón, "}día ${fecha}${horas ? `, jornada de ${horas} h` : ""}):\n${eventos.map(describir).join("\n")}\n¿Está bien?`;

const BORRAR = "Borrar línea";
const VOLVER_RESUMEN = "Volver al resumen";
const ESTADOS: Record<string, Extract<Evento, { tipo: "rotura" }>["estado"]> = { "fuera de servicio": "fuera_de_servicio", "en reparacion": "en_reparacion", operativo: "operativo" };

/** Vuelve al resumen con SÍ / CORREGIR (si se borraron todas las lineas, no queda nada que guardar). */
function aConfirmar(s: Marco & Resumen): SalidaJornada {
  if (s.eventos.length === 0) return { cerrar: true, mensajes: [{ texto: "No quedó ningún dato, así que no guardé nada." }] };
  const c: EstadoJornada = { modo: "confirmar", planta: s.planta, eventos: s.eventos, fecha: s.fecha, horas: s.horas, texto: s.texto };
  return { guardar: c, mensajes: [{ texto: resumen(s.planta, s.fecha, s.eventos, s.horas), botones: SI_CORREGIR }] };
}

/** CORREGIR: las lineas numeradas, un boton por linea. */
function elegirLinea(s: Marco & Resumen): SalidaJornada {
  const lineas = s.eventos.map((e, i) => `${i + 1}. ${describir(e).slice(2)}`).join("\n");
  const nums = s.eventos.map((_, i) => String(i + 1));
  const botones = [...Array.from({ length: Math.ceil(nums.length / 4) }, (_, i) => nums.slice(i * 4, i * 4 + 4)), [VOLVER_RESUMEN]];
  const c: EstadoJornada = { modo: "corregir", planta: s.planta, eventos: s.eventos, fecha: s.fecha, horas: s.horas, texto: s.texto };
  return { guardar: c, mensajes: [{ texto: `¿Qué línea querés cambiar? Las demás quedan como están.\n${lineas}`, botones }] };
}

/** Que se le pide a la persona para cambiar esa linea (siempre en la misma unidad de la linea). */
function pedirLinea(e: Evento): MensajeJornada {
  const pie = [BORRAR, VOLVER_RESUMEN];
  switch (e.tipo) {
    case "produccion": return { texto: `Escribí la cantidad nueva de ${e.material} (en ${e.unidad}).`, botones: [pie] };
    case "despacho": return { texto: `Escribí la cantidad nueva de ${e.material} (en bateas).`, botones: [pie] };
    case "stock": return { texto: `Escribí el stock nuevo de ${e.material} (en m3).`, botones: [pie] };
    case "combustible": return { texto: "Escribí los litros nuevos.", botones: [pie] };
    case "parada": return { texto: "Escribí el horario nuevo así: 13:00 a 14:30", botones: [pie] };
    case "rotura": return { texto: `¿En qué estado está ${e.equipo}?`, botones: [["Fuera de servicio", "En reparación"], ["Operativo"], pie] };
    case "requerimiento": return { texto: e.m3Hormigon !== undefined ? "Escribí los m3 de hormigón nuevos." : "Escribí la cantidad nueva de viajes.", botones: [pie] };
  }
}

/** La linea con el dato nuevo, o null si no se entiende. */
function cambiarLinea(e: Evento, texto: string): Evento | null {
  const n = parsearNumero(texto);
  switch (e.tipo) {
    case "produccion": case "despacho": case "stock": return n === null ? null : { ...e, cantidad: n };
    case "combustible": return n === null ? null : { ...e, litros: n };
    case "requerimiento": return n === null ? null : e.m3Hormigon !== undefined ? { ...e, m3Hormigon: n } : { ...e, viajes: n };
    case "rotura": { const est = ESTADOS[norm(texto)]; return est ? { ...e, estado: est } : null; }
    case "parada": {
      const m = /(\d{1,2}:\d{2})\D+(\d{1,2}:\d{2})/.exec(texto);
      if (!m || !HORA.test(m[1]) || !HORA.test(m[2])) return null;
      try { return duracionHoras(m[1], m[2]) > 0 ? { ...e, desde: m[1].padStart(5, "0"), hasta: m[2].padStart(5, "0") } : null; } catch { return null; }
    }
  }
}

/** /jornada: arranca el checklist. */
export function abrirJornada(nombre: string | undefined, fecha: string): SalidaJornada {
  const s = inicial(nombre);
  const p = preguntaDe(s)!;
  return { guardar: { modo: "checklist", sesion: s, fecha }, mensajes: [{ texto: p.texto + SALIR, botones: p.botones }] };
}

/** Texto libre ya interpretado: si es todo de plantas de hormigon se confirma directo; si no, se pregunta la planta. */
export function desdeTextoLibre(eventos: Evento[], faltan: string[], fecha: string, texto: string): SalidaJornada {
  if (eventos.every((e) => e.tipo === "requerimiento")) {
    return { guardar: { modo: "confirmar", planta: "", eventos, fecha, texto }, mensajes: [{ texto: resumen("", fecha, eventos), botones: SI_CORREGIR }] };
  }
  return { guardar: { modo: "planta", eventos, faltan, fecha, texto }, mensajes: [{ texto: "¿De qué planta es?" + SALIR, botones: [PLANTAS] }] };
}

function siguienteFalta(s: Extract<EstadoJornada, { modo: "completar" }>): SalidaJornada {
  if (s.faltan.length > 0) return { guardar: s, mensajes: [{ texto: `Me falta un dato: ¿a qué hora (${s.faltan[0]})? Escribila así: 14:30` + SALIR }] };
  return {
    guardar: { modo: "confirmar", planta: s.planta, eventos: s.eventos, fecha: s.fecha, texto: s.texto },
    mensajes: [{ texto: resumen(s.planta, s.fecha, s.eventos), botones: SI_CORREGIR }],
  };
}

/** Una respuesta de la persona dentro del parte del dia. Solo toca la base al confirmar con SÍ. */
export async function pasoJornada(db: Db, s: EstadoJornada, texto: string, ctx: Ctx): Promise<SalidaJornada> {
  const r = norm(texto);
  switch (s.modo) {
    case "checklist": {
      const { estado, pregunta } = siguientePaso(s.sesion, texto);
      if (estado.paso === "fin") {
        const eventos = aEventos(estado);
        if (eventos.length === 0) return { cerrar: true, mensajes: [{ texto: "No cargaste ningún dato, así que no guardé nada." }] };
        return {
          guardar: { modo: "confirmar", planta: estado.planta ?? PLANTAS[0], eventos, fecha: s.fecha, horas: estado.horas },
          mensajes: [{ texto: resumen(estado.planta ?? "", s.fecha, eventos, estado.horas), botones: SI_CORREGIR }],
        };
      }
      const mensajes = pregunta ? [{ texto: estado === s.sesion ? `No entendí esa respuesta. ${pregunta.texto}` : pregunta.texto, botones: pregunta.botones }] : [];
      return { guardar: { modo: "checklist", sesion: estado, fecha: s.fecha }, mensajes };
    }
    case "corregir": {
      if (r === norm(VOLVER_RESUMEN)) return aConfirmar(s);
      const i = Number(r) - 1;
      if (!/^\d+$/.test(r) || !s.eventos[i]) return { mensajes: elegirLinea(s).mensajes.map((m) => ({ ...m, texto: `No entendí esa opción. ${m.texto}` })) };
      const m = pedirLinea(s.eventos[i]);
      return { guardar: { ...s, modo: "corregir_linea", indice: i }, mensajes: [{ ...m, texto: m.texto + SALIR }] };
    }
    case "corregir_linea": {
      const { modo: _m, indice, ...resto } = s;
      if (r === norm(VOLVER_RESUMEN)) return aConfirmar(resto);
      if (r === norm(BORRAR)) return aConfirmar({ ...resto, eventos: s.eventos.filter((_, i) => i !== indice) });
      const nueva = cambiarLinea(s.eventos[indice], texto);
      if (!nueva) { const m = pedirLinea(s.eventos[indice]); return { mensajes: [{ ...m, texto: `No entendí el dato. ${m.texto}` }] }; }
      return aConfirmar({ ...resto, eventos: s.eventos.map((e, i) => (i === indice ? nueva : e)) });
    }
    case "planta": {
      const planta = PLANTAS.find((p) => norm(p) === r);
      if (!planta) return { mensajes: [{ texto: "¿De qué planta es? Tocá una opción." + SALIR, botones: [PLANTAS] }] };
      return siguienteFalta({ ...s, modo: "completar", planta });
    }
    case "completar": {
      const dato = s.faltan[0];
      if (!HORA.test(texto.trim())) return { mensajes: [{ texto: `No entendí la hora. Escribila así: 14:30 (me falta ${dato}).` + SALIR }] };
      const hora = texto.trim().padStart(5, "0");
      const eventos = s.eventos.map((e) => ({ ...e }));
      const p = eventos.find((e) => e.tipo === "parada" && !e[dato as "desde" | "hasta"]);
      if (p && p.tipo === "parada") p[dato as "desde" | "hasta"] = hora;
      return siguienteFalta({ ...s, eventos, faltan: s.faltan.slice(1) });
    }
    case "confirmar": {
      if (r === "corregir") return elegirLinea(s);
      if (r !== "si") return { mensajes: [{ texto: "Tocá SÍ para guardar o CORREGIR para cambiar una línea.", botones: SI_CORREGIR }] };
      const { guardados, omitidos } = await guardarEventos(db, { personaId: ctx.personaId, planta: s.planta, fecha: s.fecha, eventos: s.eventos, horasJornada: s.horas, texto: s.texto, hoy: ctx.hoy });
      // Si hubo requerimientos, se responde con lo que quedo para cada fecha (viajes por material o el aviso de recetas vacias).
      const fechas = [...new Set(s.eventos.flatMap((e) => (e.tipo === "requerimiento" ? [e.fecha ?? diaSiguiente(s.fecha)] : [])))].filter((f) => f >= s.fecha).sort();
      const calculo = guardados > 0 ? await Promise.all(fechas.map((f) => textoDeFecha(db, f, ctx.hoy))) : [];
      return {
        cerrar: true,
        mensajes: [{ texto: `Guardado: ${guardados} dato(s).${omitidos.length ? `\nNo pude guardar:\n${omitidos.map((o) => `• ${o}`).join("\n")}` : ""}${calculo.length ? `\n\n${calculo.join("\n\n")}` : ""}` }],
      };
    }
  }
}
