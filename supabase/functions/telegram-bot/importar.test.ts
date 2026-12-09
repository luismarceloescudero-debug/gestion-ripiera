import { afterAll, describe, expect, it } from "vitest";
import { cerrarTodas, nuevaDb } from "../../../tests/db/helpers";
import type { Planilla } from "../../../core/importar";
import { aplicarPlan, armarPlan, textoVistaPrevia } from "./importar";

afterAll(cerrarTodas);
const AHORA = new Date("2026-11-19T15:00:00Z");

const vacia = (): Planilla => ({ personal: [], equipos: [], servicios: [], errores: [] });
const persona = (fila: number, nombre: string, x: Partial<Planilla["personal"][number]> = {}) => ({ fila, nombre, dni: null, telefono: null, cargo: null, etiquetas: [], invitar: false, ...x });
const equipo = (fila: number, interno: string, tipo: string, x: Partial<Planilla["equipos"][number]> = {}) => ({ fila, interno, tipo, marca: null, modelo: null, dominio: null, anio: null, etiquetas: [], ...x });

async function armar() {
  const db = await nuevaDb();
  await db.exec(`insert into personas(nombre, dni, telefono) values ('Admin Test', '11111111', null), ('Ana Test', '22222222', null);
    insert into equipos(interno, tipo, marca) values ('TR-90','CAMIÓN','Vieja'), ('BA-90','BATEA', null);
    insert into tipos_service(tipo_equipo, nombre) values ('CAMIÓN','Cambio de correa');`);
  const admin = (await db.query<{ id: string }>("select id from personas where nombre = 'Admin Test'")).rows[0].id;
  return { db, admin };
}
const n = async (db: Awaited<ReturnType<typeof nuevaDb>>, sql: string) => (await db.query<{ n: number }>(sql)).rows[0].n;

describe("armarPlan: personas", () => {
  it("distingue nuevos, actualizados y sin cambios (por DNI primero, despues por nombre sin tildes)", async () => {
    const { db } = await armar();
    const p = vacia();
    p.personal = [
      persona(2, "Nueva Test", { dni: "44444444" }),
      persona(3, "Ana Test", { dni: "22222222", cargo: "CHOFER" }), // por DNI: actualiza el cargo
      persona(4, "ADMÍN TEST"), // por nombre sin tildes y sin DNI: igual
    ];
    const plan = await armarPlan(db, p);
    expect(plan.resumen).toEqual({ nuevos: 1, actualizados: 1, iguales: 1, errores: 0 });
    expect(plan.personas.map((x) => x.accion)).toEqual(["nuevo", "actualizar", "igual"]);
  });

  it("errores: DNI de otra persona, repetida en la planilla, persona inactiva", async () => {
    const { db } = await armar();
    await db.exec("insert into personas(nombre, dni, activa) values ('Baja Test', '55555555', false)");
    const p = vacia();
    p.personal = [persona(2, "Ana Test", { dni: "11111111" }), persona(3, "Nueva", { dni: "66666666" }), persona(4, "Nueva dos", { dni: "66666666" }), persona(5, "Baja Test"), persona(6, "Ana Test", { dni: "99999999" }), persona(7, "Otro Nombre", { dni: "22222222" })];
    const plan = await armarPlan(db, p);
    // 2: DNI de Admin con nombre de Ana. 6: mismo nombre que Ana pero otro DNI. 7: DNI de Ana con otro nombre.
    expect(plan.errores.map((e) => e.fila)).toEqual([2, 4, 5, 6, 7]);
    expect(plan.resumen.nuevos).toBe(1);
  });
});

describe("armarPlan: equipos y servicios", () => {
  it("equipos por interno normalizado; celda vacia no borra; servicios por tipo que exista", async () => {
    const { db } = await armar();
    const p = vacia();
    p.equipos = [equipo(2, "TR 90", "CAMIÓN", { marca: "Nueva" }), equipo(3, "BA-90", "BATEA"), equipo(4, "NU-1", "PALA")];
    p.servicios = [{ fila: 2, tipoEquipo: "camion", servicio: "cambio de correa" }, { fila: 3, tipoEquipo: "CAMIÓN", servicio: "Frenos nuevos" }, { fila: 4, tipoEquipo: "AVION", servicio: "x" }, { fila: 5, tipoEquipo: "PALA", servicio: "Engrase" }];
    const plan = await armarPlan(db, p);
    expect(plan.equipos.map((x) => x.accion)).toEqual(["actualizar", "igual", "nuevo"]);
    expect(plan.servicios.map((x) => x.accion)).toEqual(["igual", "nuevo", "error", "nuevo"]); // PALA existe porque se importa en esta misma planilla
    expect(plan.errores).toEqual([expect.objectContaining({ hoja: "Servicios", fila: 4 })]);
  });
});

