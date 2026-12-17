import type { Db } from "../../../tools/db.ts";
import {
  BOTON_AGREGAR, BOTON_MENU, SALIR_EDITAR, SECCIONES_BOTONES, botonesLista, esVacio, parsearCambios, menuLista, menuPrincipal, parsearAnio, parsearConversion, parsearDni, parsearTelefono, ultimos3,
} from "../../../core/editar.ts";
import { NAV, type Pregunta } from "../../../core/flota.ts";
import { parsearM3PorM3 } from "../../../core/requerimiento.ts";
import { buscarPersona, registrarCambio } from "./admin.ts";

// ---------- /editar: la conversacion paso a paso (el estado se guarda en sesiones_bot) ----------
// Los nombres de tabla y columna salen SOLO de SECCIONES (nada que escriba la persona se interpola en SQL); los valores van parametrizados.

type Valor = string | number | null;
type Validado = { ok: true; v: Valor } | { ok: false; msg: string };
type Campo = {
  k: string; label: string; req?: boolean;
  validar: (db: Db, texto: string) => Promise<Validado>;
  mostrar?: (v: Valor) => string;
};
type SeccionId = "servicios" | "personal" | "equipos" | "recetas" | "productos";
type Seccion = {
  id: SeccionId; titulo: string; tabla: string; campos: Campo[]; activo: string; orden: string;
  etiqueta: (f: Fila) => string; tambienHabilitada?: boolean;
};
type Fila = { id: string; activo: boolean } & Record<string, Valor | boolean>;

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
const texto = (max: number, req: boolean, mayus = false) => async (_db: Db, t: string): Promise<Validado> => {
  const v = t.trim();
  if (!v && req) return { ok: false, msg: "Tiene que tener algún texto." };
  if (v.length > max) return { ok: false, msg: `Es muy largo (máximo ${max} caracteres).` };
  return { ok: true, v: v ? (mayus ? v.toUpperCase() : v) : null };
};
const ultimos4 = (v: Valor) => (v === null ? "—" : `…${String(v).replace(/\D/g, "").slice(-4)}`);

const tipoDeEquipo = async (db: Db, t: string): Promise<Validado> => {
  const tipos = (await db.query<{ tipo: string }>("select distinct tipo from equipos order by tipo")).rows.map((r) => r.tipo);
  const hallado = tipos.find((x) => norm(x) === norm(t));
  return hallado ? { ok: true, v: hallado } : { ok: false, msg: `No conozco ese tipo de equipo. Los tipos son: ${tipos.join(", ")}.` };
};

