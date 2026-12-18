import { describe, expect, it } from "vitest";
import { ejesDelConjunto, ErrorMinero, guiaAFila, masRecientes, revisarForma, traerGuiasMinero, conEjesDelVehiculo, type FilaGuia } from "./minero";

const guia = (o: Record<string, unknown> = {}) => ({
  _id: "g1", numeroGuia: "1234", dominio: "ab 123 cd", cantidadEjes: 5, camion: { patentePrincipal: "AB123CD", patenteAcoplado: "xy 987 zw" },
  pesoNeto: 27, peso: 45, tara: 18, diaMovimiento: "2026-12-10T12:30:00.000Z", horaMovimiento: "09:30",
  mineral: "ripio", origen: "pozo", destino: "obra", depto: "Godoy Cruz", provinciaDestino: "Mendoza", dni: "11111111", nombreApellido: "NO SE GUARDA", ...o,
});

describe("guiaAFila", () => {
  it("arma la fila en toneladas, con patentes limpias, y no copia DNI ni nombre", () => {
    const f = guiaAFila(guia());
    expect(f).toMatchObject({ guia_id: "g1", numero: "1234", patente: "AB123CD", batea: "XY987ZW", ejes: 5, tn: 27, bruto_tn: 45, tara_tn: 18, fecha: "2026-12-10", hora: "09:30", mineral: "ripio", origen: "pozo", destino: "obra" });
    expect(JSON.stringify(f)).not.toMatch(/11111111|NO SE GUARDA/);
  });
  it("la fecha es la del dia argentino: 01:00 UTC todavia es el dia anterior", () => {
    expect(guiaAFila(guia({ diaMovimiento: "2026-12-11T01:00:00.000Z" }))).toMatchObject({ fecha: "2026-12-10" });
  });
  it("no inventa: sin patente, neto, ejes o fecha devuelve el motivo", () => {
    expect(guiaAFila(guia({ dominio: "", camion: null }))).toEqual({ motivo: "sin patente del tractor" });
    expect(guiaAFila(guia({ pesoNeto: "abc" }))).toEqual({ motivo: "neto ilegible o cero" });
    expect(guiaAFila(guia({ cantidadEjes: null }))).toEqual({ motivo: "ejes ilegibles" });
    expect(guiaAFila(guia({ diaMovimiento: "ayer" }))).toEqual({ motivo: "fecha ilegible" });
    expect(guiaAFila(guia({ _id: "" }))).toEqual({ motivo: "sin id" });
  });
});

describe("formato viejo y fechas raras", () => {
  it("sin pesoNeto ni tara, `peso` es la carga: neto = peso y no hay bruto ni tara", () => {
    expect(guiaAFila(guia({ pesoNeto: undefined, tara: undefined, peso: 27 }))).toMatchObject({ tn: 27, bruto_tn: null, tara_tn: null });
  });
  it("con tara pero sin neto no se adivina", () => {
    expect(guiaAFila(guia({ pesoNeto: undefined }))).toEqual({ motivo: "neto ilegible o cero" });
  });
  it("un año imposible (error de carga en Mineria) se rechaza", () => {
    expect(guiaAFila(guia({ diaMovimiento: "0005-05-04T00:00:00.000Z" }))).toEqual({ motivo: "fecha fuera de rango (error de carga en Mineria)" });
  });
  it("masRecientes deja las mas nuevas y el vigia no se queja de las viejas", () => {
    const viejas = Array.from({ length: 100 }, (_, i) => guia({ _id: `v${i}`, pesoNeto: undefined, tara: undefined, diaMovimiento: "2026-03-01T12:00:00.000Z" }));
    const nuevas = Array.from({ length: 50 }, (_, i) => guia({ _id: `n${i}`, diaMovimiento: "2026-12-01T12:00:00.000Z" }));
    expect(revisarForma([...viejas, ...nuevas]).ok).toBe(false);
    const r = masRecientes([...viejas, ...nuevas], 50);
    expect(r.every((g) => g._id.startsWith("n"))).toBe(true);
    expect(revisarForma(r).ok).toBe(true);
  });
});

