import * as XLSX from "xlsx";
import { readFileSync } from "node:fs";
import type { Db } from "./db";

export type Pesada = {
  numero: number; movimiento: "IN" | "OUT"; producto: string; patente: string; chofer: string;
  apertura: Date; cierre: Date; brutoKg: number; taraKg: number; netoKg: number;
};
export type Rechazada = { fila: number; numero: number | null; motivo: string };

function fecha(v: unknown): Date | null {
  if (v instanceof Date) return Number.isNaN(v.getTime()) ? null : v;
  if (v === null || v === undefined || v === "") return null;
  const d = new Date(String(v));
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Lee el reporte de ticketControl. Las filas invalidas se devuelven con su motivo y no se guardan como pesadas. */
export function parsearPesadas(hoja: unknown[][]): { validas: Pesada[]; rechazadas: Rechazada[] } {
  const enc = hoja[0].map((c) => String(c ?? "").trim());
  const ix = (n: string) => enc.indexOf(n);
  const validas: Pesada[] = [];
  const rechazadas: Rechazada[] = [];
  hoja.slice(1).forEach((f, i) => {
    if (f.every((x) => x === null || x === "")) return;
    const fila = i + 2;
    const numero = Number(f[ix("numero")]);
    const num = Number.isFinite(numero) && numero > 0 ? numero : null;
    const rechazar = (motivo: string) => rechazadas.push({ fila, numero: num, motivo });
    if (num === null) return rechazar("numero de ticket invalido");
    const producto = String(f[ix("producto")] ?? "").trim();
    if (!producto) return rechazar("producto vacio");
    const apertura = fecha(f[ix("fechaHoraApertura")]);
    const cierre = fecha(f[ix("fechaHoraCierre")]);
    if (!apertura || !cierre) return rechazar("fecha ilegible");
    const estado = String(f[ix("status")] ?? "CLOSED").trim().toUpperCase();
    if (estado !== "CLOSED") return rechazar("ticket abierto (no esta CLOSED)");
    const peso = (v: unknown): number | null => (v === null || v === undefined || String(v).trim() === "" || !Number.isFinite(Number(v)) || Number(v) <= 0 ? null : Number(v));
    // En el reporte, la apertura es el bruto (camion cargado) y el cierre la tara (camion vacio).
    const bruto = peso(f[ix("pesoApertura")]);
    const tara = peso(f[ix("pesoCierre")]);
    if (bruto === null || tara === null) return rechazar("peso faltante o ilegible");
    const netoKg = bruto - tara;
    if (netoKg <= 0) return rechazar("neto invalido: la tara es mayor o igual que el bruto");
    const mov = String(f[ix("tipoMovimiento")] ?? "").trim().toUpperCase();
    if (mov !== "IN" && mov !== "OUT") return rechazar("tipo de movimiento invalido");
    const veh = String(f[ix("vehiculo")] ?? "").trim().split(/\s+/);
    validas.push({
      numero: num, movimiento: mov, producto,
      patente: veh[veh.length - 1] ?? "",
      chofer: String(f[ix("chofer")] ?? "").split(" - ")[0].trim(), // sin DNI
      apertura, cierre, brutoKg: bruto, taraKg: tara, netoKg,
    });
  });
  return { validas, rechazadas };
}

export async function importarPesadas(rutaXlsx: string, db: Db): Promise<{ importadas: number; rechazadas: number }> {
  const wb = XLSX.read(readFileSync(rutaXlsx), { cellDates: true });
  const hoja = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: null });
  const { validas, rechazadas } = parsearPesadas(hoja);
  for (const p of validas) {
    await db.query(
      `insert into pesadas(numero, movimiento, producto, patente, chofer, apertura, cierre, bruto_kg, tara_kg, neto_kg)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) on conflict (numero) do nothing`,
      [p.numero, p.movimiento, p.producto, p.patente, p.chofer, p.apertura.toISOString(), p.cierre.toISOString(), p.brutoKg, p.taraKg, p.netoKg],
    );
  }
  for (const r of rechazadas) {
    const texto = `Ticket ${r.numero ?? "?"} (fila ${r.fila}): ${r.motivo}`;
    await db.query(
      `insert into mensajes_originales(texto, estado) select $1, 'a_revisar'
       where not exists (select 1 from mensajes_originales where texto = $1 and estado = 'a_revisar')`,
      [texto],
    );
  }
  return { importadas: validas.length, rechazadas: rechazadas.length };
}
