import { afterAll, describe, expect, it } from "vitest";
import { cerrarTodas, nuevaDb } from "../../../tests/db/helpers";
import { BOTON_AGREGAR, BOTON_MENU, SALIR_EDITAR } from "../../../core/editar";
import { abrirEditar, pasoEditar, type EstadoEditar } from "./editar";
import { resumenPorTipo } from "./flota";

afterAll(cerrarTodas);

// Datos inventados. `yo` es la persona administradora que edita.
async function armar() {
  const db = await nuevaDb();
  await db.exec(`insert into personas(nombre) values ('Admin Test');
    insert into equipos(interno, tipo) values ('TR-90','CAMIÓN'), ('BA-90','BATEA');
    insert into personas(nombre, dni) values ('Ana Test', '12345678');`);
  const yo = (await db.query<{ id: string }>("select id from personas where nombre = 'Admin Test'")).rows[0].id;
  let estado: EstadoEditar = (await abrirEditar(db)).estado;
  let ultimo = (await abrirEditar(db)).pregunta;
  let salio = false;
  const ir = async (texto: string) => {
    const r = await pasoEditar(db, estado, texto, { personaId: yo });
    estado = r.estado; ultimo = r.pregunta; salio = !!r.salir;
    return r;
  };
  const n = async (sql: string) => (await db.query<{ n: number }>(sql)).rows[0].n;
  return { db, ir, n, ultimo: () => ultimo, salio: () => salio, estado: () => estado };
}
const SI = "SÍ";

describe("/editar: menu y navegacion", () => {
  it("el menu ofrece las cuatro secciones", async () => {
    const { ultimo } = await armar();
    expect(ultimo().botones.flat()).toEqual(expect.arrayContaining(["Servicios", "Choferes y personal", "Equipos", "Etiquetas", SALIR_EDITAR]));
  });
  it("Servicios muestra la lista con los servicios sembrados y Agregar", async () => {
    const { ir, ultimo } = await armar();
    await ir("Servicios");
    expect(ultimo().botones.flat()).toEqual(expect.arrayContaining([BOTON_AGREGAR, BOTON_MENU, "BATEA: Engrase"]));
  });
  it("Menu vuelve y Salir termina", async () => {
    const { ir, ultimo, salio } = await armar();
    await ir("Equipos");
    await ir(BOTON_MENU);
    expect(ultimo().botones.flat()).toContain("Servicios");
    await ir(SALIR_EDITAR);
    expect(salio()).toBe(true);
  });
  it("un boton viejo o un texto raro repite el menu sin romper", async () => {
    const { ir, ultimo } = await armar();
    await ir("algo raro");
    expect(ultimo().texto).toContain("No entendí");
    expect(ultimo().botones.flat()).toContain("Servicios");
  });
});

