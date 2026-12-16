// Horas reales de la jornada y de cada equipo (spec docs/specs/horas-reales.md): tramos horarios, pausas, rendimiento
// y horometro estimado. Funciones puras: el lector de partes, la carga y la app las usan igual.

export type Estado = "trabajando" | "descanso" | "rotura" | "mantenimiento" | "parado";
/** Un pedazo del dia con un solo estado. `quien` es el interno del equipo o el nombre de la planta. Horas HH:MM. */
export type Tramo = { quien: string; desde: string; hasta: string; estado: Estado; lugar?: string; nota?: string };
export type Pausa = { desde: string; hasta: string; tipo: "desayuno" | "almuerzo" };
type Intervalo = { desde: string; hasta: string };

const DIA = 24 * 60;
const pad = (n: number) => String(n).padStart(2, "0");
const hhmm = (min: number) => `${pad(Math.floor((min % DIA) / 60))}:${pad(min % 60)}`;
const redondo = (h: number) => Math.round(h * 1e6) / 1e6;

function aMin(h: string): number {
  const m = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(h);
  if (!m) throw new Error(`Hora invalida: ${h}`);
  return Number(m[1]) * 60 + Number(m[2]);
}

/** Minutos desde las 00:00 del dia de `base`: lo que es anterior a `base` paso la medianoche. */
function enDia(i: Intervalo, base: number): [number, number] {
  let d = aMin(i.desde);
  if (d < base) d += DIA;
  let h = aMin(i.hasta);
  if (h < d) h += DIA;
  return [d, h];
}

/** Un intervalo puesto junto a `ref`: el mismo dia, o el siguiente si asi se pisa con `ref` (turno que cruza la medianoche). */
function junto(i: Intervalo, ref: [number, number]): [number, number] {
  const d = aMin(i.desde);
  let h = aMin(i.hasta);
  if (h < d) h += DIA;
  const pisa = (a: number, b: number) => b > ref[0] && a < ref[1];
  return !pisa(d, h) && pisa(d + DIA, h + DIA) ? [d + DIA, h + DIA] : [d, h];
}

/** Minutos cubiertos por la union de intervalos (lo que se pisa cuenta una vez). */
function unidos(xs: [number, number][]): number {
  let total = 0;
  let fin = -Infinity;
  for (const [d, h] of [...xs].sort((a, b) => a[0] - b[0])) {
    const ini = Math.max(d, fin);
    if (h > ini) total += h - ini;
    fin = Math.max(fin, h);
  }
  return total;
}

/** Jornada bruta (fin − comienzo), pausas dentro del turno y neta, en horas. */
export function horasJornada(jornada: Intervalo, pausas: Pausa[]): { brutas: number; pausas: number; netas: number } {
  const base = aMin(jornada.desde);
  const [jd, jh] = enDia(jornada, base);
  const adentro = pausas.map((p) => junto(p, [jd, jh])).map(([d, h]): [number, number] => [Math.max(d, jd), Math.min(h, jh)]);
  const p = unidos(adentro);
  return { brutas: redondo((jh - jd) / 60), pausas: redondo(p / 60), netas: redondo((jh - jd - p) / 60) };
}

/** Los tramos `trabajando` pierden lo que se pisa con una pausa: ese pedazo queda `descanso`. El resto no cambia. */
export function partirPorPausas(tramos: Tramo[], pausas: Pausa[]): Tramo[] {
  const out: Tramo[] = [];
  for (const t of tramos) {
    if (t.estado !== "trabajando") { out.push(t); continue; }
    const [d, h] = enDia(t, aMin(t.desde));
    const cortes = pausas.map((p) => junto(p, [d, h])).filter(([pd, ph]) => ph > d && pd < h).sort((a, b) => a[0] - b[0]);
    let cursor = d;
    const pedazo = (a: number, b: number, estado: Estado) => { if (b > a) out.push({ ...t, desde: hhmm(a), hasta: hhmm(b), estado }); };
    for (const [pd, ph] of cortes) {
      const ini = Math.max(pd, cursor);
      const fin = Math.min(ph, h);
      if (fin <= ini) continue;
      pedazo(cursor, ini, "trabajando");
      pedazo(ini, fin, "descanso");
      cursor = fin;
    }
    pedazo(cursor, h, "trabajando");
  }
  return out;
}

/** Horas por estado (solo los estados que aparecen). */
export function horasPorEstado(tramos: Tramo[]): Partial<Record<Estado, number>> {
  const r: Partial<Record<Estado, number>> = {};
  for (const t of tramos) {
    const [d, h] = enDia(t, aMin(t.desde));
    r[t.estado] = redondo((r[t.estado] ?? 0) + (h - d) / 60);
  }
  return r;
}

/** Lo que rompe las reglas: tramos sin duracion, fuera de la jornada o que se pisan con otro del mismo equipo. */
export function problemas(tramos: Tramo[], jornada: Intervalo): string[] {
  const out: string[] = [];
  const base = aMin(jornada.desde);
  const [jd, jh] = enDia(jornada, base);
  const nombre = (t: Tramo) => `${t.desde}-${t.hasta}`;
  const porQuien = new Map<string, { t: Tramo; d: number; h: number }[]>();
  for (const t of tramos) {
    if (t.desde === t.hasta) { out.push(`${t.quien}: ${nombre(t)} no dura nada`); continue; }
    const [d, h] = junto(t, [jd, jh]);
    if (d < jd || h > jh) out.push(`${t.quien}: ${nombre(t)} sale de la jornada (${jornada.desde}-${jornada.hasta})`);
    porQuien.set(t.quien, [...(porQuien.get(t.quien) ?? []), { t, d, h }]);
  }
  for (const xs of porQuien.values()) {
    xs.sort((a, b) => a.d - b.d);
    for (let i = 1; i < xs.length; i++) {
      const previo = xs.slice(0, i).find((p) => p.h > xs[i].d);
      if (previo) out.push(`${xs[i].t.quien}: ${nombre(xs[i].t)} se pisa con ${nombre(previo.t)}`);
    }
  }
  return out;
}

/** Cantidad por hora con dos decimales; sin horas, `null` (sin dato). */
export function porHora(cantidad: number, horas: number): number | null {
  return horas > 0 ? Math.round((cantidad / horas) * 100) / 100 : null;
}

/** Reparte un total (paladas de la planta) entre equipos en proporcion a sus horas; conserva el total. */
export function repartirPorHoras(total: number, horas: Record<string, number>): Record<string, number> {
  const suma = Object.values(horas).reduce((a, h) => a + h, 0);
  return Object.fromEntries(Object.entries(horas).map(([k, h]) => [k, suma > 0 ? (total * h) / suma : 0]));
}

/** Horometro: ultima lectura + horas netas de los dias posteriores; sin lectura, la suma de todos los dias. */
export function horometro(lectura: { fecha: string; horas: number } | null, dias: { fecha: string; horas: number }[]): { horas: number; estimado: boolean; conLectura: boolean } {
  const despues = lectura ? dias.filter((d) => d.fecha > lectura.fecha) : dias;
  const suma = despues.reduce((a, d) => a + d.horas, 0);
  return { horas: redondo((lectura?.horas ?? 0) + suma), estimado: !lectura || despues.length > 0, conLectura: Boolean(lectura) };
}
