function minutos(hhmm: string): number {
  const m = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(hhmm);
  if (!m) throw new Error(`Hora invalida: ${hhmm}`);
  return Number(m[1]) * 60 + Number(m[2]);
}

/** Horas entre dos HH:MM; si "hasta" es menor que "desde" cruza la medianoche. */
export function duracionHoras(desde: string, hasta: string): number {
  const d = minutos(desde);
  let h = minutos(hasta);
  if (h < d) h += 24 * 60;
  return (h - d) / 60;
}

/** Horas cubiertas por la UNION de intervalos [desde, hasta] en milisegundos: lo que se pisa se cuenta una sola vez. */
export function horasUnidas(intervalos: { desde: number; hasta: number }[]): number {
  const orden = intervalos.filter((i) => i.hasta > i.desde).sort((a, b) => a.desde - b.desde || a.hasta - b.hasta);
  let ms = 0;
  let fin = -Infinity;
  for (const i of orden) {
    const ini = Math.max(i.desde, fin);
    if (i.hasta > ini) ms += i.hasta - ini;
    fin = Math.max(fin, i.hasta);
  }
  return ms / 3600000;
}
