import { describe, expect, it } from "vitest";
import { nuevoHecho, type Hecho } from "../../core/checklist-equipo";
import { guardarFotoLocal, guardarYEncolar, pendientes, rechazados, vaciar, type Almacen, type Envios, type Resultado } from "./cola";

const memoria = (): Almacen & { datos: Map<string, string> } => {
  const datos = new Map<string, string>();
  return { datos, getItem: (k) => datos.get(k) ?? null, setItem: (k, v) => void datos.set(k, v), removeItem: (k) => void datos.delete(k) };
};
const plantilla = [{ tipo: "CF", punto: "Frenos", orden: 1, activo: true }];
const hecho = (id: string): Hecho => nuevoHecho({ id, equipoId: "e1", fecha: "2026-12-18", turno: "dia", hora: "2026-12-18T06:12:00-03:00" }, plantilla);
const envios = (resultados: Resultado[], llamados: string[] = []): Envios => ({
  mandar: async (h) => { llamados.push(h.id); return resultados.shift() ?? "ok"; },
  subirFoto: async (hechoId, punto) => `fotos/${hechoId}/${punto}.jpg`,
});

describe("cola sin senal", () => {
  it("lo cargado queda guardado en el celular y reintenta hasta que llega", async () => {
    const a = memoria();
    guardarYEncolar(a, hecho("h1"));
    expect(pendientes(a).map((h) => h.id)).toEqual(["h1"]); // sobrevive: se lee del almacen, no de memoria
    expect(await vaciar(a, envios(["sinsenal"]))).toEqual({ enviados: 0, quedan: 1 });
    expect(pendientes(a)).toHaveLength(1);
    expect(await vaciar(a, envios(["ok"]))).toEqual({ enviados: 1, quedan: 0 });
    expect(pendientes(a)).toHaveLength(0);
  });
  it("sin senal corta: no insiste con el resto de la cola", async () => {
    const a = memoria(), llamados: string[] = [];
    guardarYEncolar(a, hecho("h1")); guardarYEncolar(a, hecho("h2"));
    await vaciar(a, envios(["sinsenal"], llamados));
    expect(llamados).toEqual(["h1"]);
  });
  it("mandarlo dos veces no duplica: mismo id, una sola entrada y un solo envio", async () => {
    const a = memoria(), llamados: string[] = [];
    guardarYEncolar(a, hecho("h1")); guardarYEncolar(a, hecho("h1"));
    expect(pendientes(a)).toHaveLength(1);
    await vaciar(a, envios(["ok"], llamados));
    expect(llamados).toEqual(["h1"]);
  });
  it("un rechazo (400) sale de la cola pero no se pierde: queda en rechazados", async () => {
    const a = memoria();
    guardarYEncolar(a, hecho("h1"));
    expect(await vaciar(a, envios(["rechazado"]))).toEqual({ enviados: 0, quedan: 0 });
    expect(rechazados(a).map((h) => h.id)).toEqual(["h1"]);
  });
  it("sin autorizacion (401) se queda en la cola, no se pierde", async () => {
    const a = memoria();
    guardarYEncolar(a, hecho("h1"));
    expect(await vaciar(a, envios(["noautorizado"]))).toEqual({ enviados: 0, quedan: 1 });
  });
  it("la foto guardada sin senal se sube antes de mandar el check list", async () => {
    const a = memoria(), mandados: Hecho[] = [];
    const h = hecho("h1");
    h.respuestas[0] = { punto: "Frenos", estado: "falla", grave: false, foto: guardarFotoLocal(a, "h1", "Frenos", "data:image/jpeg;base64,AAAA") };
    guardarYEncolar(a, h);
    await vaciar(a, { ...envios([]), mandar: async (x) => { mandados.push(x); return "ok"; } });
    expect(mandados[0].respuestas[0].foto).toBe("fotos/h1/Frenos.jpg");
    expect(a.datos.has("checklist-foto:h1:Frenos")).toBe(false);
  });
});
