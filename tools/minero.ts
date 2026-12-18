// Cliente de SOLO LECTURA de la API de transporteminero.mendoza.gov.ar (la misma que usa su web y el bot de guias).
// Solo hace `POST /login` y `GET /guia`. Nunca crea ni edita guias. Usuario y clave: GUIAS_EMAIL y GUIAS_PASSWORD (los pone el dueño).
import { diaLocal } from "./epsilon";

export const URL_MINERO = "https://transporteminero.mendoza.gov.ar";

/** Lo que usamos de una guia. El resto de los campos (DNI, nombre del chofer, etc.) se ignora a proposito. */
export type GuiaMinero = {
  _id: string; numeroGuia?: string | number | null; dominio?: string | null; cantidadEjes?: number | null;
  camion?: { patentePrincipal?: string; patenteAcoplado?: string } | null;
  pesoNeto?: number | string | null; peso?: number | string | null; tara?: number | string | null;
  diaMovimiento?: string | null; horaMovimiento?: string | null; limiteCarga?: boolean | null;
  mineral?: string | null; origen?: string | null; destino?: string | null; depto?: string | null; provinciaDestino?: string | null; localidadDestino?: string | null;
};

export type FilaGuia = {
  guia_id: string; numero: string | null; patente: string; batea: string | null; ejes: number; tn: number; bruto_tn: number | null; tara_tn: number | null;
  fecha: string; hora: string | null; duda: string | null; mineral: string | null; origen: string | null; destino: string | null; depto: string | null; provincia_destino: string | null;
};

const num = (v: unknown): number | null => (v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));
const txt = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v.trim() : v == null || typeof v === "object" ? null : String(v).trim() || null);

const PATENTE_OK = /^([A-Z]{2}\d{3}[A-Z]{2}|[A-Z]{3}\d{3})$/;

/** Motivos por los que una guia cargada merece desconfianza (pruebas o errores de carga). null = guia buena. Se guardan, pero los cruces las ignoran. */
export function motivoDeDuda(f: { patente: string; tn: number }, g: GuiaMinero): string | null {
  const m: string[] = [];
  if (f.tn < 10) m.push("neto menor a 10 tn");
  if (g.limiteCarga === true) m.push("supera el tope de carga");
  if (!PATENTE_OK.test(f.patente)) m.push("patente con formato invalido");
  return m.length ? m.join("; ") : null;
}

/** Una guia valida es una fila para la base; si falta algo esencial, devuelve el motivo (no se inventa nada). */
export function guiaAFila(g: GuiaMinero): FilaGuia | { motivo: string } {
  const patente = (txt(g.dominio) ?? txt(g.camion?.patentePrincipal) ?? "").replace(/\s/g, "").toUpperCase();
  const ejes = num(g.cantidadEjes);
  // Formato nuevo (desde fines de junio): `pesoNeto` + `peso` (bruto) + `tara`. Formato viejo (hasta mediados de junio): solo `peso`,
  // que es la carga (ej. 27 tn) y no trae tara; se lo toma como neto y bruto/tara quedan vacios (asi se distingue).
  const viejo = num(g.pesoNeto) === null && num(g.tara) === null && (num(g.peso) ?? 0) > 0;
  const tn = viejo ? num(g.peso) : num(g.pesoNeto);
  if (!g._id) return { motivo: "sin id" };
  if (!patente) return { motivo: "sin patente del tractor" };
  if (ejes === null || !Number.isInteger(ejes)) return { motivo: "ejes ilegibles" };
  if (tn === null || tn <= 0) return { motivo: "neto ilegible o cero" };
  if (!g.diaMovimiento || Number.isNaN(new Date(g.diaMovimiento).getTime())) return { motivo: "fecha ilegible" };
  const anio = new Date(g.diaMovimiento).getUTCFullYear();
  if (anio < 2020 || anio > new Date().getUTCFullYear() + 1) return { motivo: "fecha fuera de rango (error de carga en Mineria)" };
  const base = { patente, tn };
  return {
    duda: motivoDeDuda(base, g),
    guia_id: g._id, numero: txt(g.numeroGuia), patente, batea: txt(g.camion?.patenteAcoplado)?.replace(/\s/g, "").toUpperCase() ?? null,
    ejes, tn, bruto_tn: viejo ? null : num(g.peso), tara_tn: viejo ? null : num(g.tara), fecha: diaLocal(g.diaMovimiento), hora: txt(g.horaMovimiento),
    mineral: txt(g.mineral), origen: txt(g.origen), destino: txt(g.destino), depto: txt(g.depto), provincia_destino: txt(g.provinciaDestino),
  };
}

