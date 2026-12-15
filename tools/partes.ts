// Reconocedor sin IA de los partes diarios del grupo de produccion: propone filas para las tablas que ya existen.
// No escribe nada: la carga vive en partes-carga.ts. Lo dudoso no se propone: sale como aviso para revisar.
import type { MensajeChat } from "./importar-chat";

export type Motivo = "clima" | "rotura" | "mantenimiento" | "cambio_mallas" | "falta_personal" | "otro";
export type Fila =
  | { tabla: "stock_diario"; fecha: string; material: string; m3: number }
  | { tabla: "produccion"; fecha: string; material: string; cantidad: number; planta?: PlantaDicha }
  | { tabla: "despachos"; fecha: string; material: string; bateas: number; planta?: PlantaDicha }
  | { tabla: "paradas"; fecha: string; desde: string; hasta: string; motivo: Motivo; nota: string }
  | { tabla: "consumos"; fecha: string; tipo: "gasoil" | "agua"; cantidad: number; unidad: "litros" | "viajes"; nota: string }
  | { tabla: "movimientos"; fecha: string; origen: string; destino: string; cantidad: number }
  | { tabla: "jornadas"; fecha: string; horas: number };
/** Planta que nombra el mensaje (si no nombra ninguna, la carga reparte entre las elegidas). */
export type PlantaDicha = "PA07" | "PA04";
export type Propuesta = { filas: Fila[]; avisos: string[]; asistencia: { fecha: string; texto: string }[]; sinReconocer: string[] };
/** Lo que sale de un mensaje: `clave` agrupa los partes que no se pueden sumar (el mismo stock, horario o camion del dia). */
type Parte = { clave?: string; filas: Fila[]; avisos: string[]; asistencia?: string };

const norm = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const plano = (s: string) => norm(s).replace(/\./g, " ").replace(/\s+/g, " ").trim();
const pad = (n: number | string) => String(n).padStart(2, "0");
const corta = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
/** Dia de Mendoza (UTC-3) en que se mando el mensaje. */
const diaLocal = (d: Date) => new Date(d.getTime() - 3 * 3600e3).toISOString().slice(0, 10);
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
function material(s: string): { nombre: string | null; aviso?: string } {
  if (/6 ?\/ ?38/.test(s)) return { nombre: "6.38" };
  if (/6 ?\/ ?25/.test(s)) return { nombre: "ripio 6/25" };
  if (/\bripio\b/.test(s)) return { nombre: "ripio 6/25", aviso: "ripio sin medida: se toma 6/25" };
  if (/\b(a|arena) ?lavada/.test(s)) return { nombre: "arena lavada" };
  if (/\b(a|arena) ?comun/.test(s)) return { nombre: "arena comun" };
  if (/\b(t|tierra)( de)? ?embanque/.test(s)) return { nombre: "tierra de embanque" };
  const otro = /\b(barro|rechazo)\b/.exec(s);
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
  return { clave: `stock|${fecha}`, filas, avisos };
}

function produccionYDespacho(lineas: string[], fecha: string): Parte {
  const avisos: string[] = [];
  const suma = new Map<string, Fila & { tabla: "produccion" | "despachos" }>();
  let seccion: "produccion" | "despachos" | null = null;
  let planta: PlantaDicha | undefined;
  for (const s of lineas.map(plano)) {
    if (/\bpa ?0?7\b|\bdb ?900\b|\b900 ?db\b/.test(s)) planta = "PA07";
    else if (/\bpa ?0?4\b|\bdb ?600\b|\b600 ?db\b/.test(s)) planta = "PA04";
    if (/^produccion$/.test(s)) seccion = "produccion";
    else if (/^despacho$/.test(s)) seccion = "despachos";
    const n = /^(\d+) (.+)$/.exec(s);
    if (!n || !seccion) continue;
    const mat = material(n[2]);
    const unidadMal = seccion === "despachos" ? /^pal\b/.test(n[2]) : /^bateas?\b/.test(n[2]);
    if (!mat.nombre || unidadMal) { avisos.push(`${corta(fecha)} ${seccion}: "${s}": ${!mat.nombre ? "material desconocido" : seccion === "despachos" ? "despacho en paladas" : "producción en bateas"}, no se carga`); continue; }
    if (mat.aviso) avisos.push(`${corta(fecha)} ${seccion}: ${mat.aviso}`);
    const clave = `${seccion}|${mat.nombre}|${planta ?? ""}`;
    const previa = suma.get(clave);
    if (previa) avisos.push(`${corta(fecha)} ${seccion}: ${mat.nombre} aparece dos veces: se suman`);
    const cantidad = Number(n[1]) + (previa ? (previa.tabla === "produccion" ? previa.cantidad : previa.bateas) : 0);
    const base = { fecha, material: mat.nombre, ...(planta ? { planta } : {}) };
    suma.set(clave, seccion === "produccion" ? { tabla: seccion, ...base, cantidad } : { tabla: seccion, ...base, bateas: cantidad });
  }
  return { filas: [...suma.values()], avisos };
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
    if (!e || (e.tipo === "parada" && abierta?.motivo === e.motivo)) continue;
    cerrar(hora);
    if (e.tipo === "parada") abierta = { desde: hora, motivo: e.motivo!, nota: h[4].trim().slice(0, 140) };
    if (e.tipo === "fin") filas.push({ tabla: "jornadas", fecha, horas: Math.round(((min - inicio) / 60) * 2) / 2 });
  }
  if (abierta) avisos.push(`${corta(fecha)} horario: falta «fin del turno»: la última parada no se carga`);
  return { clave: `horario|${fecha}`, filas, avisos };
}

