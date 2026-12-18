// Balanza Epsilon (API GraphQL). SOLO LECTURA: este modulo no define ninguna `mutation`.
// La clave (token) la pone el dueño en EPSILON_TOKEN o en privado/epsilon.env; nunca va a git.

export type TicketEpsilon = {
  id: string; typeMovement: "IN" | "OUT"; status: "OPEN" | "CLOSED" | "CANCELLED";
  Model: { nombre: string };
  Producto: { nombre: string } | null;
  Vehiculo: { patente: string } | null;
  Chofer?: { nombre: string } | null; // solo el nombre: NUNCA se pide el documento
  campoAdicional1: string | null; // REMITO
  pesadaApertura: { fechaHora: string; peso: number; tipoPesada: string } | null;
  pesadaCierre: { fechaHora: string; peso: number; tipoPesada: string } | null;
};

export type PesadaEpsilon = {
  ticket: number; modelo: string; movimiento: "IN" | "OUT"; producto: string; patente: string; interno: string | null;
  chofer: string | null; inicio: string; fin: string; brutoKg: number; taraKg: number; netoKg: number; manual: boolean; remito: string | null;
};

/** Aridos que le sirven a la Ripiera. Hormigon (H-xx), cemento, gasoil, agua y demas quedan afuera. */
export function esArido(producto: string | null | undefined): boolean {
  return /^(RIPIO|ARENA|ESCOMBRO|GRANZA|ESTABILIZADO|PIEDRA|CANTO)\b/i.test((producto ?? "").trim());
}

/** Un ticket cerrado y con los dos pesos es una pesada. El bruto es el peso mayor (camion cargado). Si no cierra, es null. */
export function ticketAPesada(t: TicketEpsilon): PesadaEpsilon | null {
  if (t.status !== "CLOSED" || !t.pesadaApertura || !t.pesadaCierre || !t.Producto || !t.Vehiculo) return null;
  const a = t.pesadaApertura.peso, c = t.pesadaCierre.peso;
  const bruto = Math.max(a, c), tara = Math.min(a, c);
  if (!(tara > 0) || bruto === tara) return null;
  const n = Number(t.id);
  if (!Number.isFinite(n)) return null;
  // En la balanza el vehiculo viene como «INTERNO PATENTE» (ej. «TR35 AB123CD»); sin interno, solo la patente.
  const partes = t.Vehiculo.patente.trim().toUpperCase().split(/\s+/);
  return {
    ticket: n, modelo: t.Model.nombre, movimiento: t.typeMovement, producto: t.Producto.nombre.trim(),
    patente: partes[partes.length - 1], interno: partes.length > 1 ? partes[0] : null,
    chofer: t.Chofer?.nombre?.split(" - ")[0].trim() || null,
    inicio: t.pesadaApertura.fechaHora, fin: t.pesadaCierre.fechaHora,
    brutoKg: bruto, taraKg: tara, netoKg: bruto - tara,
    manual: t.pesadaApertura.tipoPesada === "MANUAL" || t.pesadaCierre.tipoPesada === "MANUAL",
    remito: t.campoAdicional1 && t.campoAdicional1 !== "-" ? t.campoAdicional1 : null,
  };
}

/** Dia local de la planta (Argentina, UTC-3) de un instante ISO. */
export function diaLocal(iso: string): string {
  return new Date(new Date(iso).getTime() - 3 * 3600_000).toISOString().slice(0, 10);
}

export type Guia = { patente: string; fecha: string; tn: number };
export type CruceGuia = { patente: string; dia: string; pesadas: number; tnBalanza: number; tnGuia: number | null; difTn: number | null };

const limpiar = (s: string) => s.replace(/[\s-]/g, "").toUpperCase();

