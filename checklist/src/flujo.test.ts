import { describe, expect, it } from "vitest";
import { datosDemo } from "./demo";
import { inicial, leerEnlace, reducir, type Accion, type Ctx, type Estado } from "./flujo";
import { vista } from "./vista";

const ctx: Ctx = { id: () => "id-fijo", ahora: () => new Date("2026-12-18T09:12:00Z") };
const correr = (acciones: Accion[], desde?: Estado): Estado => acciones.reduce((e, a) => reducir(e, a, ctx), desde ?? inicial);
const conInicio = (): Estado => correr([{ t: "inicio", datos: datosDemo }]);

describe("enlace personal", () => {
  it("lee el codigo de ?c=", () => expect(leerEnlace("?c=abc123")).toEqual({ codigo: "abc123", demo: false }));
  it("?demo=1 no necesita codigo", () => expect(leerEnlace("?demo=1")).toEqual({ codigo: undefined, demo: true }));
  it("sin codigo o vacio no sirve", () => {
    expect(leerEnlace("").codigo).toBeUndefined();
    expect(leerEnlace("?c=").codigo).toBeUndefined();
    expect(leerEnlace("?c=%20").codigo).toBeUndefined();
  });
  it("un enlace invalido muestra el cartel", () => {
    const e = correr([{ t: "invalido" }]);
    expect(e.pantalla).toBe("invalido");
    expect(vista(e)).toContain("Pedile al encargado tu enlace");
  });
});

describe("lista de equipos", () => {
  it("saluda, pone primero el ultimo que uso y separa los fuera de servicio", () => {
    const h = vista(conInicio());
    expect(h).toContain("Hola, Juan");
    expect(h.indexOf("CF-27")).toBeLessThan(h.indexOf("TR-05"));
    const fuera = h.indexOf("avisá al encargado");
    expect(fuera).toBeGreaterThan(h.indexOf("BA-24"));
    expect(h.indexOf("EX-03")).toBeGreaterThan(fuera - 400); // EX-03 esta en el bloque aparte
    expect(h).not.toMatch(/data-a="elegir" data-v="e-ex03"/); // no se puede elegir
    expect(h.toLowerCase()).toContain("no está mi equipo");
  });
  it("elegir uno fuera de servicio no hace nada", () => {
    expect(correr([{ t: "elegir", v: "e-ex03" }], conInicio()).pantalla).toBe("equipos");
  });
});

describe("flujo con todo bien: equipo → horometro → enviar (3 toques)", () => {
  it("son tres toques y queda un hecho con todo en bien", () => {
    let e = conInicio();
    e = reducir(e, { t: "elegir", v: "e-cf27" }, ctx); // toque 1
    expect(e.pantalla).toBe("lectura");
    e = reducir(e, { t: "escribir", v: "4520" }, ctx); // escribir el numero no es un toque
    e = reducir(e, { t: "siguiente" }, ctx); // toque 2
    expect(e.pantalla).toBe("puntos");
    expect(e.hecho!.respuestas.every((r) => r.estado === "bien")).toBe(true);
    e = reducir(e, { t: "enviar" }, ctx); // toque 3
    expect(e.pantalla).toBe("enviado");
    expect(e.hecho).toMatchObject({ id: "id-fijo", equipoId: "e-cf27", horometro: 4520, origen: "web" });
  });
  it("el horometro es opcional", () => {
    const e = correr([{ t: "elegir", v: "e-cf27" }, { t: "siguiente" }], conInicio());
    expect(e.pantalla).toBe("puntos");
    expect(e.hecho!.horometro).toBeUndefined();
  });
  it("un camion lleva km; un acoplado no pide lectura", () => {
    const tr = correr([{ t: "elegir", v: "e-tr05" }, { t: "escribir", v: "128500" }, { t: "siguiente" }], conInicio());
    expect(tr.hecho).toMatchObject({ km: 128500 });
    expect(correr([{ t: "elegir", v: "e-ba24" }], conInicio()).pantalla).toBe("puntos");
  });
});

