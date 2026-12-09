// Consulta de solo lectura contra la base, para revisar datos sin riesgo de cambiarlos.
// Uso: npx tsx --env-file=<ruta al .env> tools/consultar.ts "<select ...>". Nunca imprime la URL de la base.
import postgres from "postgres";
const sql = postgres(process.env.DATABASE_URL!, { max: 1 });
try {
  const filas = await sql.begin("read only", (tx) => tx.unsafe(process.argv[2]));
  console.log(JSON.stringify(filas, null, 1));
} catch (e) {
  console.error((e instanceof Error ? e.message : String(e)).replace(/postgres(ql)?:\/\/\S+/g, "<url>"));
} finally { await sql.end(); }
