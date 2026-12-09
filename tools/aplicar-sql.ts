import type { Db } from "./db";

/** Base que ademas puede ejecutar varias sentencias juntas (PGlite y postgres.js lo hacen). */
export type DbScript = Db & { exec(sql: string): Promise<unknown> };

/**
 * Aplica archivos SQL en orden y anota cuales ya se aplicaron, asi se puede correr las veces que haga falta.
 * Un archivo con `siempre` se aplica en cada corrida (debe poder repetirse): sirve para las politicas, que tienen que cubrir tambien las tablas nuevas.
 * Cada archivo va en una sola tanda (una transaccion implicita): o se aplica entero junto con su anotacion, o nada.
 */
export async function aplicarSql(db: DbScript, archivos: { nombre: string; sql: string; siempre?: boolean }[]): Promise<{ aplicados: string[]; omitidos: string[] }> {
  await db.exec("create table if not exists _aplicadas (nombre text primary key, aplicada_en timestamptz not null default now())");
  const hechos = new Set((await db.query<{ nombre: string }>("select nombre from _aplicadas")).rows.map((r) => r.nombre));
  const aplicados: string[] = [];
  const omitidos: string[] = [];
  for (const a of archivos) {
    if (hechos.has(a.nombre) && !a.siempre) { omitidos.push(a.nombre); continue; }
    const nombre = a.nombre.replace(/'/g, "''");
    await db.exec(`${a.sql}\n;insert into _aplicadas(nombre) values ('${nombre}') on conflict (nombre) do update set aplicada_en = now();`);
    aplicados.push(a.nombre);
  }
  return { aplicados, omitidos };
}