const DESTINOS = ["desacopio arena lavada", "zaranda", "grilla", "acopio", "destape", "rechazo", "arena lavada", "agua"];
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
  if (total !== null && total !== suma) return [{ filas: [], avisos: [...avisos, `${corta(fecha)} viajes: dice total ${total} pero suma ${suma}: no se carga`] }];
  const agua = pares.filter((p) => p.destino === "agua").map((p): Fila => ({ tabla: "consumos", fecha, tipo: "agua", cantidad: p.n, unidad: "viajes", nota: /\b(vw|ww)\b/.test(plano(lineas.join(" "))) ? "regador VW" : "regador" }));
  const partes: Parte[] = [{ filas: agua, avisos }];
  for (const vl of new Set(pares.filter((p) => p.destino !== "agua").map((p) => p.vl))) {
    if (!vl) { avisos.push(`${corta(fecha)} viajes: no dice qué camión: no se carga`); continue; }
    const filas = pares.filter((p) => p.vl === vl && p.destino !== "agua").map((p): Fila => ({ tabla: "movimientos", fecha, origen: interno(vl), destino: p.destino, cantidad: p.n }));
    partes.push({ clave: `viajes|${fecha}|${interno(vl)}`, filas, avisos: [] });
  }
  return partes;
}

function agua(lineas: string[], fecha: string): Parte {
  const filas: (Fila & { tabla: "consumos" })[] = [];
  let sinChofer: typeof filas = [];
  for (const linea of lineas) {
    const s = plano(linea);
    const v = /(\d+) viajes? (de )?agua/.exec(s);
    const chofer = /^chofer: ?(.+)$/i.exec(linea.trim());
    if (v) sinChofer.push({ tabla: "consumos", fecha, tipo: "agua", cantidad: Number(v[1]), unidad: "viajes", nota: /scania/.test(s) ? "regador Scania" : /\b(vw|ww)\b/.test(s) ? "regador VW" : "regador" });
    if (chofer) { for (const f of sinChofer) f.nota += `, chofer ${chofer[1].trim()}`; filas.push(...sinChofer); sinChofer = []; }
  }
  return { filas: [...filas, ...sinChofer], avisos: [] };
}

/** Reconoce los partes de cada mensaje y junta los del mismo dia. */
export function proponer(mensajes: MensajeChat[]): Propuesta {
  const out: Propuesta = { filas: [], avisos: [], asistencia: [], sinReconocer: [] };
  const unicos = new Map<string, Parte[]>();
  const sumas = new Map<string, Fila & { tabla: "produccion" | "despachos" }>();
  const sumados = new Set<string>();
  for (const m of mensajes) {
    const lineas = m.texto.split("\n");
    const t = plano(m.texto);
    const { fecha, error } = fechaDe(m.texto, m);
    const horas = lineas.filter((l) => HORA.test(l)).length;
    let partes: Parte[];
    if (/^produccion planta/.test(t) || horas >= 3) partes = [horario(lineas, fecha)];
    else if (lineas.some((l) => /^(produccion|despacho)$/.test(plano(l)))) partes = [produccionYDespacho(lineas, fecha)];
    else if (/^asistencia/.test(t)) partes = [{ filas: [], avisos: [], asistencia: lineas.slice(1).map((l) => l.trim()).filter(Boolean).join(" · ") }];
    else if (/stock/.test(t) || lineas.filter((l) => /\d\s*m3/i.test(l)).length >= 2) partes = [stock(lineas, fecha)];
    else if (/regador/.test(t) && !/\bvl ?\d/.test(t)) partes = [agua(lineas, fecha)];
    else if (/viaje|\bvl ?\d|palada/.test(t)) partes = viajes(lineas, fecha);
    else { out.sinReconocer.push(`${corta(diaLocal(m.fecha))} ${m.autor}: ${lineas[0].trim()}`); continue; }
    if (error) { out.avisos.push(error); continue; }
    for (const p of partes) {
      out.avisos.push(...p.avisos);
      if (p.asistencia !== undefined) out.asistencia.push({ fecha, texto: p.asistencia });
      if (p.clave) { unicos.set(p.clave, [...(unicos.get(p.clave) ?? []), p]); continue; }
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
    if (ps.length > 1 && tipo === "viajes") { out.avisos.push(`${corta(fecha)} viajes del ${vl}: dos partes el mismo día: no se carga ninguno`); continue; }
    if (ps.length > 1) out.avisos.push(`${corta(fecha)} ${tipo}: ${ps.length} partes del mismo día: queda el último`);
    out.filas.push(...ps[ps.length - 1].filas);
  }
  out.filas.push(...sumas.values());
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
    fila("Viajes", de("movimientos").map((f) => `${f.origen} ${f.destino} ${f.cantidad}`));
    fila("Asistencia (no se guarda)", p.asistencia.filter((a) => a.fecha === dia).map((a) => a.texto));
  }
  const listar = (titulo: string, xs: string[]) => { if (xs.length) out.push("", titulo, ...xs.map((x) => `  - ${x}`)); };
  listar("Avisos (no se cargan o hay que revisar):", p.avisos);
  listar("Sin reconocer:", p.sinReconocer);
  const porTabla = new Map<string, number>();
  for (const f of p.filas) porTabla.set(f.tabla, (porTabla.get(f.tabla) ?? 0) + 1);
  out.push("", `Filas propuestas: ${p.filas.length} (${[...porTabla].map(([t, n]) => `${t} ${n}`).join(", ")})`);
  return out.join("\n");
}
