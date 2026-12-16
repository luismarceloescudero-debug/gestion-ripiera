import type { Db } from "../../../tools/db.ts";

// ---------- /deshacer: cada carga del bot anota que filas toco, y quien la cargo la puede borrar (docs/specs/deshacer.md) ----------

/** Las unicas tablas que una carga puede tocar (los nombres van dentro del SQL: nunca vienen de afuera). */
const TABLAS = ["movimientos", "registros_equipo", "novedades_equipo", "jornadas", "produccion", "despachos", "stock_diario", "paradas", "consumos", "requerimientos"] as const;
export type Tabla = (typeof TABLAS)[number];
type Fila = Record<string, unknown>;
type Paso = { tabla: Tabla; id: string; antes: Fila | null; despues?: Fila | null };

const leerFila = async (db: Db, tabla: Tabla, id: string): Promise<Fila | null> =>
  (await db.query<{ f: Fila }>(`select to_jsonb(t) f from ${tabla} t where id = $1`, [id])).rows[0]?.f ?? null;

/** `dia` = el dia de hoy segun el bot (si falta, el de la base). */
export type Carga = { personaId: string; tipo: "viajes" | "flota" | "parte"; resumen: string; dia?: string };

/** Lleva la cuenta de lo que toca una carga. Antes de cambiar una fila se llama `antes`; despues de crear una, `nueva`. */
export class Anotador {
  private pasos: Paso[] = [];
  constructor(private db: Db) {}
  private ya = (tabla: Tabla, id: string) => this.pasos.some((p) => p.tabla === tabla && p.id === id);
  /** Una fila que la carga creo. */
  nueva(tabla: Tabla, id: string) {
    if (!this.ya(tabla, id)) this.pasos.push({ tabla, id, antes: null });
  }
  /** Una fila que la carga va a cambiar: se guarda como estaba (solo la primera vez). */
  async antes(tabla: Tabla, id: string) {
    if (!this.ya(tabla, id)) this.pasos.push({ tabla, id, antes: await leerFila(this.db, tabla, id) });
  }
  /** Guarda la carga con como quedo cada fila. */
  async cerrar(p: Carga) {
    if (this.pasos.length === 0) return;
    for (const x of this.pasos) x.despues = await leerFila(this.db, x.tabla, x.id);
    await this.db.query("insert into cargas_bot(persona_id, tipo, resumen, pasos, dia) values ($1,$2,$3,$4::text::jsonb, coalesce($5::date, (now() at time zone 'America/Argentina/Mendoza')::date))",
      [p.personaId, p.tipo, p.resumen.slice(0, 300), JSON.stringify(this.pasos), p.dia ?? null]);
  }
}

const enTransaccion = <T>(db: Db, fn: (tx: Db) => Promise<T>) => (db.transaccion ? db.transaccion(fn) : fn(db));

/** Corre `fn` con un anotador y guarda la carga en la misma transaccion (todo o nada). */
export function conCarga<T>(db: Db, fn: (tx: Db, a: Anotador) => Promise<T>, carga: (r: T) => Carga): Promise<T> {
  return enTransaccion(db, async (tx) => {
    const a = new Anotador(tx);
    const r = await fn(tx, a);
    await a.cerrar(carga(r));
    return r;
  });
}

/** La ultima carga de esta persona en el dia `hoy` (hora de Mendoza) que todavia no se deshizo. */
export async function ultimaCarga(db: Db, personaId: string, hoy: string): Promise<{ id: string; resumen: string } | undefined> {
  return (await db.query<{ id: string; resumen: string }>(
    `select id, resumen from cargas_bot where persona_id = $1 and deshecha_en is null
       and dia = $2::date order by creada_en desc, ctid desc limit 1`, [personaId, hoy])).rows[0];
}

class OtraCarga extends Error {}
export const CAMBIADA = "No borré nada: eso ya lo cambió otra carga después. Si hace falta, pedile al administrador.";

/** Deja cada fila como estaba antes de la carga, en orden inverso. Si una fila ya no esta como la dejo la carga, no toca nada. */
export async function deshacerCarga(db: Db, cargaId: string, personaId: string): Promise<{ ok: true; resumen: string } | { ok: false; texto: string }> {
  try {
    return await enTransaccion(db, async (tx) => {
      // Se marca primero: un doble toque deshace una sola vez.
      const c = (await tx.query<{ resumen: string; pasos: Paso[] }>(
        "update cargas_bot set deshecha_en = clock_timestamp() where id = $1 and persona_id = $2 and deshecha_en is null returning resumen, pasos", [cargaId, personaId])).rows[0];
      if (!c) return { ok: false as const, texto: "Esa carga ya estaba deshecha." };
      for (const p of [...c.pasos].reverse()) {
        if (!TABLAS.includes(p.tabla)) throw new Error(`Tabla no permitida: ${p.tabla}`);
        const igual = (await tx.query<{ ok: boolean }>(`select coalesce((select to_jsonb(t) from ${p.tabla} t where id = $1) = $2::text::jsonb, $2::text = 'null') ok`,
          [p.id, JSON.stringify(p.despues ?? null)])).rows[0].ok;
        // La jornada la comparten las cargas del dia: si otra la toco, se deja como esta.
        if (!igual && p.tabla === "jornadas") continue;
        if (!igual) throw new OtraCarga();
        if (p.antes === null && p.tabla === "jornadas") {
          await tx.query(`delete from jornadas j where id = $1 and not exists (select 1 from produccion where jornada_id = j.id) and not exists (select 1 from despachos where jornada_id = j.id)
            and not exists (select 1 from paradas where jornada_id = j.id) and not exists (select 1 from consumos where jornada_id = j.id)`, [p.id]);
        } else if (p.antes === null) {
          await tx.query(`delete from ${p.tabla} where id = $1`, [p.id]);
        } else {
          const cols = Object.keys(p.antes).filter((k) => k !== "id" && /^[a-z_]+$/.test(k)).map((k) => `"${k}"`).join(", ");
          await tx.query(`update ${p.tabla} set (${cols}) = (select ${cols} from jsonb_populate_record(null::${p.tabla}, $2::text::jsonb)) where id = $1`, [p.id, JSON.stringify(p.antes)]);
        }
      }
      await tx.query("insert into cambios_admin(persona_id, tabla, registro, accion, antes) values ($1, 'cargas_bot', $2, 'deshacer', $3::text::jsonb)",
        [personaId, cargaId, JSON.stringify(c.pasos)]);
      return { ok: true as const, resumen: c.resumen };
    });
  } catch (e) {
    if (e instanceof OtraCarga) return { ok: false, texto: CAMBIADA };
    throw e;
  }
}