describe("/editar: servicios", () => {
  it("agrega un servicio nuevo con confirmacion y lo registra", async () => {
    const { db, ir, n, ultimo } = await armar();
    await ir("Servicios"); await ir(BOTON_AGREGAR);
    await ir("camion");
    expect(ultimo().texto).toMatch(/Nombre/i);
    await ir("Cambio de correa");
    expect(ultimo().botones).toEqual([[SI, "CORREGIR"]]);
    expect(await n("select count(*)::int n from tipos_service where nombre = 'Cambio de correa'")).toBe(0);
    await ir(SI);
    expect((await db.query<{ tipo_equipo: string }>("select tipo_equipo from tipos_service where nombre = 'Cambio de correa'")).rows).toEqual([{ tipo_equipo: "CAMIÓN" }]);
    expect(await n("select count(*)::int n from cambios_admin where tabla = 'tipos_service' and accion = 'agregar'")).toBe(1);
  });
  it("un tipo de equipo que no existe repite la pregunta y lista los validos", async () => {
    const { ir, ultimo } = await armar();
    await ir("Servicios"); await ir(BOTON_AGREGAR);
    await ir("nave espacial");
    expect(ultimo().texto).toMatch(/BATEA/);
  });
  it("renombra un servicio", async () => {
    const { db, ir, ultimo } = await armar();
    await ir("Servicios"); await ir("BATEA: Frenos");
    await ir("✏ Editar dato"); await ir("Nombre");
    await ir("Frenos de aire");
    expect(ultimo().texto).toMatch(/Frenos → Frenos de aire/);
    await ir(SI);
    expect((await db.query<{ nombre: string }>("select nombre from tipos_service where tipo_equipo = 'BATEA' order by nombre")).rows.map((x) => x.nombre)).toContain("Frenos de aire");
  });
  it("quita (inactivo) y reactiva, sin borrar", async () => {
    const { db, ir, n } = await armar();
    await ir("Servicios"); await ir("BATEA: Frenos"); await ir("🗑 Quitar"); await ir(SI);
    expect(await n("select count(*)::int n from tipos_service where tipo_equipo = 'BATEA' and nombre = 'Frenos' and not activo")).toBe(1);
    await ir("⏸ BATEA: Frenos"); await ir("♻ Reactivar"); await ir(SI);
    expect(await n("select count(*)::int n from tipos_service where tipo_equipo = 'BATEA' and nombre = 'Frenos' and activo")).toBe(1);
    expect(await n("select count(*)::int n from cambios_admin where tabla = 'tipos_service'")).toBe(2);
    expect(await n("select count(*)::int n from tipos_service")).toBeGreaterThan(10);
    void db;
  });
  it("un servicio repetido avisa 'Ya existe' y no se traba", async () => {
    const { ir, ultimo } = await armar();
    await ir("Servicios"); await ir(BOTON_AGREGAR); await ir("BATEA"); await ir("Frenos"); await ir(SI);
    expect(ultimo().texto).toMatch(/ya existe/i);
    expect(ultimo().botones.flat()).toContain(BOTON_AGREGAR);
  });
  it("CORREGIR no guarda nada", async () => {
    const { ir, n } = await armar();
    await ir("Servicios"); await ir(BOTON_AGREGAR); await ir("BATEA"); await ir("Pintura"); await ir("CORREGIR");
    expect(await n("select count(*)::int n from tipos_service where nombre = 'Pintura'")).toBe(0);
  });
});

describe("/editar: equipos", () => {
  it("agrega un equipo en mayusculas y con anio valido", async () => {
    const { db, ir } = await armar();
    await ir("Equipos"); await ir(BOTON_AGREGAR);
    await ir("tr-91"); await ir("CAMIÓN"); await ir("Dejar vacío"); await ir("Dejar vacío"); await ir("Dejar vacío"); await ir("2015");
    await ir(SI);
    expect((await db.query<{ interno: string; anio: number }>("select interno, anio from equipos where interno = 'TR-91'")).rows).toEqual([{ interno: "TR-91", anio: 2015 }]);
  });
  it("un interno repetido avisa 'Ya existe'", async () => {
    const { ir, ultimo } = await armar();
    await ir("Equipos"); await ir(BOTON_AGREGAR);
    await ir("TR-90"); await ir("CAMIÓN"); await ir("Dejar vacío"); await ir("Dejar vacío"); await ir("Dejar vacío"); await ir("Dejar vacío");
    await ir(SI);
    expect(ultimo().texto).toMatch(/ya existe/i);
  });
  it("un anio invalido repite la pregunta y no guarda", async () => {
    const { ir, ultimo } = await armar();
    await ir("Equipos"); await ir("TR-90 · CAMIÓN"); await ir("✏ Editar dato"); await ir("Año");
    await ir("1800");
    expect(ultimo().texto).toMatch(/año/i);
    expect(ultimo().botones.flat()).not.toContain(SI);
  });
  it("un anio valido se edita con confirmacion", async () => {
    const { db, ir } = await armar();
    await ir("Equipos"); await ir("TR-90 · CAMIÓN"); await ir("✏ Editar dato"); await ir("Año"); await ir("2012"); await ir(SI);
    expect((await db.query<{ anio: number }>("select anio from equipos where interno = 'TR-90'")).rows[0].anio).toBe(2012);
  });
  it("quitar un equipo lo deja inactivo y ya no sale en /flota; reactivarlo lo devuelve", async () => {
    const { db, ir, n } = await armar();
    await ir("Equipos"); await ir("TR-90 · CAMIÓN"); await ir("🗑 Quitar"); await ir(SI);
    expect(await n("select count(*)::int n from equipos where interno = 'TR-90' and not activo")).toBe(1);
    expect((await resumenPorTipo(db, "2026-11-19")).map((x) => x.tipo)).not.toContain("CAMIÓN");
    await ir("⏸ TR-90 · CAMIÓN"); await ir("♻ Reactivar"); await ir(SI);
    expect((await resumenPorTipo(db, "2026-11-19")).map((x) => x.tipo)).toContain("CAMIÓN");
  });
});

