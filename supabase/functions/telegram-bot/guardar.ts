import type { Evento } from "../../../core/interprete.ts";
import type { Db } from "../../../tools/db.ts";

/** `planta` es la planta de la ripiera ("" si solo hay requerimientos de plantas de hormigon). `texto` es lo que escribio la persona. */
export type GuardarParams = { personaId: string; planta: string; fecha: string; eventos: Evento[]; horasJornada?: number; texto?: string; hoy?: string };
type Resultado = { guardados: number; omitidos: string[] };

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
const hora = (h: string) => h.padStart(5, "0");

const diaSiguiente = (fecha: string) => new Date(Date.parse(`${fecha}T12:00:00Z`) + 86400000).toISOString().slice(0, 10);

/** Requerimientos de plantas de hormigon: la fecha objetivo por defecto es el dia siguiente al informe; una fecha ya pasada se descarta. */
async function guardarRequerimientos(db: Db, p: GuardarParams, eventos: Extract<Evento, { tipo: "requerimiento" }>[], a: Anotador): Promise<Resultado> {
  const nombre = (await db.query<{ nombre: string }>("select nombre from personas where id = $1", [p.personaId])).rows[0]?.nombre ?? "Sin nombre";
  // Sin nombre de planta en el texto: la ultima que informo esta persona (asi un segundo mensaje no se suma al primero), o su propio nombre.
  const quien = (await db.query<{ p: string }>("select planta_hormigon p from requerimientos where persona_id = $1 order by creada_en desc, ctid desc limit 1", [p.personaId])).rows[0]?.p ?? nombre;
  let guardados = 0;
  const omitidos: string[] = [];
  for (const e of eventos) {
    const fecha = e.fecha ?? diaSiguiente(p.fecha);
    if (fecha > new Date(Date.parse(`${p.fecha}T12:00:00Z`) + 60 * 86400000).toISOString().slice(0, 10)) { omitidos.push(`El requerimiento era para el ${fecha}, que está demasiado lejos`); continue; }
    if (fecha < p.fecha) { omitidos.push(`El requerimiento era para el ${fecha}, que ya pasó`); continue; }
    const r = await db.query<{ id: string }>(
      `insert into requerimientos(fecha_objetivo, planta_hormigon, concepto, material, viajes, m3_hormigon, texto_original, persona_id)
       values ($1,$2,$3,$4,$5,$6,$7,$8) returning id`,
      [fecha, e.planta?.trim() || quien, e.concepto, e.m3Hormigon !== undefined ? null : e.material ?? null, e.m3Hormigon !== undefined ? null : e.viajes ?? null,
        e.m3Hormigon ?? null, p.texto?.slice(0, 500) ?? null, p.personaId]);
    a.nueva("requerimientos", r.rows[0].id);
    guardados++;
  }
  return { guardados, omitidos };
}

