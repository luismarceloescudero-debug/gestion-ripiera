import type { Db } from "./db";
import { normalizarInterno } from "./informe-chat";

export type Destino = { equipo: string } | { persona: string };
export type EtiquetaFila = { destino: string; tipo: "equipo" | "persona"; texto: string; grupo: string | null };

/** Pone una etiqueta de texto libre a un equipo (por interno, tal cual o sin guion) o a una persona (por nombre exacto). */
export async function etiquetar(db: Db, destino: Destino, texto: string, grupo?: string): Promise<void> {
  if (texto.trim() === "") throw new Error("La etiqueta necesita un texto.");
  if ("equipo" in destino) {
    const eq = (await db.query<{ id: string }>("select id from equipos where upper(replace(replace(interno,'-',''),' ','')) = $1", [normalizarInterno(destino.equipo)])).rows[0];
    if (!eq) throw new Error(`No existe el equipo ${destino.equipo}`);
    await db.query("insert into etiquetas(equipo_id, texto, grupo) values ($1,$2,$3)", [eq.id, texto.trim(), grupo ?? null]);
    return;
  }
  const pe = (await db.query<{ id: string }>("select id from personas where nombre = $1 limit 1", [destino.persona])).rows[0];
  if (!pe) throw new Error(`No existe la persona ${destino.persona}`);
  await db.query("insert into etiquetas(persona_id, texto, grupo) values ($1,$2,$3)", [pe.id, texto.trim(), grupo ?? null]);
}

export async function listarEtiquetas(db: Db): Promise<EtiquetaFila[]> {
  const r = await db.query<EtiquetaFila>(
    `select coalesce(e.interno, p.nombre) as destino, case when t.equipo_id is not null then 'equipo' else 'persona' end as tipo, t.texto, t.grupo
       from etiquetas t left join equipos e on e.id = t.equipo_id left join personas p on p.id = t.persona_id
      order by t.creada_en, t.id`);
  return r.rows;
}
