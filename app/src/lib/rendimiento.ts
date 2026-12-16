// Rendimiento real por equipo y planta de un dia (spec docs/specs/horas-reales.md): horas por estado de los tramos,
// indicador (viajes/h, paladas/h estimadas, tn/h) y horometro estimado. Funcion pura: la pantalla solo la muestra.
import { horometro, porHora, repartirPorHoras, type Estado } from "../../../core/rendimiento";

export type TramoDb = {
  fecha: string; desde: string; hasta: string; estado: Estado; lugar: string | null;
  equipo: { interno: string; tipo: string } | null; planta: { nombre: string } | null;
};
export type DatosRendimiento = {
  /** Tramos del dia. */ tramos: TramoDb[];
  /** Viajes de volcadores del dia. */ viajes: { interno: string | null; cantidad: number | string | null }[];
  /** Paladas de produccion del dia (todas las plantas). */ paladas: number;
  /** tn producidas del dia por planta. */ tn: Record<string, number>;
  /** Horas trabajando por equipo y dia, hasta el dia elegido. */ historia: { interno: string; fecha: string; horas: number }[];
  /** Lecturas de horometro cargadas en /flota. */ lecturas: { interno: string; fecha: string; horas: number }[];
};
export type Indicador = { valor: number | null; unidad: string; detalle: string };
export type FilaRendimiento = {
  quien: string; tipo: string; esPlanta: boolean; horas: Partial<Record<Estado, number>>; lugares: string[];
  indicador: Indicador | null; horometro: ReturnType<typeof horometro> | null;
};
export type Rendimiento = { jornadas: { planta: string; brutas: number; netas: number }[]; filas: FilaRendimiento[] };

const r2 = (n: number) => Math.round(n * 100) / 100;
const horas = (t: TramoDb) => (Date.parse(t.hasta) - Date.parse(t.desde)) / 3600e3;
const nombre = (t: TramoDb) => t.equipo?.interno ?? t.planta?.nombre ?? "?";

export function armarRendimiento(d: DatosRendimiento): Rendimiento {
  const grupos = new Map<string, TramoDb[]>();
  for (const t of d.tramos) grupos.set(nombre(t), [...(grupos.get(nombre(t)) ?? []), t]);
  const porEstado = (ts: TramoDb[]) => {
    const h: Partial<Record<Estado, number>> = {};
    for (const t of ts) h[t.estado] = (h[t.estado] ?? 0) + horas(t);
    return h;
  };
  // Paladas de la planta repartidas entre las cargadoras que trabajaron en «plantas», por sus horas (estimado).
  const cargadoras = Object.fromEntries([...grupos].filter(([, ts]) => /CARGADORA/i.test(ts[0].equipo?.tipo ?? "") && ts.some((t) => /planta/i.test(t.lugar ?? "")))
    .map(([q, ts]) => [q, porEstado(ts).trabajando ?? 0]));
  const paladas = repartirPorHoras(d.paladas, cargadoras);

  const filas = [...grupos].map(([quien, ts]): FilaRendimiento => {
    const h = porEstado(ts);
    const netas = h.trabajando ?? 0;
    const tipo = ts[0].equipo?.tipo ?? "PLANTA";
    const esPlanta = !ts[0].equipo;
    let indicador: Indicador | null = null;
    if (esPlanta && d.tn[quien] !== undefined) indicador = { valor: porHora(d.tn[quien], netas), unidad: "tn/h", detalle: `${Math.round(d.tn[quien])} tn` };
    else if (/VOLCADOR/i.test(tipo)) {
      const n = d.viajes.filter((v) => v.interno === quien).reduce((a, v) => a + Number(v.cantidad ?? 0), 0);
      indicador = { valor: porHora(n, netas), unidad: "viajes/h", detalle: `${n} viajes` };
    } else if (quien in paladas) indicador = { valor: porHora(paladas[quien], netas), unidad: "paladas/h (est.)", detalle: `${Math.round(paladas[quien])} paladas de ${d.paladas}` };
    const fecha = ts[0].fecha;
    const lectura = d.lecturas.filter((l) => l.interno === quien && l.fecha <= fecha).sort((a, b) => a.fecha.localeCompare(b.fecha)).at(-1) ?? null;
    return {
      quien, tipo, esPlanta, indicador,
      horas: Object.fromEntries(Object.entries(h).map(([e, x]) => [e, r2(x)])),
      lugares: [...new Set(ts.filter((t) => t.estado === "trabajando" && t.lugar).map((t) => t.lugar!))],
      horometro: esPlanta ? null : horometro(lectura, d.historia.filter((x) => x.interno === quien && x.fecha <= fecha)),
    };
  }).sort((a, b) => Number(b.esPlanta) - Number(a.esPlanta) || a.quien.localeCompare(b.quien));

  const jornadas = filas.filter((f) => f.esPlanta).map((f) => {
    const ts = grupos.get(f.quien)!;
    const brutas = (Math.max(...ts.map((t) => Date.parse(t.hasta))) - Math.min(...ts.map((t) => Date.parse(t.desde)))) / 3600e3;
    return { planta: f.quien, brutas: r2(brutas), netas: r2(brutas - (porEstado(ts).descanso ?? 0)) };
  });
  return { jornadas, filas };
}
