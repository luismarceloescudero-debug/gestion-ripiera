// Pantallas de la pagina del chofer como una maquina de estados pura: sin DOM, sin red, sin reloj propio.
import { grupoDe } from "../../core/grupos";
import { nuevoHecho, plantillaDeEquipo, tipoDeEquipo, validar, type Hecho, type Punto } from "../../core/checklist-equipo";
import type { EquipoInfo, Inicio } from "./api";

export type Pantalla = "cargando" | "invalido" | "sinsenal" | "equipos" | "lectura" | "puntos" | "falla" | "enviado" | "noesta";
export type Estado = {
  pantalla: Pantalla; persona: string; equipos: EquipoInfo[]; puntos: Punto[]; ultimoEquipoId?: string;
  equipo?: EquipoInfo; lectura: string; avisos: string[]; errores: string[];
  plantilla: Punto[]; hecho?: Hecho; punto?: string; sinContestar: string[];
  hechos: string[]; soloAcoplados: boolean; pendiente: boolean;
};
export type Ctx = { id: () => string; ahora: () => Date };
export type Accion =
  | { t: "inicio"; datos: Inicio } | { t: "invalido" } | { t: "sinSenal" }
  | { t: "elegir"; v: string } | { t: "noEsta" } | { t: "volver" }
  | { t: "escribir"; v: string } | { t: "siguiente" } | { t: "confirmar" }
  | { t: "tocar"; v: string } | { t: "grave"; v: "si" | "no" } | { t: "nota"; v: string } | { t: "foto"; v: string }
  | { t: "quitarFalla" } | { t: "listo" } | { t: "enviar" }
  | { t: "enviado"; pendiente: boolean } | { t: "otroEquipo" } | { t: "acoplado" };

export const inicial: Estado = {
  pantalla: "cargando", persona: "", equipos: [], puntos: [], lectura: "", avisos: [], errores: [],
  plantilla: [], sinContestar: [], hechos: [], soloAcoplados: false, pendiente: false,
};

export function leerEnlace(search: string): { codigo?: string; demo: boolean } {
  const p = new URLSearchParams(search);
  return { codigo: p.get("c")?.trim() || undefined, demo: p.get("demo") === "1" };
}

export const operativo = (e: EquipoInfo) => e.estado === "operativo";
export const esTractor = (e?: EquipoInfo) => !!e && grupoDe(e.interno) === "TR";
export const esAcoplado = (e: EquipoInfo) => tipoDeEquipo(e.interno) === "acoplado";
/** Camiones llevan km; el resto, horometro. Los acoplados no tienen: no se pide. */
export const unidadDe = (e: EquipoInfo): "km" | "horometro" | undefined => {
  const t = tipoDeEquipo(e.interno);
  return t === "acoplado" ? undefined : t === "camion" ? "km" : "horometro";
};

const fechaLocal = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const turnoDe = (d: Date) => (d.getHours() >= 6 && d.getHours() < 18 ? "dia" : "noche");

function empezar(e: Estado, ctx: Ctx, forzar: boolean): Estado {
  const eq = e.equipo!, unidad = unidadDe(eq), texto = e.lectura.trim().replace(",", ".");
  const numero = texto === "" || !unidad ? undefined : Number(texto);
  if (numero !== undefined && (!Number.isFinite(numero) || numero < 0)) return { ...e, errores: ["Escribí solo el número"], avisos: [] };
  const ahora = ctx.ahora();
  const plantilla = plantillaDeEquipo(eq.interno, e.puntos);
  const hecho = nuevoHecho({
    id: ctx.id(), equipoId: eq.id, fecha: fechaLocal(ahora), turno: turnoDe(ahora), hora: ahora.toISOString(),
    ...(numero === undefined ? {} : unidad === "km" ? { km: numero } : { horometro: numero }),
  }, plantilla);
  const { avisos } = validar(hecho, plantilla, eq.ultima);
  if (avisos.length && !forzar) return { ...e, avisos, errores: [] };
  return { ...e, pantalla: "puntos", plantilla, hecho, avisos: [], errores: [], sinContestar: [] };
}