const conversion = (label: string) => async (_db: Db, t: string): Promise<Validado> => {
  const n = parsearConversion(t);
  return n ? { ok: true, v: n } : { ok: false, msg: `${label}: escribí un número mayor que 0 y hasta 10 (por ejemplo 1,55).` };
};
const SECCIONES: Record<SeccionId, Seccion> = {
  servicios: {
    id: "servicios", titulo: "Servicios", tabla: "tipos_service", activo: "activo", orden: "tipo_equipo, nombre",
    campos: [
      { k: "tipo_equipo", label: "Tipo de equipo", req: true, validar: tipoDeEquipo },
      { k: "nombre", label: "Nombre", req: true, validar: texto(60, true) },
    ],
    etiqueta: (f) => `${f.tipo_equipo}: ${f.nombre}`,
  },
  personal: {
    id: "personal", titulo: "Choferes y personal", tabla: "personas", activo: "activa", orden: "nombre", tambienHabilitada: true,
    campos: [
      { k: "nombre", label: "Nombre", req: true, validar: texto(80, true) },
      {
        k: "dni", label: "DNI", mostrar: (v) => (v === null ? "—" : ultimos3(String(v))),
        validar: async (_db, t) => { const d = parsearDni(t); return d ? { ok: true, v: d } : { ok: false, msg: "El DNI tiene que tener entre 7 y 9 números." }; },
      },
      {
        k: "telefono", label: "Teléfono", mostrar: ultimos4,
        validar: async (_db, t) => { const d = parsearTelefono(t); return d ? { ok: true, v: d } : { ok: false, msg: "El teléfono tiene que tener al menos 6 números (con +, espacios o guiones si querés)." }; },
      },
      { k: "rol", label: "Cargo", validar: texto(60, false) },
    ],
    etiqueta: (f) => `${f.nombre}${f.dni ? ` (${ultimos3(String(f.dni))})` : ""}`,
  },
  equipos: {
    id: "equipos", titulo: "Equipos", tabla: "equipos", activo: "activo", orden: "tipo, interno",
    campos: [
      { k: "interno", label: "Interno", req: true, validar: texto(20, true, true) },
      { k: "tipo", label: "Tipo", req: true, validar: texto(60, true, true) },
      { k: "marca", label: "Marca", validar: texto(40, false) },
      { k: "modelo", label: "Modelo", validar: texto(40, false) },
      { k: "dominio", label: "Dominio", validar: texto(15, false, true) },
      {
        k: "anio", label: "Año",
        validar: async (_db, t) => { const a = parsearAnio(t); return a ? { ok: true, v: a } : { ok: false, msg: "El año tiene que ser un número de 4 cifras entre 1950 y 2100." }; },
      },
    ],
    etiqueta: (f) => `${f.interno} · ${f.tipo}`,
  },
  // Cuantos m3 de cada material lleva 1 m3 de hormigon: con esto el bot pasa "300 m3 de hormigon" a viajes de 20 m3. Nace vacia, no se inventa.
  recetas: {
    id: "recetas", titulo: "Recetas de hormigón", tabla: "recetas_hormigon", activo: "activo", orden: "material",
    campos: [
      { k: "material", label: "Material", req: true, validar: texto(60, true) },
      {
        k: "m3_por_m3", label: "m3 por m3 de hormigón", req: true,
        validar: async (_db, t) => { const n = parsearM3PorM3(t); return n ? { ok: true, v: n } : { ok: false, msg: "Escribí un número mayor que 0 y hasta 5 (por ejemplo 0,45): cuántos m3 de ese material lleva cada m3 de hormigón." }; },
      },
    ],
    etiqueta: (f) => `${f.material}: ${f.m3_por_m3} m3 por m3`,
  },
  // Los materiales que produce y despacha la ripiera. Quitar = dar de baja (nunca se borra: tienen produccion y despachos).
  productos: {
    id: "productos", titulo: "Productos", tabla: "materiales", activo: "activo", orden: "nombre",
    campos: [
      {
        k: "nombre", label: "Nombre", req: true,
        validar: async (db, t) => {
          const v = t.trim().replace(/\s+/g, " ").toLowerCase();
          if (!v) return { ok: false, msg: "Tiene que tener algún texto." };
          if (v.length > 60) return { ok: false, msg: "Es muy largo (máximo 60 caracteres)." };
          const hay = (await db.query<{ nombre: string }>("select nombre from materiales")).rows.some((r) => norm(r.nombre) === norm(v));
          return hay ? { ok: false, msg: "Ya existe un producto con ese nombre (sin mirar tildes ni mayúsculas)." } : { ok: true, v };
        },
      },
      { k: "tn_por_m3", label: "Toneladas por m3", mostrar: (v) => (v === null ? "1,55 (la de siempre)" : String(v)), validar: conversion("Toneladas por m3") },
      { k: "m3_por_palada", label: "m3 por palada", mostrar: (v) => (v === null ? "2 (la de siempre)" : String(v)), validar: conversion("m3 por palada") },
    ],
    etiqueta: (f) => String(f.nombre),
  },
};
const SECCION_POR_BOTON: Record<string, SeccionId | "etiquetas"> = {
  [SECCIONES_BOTONES.servicios]: "servicios", [SECCIONES_BOTONES.personal]: "personal", [SECCIONES_BOTONES.equipos]: "equipos", [SECCIONES_BOTONES.etiquetas]: "etiquetas", [SECCIONES_BOTONES.recetas]: "recetas", [SECCIONES_BOTONES.productos]: "productos",
};

export type Accion =
  | { tipo: "editar"; seccion: SeccionId; id: string; campo: string; antes: Valor; despues: Valor }
  | { tipo: "editar_varios"; seccion: SeccionId; id: string; cambios: { campo: string; antes: Valor; despues: Valor }[] }
  | { tipo: "agregar"; seccion: SeccionId; datos: Record<string, Valor> }
  | { tipo: "quitar" | "reactivar"; seccion: SeccionId; id: string }
  | { tipo: "etiq_agregar"; destino: "equipo" | "persona"; destinoId: string; destinoNombre: string; texto: string; grupo: string | null }
  | { tipo: "etiq_quitar"; id: string; descripcion: string };