describe("duda", () => {
  it("una guia normal no tiene duda", () => {
    expect(guiaAFila(guia())).toMatchObject({ duda: null });
  });
  it("marca neto bajo, tope superado y patente invalida (y las junta)", () => {
    expect(guiaAFila(guia({ pesoNeto: 8 }))).toMatchObject({ duda: "neto menor a 10 tn" });
    expect(guiaAFila(guia({ limiteCarga: true }))).toMatchObject({ duda: "supera el tope de carga" });
    expect(guiaAFila(guia({ dominio: "ABC12" }))).toMatchObject({ duda: "patente con formato invalido" });
    expect(guiaAFila(guia({ pesoNeto: 8, limiteCarga: true }))).toMatchObject({ duda: "neto menor a 10 tn; supera el tope de carga" });
  });
  it("las dos formas de patente argentina son validas", () => {
    expect(guiaAFila(guia({ dominio: "AB123CD" }))).toMatchObject({ duda: null });
    expect(guiaAFila(guia({ dominio: "abc 123" }))).toMatchObject({ duda: null });
  });
});

describe("revisarForma (el vigia)", () => {
  it("una lista normal pasa y no avisa", () => {
    expect(revisarForma([guia(), guia({ _id: "g2" })])).toEqual({ ok: true, problemas: [], avisos: [] });
  });
  it("detecta que la respuesta ya no es una lista o vino vacia", () => {
    expect(revisarForma({ error: "x" }).ok).toBe(false);
    expect(revisarForma([]).problemas[0]).toMatch(/vacia/);
  });
  it("detecta que un campo esencial se renombro", () => {
    const r = revisarForma([guia({ pesoNeto: undefined, pesoNetoKg: 27 }), guia({ pesoNeto: undefined })]);
    expect(r.ok).toBe(false);
    expect(r.problemas.join(" ")).toMatch(/pesoNeto/);
  });
  it("tolera algunas guias raras pero no muchas", () => {
    const muchas = Array.from({ length: 40 }, (_, i) => guia({ _id: `g${i}` }));
    expect(revisarForma([...muchas, guia({ dominio: undefined })]).ok).toBe(true);
    expect(revisarForma([...muchas.slice(0, 10), ...Array.from({ length: 10 }, () => guia({ dominio: undefined }))]).ok).toBe(false);
  });
  it("avisa (sin frenar) si dejaron de venir origen y destino", () => {
    const sin = { ...guia() } as Record<string, unknown>; delete sin.origen; delete sin.destino; delete sin.mineral;
    const r = revisarForma([sin]);
    expect(r.ok).toBe(true);
    expect(r.avisos).toHaveLength(3);
  });
});