const cambiar = (e: Estado, punto: string, f: (r: Hecho["respuestas"][number]) => Hecho["respuestas"][number]): Estado =>
  ({ ...e, hecho: { ...e.hecho!, respuestas: e.hecho!.respuestas.map((r) => (r.punto === punto ? f(r) : r)) } });

export function reducir(e: Estado, a: Accion, ctx: Ctx): Estado {
  switch (a.t) {
    case "inicio": return { ...inicial, pantalla: "equipos", persona: a.datos.persona.nombre, equipos: a.datos.equipos, puntos: a.datos.puntos, ultimoEquipoId: a.datos.ultimoEquipoId };
    case "invalido": return { ...inicial, pantalla: "invalido" };
    case "sinSenal": return { ...inicial, pantalla: "sinsenal" };
    case "noEsta": return { ...e, pantalla: "noesta" };
    case "volver": return { ...e, pantalla: "equipos", errores: [], avisos: [] };
    case "elegir": {
      const eq = e.equipos.find((x) => x.id === a.v);
      if (!eq || !operativo(eq)) return e;
      const con = { ...e, equipo: eq, lectura: "", avisos: [], errores: [] };
      return unidadDe(eq) ? { ...con, pantalla: "lectura" } : empezar(con, ctx, true);
    }
    case "escribir": return { ...e, lectura: a.v, avisos: [], errores: [] };
    case "siguiente": return empezar(e, ctx, false);
    case "confirmar": return empezar(e, ctx, true);
    case "tocar": {
      if (!e.hecho) return e;
      const ya = e.hecho.respuestas.find((r) => r.punto === a.v);
      if (!ya) return e;
      const nuevo = ya.estado === "falla" ? e : cambiar(e, a.v, (r) => ({ ...r, estado: "falla", grave: false }));
      return { ...nuevo, pantalla: "falla", punto: a.v, errores: [], sinContestar: ya.estado === "falla" || e.sinContestar.includes(a.v) ? e.sinContestar : [...e.sinContestar, a.v] };
    }
    case "grave": return { ...cambiar(e, e.punto!, (r) => ({ ...r, grave: a.v === "no" })), sinContestar: e.sinContestar.filter((p) => p !== e.punto), errores: [] };
    case "nota": return { ...cambiar(e, e.punto!, (r) => ({ ...r, nota: a.v })), errores: [] };
    case "foto": return { ...cambiar(e, e.punto!, (r) => ({ ...r, foto: a.v })), errores: [] };
    case "quitarFalla":
      return { ...cambiar(e, e.punto!, ({ punto }) => ({ punto, estado: "bien", grave: false })), pantalla: "puntos", punto: undefined, sinContestar: e.sinContestar.filter((p) => p !== e.punto), errores: [] };
    case "listo": {
      const r = e.hecho!.respuestas.find((x) => x.punto === e.punto)!;
      const errores: string[] = [];
      if (e.sinContestar.includes(r.punto)) errores.push("Contestá si se puede trabajar igual");
      if (!r.nota?.trim() && !r.foto) errores.push("Escribí una nota o sacá una foto");
      return errores.length ? { ...e, errores } : { ...e, pantalla: "puntos", punto: undefined, errores: [] };
    }
    case "enviar": {
      const { errores } = validar(e.hecho!, e.plantilla);
      if (errores.length || e.sinContestar.length) return { ...e, errores: errores.length ? errores : ["Contestá si se puede trabajar igual"] };
      return { ...e, pantalla: "enviado", errores: [], pendiente: false, hechos: [...e.hechos, e.equipo!.id] };
    }
    case "enviado": return { ...e, pendiente: a.pendiente };
    case "otroEquipo": return { ...e, pantalla: "equipos", soloAcoplados: false, equipo: undefined, hecho: undefined, punto: undefined };
    case "acoplado": return { ...e, pantalla: "equipos", soloAcoplados: true, equipo: undefined, hecho: undefined, punto: undefined };
  }
}