/** Lo que hace falta de un equipo para saber sus ejes: interno (TR-xx, VL-xx) y ejes propios (`equipos.ejes`). */
export type Vehiculo = { interno: string; ejes: number | null };

/** Ejes del conjunto segun el vehiculo (dueño, 18/12): tractor + batea de 3 ejes (cualquier batea); volcador (VL) suelto = sus ejes.
 * Sin ejes cargados en el equipo, u otro tipo de equipo: null (no se inventa el tope). */
export function ejesDelConjunto(v: Vehiculo): number | null {
  if (v.ejes === null || !Number.isInteger(v.ejes)) return null;
  if (/^TR-/.test(v.interno)) return v.ejes + 3;
  if (/^VL-/.test(v.interno)) return v.ejes;
  return null;
}

/** Cambia los ejes de la fila por los del conjunto (los de la guia a veces estan mal anotados: «2» es solo el tractor).
 * Si no coinciden, se guarda igual con duda. Patente fuera de la flota o sin ejes conocidos: `{ desconocido }` (se saltea). */
export function conEjesDelVehiculo(f: FilaGuia, porPatente: Map<string, Vehiculo>): FilaGuia | { desconocido: string } {
  const v = porPatente.get(f.patente);
  const ejes = v ? ejesDelConjunto(v) : null;
  if (ejes === null) return { desconocido: f.patente };
  if (ejes === f.ejes) return f;
  const nueva = `ejes de la guia (${f.ejes}) no coinciden con el conjunto (${ejes})`;
  return { ...f, ejes, duda: f.duda ? `${f.duda}; ${nueva}` : nueva };
}

/** VIGIA: ¿la respuesta de Mineria sigue teniendo la forma que esperamos? Si no, devuelve los problemas y NO se escribe nada. */
export const CAMPOS_ESENCIALES = ["_id", "dominio", "cantidadEjes", "pesoNeto", "diaMovimiento"] as const;
export const CAMPOS_USADOS = [...CAMPOS_ESENCIALES, "numeroGuia", "camion", "peso", "tara", "horaMovimiento", "mineral", "origen", "destino", "depto", "provinciaDestino"];

export function revisarForma(respuesta: unknown, minimo = 0.95): { ok: boolean; problemas: string[]; avisos: string[] } {
  const problemas: string[] = [], avisos: string[] = [];
  if (!Array.isArray(respuesta)) return { ok: false, problemas: ["la respuesta de /guia ya no es una lista"], avisos };
  if (respuesta.length === 0) return { ok: false, problemas: ["la lista de guias vino vacia"], avisos };
  const g = respuesta as Record<string, unknown>[];
  for (const campo of CAMPOS_ESENCIALES) {
    const con = g.filter((x) => x && x[campo] !== undefined && x[campo] !== null && x[campo] !== "").length;
    if (con / g.length < minimo) problemas.push(`el campo «${campo}» falta en ${g.length - con} de ${g.length} guias`);
  }
  const conPeso = g.filter((x) => num(x.pesoNeto) !== null).length;
  if (conPeso / g.length < minimo) problemas.push(`«pesoNeto» no es un numero en ${g.length - conPeso} de ${g.length} guias`);
  const conocidos = new Set(CAMPOS_USADOS);
  const nuevos = new Set<string>();
  for (const x of g.slice(0, 50)) for (const k of Object.keys(x ?? {})) if (!conocidos.has(k)) nuevos.add(k);
  const vistos = new Set(g.slice(0, 50).flatMap((x) => Object.keys(x ?? {})));
  for (const k of ["mineral", "origen", "destino"]) if (!vistos.has(k)) avisos.push(`ninguna guia trae «${k}»: puede haber cambiado`);
  // Los campos que no usamos no son un problema (la API tiene muchos); solo se cuentan para que se note si de golpe aparecen muchos.
  if (nuevos.size > 40) avisos.push(`aparecieron ${nuevos.size} campos que no usamos`);
  return { ok: problemas.length === 0, problemas, avisos };
}