describe("traerGuiasMinero", () => {
  const jwt = (o: object) => "x." + Buffer.from(JSON.stringify(o)).toString("base64url") + ".y";
  const respuesta = (cuerpo: unknown, status = 200) => ({ ok: status < 400, status, json: async () => cuerpo });
  const sinEspera = async () => {};

  it("entra, pide solo /guia por GET con el token y devuelve la lista", async () => {
    const pedidos: { url: string; metodo: string; cabeza: Record<string, string> }[] = [];
    const f = (async (url: string, init: RequestInit) => {
      pedidos.push({ url, metodo: String(init.method), cabeza: init.headers as Record<string, string> });
      return url.endsWith("/login") ? respuesta({ token: jwt({ _id: "conc1", estado: 1 }) }) : respuesta([guia()]);
    }) as unknown as typeof fetch;
    const r = await traerGuiasMinero("a@b.c", "clave-secreta", 200, { fetch: f, esperar: sinEspera, url: "http://min" });
    expect(r).toHaveLength(1);
    expect(pedidos.map((p) => p.metodo)).toEqual(["POST", "GET"]);
    expect(pedidos[1].url).toContain("concesionario=conc1");
    expect(pedidos[1].url).toContain("n=200");
    expect(pedidos[1].cabeza["x-access-token"]).toBeTruthy();
  });
  it("reintenta si Mineria esta caida y despues avisa que esta caida", async () => {
    let llamadas = 0;
    const f = (async () => { llamadas++; return respuesta({}, 503); }) as unknown as typeof fetch;
    await expect(traerGuiasMinero("a", "b", 10, { fetch: f, esperar: sinEspera })).rejects.toMatchObject({ caido: true });
    expect(llamadas).toBe(3);
  });
  it("clave mala: error claro que no incluye la clave", async () => {
    const f = (async () => respuesta({}, 401)) as unknown as typeof fetch;
    const e = (await traerGuiasMinero("a@b.c", "clave-secreta", 10, { fetch: f, esperar: sinEspera }).catch((x: unknown) => x)) as ErrorMinero;
    expect(e.message).not.toContain("clave-secreta");
    expect(e.caido).toBe(false);
  });
  it("si el login ya no trae el id del concesionario, lo dice (la API cambio)", async () => {
    const f = (async () => respuesta({ token: jwt({ otra: 1 }) })) as unknown as typeof fetch;
    await expect(traerGuiasMinero("a", "b", 10, { fetch: f, esperar: sinEspera })).rejects.toThrow(/API puede haber cambiado/);
  });
});

describe("ejes y tope salen del vehiculo, no de la guia (dueño, 18/12)", () => {
  it("tractor de 2 ejes + batea (cualquiera) = 5; de 3 ejes = 6; volcador suelto = sus ejes; sin dato = null", () => {
    expect(ejesDelConjunto({ interno: "TR-14", ejes: 2 })).toBe(5);
    expect(ejesDelConjunto({ interno: "TR-21", ejes: 3 })).toBe(6);
    expect(ejesDelConjunto({ interno: "VL-11", ejes: 2 })).toBe(2);
    expect(ejesDelConjunto({ interno: "TR-26", ejes: null })).toBeNull();
    expect(ejesDelConjunto({ interno: "MX-102", ejes: 3 })).toBeNull();
  });
  const vehiculos = new Map([["AB123CD", { interno: "TR-14", ejes: 2 }], ["OJV377", { interno: "VL-11", ejes: 2 }], ["AA111AA", { interno: "TR-26", ejes: null }]]);
  const fila = (o: Partial<FilaGuia> = {}) => ({ ...(guiaAFila(guia()) as FilaGuia), ...o });
  it("si coinciden, queda igual y sin duda nueva", () => {
    expect(conEjesDelVehiculo(fila(), vehiculos)).toMatchObject({ ejes: 5, duda: null });
  });
  it("guia con «2» en un tractor 2+3: se guarda con 5 ejes y con duda", () => {
    expect(conEjesDelVehiculo(fila({ ejes: 2 }), vehiculos)).toMatchObject({ ejes: 5, duda: "ejes de la guia (2) no coinciden con el conjunto (5)" });
  });
  it("suma la duda a la que ya tenia", () => {
    expect(conEjesDelVehiculo(fila({ ejes: 6, duda: "neto menor a 10 tn" }), vehiculos))
      .toMatchObject({ ejes: 5, duda: "neto menor a 10 tn; ejes de la guia (6) no coinciden con el conjunto (5)" });
  });
  it("el volcador VL-11 queda con 2 ejes", () => {
    expect(conEjesDelVehiculo(fila({ patente: "OJV377", ejes: 2 }), vehiculos)).toMatchObject({ ejes: 2, duda: null });
  });
  it("patente que no es de la flota, o tractor sin ejes cargados: desconocido (se saltea)", () => {
    expect(conEjesDelVehiculo(fila({ patente: "ZZZ999" }), vehiculos)).toEqual({ desconocido: "ZZZ999" });
    expect(conEjesDelVehiculo(fila({ patente: "AA111AA" }), vehiculos)).toEqual({ desconocido: "AA111AA" });
  });
});