describe("horometro menor que la ultima lectura", () => {
  const menor = (): Estado => correr([{ t: "elegir", v: "e-cf27" }, { t: "escribir", v: "4000" }, { t: "siguiente" }], conInicio());
  it("pide confirmacion antes de seguir", () => {
    const e = menor();
    expect(e.pantalla).toBe("lectura");
    expect(vista(e)).toContain("4512");
    expect(vista(e)).toContain("Sí, está bien");
  });
  it("al confirmar sigue", () => expect(reducir(menor(), { t: "confirmar" }, ctx).pantalla).toBe("puntos"));
  it("si cambia el numero vuelve a validar", () => {
    const e = correr([{ t: "escribir", v: "4600" }, { t: "siguiente" }], menor());
    expect(e.pantalla).toBe("puntos");
  });
});

describe("fallas", () => {
  const enPuntos = (): Estado => correr([{ t: "elegir", v: "e-cf27" }, { t: "siguiente" }], conInicio());
  const punto = () => enPuntos().hecho!.respuestas[0].punto;
  it("tocar un punto lo pasa a falla y pregunta si se puede trabajar", () => {
    const e = reducir(enPuntos(), { t: "tocar", v: punto() }, ctx);
    expect(e.pantalla).toBe("falla");
    expect(e.hecho!.respuestas[0].estado).toBe("falla");
    expect(vista(e)).toContain("¿Se puede trabajar igual?");
  });
  it("no se envia una falla sin nota ni foto, ni sin contestar la pregunta", () => {
    let e = reducir(enPuntos(), { t: "tocar", v: punto() }, ctx);
    e = reducir(e, { t: "listo" }, ctx);
    expect(e.pantalla).toBe("falla");
    expect(e.errores.length).toBeGreaterThan(0);
    e = correr([{ t: "grave", v: "no" }, { t: "listo" }], e);
    expect(e.pantalla).toBe("falla"); // falta la nota
    e = correr([{ t: "nota", v: "pierde aceite" }, { t: "listo" }], e);
    expect(e.pantalla).toBe("puntos");
    expect(e.hecho!.respuestas[0]).toMatchObject({ estado: "falla", grave: true, nota: "pierde aceite" });
  });
  it("«Sí» se puede trabajar = falla no grave; la foto vale como nota", () => {
    const e = correr([{ t: "tocar", v: punto() }, { t: "grave", v: "si" }, { t: "foto", v: "fotos/x.jpg" }, { t: "listo" }], enPuntos());
    expect(e.hecho!.respuestas[0]).toMatchObject({ estado: "falla", grave: false, foto: "fotos/x.jpg" });
    expect(reducir(e, { t: "enviar" }, ctx).pantalla).toBe("enviado");
  });
  it("quitar la falla vuelve el punto a bien", () => {
    const e = correr([{ t: "tocar", v: punto() }, { t: "quitarFalla" }], enPuntos());
    expect(e.pantalla).toBe("puntos");
    expect(e.hecho!.respuestas[0]).toMatchObject({ estado: "bien", grave: false });
  });
});

describe("despues de enviar", () => {
  const enviado = (id: string): Estado => correr([{ t: "elegir", v: id }, { t: "siguiente" }, { t: "enviar" }], conInicio());
  it("un tractor ofrece hacer el acoplado; una maquina no", () => {
    expect(vista(enviado("e-tr05"))).toContain("check list del acoplado");
    expect(vista(enviado("e-cf27"))).not.toContain("acoplado");
  });
  it("el acoplado solo lista bateas, semis y tolvas", () => {
    const e = reducir(enviado("e-tr05"), { t: "acoplado" }, ctx);
    const h = vista(e);
    expect(e.pantalla).toBe("equipos");
    expect(h).toContain("BA-24");
    expect(h).not.toContain("CF-27");
  });
  it("lo que ya se hizo no se ofrece de nuevo", () => {
    const e = reducir(enviado("e-cf27"), { t: "otroEquipo" }, ctx);
    expect(vista(e)).not.toMatch(/data-a="elegir" data-v="e-cf27"/);
  });
  it("sin senal el cartel dice que queda guardado", () => {
    expect(vista(reducir(enviado("e-cf27"), { t: "enviado", pendiente: true }, ctx))).toContain("Guardado, se manda cuando haya señal");
    expect(vista(reducir(enviado("e-cf27"), { t: "enviado", pendiente: false }, ctx))).toContain("Enviado");
  });
});

it("«no está mi equipo» manda a avisar al encargado", () => {
  const e = correr([{ t: "noEsta" }], conInicio());
  expect(vista(e)).toContain("encargado");
});
