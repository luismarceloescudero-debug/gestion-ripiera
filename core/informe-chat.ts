// Informe del chat de WhatsApp: logica pura (sin base de datos), la usan tools/informe-chat.ts y la app.

const TEMAS = {
  bateas: /batea/i,
  hormigon: /hormig[oó]n/i,
  paros: /(^|[^a-záéíóúñ])(paro|paró|parada|se para)([^a-záéíóúñ]|$)/i,
  combustible: /litros|lts|combustible|gasoil/i,
  stock: /stock/i,
  roturas: /rotura|rot[oa]([^a-záéíóúñ]|$)|romp|fuera de servicio|falla/i,
  service: /service|engrase|aceite/i,
} as const;
type Tema = keyof typeof TEMAS;

export type InformeChat = {
  mensajes: number; dias: number; porMes: Record<string, number>;
  porAutor: { autor: string; mensajes: number }[];
  temas: Record<Tema, number>;
  internos: { interno: string; menciones: number }[];
};
export type FilaChat = { texto: string; recibido_en: Date | string; autor: string | null };

/** "tr-18", "TR 18" y "TR18" son el mismo interno. */
export const normalizarInterno = (s: string): string => s.toUpperCase().replace(/[\s-]/g, "");

/** Internos (tal como estan en `equipos.interno`) que el texto nombra, aunque venga sin guion o en minuscula. */
export function mencionesDeEquipos(texto: string, internos: string[]): string[] {
  const nombrados = new Set([...texto.matchAll(/(?<![a-záéíóúñ])([a-z]{1,3})[ -]?(\d{1,3})(?!\d)/gi)].map((m) => normalizarInterno(m[1] + m[2])));
  return internos.filter((i) => nombrados.has(normalizarInterno(i)));
}

/** Fecha (AAAA-MM-DD) en hora de Mendoza, UTC-3. */
const diaMendoza = (d: Date) => new Date(d.getTime() - 3 * 3600_000).toISOString().slice(0, 10);

export function armarInforme(filas: FilaChat[], internos: string[]): InformeChat {
  const dias = new Set<string>();
  const porMes: Record<string, number> = {};
  const autores = new Map<string, number>();
  const temas = Object.fromEntries(Object.keys(TEMAS).map((t) => [t, 0])) as Record<Tema, number>;
  const menc = new Map<string, number>();
  for (const f of filas) {
    const dia = diaMendoza(new Date(f.recibido_en));
    dias.add(dia);
    porMes[dia.slice(0, 7)] = (porMes[dia.slice(0, 7)] ?? 0) + 1;
    const a = f.autor ?? "(sin nombre)";
    autores.set(a, (autores.get(a) ?? 0) + 1);
    for (const t of Object.keys(TEMAS) as Tema[]) if (TEMAS[t].test(f.texto)) temas[t]++;
    for (const i of mencionesDeEquipos(f.texto, internos)) menc.set(i, (menc.get(i) ?? 0) + 1);
  }
  const orden = <T extends { n: number; k: string }>(a: T, b: T) => b.n - a.n || a.k.localeCompare(b.k);
  return {
    mensajes: filas.length, dias: dias.size, porMes,
    porAutor: [...autores].map(([autor, n]) => ({ autor, n, k: autor })).sort(orden).map(({ autor, n }) => ({ autor, mensajes: n })),
    temas,
    internos: [...menc].map(([interno, n]) => ({ interno, n, k: interno })).sort(orden).map(({ interno, n }) => ({ interno, menciones: n })),
  };
}

/** Lo que muestra la app: solo cantidades. Sin nombres de personas ni texto de los mensajes. */
export type InformeAnonimo = {
  mensajes: number; dias: number; autores: number; repartoAutores: number[];
  porMes: { mes: string; mensajes: number }[];
  temas: { tema: string; mensajes: number }[];
  internos: { interno: string; menciones: number }[];
};
export function anonimizar(i: InformeChat): InformeAnonimo {
  return {
    mensajes: i.mensajes, dias: i.dias, autores: i.porAutor.length, repartoAutores: i.porAutor.map((a) => a.mensajes),
    porMes: Object.entries(i.porMes).sort(([a], [b]) => a.localeCompare(b)).map(([mes, mensajes]) => ({ mes, mensajes })),
    temas: Object.entries(i.temas).map(([tema, mensajes]) => ({ tema, mensajes })).sort((a, b) => b.mensajes - a.mensajes || a.tema.localeCompare(b.tema)),
    internos: i.internos,
  };
}