/** Las `n` guias de fecha mas reciente: el vigia mira solo estas, porque las viejas tienen otro formato y no cuentan como cambio. */
export function masRecientes(guias: GuiaMinero[], n = 50): GuiaMinero[] {
  const valida = (g: GuiaMinero) => { const t = new Date(g.diaMovimiento ?? "").getTime(); return Number.isNaN(t) ? 0 : t; };
  return [...guias].sort((a, b) => valida(b) - valida(a)).slice(0, n);
}

export type Dep = { fetch?: typeof fetch; esperar?: (ms: number) => Promise<void>; url?: string };
export class ErrorMinero extends Error { constructor(m: string, readonly caido = false) { super(m); } }

function payloadJwt(token: string): { _id?: string; estado?: number } {
  try { return JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString("utf8")); } catch { return {}; }
}

async function pedir(metodo: "GET" | "POST", ruta: string, d: Required<Dep>, opts: { token?: string; cuerpo?: unknown; params?: Record<string, string | number> } = {}): Promise<unknown> {
  // Solo se piden `login` y `guia` por GET: aca no hay forma de crear ni editar una guia.
  if (!(ruta === "/login" && metodo === "POST") && !(ruta === "/guia" && metodo === "GET")) throw new ErrorMinero(`ruta no permitida: ${metodo} ${ruta}`);
  const qs = opts.params ? "?" + new URLSearchParams(Object.entries(opts.params).map(([k, v]) => [k, String(v)])).toString() : "";
  for (const pausa of [0, 5000, 20000]) {
    if (pausa) await d.esperar(pausa);
    try {
      const r = await d.fetch(d.url + ruta + qs, {
        method: metodo,
        headers: { "Content-Type": "application/json", Accept: "application/json", "User-Agent": "Mozilla/5.0 (gestion-ripiera lectura)", ...(opts.token ? { "x-access-token": opts.token } : {}) },
        body: opts.cuerpo === undefined ? undefined : JSON.stringify(opts.cuerpo),
      });
      if (r.status >= 500) { if (pausa === 20000) throw new ErrorMinero(`la pagina de Mineria no responde (${metodo} ${ruta}: HTTP ${r.status})`, true); continue; }
      if (!r.ok) throw new ErrorMinero(`${metodo} ${ruta}: HTTP ${r.status}`);
      return await r.json();
    } catch (e) {
      if (e instanceof ErrorMinero) throw e;
      if (pausa === 20000) throw new ErrorMinero(`la pagina de Mineria no responde (${metodo} ${ruta}: sin conexion)`, true);
    }
  }
  throw new ErrorMinero("sin respuesta");
}

/** Entra con usuario y clave (que nunca se imprimen) y devuelve las ultimas `n` guias del concesionario. */
export async function traerGuiasMinero(email: string, password: string, n: number, dep: Dep = {}): Promise<unknown> {
  const d: Required<Dep> = { fetch: dep.fetch ?? fetch, esperar: dep.esperar ?? ((ms) => new Promise((r) => setTimeout(r, ms))), url: dep.url ?? URL_MINERO };
  const login = (await pedir("POST", "/login", d, { cuerpo: { email, password } })) as { token?: string } | null;
  if (!login?.token) throw new ErrorMinero("login rechazado: revisar usuario y clave");
  const u = payloadJwt(login.token);
  if (!u._id) throw new ErrorMinero("el login ya no devuelve el id del concesionario: la API puede haber cambiado");
  if (u.estado !== 1) throw new ErrorMinero("el usuario de Mineria no esta activo");
  // El servidor responde 500 si falta cualquier campo del filtro, aunque vayan vacios (igual que la web).
  const r = (await pedir("GET", "/guia", d, { token: login.token, params: { concesionario: u._id, mineral: "", patente: "", numeroGuia: "", fecha1: "", fecha2: "", fecha3: "", fecha4: "", n } })) as unknown;
  return Array.isArray(r) ? r : (r as { guias?: unknown } | null)?.guias ?? r;
}