/** Guarda los eventos de la jornada de una planta de la ripiera. Lo que no se puede guardar con seguridad se omite y se informa. */
async function guardarJornada(db: Db, p: GuardarParams, a: Anotador): Promise<Resultado> {
  const plantas = await db.query<{ id: string; nombre: string }>("select id, nombre from plantas");
  const planta = plantas.rows.find((x) => norm(x.nombre) === norm(p.planta));
  if (!planta) throw new Error(`Planta desconocida: ${p.planta}`);
  const mats = (await db.query<{ id: string; nombre: string }>("select id, nombre from materiales")).rows;
  const material = (nombre: string) => mats.find((m) => norm(m.nombre) === norm(nombre))?.id;

  const ya = (await db.query<{ id: string }>("select id from jornadas where planta_id = $1 and fecha = $2 and turno = 'dia'", [planta.id, p.fecha])).rows[0];
  if (ya) await a.antes("jornadas", ya.id);
  const j = await db.query<{ id: string }>(
    `insert into jornadas(planta_id, fecha, turno, informo_persona_id, horas_jornada) values ($1,$2,'dia',$3, coalesce($4::numeric, 10))
     on conflict (planta_id, fecha, turno) do update set informo_persona_id = excluded.informo_persona_id,
       horas_jornada = coalesce($4::numeric, jornadas.horas_jornada) returning id`,
    [planta.id, p.fecha, p.personaId, p.horasJornada ?? null],
  );
  const jornadaId = j.rows[0].id;
  if (!ya) a.nueva("jornadas", jornadaId);
  /** Inserta y anota la fila nueva. */
  const insertar = async (tabla: "produccion" | "despachos" | "paradas" | "consumos" | "novedades_equipo", sql: string, args: unknown[]) =>
    a.nueva(tabla, (await db.query<{ id: string }>(`${sql} returning id`, args)).rows[0].id);

  const equipoId = async (nombre?: string): Promise<string | null> => {
    if (!nombre?.trim()) return null;
    const interno = nombre.trim().toUpperCase();
    await db.query("insert into equipos(interno, tipo) values ($1,'PLANTA') on conflict (interno) do nothing", [interno]);
    return (await db.query<{ id: string }>("select id from equipos where upper(interno) = $1", [interno])).rows[0].id;
  };

  let guardados = 0;
  const omitidos: string[] = [];
  for (const e of p.eventos) {
    switch (e.tipo) {
      case "produccion": case "despacho": case "stock": {
        const mid = material(e.material);
        if (!mid) { omitidos.push(`Material desconocido: ${e.material}`); break; }
        if (e.tipo === "produccion") {
          await insertar("produccion", "insert into produccion(jornada_id, material_id, cantidad, unidad, tn) values ($1,$2,$3,$4,$5)",
            [jornadaId, mid, e.cantidad, e.unidad, e.unidad === "tn" ? e.cantidad : null]);
        } else if (e.tipo === "despacho") {
          await insertar("despachos", "insert into despachos(jornada_id, material_id, bateas) values ($1,$2,$3)", [jornadaId, mid, e.cantidad]);
        } else {
          const st = (await db.query<{ id: string }>("select id from stock_diario where planta_id = $1 and fecha = $2 and material_id = $3", [planta.id, p.fecha, mid])).rows[0];
          if (st) await a.antes("stock_diario", st.id);
          const r = await db.query<{ id: string }>(
            `insert into stock_diario(planta_id, fecha, material_id, m3) values ($1,$2,$3,$4)
             on conflict (planta_id, fecha, material_id) do update set m3 = excluded.m3 returning id`,
            [planta.id, p.fecha, mid, e.cantidad]);
          if (!st) a.nueva("stock_diario", r.rows[0].id);
        }
        guardados++;
        break;
      }
      case "parada": {
        if (!e.desde || !e.hasta) { omitidos.push("Parada sin horario completo"); break; }
        const desde = new Date(`${p.fecha}T${hora(e.desde)}:00-03:00`);
        let hasta = new Date(`${p.fecha}T${hora(e.hasta)}:00-03:00`);
        if (hasta <= desde) hasta = new Date(hasta.getTime() + 24 * 3600 * 1000); // cruza la medianoche
        await insertar("paradas", "insert into paradas(jornada_id, desde, hasta, motivo, equipo_id) values ($1,$2,$3,$4,$5)",
          [jornadaId, desde.toISOString(), hasta.toISOString(), e.motivo, await equipoId(e.equipo)]);
        guardados++;
        break;
      }
      case "rotura": {
        const eid = await equipoId(e.equipo);
        if (e.estado === "operativo") {
          for (const n of (await db.query<{ id: string }>("select id from novedades_equipo where equipo_id = $1 and cerrada_en is null", [eid])).rows) await a.antes("novedades_equipo", n.id);
          await db.query("update novedades_equipo set cerrada_en = now() where equipo_id = $1 and cerrada_en is null", [eid]);
        } else {
          await insertar("novedades_equipo", "insert into novedades_equipo(equipo_id, tipo, estado) values ($1,'rotura',$2)", [eid, e.estado]);
        }
        guardados++;
        break;
      }
      case "combustible":
        await insertar("consumos", "insert into consumos(jornada_id, equipo_id, tipo, cantidad, unidad) values ($1,$2,'combustible',$3,'litros')",
          [jornadaId, await equipoId(e.equipo), e.litros]);
        guardados++;
        break;
    }
  }
  return { guardados, omitidos };
}

