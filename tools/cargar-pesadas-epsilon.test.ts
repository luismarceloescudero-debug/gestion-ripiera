import { describe, expect, it } from "vitest";
import { nuevaDb } from "../tests/db/helpers";
import type { Db } from "./db";
import { cargarPesadas, mesesEntre, soloAridos } from "./cargar-pesadas-epsilon";
import type { PesadaEpsilon } from "./epsilon";

const p = (o: Partial<PesadaEpsilon> = {}): PesadaEpsilon => ({
  ticket: 95001, modelo: "BATEAS", movimiento: "OUT", producto: "RIPIO 06/20", patente: "TST001", interno: "TR01", chofer: "JUAN PEREZ",
  inicio: "2026-12-10T12:00:00.000Z", fin: "2026-12-10T13:00:00.000Z", brutoKg: 41000, taraKg: 15000, netoKg: 26000, manual: true, remito: null, ...o,
});
const cuenta = async (db: Db) => Number((await db.query<{ n: string }>("select count(*) n from pesadas")).rows[0].n);

describe("soloAridos", () => {
  it("saca hormigon y cemento", () => {
    expect(soloAridos([p(), p({ ticket: 2, producto: "H-21 06/25" }), p({ ticket: 3, producto: "CEMENTO LNEG CPC 40 GRANEL" })]).map((x) => x.ticket)).toEqual([95001]);
  });
});

describe("cargarPesadas", () => {
  it("la simulacion cuenta pero no escribe", async () => {
    const db = (await nuevaDb()) as unknown as Db;
    const r = await cargarPesadas(db, [p(), p({ ticket: 95002 })], false);
    expect([r.aridos, r.nuevas, r.yaEstaban, r.aplicado]).toEqual([2, 2, 0, false]);
    expect(await cuenta(db)).toBe(0);
  });
  it("carga con el mapeo correcto y sin chofer usa «sin dato»", async () => {
    const db = (await nuevaDb()) as unknown as Db;
    await cargarPesadas(db, [p(), p({ ticket: 95002, chofer: null })], true);
    const f = (await db.query<Record<string, unknown>>("select * from pesadas order by numero")).rows;
    expect(f.map((x) => x.chofer)).toEqual(["JUAN PEREZ", "sin dato"]);
    expect(f[0]).toMatchObject({ numero: 95001, movimiento: "OUT", producto: "RIPIO 06/20", patente: "TST001", bruto_kg: 41000, tara_kg: 15000, neto_kg: 26000 });
  });
  it("no duplica: correr dos veces deja lo mismo y cuenta lo que ya estaba", async () => {
    const db = (await nuevaDb()) as unknown as Db;
    await cargarPesadas(db, [p()], true);
    const r = await cargarPesadas(db, [p(), p({ ticket: 95003 })], true);
    expect([r.nuevas, r.yaEstaban, await cuenta(db)]).toEqual([1, 1, 2]);
  });
  it("es todo o nada: si una fila falla no entra ninguna", async () => {
    const db = (await nuevaDb()) as unknown as Db;
    await expect(cargarPesadas(db, [p(), p({ ticket: 95004, movimiento: "XX" as never })], true)).rejects.toThrow();
    expect(await cuenta(db)).toBe(0);
  });
  it("no carga hormigon aunque venga en la lista", async () => {
    const db = (await nuevaDb()) as unknown as Db;
    await cargarPesadas(db, [p({ producto: "H-21 06/25" })], true);
    expect(await cuenta(db)).toBe(0);
  });
});

describe("mesesEntre", () => {
  it("parte el rango en meses y recorta los bordes", () => {
    expect(mesesEntre("2026-11-18", "2027-01-05")).toEqual([["2026-11-18", "2026-11-30"], ["2026-12-01", "2026-12-31"], ["2027-01-01", "2027-01-05"]]);
    expect(mesesEntre("2026-12-03", "2026-12-10")).toEqual([["2026-12-03", "2026-12-10"]]);
  });
});