type Sec = SeccionId | "etiquetas";
export type EstadoEditar =
  | { paso: "menu" }
  | { paso: "lista"; seccion: Sec; pagina: number }
  | { paso: "item"; seccion: Sec; id: string }
  | { paso: "campo"; seccion: SeccionId; id: string }
  | { paso: "valor"; seccion: SeccionId; id: string; campo: string }
  | { paso: "nuevo"; seccion: SeccionId; indice: number; datos: Record<string, Valor> }
  | { paso: "etiq_nueva"; indice: number; destino?: "equipo" | "persona"; destinoId?: string; destinoNombre?: string; texto?: string }
  | { paso: "confirmar"; accion: Accion; volverA: Sec };
export type SalidaEditar = { estado: EstadoEditar; pregunta: Pregunta; salir?: boolean };

const EDITAR = "✏ Editar dato";
const QUITAR = "🗑 Quitar";
const REACTIVAR = "♻ Reactivar";
const QUITAR_ETIQUETA = "🗑 Quitar etiqueta";
const VOLVER_LISTA = "↩ Volver a la lista";
const VACIO = "Dejar vacío";
const SI_CORREGIR: string[][] = [["SÍ", "CORREGIR"]];
const NO_ENTENDI = "No entendí esa opción. ";
const conAviso = (aviso: string, p: Pregunta): Pregunta => ({ ...p, texto: `${aviso}\n${p.texto}` });

export async function abrirEditar(_db: Db): Promise<SalidaEditar> {
  return { estado: { paso: "menu" }, pregunta: menuPrincipal() };
}

// ---------- lectura ----------

async function filas(db: Db, s: Seccion): Promise<Fila[]> {
  const r = await db.query<Fila>(`select id::text as id, ${s.campos.map((c) => c.k).join(", ")}, ${s.activo} as activo from ${s.tabla} order by ${s.orden}`);
  return r.rows;
}
type FilaEtiqueta = { id: string; destino: string; texto: string; grupo: string | null };
async function etiquetas(db: Db): Promise<FilaEtiqueta[]> {
  return (await db.query<FilaEtiqueta>(
    `select t.id::text as id, coalesce(e.interno, p.nombre) as destino, t.texto, t.grupo
       from etiquetas t left join equipos e on e.id = t.equipo_id left join personas p on p.id = t.persona_id
      order by destino, t.texto, t.id`)).rows;
}
const textoEtiqueta = (f: FilaEtiqueta) => `${f.destino}: ${f.texto}${f.grupo ? ` [${f.grupo}]` : ""}`;

async function pantallaLista(db: Db, seccion: Sec, pagina: number, aviso?: string): Promise<SalidaEditar> {
  const m = seccion === "etiquetas"
    ? menuLista("Etiquetas", (await etiquetas(db)).map((f) => ({ texto: textoEtiqueta(f) })), pagina, true)
    : await (async () => { const s = SECCIONES[seccion]; return menuLista(s.titulo, (await filas(db, s)).map((f) => ({ texto: s.etiqueta(f), inactivo: !f.activo })), pagina, true); })();
  return { estado: { paso: "lista", seccion, pagina: m.pagina }, pregunta: aviso ? conAviso(aviso, m) : m };
}

const mostrar = (c: Campo, v: Valor) => (c.mostrar ? c.mostrar(v) : v === null || v === "" ? "—" : String(v));

