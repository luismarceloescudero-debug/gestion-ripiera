import type { Db } from "./db";
import { armarInforme, type InformeChat } from "../core/informe-chat";

export { mencionesDeEquipos, normalizarInterno, type InformeChat } from "../core/informe-chat";

export async function informarChat(db: Db): Promise<InformeChat> {
  const filas = (await db.query<{ texto: string; recibido_en: Date | string; autor: string | null }>(
    "select m.texto, m.recibido_en, p.nombre as autor from mensajes_originales m left join personas p on p.id = m.persona_id where m.estado = 'importado'")).rows;
  const internos = (await db.query<{ interno: string }>("select interno from equipos")).rows.map((r) => r.interno);
  return armarInforme(filas, internos);
}

export function formatearInforme(i: InformeChat): string {
  const l = [`${i.mensajes} mensajes en ${i.dias} días`, "", "Por mes:", ...Object.entries(i.porMes).sort().map(([m, n]) => `  ${m}: ${n}`),
    "", "Por persona:", ...i.porAutor.map((a) => `  ${a.autor}: ${a.mensajes}`),
    "", "Mensajes que hablan de:", ...Object.entries(i.temas).map(([t, n]) => `  ${t}: ${n}`),
    "", `Equipos nombrados (${i.internos.length} distintos):`, ...i.internos.map((e) => `  ${e.interno}: ${e.menciones}`)];
  return l.join("\n");
}
