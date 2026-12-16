// Conjuntos tractor + acoplado (spec docs/specs/equipos-conjuntos.md). Logica pura: la usan la app y, despues, el bot.

export type EstadoEquipo = "operativo" | "en_reparacion" | "fuera_de_servicio" | "baja";
export type EquipoConjunto = {
  id: string; interno: string; dominio: string | null; ejes: number | null; capacidad: string | null;
  estado: EstadoEquipo; estadoDesde: string | null; nota: string | null;
};
/** Conjunto vigente tal como viene de la base. */
export type ConjuntoDb = { tractor_id: string; acoplado_id: string; chofer: string | null; desde: string };
export type Conjunto = {
  tractor: EquipoConjunto; acoplado: EquipoConjunto; chofer: string | null; desde: string;
  ejes: number | null; completo: boolean; motivo: string | null;
};
export type VistaConjuntos = { conjuntos: Conjunto[]; disponibles: { tractores: EquipoConjunto[]; acoplados: EquipoConjunto[] } };

/** TR = tractor; BA (batea, aridos) y ST (semi tanque, agua) = acoplado. Las tolvas (TO) quedan fuera de la app. */
export function clase(interno: string): "tractor" | "acoplado" | null {
  if (/^TR-/i.test(interno)) return "tractor";
  if (/^(BA|ST)-/i.test(interno)) return "acoplado";
  return null;
}

const TEXTO: Record<Exclude<EstadoEquipo, "operativo">, string> = {
  en_reparacion: "en taller", fuera_de_servicio: "fuera de servicio", baja: "de baja",
};
/** Fuera de servicio o de baja libera al compañero; en taller no. */
const libera = (e: EquipoConjunto) => e.estado === "fuera_de_servicio" || e.estado === "baja";
const porInterno = (a: EquipoConjunto, b: EquipoConjunto) => a.interno.localeCompare(b.interno);

export function armarConjuntos(equipos: EquipoConjunto[], vigentes: ConjuntoDb[]): VistaConjuntos {
  const porId = new Map(equipos.map((e) => [e.id, e]));
  const conjuntos: Conjunto[] = [];
  const ocupados = new Set<string>();
  for (const c of vigentes) {
    const tractor = porId.get(c.tractor_id);
    const acoplado = porId.get(c.acoplado_id);
    if (!tractor || !acoplado) continue;
    const parado = [tractor, acoplado].find((e) => e.estado !== "operativo");
    conjuntos.push({
      tractor, acoplado, chofer: c.chofer, desde: c.desde,
      ejes: tractor.ejes !== null && acoplado.ejes !== null ? tractor.ejes + acoplado.ejes : null,
      completo: !parado, motivo: parado && parado.estado !== "operativo" ? `${parado.interno} ${TEXTO[parado.estado]}` : null,
    });
    if (!libera(acoplado)) ocupados.add(tractor.id);
    if (!libera(tractor)) ocupados.add(acoplado.id);
  }
  const libres = (k: "tractor" | "acoplado") =>
    equipos.filter((e) => clase(e.interno) === k && !ocupados.has(e.id) && !conjuntos.some((c) => libera(c[k]) && c[k].id === e.id)).sort(porInterno);
  return {
    conjuntos: conjuntos.sort((a, b) => porInterno(a.tractor, b.tractor)),
    disponibles: { tractores: libres("tractor"), acoplados: libres("acoplado") },
  };
}
