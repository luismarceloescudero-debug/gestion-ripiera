// Lectura de la planilla de /importar: logica pura (sin base de datos ni Telegram). Contrato de columnas = docs/plantillas/plantilla-importacion.xlsx.
import * as XLSX from "xlsx";
import { parsearAnio, parsearDni, parsearTelefono } from "./editar.ts";

export const MAX_FILAS = 500;
export const MAX_BYTES = 1024 * 1024;

export type FilaPersona = { fila: number; nombre: string; dni: string | null; telefono: string | null; cargo: string | null; etiquetas: string[]; invitar: boolean };
export type FilaEquipo = { fila: number; interno: string; tipo: string; marca: string | null; modelo: string | null; dominio: string | null; anio: number | null; etiquetas: string[] };
export type FilaServicio = { fila: number; tipoEquipo: string; servicio: string };
export type ErrorFila = { hoja: string; fila: number; motivo: string };
export type Planilla = { personal: FilaPersona[]; equipos: FilaEquipo[]; servicios: FilaServicio[]; errores: ErrorFila[] };

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
const celda = (v: unknown): string => (v === null || v === undefined ? "" : String(v).trim());
const vacia = (n: string | null) => (n === "" ? null : n);

const COLUMNAS = {
  Personal: ["Nombre", "DNI", "Cargo", "Etiquetas", "Invitar"],
  Equipos: ["Interno", "Tipo", "Marca", "Modelo", "Dominio", "Año", "Etiquetas"],
  Servicios: ["Tipo de equipo", "Servicio"],
} as const;
type Hoja = keyof typeof COLUMNAS;

/** Columnas de teléfono que se aceptan (la planilla puede tener una o dos). */
const TELEFONOS = ["Teléfono", "Teléfono 1", "Teléfono 2"];

const etiquetas = (t: string): string[] => [...new Set(t.split(";").map((x) => x.trim()).filter(Boolean))];

/** Lee una hoja: devuelve las filas (numero de fila de Excel + celdas por nombre de columna) o un error si faltan columnas o hay demasiadas filas. */
function filasDe(hoja: Hoja, matriz: unknown[][], errores: ErrorFila[]): { fila: number; c: Record<string, string> }[] {
  const cab = (matriz[0] ?? []).map((x) => norm(celda(x)));
  const falta: string[] = COLUMNAS[hoja].filter((c) => !cab.includes(norm(c)));
  // Personal: hace falta al menos una columna de teléfono (Teléfono, Teléfono 1 o Teléfono 2).
  const telefonos = hoja === "Personal" ? TELEFONOS.filter((t) => cab.includes(norm(t))) : [];
  if (hoja === "Personal" && telefonos.length === 0) falta.push("Teléfono");
  if (falta.length) { errores.push({ hoja, fila: 1, motivo: `Falta la columna ${falta.join(", ")}. Usá la plantilla.` }); return []; }
  const idx = Object.fromEntries(COLUMNAS[hoja].map((c) => [c, cab.indexOf(norm(c))]));
  const idxTel = telefonos.map((t) => cab.indexOf(norm(t)));
  // En Personal, el teléfono es el primero que sea un teléfono válido (Teléfono 1, después Teléfono 2); si ninguno sirve, queda el primero con texto para avisar el error.
  const todas = matriz.slice(1).map((r, i) => ({ fila: i + 2, c: { ...Object.fromEntries(COLUMNAS[hoja].map((c) => [c, celda(r[idx[c]])])), ...(hoja === "Personal" ? { Teléfono: idxTel.map((k) => celda(r[k])).find((v) => parsearTelefono(v) !== null) ?? idxTel.map((k) => celda(r[k])).find((v) => v !== "") ?? "" } : {}) } as Record<string, string> }))
    .filter((x) => Object.values(x.c).some((v) => v !== ""));
  if (todas.length > MAX_FILAS) { errores.push({ hoja, fila: 1, motivo: `La hoja tiene más de ${MAX_FILAS} filas: dividila en partes de ${MAX_FILAS}.` }); return []; }
  return todas.filter((x) => !norm(Object.values(x.c)[0]).startsWith("ejemplo"));
}