describe("/editar: personal", () => {
  it("el DNI se muestra con solo los ultimos 3 digitos", async () => {
    const { ir, ultimo } = await armar();
    await ir("Choferes y personal");
    expect(ultimo().botones.flat().join(" ")).toContain("***678");
    expect(ultimo().botones.flat().join(" ")).not.toContain("12345678");
  });
  it("un DNI invalido repite la pregunta", async () => {
    const { ir, ultimo } = await armar();
    await ir("Choferes y personal"); await ir("Ana Test (***678)"); await ir("✏ Editar dato"); await ir("DNI"); await ir("abc");
    expect(ultimo().texto).toMatch(/DNI/);
    expect(ultimo().botones.flat()).not.toContain(SI);
  });
  it("un DNI repetido avisa 'Ya existe'", async () => {
    const { db, ir, ultimo } = await armar();
    await db.exec("insert into personas(nombre, dni) values ('Beto Test','87654321')");
    await ir("Choferes y personal"); await ir("Beto Test (***321)"); await ir("✏ Editar dato"); await ir("DNI"); await ir("12.345.678"); await ir(SI);
    expect(ultimo().texto).toMatch(/ya existe/i);
  });
  it("agrega una persona nueva con DNI con puntos", async () => {
    const { db, ir } = await armar();
    await ir("Choferes y personal"); await ir(BOTON_AGREGAR);
    await ir("Cora Test"); await ir("11.222.333"); await ir("Dejar vacío"); await ir("chofer"); await ir(SI);
    expect((await db.query<{ dni: string; rol: string }>("select dni, rol from personas where nombre = 'Cora Test'")).rows).toEqual([{ dni: "11222333", rol: "chofer" }]);
  });
  it("quitar a una persona la deja inactiva y sin habilitar; reactivarla la habilita", async () => {
    const { db, ir } = await armar();
    await db.exec("update personas set habilitada = true where nombre = 'Ana Test'");
    await ir("Choferes y personal"); await ir("Ana Test (***678)"); await ir("🗑 Quitar"); await ir(SI);
    expect((await db.query<{ activa: boolean; habilitada: boolean }>("select activa, habilitada from personas where nombre = 'Ana Test'")).rows[0]).toEqual({ activa: false, habilitada: false });
    await ir("⏸ Ana Test (***678)"); await ir("♻ Reactivar"); await ir(SI);
    expect((await db.query<{ activa: boolean; habilitada: boolean }>("select activa, habilitada from personas where nombre = 'Ana Test'")).rows[0]).toEqual({ activa: true, habilitada: true });
  });
});

