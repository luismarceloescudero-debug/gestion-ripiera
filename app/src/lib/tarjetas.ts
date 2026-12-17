// Textos y agrupaciones del detalle de las tarjetas de Hoy (bloque 2 del plan 17/12): cada dato con su equipo.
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

export type TramoLinea = { horario: string; estado: string; lugar: string | null; horas: number };
const hhmm = (iso: string) => new Date(iso).toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "America/Argentina/Mendoza" });
const r2 = (n: number) => Math.round(n * 100) / 100;

/** Tramos del día por equipo (o por planta si no hay equipo), con horario «07:30–12:00». `solo`: quedarse con esos equipos. */
export function tramosPorEquipo(tramos: TramoDb[], solo?: string[]): { quien: string; tramos: TramoLinea[] }[] {
  const grupos = new Map<string, TramoDb[]>();
  for (const t of tramos) {
    const quien = t.equipo?.interno ?? t.planta?.nombre ?? "?";
    if (solo && !solo.includes(quien)) continue;
    grupos.set(quien, [...(grupos.get(quien) ?? []), t]);
  }
  return [...grupos].sort(([a], [b]) => a.localeCompare(b)).map(([quien, ts]) => ({
    quien,
    tramos: ts.sort((a, b) => Date.parse(a.desde) - Date.parse(b.desde)).map((t) => ({
      horario: `${hhmm(t.desde)}–${hhmm(t.hasta)}`,
      estado: t.estado, lugar: t.lugar, horas: r2((Date.parse(t.hasta) - Date.parse(t.desde)) / 3600e3),
    })),
  }));
}
