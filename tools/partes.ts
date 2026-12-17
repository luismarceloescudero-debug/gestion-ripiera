// Reconocedor sin IA de los partes diarios del grupo de produccion: propone filas para las tablas que ya existen.
// No escribe nada: la carga vive en partes-carga.ts. Lo dudoso no se propone: sale como aviso y como consulta para el
// autor del mensaje (regla del dueño, 15/12: no se descarta nada; lo que no se entiende se le pregunta a quien lo escribio).
import type { MensajeChat } from "./importar-chat";
import { partirPorPausas, problemas, type Estado } from "../core/rendimiento";

export type Motivo = "clima" | "rotura" | "mantenimiento" | "cambio_mallas" | "falta_personal" | "otro";
export type Fila =
  | { tabla: "stock_diario"; fecha: string; material: string; m3: number }
  | { tabla: "produccion"; fecha: string; material: string; cantidad: number; planta?: PlantaDicha }
  | { tabla: "despachos"; fecha: string; material: string; bateas: number; planta?: PlantaDicha }
  | { tabla: "paradas"; fecha: string; desde: string; hasta: string; motivo: Motivo; nota: string }
  | { tabla: "consumos"; fecha: string; tipo: "gasoil" | "agua"; cantidad: number; unidad: "litros" | "viajes"; nota: string; interno?: string }
  | { tabla: "movimientos"; fecha: string; interno: string; destino: string; cantidad: number }
  | { tabla: "jornadas"; fecha: string; horas: number }
  /** Tramo horario (spec horas-reales): de un equipo (interno) o, sin `equipo`, de cada planta elegida al cargar. */
  | { tabla: "tramos"; fecha: string; equipo?: string; desde: string; hasta: string; estado: Estado; lugar?: string; nota: string };
/** Planta que nombra el mensaje (si no nombra ninguna, la carga reparte entre las elegidas). */
export type PlantaDicha = "PA07" | "PA04";
/** Lo que hay que preguntarle al autor de un mensaje: dia y hora de publicacion (Mendoza) y el texto, para encontrarlo. */
export type Consulta = { autor: string; fecha: string; hora: string; tipo: "dato" | "adjunto"; texto: string; preguntas: string[] };
export type Propuesta = {
  filas: Fila[]; avisos: string[]; asistencia: { fecha: string; texto: string }[]; sinReconocer: string[];
  consultas: Consulta[]; /** Mensajes de charla (ok, gracias, emojis): no traen datos. */ charla: number;
};
/**
 * Lo que sale de un mensaje: `clave` agrupa los partes que no se pueden sumar (el mismo stock, horario o camion del dia).
 * `avisos` informa lo que se hizo; `dudas` es lo que hay que preguntarle al autor (casi siempre, lo que no se carga).
 */
type Parte = { clave?: string; filas: Fila[]; avisos: string[]; dudas?: string[]; asistencia?: string };

const norm = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const plano = (s: string) => norm(s).replace(/\./g, " ").replace(/\s+/g, " ").trim();
const pad = (n: number | string) => String(n).padStart(2, "0");
const corta = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
/** Dia de Mendoza (UTC-3) en que se mando el mensaje. */
const diaLocal = (d: Date) => new Date(d.getTime() - 3 * 3600e3).toISOString().slice(0, 10);
const horaLocal = (d: Date) => new Date(d.getTime() - 3 * 3600e3).toISOString().slice(11, 16);
const DIAS = ["domingo", "lunes", "martes", "miercoles", "jueves", "viernes", "sabado"];
const FECHA = /\b(0?[1-9]|[12]\d|3[01])\/(0?[1-9]|1[0-2])(?:\/(\d{4}|\d{2}))?(?!\d)/;

/** Fecha del parte: la primera que diga el texto (si no, el dia del mensaje). Si nombra un dia de la semana que no coincide, aviso. */
function fechaDe(texto: string, m: MensajeChat): { fecha: string; error?: string } {
  const local = diaLocal(m.fecha);
  const linea = norm(texto).split("\n").find((l) => FECHA.test(l));
  if (!linea) return { fecha: local };
  const [, d, mes, a] = FECHA.exec(linea)!;
  let anio = a ? Number(a.length === 2 ? `20${a}` : a) : Number(local.slice(0, 4));
  if (!a && Number(mes) > Number(local.slice(5, 7))) anio--;
  const fecha = `${anio}-${pad(mes)}-${pad(d)}`;
  const dicho = DIAS.find((x) => new RegExp(`\\b${x}`).test(linea));
  const real = DIAS[new Date(`${fecha}T12:00:00Z`).getUTCDay()];
  return dicho && dicho !== real ? { fecha, error: `${corta(fecha)}: el parte dice ${dicho} pero el ${corta(fecha)} es ${real}: no se carga` } : { fecha };
}

