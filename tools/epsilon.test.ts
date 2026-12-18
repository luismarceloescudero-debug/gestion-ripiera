import { describe, expect, it } from "vitest";
import { CONSULTA_TICKETS, cruzarConGuias, resumirPorCamion, diaLocal, esArido, ticketAPesada, traerTickets, type TicketEpsilon } from "./epsilon";

const t = (o: Partial<TicketEpsilon> = {}): TicketEpsilon => ({
  id: "9001", typeMovement: "OUT", status: "CLOSED", Model: { nombre: "BATEAS" },
  Producto: { nombre: "RIPIO 06/20" }, Vehiculo: { patente: "TR01 TST001" }, campoAdicional1: "-",
  pesadaApertura: { fechaHora: "2026-12-10T12:00:00.000Z", peso: 15000, tipoPesada: "AUTO" },
  pesadaCierre: { fechaHora: "2026-12-10T13:00:00.000Z", peso: 41000, tipoPesada: "MANUAL" }, ...o,
});

describe("esArido", () => {
  it("deja ripio, arena, escombro y granza; saca hormigon, cemento, gasoil", () => {
    for (const p of ["RIPIO 06/20", "ARENA LAVADA", "ESCOMBRO", "GRANZA", "ARENA"]) expect(esArido(p)).toBe(true);
    for (const p of ["H-21 06/25", "CEMENTO LNEG CPC 40 GRANEL", "GASOIL - D.DIESEL 10", "AGUA", "AJO", null]) expect(esArido(p)).toBe(false);
  });
});

describe("ticketAPesada", () => {
  it("calcula el neto con el peso mayor como bruto, sin importar el orden, y marca lo manual", () => {
    const p = ticketAPesada(t())!;
    expect([p.brutoKg, p.taraKg, p.netoKg, p.manual, p.patente, p.interno, p.ticket]).toEqual([41000, 15000, 26000, true, "TST001", "TR01", 9001]);
    expect(ticketAPesada(t({ Vehiculo: { patente: "TST009" } }))).toMatchObject({ patente: "TST009", interno: null });
    expect(ticketAPesada(t({ pesadaApertura: { fechaHora: "x", peso: 41000, tipoPesada: "AUTO" }, pesadaCierre: { fechaHora: "y", peso: 15000, tipoPesada: "AUTO" } }))!.netoKg).toBe(26000);
  });
  it("no inventa: abierto, sin cierre, pesos iguales o sin vehiculo dan null", () => {
    expect(ticketAPesada(t({ status: "OPEN" }))).toBeNull();
    expect(ticketAPesada(t({ pesadaCierre: null }))).toBeNull();
    expect(ticketAPesada(t({ pesadaCierre: { fechaHora: "y", peso: 15000, tipoPesada: "AUTO" } }))).toBeNull();
    expect(ticketAPesada(t({ Vehiculo: null }))).toBeNull();
  });
  it("el chofer es solo el nombre (sin documento) y puede faltar", () => {
    expect(ticketAPesada(t({ Chofer: { nombre: "JUAN PEREZ - 11111111" } }))!.chofer).toBe("JUAN PEREZ");
    expect(ticketAPesada(t())!.chofer).toBeNull();
    expect(CONSULTA_TICKETS).toContain("Chofer { nombre }");
    expect(CONSULTA_TICKETS).not.toMatch(/documento|dni/i);
  });
  it("el remito «-» es vacio", () => {
    expect(ticketAPesada(t())!.remito).toBeNull();
    expect(ticketAPesada(t({ campoAdicional1: "0806-123" }))!.remito).toBe("0806-123");
  });
});

describe("diaLocal", () => {
  it("usa la hora argentina: a las 01:00 UTC todavia es el dia anterior", () => {
    expect(diaLocal("2026-12-11T01:00:00.000Z")).toBe("2026-12-10");
    expect(diaLocal("2026-12-10T13:00:00.000Z")).toBe("2026-12-10");
  });
});

describe("cruzarConGuias", () => {
  const pesadas = [ticketAPesada(t())!, ticketAPesada(t({ id: "9002", Vehiculo: { patente: "TR02 TST002" } }))!];
  it("cruza por patente y dia; el camion sin guia queda en null", () => {
    const r = cruzarConGuias(pesadas, [{ patente: "TST 001", fecha: "2026-12-10", tn: 25 }]);
    expect(r).toEqual([
      { patente: "TST001", dia: "2026-12-10", pesadas: 1, tnBalanza: 26, tnGuia: 25, difTn: 1 },
      { patente: "TST002", dia: "2026-12-10", pesadas: 1, tnBalanza: 26, tnGuia: null, difTn: null },
    ]);
  });
  it("suma varias pesadas y varias guias del mismo camion y dia", () => {
    const dos = [pesadas[0], ticketAPesada(t({ id: "9003" }))!];
    const [r] = cruzarConGuias(dos, [{ patente: "TST001", fecha: "2026-12-10", tn: 20 }, { patente: "TST001", fecha: "2026-12-10", tn: 30 }]);
    expect(r).toMatchObject({ pesadas: 2, tnBalanza: 52, tnGuia: 50, difTn: 2 });
  });
});

describe("traerTickets", () => {
  it("solo manda consultas (nunca mutation) y junta todas las paginas", async () => {
    expect(CONSULTA_TICKETS.toLowerCase()).not.toContain("mutation");
    const cuerpos: string[] = [];
    const f = (async (_u: string, init: RequestInit) => {
      cuerpos.push(String(init.body));
      const pagina = JSON.parse(String(init.body)).variables.p.pagina;
      return { json: async () => ({ data: { PesajeModule_TicketControl_findAll: { paginate: { paginasTotales: 2 }, tickets: [t({ id: String(pagina) })] } } }) };
    }) as unknown as typeof fetch;
    const r = await traerTickets("http://x:4000/", "TOKEN-DE-PRUEBA", "2026-12-01", "2026-12-18", f);
    expect(r.map((x) => x.id)).toEqual(["1", "2"]);
    expect(cuerpos.every((c) => !c.toLowerCase().includes("mutation"))).toBe(true);
  });
  it("si la API contesta con error, lo dice", async () => {
    const f = (async () => ({ json: async () => ({ errors: [{ message: "no autorizado" }] }) })) as unknown as typeof fetch;
    await expect(traerTickets("http://x:4000/", "T", "a", "b", f)).rejects.toThrow("no autorizado");
  });
});

describe("resumirPorCamion", () => {
  it("compara solo los dias con guia y cuenta aparte los dias sin guia", () => {
    const r = resumirPorCamion([
      { patente: "AA1", dia: "2026-12-01", pesadas: 2, tnBalanza: 50, tnGuia: 48, difTn: 2 },
      { patente: "AA1", dia: "2026-12-02", pesadas: 1, tnBalanza: 25, tnGuia: null, difTn: null },
      { patente: "BB2", dia: "2026-12-01", pesadas: 1, tnBalanza: 24, tnGuia: 24, difTn: 0 },
    ]);
    expect(r[0]).toEqual({ patente: "AA1", dias: 2, diasConGuia: 1, diasSinGuia: 1, tnBalanza: 75, tnBalanzaConGuia: 50, tnGuia: 48 });
    expect(r[1].diasSinGuia).toBe(0);
  });
});