describe("aplicarPlan", () => {
  it("aplica todo: personas, equipos, servicios y etiquetas sin duplicar; registra cada cambio; no habilita sin invitar", async () => {
    const { db, admin } = await armar();
    const p = vacia();
    p.personal = [persona(2, "Nueva Test", { dni: "44444444", telefono: "+54 9 261 5550000", cargo: "CHOFER", etiquetas: ["CHOFER", "chofer", "TURNO A"] }), persona(3, "Ana Test", { cargo: "OPERARIO" })];
    p.equipos = [equipo(2, "TR 90", "CAMIÓN", { marca: "Nueva", etiquetas: ["CONJUNTO"] }), equipo(3, "NU-1", "PALA", { dominio: "AB123CD", anio: 2020 })];
    p.servicios = [{ fila: 2, tipoEquipo: "PALA", servicio: "Engrase" }];
    const plan = await armarPlan(db, p);
    const r = await aplicarPlan(db, plan, admin, AHORA);
    expect(r.invitar).toEqual([]);
    expect(await n(db, "select count(*)::int n from personas where nombre = 'Nueva Test' and not habilitada and rol = 'CHOFER'")).toBe(1);
    expect(await n(db, "select count(*)::int n from etiquetas t join personas p on p.id = t.persona_id where p.nombre = 'Nueva Test'")).toBe(2);
    expect((await db.query<{ marca: string }>("select marca from equipos where interno = 'TR-90'")).rows[0].marca).toBe("Nueva");
    expect(await n(db, "select count(*)::int n from equipos where interno = 'NU-1' and anio = 2020 and dominio = 'AB123CD'")).toBe(1);
    expect(await n(db, "select count(*)::int n from tipos_service where tipo_equipo = 'PALA' and nombre = 'Engrase'")).toBe(1);
    expect((await db.query<{ rol: string }>("select rol from personas where nombre = 'Ana Test'")).rows[0].rol).toBe("OPERARIO");
    expect(await n(db, "select count(*)::int n from cambios_admin")).toBeGreaterThanOrEqual(5);
    // Re-importar lo mismo no cambia nada.
    const otra = await armarPlan(db, p);
    expect(otra.resumen).toMatchObject({ nuevos: 0, actualizados: 0, errores: 0 });
  });

  it("las personas con Invitar = SI y sin Telegram reciben codigo; las que ya usan el bot no", async () => {
    const { db, admin } = await armar();
    await db.exec("update personas set telegram_id = 9 where nombre = 'Ana Test'");
    const p = vacia();
    p.personal = [persona(2, "Nueva Test", { dni: "44444444", telefono: "+54 9 261 5550000", invitar: true }), persona(3, "Ana Test", { invitar: true })];
    const r = await aplicarPlan(db, await armarPlan(db, p), admin, AHORA);
    expect(r.invitar.map((x) => x.nombre)).toEqual(["Nueva Test"]);
    expect(r.invitar[0].codigo.length).toBeGreaterThanOrEqual(12);
    expect(await n(db, "select count(*)::int n from invitaciones")).toBe(1);
  });

  it("todo o nada: si algo falla a la mitad no queda nada guardado", async () => {
    const { db, admin } = await armar();
    const p = vacia();
    p.personal = [persona(2, "Nueva Test", { dni: "44444444" })];
    const plan = await armarPlan(db, p);
    // Entre armar el plan y aplicarlo alguien carga el mismo DNI: el insert falla y se deshace todo.
    await db.exec("insert into personas(nombre, dni) values ('Colada Test', '44444444')");
    plan.equipos = [{ fila: 2, accion: "nuevo", interno: "ZZ-1", datos: { tipo: "CAMIÓN" }, etiquetasNuevas: [], tipo: "CAMIÓN" } as never];
    await expect(aplicarPlan(db, plan, admin, AHORA)).rejects.toThrow();
    expect(await n(db, "select count(*)::int n from equipos where interno = 'ZZ-1'")).toBe(0);
  });
});

describe("textoVistaPrevia", () => {
  it("muestra conteos y errores con la fila, y no deja DNI ni telefonos", async () => {
    const { db } = await armar();
    const p = vacia();
    p.personal = [persona(2, "Nueva Test", { dni: "44444444", telefono: "+54 9 261 5550000", invitar: true })];
    p.errores = [{ hoja: "Personal", fila: 7, motivo: "El DNI tiene que tener entre 7 y 9 números." }];
    const t = textoVistaPrevia(await armarPlan(db, p));
    expect(t).toMatch(/1 nuevo/);
    expect(t).toMatch(/1 con error/);
    expect(t).toContain("Personal, fila 7");
    expect(t).toContain("Nueva Test");
    expect(t).not.toMatch(/44444444|5550000/);
    expect(t).toMatch(/invitar/i);
  });
});
