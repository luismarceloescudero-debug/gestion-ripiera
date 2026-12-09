// Requerimiento de las plantas de hormigon: logica pura (sin base de datos ni Telegram), la usan el bot y la app.

/** Un viaje es una batea de 20 m3. */
export const M3_POR_VIAJE = 20;

export type FilaRequerimiento = {
  planta: string; concepto: "requerido" | "en_planta"; material: string | null; viajes: number | null; m3Hormigon: number | null; creada: string;
};
export type Receta = { material: string; m3PorM3: number };
export type MaterialRequerido = { material: string; requerido: number; enPlanta: number };
export type Requerimiento = { m3Hormigon: number; sinReceta: boolean; materiales: MaterialRequerido[]; plantas: { planta: string; m3Hormigon: number }[]; informes: number };
export type Producido = { material: string; viajes: number };
export type Comparacion = MaterialRequerido & { producido: number; faltan: number; cumplido: boolean };

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
const viajesDe = (m3: number) => Math.ceil(m3 / M3_POR_VIAJE - 1e-9) || 0; // || 0 evita el -0

/**
 * Junta lo que informaron las plantas para un dia. Si una planta informa de nuevo lo mismo (mismos m3 de hormigon, o mismo material y concepto)
 * vale el ultimo. Los viajes por material salen de los viajes pedidos mas los m3 de hormigon por la receta; se redondea hacia arriba por material.
 */
export function armarRequerimiento(filas: FilaRequerimiento[], recetas: Receta[]): Requerimiento {
  const nombres = new Map<string, string>(); // primer nombre con que se vio cada material
  const ultimas = new Map<string, FilaRequerimiento>();
  const ordenadas = filas.map((f, i) => ({ f, i })).sort((a, b) => a.f.creada.localeCompare(b.f.creada) || a.i - b.i).map((x) => x.f);
  for (const f of filas) if (f.material?.trim() && !nombres.has(norm(f.material))) nombres.set(norm(f.material), f.material.trim());
  for (const f of ordenadas) {
    const hormigon = f.m3Hormigon !== null && f.material === null;
    if (hormigon) ultimas.set(`h|${norm(f.planta)}`, f);
    else if (f.material?.trim() && f.viajes !== null) ultimas.set(`v|${norm(f.planta)}|${norm(f.material)}|${f.concepto}`, f);
  }

  let m3Hormigon = 0;
  const plantas: { planta: string; m3Hormigon: number }[] = [];
  const m3PorMaterial = new Map<string, number>();
  const enPlanta = new Map<string, number>();
  for (const f of ultimas.values()) {
    if (f.material === null) { m3Hormigon += f.m3Hormigon ?? 0; plantas.push({ planta: f.planta, m3Hormigon: f.m3Hormigon ?? 0 }); continue; }
    const k = norm(f.material);
    if (f.concepto === "en_planta") enPlanta.set(k, (enPlanta.get(k) ?? 0) + (f.viajes ?? 0));
    else m3PorMaterial.set(k, (m3PorMaterial.get(k) ?? 0) + (f.viajes ?? 0) * M3_POR_VIAJE);
  }

  const validas = recetas.filter((r) => r.m3PorM3 > 0 && r.material.trim());
  const orden: string[] = [];
  const vistos = new Set<string>();
  const ver = (k: string) => { if (!vistos.has(k)) { vistos.add(k); orden.push(k); } };
  if (m3Hormigon > 0) {
    for (const r of validas) {
      const k = norm(r.material);
      nombres.set(k, r.material.trim());
      m3PorMaterial.set(k, (m3PorMaterial.get(k) ?? 0) + m3Hormigon * r.m3PorM3);
      ver(k);
    }
  }
  for (const f of ultimas.values()) if (f.material !== null) ver(norm(f.material));

  return {
    m3Hormigon, plantas, informes: ultimas.size,
    sinReceta: m3Hormigon > 0 && validas.length === 0,
    materiales: orden.map((k) => ({ material: nombres.get(k) ?? k, requerido: viajesDe(m3PorMaterial.get(k) ?? 0), enPlanta: enPlanta.get(k) ?? 0 })),
  };
}

