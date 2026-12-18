// Lee las guias de Mineria (SOLO LECTURA en Mineria) y las guarda en `guias` de Supabase sin duplicar (por guia_id).
// Uso:  npx tsx --env-file=.env tools/cargar-guias-minero.ts [--simular] [--vigia] [--n=5000]
//   --vigia    solo revisa que la API siga igual (login + 50 guias); no usa la base. Sale con error si algo cambio.
//   --simular  hace todo menos escribir en la base.
// Usuario y clave: GUIAS_EMAIL y GUIAS_PASSWORD (variables, o privado/guias.env). Nunca se imprimen.
import postgres from "postgres";
import { existsSync, readFileSync } from "node:fs";
import { conEjesDelVehiculo, ErrorMinero, guiaAFila, masRecientes, revisarForma, traerGuiasMinero, type FilaGuia, type GuiaMinero } from "./minero";

function credencial(nombre: "GUIAS_EMAIL" | "GUIAS_PASSWORD"): string {
  if (process.env[nombre]) return process.env[nombre]!;
  const ruta = process.env.GUIAS_ENV ?? "privado/guias.env";
  if (existsSync(ruta)) {
    const m = readFileSync(ruta, "utf8").match(new RegExp(`^${nombre}=(.+)$`, "m"));
    if (m) return m[1].trim();
  }
  throw new Error(`Falta ${nombre}: la pone el dueño (variable de entorno o privado/guias.env).`);
}

const bandera = (n: string) => process.argv.includes(`--${n}`);
const nArg = process.argv.find((a) => a.startsWith("--n="));
const n = bandera("vigia") ? 50 : Number(nArg?.slice(4) ?? 5000);

try {
  const crudo = await traerGuiasMinero(credencial("GUIAS_EMAIL"), credencial("GUIAS_PASSWORD"), n);
  // El vigia mira las 50 mas recientes: las guias viejas (hasta mediados de junio) traen otro formato y es normal.
  const forma = Array.isArray(crudo) ? revisarForma(masRecientes(crudo as GuiaMinero[], 50)) : revisarForma(crudo);
  for (const a of forma.avisos) console.warn(`AVISO: ${a}`);
  if (!forma.ok) {
    console.error("VIGIA: la respuesta de Mineria cambio. NO se guardo nada.\n- " + forma.problemas.join("\n- "));
    process.exit(1);
  }
  const guias = crudo as GuiaMinero[];
  console.log(`Mineria respondio con ${guias.length} guias y la forma esperada.`);
  if (bandera("vigia")) process.exit(0);
  if (guias.length >= n) console.warn(`AVISO: llegaron ${guias.length} guias, justo el tope pedido (${n}): puede haber mas viejas. Repetir con --n mas grande.`);

  const filas: FilaGuia[] = [];
  const rechazadas = new Map<string, number>();
  for (const g of guias) {
    const f = guiaAFila(g);
    if ("motivo" in f) rechazadas.set(f.motivo, (rechazadas.get(f.motivo) ?? 0) + 1);
    else filas.push(f);
  }
  const fechas = filas.map((f) => f.fecha).sort();
  console.log(`Validas: ${filas.length} (del ${fechas[0]} al ${fechas.at(-1)}), ${filas.reduce((s, f) => s + f.tn, 0).toFixed(1)} tn en total.`);
  for (const [m, c] of rechazadas) console.log(`  rechazadas (${m}): ${c}`);

  // Los ejes (y el tope) salen del VEHICULO de la flota, no de lo que dice la guia. La base se lee aun simulando (solo lectura).
  const sql = postgres(process.env.DATABASE_URL!, { max: 1 });
  try {
    const equipos = await sql`select interno, dominio, ejes from equipos where dominio is not null`;
    const porPatente = new Map(equipos.map((e) => [String(e.dominio).replace(/\s/g, "").toUpperCase(), { interno: String(e.interno), ejes: e.ejes === null ? null : Number(e.ejes) }]));
    const conVehiculo: FilaGuia[] = [];
    const desconocidas = new Map<string, number>();
    for (const f of filas) {
      const r = conEjesDelVehiculo(f, porPatente);
      if ("desconocido" in r) desconocidas.set(r.desconocido, (desconocidas.get(r.desconocido) ?? 0) + 1);
      else conVehiculo.push(r);
    }
    if (desconocidas.size) {
      console.log(`  vehiculo desconocido (no es de la flota o no tiene ejes cargados; se saltean, preguntar al dueño): ${[...desconocidas.values()].reduce((a, b) => a + b, 0)} guias`);
      for (const [p, c] of [...desconocidas].sort((a, b) => b[1] - a[1])) console.log(`    ${p}: ${c}`);
    }
    const dudosas = conVehiculo.filter((f) => f.duda);
    const porEjes = conVehiculo.filter((f) => f.duda?.includes("no coinciden con el conjunto")).length;
    console.log(`  con duda (se guardan marcadas y los cruces las ignoran): ${dudosas.length} (${porEjes} por ejes distintos al conjunto); buenas: ${conVehiculo.length - dudosas.length}`);
    const ejesOk = new Set((await sql`select ejes from configuraciones_eje`).map((r) => Number(r.ejes)));
    const aGuardar = conVehiculo.filter((f) => ejesOk.has(f.ejes));
    if (aGuardar.length < conVehiculo.length) console.log(`  sin configuracion de ejes en la base (falta aplicar una migracion): ${conVehiculo.length - aGuardar.length} (se saltean)`);
    if (bandera("simular")) { console.log(`Simulacion: se guardarian ${aGuardar.length}; no se escribio nada.`); process.exit(0); }
    const antes = (await sql`select count(*)::int n from guias`)[0].n as number;
    await sql.begin(async (tx) => {
      for (const f of aGuardar) {
        await tx`insert into guias (guia_id, numero, patente, batea, ejes, tn, bruto_tn, tara_tn, fecha, hora, duda, mineral, origen, destino, depto, provincia_destino, actualizada_en)
          values (${f.guia_id}, ${f.numero}, ${f.patente}, ${f.batea}, ${f.ejes}, ${f.tn}, ${f.bruto_tn}, ${f.tara_tn}, ${f.fecha}, ${f.hora}, ${f.duda}, ${f.mineral}, ${f.origen}, ${f.destino}, ${f.depto}, ${f.provincia_destino}, now())
          on conflict (guia_id) do update set numero = excluded.numero, patente = excluded.patente, batea = excluded.batea, ejes = excluded.ejes, tn = excluded.tn,
            bruto_tn = excluded.bruto_tn, tara_tn = excluded.tara_tn, fecha = excluded.fecha, hora = excluded.hora, duda = excluded.duda, mineral = excluded.mineral, origen = excluded.origen,
            destino = excluded.destino, depto = excluded.depto, provincia_destino = excluded.provincia_destino, actualizada_en = now()`;
      }
    });
    const despues = (await sql`select count(*)::int n from guias`)[0].n as number;
    console.log(`Listo: ${aGuardar.length} guias procesadas, ${despues - antes} nuevas, ${aGuardar.length - (despues - antes)} ya estaban (actualizadas).`);
  } finally { await sql.end(); }
} catch (e) {
  const msg = (e instanceof Error ? e.message : String(e)).replace(/postgres(ql)?:\/\/\S+/g, "<url>");
  console.error(e instanceof ErrorMinero && e.caido ? `Mineria no responde (reintentar mas tarde): ${msg}` : `Error: ${msg}`);
  process.exit(1);
}
