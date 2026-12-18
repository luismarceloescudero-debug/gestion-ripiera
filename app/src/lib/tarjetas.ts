// Textos y agrupaciones del detalle de las tarjetas de Hoy (bloque 2 del plan 17/12): cada dato con su equipo.
import { describirRegistro } from "../../../core/flota";
import { formatearLitros, formatearViajes, numero } from "./formato";
import type { VistaDia } from "./ripiera";
import type { TramoDb } from "./rendimiento";

/** «VL-09: 25 a destape · 35 a zaranda (60 viajes)», una por camión. */
export function lineasViajesCamion(ruta: VistaDia["viajes_ruta"]): string[] {
  const porCamion = new Map<string, VistaDia["viajes_ruta"]>();
  for (const r of ruta) porCamion.set(r.interno, [...(porCamion.get(r.interno) ?? []), r]);
  return [...porCamion].map(([interno, rs]) => {
    const destinos = new Map<string, number>();
    for (const r of rs) destinos.set(r.destino, (destinos.get(r.destino) ?? 0) + r.viajes);
    const total = rs.reduce((s, r) => s + r.viajes, 0);
    return `${interno}: ${[...destinos].map(([d, n]) => `${numero(n)} a ${d}`).join(" · ")} (${formatearViajes(total)})`;
  });
}

/** «CF-27: 120 litros» o «Equipo sin informar: 200 litros». */
export function lineasConsumo(items: { equipo: string | null; cantidad: number }[], unidad: "litros" | "viajes"): string[] {
  return items.map((i) => `${i.equipo ?? "Equipo sin informar"}: ${unidad === "litros" ? formatearLitros(i.cantidad) : formatearViajes(i.cantidad)}`);
}

export type TramoLinea = { desde: string; horario: string; estado: string; lugar: string | null; horas: number };
const hhmm = (iso: string) => new Date(iso).toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "America/Argentina/Mendoza" });
const r2 = (n: number) => Math.round(n * 100) / 100;

/** Tramos del día por equipo (o por planta si no hay equipo), con horario «07:30–12:00». `solo`: quedarse con esos equipos. */
export function tramosPorEquipo(tramos: TramoDb[], solo?: string[]): { quien: string; esPlanta: boolean; tramos: TramoLinea[] }[] {
  const grupos = new Map<string, TramoDb[]>();
  for (const t of tramos) {
    const quien = t.equipo?.interno ?? t.planta?.nombre ?? "?";
    if (solo && !solo.includes(quien)) continue;
    grupos.set(quien, [...(grupos.get(quien) ?? []), t]);
  }
  return [...grupos].sort(([a], [b]) => a.localeCompare(b)).map(([quien, ts]) => ({
    quien, esPlanta: !ts[0].equipo,
    tramos: ts.sort((a, b) => Date.parse(a.desde) - Date.parse(b.desde)).map((t) => ({
      desde: t.desde, horario: `${hhmm(t.desde)}–${hhmm(t.hasta)}`,
      estado: t.estado, lugar: t.lugar, horas: r2((Date.parse(t.hasta) - Date.parse(t.desde)) / 3600e3),
    })),
  }));
}

// ── recorrido enlazado: de una tarjeta hasta el último dato, desde un equipo, un destino o una hora ──

const nombreDe = (t: TramoDb) => t.equipo?.interno ?? t.planta?.nombre ?? "?";

/** Todo lo del día de un equipo: viajes (si es camión), gasoil, agua, paradas, rotura abierta y horarios. Sin dato → vacío, nunca inventado. */
export function resumenDeEquipo(r: VistaDia, tramos: TramoDb[], interno: string) {
  return {
    viajes: r.viajes_ruta.filter((v) => v.interno === interno).sort((a, b) => b.viajes - a.viajes),
    gasoil: r.gasoil_por_equipo.filter((g) => g.equipo === interno).reduce((s, g) => s + g.litros, 0),
    agua: r.agua_por_equipo.filter((a) => a.equipo === interno).reduce((s, a) => s + a.viajes, 0),
    paradas: r.paradas_equipo.filter((p) => p.equipo === interno).map(({ motivo, horas }) => ({ motivo, horas })),
    rotura: r.roturas_abiertas.find((x) => x.equipo === interno) ?? null,
    tramos: tramosPorEquipo(tramos, [interno])[0]?.tramos ?? [],
  };
}

/** Qué camiones fueron a un destino y cuántos viajes. */
export function rutaDeDestino(r: VistaDia, destino: string) {
  const filas = r.viajes_ruta.filter((v) => v.destino === destino).map(({ interno, origen, viajes }) => ({ interno, origen, viajes }));
  return { total: filas.reduce((s, f) => s + f.viajes, 0), filas };
}

/** Quién hacía qué en un instante (el tramo incluye el desde y no el hasta). */
export function quienEstabaA(tramos: TramoDb[], instante: string): { quien: string; esPlanta: boolean; estado: string; lugar: string | null }[] {
  const ms = Date.parse(instante);
  return tramos.filter((t) => Date.parse(t.desde) <= ms && ms < Date.parse(t.hasta))
    .map((t) => ({ quien: nombreDe(t), esPlanta: !t.equipo, estado: t.estado as string, lugar: t.lugar }))
    .sort((a, b) => a.quien.localeCompare(b.quien));
}

/** Producción del día de un material por planta (de la tabla produccion), para recorrer un producto hacia atrás. */
export type ProduccionMaterial = { planta: string; material: string; cantidad: number; unidad: string; tn: number | null };
const clave = (m: string) => m.trim().toLowerCase();
export function produccionDeMaterial(prod: ProduccionMaterial[], material: string) {
  const filas = prod.filter((p) => clave(p.material) === clave(material)).map(({ planta, cantidad, unidad }) => ({ planta, cantidad, unidad }));
  return { total: filas.reduce((s, f) => s + f.cantidad, 0), filas };
}

/** Cargas y revisiones del día de un equipo (combustible, aceite, service, lectura, rotura) con el texto del bot. */
export type RegistroDia = { interno: string; tipo: string; cantidad: number | null; servicio: string | null; km: number | null; horas: number | null; nota?: string | null };
export const registrosDeEquipo = (regs: RegistroDia[], interno: string): string[] =>
  regs.filter((r) => r.interno === interno).map((r) => describirRegistro(r as Parameters<typeof describirRegistro>[0]));
