import type { Db } from "../../../tools/db.ts";
import type { ErrorFila, Planilla } from "../../../core/importar.ts";
import { registrarCambio } from "./admin.ts";
import { crearInvitacion } from "./invitar.ts";

// ---------- /importar: arma el plan (que va a cambiar) y lo aplica todo o nada ----------
// Nombres de tabla y columna salen de listas fijas de este archivo; lo que viene en la planilla va siempre como parametro.

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
const claveInterno = (s: string) => s.toUpperCase().replace(/[\s-]/g, "");

type Valor = string | number | null;
export type Accion = "nuevo" | "actualizar" | "igual";
export type ItemPersona = { fila: number; accion: Accion; id?: string; nombre: string; datos: Record<string, Valor>; etiquetasNuevas: string[]; invitar: boolean; tieneTelegram: boolean };
export type ItemEquipo = { fila: number; accion: Accion; id?: string; interno: string; datos: Record<string, Valor>; etiquetasNuevas: string[] };
export type ItemServicio = { fila: number; accion: Accion | "reactivar" | "error"; id?: string; tipoEquipo: string; nombre: string };
export type Plan = {
  personas: ItemPersona[]; equipos: ItemEquipo[]; servicios: ItemServicio[]; errores: ErrorFila[];
  resumen: { nuevos: number; actualizados: number; iguales: number; errores: number };
};

type Existente<T> = T & { id: string };
const nuevasEtiquetas = (pedidas: string[], existentes: string[]): string[] => {
  const vistas = new Set(existentes.map(norm));
  return pedidas.filter((e) => { const k = norm(e); if (vistas.has(k)) return false; vistas.add(k); return true; });
};

