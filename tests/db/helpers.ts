import { PGlite } from "@electric-sql/pglite";
import { readdirSync, readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import type { Db } from "../../tools/db";

const RAIZ = join(import.meta.dirname, "..", "..");

// Una sola base por archivo de tests: crear una nueva por test agota la memoria (cada PGlite es un Postgres completo en WASM).
let compartida: PGlite | undefined;

/** Cierra la base compartida (se llama al terminar cada archivo de tests). */
export async function cerrarTodas(): Promise<void> {
  await compartida?.close().catch(() => undefined);
  compartida = undefined;
}

/** Base Postgres en memoria, limpia y con todas las migraciones y el seed aplicados. */
export async function nuevaDb(): Promise<PGlite> {
  if (!compartida) {
    const db = new PGlite();
    // Misma forma que la conexion real: transacciones de todo o nada.
    Object.assign(db, { transaccion: <T>(fn: (tx: Db) => Promise<T>) => db.transaction((tx) => fn(tx as unknown as Db)) });
    compartida = db;
  }
  const db = compartida;
  await db.exec("drop schema if exists public cascade; create schema public;");
  const dir = join(RAIZ, "supabase", "migrations");
  if (existsSync(dir)) {
    for (const f of readdirSync(dir).filter((x) => x.endsWith(".sql")).sort()) {
      await db.exec(readFileSync(join(dir, f), "utf8"));
    }
  }
  const seed = join(RAIZ, "supabase", "seed.sql");
  if (existsSync(seed)) await db.exec(readFileSync(seed, "utf8"));
  return db;
}
