import { describe, expect, it } from "vitest";
import { MODOS, PERMISOS, SOLO_ADMIN, SOLO_PRIVADO, buscarComando, portero, type Regla } from "./portero";

const si = async () => true;
const no = async () => false;

describe("tabla de permisos", () => {
  it("cada comando dice quien lo puede usar", () => {
    for (const [nombre, regla] of Object.entries(PERMISOS)) expect(["todos", "admin"], nombre).toContain(regla.quien);
  });

  it("los comandos que cambian datos o tocan datos personales son solo de administradores", () => {
    for (const c of ["editar", "asignar", "quitar", "importar", "invitar"] as const) expect(PERMISOS[c].quien, c).toBe("admin");
    for (const c of ["jornada", "flota", "requerimiento", "cancelar", "chatid"] as const) expect(PERMISOS[c].quien, c).toBe("todos");
  });

  it("/importar e /invitar van solo por chat privado", () => {
    expect(PERMISOS.importar.soloPrivado).toBe(true);
    expect(PERMISOS.invitar.soloPrivado).toBe(true);
    expect((PERMISOS.editar as Regla).soloPrivado).toBeFalsy();
  });

  it("las conversaciones de /editar e /importar son solo de administradores", () => {
    expect(MODOS.editar.quien).toBe("admin");
    expect(MODOS.importar.quien).toBe("admin");
    for (const m of ["checklist", "planta", "completar", "confirmar", "flota"] as const) expect(MODOS[m].quien, m).toBe("todos");
  });
});

describe("buscarComando", () => {
  it("los comandos sin argumentos tienen que venir solos y exactos", () => {
    expect(buscarComando("/flota")).toEqual({ nombre: "flota", args: "" });
    expect(buscarComando("/flota hoy")).toBeUndefined();
    expect(buscarComando("/FLOTA")).toBeUndefined();
  });

  it("los comandos con argumentos aceptan mayusculas y texto despues", () => {
    expect(buscarComando("/Editar")).toEqual({ nombre: "editar", args: "" });
    expect(buscarComando("/asignar administrador 12345678")).toEqual({ nombre: "asignar", args: "administrador 12345678" });
    expect(buscarComando("/invitar  Juan")).toEqual({ nombre: "invitar", args: "Juan" });
    expect(buscarComando("/editarx")).toBeUndefined();
  });

  it("un texto que no es comando conocido no es comando", () => {
    expect(buscarComando("/hola")).toBeUndefined();
    expect(buscarComando("Ripio 17 bateas")).toBeUndefined();
    expect(buscarComando("/start")).toBeUndefined();
  });
});

describe("portero", () => {
  it("deja pasar a todos lo que es para todos, sin preguntar si es administrador", async () => {
    let pregunto = false;
    expect(await portero(PERMISOS.flota, { chatId: 5, esAdmin: async () => ((pregunto = true), false) })).toBeNull();
    expect(pregunto).toBe(false);
  });

  it("frena a quien no es administrador", async () => {
    expect(await portero(PERMISOS.editar, { chatId: 5, esAdmin: no })).toBe(SOLO_ADMIN);
    expect(await portero(PERMISOS.importar, { chatId: -100, esAdmin: no })).toBe(SOLO_ADMIN);
  });

  it("al administrador lo manda al chat privado si el comando tiene datos personales", async () => {
    expect(await portero(PERMISOS.importar, { chatId: -100, esAdmin: si })).toBe(SOLO_PRIVADO);
    expect(await portero(PERMISOS.importar, { chatId: 5, esAdmin: si })).toBeNull();
    expect(await portero(PERMISOS.editar, { chatId: -100, esAdmin: si })).toBeNull();
  });
});