describe("/editar: etiquetas", () => {
  it("pone una etiqueta a un equipo (aunque se escriba tr 90) y a una persona", async () => {
    const { db, ir, n } = await armar();
    await ir("Etiquetas"); await ir(BOTON_AGREGAR);
    await ir("Equipo"); await ir("tr 90"); await ir("CONJUNTO HABITUAL"); await ir("TR90+BA90"); await ir(SI);
    await ir(BOTON_AGREGAR); await ir("Persona"); await ir("Ana Test"); await ir("CHOFER"); await ir("Dejar vacío"); await ir(SI);
    expect(await n("select count(*)::int n from etiquetas")).toBe(2);
    expect((await db.query<{ grupo: string | null }>("select grupo from etiquetas where texto = 'CHOFER'")).rows[0].grupo).toBeNull();
  });
  it("un equipo que no existe avisa y repite", async () => {
    const { ir, ultimo } = await armar();
    await ir("Etiquetas"); await ir(BOTON_AGREGAR); await ir("Equipo"); await ir("XX-99");
    expect(ultimo().texto).toMatch(/no encontr/i);
  });
  it("quitar una etiqueta la borra de verdad y lo registra", async () => {
    const { ir, n } = await armar();
    await ir("Etiquetas"); await ir(BOTON_AGREGAR); await ir("Equipo"); await ir("TR-90"); await ir("PRUEBA"); await ir("Dejar vacío"); await ir(SI);
    await ir("TR-90: PRUEBA"); await ir("🗑 Quitar etiqueta"); await ir(SI);
    expect(await n("select count(*)::int n from etiquetas")).toBe(0);
    expect(await n("select count(*)::int n from cambios_admin where tabla = 'etiquetas'")).toBe(2);
  });

describe("/editar: protecciones", () => {
  it("no deja quitarse a uno mismo", async () => {
    const { ir, ultimo, n } = await armar();
    await ir("Choferes y personal"); await ir("Admin Test"); await ir("🗑 Quitar");
    expect(ultimo().texto).toMatch(/no se puede/i);
    expect(await n("select count(*)::int n from personas where nombre = 'Admin Test' and activa")).toBe(1);
  });
  it("no deja quitar al ultimo administrador", async () => {
    const { db, ir, ultimo, n } = await armar();
    await db.exec("update personas set es_admin = true where nombre = 'Ana Test'");
    await ir("Choferes y personal"); await ir("Ana Test (***678)"); await ir("🗑 Quitar");
    expect(ultimo().texto).toMatch(/no se puede/i);
    expect(await n("select count(*)::int n from personas where nombre = 'Ana Test' and activa")).toBe(1);
  });
  it("reactivar no habilita a quien estaba pendiente de aprobacion", async () => {
    const { db, ir } = await armar();
    await db.exec("insert into personas(nombre) values ('Ines Test')");
    await ir("Choferes y personal"); await ir("Ines Test"); await ir("🗑 Quitar"); await ir(SI);
    await ir("⏸ Ines Test"); await ir("♻ Reactivar"); await ir(SI);
    expect((await db.query<{ activa: boolean; habilitada: boolean }>("select activa, habilitada from personas where nombre = 'Ines Test'")).rows[0]).toEqual({ activa: true, habilitada: false });
  });
});
});

