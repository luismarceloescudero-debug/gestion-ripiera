import * as XLSX from "xlsx";
import { readFileSync } from "node:fs";
import type { Db } from "./db";

export type EquipoFila = {
  interno: string; tipo: string; marca: string | null; modelo: string | null;
  dominio: string | null; anio: number | null; ubicacion: "San Juan" | "Mendoza" | null;
};

const texto = (v: unknown): string | null => {
  const s = v === null || v === undefined ? "" : String(v).trim();
  return s === "" ? null : s;
};

/** Busca la fila de encabezado (la que tiene INTERNO) y mapea columnas por nombre. */
function leerEquipos(hoja: unknown[][]): { filas: EquipoFila[]; omitidos: number } {
  const iEnc = hoja.findIndex((f) => f.some((c) => String(c ?? "").trim().toUpperCase() === "INTERNO"));
  if (iEnc < 0) throw new Error("No se encontro la columna INTERNO en la planilla de equipos");
  const enc = hoja[iEnc].map((c) => String(c ?? "").trim().toUpperCase());
  const col = (re: RegExp) => enc.findIndex((h) => re.test(h));
  const c = {
    tipo: col(/^TIPO$/), marca: col(/^MARCA$/), modelo: col(/^MODELO$/), interno: col(/^INTERNO$/),
    dominio: col(/^DOMINIO$/), anio: col(/^A\S?O$/), radicacion: col(/^RADICA/),
  };
  const filas: EquipoFila[] = [];
  let omitidos = 0;
  for (const f of hoja.slice(iEnc + 1)) {
    if (f.every((x) => x === null || x === "")) continue;
    const interno = texto(f[c.interno]);
    const tipo = texto(f[c.tipo]);
    if (!interno || !tipo) { omitidos++; continue; }
    const anioN = Number(f[c.anio]);
    const radic = c.radicacion >= 0 ? (texto(f[c.radicacion]) ?? "").toUpperCase() : "";
    filas.push({
      interno, tipo,
      marca: texto(f[c.marca]), modelo: texto(f[c.modelo]), dominio: texto(f[c.dominio]),
      anio: Number.isFinite(anioN) && anioN > 0 ? anioN : null,
      ubicacion: radic.includes("SAN JUAN") ? "San Juan" : radic.includes("MENDOZA") ? "Mendoza" : null,
    });
  }
  return { filas, omitidos };
}

export function parsearEquipos(hoja: unknown[][]): EquipoFila[] {
  return leerEquipos(hoja).filas;
}

export async function importarEquipos(rutaXlsx: string, db: Db): Promise<{ insertados: number; omitidos: number }> {
  const wb = XLSX.read(readFileSync(rutaXlsx));
  const hoja = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: null });
  const { filas, omitidos } = leerEquipos(hoja);
  for (const e of filas) {
    await db.query(
      `insert into equipos(interno, tipo, marca, modelo, dominio, anio, ubicacion)
       values ($1,$2,$3,$4,$5,$6,$7)
       on conflict (interno) do update set tipo=excluded.tipo, marca=excluded.marca, modelo=excluded.modelo,
         dominio=excluded.dominio, anio=excluded.anio, ubicacion=coalesce(excluded.ubicacion, equipos.ubicacion)`,
      [e.interno, e.tipo, e.marca, e.modelo, e.dominio, e.anio, e.ubicacion],
    );
  }
  return { insertados: filas.length, omitidos };
}