export async function armarPlan(db: Db, p: Planilla): Promise<Plan> {
  const errores: ErrorFila[] = [...p.errores];
  const mal = (hoja: string, fila: number, motivo: string) => errores.push({ hoja, fila, motivo });

  // ----- personas -----
  const personasDb = (await db.query<Existente<{ nombre: string; dni: string | null; telefono: string | null; rol: string | null; activa: boolean; telegram_id: string | null }>>(
    "select id::text id, nombre, dni, telefono, rol, activa, telegram_id::text telegram_id from personas")).rows;
  const etiqPersona = (await db.query<{ id: string; texto: string }>("select persona_id::text id, texto from etiquetas where persona_id is not null")).rows;
  const vistasDni = new Set<string>();
  const vistasPersona = new Set<string>();
  const personas: ItemPersona[] = [];
  for (const f of p.personal) {
    const porDni = f.dni ? personasDb.find((x) => x.dni === f.dni) : undefined;
    const porNombre = personasDb.filter((x) => norm(x.nombre) === norm(f.nombre));
    if (porNombre.length === 1 && !porDni && f.dni && porNombre[0].dni && porNombre[0].dni !== f.dni) { mal("Personal", f.fila, `Ya hay una persona llamada "${f.nombre}" con otro DNI. Si son personas distintas, cambiá el nombre.`); continue; }
    if (porNombre.length > 1 && !porDni) { mal("Personal", f.fila, `Hay varias personas llamadas "${f.nombre}": poné el DNI.`); continue; }
    const hallada = porDni ?? porNombre[0];
    if (porDni && !porNombre.some((x) => x.id === porDni.id)) { mal("Personal", f.fila, `El DNI es de ${porDni.nombre}, pero el nombre de la planilla es otro: revisá el DNI o el nombre.`); continue; }
    const clave = hallada ? hallada.id : `nuevo:${f.dni ?? norm(f.nombre)}`;
    if ((f.dni && vistasDni.has(f.dni)) || vistasPersona.has(clave) || (!hallada && vistasPersona.has(`nuevo:${norm(f.nombre)}`))) { mal("Personal", f.fila, "Esta persona está repetida en la planilla."); continue; }
    if (f.dni) vistasDni.add(f.dni);
    vistasPersona.add(clave); if (!hallada) vistasPersona.add(`nuevo:${norm(f.nombre)}`);
    if (hallada && !hallada.activa) { mal("Personal", f.fila, "Está inactiva: reactivala desde /editar."); continue; }

    const quiere: Record<string, Valor> = { dni: f.dni, telefono: f.telefono, rol: f.cargo };
    if (!hallada) {
      personas.push({ fila: f.fila, accion: "nuevo", nombre: f.nombre, datos: { nombre: f.nombre, ...Object.fromEntries(Object.entries(quiere).filter(([, v]) => v !== null)) }, etiquetasNuevas: nuevasEtiquetas(f.etiquetas, []), invitar: f.invitar, tieneTelegram: false });
      continue;
    }
    const cambios = Object.fromEntries(Object.entries(quiere).filter(([k, v]) => v !== null && v !== (hallada as unknown as Record<string, Valor>)[k]));
    const etiq = nuevasEtiquetas(f.etiquetas, etiqPersona.filter((e) => e.id === hallada.id).map((e) => e.texto));
    personas.push({ fila: f.fila, accion: Object.keys(cambios).length || etiq.length ? "actualizar" : "igual", id: hallada.id, nombre: hallada.nombre, datos: cambios, etiquetasNuevas: etiq, invitar: f.invitar, tieneTelegram: hallada.telegram_id !== null });
  }

  // ----- equipos -----
  const equiposDb = (await db.query<Existente<{ interno: string; tipo: string; marca: string | null; modelo: string | null; dominio: string | null; anio: number | null; activo: boolean }>>(
    "select id::text id, interno, tipo, marca, modelo, dominio, anio, activo from equipos")).rows;
  const etiqEquipo = (await db.query<{ id: string; texto: string }>("select equipo_id::text id, texto from etiquetas where equipo_id is not null")).rows;
  const vistosEquipo = new Set<string>();
  const equipos: ItemEquipo[] = [];
  for (const f of p.equipos) {
    const k = claveInterno(f.interno);
    if (vistosEquipo.has(k)) { mal("Equipos", f.fila, "Este interno está repetido en la planilla."); continue; }
    vistosEquipo.add(k);
    const hallado = equiposDb.find((x) => claveInterno(x.interno) === k);
    if (hallado && !hallado.activo) { mal("Equipos", f.fila, "Está inactivo: reactivalo desde /editar."); continue; }
    const quiere: Record<string, Valor> = { tipo: f.tipo, marca: f.marca, modelo: f.modelo, dominio: f.dominio, anio: f.anio };
    if (!hallado) {
      equipos.push({ fila: f.fila, accion: "nuevo", interno: f.interno, datos: { interno: f.interno, ...Object.fromEntries(Object.entries(quiere).filter(([, v]) => v !== null)) }, etiquetasNuevas: nuevasEtiquetas(f.etiquetas, []) });
      continue;
    }
    const cambios = Object.fromEntries(Object.entries(quiere).filter(([c, v]) => v !== null && v !== (hallado as unknown as Record<string, Valor>)[c]));
    const etiq = nuevasEtiquetas(f.etiquetas, etiqEquipo.filter((e) => e.id === hallado.id).map((e) => e.texto));
    equipos.push({ fila: f.fila, accion: Object.keys(cambios).length || etiq.length ? "actualizar" : "igual", id: hallado.id, interno: hallado.interno, datos: cambios, etiquetasNuevas: etiq });
  }

  // ----- servicios: el tipo de equipo tiene que existir entre los equipos (o venir en esta misma planilla) -----
  const tipos = new Map<string, string>();
  for (const e of equiposDb.filter((x) => x.activo)) tipos.set(norm(e.tipo), e.tipo);
  for (const e of equipos) if (e.accion === "nuevo") tipos.set(norm(String(e.datos.tipo)), String(e.datos.tipo));
  const serviciosDb = (await db.query<Existente<{ tipo_equipo: string; nombre: string; activo: boolean }>>("select id::text id, tipo_equipo, nombre, activo from tipos_service")).rows;
  const vistosServicio = new Set<string>();
  const servicios: ItemServicio[] = [];
  for (const f of p.servicios) {
    const tipo = tipos.get(norm(f.tipoEquipo));
    if (!tipo) { mal("Servicios", f.fila, `No hay equipos de tipo "${f.tipoEquipo}". Los tipos son: ${[...tipos.values()].sort().join(", ")}.`); servicios.push({ fila: f.fila, accion: "error", tipoEquipo: f.tipoEquipo, nombre: f.servicio }); continue; }
    const k = `${norm(tipo)}|${norm(f.servicio)}`;
    if (vistosServicio.has(k)) { servicios.push({ fila: f.fila, accion: "igual", tipoEquipo: tipo, nombre: f.servicio }); continue; }
    vistosServicio.add(k);
    const hallado = serviciosDb.find((x) => norm(x.tipo_equipo) === norm(tipo) && norm(x.nombre) === norm(f.servicio));
    servicios.push(hallado
      ? { fila: f.fila, accion: hallado.activo ? "igual" : "reactivar", id: hallado.id, tipoEquipo: hallado.tipo_equipo, nombre: hallado.nombre }
      : { fila: f.fila, accion: "nuevo", tipoEquipo: tipo, nombre: f.servicio });
  }

  const todos = [...personas, ...equipos, ...servicios.filter((s) => s.accion !== "error")];
  const cuenta = (a: string) => todos.filter((x) => x.accion === a).length;
  return { personas, equipos, servicios, errores, resumen: { nuevos: cuenta("nuevo"), actualizados: cuenta("actualizar") + cuenta("reactivar"), iguales: cuenta("igual"), errores: errores.length } };
}

