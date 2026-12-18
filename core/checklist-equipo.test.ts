import { describe, expect, it } from "vitest";
import {
  consecuencias, encolar, esTarde, leerCola, leerTexto, nuevoHecho, plantillaDeEquipo, plantillaPara, quitarEnviado, tipoDeEquipo, validar,
  type Hecho, type Punto,
} from "./checklist-equipo";

const puntos: Punto[] = [
  { tipo: "camion", punto: "Frenos", orden: 2, activo: true },
  { tipo: "camion", punto: "Aceite motor", orden: 1, activo: true },
  { tipo: "camion", punto: "Viejo", orden: 3, activo: false },
  { tipo: "acoplado", punto: "Enganche", orden: 1, activo: true },
];
const base = { id: "h1", equipoId: "e1", fecha: "2026-12-18", turno: "dia", hora: "2026-12-18T06:12:00-03:00" };
const hechoCamion = (): Hecho => nuevoHecho(base, plantillaPara("camion", puntos));

describe("tipoDeEquipo", () => {
  it("agrupa camiones, acoplados, maquinas y GE", () => {
    for (const i of ["TR-01", "VL-02", "MX-03", "CM-04", "CH-05"]) expect(tipoDeEquipo(i)).toBe("camion");
    for (const i of ["BA-24", "ST-01", "TO-02"]) expect(tipoDeEquipo(i)).toBe("acoplado");
    for (const i of ["CF-27", "EX-01", "TP-03"]) expect(tipoDeEquipo(i)).toBe("maquina");
    expect(tipoDeEquipo("GE-01")).toBe("grupo");
  });
  it("los regadores (MX-63 pasa a AG) siguen siendo camiones; lo desconocido es otro", () => {
    expect(tipoDeEquipo("MX-63")).toBe("camion");
    expect(tipoDeEquipo("ZZ-9")).toBe("otro");
  });
});

describe("plantillaPara", () => {
  it("solo activos del tipo y en orden", () => {
    expect(plantillaPara("camion", puntos).map((p) => p.punto)).toEqual(["Aceite motor", "Frenos"]);
  });
  it("tipo sin puntos da lista vacia", () => expect(plantillaPara("grupo", puntos)).toEqual([]));
});

// La migracion 0022 guarda los puntos por codigo de grupo (TR, VL, BA, CF...), no por familia.
describe("plantillaDeEquipo (puntos como los guarda la base)", () => {
  const deLaBase: Punto[] = [
    { tipo: "TR", punto: "Frenos", orden: 2, activo: true },
    { tipo: "TR", punto: "Aceite motor", orden: 1, activo: true },
    { tipo: "AG", punto: "Bomba de agua", orden: 1, activo: true },
    { tipo: "BA", punto: "Enganche y perno", orden: 1, activo: true },
  ];
  it("un tractor trae los puntos de TR en orden", () =>
    expect(plantillaDeEquipo("TR-01", deLaBase).map((p) => p.punto)).toEqual(["Aceite motor", "Frenos"]));
  it("un regador (MX-63 pasa a AG) trae los puntos de AG", () =>
    expect(plantillaDeEquipo("MX-63", deLaBase).map((p) => p.punto)).toEqual(["Bomba de agua"]));
  it("una batea trae los de BA", () => expect(plantillaDeEquipo("BA-24", deLaBase)).toHaveLength(1));
});

describe("nuevoHecho", () => {
  it("arranca todo en bien, sin grave", () => {
    const h = hechoCamion();
    expect(h.respuestas).toEqual([
      { punto: "Aceite motor", estado: "bien", grave: false },
      { punto: "Frenos", estado: "bien", grave: false },
    ]);
    expect(h.origen).toBe("web");
    expect(h.tarde).toBe(false);
  });
  it("marca tarde si se da el inicio del turno", () => {
    const h = nuevoHecho({ ...base, inicioTurno: "2026-12-17T08:00:00-03:00" }, plantillaPara("camion", puntos));
    expect(h.tarde).toBe(true);
  });
});

describe("validar (invariantes 1 y 8)", () => {
  const plantilla = plantillaPara("camion", puntos);
  it("todo bien no tiene errores", () => expect(validar(hechoCamion(), plantilla).errores).toEqual([]));
  it("falta una respuesta", () => {
    const h = hechoCamion(); h.respuestas.pop();
    expect(validar(h, plantilla).errores.join()).toMatch(/Frenos/);
  });
  it("respuesta repetida", () => {
    const h = hechoCamion(); h.respuestas.push({ ...h.respuestas[0] });
    expect(validar(h, plantilla).errores.join()).toMatch(/repetid/i);
  });
  it("respuesta a un punto que no es de la plantilla", () => {
    const h = hechoCamion(); h.respuestas.push({ punto: "Otro", estado: "bien", grave: false });
    expect(validar(h, plantilla).errores.join()).toMatch(/Otro/);
  });
  it("falla sin nota ni foto es error; con nota o con foto no", () => {
    const h = hechoCamion(); h.respuestas[1] = { punto: "Frenos", estado: "falla", grave: false };
    expect(validar(h, plantilla).errores.length).toBe(1);
    h.respuestas[1] = { punto: "Frenos", estado: "falla", grave: false, nota: "  " };
    expect(validar(h, plantilla).errores.length).toBe(1);
    h.respuestas[1] = { punto: "Frenos", estado: "falla", grave: false, nota: "pierde aire" };
    expect(validar(h, plantilla).errores).toEqual([]);
    h.respuestas[1] = { punto: "Frenos", estado: "falla", grave: true, foto: "a.jpg" };
    expect(validar(h, plantilla).errores).toEqual([]);
  });
  it("grave solo si es falla", () => {
    const h = hechoCamion(); h.respuestas[0] = { punto: "Aceite motor", estado: "bien", grave: true };
    expect(validar(h, plantilla).errores.join()).toMatch(/grave/i);
  });
  it("horometro menor a la ultima lectura es aviso a confirmar, no error", () => {
    const h = { ...hechoCamion(), horometro: 4000 };
    const r = validar(h, plantilla, { horometro: 4512 });
    expect(r.errores).toEqual([]);
    expect(r.avisos.length).toBe(1);
    expect(validar({ ...h, horometro: 4512 }, plantilla, { horometro: 4512 }).avisos).toEqual([]);
    expect(validar({ ...h, horometro: undefined }, plantilla, { horometro: 4512 }).avisos).toEqual([]);
  });
  it("km menor a la ultima lectura tambien avisa", () => {
    const h = { ...hechoCamion(), km: 90 };
    expect(validar(h, plantilla, { km: 100 }).avisos.length).toBe(1);
  });
});