async function pantallaItem(db: Db, seccion: Sec, id: string, aviso?: string): Promise<SalidaEditar> {
  if (seccion === "etiquetas") {
    const f = (await etiquetas(db)).find((x) => x.id === id);
    if (!f) return pantallaLista(db, seccion, 0, "Esa etiqueta ya no existe.");
    return { estado: { paso: "item", seccion, id }, pregunta: { texto: `${aviso ? aviso + "\n" : ""}Etiqueta: ${textoEtiqueta(f)}`, botones: [[QUITAR_ETIQUETA], [VOLVER_LISTA]] } };
  }
  const s = SECCIONES[seccion];
  const f = (await filas(db, s)).find((x) => x.id === id);
  if (!f) return pantallaLista(db, seccion, 0, "Eso ya no existe.");
  const lineas = [s.etiqueta(f), ...s.campos.map((c) => `${c.label}: ${mostrar(c, f[c.k] as Valor)}`), `Estado: ${f.activo ? "activo" : "inactivo"}`];
  return { estado: { paso: "item", seccion, id }, pregunta: { texto: `${aviso ? aviso + "\n" : ""}${lineas.join("\n")}`, botones: [[EDITAR], [f.activo ? QUITAR : REACTIVAR], [VOLVER_LISTA]] } };
}

const preguntaCampo = (c: Campo): Pregunta => ({
  texto: `${c.label}: escribilo${c.req ? "." : " o tocá Dejar vacío."}`,
  botones: c.req ? [[BOTON_MENU]] : [[VACIO], [BOTON_MENU]],
});

const preguntaDatos = (s: Seccion, aviso?: string): Pregunta => ({
  texto: `${aviso ? aviso + "\n" : ""}¿Qué querés cambiar? Podés tocar un dato, o escribir varios en un solo mensaje, uno por línea:\n${s.campos.slice(0, 2).map((c) => `${c.label}: …`).join("\n")}\n(Datos: ${s.campos.map((c) => c.label).join(", ")}. Para dejar uno vacío escribí -)`,
  botones: [...s.campos.map((c) => [c.label]), [VOLVER_LISTA]],
});

// ---------- guardado ----------

const esDuplicado = (e: unknown) => /duplicate key|unique/i.test(e instanceof Error ? e.message : String(e));

async function aplicar(db: Db, a: Accion, personaId: string): Promise<string> {
  switch (a.tipo) {
    case "editar": {
      const s = SECCIONES[a.seccion];
      const c = s.campos.find((x) => x.k === a.campo)!;
      await db.query(`update ${s.tabla} set ${c.k} = $2 where id = $1`, [a.id, a.despues]);
      await registrarCambio(db, { personaId, tabla: s.tabla, registro: a.id, accion: "editar", antes: { [c.k]: a.antes }, despues: { [c.k]: a.despues } });
      return `Listo: ${c.label} actualizado.`;
    }
    case "editar_varios": {
      const s = SECCIONES[a.seccion];
      const hacer = async (tx: Db) => {
        const cols = a.cambios.map((c) => s.campos.find((x) => x.k === c.campo)!.k);
        await tx.query(`update ${s.tabla} set ${cols.map((k, i) => `${k} = $${i + 2}`).join(", ")} where id = $1`, [a.id, ...a.cambios.map((c) => c.despues)]);
        await registrarCambio(tx, {
          personaId, tabla: s.tabla, registro: a.id, accion: "editar",
          antes: Object.fromEntries(a.cambios.map((c) => [c.campo, c.antes])), despues: Object.fromEntries(a.cambios.map((c) => [c.campo, c.despues])),
        });
      };
      if (db.transaccion) await db.transaccion(hacer); else await hacer(db);
      return `Listo: ${a.cambios.length} datos actualizados.`;
    }
    case "agregar": {
      const s = SECCIONES[a.seccion];
      const cols = s.campos.map((c) => c.k).filter((k) => a.datos[k] !== null && a.datos[k] !== undefined);
      const r = await db.query<{ id: string }>(
        `insert into ${s.tabla}(${cols.join(", ")}) values (${cols.map((_, i) => `$${i + 1}`).join(", ")}) returning id::text as id`, cols.map((k) => a.datos[k]));
      await registrarCambio(db, { personaId, tabla: s.tabla, registro: r.rows[0].id, accion: "agregar", despues: a.datos });
      return "Listo: agregado.";
    }
    case "quitar":
    case "reactivar": {
      const s = SECCIONES[a.seccion];
      const activo = a.tipo === "reactivar";
      // Personas: quitar tambien las deshabilita, pero reactivar NO las habilita de nuevo por su cuenta: vuelve a como estaban antes de quitarlas.
      let antes: Record<string, boolean> = { activo: !activo };
      let despues: Record<string, boolean> = { activo };
      if (s.tambienHabilitada) {
        let habilitada = false;
        if (activo) {
          const prev = (await db.query<{ h: string | null }>("select antes->>'habilitada' as h from cambios_admin where tabla = $1 and registro = $2 and accion = 'quitar' order by creada_en desc, ctid desc limit 1", [s.tabla, a.id])).rows[0]?.h;
          habilitada = prev === "true";
        } else {
          antes = { ...antes, habilitada: (await db.query<{ h: boolean }>(`select habilitada as h from ${s.tabla} where id = $1`, [a.id])).rows[0]?.h ?? false };
        }
        despues = { ...despues, habilitada };
        await db.query(`update ${s.tabla} set ${s.activo} = $2, habilitada = $3 where id = $1`, [a.id, activo, habilitada]);
      } else {
        await db.query(`update ${s.tabla} set ${s.activo} = $2 where id = $1`, [a.id, activo]);
      }
      await registrarCambio(db, { personaId, tabla: s.tabla, registro: a.id, accion: a.tipo, antes, despues });
      return activo ? "Listo: reactivado." : "Listo: quedó inactivo (no se borró nada).";
    }
    case "etiq_agregar": {
      const col = a.destino === "equipo" ? "equipo_id" : "persona_id";
      const r = await db.query<{ id: string }>(`insert into etiquetas(${col}, texto, grupo) values ($1,$2,$3) returning id::text as id`, [a.destinoId, a.texto, a.grupo]);
      await registrarCambio(db, { personaId, tabla: "etiquetas", registro: r.rows[0].id, accion: "agregar", despues: { destino: a.destinoNombre, texto: a.texto, grupo: a.grupo } });
      return "Listo: etiqueta agregada.";
    }
    case "etiq_quitar": {
      await db.query("delete from etiquetas where id = $1", [a.id]);
      await registrarCambio(db, { personaId, tabla: "etiquetas", registro: a.id, accion: "quitar", antes: { etiqueta: a.descripcion } });
      return "Listo: etiqueta quitada.";
    }
  }
}

