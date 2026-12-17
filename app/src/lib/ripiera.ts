import { horasUnidas } from "../../../core/horas";
import type { Planta, ProduccionDia, ResumenDia } from "./consultas";

// Ripiera Hormiserv = las dos plantas Dibacco juntas (spec docs/specs/ripiera-hormiserv-app.md).

type Num = number | string | null;
export type ParadaDb = { motivo: string; desde: string; hasta: string; equipo: { interno: string; tipo: string } | null; plantaId?: string };
/** Con la migración 0015 el camión va en `interno` y `origen` es un lugar; antes, el camión era el `origen`. */
export type ViajeDb = { origen: string; destino: string; cantidad: Num; interno?: string | null };
/** `equipo`: a quién se le cargó (consumos.equipo_id); null o ausente = nadie lo informó. */
export type ConsumoDb = { tipo: string; cantidad: Num; unidad: string; equipo?: { interno: string } | { interno: string }[] | null };
/** Lo del día que el resumen de la base no trae: paradas con su equipo, viajes de volcadores y consumos. */
export type DetalleDia = { paradas: ParadaDb[]; viajes: ViajeDb[]; consumos: ConsumoDb[] };

/**
 * Un botón de lugar: qué plantas suma y qué parte de los viajes sin planta le toca (Total 1, cada Dibacco la mitad, Lavado 0).
 * `anexas`: plantas del proceso (Lavado) que el Total muestra aparte sin sumar sus tn (su arena sale de las zarandas).
 */
export type Lugar = { clave: string; nombre: string; plantaIds: string[]; parteViajes: number; anexas: { id: string; nombre: string }[] };
/** Botón de arriba; `lugares[0]` es el que se abre al elegirlo. */
export type GrupoLugar = { clave: string; nombre: string; lugares: Lugar[] };

export type VistaDia = ResumenDia & {
  paradas_equipo: { equipo: string; motivo: string; horas: number }[];
  viajes_zaranda: number;
  viajes_otros: { destino: string; viajes: number }[];
  viajes_camion: { interno: string; viajes: number }[];
  /** Camión × lugar de origen × destino (solo en el Total, como viajes_camion). `origen` es null si la base no trae el lugar. */
  viajes_ruta: { interno: string; origen: string | null; destino: string; viajes: number }[];
  agua_viajes: number;
  gasoil_litros: number;
  /** Cada consumo con su equipo; `equipo: null` = la base no sabe a quién se le cargó. */
  gasoil_por_equipo: { equipo: string | null; litros: number }[];
  agua_por_equipo: { equipo: string | null; viajes: number }[];
  anexas_tn: { nombre: string; tn: number }[];
};

export const RIPIERA = "RIPIERA HORMISERV";
const esDibacco = (nombre: string) => /dibac+o/i.test(nombre);
const norm = (s: string) => s.trim().toLowerCase();
const num = (v: Num) => Number(v ?? 0) || 0;
const r2 = (n: number) => Math.round(n * 100) / 100;

export function agruparPlantas(plantas: Planta[]): GrupoLugar[] {
  const dibacco = plantas.filter((p) => esDibacco(p.nombre)).sort((a, b) => a.nombre.localeCompare(b.nombre));
  const otras = plantas.filter((p) => !esDibacco(p.nombre));
  const sola = (p: Planta, parteViajes: number): Lugar => ({ clave: p.id, nombre: p.nombre, plantaIds: [p.id], parteViajes, anexas: [] });
  if (dibacco.length === 0) return otras.map((p) => ({ clave: p.id, nombre: p.nombre, lugares: [sola(p, 0)] }));
  // Dueño (16/12): «Lavado de arena, forma parte de un proceso de producción; ver ESQUEMA»: va adentro de la Ripiera.
  return [{
    clave: "ripiera", nombre: RIPIERA,
    lugares: [
      { clave: "ripiera", nombre: "Total", plantaIds: dibacco.map((p) => p.id), parteViajes: 1, anexas: otras.map(({ id, nombre }) => ({ id, nombre })) },
      ...dibacco.map((p) => sola(p, 1 / dibacco.length)),
      ...otras.map((p) => sola(p, 0)),
    ],
  }];
}

/** Sin equipo, o con un equipo de tipo PLANTA…, para la planta entera; otro equipo (trituradora, tornillo) para solo ese equipo. */
export const esParadaDePlanta = (p: Pick<ParadaDb, "equipo">) => !p.equipo || /^planta/i.test(p.equipo.tipo.trim());

const horas = (ps: ParadaDb[]) => r2(horasUnidas(ps.map((p) => ({ desde: Date.parse(p.desde), hasta: Date.parse(p.hasta) }))));
function agrupar<T>(xs: T[], clave: (x: T) => string): Map<string, T[]> {
  const m = new Map<string, T[]>();
  for (const x of xs) m.set(clave(x), [...(m.get(clave(x)) ?? []), x]);
  return m;
}

