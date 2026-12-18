import { describe, expect, it } from "vitest";
import {
  arranquesSinTramo, armarChecklistDia, esTablaFaltante, fallasParaAtender, iconoChecklist, SIN_CHECKLIST, textoChecklist, textoEnEquipos, ultimoDe,
} from "./checklist-vista";
import { consultasSupabase } from "./consultas-supabase";

// Datos inventados. 09:12 UTC = 06:12 en Mendoza.
const fila = (interno: string, hora: string, extra = {}) => ({ hecho_id: `h-${interno}-${hora}`, interno, hora: `2026-12-18T${hora}:00Z`, quien: "Juan", fallas: 0, graves: 0, ...extra });
const resp = (hecho_id: string, punto: string, estado: string, extra = {}) => ({ hecho_id, punto, estado, grave: false, nota: null, foto: null, ...extra });

describe("armarChecklistDia", () => {
  it("cuenta lo que esta bien y arma las fallas con su nota y foto", () => {
    const f = fila("CF-27", "09:12", { fallas: 1 });
    const c = armarChecklistDia([f], [resp(f.hecho_id, "Aceite", "bien"), resp(f.hecho_id, "Agua", "bien"), resp(f.hecho_id, "Frenos", "falla", { nota: "pierde aire", foto: "x.jpg" }), resp(f.hecho_id, "Luces", "no_aplica")]);
    expect(c.hechos[0]).toMatchObject({ interno: "CF-27", quien: "Juan", bien: 2, fallas: 1, graves: 0 });
    expect(c.fallas).toEqual([{ hechoId: f.hecho_id, interno: "CF-27", punto: "Frenos", grave: false, nota: "pierde aire", conFoto: true }]);
  });
  it("sin filas: vacio", () => expect(armarChecklistDia([], [])).toEqual(SIN_CHECKLIST));
});

describe("textos: sin dato nunca dicen «todo bien»", () => {
  it("sin check list: «Sin check list hoy», sin icono, sin hora", () => {
    expect(textoChecklist(SIN_CHECKLIST, "CF-27")).toBe("Sin check list hoy");
    expect(iconoChecklist(undefined)).toBeNull();
    expect(textoEnEquipos(undefined)).toBe("Check list de hoy: sin check list");
    expect(fallasParaAtender(SIN_CHECKLIST)).toEqual([]);
  });
  it("con una falla: hora, quien, cuantos y el detalle", () => {
    const f = fila("CF-27", "09:12", { fallas: 1 });
    const c = armarChecklistDia([f], [...Array.from({ length: 14 }, (_, i) => resp(f.hecho_id, `P${i}`, "bien")), resp(f.hecho_id, "Frenos", "falla", { nota: "pierde aire", foto: "x.jpg" })]);
    expect(textoChecklist(c, "CF-27")).toBe("Check list 06:12 · Juan · 14 bien, 1 falla (Frenos: pierde aire, con foto)");
    expect(iconoChecklist(ultimoDe(c, "CF-27"))).toBe("⚠️");
    expect(textoEnEquipos(ultimoDe(c, "CF-27"))).toBe("Check list de hoy: 06:12 ⚠️ 1 falla");
  });
  it("todo bien: ✅ y «sin fallas»", () => {
    const f = fila("VL-09", "09:12");
    const c = armarChecklistDia([f], [resp(f.hecho_id, "Aceite", "bien"), resp(f.hecho_id, "Agua", "bien")]);
    expect(textoChecklist(c, "VL-09")).toBe("Check list 06:12 · Juan · 2 bien, sin fallas");
    expect(iconoChecklist(ultimoDe(c, "VL-09"))).toBe("✅");
    expect(textoEnEquipos(ultimoDe(c, "VL-09"))).toBe("Check list de hoy: 06:12 ✓");
  });
  it("otro equipo no tiene check list aunque haya de otros", () => {
    const f = fila("VL-09", "09:12");
    expect(textoChecklist(armarChecklistDia([f], []), "CF-27")).toBe("Sin check list hoy");
  });
  it("si lo hicieron dos veces vale el ultimo", () => {
    const a = fila("VL-09", "09:12", { fallas: 1 }); const b = fila("VL-09", "10:30");
    expect(ultimoDe(armarChecklistDia([a, b], []), "VL-09")?.hora).toBe(b.hora);
  });
});