function resumenAccion(a: Accion, sec: Sec): string {
  switch (a.tipo) {
    case "editar": { const c = SECCIONES[a.seccion].campos.find((x) => x.k === a.campo)!; return `Cambio de ${c.label}:\n${mostrar(c, a.antes)} → ${mostrar(c, a.despues)}`; }
    case "editar_varios": {
      const s = SECCIONES[a.seccion];
      return `Cambios (${a.cambios.length}):\n${a.cambios.map((x) => { const c = s.campos.find((y) => y.k === x.campo)!; return `${c.label}: ${mostrar(c, x.antes)} → ${mostrar(c, x.despues)}`; }).join("\n")}`;
    }
    case "agregar": { const s = SECCIONES[a.seccion]; return `Agregar a ${s.titulo}:\n${s.campos.map((c) => `${c.label}: ${mostrar(c, a.datos[c.k] ?? null)}`).join("\n")}`; }
    case "quitar": return "Quitar: queda inactivo y no aparece más en listas ni menús (no se borra; se puede reactivar).";
    case "reactivar": return "Reactivar: vuelve a aparecer.";
    case "etiq_agregar": return `Poner la etiqueta "${a.texto}"${a.grupo ? ` (grupo ${a.grupo})` : ""} a ${a.destinoNombre}.`;
    case "etiq_quitar": return `Quitar la etiqueta ${a.descripcion}. Esto sí la borra.`;
  }
  void sec;
}

/** A quien edita, al dueño y al ultimo administrador no se los puede quitar: nadie se quedaria sin acceso. */
async function motivoNoQuitar(db: Db, id: string, ctx: { personaId: string; adminChatId?: number }): Promise<string | null> {
  if (id === ctx.personaId) return "No se puede quitar a quien está editando (vos mismo).";
  const f = (await db.query<{ tid: string | null; es_admin: boolean }>("select telegram_id::text as tid, es_admin from personas where id = $1", [id])).rows[0];
  if (!f) return null;
  if (ctx.adminChatId !== undefined && f.tid === String(ctx.adminChatId)) return "No se puede quitar al dueño del bot.";
  if (f.es_admin && ctx.adminChatId === undefined) {
    const n = (await db.query<{ n: number }>("select count(*)::int n from personas where es_admin and activa")).rows[0].n;
    if (n <= 1) return "No se puede quitar al último administrador.";
  }
  return null;
}

