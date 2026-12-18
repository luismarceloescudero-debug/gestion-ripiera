// Compara las pesadas de la balanza Epsilon con las pesadas y las guias de mineria que ya hay en la base. SOLO LECTURA: no guarda nada ni en Epsilon ni en Supabase.
// Uso: EPSILON_TOKEN=<clave> npx tsx --env-file=<ruta al .env> tools/comparar-epsilon.ts [desde YYYY-MM-DD] [hasta YYYY-MM-DD] [--detalle]
// La clave la pone el dueño (variable de entorno o archivo privado/epsilon.env con una linea EPSILON_TOKEN=...). Nunca se imprime.
import postgres from "postgres";
import { readFileSync, existsSync } from "node:fs";
import { cruzarConGuias, esArido, resumirPorCamion, ticketAPesada, traerTickets, type Guia } from "./epsilon";

function token(): string {
  if (process.env.EPSILON_TOKEN) return process.env.EPSILON_TOKEN;
  const ruta = process.env.EPSILON_ENV ?? "privado/epsilon.env";
  if (existsSync(ruta)) {
    const m = readFileSync(ruta, "utf8").match(/^EPSILON_TOKEN=(.+)$/m);
    if (m) return m[1].trim();
  }
  throw new Error("Falta la clave: definir EPSILON_TOKEN o privado/epsilon.env (la pone el dueño).");
}

const args = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const detalle = process.argv.includes("--detalle");
const hoy = new Date().toISOString().slice(0, 10);
const hasta = args[1] ?? hoy;
const desde = args[0] ?? new Date(Date.now() - 30 * 86400_000).toISOString().slice(0, 10);
const url = process.env.EPSILON_URL ?? "http://192.168.1.90:4000/";

const tickets = await traerTickets(url, token(), desde, hasta);
const cerradas = tickets.map(ticketAPesada).filter((p) => p !== null);
const aridos = cerradas.filter((p) => esArido(p.producto));
console.log(`Epsilon ${desde} a ${hasta}: ${tickets.length} tickets, ${cerradas.length} pesadas cerradas, ${aridos.length} de aridos (${cerradas.length - aridos.length} de hormigon, cemento y otros quedan afuera).`);
console.log(`  manuales: ${aridos.filter((p) => p.manual).length}; IN: ${aridos.filter((p) => p.movimiento === "IN").length}, OUT: ${aridos.filter((p) => p.movimiento === "OUT").length}`);

const sql = postgres(process.env.DATABASE_URL!, { max: 1 });
try {
  await sql.begin("read only", async (tx) => {
    const enTabla = await tx<{ numero: number }[]>`select numero from pesadas where apertura >= ${desde}::date`;
    const numeros = new Set(enTabla.map((r) => Number(r.numero)));
    const ya = aridos.filter((p) => numeros.has(p.ticket)).length;
    console.log(`Tabla pesadas: ${enTabla.length} desde ${desde}; de los aridos de Epsilon, ${ya} ya estan (por numero de ticket) y ${aridos.length - ya} faltarian.`);
    const guias = (await tx.unsafe(`select patente, fecha::text as fecha, tn::float8 as tn from guias where duda is null and fecha >= '${desde}' and fecha <= '${hasta}'`)) as unknown as Guia[];
    console.log(`Guias de mineria cargadas en el periodo: ${guias.length}${guias.length === 0 ? " (la tabla esta vacia: no hay con que cruzar; cargar las guias primero)" : ""}`);
    const cruce = cruzarConGuias(aridos, guias);
    const conGuia = cruce.filter((c) => c.tnGuia !== null);
    console.log(`Camion+dia pesados: ${cruce.length}; con guia: ${conGuia.length}; sin guia: ${cruce.length - conGuia.length}`);
    if (conGuia.length) console.log(`Diferencia balanza-guia (tn): max ${Math.max(...conGuia.map((c) => Math.abs(c.difTn!))).toFixed(1)}`);
    if (process.argv.includes("--camiones")) for (const c of resumirPorCamion(cruce)) console.log(`${c.patente}: ${c.dias} dias (${c.diasConGuia} con guia, ${c.diasSinGuia} sin) balanza=${c.tnBalanza} tn; en dias con guia balanza=${c.tnBalanzaConGuia} vs guia=${c.tnGuia} tn`);
    if (detalle) for (const c of cruce) console.log(`${c.dia} ${c.patente} pesadas=${c.pesadas} balanza=${c.tnBalanza} guia=${c.tnGuia ?? "-"}`);
  });
} catch (e) {
  console.error((e instanceof Error ? e.message : String(e)).replace(/postgres(ql)?:\/\/\S+/g, "<url>"));
  process.exitCode = 1;
} finally { await sql.end(); }