describe("hay que atender", () => {
  it("lista las fallas del dia con equipo, punto y si es grave o leve", () => {
    const f = fila("CF-27", "09:12", { fallas: 2, graves: 1 });
    const c = armarChecklistDia([f], [resp(f.hecho_id, "Frenos", "falla", { grave: true, nota: "sin freno" }), resp(f.hecho_id, "Luces", "falla", { nota: "una quemada" })]);
    expect(fallasParaAtender(c)).toEqual(["CF-27: Frenos (grave) · sin freno", "CF-27: Luces (leve) · una quemada"]);
  });
  it("una falla vieja de un check list rehecho no se lista", () => {
    const a = fila("VL-09", "09:12", { fallas: 1 }); const b = fila("VL-09", "10:30");
    expect(fallasParaAtender(armarChecklistDia([a, b], [resp(a.hecho_id, "Frenos", "falla", { nota: "x" })]))).toEqual([]);
  });
});

describe("jornada: arranque por check list", () => {
  it("equipo sin tramo muestra «check list 06:12»; con tramo no se toca", () => {
    const c = armarChecklistDia([fila("CF-27", "09:12"), fila("VL-09", "09:40")], []);
    expect(arranquesSinTramo(c, ["VL-09"])).toEqual([{ interno: "CF-27", texto: "check list 06:12" }]);
  });
});

describe("tabla que falta", () => {
  it("se reconoce por codigo y por mensaje", () => {
    expect(esTablaFaltante({ code: "42P01", message: "x" })).toBe(true);
    expect(esTablaFaltante({ code: "PGRST205", message: "Could not find the table 'public.checklist_del_dia' in the schema cache" })).toBe(true);
    expect(esTablaFaltante({ message: 'relation "checklist_del_dia" does not exist' })).toBe(true);
    expect(esTablaFaltante({ code: "08006", message: "connection lost" })).toBe(false);
  });
  const dbCon = (respuesta: (tabla: string) => { data: unknown; error: unknown }) => ({
    from: (tabla: string) => { const q: Record<string, unknown> = {}; for (const m of ["select", "eq", "in", "order"]) q[m] = () => q; q.then = (ok: (r: unknown) => unknown) => Promise.resolve(respuesta(tabla)).then(ok); return q; },
  }) as never;
  it("la vista no existe todavia (0022 sin aplicar): devuelve vacio, no un error", async () => {
    const c = consultasSupabase(dbCon(() => ({ data: null, error: { code: "PGRST205", message: "Could not find the table" } })));
    expect(await c.checklistDelDia("2026-12-18")).toEqual(SIN_CHECKLIST);
  });
  it("la tabla de respuestas no existe: vacio tambien", async () => {
    const c = consultasSupabase(dbCon((t) => t === "checklist_del_dia" ? { data: [fila("CF-27", "09:12")], error: null } : { data: null, error: { code: "42P01", message: "x" } }));
    expect(await c.checklistDelDia("2026-12-18")).toEqual(SIN_CHECKLIST);
  });
  it("otro error (red caida) se avisa: no se disfraza de «sin check list»", async () => {
    const c = consultasSupabase(dbCon(() => ({ data: null, error: { code: "08006", message: "connection lost" } })));
    await expect(c.checklistDelDia("2026-12-18")).rejects.toThrow("connection lost");
  });
  it("con datos arma el dia", async () => {
    const f = fila("CF-27", "09:12");
    const c = consultasSupabase(dbCon((t) => t === "checklist_del_dia" ? { data: [f], error: null } : { data: [resp(f.hecho_id, "Aceite", "bien")], error: null }));
    expect((await c.checklistDelDia("2026-12-18")).hechos[0]).toMatchObject({ interno: "CF-27", bien: 1 });
  });
});
