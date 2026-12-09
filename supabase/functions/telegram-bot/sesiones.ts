import type { Db } from "../../../tools/db.ts";

/** Una conversacion abierta hace mas de esto se considera abandonada. */
export const VENCE_SESION_MS = 6 * 3600 * 1000;

/**
 * La libreta de la conversacion de una persona con el bot (tabla sesiones_bot): en que paso va,
 * que boton ya se tomo y cuando vence. Es el unico lugar que lee o escribe sesiones_bot.
 */
export type Libreta<S> = {
  /** La conversacion abierta, o null si no hay o vencio. */
  leer(): Promise<S | null>;
  /** Guarda el paso nuevo sin olvidar el ultimo boton tomado (para que el doble toque siga frenado). */
  guardar(estado: S): Promise<void>;
  /** Termina la conversacion. */
  cerrar(): Promise<void>;
  /**
   * Doble toque: true si este boton (clave chat:mensaje:texto) se toma por primera vez y hay que procesarlo,
   * false si ya se habia tomado. Sin conversacion abierta siempre es true. Es una sola sentencia atomica.
   */
  tomarBoton(clave: string): Promise<boolean>;
  /** Cierra la conversacion de un solo golpe y dice si estaba: un doble toque en SÍ no aplica dos veces. */
  tomarParaAplicar(): Promise<boolean>;
};

export function libreta<S>(db: Db, personaId: string, ahora: Date): Libreta<S> {
  const leer = async () => {
    const r = await db.query<{ estado: S }>(
      "select estado from sesiones_bot where persona_id = $1 and actualizado_en > $2",
      [personaId, new Date(ahora.getTime() - VENCE_SESION_MS).toISOString()],
    );
    return r.rows[0]?.estado ?? null;
  };
  return {
    leer,
    async guardar(estado) {
      await db.query(
        `insert into sesiones_bot(persona_id, estado, actualizado_en) values ($1,$2::text::jsonb,$3)
         on conflict (persona_id) do update set estado = excluded.estado || coalesce(jsonb_strip_nulls(jsonb_build_object('ultimo_boton', sesiones_bot.estado->'ultimo_boton')), '{}'::jsonb), actualizado_en = excluded.actualizado_en`,
        [personaId, JSON.stringify(estado), ahora.toISOString()],
      );
    },
    async cerrar() {
      await db.query("delete from sesiones_bot where persona_id = $1", [personaId]);
    },
    async tomarBoton(clave) {
      if (!(await leer())) return true;
      const toma = await db.query(
        "update sesiones_bot set estado = jsonb_set(estado, '{ultimo_boton}', to_jsonb($2::text)) where persona_id = $1 and coalesce(estado->>'ultimo_boton', '') <> $2 returning 1",
        [personaId, clave],
      );
      return toma.rows.length > 0;
    },
    async tomarParaAplicar() {
      const r = await db.query("delete from sesiones_bot where persona_id = $1 returning persona_id", [personaId]);
      return r.rows.length > 0;
    },
  };
}