/** Cruza por patente y dia con las guias de mineria (son las que declaran lo que sale de la ripiera). `tnGuia` es null si ese camion no tiene guia ese dia: no se inventa. */
export function cruzarConGuias(pesadas: PesadaEpsilon[], guias: Guia[]): CruceGuia[] {
  const deGuia = new Map<string, number>();
  for (const g of guias) { const k = `${limpiar(g.patente)}|${g.fecha}`; deGuia.set(k, (deGuia.get(k) ?? 0) + g.tn); }
  const grupos = new Map<string, PesadaEpsilon[]>();
  for (const p of pesadas) { const k = `${limpiar(p.patente)}|${diaLocal(p.fin)}`; grupos.set(k, [...(grupos.get(k) ?? []), p]); }
  return [...grupos.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([k, ps]) => {
    const [patente, dia] = k.split("|");
    const tnBalanza = Math.round(ps.reduce((s, p) => s + p.netoKg, 0)) / 1000;
    const tnGuia = deGuia.get(k) ?? null;
    return { patente, dia, pesadas: ps.length, tnBalanza, tnGuia, difTn: tnGuia === null ? null : Math.round((tnBalanza - tnGuia) * 1000) / 1000 };
  });
}

export const CONSULTA_TICKETS = `query($p: PaginationInput!) { PesajeModule_TicketControl_findAll(paginate: $p) {
  paginate { paginasTotales resultadosTotales }
  tickets { id typeMovement status Model { nombre } Producto { nombre } Vehiculo { patente } Chofer { nombre } campoAdicional1
    pesadaApertura { fechaHora peso tipoPesada } pesadaCierre { fechaHora peso tipoPesada } } } }`;

type Fetch = typeof fetch;

/** Baja todos los tickets entre dos fechas (YYYY-MM-DD), pagina por pagina. Una sola consulta GraphQL de lectura por pagina. */
export async function traerTickets(url: string, token: string, desde: string, hasta: string, f: Fetch = fetch): Promise<TicketEpsilon[]> {
  const todos: TicketEpsilon[] = [];
  for (let pagina = 1; ; pagina++) {
    const r = await f(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: token },
      body: JSON.stringify({ query: CONSULTA_TICKETS, variables: { p: { pagina, limite: 200, orden: 1, fechaIni: desde, fechaFin: hasta } } }),
    });
    const j = (await r.json()) as { data?: { PesajeModule_TicketControl_findAll: { paginate: { paginasTotales: number }; tickets: TicketEpsilon[] } }; errors?: { message: string }[] };
    if (!j.data) throw new Error(`Epsilon: ${j.errors?.[0]?.message ?? "respuesta sin datos"}`);
    const d = j.data.PesajeModule_TicketControl_findAll;
    todos.push(...d.tickets);
    if (pagina >= d.paginate.paginasTotales) return todos;
  }
}

export type ResumenCamion = { patente: string; dias: number; diasConGuia: number; diasSinGuia: number; tnBalanza: number; tnBalanzaConGuia: number; tnGuia: number };

/** Junta el cruce por camion: toneladas de la balanza vs las de la guia solo en los dias que tienen guia (los dias sin guia se cuentan aparte, no se comparan). */
export function resumirPorCamion(cruce: CruceGuia[]): ResumenCamion[] {
  const r = (n: number) => Math.round(n * 10) / 10;
  const por = new Map<string, ResumenCamion>();
  for (const c of cruce) {
    const x = por.get(c.patente) ?? { patente: c.patente, dias: 0, diasConGuia: 0, diasSinGuia: 0, tnBalanza: 0, tnBalanzaConGuia: 0, tnGuia: 0 };
    x.dias++; x.tnBalanza += c.tnBalanza;
    if (c.tnGuia === null) x.diasSinGuia++; else { x.diasConGuia++; x.tnBalanzaConGuia += c.tnBalanza; x.tnGuia += c.tnGuia; }
    por.set(c.patente, x);
  }
  return [...por.values()].map((x) => ({ ...x, tnBalanza: r(x.tnBalanza), tnBalanzaConGuia: r(x.tnBalanzaConGuia), tnGuia: r(x.tnGuia) })).sort((a, b) => b.dias - a.dias);
}
