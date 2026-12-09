import type { Db } from "../../../tools/db.ts";
import { armarDia, textoDia, type DiaRequerimiento, type FilaRequerimiento } from "../../../core/requerimiento.ts";

/** Lee lo informado para una fecha, las recetas vigentes y lo producido ese dia (todas las plantas) y arma el requerimiento. */
export async function cargarDia(db: Db, fecha: string): Promise<DiaRequerimiento> {
  const filas = (await db.query<{ planta: string; concepto: "requerido" | "en_planta"; material: string | null; viajes: string | number | null; m3: string | number | null; creada: Date | string }>(
    `select planta_hormigon as planta, concepto, material, viajes, m3_hormigon as m3, creada_en as creada
       from requerimientos where fecha_objetivo = $1 order by creada_en, ctid`, [fecha])).rows;
  const recetas = (await db.query<{ material: string; m3: string | number }>("select material, m3_por_m3 as m3 from recetas_hormigon where activo order by material")).rows;
  const produccion = (await db.query<{ material: string; cantidad: string | number; unidad: string }>(
    `select m.nombre as material, p.cantidad, p.unidad from produccion p
       join jornadas j on j.id = p.jornada_id join materiales m on m.id = p.material_id where j.fecha = $1`, [fecha])).rows;
  const num = (v: string | number | null) => (v === null ? null : Number(v));
  const aFilas: FilaRequerimiento[] = filas.map((f) => ({
    planta: f.planta, concepto: f.concepto, material: f.material, viajes: num(f.viajes), m3Hormigon: num(f.m3), creada: new Date(f.creada).toISOString(),
  }));
  return armarDia(aFilas, recetas.map((r) => ({ material: r.material, m3PorM3: Number(r.m3) })),
    produccion.map((p) => ({ material: p.material, cantidad: Number(p.cantidad), unidad: p.unidad })));
}

export const textoDeFecha = async (db: Db, fecha: string, hoy: string): Promise<string> => textoDia(await cargarDia(db, fecha), fecha, hoy);