async function guardarDentro(db: Db, p: GuardarParams, an: Anotador): Promise<Resultado> {
  const reqs = p.eventos.filter((e): e is Extract<Evento, { tipo: "requerimiento" }> => e.tipo === "requerimiento");
  const resto = p.eventos.filter((e) => e.tipo !== "requerimiento");
  const a = resto.length > 0 || reqs.length === 0 ? await guardarJornada(db, { ...p, eventos: resto }, an) : { guardados: 0, omitidos: [] };
  const b = await guardarRequerimientos(db, p, reqs, an);
  return { guardados: a.guardados + b.guardados, omitidos: [...a.omitidos, ...b.omitidos] };
}

export type ViajesParams = { fecha: string; camion: string; viajes: { origen: string; destino: string; cantidad: number }[]; personaId: string };
// En /viajes la fecha es la de hoy (la pone el bot).
const ddmm = (fecha: string) => `${fecha.slice(8, 10)}/${fecha.slice(5, 7)}`;

/** Viajes de un volcador en `movimientos` (interno = camion; origen y destino = lugares). El mismo camion, dia, origen y destino no se duplica: queda la cantidad nueva. */
export function guardarViajes(db: Db, p: ViajesParams): Promise<{ nuevos: number; reemplazados: number }> {
  const hacer = async (tx: Db, a: Anotador) => {
    let nuevos = 0, reemplazados = 0;
    for (const v of p.viajes) {
      const args = [p.fecha, p.camion, v.origen.toLowerCase(), v.destino.toLowerCase(), v.cantidad];
      const ya = (await tx.query<{ id: string }>("select id from movimientos where fecha = $1 and interno = $2 and origen = $3 and destino = $4 and unidad = 'viajes'", args.slice(0, 4))).rows;
      if (ya.length) {
        for (const f of ya) await a.antes("movimientos", f.id);
        await tx.query("update movimientos set cantidad = $5, nota = 'bot /viajes' where fecha = $1 and interno = $2 and origen = $3 and destino = $4 and unidad = 'viajes'", args);
        reemplazados++;
        continue;
      }
      a.nueva("movimientos", (await tx.query<{ id: string }>("insert into movimientos(fecha, interno, origen, destino, cantidad, unidad, nota) values ($1, $2, $3, $4, $5, 'viajes', 'bot /viajes') returning id", args)).rows[0].id);
      nuevos++;
    }
    return { nuevos, reemplazados };
  };
  const total = p.viajes.reduce((s, v) => s + v.cantidad, 0);
  const resumen = `${total} viajes de ${p.camion} (${p.viajes.map((v) => `${v.origen} → ${v.destino}: ${v.cantidad}`).join("; ")}), ${ddmm(p.fecha)}`;
  return conCarga(db, hacer, () => ({ personaId: p.personaId, tipo: "viajes", resumen, dia: p.fecha }));
}

/** Guarda todo o nada: si un evento falla a la mitad, se deshace la jornada completa. */
export function guardarEventos(db: Db, p: GuardarParams): Promise<Resultado> {
  const donde = p.planta ? `parte de ${p.planta}` : "requerimiento";
  return conCarga(db, (tx, a) => guardarDentro(tx, p, a), (r) => ({ personaId: p.personaId, tipo: "parte", dia: p.hoy, resumen: `${donde} del ${ddmm(p.fecha)}: ${r.guardados} dato(s)` }));
}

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
