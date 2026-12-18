import { estadoCarga, topeGuiaTn, type Ejes, type EstadoCarga } from "../../../core/tn";
import { anonimizar, armarInforme, type InformeAnonimo } from "../../../core/informe-chat";
import { armarDia, type DiaRequerimiento } from "../../../core/requerimiento";
import type { DetalleDia } from "./ripiera";
import type { DatosRendimiento } from "./rendimiento";
import type { ProduccionMaterial, RegistroDia } from "./tarjetas";
import type { ChecklistDia } from "./checklist-vista";
import type { FilaClimaDia, FilaClimaHora } from "./clima";
import type { EstadoEquipo, VistaConjuntos } from "../../../core/conjuntos";
import type { Combustible } from "../../../core/grupos";
export type { EstadoEquipo, VistaConjuntos };

export type Planta = { id: string; nombre: string };
export type ResumenDia = {
  horas_jornada: number; horas_produccion: number; horas_parada: number;
  paradas_por_motivo: Record<string, number>;
  tn_producidas: number; tn_previstas: number;
  stock: { material: string; m3: number | null; tn: number | null }[];
  roturas_abiertas: { equipo: string; estado: string; desde: string }[];
};
export type EquipoFila = {
  id: string; interno: string; tipo: string; marca: string | null; modelo: string | null;
  dominio: string | null; ubicacion: string | null; estado: EstadoEquipo;
  /** Desde cuando esta en taller, fuera de servicio o de baja (YYYY-MM-DD), y la nota de la novedad. */
  estadoDesde?: string | null; nota?: string | null; ejes?: number | null; capacidad?: string | null;
};
export type PesadaDb = { numero: number; producto: string; patente: string; chofer: string; neto_kg: number; apertura: string };
export type GuiaDb = { patente: string; ejes: Ejes; fecha: string };
export type PesadaFila = {
  numero: number; producto: string; patente: string; chofer: string; netoKg: number; apertura: string;
  ejes: Ejes | null; tope: number | null; estado: EstadoCarga | "sin_guia";
};
export type RevisarFila = { id: string; texto: string; recibido_en: string; confianza: number | null };
export type ProduccionDia = { fecha: string; tn: number };
/** Una carga hecha sobre un equipo desde el bot (/flota). */
export type RegistroDb = { equipo_id: string; fecha: string; tipo: string; cantidad: number | null; servicio: string | null; km: number | null; horas: number | null; creada_en: string };
export type FlotaFila = {
  id: string; interno: string; tipo: string; hoy: boolean; ultimaCarga: string | null;
  ultimoKm: number | null; ultimasHoras: number | null; ultimoService: { servicio: string; fecha: string } | null;
};
export type ParadaMotivo = { motivo: string; horas: number };
/** Filas tal como llegan de la base (los numeric pueden venir como texto). */
type Num = number | string | null;
export type RequerimientoDb = { planta_hormigon: string; concepto: "requerido" | "en_planta"; material: string | null; viajes: Num; m3_hormigon: Num; creada_en: string };
export type RecetaDb = { material: string; m3_por_m3: number | string };
export type ProduccionDiaDb = { material: string; cantidad: number | string; unidad: string };
export type MensajeChatDb = { texto: string; recibido_en: string; persona_id: string | null };