describe("/editar: recetas de hormigon", () => {
  it("nace vacia: la lista lo dice y ofrece Agregar", async () => {
    const { ir, ultimo } = await armar();
    await ir("Recetas de hormigón");
    expect(ultimo().texto).toMatch(/no hay nada cargado/i);
    expect(ultimo().botones.flat()).toContain(BOTON_AGREGAR);
  });

  it("agrega una receta con coma decimal, con confirmacion y registro", async () => {
    const { db, ir, n, ultimo } = await armar();
    await ir("Recetas de hormigón"); await ir(BOTON_AGREGAR);
    await ir("Arena lavada");
    expect(ultimo().texto).toMatch(/m3/i);
    await ir("0,5");
    expect(ultimo().texto).toContain("Arena lavada");
    expect(await n("select count(*)::int n from recetas_hormigon")).toBe(0);
    await ir(SI);
    expect(await n("select count(*)::int n from recetas_hormigon")).toBe(1);
    expect((await db.query<{ m: string }>("select m3_por_m3::text m from recetas_hormigon")).rows[0].m).toBe("0.5");
    expect(await n("select count(*)::int n from cambios_admin where tabla = 'recetas_hormigon' and accion = 'agregar'")).toBe(1);
    expect(ultimo().botones.flat().some((b) => b.startsWith("Arena lavada"))).toBe(true);
  });

  it("rechaza un valor que no es un numero entre 0 y 5 y sigue preguntando lo mismo", async () => {
    const { ir, n, ultimo } = await armar();
    await ir("Recetas de hormigón"); await ir(BOTON_AGREGAR); await ir("Granza");
    for (const mal of ["abc", "0", "9"]) {
      await ir(mal);
      expect(ultimo().texto).toMatch(/número|numero/i);
    }
    expect(await n("select count(*)::int n from recetas_hormigon")).toBe(0);
  });

  it("una receta repetida (aunque cambie la mayuscula) avisa y no guarda", async () => {
    const { db, ir, n, ultimo } = await armar();
    await db.exec("insert into recetas_hormigon(material, m3_por_m3) values ('Granza', 0.3)");
    await ir("Recetas de hormigón"); await ir(BOTON_AGREGAR); await ir("granza"); await ir("0.4"); await ir(SI);
    expect(ultimo().texto).toMatch(/ya existe/i);
    expect(await n("select count(*)::int n from recetas_hormigon")).toBe(1);
  });

  it("edita el valor, quita (inactiva sin borrar) y reactiva", async () => {
    const { db, ir, n } = await armar();
    await db.exec("insert into recetas_hormigon(material, m3_por_m3) values ('Granza', 0.3)");
    await ir("Recetas de hormigón"); await ir("Granza: 0.3 m3 por m3");
    await ir("✏ Editar dato"); await ir("m3 por m3 de hormigón"); await ir("0,45"); await ir(SI);
    expect((await db.query<{ m: string }>("select m3_por_m3::text m from recetas_hormigon")).rows[0].m).toBe("0.45");
    await ir("Granza: 0.45 m3 por m3"); await ir("🗑 Quitar"); await ir(SI);
    expect(await n("select count(*)::int n from recetas_hormigon where not activo")).toBe(1);
    await ir("⏸ Granza: 0.45 m3 por m3"); await ir("♻ Reactivar"); await ir(SI);
    expect(await n("select count(*)::int n from recetas_hormigon where activo")).toBe(1);
  });
});