const COLUMNAS_PERSONA = ["nombre", "dni", "telefono", "rol"];
const COLUMNAS_EQUIPO = ["interno", "tipo", "marca", "modelo", "dominio", "anio"];

export type Aplicado = { invitar: { nombre: string; telefono: string | null; codigo: string }[] };

/** Aplica el plan en una sola transaccion (todo o nada). Nada se borra ni se quita. Cada fila nueva o cambiada queda en cambios_admin. */
export async function aplicarPlan(db: Db, plan: Plan, quien: string, ahora: Date): Promise<Aplicado> {
  const run = async (tx: Db): Promise<Aplicado> => {
    const invitar: Aplicado["invitar"] = [];
    const etiquetas = async (col: "equipo_id" | "persona_id", id: string, textos: string[]) => {
      for (const t of textos) await tx.query(`insert into etiquetas(${col}, texto) values ($1,$2)`, [id, t]);
    };
    const insertar = async (tabla: string, permitidas: string[], datos: Record<string, Valor>): Promise<string> => {
      const cols = Object.keys(datos).filter((c) => permitidas.includes(c));
      return (await tx.query<{ id: string }>(`insert into ${tabla}(${cols.join(", ")}) values (${cols.map((_, i) => `$${i + 1}`).join(", ")}) returning id::text as id`, cols.map((c) => datos[c]))).rows[0].id;
    };
    const actualizar = async (tabla: string, permitidas: string[], id: string, datos: Record<string, Valor>) => {
      const cols = Object.keys(datos).filter((c) => permitidas.includes(c));
      if (cols.length) await tx.query(`update ${tabla} set ${cols.map((c, i) => `${c} = $${i + 2}`).join(", ")} where id = $1`, [id, ...cols.map((c) => datos[c])]);
    };

    for (const e of plan.equipos) {
      if (e.accion === "igual") continue;
      let id = e.id!;
      if (e.accion === "nuevo") id = await insertar("equipos", COLUMNAS_EQUIPO, e.datos);
      else await actualizar("equipos", COLUMNAS_EQUIPO, id, e.datos);
      await etiquetas("equipo_id", id, e.etiquetasNuevas);
      await registrarCambio(tx, { personaId: quien, tabla: "equipos", registro: id, accion: e.accion === "nuevo" ? "agregar" : "editar", despues: { importacion: true, ...e.datos, etiquetas: e.etiquetasNuevas } });
    }
    for (const s of plan.servicios) {
      if (s.accion === "igual" || s.accion === "error") continue;
      let id = s.id;
      if (s.accion === "nuevo") id = (await tx.query<{ id: string }>("insert into tipos_service(tipo_equipo, nombre) values ($1,$2) returning id::text id", [s.tipoEquipo, s.nombre])).rows[0].id;
      else await tx.query("update tipos_service set activo = true where id = $1", [id]);
      await registrarCambio(tx, { personaId: quien, tabla: "tipos_service", registro: id, accion: s.accion === "nuevo" ? "agregar" : "reactivar", despues: { importacion: true, tipo_equipo: s.tipoEquipo, nombre: s.nombre } });
    }
    for (const p of plan.personas) {
      let id = p.id;
      if (p.accion === "nuevo") id = await insertar("personas", COLUMNAS_PERSONA, p.datos);
      else if (p.accion === "actualizar") await actualizar("personas", COLUMNAS_PERSONA, id!, p.datos);
      if (p.accion !== "igual") {
        await etiquetas("persona_id", id!, p.etiquetasNuevas);
        await registrarCambio(tx, { personaId: quien, tabla: "personas", registro: id, accion: p.accion === "nuevo" ? "agregar" : "editar", despues: { importacion: true, ...p.datos, etiquetas: p.etiquetasNuevas } });
      }
      if (p.invitar && !p.tieneTelegram) {
        const tel = (await tx.query<{ telefono: string | null }>("select telefono from personas where id = $1", [id])).rows[0].telefono;
        invitar.push({ nombre: p.nombre, telefono: tel, codigo: await crearInvitacion(tx, id!, quien, ahora) });
      }
    }
    return { invitar };
  };
  return db.transaccion ? db.transaccion(run) : run(db);
}

