// Infraestructura de la Ripiera con datos de REFERENCIA editables (spec docs/specs/infraestructura.md).
// «referencia» = valor tipico del rubro puesto para no esperar: NO esta medido en la Ripiera. «esquema» = lo dijo el dueño en su esquema.

export type Fuente = "referencia" | "esquema";
export type CampoInfra = { clave: string; etiqueta: string; unidad?: string; ref: string; fuente: Fuente };
export type GrupoInfra = "plantas" | "tolvas" | "cintas" | "zarandas" | "trituradora" | "tornillos" | "motores";
export type Elemento = { id: string; nombre: string; grupo: GrupoInfra; campos: CampoInfra[] };
/** «elemento.campo» → valor que escribio el dueño. Lo que no esta aca es la referencia. */
export type Ediciones = Record<string, string>;

export const GRUPOS_INFRA: { id: GrupoInfra; texto: string }[] = [
  { id: "plantas", texto: "Plantas" }, { id: "tolvas", texto: "Tolvas" }, { id: "cintas", texto: "Cintas y bandas" }, { id: "zarandas", texto: "Zarandas" },
  { id: "trituradora", texto: "Trituradora" }, { id: "tornillos", texto: "Tornillos de lavado" }, { id: "motores", texto: "Motores" },
];

const c = (clave: string, etiqueta: string, ref: string, unidad?: string, fuente: Fuente = "referencia"): CampoInfra => ({ clave, etiqueta, ref, unidad, fuente });
const el = (id: string, nombre: string, grupo: GrupoInfra, campos: CampoInfra[]): Elemento => ({ id, nombre, grupo, campos });

const planta = (id: string, nombre: string, modelo: string) => el(id, nombre, "plantas", [
  c("modelo", "Modelo", modelo, undefined, "esquema"), c("capacidad", "Capacidad", "120", "tn/h"), c("motor", "Motor principal", "75", "kW"),
]);
const tolva = (id: string, nombre: string) => el(id, nombre, "tolvas", [
  c("volumen", "Volumen", "12", "m3"), c("boca", "Boca de carga (largo x ancho)", "4,0 x 3,0", "m"), c("parrilla", "Abertura de la parrilla", "250", "mm"),
]);
const cinta = (id: string, nombre: string, ancho: string, largo: string) => el(id, nombre, "cintas", [
  c("ancho", "Ancho de banda", ancho, "mm"), c("largo", "Largo entre centros", largo, "m"), c("velocidad", "Velocidad", "2,0", "m/s"),
  c("banda", "Banda (tipo)", "Goma 3 lonas, cubierta 4+2 mm"), c("inclinacion", "Inclinación", "16", "°"),
]);
const zaranda = (id: string, nombre: string) => el(id, nombre, "zarandas", [
  c("pisos", "Pisos", "2"), c("mallas", "Mallas (cortes)", "6 y 25", "mm", "esquema"), c("medidas", "Superficie (largo x ancho)", "4,8 x 1,5", "m"), c("inclinacion", "Inclinación", "18", "°"),
]);
const tornillo = (id: string, nombre: string, cap: string) => el(id, nombre, "tornillos", [
  c("capacidad", "Capacidad", cap, "m3/turno", "esquema"), c("diametro", "Diámetro de la espiral", "900", "mm"), c("largo", "Largo", "7,5", "m"), c("inclinacion", "Inclinación", "17", "°"),
]);
const motor = (id: string, nombre: string, kw: string) => el(id, nombre, "motores", [
  c("potencia", "Potencia", kw, "kW"), c("tension", "Tensión", "380", "V"), c("polos", "Polos / velocidad", "4 polos, 1450", "rpm"), c("marca", "Marca", "a completar"),
]);

export const ELEMENTOS: Elemento[] = [
  planta("pa04", "Dibacco PA04", "DB600"), planta("pa07", "Dibacco PA07", "DB900"),
  tolva("tolva-pa04", "Tolva PA04"), tolva("tolva-pa07", "Tolva PA07"),
  cinta("cinta-pa04", "Cinta PA04 (tolva → zaranda)", "800", "12"), cinta("cinta-pa07", "Cinta PA07 (tolva → zaranda)", "800", "12"),
  cinta("cinta-trit", "Cinta de retorno a la trituradora (#>25)", "650", "10"), cinta("cinta-ripio", "Cinta de salida de ripio 6/25", "650", "15"),
  zaranda("zar04", "Zaranda PA04"), zaranda("zar07", "Zaranda PA07"),
  el("trit", "Trituradora (TRIT-PA04)", "trituradora", [
    c("tipo", "Tipo", "Mandíbula"), c("boca", "Boca de entrada", "900 x 600", "mm"), c("salida", "Abertura de salida", "25", "mm"), c("capacidad", "Capacidad", "80", "tn/h"),
  ]),
  tornillo("torn1", "Tornillo 1", "110"), tornillo("torn2", "Tornillo 2", "110"), tornillo("torn3", "Tornillo 3", "180"),
  motor("mot-torn1", "Motor tornillo 1", "22"), motor("mot-torn2", "Motor tornillo 2", "22"), motor("mot-torn3", "Motor tornillo 3", "37"),
  motor("mot-cinta-pa04", "Motor cinta PA04", "15"), motor("mot-cinta-pa07", "Motor cinta PA07", "15"),
  motor("mot-cinta-trit", "Motor cinta de retorno", "11"), motor("mot-cinta-ripio", "Motor cinta de ripio", "11"),
];

export function valorDe(e: Ediciones, id: string, campo: CampoInfra): { valor: string; editado: boolean } {
  const v = e[`${id}.${campo.clave}`];
  return v !== undefined ? { valor: v, editado: true } : { valor: campo.ref, editado: false };
}

/** Guarda lo que escribio el dueño; vacio o igual a la referencia vuelve a «referencia». */
export function editar(e: Ediciones, id: string, campo: CampoInfra, valor: string): Ediciones {
  const { [`${id}.${campo.clave}`]: _, ...resto } = e;
  const limpio = valor.trim();
  return limpio === "" || limpio === campo.ref ? resto : { ...resto, [`${id}.${campo.clave}`]: limpio };
}

export const volverAReferencia = (e: Ediciones, id: string): Ediciones => Object.fromEntries(Object.entries(e).filter(([k]) => !k.startsWith(`${id}.`)));

export function leerEdiciones(json: string | null): Ediciones {
  try {
    const o = JSON.parse(json ?? "{}");
    return o && typeof o === "object" && !Array.isArray(o) ? Object.fromEntries(Object.entries(o).filter(([, v]) => typeof v === "string")) as Ediciones : {};
  } catch { return {}; }
}