describe("/editar: varios datos a la vez", () => {
  const entrarEnAna = async () => {
    const t = await armar();
    await t.ir("Choferes y personal"); await t.ir("Ana Test (***678)"); await t.ir("✏ Editar dato");
    return t;
  };
  const ana = async (db: Awaited<ReturnType<typeof armar>>["db"]) => (await db.query<{ nombre: string; dni: string; telefono: string | null; rol: string | null }>("select nombre, dni, telefono, rol from personas where dni = '12345678' or nombre = 'Ana Pérez'")).rows[0];

  it("la pantalla de datos explica el formato y sigue ofreciendo un boton por dato", async () => {
    const { ultimo } = await entrarEnAna();
    expect(ultimo().texto).toMatch(/uno por línea/i);
    expect(ultimo().botones.flat()).toEqual(expect.arrayContaining(["Nombre", "DNI", "Teléfono", "Cargo"]));
  });
  it("cuatro datos en un mensaje: una confirmacion, un SI, todo guardado y un registro", async () => {
    const { db, ir, n, ultimo } = await entrarEnAna();
    await ir("Nombre: Ana Pérez\nDNI: 23.456.789\nTeléfono: 261 555-1234\nCargo: chofer");
    expect(ultimo().botones.flat()).toContain(SI);
    expect(ultimo().texto).toContain("***789");
    expect(ultimo().texto).not.toContain("23456789");
    expect(ultimo().texto).not.toContain("555-1234");
    expect(await n("select count(*)::int n from cambios_admin")).toBe(0);
    await ir(SI);
    expect(await ana(db)).toEqual({ nombre: "Ana Pérez", dni: "23456789", telefono: "261 555-1234", rol: "chofer" });
    expect(await n("select count(*)::int n from cambios_admin where tabla = 'personas' and accion = 'editar'")).toBe(1);
    const c = (await db.query<{ antes: Record<string, unknown>; despues: Record<string, unknown> }>("select antes, despues from cambios_admin")).rows[0];
    expect(Object.keys(c.despues).sort()).toEqual(["dni", "nombre", "rol", "telefono"]);
    expect(c.antes.nombre).toBe("Ana Test");
  });
  it("si un dato es invalido muestra todos los errores juntos y no guarda ni confirma", async () => {
    const { db, ir, n, ultimo } = await entrarEnAna();
    await ir("Nombre: Ana Pérez\nDNI: abc\nTeléfono: 12\nColor: rojo");
    expect(ultimo().texto).toMatch(/DNI/);
    expect(ultimo().texto).toMatch(/Teléfono/);
    expect(ultimo().texto).toMatch(/Color/);
    expect(ultimo().botones.flat()).not.toContain(SI);
    expect(await n("select count(*)::int n from cambios_admin")).toBe(0);
    expect((await ana(db)).nombre).toBe("Ana Test");
  });
  it("un DNI repetido en el guardado no cambia NINGUN dato (todo o nada)", async () => {
    const { db, ir, n, ultimo } = await entrarEnAna();
    await db.exec("insert into personas(nombre, dni) values ('Beto Test','87654321')");
    await ir("Nombre: Ana Pérez\nDNI: 87654321");
    await ir(SI);
    expect(ultimo().texto).toMatch(/ya existe/i);
    expect((await ana(db)).nombre).toBe("Ana Test");
    expect(await n("select count(*)::int n from cambios_admin")).toBe(0);
  });
  it("un dato repetido en el mensaje es error", async () => {
    const { ir, ultimo } = await entrarEnAna();
    await ir("Nombre: A\nNombre: B");
    expect(ultimo().texto).toMatch(/dos veces|repetid/i);
    expect(ultimo().botones.flat()).not.toContain(SI);
  });
  it("lo que no cambia se ignora; si no cambia nada lo avisa", async () => {
    const { ir, ultimo } = await entrarEnAna();
    await ir("Nombre: Ana Test");
    expect(ultimo().texto).toMatch(/no cambia nada/i);
    expect(ultimo().botones.flat()).not.toContain(SI);
  });
  it("CORREGIR descarta todo", async () => {
    const { db, ir, n } = await entrarEnAna();
    await ir("Nombre: Ana Pérez\nCargo: chofer");
    await ir("CORREGIR");
    expect((await ana(db)).nombre).toBe("Ana Test");
    expect(await n("select count(*)::int n from cambios_admin")).toBe(0);
  });
  it("'-' deja vacio un dato opcional pero no uno obligatorio", async () => {
    const { db, ir, ultimo } = await entrarEnAna();
    await db.exec("update personas set rol = 'chofer' where nombre = 'Ana Test'");
    await ir("Nombre: -");
    expect(ultimo().texto).toMatch(/Nombre/);
    expect(ultimo().botones.flat()).not.toContain(SI);
    await ir("Cargo: vacío"); await ir(SI);
    expect((await ana(db)).rol).toBeNull();
  });
  it("sirve igual en equipos (anio y marca juntos)", async () => {
    const { db, ir } = await armar();
    await ir("Equipos"); await ir("TR-90 · CAMIÓN"); await ir("✏ Editar dato");
    await ir("Año: 2012\nMarca: Scania"); await ir(SI);
    const r = (await db.query<{ anio: number; marca: string }>("select anio, marca from equipos where interno = 'TR-90'")).rows[0];
    expect(r).toEqual({ anio: 2012, marca: "Scania" });
  });
  it("el camino viejo (tocar un dato y escribir el valor) sigue andando", async () => {
    const { db, ir } = await entrarEnAna();
    await ir("Cargo"); await ir("chofer"); await ir(SI);
    expect((await ana(db)).rol).toBe("chofer");
  });
});
