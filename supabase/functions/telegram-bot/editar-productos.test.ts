import { afterAll, describe, expect, it } from "vitest";
import { cerrarTodas, nuevaDb } from "../../../tests/db/helpers";
import { BOTON_AGREGAR } from "../../../core/editar";
import { abrirEditar, pasoEditar, type EstadoEditar } from "./editar";

afterAll(cerrarTodas);

// Datos inventados. `yo` es la persona administradora que edita.
async function armar() {
  const db = await nuevaDb();
  await db.exec("insert into personas(nombre) values ('Admin Test')");
  const yo = (await db.query<{ id: string }>("select id from personas where nombre = 'Admin Test'")).rows[0].id;
  let estado: EstadoEditar = (await abrirEditar(db)).estado;
  let ultimo = (await abrirEditar(db)).pregunta;
  const ir = async (texto: string) => {
    const r = await pasoEditar(db, estado, texto, { personaId: yo });
    estado = r.estado; ultimo = r.pregunta;
    return r;
  };
  const n = async (sql: string) => (await db.query<{ n: number }>(sql)).rows[0].n;
  return { db, ir, n, ultimo: () => ultimo };
}
const SI = "SÍ";
const una = async (db: Awaited<ReturnType<typeof armar>>["db"], sql: string) => (await db.query<Record<string, string>>(sql)).rows[0];