// ---------- un paso ----------

export async function pasoEditar(db: Db, estado: EstadoEditar, entrada: string, ctx: { personaId: string; adminChatId?: number }): Promise<SalidaEditar> {
  const t = entrada.trim();
  if (t === SALIR_EDITAR) return { estado: { paso: "menu" }, pregunta: { texto: "Listo, salí de /editar.", botones: [] }, salir: true };
  if (t === BOTON_MENU) return abrirEditar(db);

  switch (estado.paso) {
    case "menu": {
      const sec = SECCION_POR_BOTON[t];
      if (!sec) return { estado, pregunta: conAviso(NO_ENTENDI + "Tocá una opción.", menuPrincipal()) };
      return pantallaLista(db, sec, 0);
    }
    case "lista": {
      if (t === NAV.SIGUIENTE) return pantallaLista(db, estado.seccion, estado.pagina + 1);
      if (t === NAV.ANTERIOR) return pantallaLista(db, estado.seccion, estado.pagina - 1);
      if (t === BOTON_AGREGAR) {
        if (estado.seccion === "etiquetas") return { estado: { paso: "etiq_nueva", indice: 0 }, pregunta: { texto: "¿A qué le ponés la etiqueta?", botones: [["Equipo", "Persona"], [BOTON_MENU]] } };
        const c = SECCIONES[estado.seccion].campos[0];
        return { estado: { paso: "nuevo", seccion: estado.seccion, indice: 0, datos: {} }, pregunta: preguntaCampo(c) };
      }
      const items = estado.seccion === "etiquetas"
        ? (await etiquetas(db)).map((f) => ({ id: f.id, texto: textoEtiqueta(f) }))
        : await (async () => { const s = SECCIONES[estado.seccion as SeccionId]; return (await filas(db, s)).map((f) => ({ id: f.id, texto: s.etiqueta(f), inactivo: !f.activo })); })();
      const i = botonesLista(items).indexOf(t);
      if (i < 0) return pantallaLista(db, estado.seccion, estado.pagina, NO_ENTENDI + "Tocá uno de la lista.");
      return pantallaItem(db, estado.seccion, items[i].id);
    }
    case "item": {
      if (t === VOLVER_LISTA) return pantallaLista(db, estado.seccion, 0);
      if (estado.seccion === "etiquetas") {
        if (t !== QUITAR_ETIQUETA) return pantallaItem(db, estado.seccion, estado.id, NO_ENTENDI + "Tocá un botón.");
        const f = (await etiquetas(db)).find((x) => x.id === estado.id);
        if (!f) return pantallaLista(db, "etiquetas", 0, "Esa etiqueta ya no existe.");
        const accion: Accion = { tipo: "etiq_quitar", id: f.id, descripcion: textoEtiqueta(f) };
        return { estado: { paso: "confirmar", accion, volverA: "etiquetas" }, pregunta: { texto: `${resumenAccion(accion, "etiquetas")}\n¿Está bien?`, botones: SI_CORREGIR } };
      }
      const s = SECCIONES[estado.seccion];
      if (t === EDITAR) return { estado: { paso: "campo", seccion: estado.seccion, id: estado.id }, pregunta: preguntaDatos(s) };
      if (t === QUITAR && estado.seccion === "personal") {
        const motivo = await motivoNoQuitar(db, estado.id, ctx);
        if (motivo) return pantallaItem(db, estado.seccion, estado.id, motivo);
      }
      if (t === QUITAR || t === REACTIVAR) {
        const accion: Accion = { tipo: t === QUITAR ? "quitar" : "reactivar", seccion: estado.seccion, id: estado.id };
        return { estado: { paso: "confirmar", accion, volverA: estado.seccion }, pregunta: { texto: `${resumenAccion(accion, estado.seccion)}\n¿Está bien?`, botones: SI_CORREGIR } };
      }
      return pantallaItem(db, estado.seccion, estado.id, NO_ENTENDI + "Tocá un botón.");
    }
    case "campo": {
      if (t === VOLVER_LISTA) return pantallaLista(db, estado.seccion, 0);
      const s = SECCIONES[estado.seccion];
      const c = s.campos.find((x) => x.label === t);
      if (!c) return cambiosVarios(db, estado, s, t);
      return { estado: { paso: "valor", seccion: estado.seccion, id: estado.id, campo: c.k }, pregunta: preguntaCampo(c) };
    }
    case "valor": {
      const s = SECCIONES[estado.seccion];
      const c = s.campos.find((x) => x.k === estado.campo)!;
      const r: Validado = t === VACIO && !c.req ? { ok: true, v: null } : await c.validar(db, t);
      if (!r.ok) return { estado, pregunta: { texto: r.msg, botones: c.req ? [[BOTON_MENU]] : [[VACIO], [BOTON_MENU]] } };
      const f = (await filas(db, s)).find((x) => x.id === estado.id);
      if (!f) return pantallaLista(db, estado.seccion, 0, "Eso ya no existe.");
      const accion: Accion = { tipo: "editar", seccion: estado.seccion, id: estado.id, campo: c.k, antes: f[c.k] as Valor, despues: r.v };
      return { estado: { paso: "confirmar", accion, volverA: estado.seccion }, pregunta: { texto: `${resumenAccion(accion, estado.seccion)}\n¿Está bien?`, botones: SI_CORREGIR } };
    }
    case "nuevo": {
      const s = SECCIONES[estado.seccion];
      const c = s.campos[estado.indice];
      const r: Validado = t === VACIO && !c.req ? { ok: true, v: null } : await c.validar(db, t);
      if (!r.ok) return { estado, pregunta: { texto: r.msg, botones: c.req ? [[BOTON_MENU]] : [[VACIO], [BOTON_MENU]] } };
      const datos = { ...estado.datos, [c.k]: r.v };
      const sig = estado.indice + 1;
      if (sig < s.campos.length) return { estado: { paso: "nuevo", seccion: estado.seccion, indice: sig, datos }, pregunta: preguntaCampo(s.campos[sig]) };
      const accion: Accion = { tipo: "agregar", seccion: estado.seccion, datos };
      return { estado: { paso: "confirmar", accion, volverA: estado.seccion }, pregunta: { texto: `${resumenAccion(accion, estado.seccion)}\n¿Está bien?`, botones: SI_CORREGIR } };
    }
    case "etiq_nueva": return pasoEtiquetaNueva(db, estado, t);
    case "confirmar": {
      const r = norm(t);
      if (r === "corregir") return pantallaLista(db, estado.volverA, 0, "Dale, no guardé nada.");
      if (r !== "si") return { estado, pregunta: { texto: "Tocá SÍ para guardar o CORREGIR para descartar.", botones: SI_CORREGIR } };
      try {
        const msg = await aplicar(db, estado.accion, ctx.personaId);
        return pantallaLista(db, estado.volverA, 0, msg);
      } catch (e) {
        if (esDuplicado(e)) return pantallaLista(db, estado.volverA, 0, "Ya existe otro con ese valor, no guardé nada.");
        throw e;
      }
    }
  }
}

