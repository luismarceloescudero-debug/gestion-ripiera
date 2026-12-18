// Equipos en una sola lista: grupos por prefijo, «interno + dominio», combustible y checklist (spec docs/specs/equipos-una-lista.md).
import { clase, type Conjunto, type EquipoConjunto, type EstadoEquipo, type VistaConjuntos } from "./conjuntos";

export type EquipoLista = Omit<EquipoConjunto, "ejes" | "capacidad" | "estadoDesde" | "nota"> & {
  ejes?: number | null; capacidad?: string | null; estadoDesde?: string | null; nota?: string | null;
  ubicacion: string | null; tipo?: string; marca?: string | null; modelo?: string | null;
};
export type Filtros = { ubicacion: "todas" | "San Juan" | "Mendoza"; familia: string; estado: "todos" | EstadoEquipo };
export const SIN_FILTROS: Filtros = { ubicacion: "todas", familia: "todas", estado: "todos" };
export type Seccion = { grupo: string; titulo: string; conjuntos: Conjunto[]; equipos: EquipoLista[] };

/** Equipos que cambiaron de funcion: MX-63 y MX-89 son los regadores de agua (dueño, 17/12). Para cambiar uno, editar esta tabla. */
export const FUNCION_ACTUAL: Record<string, string> = { "MX-63": "AG", "MX-89": "AG" };

/** Orden de la lista: codigo, titulo de la seccion y nombre corto de la familia (para el filtro). */
export const GRUPOS: [string, string, string][] = [
  ["TR+BA", "Tractor + batea", ""], ["TR+ST", "Tractor + semi tanque", ""], ["TR+TO", "Tractor + tolva", ""],
  ["TR", "Tractores sueltos", "Tractores"], ["BA", "Bateas sueltas", "Bateas"], ["ST", "Semi tanques sueltos", "Semi tanques"], ["TO", "Tolvas sueltas", "Tolvas"],
  ["CF", "Cargadoras frontales (CF)", "Cargadoras frontales"], ["EX", "Excavadoras (EX)", "Excavadoras"], ["GE", "Grupos electrógenos (GE)", "Grupos electrógenos"],
  ["VL", "Volcadores (VL)", "Volcadores"], ["MX", "Mixers (MX)", "Mixers"], ["TP", "Topadoras (TP)", "Topadoras"], ["CH", "Chatas (CH)", "Chatas"],
  ["CM", "Camiones (CM)", "Camiones"], ["AG", "Agua (regadores)", "Regadores"], ["OTROS", "Otros", "Otros"],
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

/** Familias que hay en los datos (para los chips), en el orden de GRUPOS. Los conjuntos tienen su propio chip. */
export const familiasDe = (equipos: EquipoLista[]): [string, string][] =>
  GRUPOS.filter(([g, , corto]) => corto && equipos.some((e) => grupoDe(e.interno) === g)).map(([g, , corto]) => [g, corto]);

/** Los tres filtros se combinan. Conjuntos solo si la familia es Todas o Conjuntos y el estado es Todos u Operativos. */
export function armarLista(equipos: EquipoLista[], vista: VistaConjuntos, f: Filtros): Seccion[] {
  const ubic = new Map(equipos.map((e) => [e.id, e.ubicacion]));
  const aqui = (u: string | null | undefined) => f.ubicacion === "todas" || u === f.ubicacion;
  const hayConjuntos = (f.familia === "todas" || f.familia === "conjuntos") && (f.estado === "todos" || f.estado === "operativo");
  const mostrados = hayConjuntos ? vista.conjuntos.filter((c) => aqui(ubic.get(c.tractor.id)) && (f.estado !== "operativo" || c.completo)) : [];
  const ocultos = new Set(f.familia === "todas" ? mostrados.flatMap((c) => [c.tractor.id, c.acoplado.id]) : []);
  const pasa = (e: EquipoLista) => f.familia !== "conjuntos" && (f.familia === "todas" || grupoDe(e.interno) === f.familia)
    && aqui(e.ubicacion) && (f.estado === "todos" || e.estado === f.estado) && !ocultos.has(e.id);
  return GRUPOS.map(([grupo, titulo]) => ({
    grupo, titulo,
    conjuntos: mostrados.filter((c) => `TR+${c.acoplado.interno.slice(0, 2).toUpperCase()}` === grupo),
    equipos: equipos.filter((e) => grupoDe(e.interno) === grupo && pasa(e)).sort((a, b) => a.interno.localeCompare(b.interno)),
  })).filter((s) => s.conjuntos.length > 0 || s.equipos.length > 0);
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
