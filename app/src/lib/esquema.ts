/** Esquema del proceso de la Ripiera: cajas (plantas, equipos, acopios) y flechas que el dueño corrige a mano. */

export type TipoCaja = "origen" | "planta" | "equipo" | "lavado" | "pileta" | "acopio";
export type Caja = { id: string; nombre: string; detalle?: string; tipo: TipoCaja; x: number; y: number; ancho: number; alto: number };
export type Flecha = { id: string; desde: string; hasta: string; rotulo?: string };
export type Esquema = { version: 1; cajas: Caja[]; flechas: Flecha[] };

/** Tamaño del lienzo en puntos; en pantallas angostas se dibuja achicado. */
export const ANCHO = 1000;
export const ALTO = 1100;

const caja = (id: string, nombre: string, detalle: string, tipo: TipoCaja, x: number, y: number, ancho = 180, alto = 72): Caja => ({ id, nombre, detalle, tipo, x, y, ancho, alto });

// Fuente: ESQUEMA RIPIERA FV.xlsx (16/12) y estructura confirmada por el dueño el 15/12. Cifras por mes.
const CAJAS: Caja[] = [
  caja("pozo", "Pozo", "Crudo", "origen", 410, 20),
  caja("pa04", "Dibacco PA04", "Tolva · DB600 · 122 h", "planta", 90, 150),
  caja("pa07", "Dibacco PA07", "Tolva · DB900 · 78 h", "planta", 680, 150),
  caja("trit", "Trituradora", "TRIT-PA04", "equipo", 380, 290),
  caja("zar04", "Zaranda PA04", "7.030 m3", "equipo", 90, 420),
  caja("zar07", "Zaranda PA07", "3.284 m3", "equipo", 680, 420),
  caja("ripio", "Acopio ripio 6/25", "5.907 m3", "acopio", 90, 640),
  caja("lav", "Lavado de arena", "Entra #0-6 · 10.818 m3", "lavado", 600, 590, 220),
  caja("torn1", "Tornillo 1", "110 m3/turno", "lavado", 440, 740, 160),
  caja("torn2", "Tornillo 2", "110 m3/turno", "lavado", 620, 740, 160),
  caja("torn3", "Tornillo 3", "180 m3/turno", "lavado", 800, 740, 160),
  caja("arena", "Acopio arena lavada", "8.000 m3", "acopio", 90, 870),
  caja("pil1", "Pileta 1", "20.000 l", "pileta", 420, 1000, 140, 64),
  caja("pil2", "Pileta 2", "108.000 l", "pileta", 620, 1000, 140, 64),
  caja("pil3", "Pileta 3", "108.000 l", "pileta", 820, 1000, 140, 64),
];

const PARES: [string, string, string?][] = [
  ["pozo", "pa04"], ["pozo", "pa07"], ["pa04", "zar04"], ["pa07", "zar07"],
  ["zar04", "trit", "#>25"], ["zar07", "trit", "#>25"], ["trit", "zar04"],
  ["zar04", "ripio", "#6-25"], ["zar07", "ripio", "#6-25"], ["zar04", "lav", "#0-6"], ["zar07", "lav", "#0-6"],
  ["lav", "torn1"], ["lav", "torn2"], ["lav", "torn3"], ["torn1", "arena"], ["torn2", "arena"], ["torn3", "arena"],
  ["torn1", "pil1", "pulpa"], ["torn2", "pil1", "pulpa"], ["torn3", "pil1", "pulpa"], ["pil1", "pil2"], ["pil2", "pil3"],
];

export const ESQUEMA_INICIAL: Esquema = {
  version: 1,
  cajas: CAJAS,
  flechas: PARES.map(([desde, hasta, rotulo], i) => ({ id: `f${i + 1}`, desde, hasta, ...(rotulo ? { rotulo } : {}) })),
};

const limitar = (v: number, min: number, max: number) => Math.min(Math.max(v, min), max);
const existe = (e: Esquema, desde: string, hasta: string) => e.flechas.some((f) => f.desde === desde && f.hasta === hasta);

export function moverCaja(e: Esquema, id: string, x: number, y: number): Esquema {
  return { ...e, cajas: e.cajas.map((c) => (c.id === id ? { ...c, x: Math.round(limitar(x, 0, ANCHO - c.ancho)), y: Math.round(limitar(y, 0, ALTO - c.alto)) } : c)) };
}

/** Devuelve el mismo esquema (sin cambios) si la flecha uniría una caja consigo misma o ya existe. */
export function agregarFlecha(e: Esquema, desde: string, hasta: string): Esquema {
  if (desde === hasta || existe(e, desde, hasta)) return e;
  const n = Math.max(0, ...e.flechas.map((f) => Number(f.id.slice(1)) || 0)) + 1;
  return { ...e, flechas: [...e.flechas, { id: `f${n}`, desde, hasta }] };
}

export function invertirFlecha(e: Esquema, id: string): Esquema {
  const f = e.flechas.find((x) => x.id === id);
  if (!f || existe(e, f.hasta, f.desde)) return e;
  return { ...e, flechas: e.flechas.map((x) => (x.id === id ? { ...x, desde: f.hasta, hasta: f.desde } : x)) };
}

export function borrarFlecha(e: Esquema, id: string): Esquema {
  return { ...e, flechas: e.flechas.filter((f) => f.id !== id) };
}

/** Lee lo guardado en el aparato: solo posiciones de cajas conocidas y flechas válidas; si no se entiende, el original. */
export function leerGuardado(texto: string | null): Esquema {
  try {
    const g = JSON.parse(texto ?? "");
    if (g?.version !== 1 || !Array.isArray(g.cajas) || !Array.isArray(g.flechas)) return ESQUEMA_INICIAL;
    let e: Esquema = { ...ESQUEMA_INICIAL, flechas: [] };
    for (const c of g.cajas) if (typeof c?.x === "number" && typeof c?.y === "number") e = moverCaja(e, c.id, c.x, c.y);
    const ids = new Set(e.cajas.map((c) => c.id));
    const vistos = new Set<string>();
    for (const f of g.flechas) {
      const clave = `${f?.desde}>${f?.hasta}`;
      if (typeof f?.id !== "string" || !ids.has(f.desde) || !ids.has(f.hasta) || f.desde === f.hasta || vistos.has(clave)) continue;
      vistos.add(clave);
      e.flechas.push({ id: f.id, desde: f.desde, hasta: f.hasta, ...(typeof f.rotulo === "string" ? { rotulo: f.rotulo } : {}) });
    }
    return e;
  } catch {
    return ESQUEMA_INICIAL;
  }
}

/** Punto del borde de la caja en la recta que va de su centro hacia `hacia`: ahí empieza o termina la flecha. */
export function puntoDeBorde(c: { x: number; y: number; ancho: number; alto: number }, hacia: { x: number; y: number }) {
  const cx = c.x + c.ancho / 2, cy = c.y + c.alto / 2;
  const dx = hacia.x - cx, dy = hacia.y - cy;
  if (dx === 0 && dy === 0) return { x: cx, y: cy };
  const k = Math.min(dx ? c.ancho / 2 / Math.abs(dx) : Infinity, dy ? c.alto / 2 / Math.abs(dy) : Infinity);
  return { x: cx + dx * k, y: cy + dy * k };
}