/** Varios datos en un mensaje: valida cada uno, junta los errores y, si todo esta bien, pide UNA sola confirmacion. */
async function cambiosVarios(db: Db, estado: Extract<EstadoEditar, { paso: "campo" }>, s: Seccion, t: string): Promise<SalidaEditar> {
  const { pares, errores } = parsearCambios(t, s.campos);
  const nuevos: { campo: string; despues: Valor }[] = [];
  for (const p of pares) {
    const c = s.campos.find((x) => x.k === p.k)!;
    if (!p.texto) { errores.push(`${c.label}: falta el valor (para dejarlo vacío escribí -).`); continue; }
    if (esVacio(p.texto) && c.req) { errores.push(`${c.label}: es obligatorio, no se puede dejar vacío.`); continue; }
    const r: Validado = esVacio(p.texto) ? { ok: true, v: null } : await c.validar(db, p.texto);
    if (r.ok) nuevos.push({ campo: c.k, despues: r.v }); else errores.push(`${c.label}: ${r.msg}`);
  }
  if (errores.length) return { estado, pregunta: preguntaDatos(s, `No guardé nada. Hay ${errores.length === 1 ? "un error" : errores.length + " errores"}:\n- ${errores.join("\n- ")}\nEscribilo de nuevo completo.`) };
  const f = (await filas(db, s)).find((x) => x.id === estado.id);
  if (!f) return pantallaLista(db, estado.seccion, 0, "Eso ya no existe.");
  const cambios = nuevos.filter((n) => (f[n.campo] ?? null) !== n.despues).map((n) => ({ ...n, antes: (f[n.campo] ?? null) as Valor }));
  if (!cambios.length) return { estado, pregunta: preguntaDatos(s, "Eso no cambia nada: ya está así.") };
  const accion: Accion = { tipo: "editar_varios", seccion: estado.seccion, id: estado.id, cambios };
  return { estado: { paso: "confirmar", accion, volverA: estado.seccion }, pregunta: { texto: `${resumenAccion(accion, estado.seccion)}\n¿Está bien?`, botones: SI_CORREGIR } };
}

