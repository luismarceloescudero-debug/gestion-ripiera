// Carga en `pesadas` los aridos de la balanza Epsilon (SOLO LECTURA en la balanza; escribe solo en Supabase).
// Uso: EPSILON_TOKEN=<clave> npx tsx --env-file=.env tools/cargar-pesadas-epsilon.ts [--desde=YYYY-MM-DD] [--hasta=YYYY-MM-DD] [--aplicar]
//   Sin --aplicar es SIMULACION: no escribe nada. Con --aplicar inserta en una transaccion (todo o nada), sin duplicar por `numero`.
// La clave la pone el dueño (EPSILON_TOKEN o privado/epsilon.env). Nunca se imprime ni se guarda.
import postgres from "postgres";
import { existsSync, readFileSync } from "node:fs";
import type { Db } from "./db";
import { esArido, ticketAPesada, traerTickets, type PesadaEpsilon } from "./epsilon";

export type ResultadoCarga = { aridos: number; yaEstaban: number; nuevas: number; manuales: number; desde: string | null; hasta: string | null; aplicado: boolean };

const SIN_DATO = "sin dato";

/** Solo los aridos con pesos validos (el hormigon, el cemento y lo demas no van). */
export function soloAridos(pesadas: PesadaEpsilon[]): PesadaEpsilon[] {
  return pesadas.filter((p) => esArido(p.producto) && p.netoKg > 0);
}

/** Inserta lo que falta. En simulacion solo cuenta. `on conflict (numero) do nothing`: una pesada que ya esta no se toca. */
export async function cargarPesadas(db: Db, pesadas: PesadaEpsilon[], aplicar: boolean): Promise<ResultadoCarga> {
  const aridos = soloAridos(pesadas);
  const fechas = aridos.map((p) => p.inicio).sort();
  const base = { aridos: aridos.length, manuales: aridos.filter((p) => p.manual).length, desde: fechas[0]?.slice(0, 10) ?? null, hasta: fechas.at(-1)?.slice(0, 10) ?? null };
  const numeros = aridos.map((p) => p.ticket);
  const hay = numeros.length
    ? (await db.query<{ numero: number }>("select numero from pesadas where numero = any($1::int[])", [numeros])).rows.length
    : 0;
  if (!aplicar) return { ...base, yaEstaban: hay, nuevas: aridos.length - hay, aplicado: false };

  const insertar = async (d: Db) => {
    let n = 0;
    for (let i = 0; i < aridos.length; i += 500) { // de a 500 filas por consulta: son decenas de miles
      const lote = aridos.slice(i, i + 500);
      const params = lote.flatMap((p) => [p.ticket, p.movimiento, p.producto, p.patente, p.chofer ?? SIN_DATO, p.inicio, p.fin, p.brutoKg, p.taraKg, p.netoKg]);
      const valores = lote.map((_, k) => `(${Array.from({ length: 10 }, (_, j) => `$${k * 10 + j + 1}`).join(",")})`).join(",");
      const r = await d.query<{ numero: number }>(
        `insert into pesadas(numero, movimiento, producto, patente, chofer, apertura, cierre, bruto_kg, tara_kg, neto_kg)
         values ${valores} on conflict (numero) do nothing returning numero`, params);
      n += r.rows.length;
    }
    return n;
  };
  const nuevas = db.transaccion ? await db.transaccion(insertar) : await insertar(db);
  return { ...base, yaEstaban: aridos.length - nuevas, nuevas, aplicado: true };
}

function token(): string {
  if (process.env.EPSILON_TOKEN) return process.env.EPSILON_TOKEN;
  const ruta = process.env.EPSILON_ENV ?? "privado/epsilon.env";
  if (existsSync(ruta)) {
    const m = readFileSync(ruta, "utf8").match(/^EPSILON_TOKEN=(.+)$/m);
    if (m) return m[1].trim();
  }
  throw new Error("Falta la clave: definir EPSILON_TOKEN o privado/epsilon.env (la pone el dueño).");
}

/** Parte un rango en meses (la balanza se pone muy lenta con rangos de años: cada pagina profunda tarda ~40 s). */
export function mesesEntre(desde: string, hasta: string): [string, string][] {
  const out: [string, string][] = [];
  let y = Number(desde.slice(0, 4)), m = Number(desde.slice(5, 7));
  for (;;) {
    const ini = `${y}-${String(m).padStart(2, "0")}-01`;
    const fin = new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
    out.push([ini < desde ? desde : ini, fin > hasta ? hasta : fin]);
    if (fin >= hasta) return out;
    if (++m > 12) { m = 1; y++; }
  }
}

const arg = (n: string) => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3);

async function main() {
  const aplicar = process.argv.includes("--aplicar");
  const desde = arg("desde") ?? new Date(Date.now() - 30 * 86400_000).toISOString().slice(0, 10);
  const hasta = arg("hasta") ?? new Date().toISOString().slice(0, 10);
  const porId = new Map<string, Awaited<ReturnType<typeof traerTickets>>[number]>();
  for (const [a, b] of mesesEntre(desde, hasta)) {
    for (const t of await traerTickets(process.env.EPSILON_URL ?? "http://192.168.1.90:4000/", token(), a, b)) porId.set(t.id, t);
    console.log(`  ${a.slice(0, 7)}: acumulados ${porId.size} tickets`);
  }
  const tickets = [...porId.values()];
  const cerradas = tickets.map(ticketAPesada).filter((p): p is PesadaEpsilon => p !== null);
  console.log(`Epsilon ${desde} a ${hasta}: ${tickets.length} tickets, ${cerradas.length} cerrados con los dos pesos.`);
  const sql = postgres(process.env.DATABASE_URL!, { max: 1 });
  try {
    const db: Db = {
      query: async (q, params) => ({ rows: (await sql.unsafe(q, params as never[])) as never }),
      transaccion: (fn) => sql.begin((tx) => fn({ query: async (q, params) => ({ rows: (await tx.unsafe(q, params as never[])) as never }) })) as never,
    };
    const r = await cargarPesadas(db, cerradas, aplicar);
    console.log(`${aplicar ? "CARGA REAL" : "SIMULACION (no se escribio nada; agregar --aplicar)"}: aridos ${r.aridos} (fechas ${r.desde} a ${r.hasta}), manuales ${r.manuales}.`);
    console.log(`  ${aplicar ? "entraron" : "entrarian"}: ${r.nuevas}; ya estaban: ${r.yaEstaban}.`);
  } finally { await sql.end(); }
}

if (process.argv[1]?.endsWith("cargar-pesadas-epsilon.ts")) {
  main().catch((e) => { console.error((e instanceof Error ? e.message : String(e)).replace(/postgres(ql)?:\/\/\S+/g, "<url>")); process.exit(1); });
}
