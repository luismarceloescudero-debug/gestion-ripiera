// Equipos en una sola lista: grupos por prefijo, «interno + dominio», combustible y checklist (spec docs/specs/equipos-una-lista.md).
import { clase, type Conjunto, type EquipoConjunto, type VistaConjuntos } from "./conjuntos";

export type EquipoLista = Omit<EquipoConjunto, "ejes" | "capacidad" | "estadoDesde" | "nota"> & {
  ejes?: number | null; capacidad?: string | null; estadoDesde?: string | null; nota?: string | null;
  ubicacion: string | null; tipo?: string; marca?: string | null; modelo?: string | null;
};
export type FiltroLista = "todos" | "San Juan" | "Mendoza" | "conjuntos" | "operativos" | "problemas";
export type Seccion = { grupo: string; titulo: string; conjuntos: Conjunto[]; equipos: EquipoLista[] };

/** Equipos que cambiaron de funcion: MX-63 y MX-89 son los regadores de agua (dueño, 17/12). Para cambiar uno, editar esta tabla. */
export const FUNCION_ACTUAL: Record<string, string> = { "MX-63": "AG", "MX-89": "AG" };

/** Orden de la lista y nombre de cada grupo. */
export const GRUPOS: [string, string][] = [
  ["TR+BA", "Tractor + batea"], ["TR+ST", "Tractor + semi tanque"], ["TR+TO", "Tractor + tolva"],
  ["TR", "Tractores sueltos"], ["BA", "Bateas sueltas"], ["ST", "Semi tanques sueltos"], ["TO", "Tolvas sueltas"],
  ["CF", "Camionetas (CF)"], ["EX", "Excavadoras (EX)"], ["GE", "Grupos electrógenos (GE)"], ["VL", "Volcadores (VL)"],
  ["MX", "Mixers (MX)"], ["TP", "Topadoras (TP)"], ["CH", "Chatas (CH)"], ["CM", "Camiones (CM)"], ["AG", "Agua (regadores)"], ["OTROS", "Otros"],
];
const CONOCIDOS = new Set(GRUPOS.map(([g]) => g));

export function grupoDe(interno: string): string {
  const i = interno.toUpperCase();
  if (FUNCION_ACTUAL[i]) return FUNCION_ACTUAL[i];
  const p = i.split("-")[0];
  return CONOCIDOS.has(p) && p !== "AG" && p !== "OTROS" ? p : "OTROS";
}

/** «MX-63 OXZ911»; sin dominio, solo «CF-27». */
export const etiquetaEquipo = (interno: string, dominio: string | null | undefined) => (dominio?.trim() ? `${interno} ${dominio.trim()}` : interno);

export function armarLista(equipos: EquipoLista[], vista: VistaConjuntos, filtro: FiltroLista): Seccion[] {
  const ubic = new Map(equipos.map((e) => [e.id, e.ubicacion]));
  const enConjunto = new Set(vista.conjuntos.flatMap((c) => [c.tractor.id, c.acoplado.id]));
  const pasaEquipo = (e: EquipoLista) =>
    filtro === "operativos" ? e.estado === "operativo" : filtro === "problemas" ? e.estado !== "operativo"
      : filtro === "San Juan" || filtro === "Mendoza" ? e.ubicacion === filtro : true;
  const pasaConjunto = (c: Conjunto) =>
    filtro === "operativos" ? c.completo : filtro === "problemas" ? !c.completo
      : filtro === "San Juan" || filtro === "Mendoza" ? ubic.get(c.tractor.id) === filtro : true;
  const claseGrupo = (g: string) => g === "TR" || g === "BA" || g === "ST" || g === "TO" || g.startsWith("TR+");
  return GRUPOS.map(([grupo, titulo]) => ({
    grupo, titulo,
    conjuntos: vista.conjuntos.filter((c) => `TR+${c.acoplado.interno.slice(0, 2).toUpperCase()}` === grupo && pasaConjunto(c)),
    equipos: equipos.filter((e) => grupoDe(e.interno) === grupo && !enConjunto.has(e.id) && pasaEquipo(e)),
  })).filter((s) => (s.conjuntos.length > 0 || s.equipos.length > 0) && (filtro !== "conjuntos" || claseGrupo(s.grupo)))
    .map((s) => ({ ...s, equipos: s.equipos.sort((a, b) => a.interno.localeCompare(b.interno)) }));
}

// Se usa clase() para que TO, BA y ST sean acoplados en un solo lugar.
export const esAcoplado = (interno: string) => clase(interno) === "acoplado";

type Registro = { equipo_id: string; fecha: string; tipo: string; cantidad: number | null; creada_en?: string };
export type Combustible = { ultima: { litros: number; fecha: string }; litros30: number };

/** Ultima carga de combustible y litros de los ultimos 30 dias, por equipo (de registros_equipo). */
export function combustiblePorEquipo(registros: Registro[], hoy: string): Record<string, Combustible> {
  const limite = new Date(Date.parse(`${hoy}T12:00:00Z`) - 30 * 86400000).toISOString().slice(0, 10);
  const salida: Record<string, Combustible> = {};
  for (const r of [...registros].filter((x) => x.tipo === "combustible" && x.cantidad !== null).sort((a, b) => a.fecha.localeCompare(b.fecha))) {
    const s = salida[r.equipo_id] ?? { ultima: { litros: 0, fecha: "" }, litros30: 0 };
    s.ultima = { litros: Number(r.cantidad), fecha: r.fecha };
    if (r.fecha >= limite && r.fecha <= hoy) s.litros30 += Number(r.cantidad);
    salida[r.equipo_id] = s;
  }
  return salida;
}

export const ITEMS_CHECKLIST = ["aceite", "agua", "luces", "frenos", "neumáticos", "fugas"] as const;
/** Clave «dia|equipo» → puntos tildados. Solo se guarda el dia de hoy. */
export type Checklist = Record<string, string[]>;

export function leerChecklist(json: string | null): Checklist {
  try {
    const o = JSON.parse(json ?? "{}");
    if (!o || typeof o !== "object" || Array.isArray(o)) return {};
    return Object.fromEntries(Object.entries(o).filter(([, v]) => Array.isArray(v)).map(([k, v]) => [k, (v as unknown[]).filter((x): x is string => typeof x === "string")]));
  } catch { return {}; }
}
export const itemsTildados = (c: Checklist, equipoId: string, dia: string) => c[`${dia}|${equipoId}`] ?? [];

export function alternarItem(c: Checklist, equipoId: string, dia: string, item: string): Checklist {
  const hoy = Object.fromEntries(Object.entries(c).filter(([k]) => k.startsWith(`${dia}|`)));
  const actual = itemsTildados(hoy, equipoId, dia);
  return { ...hoy, [`${dia}|${equipoId}`]: actual.includes(item) ? actual.filter((x) => x !== item) : [...actual, item] };
}