/** Viajes producidos por material: bateas = viajes, m3 se divide por 20. Paladas y toneladas no se convierten (se cuentan aparte). */
export function viajesProducidos(filas: { material: string; cantidad: number; unidad: string }[]): { porMaterial: Producido[]; sinConvertir: number } {
  const por = new Map<string, Producido>();
  let sinConvertir = 0;
  for (const f of filas) {
    if (f.unidad !== "bateas" && f.unidad !== "m3") { sinConvertir++; continue; }
    const k = norm(f.material);
    const actual = por.get(k) ?? { material: f.material, viajes: 0 };
    actual.viajes += f.unidad === "bateas" ? f.cantidad : f.cantidad / M3_POR_VIAJE;
    por.set(k, actual);
  }
  return { porMaterial: [...por.values()], sinConvertir };
}

export function compararConProduccion(req: Requerimiento, producido: Producido[]): Comparacion[] {
  return req.materiales.map((m) => {
    const hecho = producido.filter((p) => norm(p.material) === norm(m.material)).reduce((s, p) => s + p.viajes, 0);
    const falta = m.requerido - hecho;
    const faltan = falta < 1e-9 ? 0 : falta; // tolera los flotantes de sumar m3 / 20
    return { ...m, producido: hecho, faltan, cumplido: faltan === 0 };
  });
}

/** Cuantos m3 de ese material lleva cada m3 de hormigon: numero mayor que 0 y hasta 5; acepta coma o punto. */
export function parsearM3PorM3(texto: string): number | null {
  const t = texto.trim().replace(",", ".");
  if (!/^\d+(\.\d+)?$/.test(t)) return null;
  const n = Number(t);
  return n > 0 && n <= 5 ? n : null;
}

export type DiaRequerimiento = Requerimiento & { comparacion: Comparacion[]; sinConvertir: number };

/** Todo lo de un dia: lo que se pidio, lo producido y la comparacion. */
export function armarDia(filas: FilaRequerimiento[], recetas: Receta[], produccion: { material: string; cantidad: number; unidad: string }[]): DiaRequerimiento {
  const req = armarRequerimiento(filas, recetas);
  const prod = viajesProducidos(produccion);
  return { ...req, comparacion: compararConProduccion(req, prod.porMaterial), sinConvertir: prod.sinConvertir };
}

const num = (n: number) => new Intl.NumberFormat("es-AR", { maximumFractionDigits: 1 }).format(n);
const viajes = (n: number) => `${num(n)} ${n === 1 ? "viaje" : "viajes"}`;

/** Texto para el bot. Si el dia ya empezo (fecha <= hoy) compara con lo producido; si es futuro solo muestra lo pedido. */
export function textoDia(d: DiaRequerimiento, fecha: string, hoy: string): string {
  const manana = new Date(Date.parse(`${hoy}T12:00:00Z`) + 86400000).toISOString().slice(0, 10);
  const nombre = fecha === hoy ? "hoy" : fecha === manana ? "mañana" : fecha;
  const l = [`Requerimiento para ${nombre} (${fecha}):`];
  if (d.informes === 0) return [...l, "Nadie informó requerimiento para ese día."].join("\n");
  for (const p of d.plantas) l.push(`• ${p.planta}: ${num(p.m3Hormigon)} m3 de hormigón`);
  if (d.sinReceta) l.push("No hay recetas de hormigón cargadas, así que no calculé los viajes. Cargalas con /editar → Recetas de hormigón.");
  const yaEmpezo = fecha <= hoy;
  for (const m of d.comparacion) {
    const planta = m.enPlanta > 0 ? ` (en planta: ${viajes(m.enPlanta)})` : "";
    if (m.requerido === 0) l.push(`• ${m.material}: ${viajes(m.enPlanta)} en planta`);
    else if (yaEmpezo) l.push(`• ${m.material}: pedidos ${num(m.requerido)}, producidos ${num(m.producido)}, ${m.cumplido ? "cumplido ✅" : `faltan ${num(m.faltan)}`}${planta}`);
    else l.push(`• ${m.material}: ${viajes(m.requerido)}${planta}`);
  }
  if (yaEmpezo && d.sinConvertir > 0) l.push(`(Hay ${d.sinConvertir} carga(s) de producción en paladas o toneladas que no pude pasar a viajes.)`);
  return l.join("\n");
}
