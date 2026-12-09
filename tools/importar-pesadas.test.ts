import { describe, expect, it } from "vitest";
import * as XLSX from "xlsx";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { nuevaDb } from "../tests/db/helpers";
import { importarPesadas, parsearPesadas } from "./importar-pesadas";

const ENC = ["numero","status","tipoMovimiento","empresa","producto","vehiculo","chofer","fechaHoraApertura","fechaHoraCierre","pesoApertura","pesoCierre"];
const AP = "Tue Nov 17 2026 07:36:38 GMT-0300 (Argentina Standard Time)";
const CI = "Tue Nov 17 2026 15:32:54 GMT-0300 (Argentina Standard Time)";
const HOJA: unknown[][] = [
  ENC,
  [90001, "CLOSED", "IN", "EMPRESA X - 30000000000", "RIPIO 06/20", "TR35 TST001", "JUAN PEREZ - 11111111", AP, CI, 49180, 18400],
  [90002, "CLOSED", "IN", "EMPRESA X - 30000000000", "ARENA LAVADA", "TR18 TST002", "ANA GOMEZ - 22222222", AP, CI, 30000, 30000],
  [90003, "CLOSED", "IN", "EMPRESA X - 30000000000", null, "TR20 TST003", "LUIS SOSA - 33333333", AP, CI, 50000, 15000],
  [90004, "CLOSED", "OUT", "EMPRESA X - 30000000000", "ESCOMBRO", "TR34 TST004", "PAZ RUIZ - 44444444", "ayer", CI, 36100, 16540],
];

function archivo(): string {
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(HOJA), "Sheet 1");
  const ruta = join(mkdtempSync(join(tmpdir(), "rip-")), "tickets.xlsx");
  XLSX.writeFile(wb, ruta);
  return ruta;
}

describe("parsearPesadas", () => {
  it("separa 1 valida y 3 rechazadas con su motivo", () => {
    const { validas, rechazadas } = parsearPesadas(HOJA);
    expect(validas).toHaveLength(1);
    expect(validas[0]).toMatchObject({ numero: 90001, movimiento: "IN", producto: "RIPIO 06/20", patente: "TST001", brutoKg: 49180, taraKg: 18400, netoKg: 30780 });
    expect(rechazadas.map((r) => r.numero)).toEqual([90002, 90003, 90004]);
    expect(rechazadas.map((r) => r.motivo)).toEqual([expect.stringContaining("neto"), expect.stringContaining("producto"), expect.stringContaining("fecha")]);
  });
  it("no guarda el DNI del chofer, solo el nombre", () => {
    expect(parsearPesadas(HOJA).validas[0].chofer).toBe("JUAN PEREZ");
  });
});

describe("importarPesadas", () => {
  it("guarda la valida, manda las rechazadas a revisar y es idempotente", async () => {
    const db = await nuevaDb();
    const ruta = archivo();
    await importarPesadas(ruta, db);
    const r = await importarPesadas(ruta, db);
    expect(r).toEqual({ importadas: 1, rechazadas: 3 });
    expect((await db.query<{ n: number }>("select count(*)::int n from pesadas")).rows[0].n).toBe(1);
    expect((await db.query<{ n: number }>("select count(*)::int n from mensajes_originales where estado='a_revisar'")).rows[0].n).toBe(3);
  });
});

describe("pesadas incompletas o al reves", () => {
  const fila = (num: number, extra: Partial<Record<number, unknown>> = {}): unknown[] => {
    const base: unknown[] = [num, "CLOSED", "IN", "EMPRESA X - 30000000000", "RIPIO 06/20", "TR35 TST001", "JUAN PEREZ - 11111111", AP, CI, 49180, 18400];
    for (const [i, v] of Object.entries(extra)) base[Number(i)] = v;
    return base;
  };
  const motivos = (filas: unknown[][]) => parsearPesadas([ENC, ...filas]).rechazadas.map((r) => r.motivo);

  it("un ticket abierto (sin peso de cierre) no es una pesada valida", () => {
    expect(motivos([fila(1, { 10: null })])[0]).toMatch(/peso/i);
    expect(motivos([fila(2, { 10: "" })])[0]).toMatch(/peso/i);
  });
  it("un ticket que no esta CLOSED se rechaza", () => {
    expect(motivos([fila(3, { 1: "OPEN" })])[0]).toMatch(/abierto/i);
  });
  it("si la tara (cierre) es mayor que el bruto (apertura) se rechaza en vez de darla vuelta", () => {
    const r = parsearPesadas([ENC, fila(4, { 9: 18400, 10: 49180 })]);
    expect(r.validas).toHaveLength(0);
    expect(r.rechazadas[0].motivo).toMatch(/tara/i);
  });
  it("una pesada buena sigue siendo valida con bruto = apertura y tara = cierre", () => {
    const [p] = parsearPesadas([ENC, fila(5)]).validas;
    expect(p).toMatchObject({ brutoKg: 49180, taraKg: 18400, netoKg: 30780 });
  });
  it("las fechas que Excel guarda como fecha (no como texto) tambien se leen", async () => {
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([ENC, fila(6, { 7: new Date("2026-11-17T10:00:00-03:00"), 8: new Date("2026-11-17T15:00:00-03:00") })], { cellDates: true }), "S");
    const ruta = join(mkdtempSync(join(tmpdir(), "rip-")), "fechas.xlsx");
    XLSX.writeFile(wb, ruta, { cellDates: true });
    const db = await nuevaDb();
    expect(await importarPesadas(ruta, db)).toEqual({ importadas: 1, rechazadas: 0 });
  });
});