/** Junta los resúmenes de las plantas elegidas con el detalle del día. Las tn ya vienen partidas en la base: se suman. */
export function armarVistaDia(
  resumenes: ResumenDia[], detalle: DetalleDia, parteViajes: number, anexas: { id: string; nombre: string; resumen: ResumenDia }[] = [],
): VistaDia {
  // Una parada de una planta anexa (Lavado) en el Total es como la de un equipo: las zarandas siguieron.
  const paradas = detalle.paradas.map((p) => {
    const a = anexas.find((x) => x.id === p.plantaId);
    return a ? { ...p, equipo: { interno: a.nombre, tipo: "ANEXA" } } : p;
  });
  const dePlanta = paradas.filter(esParadaDePlanta);
  const deEquipo = paradas.filter((p) => !esParadaDePlanta(p));
  const jornada = Math.max(0, ...resumenes.map((r) => r.horas_jornada));
  const parada = Math.min(horas(dePlanta), jornada);
  const tn = resumenes.reduce((s, r) => s + num(r.tn_producidas), 0);

  const viajes = detalle.viajes.map((v) => ({ origen: v.interno ?? v.origen, destino: norm(v.destino), n: num(v.cantidad) }));
  const zaranda = r2(viajes.filter((v) => v.destino === "zaranda").reduce((s, v) => s + v.n, 0) * parteViajes);
  const enTotal = parteViajes === 1;
  const suma = (vs: typeof viajes) => vs.reduce((s, v) => s + v.n, 0);
  const viajes_otros = enTotal ? [...agrupar(viajes.filter((v) => v.destino !== "zaranda"), (v) => v.destino)].map(([destino, vs]) => ({ destino, viajes: suma(vs) })) : [];
  const viajes_camion = enTotal ? [...agrupar(viajes, (v) => v.origen)].map(([interno, vs]) => ({ interno, viajes: suma(vs) })).sort((a, b) => a.interno.localeCompare(b.interno)) : [];
  const consumo = (tipo: string) => detalle.consumos.filter((c) => norm(c.tipo) === tipo).reduce((s, c) => s + num(c.cantidad), 0);
  const equipoDe = (c: ConsumoDb) => (Array.isArray(c.equipo) ? c.equipo[0] : c.equipo)?.interno ?? null;
  const porEquipo = (tipo: string) => [...agrupar(detalle.consumos.filter((c) => norm(c.tipo) === tipo), (c) => equipoDe(c) ?? "")]
    .map(([e, cs]) => ({ equipo: e || null, cantidad: cs.reduce((s, c) => s + num(c.cantidad), 0) }))
    .sort((a, b) => Number(a.equipo === null) - Number(b.equipo === null) || (a.equipo ?? "").localeCompare(b.equipo ?? ""));
  const rutas = enTotal ? detalle.viajes.map((v) => ({ interno: v.interno ?? v.origen, origen: v.interno ? v.origen : null, destino: norm(v.destino), n: num(v.cantidad) })) : [];
  const viajes_ruta = [...agrupar(rutas, (v) => `${v.interno}|${v.origen}|${v.destino}`)]
    .map(([, vs]) => ({ interno: vs[0].interno, origen: vs[0].origen, destino: vs[0].destino, viajes: vs.reduce((s, v) => s + v.n, 0) }))
    .sort((a, b) => a.interno.localeCompare(b.interno) || a.destino.localeCompare(b.destino));

  const stock = [...resumenes, ...anexas.map((a) => a.resumen)].flatMap((r) => r.stock)
    .filter((x, i, todo) => todo.findIndex((y) => norm(y.material) === norm(x.material)) === i);
  const trabajo = tn > 0 || dePlanta.length + deEquipo.length > 0 || zaranda > 0 || resumenes.some((r) => r.horas_produccion > 0);
  return {
    horas_jornada: jornada,
    horas_parada: parada,
    horas_produccion: trabajo ? r2(jornada - parada) : 0,
    paradas_por_motivo: Object.fromEntries([...agrupar(dePlanta, (p) => p.motivo)].map(([m, ps]) => [m, horas(ps)])),
    paradas_equipo: [...agrupar(deEquipo, (p) => `${p.equipo!.interno}|${p.motivo}`)].map(([, ps]) => ({ equipo: ps[0].equipo!.interno, motivo: ps[0].motivo, horas: horas(ps) })),
    tn_producidas: tn,
    tn_previstas: resumenes.reduce((s, r) => s + num(r.tn_previstas), 0),
    stock,
    roturas_abiertas: resumenes[0]?.roturas_abiertas ?? [],
    viajes_zaranda: zaranda, viajes_otros, viajes_camion, viajes_ruta,
    agua_viajes: consumo("agua"), gasoil_litros: consumo("gasoil"),
    gasoil_por_equipo: porEquipo("gasoil").map((x) => ({ equipo: x.equipo, litros: x.cantidad })),
    agua_por_equipo: porEquipo("agua").map((x) => ({ equipo: x.equipo, viajes: x.cantidad })),
    anexas_tn: anexas.map((a) => ({ nombre: a.nombre, tn: num(a.resumen.tn_producidas) })),
  };
}

/** Histórico: suma las tn de varias plantas día por día. */
export function sumarPorFecha(listas: ProduccionDia[][]): ProduccionDia[] {
  const m = new Map<string, number>();
  for (const d of listas.flat()) m.set(d.fecha, (m.get(d.fecha) ?? 0) + d.tn);
  return [...m].sort(([a], [b]) => a.localeCompare(b)).map(([fecha, tn]) => ({ fecha, tn }));
}

/** Histórico: viajes a la zaranda por día, con la parte del lugar elegido. */
export function zarandaPorDia(filas: { fecha: string; destino: string; cantidad: Num }[], parte: number): Record<string, number> {
  const out: Record<string, number> = {};
  for (const f of filas) if (norm(f.destino) === "zaranda") out[f.fecha] = (out[f.fecha] ?? 0) + num(f.cantidad);
  for (const k in out) out[k] = r2(out[k] * parte);
  return out;
}