/** Material de la base que nombra el texto; `null` si no es ninguno. */
function material(s: string): { nombre: string | null } {
  if (/6 ?\/ ?38/.test(s)) return { nombre: "6.38" };
  if (/6 ?\/ ?(25|30)/.test(s)) return { nombre: "ripio 6/25" }; // 6/30 no existe: es 6/25 (dueño, 16/12)
  if (/\bripio\b/.test(s)) return { nombre: "ripio 6/25" }; // sin medida: 6/25 (dueño, 15/12)
  if (/\b(a|ar|arena) ?lav(ada|da|ad)?\b/.test(s)) return { nombre: "arena lavada" };
  if (/\b(a|arena) ?comun/.test(s) || /\barena\b/.test(s)) return { nombre: "arena comun" }; // sin aclarar: comun (dueño, 16/12)
  if (/\b(t|tierra)( de)? ?embanque/.test(s)) return { nombre: "tierra de embanque" };
  const otro = /\b(barro|rechazo|crudo)\b/.exec(s);
  return { nombre: otro ? otro[1] : null };
}

function stock(lineas: string[], fecha: string): Parte {
  const leidas = lineas.map(plano).flatMap((s) => {
    const n = /(\d+)\s*m3/.exec(s);
    return n ? [{ m3: Number(n[1]), mat: material(s.replace(n[0], "")).nombre }] : [];
  });
  const avisos: string[] = [];
  const filas: Fila[] = [];
  for (const l of leidas) {
    const iguales = leidas.filter((x) => x.mat === l.mat);
    if (!l.mat) avisos.push(`${corta(fecha)} stock: material desconocido (${l.m3} m3): no se carga`);
    else if (iguales.length > 1) { if (iguales[0] === l) avisos.push(`${corta(fecha)} stock: ${l.mat} repetida (${iguales.map((x) => x.m3).join(" y ")} m3): no se carga`); }
    else filas.push({ tabla: "stock_diario", fecha, material: l.mat, m3: l.m3 });
  }
  return { clave: `stock|${fecha}`, filas, avisos: [], dudas: avisos };
}

/** Encabezado de seccion: «PRODUCCIÓN:», «*DESPACHADO.*». */
const SECCION = (s: string) => {
  const t = s.replace(/[^a-z ]/g, "").trim();
  return /^produccion$/.test(t) ? "produccion" : /^despach(o|ado)$/.test(t) ? "despachos" : /^stocks?\b/.test(t) ? "stock" : null;
};
/** Renglones sin datos dentro del parte: la lista de equipos que trabajaron (KTSU 320, CAT950, VL10). */
const EQUIPO = /^(equipos?|ktsu|cat|vl|scania|retro|pala|pc) ?-?\d*$/;
/** «a lavada : 8 bateas», «A.LAVADA. 3601 MT3» → «8 bateas a lavada», «3601 m3 a lavada». */
const DAR_VUELTA = /^((?:\D|6 ?\/ ?(?:25|30|38))+?) ?:? ?(\d+) ?(bateas?|paladas?|pal|mt?s?3)\b ?(.*)$/;

function produccionYDespacho(lineas: string[], fecha: string): Parte {
  const avisos: string[] = [];
  const dudas: string[] = [];
  const suma = new Map<string, Fila & { tabla: "produccion" | "despachos" }>();
  let seccion: "produccion" | "despachos" | "stock" | null = null;
  let planta: PlantaDicha | undefined;
  let matLinea: string | null = null;
  const stockFilas: Fila[] = [];
  for (const [i, original] of lineas.map(plano).entries()) {
    const nombraPlanta = /\bpa ?0?[47]\b|\bdb ?[69]00\b|\b[69]00 ?db\b/.test(original);
    if (/\bpa ?0?7\b|\bdb ?900\b|\b900 ?db\b/.test(original)) planta = "PA07";
    else if (/\bpa ?0?4\b|\bdb ?600\b|\b600 ?db\b/.test(original)) planta = "PA04";
    const sec = SECCION(original);
    if (sec) { seccion = sec; matLinea = null; continue; }
    // «PLANTA LAVADO N paladas»: crudo que va a la zaranda (dueño, 16/12)
    const v = DAR_VUELTA.exec(original.replace(/^planta lavad(o|ora)\b(?=\D*\d+ ?(paladas?|pal)\b)/, "crudo"));
    const s = v && material(v[1]).nombre ? `${v[2]} ${v[3]} ${v[1]} ${v[4]}`.trim() : original;
    const n = /^(\d+) (.+)$/.exec(s);
    if (!n && seccion && material(s).nombre && !/\d/.test(s.replace(/6 ?\/ ?(25|30|38)/, ""))) { matLinea = material(s).nombre; continue; }
    if (!n && /^planta\b/.test(s) && seccion === "produccion") { matLinea = null; continue; }
    if (!n || !seccion) {
      // Un renglon con numeros que no es fecha, planta, equipo ni el detalle de un viaje no se pierde: se pregunta.
      if (/\d/.test(s) && !nombraPlanta && !EQUIPO.test(s) && !/cada uno/.test(s) && !FECHA.test(s)) dudas.push(`${corta(fecha)}: renglón sin cargar: "${s}"`);
      continue;
    }
    const m3 = /^(\d+) mt?s?3\b ?(.*)$/.exec(s);
    if (m3) {
      const mat = material(m3[2]).nombre;
      if (mat) stockFilas.push({ tabla: "stock_diario", fecha, material: mat, m3: Number(m3[1]) });
      else dudas.push(`${corta(fecha)} stock: "${s}": material desconocido, no se carga`);
      continue;
    }
    if (seccion === "stock") { dudas.push(`${corta(fecha)}: renglón sin cargar: "${s}"`); continue; }
    let resto = n[2];
    if (seccion === "produccion") resto = resto.replace(/^(paladas?|pal)\b\s*(de\s+)?/, "");
    const sinMaterial = !resto.replace(/\W/g, "");
    const mat = seccion === "produccion" && sinMaterial ? { nombre: matLinea ?? "crudo" } : sinMaterial && matLinea ? { nombre: matLinea } : material(resto);
    matLinea = null;
    if (seccion === "produccion" && /^bateas?\b/.test(resto)) { dudas.push(`${corta(fecha)} producción: "${s}": la batea es stock o despacho, nunca producción: ¿es despacho? No se carga`); continue; }
    if (seccion === "despachos" && /^viajes?\b/.test(resto)) { dudas.push(`${corta(fecha)} despacho: "${s}": viajes, no bateas: ¿se cargan como despacho y con cuántos m3 por viaje? No se carga`); continue; }
    if (!mat.nombre || (seccion === "despachos" && /^pal\b/.test(resto))) { dudas.push(`${corta(fecha)} ${seccion}: "${s}": ${!mat.nombre ? "material desconocido" : "despacho en paladas"}, no se carga`); continue; }
    if (seccion === "produccion" && mat.nombre === "6.38") { dudas.push(`${corta(fecha)} producción: "${s}": el 6/38 es acopio, no producción (dueño, 17/12): no se carga`); continue; }
    const clave = `${seccion}|${mat.nombre}|${planta ?? ""}`;
    const previa = suma.get(clave);
    if (previa) avisos.push(`${corta(fecha)} ${seccion}: ${mat.nombre} aparece dos veces: se suman`);
    const cantidad = Number(n[1]) + (previa ? (previa.tabla === "produccion" ? previa.cantidad : previa.bateas) : 0);
    const base = { fecha, material: mat.nombre, ...(planta ? { planta } : {}) };
    suma.set(clave, seccion === "produccion" ? { tabla: seccion, ...base, cantidad } : { tabla: seccion, ...base, bateas: cantidad });
  }
  if (stockFilas.length) return { filas: [...suma.values(), ...stockFilas], avisos, dudas };
  return { filas: [...suma.values()], avisos, dudas };
}