/** Todo lo que la app lee. Tiene dos implementaciones: Supabase y datos de ejemplo. */
export interface Consultas {
  plantas(): Promise<Planta[]>;
  resumenDia(plantaId: string, fecha: string): Promise<ResumenDia>;
  produccionPorDia(plantaId: string, desde: string, hasta: string): Promise<ProduccionDia[]>;
  /** Horas de planta parada por motivo (sin las paradas de equipos sueltos); con varias plantas, lo que se pisa cuenta una vez. */
  paradasPorMotivo(plantaIds: string[], desde: string, hasta: string): Promise<ParadaMotivo[]>;
  /** Paradas con su equipo, viajes de volcadores y consumos del dia de esas plantas. */
  detalleDia(plantaIds: string[], fecha: string): Promise<DetalleDia>;
  /** Viajes de volcadores (movimientos en viajes) por dia y destino. */
  viajesPorDia(desde: string, hasta: string): Promise<{ fecha: string; destino: string; cantidad: number | string | null }[]>;
  equipos(filtro?: { ubicacion?: string; soloConProblemas?: boolean; soloOperativos?: boolean }): Promise<EquipoFila[]>;
  /** Conjuntos tractor + acoplado vigentes y los equipos disponibles para armar otro. */
  conjuntos(): Promise<VistaConjuntos>;
  /** Ultima carga de combustible y litros de 30 dias por equipo (id del equipo). */
  combustible(): Promise<Record<string, Combustible>>;
  pesadas(dia: string): Promise<PesadaFila[]>;
  aRevisar(): Promise<RevisarFila[]>;
  flota(): Promise<FlotaFila[]>;
  /** Lo que informaron las plantas de hormigon para ese dia, con los viajes calculados y comparados con lo producido. */
  requerimiento(fecha: string): Promise<DiaRequerimiento>;
  /** Informe del chat de WhatsApp, solo con cantidades (sin nombres ni textos). */
  chat(): Promise<InformeAnonimo>;
  /** Tramos horarios del dia, viajes, paladas, tn por planta e historia de horas para el rendimiento por equipo. */
  rendimiento(fecha: string): Promise<DatosRendimiento>;
  /** Ultimo dia con jornada cargada (null si no hay ninguno). Las pantallas abren ahi y no en un hoy vacio. */
  ultimoDia(): Promise<string | null>;
  /** Cargas y revisiones de equipos del día (combustible, aceite, service, lectura, rotura), con el interno. */
  registrosDelDia(fecha: string): Promise<RegistroDia[]>;
  /** Producción del día por planta y material (para recorrer un producto hacia atrás). */
  produccionDelDia(fecha: string): Promise<ProduccionMaterial[]>;
  /** Check list de los equipos de ese día (vacío si todavía no hay tabla o nadie lo hizo). Solo lectura. */
  checklistDelDia(fecha: string): Promise<ChecklistDia>;
  /** Clima que guardó la base de ese día (null si no hay). */
  climaDiario(fecha: string): Promise<FilaClimaDia | null>;
  /** Horas de clima guardadas entre dos instantes (ISO). */
  climaHoras(desde: string, hasta: string): Promise<FilaClimaHora[]>;
}

const aNum = (v: Num): number | null => (v === null ? null : Number(v));

export function armarRequerimientoDia(reqs: RequerimientoDb[], recetas: RecetaDb[], produccion: ProduccionDiaDb[]): DiaRequerimiento {
  return armarDia(
    reqs.map((r) => ({ planta: r.planta_hormigon, concepto: r.concepto, material: r.material, viajes: aNum(r.viajes), m3Hormigon: aNum(r.m3_hormigon), creada: r.creada_en })),
    recetas.map((r) => ({ material: r.material, m3PorM3: Number(r.m3_por_m3) })),
    produccion.map((p) => ({ material: p.material, cantidad: Number(p.cantidad), unidad: p.unidad })),
  );
}

/** El autor entra como id (no como nombre) y se descarta al anonimizar: la app solo muestra cantidades. */
export function armarChat(mensajes: MensajeChatDb[], internos: string[]): InformeAnonimo {
  return anonimizar(armarInforme(mensajes.map((m) => ({ texto: m.texto, recibido_en: m.recibido_en, autor: m.persona_id })), internos));
}

