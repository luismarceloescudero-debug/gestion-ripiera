// Check list de equipos al inicio del turno: logica pura (plan docs/planes/2026-12-18-checklist-equipos.md).
// Sin base, sin red, sin React. No confundir con core/checklist.ts (recorrido del bot /jornada).
import { grupoDe } from "./grupos";

export type Estado = "bien" | "falla" | "no_aplica";
export type Punto = { tipo: string; punto: string; orden: number; activo: boolean };
export type Respuesta = { punto: string; estado: Estado; grave: boolean; nota?: string; foto?: string };
export type Hecho = {
  id: string; equipoId: string; fecha: string; turno: string; hora: string;
  horometro?: number; km?: number; origen: "web" | "bot"; tarde: boolean; respuestas: Respuesta[];
};

const CAMIONES = new Set(["TR", "VL", "MX", "AG", "CM", "CH"]);
const ACOPLADOS = new Set(["BA", "ST", "TO"]);
const MAQUINAS = new Set(["CF", "EX", "TP"]);

/** camion | acoplado | maquina | grupo | otro. Usa grupoDe (MX-63 y MX-89 cuentan como AG, o sea camion). */
export function tipoDeEquipo(interno: string): string {
  const g = grupoDe(interno);
  if (CAMIONES.has(g)) return "camion";
  if (ACOPLADOS.has(g)) return "acoplado";
  if (MAQUINAS.has(g)) return "maquina";
  return g === "GE" ? "grupo" : "otro";
}

/** Puntos activos del tipo, en orden. */
export const plantillaPara = (tipo: string, puntos: Punto[]): Punto[] =>
  puntos.filter((p) => p.tipo === tipo && p.activo).sort((a, b) => a.orden - b.orden);

/** Puntos de un equipo tal como los guarda la base (migracion 0022: por codigo de grupo TR, VL, BA, CF...). Usar esta, no tipoDeEquipo. */
export const plantillaDeEquipo = (interno: string, puntos: Punto[]): Punto[] => plantillaPara(grupoDe(interno), puntos);

const HORAS_TARDE = 12;
/** Cargado mas de 12 h despues del inicio del turno. Fechas ilegibles: no es tarde. */
export function esTarde(hora: string, inicioTurno: string): boolean {
  const h = Date.parse(hora), i = Date.parse(inicioTurno);
  return Number.isFinite(h) && Number.isFinite(i) && h - i > HORAS_TARDE * 3_600_000;
}

type DatosHecho = {
  id: string; equipoId: string; fecha: string; turno: string; hora: string;
  horometro?: number; km?: number; origen?: "web" | "bot"; inicioTurno?: string;
};
/** Hecho nuevo con todo en «bien». */
export function nuevoHecho(d: DatosHecho, plantilla: Punto[]): Hecho {
  const { inicioTurno, origen, ...resto } = d;
  return {
    ...resto, origen: origen ?? "web", tarde: inicioTurno ? esTarde(d.hora, inicioTurno) : false,
    respuestas: plantilla.map((p) => ({ punto: p.punto, estado: "bien", grave: false })),
  };
}

export type Lectura = { horometro?: number; km?: number };
export type Validacion = { errores: string[]; avisos: string[] };
/** Errores frenan el envio; avisos se piden confirmar. */
export function validar(hecho: Hecho, plantilla: Punto[], ultima?: Lectura): Validacion {
  const errores: string[] = [], avisos: string[] = [];
  const esperados = new Set(plantilla.map((p) => p.punto));
  const vistos = new Set<string>();
  for (const r of hecho.respuestas) {
    if (!esperados.has(r.punto)) errores.push(`«${r.punto}» no es un punto de este equipo`);
    else if (vistos.has(r.punto)) errores.push(`«${r.punto}» está repetido`);
    vistos.add(r.punto);
    if (r.estado === "falla" && !r.nota?.trim() && !r.foto) errores.push(`«${r.punto}»: la falla necesita una nota o una foto`);
    if (r.grave && r.estado !== "falla") errores.push(`«${r.punto}»: solo una falla puede ser grave`);
  }
  for (const p of plantilla) if (!vistos.has(p.punto)) errores.push(`Falta responder «${p.punto}»`);
  if (hecho.horometro != null && ultima?.horometro != null && hecho.horometro < ultima.horometro)
    avisos.push(`El horómetro (${hecho.horometro}) es menor que la última lectura (${ultima.horometro}): confirmá que está bien`);
  if (hecho.km != null && ultima?.km != null && hecho.km < ultima.km)
    avisos.push(`Los km (${hecho.km}) son menos que la última lectura (${ultima.km}): confirmá que está bien`);
  return { errores, avisos };
}

export type Consecuencias = { fueraDeServicio: boolean; hayQueAtender: boolean; aviso?: string };
/** Que hacer con el resultado. El aviso es corto, para el grupo: equipo, punto, nota y quien. */
export function consecuencias(hecho: Hecho, ctx: { equipo?: string; quien?: string } = {}): Consecuencias {
  const fallas = hecho.respuestas.filter((r) => r.estado === "falla");
  const graves = fallas.filter((r) => r.grave);
  if (graves.length === 0) return { fueraDeServicio: false, hayQueAtender: fallas.length > 0 };
  const lista = graves.map((r) => (r.nota?.trim() ? `${r.punto} (${r.nota.trim()})` : r.foto ? `${r.punto} (ver foto)` : r.punto)).join(", ");
  const aviso = `🚨 ${ctx.equipo ?? hecho.equipoId} fuera de servicio: ${lista}${ctx.quien ? `. Lo cargó ${ctx.quien}` : ""}.`;
  return { fueraDeServicio: true, hayQueAtender: true, aviso };
}

// Cola sin senal: el celular guarda la lista como JSON y reintenta.
export type Cola = Hecho[];
/** Agrega al final; si el id ya esta, no se repite. No modifica la cola original. */
export const encolar = (cola: Cola, hecho: Hecho): Cola => (cola.some((h) => h.id === hecho.id) ? cola : [...cola, hecho]);
export const quitarEnviado = (cola: Cola, id: string): Cola => cola.filter((h) => h.id !== id);
/** JSON roto o de otra forma: cola vacia. Descarta lo que no parece un hecho y los ids repetidos. */
export function leerCola(json: string | null | undefined): Cola {
  let datos: unknown;
  try { datos = JSON.parse(json ?? ""); } catch { return []; }
  if (!Array.isArray(datos)) return [];
  return datos.reduce<Cola>((cola, x) => {
    const ok = x && typeof x === "object" && typeof x.id === "string" && typeof x.equipoId === "string" && Array.isArray(x.respuestas);
    return ok ? encolar(cola, x as Hecho) : cola;
  }, []);
}

export type TextoLeido = { interno: string; todoBien: true; horometro?: number };
/** Plan B: «CF-27 todo bien 4512». Si no se entiende, undefined. */
export function leerTexto(texto: string): TextoLeido | undefined {
  const m = /^\s*([a-z]{2}-\d+)\s+todo\s+bien(?:\s+(\d+(?:[.,]\d+)?))?\s*$/i.exec(texto);
  if (!m) return undefined;
  const r: TextoLeido = { interno: m[1].toUpperCase(), todoBien: true };
  if (m[2]) r.horometro = Number(m[2].replace(",", "."));
  return r;
}