/** Paladas sueltas («61 paladas arena lavada», «77 palada»): produccion; sin material es crudo (dueño, 15/12). */
function paladas(lineas: string[], fecha: string): Parte {
  const dudas: string[] = [];
  const suma = new Map<string, number>();
  let total: number | null = null;
  let leidas = 0;
  for (const linea of lineas) {
    const s = plano(linea);
    if (!s) continue;
    const tot = /total (\d+)/.exec(s);
    if (tot) { total = Number(tot[1]); continue; }
    const p = /(\d+) ?(paladas?|pal)\b/.exec(s);
    if (!p) { if (!(/^planta\b/.test(s) && s.split(" ").length <= 5)) dudas.push(`${corta(fecha)}: novedad sin cargar: "${linea.trim()}"`); continue; }
    leidas += Number(p[1]);
    const resto = s.replace(p[0], " ");
    const mat = material(resto).nombre;
    if (/cargadora/.test(resto)) dudas.push(`${corta(fecha)}: "${s}": paladas con la cargadora (movimiento), no se cargan`);
    else if (/despach/.test(resto)) dudas.push(`${corta(fecha)}: "${s}": ¿despacho en paladas? No se carga`);
    else if (mat === "6.38") dudas.push(`${corta(fecha)}: "${s}": el 6/38 es acopio, no producción (dueño, 17/12): no se carga`);
    else if (!mat && /\barena\b/.test(resto)) dudas.push(`${corta(fecha)}: "${s}": ¿qué arena es (lavada o común)? No se carga`);
    else {
      if (estado(resto)?.tipo === "parada") dudas.push(`${corta(fecha)}: parada sin cargar dentro del parte: "${linea.trim()}"`);
      suma.set(mat ?? "crudo", (suma.get(mat ?? "crudo") ?? 0) + Number(p[1]));
    }
  }
  if (total !== null && total !== leidas) return { filas: [], avisos: [], dudas: [...dudas, `${corta(fecha)} paladas: dice total ${total} pero suma ${leidas}: no se carga`] };
  return { filas: [...suma].map(([m, cantidad]): Fila => ({ tabla: "produccion", fecha, material: m, cantidad })), avisos: [], dudas };
}

/** Parada sin hora: desde la hora del mensaje, salvo que se publique al final del turno (dueño, 15/12). */
function paradaSuelta(m: MensajeChat, fecha: string, motivo: Motivo): Parte {
  const hora = horaLocal(m.fecha);
  const hh = Number(hora.slice(0, 2));
  if (hh >= 18 || hh < 7) return { filas: [], avisos: [], dudas: [`${corta(fecha)}: parada publicada al final del turno (${hora}): no se sabe a qué hora fue ni cuánto duró. No se carga`] };
  const hasta = `${pad((hh + 1) % 24)}:${hora.slice(3)}`;
  return {
    filas: [{ tabla: "paradas", fecha, desde: hora, hasta, motivo, nota: `hora del mensaje, duración sin dato (1 h aprox.): ${m.texto.trim().slice(0, 100)}` }],
    avisos: [], dudas: [`${corta(fecha)}: parada desde las ${hora} (hora del mensaje): ¿cuánto duró? Se carga 1 h aproximada`],
  };
}