/** Cruza cada pesada con la guia de su patente (la mas reciente que no sea posterior) y la compara con el tope por ejes. */
export function armarPesadas(pesadas: PesadaDb[], guias: GuiaDb[]): PesadaFila[] {
  return pesadas.map((p) => {
    const dia = p.apertura.slice(0, 10);
    const g = guias
      .filter((x) => x.patente.toUpperCase() === p.patente.toUpperCase() && x.fecha <= dia)
      .sort((a, b) => b.fecha.localeCompare(a.fecha))[0];
    const base = { numero: p.numero, producto: p.producto, patente: p.patente, chofer: p.chofer, netoKg: p.neto_kg, apertura: p.apertura };
    return g
      ? { ...base, ejes: g.ejes, tope: topeGuiaTn(g.ejes), estado: estadoCarga(p.neto_kg, g.ejes) }
      : { ...base, ejes: null, tope: null, estado: "sin_guia" as const };
  });
}

/** Estado de la flota: por equipo, si tuvo carga hoy, la ultima carga, el ultimo km y horas y el ultimo service. Ordenado por tipo e interno. */
export function armarFlota(equipos: { id: string; interno: string; tipo: string }[], registros: RegistroDb[], hoyFecha: string): FlotaFila[] {
  const reciente = (a: RegistroDb, b: RegistroDb) => b.fecha.localeCompare(a.fecha) || b.creada_en.localeCompare(a.creada_en);
  return equipos
    .map((e): FlotaFila => {
      const mios = registros.filter((r) => r.equipo_id === e.id).sort(reciente);
      const km = mios.find((r) => r.km !== null);
      const horas = mios.find((r) => r.horas !== null);
      const service = mios.find((r) => r.tipo === "service" && r.servicio);
      return {
        id: e.id, interno: e.interno, tipo: e.tipo, hoy: mios.some((r) => r.fecha === hoyFecha), ultimaCarga: mios[0]?.fecha ?? null,
        ultimoKm: km?.km ?? null, ultimasHoras: horas?.horas ?? null,
        ultimoService: service ? { servicio: service.servicio!, fecha: service.fecha } : null,
      };
    })
    .sort((a, b) => a.tipo.localeCompare(b.tipo) || a.interno.localeCompare(b.interno));
}

/** Aplica los filtros de la pantalla Equipos sobre la lista completa. */
export function filtrarEquipos(lista: EquipoFila[], filtro?: { ubicacion?: string; soloConProblemas?: boolean; soloOperativos?: boolean }): EquipoFila[] {
  return lista.filter((e) => (!filtro?.ubicacion || e.ubicacion === filtro.ubicacion)
    && (!filtro?.soloConProblemas || e.estado !== "operativo") && (!filtro?.soloOperativos || e.estado === "operativo"));
}

/** Pasa un equipo de la pantalla a la forma que usa armarConjuntos. */
export const aConjunto = (e: EquipoFila) => ({
  id: e.id, interno: e.interno, dominio: e.dominio, ejes: e.ejes ?? null, capacidad: e.capacidad ?? null,
  estado: e.estado, estadoDesde: e.estadoDesde ?? null, nota: e.nota ?? null,
});

/** Trae todas las filas de una consulta por paginas (Supabase devuelve como maximo 1000 por pedido). Corta cuando una pagina viene incompleta o al llegar al maximo. */
export async function traerTodo<T>(pedir: (desde: number, hasta: number) => Promise<T[]>, tam = 1000, maxPaginas = 20): Promise<T[]> {
  const todo: T[] = [];
  for (let i = 0; i < maxPaginas; i++) {
    const fila = await pedir(i * tam, i * tam + tam - 1);
    todo.push(...fila);
    if (fila.length < tam) break;
  }
  return todo;
}

/** Fecha de hoy (YYYY-MM-DD) en hora de Mendoza. */
/** Dia en que abre una pantalla: el ultimo con datos si ya se conoce y no es futuro; si no, hoy. */
export const diaInicial = (ultimo: string | null | undefined, dia: string): string => (ultimo && ultimo <= dia ? ultimo : dia);

export const hoy = (ahora = new Date()): string =>
  new Date(ahora.getTime() - 3 * 3600 * 1000).toISOString().slice(0, 10);