export function parsearPlanilla(datos: Uint8Array): Planilla {
  const r: Planilla = { personal: [], equipos: [], servicios: [], errores: [] };
  if (datos.length > MAX_BYTES) { r.errores.push({ hoja: "", fila: 0, motivo: "El archivo es muy grande (máximo 1 MB)." }); return r; }
  let wb: XLSX.WorkBook;
  // sheetRows corta la lectura de filas; mas abajo se recortan las columnas: una celda perdida en XFD1048576 no arma una matriz enorme.
  try { wb = XLSX.read(datos, { type: "array", sheetRows: MAX_FILAS + 2 }); } catch { r.errores.push({ hoja: "", fila: 0, motivo: "No pude leer el archivo: ¿es la planilla .xlsx?" }); return r; }
  const hojas = new Map(wb.SheetNames.map((n) => [norm(n), n]));
  if (!Object.keys(COLUMNAS).some((h) => hojas.has(norm(h)))) {
    r.errores.push({ hoja: "", fila: 0, motivo: "No encontré las hojas Personal, Equipos ni Servicios: ¿es la planilla de importación?" });
    return r;
  }
  const leer = (h: Hoja) => {
    const nombre = hojas.get(norm(h));
    if (nombre && wb.Sheets[nombre]["!ref"]) {
      const rango = XLSX.utils.decode_range(wb.Sheets[nombre]["!ref"]!);
      rango.e.c = Math.min(rango.e.c, 25);
      rango.e.r = Math.min(rango.e.r, MAX_FILAS + 1);
      wb.Sheets[nombre]["!ref"] = XLSX.utils.encode_range(rango);
    }
    return nombre ? filasDe(h, XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[nombre], { header: 1, defval: "", raw: true }), r.errores) : [];
  };
  const err = (hoja: Hoja, fila: number, motivo: string) => r.errores.push({ hoja, fila, motivo });
  const largo = (hoja: Hoja, fila: number, valor: string, max: number, que: string) => (valor.length > max ? (err(hoja, fila, `${que} es muy largo (máximo ${max} caracteres).`), false) : true);

  for (const { fila, c } of leer("Personal")) {
    const nombre = c["Nombre"];
    if (!nombre) { err("Personal", fila, "Falta el nombre."); continue; }
    if (!largo("Personal", fila, nombre, 80, "El nombre") || !largo("Personal", fila, c["Cargo"], 60, "El cargo")) continue;
    const dni = c["DNI"] ? parsearDni(c["DNI"]) : null;
    if (c["DNI"] && !dni) { err("Personal", fila, "El DNI tiene que tener entre 7 y 9 números."); continue; }
    const tel = c["Teléfono"] ? parsearTelefono(c["Teléfono"]) : null;
    if (c["Teléfono"] && !tel) { err("Personal", fila, "El teléfono tiene que tener al menos 6 números."); continue; }
    const inv = norm(c["Invitar"]);
    if (!["", "si", "no"].includes(inv)) { err("Personal", fila, "Invitar tiene que ser SI o NO."); continue; }
    const tags = etiquetas(c["Etiquetas"]);
    if (tags.some((t) => t.length > 120)) { err("Personal", fila, "Una etiqueta es muy larga (máximo 120 caracteres)."); continue; }
    r.personal.push({ fila, nombre, dni, telefono: tel, cargo: vacia(c["Cargo"]), etiquetas: tags, invitar: inv === "si" });
  }

  for (const { fila, c } of leer("Equipos")) {
    if (!c["Interno"]) { err("Equipos", fila, "Falta el interno."); continue; }
    if (!c["Tipo"]) { err("Equipos", fila, "Falta el tipo."); continue; }
    if (!largo("Equipos", fila, c["Interno"], 20, "El interno") || !largo("Equipos", fila, c["Tipo"], 60, "El tipo")
      || !largo("Equipos", fila, c["Marca"], 40, "La marca") || !largo("Equipos", fila, c["Modelo"], 40, "El modelo") || !largo("Equipos", fila, c["Dominio"], 15, "El dominio")) continue;
    const anio = c["Año"] ? parsearAnio(c["Año"]) : null;
    if (c["Año"] && !anio) { err("Equipos", fila, "El año tiene que ser un número de 4 cifras entre 1950 y 2100."); continue; }
    const tags = etiquetas(c["Etiquetas"]);
    if (tags.some((t) => t.length > 120)) { err("Equipos", fila, "Una etiqueta es muy larga (máximo 120 caracteres)."); continue; }
    r.equipos.push({ fila, interno: c["Interno"].toUpperCase(), tipo: c["Tipo"].toUpperCase(), marca: vacia(c["Marca"]), modelo: vacia(c["Modelo"]), dominio: vacia(c["Dominio"].toUpperCase()), anio, etiquetas: tags });
  }

  for (const { fila, c } of leer("Servicios")) {
    if (!c["Tipo de equipo"] || !c["Servicio"]) { err("Servicios", fila, "Faltan el tipo de equipo o el servicio."); continue; }
    if (!largo("Servicios", fila, c["Servicio"], 60, "El servicio")) continue;
    r.servicios.push({ fila, tipoEquipo: c["Tipo de equipo"], servicio: c["Servicio"] });
  }
  return r;
}