const ver = (x: { nuevos: number; actualizados: number; iguales: number }) => `${x.nuevos} nuevo(s), ${x.actualizados} actualizado(s), ${x.iguales} sin cambios`;
const por = (items: { accion: string }[]) => ({
  nuevos: items.filter((i) => i.accion === "nuevo").length,
  actualizados: items.filter((i) => i.accion === "actualizar" || i.accion === "reactivar").length,
  iguales: items.filter((i) => i.accion === "igual").length,
});

/** Texto de la vista previa. Muestra nombres de personas nuevas pero nunca DNI ni telefonos. */
export function textoVistaPrevia(plan: Plan): string {
  const l = [
    "Esto es lo que voy a hacer con la planilla:",
    `• Personal: ${ver(por(plan.personas))}`,
    `• Equipos: ${ver(por(plan.equipos))}`,
    `• Servicios: ${ver(por(plan.servicios.filter((s) => s.accion !== "error")))}`,
    `Total: ${plan.resumen.nuevos} nuevo(s), ${plan.resumen.actualizados} actualizado(s), ${plan.resumen.iguales} sin cambios, ${plan.resumen.errores} con error.`,
  ];
  const nuevas = plan.personas.filter((p) => p.accion === "nuevo").map((p) => p.nombre);
  if (nuevas.length) l.push(`Personas nuevas (quedan sin habilitar si no se las invita): ${nuevas.slice(0, 10).join(", ")}${nuevas.length > 10 ? ` y ${nuevas.length - 10} más` : ""}.`);
  const inv = plan.personas.filter((p) => p.invitar && !p.tieneTelegram).length;
  if (inv) l.push(`Se van a generar ${inv} invitación(es) (Invitar = SI) con un enlace para cada una.`);
  if (plan.errores.length) {
    l.push("", "Estas filas tienen error y NO se importan:", ...plan.errores.slice(0, 10).map((e) => `• ${e.hoja ? `${e.hoja}, fila ${e.fila}: ` : ""}${e.motivo}`));
    if (plan.errores.length > 10) l.push(`… y ${plan.errores.length - 10} más.`);
  }
  l.push("", "Nada se borra ni se quita. ¿Lo aplico?");
  return l.join("\n");
}