async function pasoEtiquetaNueva(db: Db, e: Extract<EstadoEditar, { paso: "etiq_nueva" }>, t: string): Promise<SalidaEditar> {
  switch (e.indice) {
    case 0: {
      const d = norm(t) === "equipo" ? "equipo" : norm(t) === "persona" ? "persona" : null;
      if (!d) return { estado: e, pregunta: { texto: NO_ENTENDI + "¿A qué le ponés la etiqueta?", botones: [["Equipo", "Persona"], [BOTON_MENU]] } };
      return { estado: { paso: "etiq_nueva", indice: 1, destino: d }, pregunta: { texto: d === "equipo" ? "Escribí el interno del equipo (por ejemplo TR-18)." : "Escribí el nombre o el DNI de la persona.", botones: [[BOTON_MENU]] } };
    }
    case 1: {
      if (e.destino === "equipo") {
        const clave = t.toUpperCase().replace(/[\s-]/g, "");
        const eq = (await db.query<{ id: string; interno: string }>("select id::text as id, interno from equipos where upper(replace(replace(interno, '-', ''), ' ', '')) = $1", [clave])).rows[0];
        if (!eq) return { estado: e, pregunta: { texto: `No encontré el equipo "${t}". Escribí el interno como figura en la lista.`, botones: [[BOTON_MENU]] } };
        return { estado: { ...e, indice: 2, destinoId: eq.id, destinoNombre: eq.interno }, pregunta: { texto: "Escribí el texto de la etiqueta (por ejemplo CONJUNTO HABITUAL).", botones: [[BOTON_MENU]] } };
      }
      const ps = await buscarPersona(db, t);
      if (ps.length === 0) return { estado: e, pregunta: { texto: `No encontré a nadie con "${t}".`, botones: [[BOTON_MENU]] } };
      if (ps.length > 1) return { estado: e, pregunta: { texto: `Hay varias personas: ${ps.map((p) => p.nombre).join(", ")}. Escribí el DNI.`, botones: [[BOTON_MENU]] } };
      return { estado: { ...e, indice: 2, destinoId: ps[0].id, destinoNombre: ps[0].nombre }, pregunta: { texto: "Escribí el texto de la etiqueta (por ejemplo CHOFER).", botones: [[BOTON_MENU]] } };
    }
    case 2: {
      if (!t || t.length > 120) return { estado: e, pregunta: { texto: "La etiqueta tiene que tener un texto de hasta 120 caracteres.", botones: [[BOTON_MENU]] } };
      return { estado: { ...e, indice: 3, texto: t }, pregunta: { texto: "Grupo (opcional): sirve para unir piezas de un conjunto, por ejemplo TR18+BA15.", botones: [[VACIO], [BOTON_MENU]] } };
    }
    default: {
      const grupo = t === VACIO ? null : t.slice(0, 60);
      const accion: Accion = { tipo: "etiq_agregar", destino: e.destino!, destinoId: e.destinoId!, destinoNombre: e.destinoNombre!, texto: e.texto!, grupo };
      return { estado: { paso: "confirmar", accion, volverA: "etiquetas" }, pregunta: { texto: `${resumenAccion(accion, "etiquetas")}\n¿Está bien?`, botones: SI_CORREGIR } };
    }
  }
}