const MOTIVOS: [RegExp, Motivo][] = [
  [/lluvi|llovi/, "clima"],
  [/falta de personal|sin personal/, "falta_personal"],
  [/falta de agua|no hay agua|sin agua|no hay maquinas|sola cargadora|destape/, "otro"],
  [/rotura|se romp|falso contacto|temperatura|se par[ao] (el )?compresor/, "rotura"],
  [/malla/, "cambio_mallas"],
  [/manten|limpieza|engrase|soldar|filtro|placas|suplemento|cinta|arregl|repar/, "mantenimiento"],
];
const PRODUCE = /pero se sigue|se (comienza|sigue|pone|puso)[^,(]*(producci|lavar|lavado|producir|marcha)|llego el agua/;

/** Que pasa desde esa hora: la planta produce, para (con motivo), es pausa o rutina, o sigue como venia (`null`). */
function estado(t: string): { tipo: "produce" | "parada" | "otro" | "fin"; motivo?: Motivo } | null {
  if (/fin del turno/.test(t)) return { tipo: "fin" };
  if (/desayuno|almuerzo/.test(t)) return { tipo: "otro" };
  if (PRODUCE.test(t) && !/no se comienza/.test(t)) return { tipo: "produce" };
  const motivo = MOTIVOS.find(([r]) => r.test(t))?.[1];
  if (/se par[ao]|no se comienza/.test(t)) return { tipo: "parada", motivo: motivo ?? "otro" };
  if (/se revis|comienza el turno/.test(t)) return { tipo: "otro" };
  return motivo && !/combustible/.test(t) ? { tipo: "parada", motivo } : null;
}

/** Hora al principio de un renglon: «7.10 », «7.10am», «13.55pmse», «18:48 pm». Grupos: hora, minutos, a/p, resto. */
const HORA = /^\s*(\d{1,2})[.:](\d{2})(?:\s*([ap])\.?m\.?|(?=\s))\s*(.*)$/i;
/** «1.30pm» son las 13:30; una hora que ya viene en 24 h (13.00am, 18.48pm) queda como esta. */
const hora24 = (h: string, ap?: string) => Number(h) + (ap?.toLowerCase() === "p" && Number(h) < 12 ? 12 : 0);

function horario(lineas: string[], fecha: string): Parte {
  const filas: Fila[] = [];
  const avisos: string[] = [];
  let abierta: { desde: string; motivo: Motivo; nota: string } | null = null;
  let inicio: number | null = null;
  const cerrar = (hasta: string) => { if (abierta) filas.push({ tabla: "paradas", fecha, ...abierta, hasta }); abierta = null; };
  // Tramos: la planta (sin equipo) y la trituradora, que sigue a la planta hasta que se rompe (spec horas-reales).
  type Abierto = { desde: string; estado: Estado; lugar?: string; nota: string };
  const actual = new Map<string | undefined, Abierto>();
  let trituradora: "no" | "sigue" | "parada" = "no";
  const pasar = (equipo: string | undefined, hora: string, nuevo: Abierto | null) => {
    const a = actual.get(equipo);
    if (a && nuevo && a.estado === nuevo.estado && a.lugar === nuevo.lugar) return;
    if (a && a.desde !== hora) filas.push({ tabla: "tramos", fecha, ...(equipo ? { equipo } : {}), ...a, hasta: hora });
    if (nuevo) actual.set(equipo, { ...nuevo, desde: hora }); else actual.delete(equipo);
  };
  for (const linea of lineas.slice(1)) {
    const h = HORA.exec(linea);
    if (!h) { if (linea.trim()) avisos.push(`${corta(fecha)} horario: línea sin hora, no se carga: "${linea.trim()}"`); continue; }
    const hh = hora24(h[1], h[3]);
    const hora = `${pad(String(hh))}:${h[2]}`;
    const min = hh * 60 + Number(h[2]);
    inicio ??= min;
    const t = norm(h[4]);
    const litros = /combustible[^(]*\(?\*?(\d+)\s*lts?\b/.exec(t);
    if (litros) filas.push({ tabla: "consumos", fecha, tipo: "gasoil", cantidad: Number(litros[1]), unidad: "litros", nota: "generador" });
    const e = estado(t);
    const tr = tramoDe(t, e, h[4].trim());
    if (tr?.trituradora) { trituradora = "parada"; pasar(TRITURADORA, hora, tr.tramo); }
    else if (tr || e?.tipo === "fin") {
      if (e?.tipo === "produce" && /triturad/.test(t) && trituradora === "no") trituradora = "sigue";
      pasar(undefined, hora, tr?.tramo ?? null);
      if (trituradora === "sigue" || e?.tipo === "fin") pasar(TRITURADORA, hora, tr?.tramo ?? null);
    }
    if (!e || (e.tipo === "parada" && abierta?.motivo === e.motivo)) continue;
    cerrar(hora);
    if (e.tipo === "parada") abierta = { desde: hora, motivo: e.motivo!, nota: h[4].trim().slice(0, 140) };
    if (e.tipo === "fin") filas.push({ tabla: "jornadas", fecha, horas: Math.round(((min - inicio) / 60) * 2) / 2 });
  }
  if (abierta) avisos.push(`${corta(fecha)} horario: falta «fin del turno»: la última parada no se carga`);
  return { clave: `horario|${fecha}`, filas, avisos: [], dudas: avisos };
}

const TRITURADORA = "TRIT-PA04";
const ESTADO_DE: Record<Motivo, Estado> = { rotura: "rotura", mantenimiento: "mantenimiento", cambio_mallas: "mantenimiento", clima: "parado", falta_personal: "parado", otro: "parado" };

/** Estado del tramo que empieza en este renglon del horario; `trituradora` si lo que para es solo la trituradora. */
function tramoDe(t: string, e: ReturnType<typeof estado>, texto: string): { tramo: { desde: string; estado: Estado; lugar?: string; nota: string }; trituradora?: boolean } | null {
  const nota = texto.slice(0, 140);
  if (!e || e.tipo === "fin") return null;
  if (e.tipo === "produce") return { tramo: { desde: "", estado: "trabajando", nota } };
  if (e.tipo === "parada") return { tramo: { desde: "", estado: ESTADO_DE[e.motivo!], nota }, trituradora: /se par[ao] (el |la )?triturad/.test(t) };
  const pausa = /desayuno|almuerzo/.exec(t)?.[0];
  if (pausa) return { tramo: { desde: "", estado: "descanso", lugar: pausa, nota } };
  return { tramo: { desde: "", estado: "mantenimiento", lugar: "revisión", nota } };
}

/** Renglones «Ex 01: 7.00 a 18.15 (pozo)»: tramos por equipo. Entre parentesis va el lugar o, si es una rotura, el motivo. */
function horasEquipos(lineas: string[], fecha: string): Parte {
  const filas: Fila[] = [];
  const avisos: string[] = [];
  for (const linea of lineas) {
    const t = norm(linea).trim();
    if (!t || /^horas trabajadas/.test(t)) continue;
    const m = /^([a-z]{1,4}) ?-?(\d{1,3})\b[^:]*:\s*(.*)$/.exec(t);
    if (!m) { avisos.push(`${corta(fecha)} horas: renglón sin equipo, no se carga: "${linea.trim()}"`); continue; }
    const equipo = `${m[1].toUpperCase()}-${pad(m[2])}`;
    const tramos = [...m[3].matchAll(/(\d{1,2})[.:](\d{2}) ?a ?(\d{1,2})[.:](\d{2})\s*(?:\(([^)]*)\))?/g)];
    if (!tramos.length) {
      avisos.push(/fuera de servicio/.test(m[3]) ? `${corta(fecha)} horas: ${equipo} fuera de servicio: sin tramo` : `${corta(fecha)} horas: ${equipo} sin horario, no se carga: "${linea.trim()}"`);
      continue;
    }
    for (const x of tramos) {
      const que = (x[5] ?? "").trim();
      const estado: Estado = /fuera de servicio|rotura|roto|problema|se romp/.test(que) ? "rotura" : /manten|service|engrase/.test(que) ? "mantenimiento" : "trabajando";
      filas.push({ tabla: "tramos", fecha, equipo, desde: `${pad(x[1])}:${x[2]}`, hasta: `${pad(x[3])}:${x[4]}`, estado, ...(estado === "trabajando" && que ? { lugar: que } : {}), nota: linea.trim().slice(0, 140) });
    }
  }
  return { clave: `horas|${fecha}`, filas, avisos };
}

/** Parte los tramos de los equipos por el desayuno y el almuerzo de la planta ese dia, y avisa lo que rompe las reglas. */
function tramosDelDia(filas: Fila[], avisos: string[]): Fila[] {
  type T = Extract<Fila, { tabla: "tramos" }>;
  const todos = filas.filter((f): f is T => f.tabla === "tramos");
  const out: Fila[] = filas.filter((f) => f.tabla !== "tramos");
  for (const fecha of [...new Set(todos.map((f) => f.fecha))].sort()) {
    const planta = todos.filter((f) => f.fecha === fecha && !f.equipo);
    const equipos = todos.filter((f) => f.fecha === fecha && f.equipo);
    const pausas = planta.filter((f) => f.estado === "descanso").map((f) => ({ desde: f.desde, hasta: f.hasta, tipo: f.lugar === "almuerzo" ? "almuerzo" as const : "desayuno" as const }));
    if (!pausas.length && equipos.length) avisos.push(`${corta(fecha)} horas: sin desayuno ni almuerzo informado (falta el parte de horario): los tramos van sin partir`);
    const partidos = partirPorPausas(equipos.map((f) => ({ ...f, quien: f.equipo! })), pausas).map(({ quien, ...f }): T => ({ ...f, tabla: "tramos", fecha, equipo: quien, nota: f.nota ?? "" }));
    const jornada = planta.length ? { desde: planta[0].desde, hasta: planta[planta.length - 1].hasta } : { desde: "00:00", hasta: "23:59" };
    avisos.push(...problemas(partidos.map((f) => ({ ...f, quien: f.equipo! })), jornada).map((x) => `${corta(fecha)} horas: ${x}`));
    out.push(...planta, ...partidos);
  }
  return out;
}

// La grilla es la parrilla de descarga de las Dibacco: llevar a la grilla es llevar a la zaranda (dueño, 16/12).
const DESTINOS = ["desacopio arena lavada", "zaranda", "zaranda", "acopio", "destape", "rechazo", "arena lavada", "agua"];
const TOKEN = /(\d+)( ?viajes?| ?paladas?)?|(desacopio (?:de )?(?:arena|a) lavada)|(zaranda|saranda)|(grilla)|(acopio(?: crudo)?|\ba crudo\b)|(destape)|(rechazo)|((?:arena|\ba) lavada)|(agua)/g;
const interno = (n: string) => `VL-${pad(n)}`;

/** Viajes por camion: «25 viajes saranda», «ZARANDA 34 viajes», «Acopio 4» o el destino en una linea y los viajes en la siguiente. */
function viajes(lineas: string[], fecha: string): Parte[] {
  const principal = /\bvl ?-?(\d{1,2})\b/.exec(plano(lineas.join(" ")))?.[1];
  const avisos: string[] = [];
  const pares: { vl?: string; destino: string; n: number }[] = [];
  let total: number | null = null;
  let pendiente: string | null = null;
  for (const linea of lineas) {
    let s = plano(linea);
    const vl = /\bvl ?-?(\d{1,2})\b/.exec(s)?.[1] ?? principal;
    const tot = /total (\d+)/.exec(s);
    if (tot) { total = Number(tot[1]); continue; }
    s = s.replace(/\bvl ?-?\d{1,2}\b/g, " ").replace(new RegExp(FECHA.source, "g"), " ");
    // «pozo» es de donde sale el crudo, no un destino (dueño, 16/12): sin saber adonde fue, se pregunta.
    if (/\bpozo\b/.test(s) && /\d/.test(s)) { avisos.push(`${corta(fecha)}: "${s.trim()}": el pozo es el origen del crudo: ¿adónde lo llevó? No se carga`); continue; }
    const tokens = [...s.matchAll(TOKEN)].map((t) => (t[1] ? { n: Number(t[1]), paladas: /palada/.test(t[2] ?? "") } : { destino: DESTINOS[t.slice(3).findIndex(Boolean)] }));
    if (tokens.some((t) => "paladas" in t && t.paladas)) { avisos.push(`${corta(fecha)}: "${s}": paladas sueltas, no se cargan`); continue; }
    const numeroPrimero = tokens[0] && "n" in tokens[0];
    let n: number | null = null;
    for (const t of tokens) {
      if ("destino" in t && t.destino) {
        if (numeroPrimero && n !== null) { pares.push({ vl, destino: t.destino, n }); n = null; } else pendiente = t.destino;
      } else if ("n" in t && t.n !== undefined) {
        if (pendiente && !(numeroPrimero && tokens.some((x) => "destino" in x))) { pares.push({ vl, destino: pendiente, n: t.n }); pendiente = null; } else n = t.n;
      }
    }
  }
  const suma = pares.filter((p) => p.destino !== "agua").reduce((a, p) => a + p.n, 0);
  if (total !== null && total !== suma) return [{ filas: [], avisos: [], dudas: [...avisos, `${corta(fecha)} viajes: dice total ${total} pero suma ${suma}: no se carga`] }];
  const vw = /\b(vw|ww)\b/.test(plano(lineas.join(" ")));
  const agua = pares.filter((p) => p.destino === "agua").map((p): Fila => ({ tabla: "consumos", fecha, tipo: "agua", cantidad: p.n, unidad: "viajes", nota: vw ? "regador VW" : "regador", ...(vw ? { interno: REGADORES.vw } : {}) }));
  const partes: Parte[] = [{ filas: agua, avisos: [], dudas: avisos }];
  for (const vl of new Set(pares.filter((p) => p.destino !== "agua").map((p) => p.vl))) {
    if (!vl) { avisos.push(`${corta(fecha)} viajes: no dice qué camión: no se carga`); continue; }
    const filas = pares.filter((p) => p.vl === vl && p.destino !== "agua").map((p): Fila => ({ tabla: "movimientos", fecha, interno: interno(vl), destino: p.destino, cantidad: p.n }));
    partes.push({ clave: `viajes|${fecha}|${interno(vl)}`, filas, avisos: [] });
  }
  return partes;
}

/** Interno de cada regador (dueño, 15/12). */
const REGADORES = { vw: "MX-89", scania: "MX-63" } as const;

function agua(lineas: string[], fecha: string): Parte {
  const filas: (Fila & { tabla: "consumos" })[] = [];
  let sinChofer: typeof filas = [];
  for (const linea of lineas) {
    const s = plano(linea);
    const v = /(\d+) viajes? (de )?agua/.exec(s);
    const chofer = /^chofer: ?(.+)$/i.exec(linea.trim());
    const marca = /scania/.test(s) ? "scania" : /\b(vw|ww)\b/.test(s) ? "vw" : null;
    if (v) sinChofer.push({ tabla: "consumos", fecha, tipo: "agua", cantidad: Number(v[1]), unidad: "viajes", nota: marca === "scania" ? "regador Scania" : marca ? "regador VW" : "regador", ...(marca ? { interno: REGADORES[marca] } : {}) });
    if (chofer) { for (const f of sinChofer) f.nota += `, chofer ${chofer[1].trim()}`; filas.push(...sinChofer); sinChofer = []; }
  }
  return { filas: [...filas, ...sinChofer], avisos: [] };
}

/** Renglon de horas de un equipo: «ex 01: 7 00 a 18 15 (pozo)». */
const HORAS_EQUIPO = /^[a-z]{1,4} ?-?\d{1,3}\b[^:]*: ?\d{1,2} \d{2} a \d{1,2} \d{2}\b/;

/** Charla sin datos: saludos, «ok», «entendido», emojis, mensajes borrados o enviados sin querer. */
const CHARLA = /^[\p{P}\p{S}\p{C}\s]*$|^(ok|okey|oki|entendido|gracias|buen[oa]s?|buen dia|dale|perfecto|listo|bueno|joya|de nada|se elimino este mensaje|se apr?ieta)\b/u;

/** Reconoce los partes de cada mensaje y junta los del mismo dia. */
export function proponer(mensajes: MensajeChat[]): Propuesta {
  const out: Propuesta = { filas: [], avisos: [], asistencia: [], sinReconocer: [], consultas: [], charla: 0 };
  const deMensaje = new Map<MensajeChat, Consulta>();
  const consultar = (m: MensajeChat, pregunta: string, tipo: Consulta["tipo"] = "dato") => {
    let c = deMensaje.get(m);
    if (!c) { c = { autor: m.autor, fecha: diaLocal(m.fecha), hora: horaLocal(m.fecha), tipo, texto: m.texto.trim(), preguntas: [] }; deMensaje.set(m, c); out.consultas.push(c); }
    c.preguntas.push(pregunta);
  };
  const unicos = new Map<string, { p: Parte; m: MensajeChat }[]>();
  const sumas = new Map<string, Fila & { tabla: "produccion" | "despachos" }>();
  const sumados = new Set<string>();
  for (const m of mensajes) {
    const lineas = m.texto.split("\n");
    const t = plano(m.texto);
    const { fecha, error } = fechaDe(m.texto, m);
    const horas = lineas.filter((l) => HORA.test(l)).length;
    const e = estado(norm(m.texto));
    let partes: Parte[];
    // Horas por equipo («VL 10: 7.00 a 18.30 (pozo)»): actividad, no produccion ni viajes (dueño, 16/12)
    if (/^horas trabajadas/.test(t) || lineas.filter((l) => HORAS_EQUIPO.test(plano(l))).length >= 2) partes = [horasEquipos(lineas, fecha)];
    else if (/^produccion planta/.test(t) || horas >= 3) partes = [horario(lineas, fecha)];
    else if (/\bvl ?\d/.test(t) && /viaje/.test(t) && !/palada|batea|\bpal\b/.test(t)) partes = viajes(lineas, fecha);
    else if (lineas.some((l) => /^(produccion|despachos)$/.test(SECCION(plano(l)) ?? ""))) partes = [produccionYDespacho(lineas, fecha)];
    else if (/^asistencia/.test(t)) partes = [{ filas: [], avisos: [], asistencia: lineas.slice(1).map((l) => l.trim()).filter(Boolean).join(" · ") }];
    else if (/stock/.test(t) || lineas.filter((l) => /\d\s*m3/i.test(l)).length >= 2) partes = [stock(lineas, fecha)];
    else if (/regador/.test(t) && !/\bvl ?\d/.test(t)) partes = [agua(lineas, fecha)];
    else if (/palada|\d ?pal\b/.test(t) && !/viaje|\bvl ?\d/.test(t)) partes = [paladas(lineas, fecha)];
    else if (/viaje|\bvl ?\d|palada/.test(t)) partes = viajes(lineas, fecha);
    else if (/se par[oa]\b|parada|no se trabaj|no se comienza/.test(t) && !HORA.test(m.texto) && e?.tipo === "parada") partes = [paradaSuelta(m, fecha, e.motivo!)];
    else {
      out.sinReconocer.push(`${corta(diaLocal(m.fecha))} ${m.autor}: ${lineas[0].trim()}`);
      if (m.adjunto || /\(archivo adjunto\)$/.test(m.texto.trim())) consultar(m, "foto o audio sin texto: ¿qué muestra o qué dice?", "adjunto");
      else if (CHARLA.test(t)) out.charla++;
      else consultar(m, "no se entiende qué informa: ¿es un dato para cargar?");
      continue;
    }
    if (error) { out.avisos.push(error); consultar(m, error); continue; }
    for (const p of partes) {
      out.avisos.push(...p.avisos, ...(p.dudas ?? []));
      for (const d of p.dudas ?? []) consultar(m, d);
      if (p.asistencia !== undefined) out.asistencia.push({ fecha, texto: p.asistencia });
      if (p.clave) { unicos.set(p.clave, [...(unicos.get(p.clave) ?? []), { p, m }]); continue; }
      const tablas = new Set(p.filas.map((f) => f.tabla));
      for (const tabla of tablas) if (tabla === "produccion" || tabla === "despachos") {
        if (sumados.has(`${tabla}|${fecha}`)) out.avisos.push(`${corta(fecha)} ${tabla}: dos partes del mismo día: se suman`);
        sumados.add(`${tabla}|${fecha}`);
      }
      for (const f of p.filas) {
        if (f.tabla !== "produccion" && f.tabla !== "despachos") { out.filas.push(f); continue; }
        const k = `${f.tabla}|${f.fecha}|${f.material}|${f.planta ?? ""}`;
        const previa = sumas.get(k);
        if (!previa) sumas.set(k, { ...f });
        else if (previa.tabla === "produccion" && f.tabla === "produccion") previa.cantidad += f.cantidad;
        else if (previa.tabla === "despachos" && f.tabla === "despachos") previa.bateas += f.bateas;
      }
    }
  }
  for (const [clave, ps] of unicos) {
    const [tipo, fecha, vl] = clave.split("|");
    if (ps.length > 1 && tipo === "viajes") {
      const aviso = `${corta(fecha)} viajes del ${vl}: dos partes el mismo día: no se carga ninguno`;
      out.avisos.push(aviso);
      for (const { m } of ps) consultar(m, `${aviso}: ¿cuál vale, o van los dos?`);
      continue;
    }
    if (ps.length > 1) {
      out.avisos.push(`${corta(fecha)} ${tipo}: ${ps.length} partes del mismo día: queda el último`);
      for (const { m } of ps.slice(0, -1)) consultar(m, `${corta(fecha)} ${tipo}: hay otro parte más nuevo del mismo día y quedó ese: ¿este se descarta?`);
    }
    out.filas.push(...ps[ps.length - 1].p.filas);
  }
  out.filas.push(...sumas.values());
  out.filas = tramosDelDia(out.filas, out.avisos);
  return out;
}

/** Texto para leer en la consola: dia por dia lo que se cargaria, despues los avisos, lo no reconocido y el total por tabla. */
export function formatear(p: Propuesta): string {
  const dias = [...new Set([...p.filas.map((f) => f.fecha), ...p.asistencia.map((a) => a.fecha)])].sort();
  const out: string[] = [];
  for (const dia of dias) {
    const de = <T extends Fila["tabla"]>(t: T) => p.filas.filter((f): f is Extract<Fila, { tabla: T }> => f.fecha === dia && f.tabla === t);
    const fila = (titulo: string, partes: string[]) => { if (partes.length) out.push(`  ${titulo}: ${partes.join(" · ")}`); };
    out.push(corta(dia));
    fila("Stock (m3)", de("stock_diario").map((f) => `${f.material} ${f.m3}`));
    const en = (f: { planta?: string }) => (f.planta ? ` (${f.planta})` : "");
    fila("Producción (paladas)", de("produccion").map((f) => `${f.material} ${f.cantidad}${en(f)}`));
    fila("Despacho (bateas)", de("despachos").map((f) => `${f.material} ${f.bateas}${en(f)}`));
    fila("Jornada", de("jornadas").map((f) => `${f.horas} h`));
    fila("Paradas", de("paradas").map((f) => `${f.desde}-${f.hasta} ${f.motivo} («${f.nota.slice(0, 60)}»)`));
    fila("Consumos", de("consumos").map((f) => `${f.tipo} ${f.cantidad} ${f.unidad} (${f.nota})`));
    const tramos = de("tramos");
    fila("Tramos", [...new Set(tramos.map((f) => f.equipo ?? "planta"))].map((q) => `${q} ${tramos.filter((f) => (f.equipo ?? "planta") === q).map((f) => `${f.desde}-${f.hasta} ${f.estado}${f.lugar ? ` ${f.lugar}` : ""}`).join(", ")}`));
    fila("Viajes", de("movimientos").map((f) => `${f.interno} ${f.destino} ${f.cantidad}`));
    fila("Asistencia (no se guarda)", p.asistencia.filter((a) => a.fecha === dia).map((a) => a.texto));
  }
  const listar = (titulo: string, xs: string[]) => { if (xs.length) out.push("", titulo, ...xs.map((x) => `  - ${x}`)); };
  listar("Avisos (no se cargan o hay que revisar):", p.avisos);
  listar("Sin reconocer:", p.sinReconocer);
  const porTabla = new Map<string, number>();
  for (const f of p.filas) porTabla.set(f.tabla, (porTabla.get(f.tabla) ?? 0) + 1);
  out.push("", `Filas propuestas: ${p.filas.length} (${[...porTabla].map(([t, n]) => `${t} ${n}`).join(", ")})`);
  const autores = new Map<string, number>();
  for (const c of p.consultas) autores.set(c.autor, (autores.get(c.autor) ?? 0) + 1);
  out.push(`Avisos: ${p.avisos.length}. Consultas para los autores: ${p.consultas.length}${autores.size ? ` (${[...autores].map(([a, n]) => `${a} ${n}`).join(", ")})` : ""}. Charla sin datos: ${p.charla}.`);
  return out.join("\n");
}
