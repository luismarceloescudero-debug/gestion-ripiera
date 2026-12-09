/** Interfaz minima de base de datos: la cumplen PGlite (tests) y el cliente pg de Supabase. */
export interface Db {
  query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<{ rows: T[] }>;
  /** Si existe, ejecuta `fn` dentro de una transaccion: todo o nada. */
  transaccion?<T>(fn: (tx: Db) => Promise<T>): Promise<T>;
}