describe("/editar: productos", () => {
  it("el menu ofrece Productos y la lista trae los sembrados y Agregar", async () => {
    const { ir, ultimo } = await armar();
    expect(ultimo().botones.flat()).toContain("Productos");
    await ir("Productos");
    expect(ultimo().botones.flat()).toEqual(expect.arrayContaining([BOTON_AGREGAR, "arena lavada", "crudo"]));
  });

  it("agrega un producto en minuscula, activo, con confirmacion y registro", async () => {
    const { db, ir, n, ultimo } = await armar();
    await ir("Productos"); await ir(BOTON_AGREGAR);
    await ir("  Grancilla ");
    await ir("Dejar vacío"); await ir("Dejar vacío");
    expect(await n("select count(*)::int n from materiales where nombre = 'grancilla'")).toBe(0);
    await ir(SI);
    expect(await una(db, "select activo::text a, tn_por_m3::text t from materiales where nombre = 'grancilla'")).toEqual({ a: "true", t: null });
    expect(await n("select count(*)::int n from cambios_admin where tabla = 'materiales' and accion = 'agregar'")).toBe(1);
    expect(ultimo().botones.flat()).toContain("grancilla");
  });

  it("rechaza un nombre repetido aunque cambie mayuscula, espacios o tilde", async () => {
    const { ir, n, ultimo } = await armar();
    for (const repetido of ["ARENA LAVADA", "arena  lavada", "Arena Lavádá"]) {
      await ir("Productos"); await ir(BOTON_AGREGAR); await ir(repetido);
      expect(ultimo().texto).toMatch(/ya existe/i);
      await ir("↩ Menú");
    }
    expect(await n("select count(*)::int n from materiales")).toBe(9);
  });

  it("acepta coma decimal en las toneladas por m3 y rechaza 0, negativos y texto", async () => {
    const { db, ir, ultimo } = await armar();
    await ir("Productos"); await ir(BOTON_AGREGAR); await ir("granza");
    for (const mal of ["0", "-1", "abc", "50"]) {
      await ir(mal);
      expect(ultimo().texto).toMatch(/número|numero/i);
    }
    await ir("1,4"); await ir("1,5"); await ir(SI);
    expect(await una(db, "select tn_por_m3::text t, m3_por_palada::text p from materiales where nombre = 'granza'")).toEqual({ t: "1.4", p: "1.5" });
  });

  it("edita la conversion y las toneladas del dia cambian solo para ese producto", async () => {
    const { db, ir } = await armar();
    await db.exec(`insert into plantas(nombre) values ('P Test');
      insert into jornadas(planta_id, fecha, turno, horas_jornada) select id, '2026-12-10', 'dia', 10 from plantas where nombre = 'P Test';
      insert into produccion(jornada_id, material_id, cantidad, unidad)
        select (select id from jornadas limit 1), id, 10, 'paladas' from materiales where nombre in ('arena lavada', 'barro')`);
    const tn = async () => Number((await una(db, "select (resumen_diario((select id from plantas where nombre = 'P Test'), '2026-12-10')->>'tn_producidas') t")).t);
    expect(await tn()).toBeCloseTo(62); // 2 x (10 paladas x 2 m3 x 1,55)
    await ir("Productos"); await ir("barro"); await ir("✏ Editar dato"); await ir("Toneladas por m3"); await ir("2"); await ir(SI);
    expect(await una(db, "select tn_por_m3::text t from materiales where nombre = 'barro'")).toEqual({ t: "2" });
    expect(await tn()).toBeCloseTo(31 + 40); // barro: 10 x 2 x 2
    expect(await una(db, "select tn_de(10, 'paladas', null, id)::text t from materiales where nombre = 'rechazo'")).toEqual({ t: "31" });
    expect(await una(db, "select tn_de(10, 'paladas', null)::text t")).toEqual({ t: "31" });
  });

  it("edita el nombre y deja registro", async () => {
    const { db, ir, n } = await armar();
    await ir("Productos"); await ir("rechazo"); await ir("✏ Editar dato"); await ir("Nombre"); await ir("Rechazo grueso"); await ir(SI);
    expect(await n("select count(*)::int n from materiales where nombre = 'rechazo grueso'")).toBe(1);
    expect(await n("select count(*)::int n from cambios_admin where tabla = 'materiales' and accion = 'editar'")).toBe(1);
    void db;
  });

  it("quitar deja inactivo sin borrar, no toca la produccion y reactivar lo devuelve", async () => {
    const { db, ir, n, ultimo } = await armar();
    await db.exec(`insert into plantas(nombre) values ('P Test');
      insert into jornadas(planta_id, fecha, turno) select id, '2026-12-10', 'dia' from plantas;
      insert into produccion(jornada_id, material_id, cantidad, unidad) select (select id from jornadas limit 1), id, 5, 'paladas' from materiales where nombre = 'barro'`);
    await ir("Productos"); await ir("barro"); await ir("🗑 Quitar"); await ir(SI);
    expect(await n("select count(*)::int n from materiales where nombre = 'barro' and not activo")).toBe(1);
    expect(await n("select count(*)::int n from produccion")).toBe(1);
    expect(ultimo().botones.flat()).toContain("⏸ barro");
    await ir("⏸ barro"); await ir("♻ Reactivar"); await ir(SI);
    expect(await n("select count(*)::int n from materiales where nombre = 'barro' and activo")).toBe(1);
  });

  it("la base impide borrar un producto con produccion o despachos", async () => {
    const { db } = await armar();
    await db.exec(`insert into plantas(nombre) values ('P Test');
      insert into jornadas(planta_id, fecha, turno) select id, '2026-12-10', 'dia' from plantas;
      insert into produccion(jornada_id, material_id, cantidad, unidad) select (select id from jornadas limit 1), id, 5, 'paladas' from materiales where nombre = 'barro'`);
    await expect(db.exec("delete from materiales where nombre = 'barro'")).rejects.toThrow();
  });

  it("los productos de hoy siguen dando las mismas toneladas (1,55 y 2 m3 por palada)", async () => {
    const { db } = await armar();
    expect(await una(db, "select count(*)::text c from materiales where tn_por_m3 is not null or m3_por_palada is not null")).toEqual({ c: "0" });
    expect(await una(db, "select tn_de(3, 'm3', null, id)::text t from materiales where nombre = 'crudo'")).toEqual({ t: "4.65" });
  });
});
