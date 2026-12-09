import type { Db } from "../../../tools/db.ts";
import { describirRegistro, type RegistroTexto } from "../../../core/flota.ts";

// ---------- datos de /flota: consultas y guardado ----------

/** Minusculas y sin tildes, para comparar tipos de equipo. */
const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

export type EstadoRotura = "fuera_de_servicio" | "en_reparacion" | "operativo";
export type NuevoRegistro = {
  equipoId: string; fecha: string; tipo: RegistroTexto["tipo"]; personaId: string;
  cantidad?: number; unidad?: string; servicio?: string; km?: number; horas?: number; nota?: string;
};

/** Cuantos equipos hay por tipo y cuantos tuvieron alguna carga en `fecha`. */
export async function resumenPorTipo(db: Db, fecha: string): Promise<{ tipo: string; total: number; hoy: number }[]> {
  const r = await db.query<{ tipo: string; total: number; hoy: number }>(
    `select e.tipo, count(*)::int as total,
            (count(*) filter (where exists (select 1 from registros_equipo r where r.equipo_id = e.id and r.fecha = $1)))::int as hoy
       from equipos e where e.activo group by e.tipo order by total desc, e.tipo`, [fecha]);
  return r.rows;
}

export async function equiposDelTipo(db: Db, tipo: string, fecha: string): Promise<{ id: string; interno: string; hoy: boolean }[]> {
  const r = await db.query<{ id: string; interno: string; hoy: boolean }>(
    `select e.id, e.interno, exists (select 1 from registros_equipo r where r.equipo_id = e.id and r.fecha = $2) as hoy
       from equipos e where e.activo and e.tipo = $1 order by e.interno`, [tipo, fecha]);
  return r.rows;
}

export async function datosEquipo(db: Db, equipoId: string, fecha: string): Promise<{ id: string; interno: string; tipo: string; hoy: string[]; ultima: { km: number | null; horas: number | null } } | null> {
  const e = (await db.query<{ id: string; interno: string; tipo: string }>("select id, interno, tipo from equipos where id = $1 and activo", [equipoId])).rows[0];
  if (!e) return null;
  const hoy = await db.query<{ tipo: RegistroTexto["tipo"]; cantidad: number | null; servicio: string | null; km: number | null; horas: number | null; nota: string | null }>(
    `select tipo, cantidad::float8 as cantidad, servicio, km::float8 as km, horas::float8 as horas, nota
       from registros_equipo where equipo_id = $1 and fecha = $2 order by creada_en, ctid`, [equipoId, fecha]);
  const ultimo = async (col: "km" | "horas") =>
    (await db.query<{ v: number }>(`select ${col}::float8 as v from registros_equipo where equipo_id = $1 and ${col} is not null order by fecha desc, creada_en desc, ctid desc limit 1`, [equipoId])).rows[0]?.v ?? null;
  return { ...e, hoy: hoy.rows.map(describirRegistro), ultima: { km: await ultimo("km"), horas: await ultimo("horas") } };
}

export async function existeEquipo(db: Db, equipoId: string): Promise<boolean> {
  return (await db.query("select 1 from equipos where id = $1 and activo", [equipoId])).rows.length > 0;
}

/** Servicios activos de un tipo de equipo (compara sin tildes ni mayusculas); un servicio escrito dos veces sale una sola. */
export async function tiposServiceDe(db: Db, tipoEquipo: string): Promise<string[]> {
  const r = await db.query<{ tipo_equipo: string; nombre: string }>("select tipo_equipo, nombre from tipos_service where activo order by nombre");
  const vistos = new Set<string>();
  return r.rows.filter((x) => norm(x.tipo_equipo) === norm(tipoEquipo)).map((x) => x.nombre).filter((n) => !vistos.has(norm(n)) && vistos.add(norm(n)));
}

export async function guardarRegistro(db: Db, r: NuevoRegistro): Promise<void> {
  await db.query(
    `insert into registros_equipo(equipo_id, fecha, tipo, cantidad, unidad, servicio, km, horas, nota, persona_id)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
    [r.equipoId, r.fecha, r.tipo, r.cantidad ?? null, r.unidad ?? null, r.servicio ?? null, r.km ?? null, r.horas ?? null, r.nota ?? null, r.personaId]);
}

/**
 * Una rotura abre la novedad del equipo (lo que ya lee el resumen diario) y queda como carga de hoy.
 * Igual que /jornada: "operativo" cierra lo que haya abierto; cualquier otro estado cierra lo anterior y abre uno nuevo.
 */
export async function guardarRotura(db: Db, p: { equipoId: string; fecha: string; estado: EstadoRotura; nota?: string; personaId: string }): Promise<void> {
  const hacer = async (tx: Db) => {
    await tx.query("update novedades_equipo set cerrada_en = now() where equipo_id = $1 and cerrada_en is null", [p.equipoId]);
    if (p.estado !== "operativo") await tx.query("insert into novedades_equipo(equipo_id, tipo, estado, nota) values ($1,'rotura',$2,$3)", [p.equipoId, p.estado, p.nota ?? null]);
    const nota = p.estado === "operativo" ? ["Vuelve a operar", p.nota].filter(Boolean).join(": ") : p.nota;
    await guardarRegistro(tx, { equipoId: p.equipoId, fecha: p.fecha, tipo: "rotura", nota, personaId: p.personaId });
  };
  if (db.transaccion) await db.transaccion(hacer);
  else await hacer(db);
}