describe("consecuencias (invariante 2 y 5)", () => {
  it("todo bien: nada", () => expect(consecuencias(hechoCamion())).toEqual({ fueraDeServicio: false, hayQueAtender: false }));
  it("falla leve: solo hay que atender", () => {
    const h = hechoCamion(); h.respuestas[1] = { punto: "Frenos", estado: "falla", grave: false, nota: "ruido" };
    expect(consecuencias(h)).toEqual({ fueraDeServicio: false, hayQueAtender: true });
  });
  it("no aplica no cuenta como falla", () => {
    const h = hechoCamion(); h.respuestas[1] = { punto: "Frenos", estado: "no_aplica", grave: false };
    expect(consecuencias(h).hayQueAtender).toBe(false);
  });
  it("falla grave: fuera de servicio con aviso corto", () => {
    const h = hechoCamion(); h.respuestas[1] = { punto: "Frenos", estado: "falla", grave: true, nota: "sin freno" };
    const c = consecuencias(h, { equipo: "TR-01", quien: "Juan" });
    expect(c.fueraDeServicio).toBe(true);
    expect(c.hayQueAtender).toBe(true);
    expect(c.aviso).toContain("TR-01");
    expect(c.aviso).toContain("Frenos");
    expect(c.aviso).toContain("sin freno");
    expect(c.aviso).toContain("Juan");
    expect(c.aviso!.length).toBeLessThan(300);
  });
});

describe("esTarde (caso borde)", () => {
  const ini = "2026-12-18T06:00:00-03:00";
  it("hasta 12 h no es tarde, mas de 12 h si", () => {
    expect(esTarde("2026-12-18T18:00:00-03:00", ini)).toBe(false);
    expect(esTarde("2026-12-18T18:01:00-03:00", ini)).toBe(true);
    expect(esTarde("2026-12-18T06:12:00-03:00", ini)).toBe(false);
  });
  it("fecha ilegible no es tarde", () => expect(esTarde("x", ini)).toBe(false));
});

describe("cola sin senal (invariante 3)", () => {
  it("encolar no repite el mismo id", () => {
    const h = hechoCamion();
    let c = encolar([], h);
    c = encolar(c, h); c = encolar(c, h);
    expect(c).toHaveLength(1);
    expect(encolar(c, { ...h, id: "h2" })).toHaveLength(2);
  });
  it("encolar no modifica la cola original", () => {
    const c: Hecho[] = []; encolar(c, hechoCamion()); expect(c).toEqual([]);
  });
  it("quitarEnviado saca solo ese id", () => {
    const c = encolar(encolar([], hechoCamion()), { ...hechoCamion(), id: "h2" });
    expect(quitarEnviado(c, "h1").map((h) => h.id)).toEqual(["h2"]);
    expect(quitarEnviado(c, "nada")).toHaveLength(2);
  });
  it("leerCola: json roto, vacio o de otro tipo da cola vacia", () => {
    for (const j of ["{roto", "", null, undefined, "42", '{"a":1}']) expect(leerCola(j as string)).toEqual([]);
  });
  it("leerCola recupera lo guardado, sin repetidos ni basura", () => {
    const h = hechoCamion();
    const json = JSON.stringify([h, h, { x: 1 }, null]);
    expect(leerCola(json)).toEqual([h]);
  });
});

describe("leerTexto (plan B)", () => {
  it("equipo, todo bien y horometro", () => {
    expect(leerTexto("CF-27 todo bien 4512")).toEqual({ interno: "CF-27", todoBien: true, horometro: 4512 });
  });
  it("sin horometro, mayusculas y espacios", () => {
    expect(leerTexto("  cf-27   TODO BIEN ")).toEqual({ interno: "CF-27", todoBien: true });
  });
  it("acepta coma decimal", () => expect(leerTexto("EX-01 todo bien 120,5")?.horometro).toBe(120.5));
  it("lo que no se entiende da undefined", () => {
    for (const t of ["", "hola", "CF-27", "CF-27 mal 12", "todo bien 12", "CF-27 todo bien abc"]) expect(leerTexto(t)).toBeUndefined();
  });
});
