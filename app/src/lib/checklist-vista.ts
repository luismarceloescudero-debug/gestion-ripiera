// Lo que la app MUESTRA del check list (plan docs/planes/2026-12-18-checklist-equipos.md, T5). Solo lee: nunca escribe.
// Invariante 5: sin check list la app dice «sin check list»; jamas «todo bien» sin dato.

export type FilaVista = { hecho_id: string; interno: string; hora: string; quien: string; fallas: number | string; graves: number | string };
export type FilaRespuesta = { hecho_id: string; punto: string; estado: string; grave: boolean; nota: string | null; foto: string | null };
export type HechoVista = { hechoId: string; interno: string; hora: string; quien: string; bien: number; fallas: number; graves: number };
export type FallaVista = { hechoId: string; interno: string; punto: string; grave: boolean; nota: string | null; conFoto: boolean };
export type ChecklistDia = { hechos: HechoVista[]; fallas: FallaVista[] };

export const SIN_CHECKLIST: ChecklistDia = { hechos: [], fallas: [] };

const hhmm = (iso: string) => new Date(iso).toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "America/Argentina/Mendoza" });

/** La tabla o la vista no existen todavia (migracion 0022 sin aplicar): se ve «sin check list», no un error. */
export function esTablaFaltante(e: { code?: string; message?: string } | null | undefined): boolean {
  if (!e) return false;
  return ["42P01", "PGRST205", "PGRST200"].includes(e.code ?? "") || /does not exist|could not find the (table|relation)|schema cache/i.test(e.message ?? "");
}

export function armarChecklistDia(vista: FilaVista[], respuestas: FilaRespuesta[]): ChecklistDia {
  const hechos = vista.map((v): HechoVista => ({
    hechoId: v.hecho_id, interno: v.interno, hora: v.hora, quien: v.quien,
    bien: respuestas.filter((r) => r.hecho_id === v.hecho_id && r.estado === "bien").length, fallas: Number(v.fallas), graves: Number(v.graves),
  })).sort((a, b) => Date.parse(a.hora) - Date.parse(b.hora));
  const fallas = respuestas.filter((r) => r.estado === "falla").map((r): FallaVista => ({
    hechoId: r.hecho_id, interno: vista.find((v) => v.hecho_id === r.hecho_id)?.interno ?? "?", punto: r.punto, grave: r.grave, nota: r.nota, conFoto: !!r.foto,
  }));
  return { hechos, fallas };
}

/** El check list que vale de un equipo: el ultimo del dia (si lo rehicieron o lo hicieron dos). */
export const ultimoDe = (c: ChecklistDia, interno: string): HechoVista | undefined => c.hechos.filter((h) => h.interno === interno).at(-1);

export const iconoChecklist = (h: HechoVista | undefined): "✅" | "⚠️" | null => (!h ? null : h.fallas > 0 ? "⚠️" : "✅");

const cuantas = (n: number) => (n === 1 ? "1 falla" : `${n} fallas`);
const detalle = (f: FallaVista) => `${f.punto}${f.nota ? `: ${f.nota}` : ""}${f.conFoto ? ", con foto" : ""}${f.grave ? ", grave" : ""}`;

/** «Check list 06:12 · Juan · 14 bien, 1 falla (Frenos: nota, con foto)» o «Sin check list hoy». */
export function textoChecklist(c: ChecklistDia, interno: string): string {
  const h = ultimoDe(c, interno);
  if (!h) return "Sin check list hoy";
  const fs = c.fallas.filter((f) => f.hechoId === h.hechoId);
  return `Check list ${hhmm(h.hora)} · ${h.quien} · ${h.bien} bien, ${h.fallas > 0 ? `${cuantas(h.fallas)}${fs.length ? ` (${fs.map(detalle).join("; ")})` : ""}` : "sin fallas"}`;
}

/** Linea de la pantalla Equipos. */
export function textoEnEquipos(h: HechoVista | undefined): string {
  if (!h) return "Check list de hoy: sin check list";
  return `Check list de hoy: ${hhmm(h.hora)} ${h.fallas > 0 ? `⚠️ ${cuantas(h.fallas)}` : "✓"}`;
}

/** Las fallas del dia (solo del check list vigente de cada equipo) para «Hay que atender». */
export function fallasParaAtender(c: ChecklistDia): string[] {
  const vigentes = new Set(c.hechos.filter((h) => ultimoDe(c, h.interno)?.hechoId === h.hechoId).map((h) => h.hechoId));
  return c.fallas.filter((f) => vigentes.has(f.hechoId)).map((f) => `${f.interno}: ${f.punto} (${f.grave ? "grave" : "leve"})${f.nota ? ` · ${f.nota}` : ""}`);
}

/** Equipos con check list pero sin tramo cargado: su hora de arranque es la del check list (nunca reemplaza un tramo real). */
export function arranquesSinTramo(c: ChecklistDia, conTramo: string[]): { interno: string; texto: string }[] {
  const internos = [...new Set(c.hechos.map((h) => h.interno))].filter((i) => !conTramo.includes(i)).sort();
  return internos.map((interno) => ({ interno, texto: `check list ${hhmm(ultimoDe(c, interno)!.hora)}` }));
}
