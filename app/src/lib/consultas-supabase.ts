import type { SupabaseClient } from "@supabase/supabase-js";
import { horasUnidas } from "../../../core/horas";
import { armarConjuntos, type ConjuntoDb } from "../../../core/conjuntos";
import { combustiblePorEquipo } from "../../../core/grupos";
import {
  aConjunto, armarChat, armarFlota, filtrarEquipos, armarPesadas, armarRequerimientoDia, hoy, traerTodo, type Consultas, type EquipoFila, type EstadoEquipo, type GuiaDb, type ParadaMotivo,
  type MensajeChatDb, type PesadaDb, type Planta, type ProduccionDia, type ProduccionDiaDb, type RecetaDb, type RegistroDb, type RequerimientoDb, type ResumenDia, type RevisarFila,
} from "./consultas";
import { armarChecklistDia, esTablaFaltante, SIN_CHECKLIST, type FilaRespuesta, type FilaVista } from "./checklist-vista";
import type { FilaClimaDia, FilaClimaHora } from "./clima";
import type { TramoDb } from "./rendimiento";
import { esParadaDePlanta, type ConsumoDb, type ParadaDb, type ViajeDb } from "./ripiera";

type Resp<T> = { data: T | null; error: { message: string } | null };
const dato = <T>(r: Resp<T>, vacio: T): T => {
  if (r.error) throw new Error(r.error.message);
  return r.data ?? vacio;
};
/** Una parada con su equipo (equipos(interno, tipo) llega como objeto por la clave foranea equipo_id). */
const PARADA = "motivo, desde, hasta, equipo:equipos(interno, tipo)";
const diaSiguiente = (dia: string) => new Date(new Date(`${dia}T12:00:00Z`).getTime() + 86400000).toISOString().slice(0, 10);

export function consultasSupabase(db: SupabaseClient): Consultas {
  return {
    async registrosDelDia(fecha) {
      const filas = dato<{ tipo: string; cantidad: number | null; servicio: string | null; km: number | null; horas: number | null; equipo: { interno: string } | { interno: string }[] | null }[]>(
        (await db.from("registros_equipo").select("tipo, cantidad, servicio, km, horas, equipo:equipos(interno)").eq("fecha", fecha).order("creada_en")) as never, []);
      return filas.flatMap(({ equipo, ...r }) => { const interno = (Array.isArray(equipo) ? equipo[0] : equipo)?.interno; return interno ? [{ ...r, interno }] : []; });
    },

    async produccionDelDia(fecha) {
      type Mat = { nombre: string } | { nombre: string }[] | null;
      const js = dato<{ planta: { nombre: string } | { nombre: string }[] | null; produccion: { cantidad: number | string; unidad: string; tn: number | string | null; materiales: Mat }[] }[]>(
        (await db.from("jornadas").select("planta:plantas(nombre), produccion(cantidad, unidad, tn, materiales(nombre))").eq("fecha", fecha)) as never, []);
      const uno = <T,>(x: T | T[] | null) => (Array.isArray(x) ? x[0] : x);
      return js.flatMap((j) => j.produccion.map((p) => ({
        planta: uno(j.planta)?.nombre ?? "?", material: uno(p.materiales)?.nombre ?? "?", cantidad: Number(p.cantidad), unidad: p.unidad, tn: p.tn === null ? null : Number(p.tn),
      })));
    },

    async ultimoDia() {
      const f = dato<{ fecha: string }[]>(await db.from("jornadas").select("fecha").order("fecha", { ascending: false }).limit(1), []);
      return f[0]?.fecha ?? null;
    },

    async checklistDelDia(fecha) {
      // La 0022 puede no estar aplicada todavia: tabla o vista inexistente = «sin check list», nunca un error en pantalla.
      const v = (await db.from("checklist_del_dia").select("hecho_id, interno, hora, quien, fallas, graves").eq("fecha", fecha).order("hora")) as Resp<FilaVista[]>;
      if (esTablaFaltante(v.error)) return SIN_CHECKLIST;
      const vista = dato<FilaVista[]>(v, []);
      if (vista.length === 0) return SIN_CHECKLIST;
      const r = (await db.from("checklist_respuestas").select("hecho_id, punto, estado, grave, nota, foto").in("hecho_id", vista.map((x) => x.hecho_id))) as Resp<FilaRespuesta[]>;
      if (esTablaFaltante(r.error)) return SIN_CHECKLIST;
      return armarChecklistDia(vista, dato<FilaRespuesta[]>(r, []));
    },

    async climaDiario(fecha) {
      const f = dato<FilaClimaDia[]>(await db.from("clima_diario").select("fecha,t_max,t_min,lluvia_mm,viento_max_kmh,nublado,horas,fuente").eq("fecha", fecha).limit(1), []);
      return f[0] ?? null;
    },

    async climaHoras(desde, hasta) {
      return dato<FilaClimaHora[]>(await db.from("clima_horas").select("hora,temperatura,lluvia_mm,viento_kmh,simbolo").gte("hora", desde).lt("hora", hasta).order("hora"), []);
    },

    async plantas() {
      return dato<Planta[]>(await db.from("plantas").select("id,nombre").order("nombre"), []);
    },

    async resumenDia(plantaId, fecha) {
      return dato<ResumenDia>(await db.rpc("resumen_diario", { p_planta: plantaId, p_fecha: fecha }), {} as ResumenDia);
    },

    async produccionPorDia(plantaId, desde, hasta) {
      const filas = dato<{ fecha: string; produccion: { tn: number | null }[] }[]>(
        await db.from("jornadas").select("fecha, produccion(tn)").eq("planta_id", plantaId).gte("fecha", desde).lte("fecha", hasta).order("fecha"), []);
      return filas.map((f): ProduccionDia => ({ fecha: f.fecha, tn: f.produccion.reduce((s, p) => s + (p.tn ?? 0), 0) }));
    },

    async paradasPorMotivo(plantaIds, desde, hasta) {
      const filas = dato<{ paradas: ParadaDb[] }[]>((await db.from("jornadas").select(`paradas(${PARADA})`)
        .in("planta_id", plantaIds).gte("fecha", desde).lte("fecha", hasta)) as never, []);
      const porMotivo: Record<string, { desde: number; hasta: number }[]> = {};
      for (const j of filas) for (const p of j.paradas.filter(esParadaDePlanta)) (porMotivo[p.motivo] ??= []).push({ desde: Date.parse(p.desde), hasta: Date.parse(p.hasta) });
      return Object.entries(porMotivo).map(([motivo, iv]): ParadaMotivo => ({ motivo, horas: Math.round(horasUnidas(iv) * 100) / 100 })).sort((a, b) => b.horas - a.horas);
    },

    async detalleDia(plantaIds, fecha) {
      const jornadas = dato<{ planta_id: string; paradas: ParadaDb[]; consumos: ConsumoDb[] }[]>((await db.from("jornadas")
        .select(`planta_id, paradas(${PARADA}), consumos(tipo, cantidad, unidad, equipo:equipos(interno))`).in("planta_id", plantaIds).eq("fecha", fecha)) as never, []);
      // «*» y no una lista: la columna `interno` (migración 0015) puede no estar todavía en la base; sin ella el camión es el origen.
      const viajes = dato<ViajeDb[]>(await db.from("movimientos").select("*").eq("fecha", fecha).eq("unidad", "viajes"), []);
      return { paradas: jornadas.flatMap((j) => j.paradas.map((p) => ({ ...p, plantaId: j.planta_id }))), consumos: jornadas.flatMap((j) => j.consumos), viajes };
    },

    async viajesPorDia(desde, hasta) {
      return dato<{ fecha: string; destino: string; cantidad: number | string | null }[]>(
        await db.from("movimientos").select("fecha, destino, cantidad").eq("unidad", "viajes").gte("fecha", desde).lte("fecha", hasta), []);
    },

    async equipos(filtro) {
      type Novedad = { estado: EstadoEquipo; cerrada_en: string | null; abierta_en: string; nota: string | null };
      type Fila = Omit<EquipoFila, "estado"> & { activo: boolean; baja_en: string | null; novedades_equipo: Novedad[] };
      // Los de baja se ven solo si tienen fecha de baja; los inactivos viejos (sin fecha) no, como antes.
      const filas = dato<Fila[]>(await db.from("equipos")
        .select("id, interno, tipo, marca, modelo, dominio, ubicacion, ejes, capacidad, activo, baja_en, novedades_equipo(estado, cerrada_en, abierta_en, nota)")
        .or("activo.eq.true,baja_en.not.is.null").order("interno"), []);
      const todas = filas.map(({ novedades_equipo, activo, baja_en, ...e }): EquipoFila => {
        const abierta = novedades_equipo.find((n) => n.cerrada_en === null);
        if (!activo) return { ...e, estado: "baja", estadoDesde: baja_en, nota: null };
        return { ...e, estado: abierta?.estado ?? "operativo", estadoDesde: abierta?.abierta_en.slice(0, 10) ?? null, nota: abierta?.nota ?? null };
      });
      return filtrarEquipos(todas, filtro);
    },

    async conjuntos() {
      const equipos = await this.equipos();
      const vigentes = dato<ConjuntoDb[]>(await db.from("conjuntos").select("tractor_id, acoplado_id, chofer, desde").is("hasta", null), []);
      return armarConjuntos(equipos.map(aConjunto), vigentes);
    },

    async combustible() {
      const desde = new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10);
      const regs = dato<RegistroDb[]>((await db.from("registros_equipo").select("equipo_id, fecha, tipo, cantidad, creada_en").eq("tipo", "combustible").gte("fecha", desde).limit(1000)) as never, []);
      return combustiblePorEquipo(regs, hoy());
    },

    async pesadas(dia) {
      const pesadas = dato<PesadaDb[]>(
        await db.from("pesadas").select("numero, producto, patente, chofer, neto_kg, apertura")
          .gte("apertura", `${dia}T00:00:00-03:00`).lt("apertura", `${diaSiguiente(dia)}T00:00:00-03:00`).order("apertura"), []);
      const guias = dato<GuiaDb[]>(await db.from("guias").select("patente, ejes, fecha"), []);
      return armarPesadas(pesadas, guias);
    },

    async flota() {
      const equipos = dato<{ id: string; interno: string; tipo: string }[]>(await db.from("equipos").select("id, interno, tipo").eq("activo", true), []);
      // Todas las cargas, de a 1000 (el tope de Supabase por pedido): si se cortara, el ultimo km o service de un equipo podria faltar.
      const registros = await traerTodo(async (desde, hasta) => dato<RegistroDb[]>((await db.from("registros_equipo").select("equipo_id, fecha, tipo, cantidad, servicio, km, horas, creada_en")
        .order("fecha", { ascending: false }).order("creada_en", { ascending: false }).range(desde, hasta)) as never, []));
      return armarFlota(equipos, registros, hoy());
    },

    async requerimiento(fecha) {
      const reqs = dato<RequerimientoDb[]>(
        await db.from("requerimientos").select("planta_hormigon, concepto, material, viajes, m3_hormigon, creada_en").eq("fecha_objetivo", fecha).order("creada_en"), []);
      const recetas = dato<RecetaDb[]>(await db.from("recetas_hormigon").select("material, m3_por_m3").eq("activo", true).order("material"), []);
      type Mat = { nombre: string } | { nombre: string }[] | null;
      const jornadas = dato<{ produccion: { cantidad: number | string; unidad: string; materiales: Mat }[] }[]>(
        (await db.from("jornadas").select("produccion(cantidad, unidad, materiales(nombre))").eq("fecha", fecha)) as never, []);
      const produccion = jornadas.flatMap((j) => j.produccion.map((p): ProduccionDiaDb => ({
        material: (Array.isArray(p.materiales) ? p.materiales[0]?.nombre : p.materiales?.nombre) ?? "", cantidad: p.cantidad, unidad: p.unidad })));
      return armarRequerimientoDia(reqs, recetas, produccion);
    },

    async rendimiento(fecha) {
      type Fila = TramoDb & { planta: { id: string; nombre: string } | null };
      const tramos = dato<Fila[]>((await db.from("tramos").select("fecha, desde, hasta, estado, lugar, equipo:equipos(interno, tipo), planta:plantas(id, nombre)")
        .eq("fecha", fecha).order("desde")) as never, []);
      const viajes = dato<{ interno: string | null; cantidad: number | string | null }[]>(await db.from("movimientos").select("interno, cantidad").eq("fecha", fecha).eq("unidad", "viajes"), []);
      const jornadas = dato<{ produccion: { cantidad: number | string; unidad: string }[] }[]>((await db.from("jornadas").select("produccion(cantidad, unidad)").eq("fecha", fecha)) as never, []);
      const paladas = jornadas.flatMap((j) => j.produccion).filter((p) => p.unidad === "paladas").reduce((a, p) => a + Number(p.cantidad), 0);
      const tn: Record<string, number> = {};
      for (const p of new Map(tramos.flatMap((t) => (t.planta ? [[t.planta.id, t.planta.nombre] as const] : []))))
        tn[p[1]] = Number(dato<ResumenDia>(await db.rpc("resumen_diario", { p_planta: p[0], p_fecha: fecha }), {} as ResumenDia).tn_producidas ?? 0);
      // Horas trabajando de cada equipo por dia, hasta el dia elegido (para el horometro estimado).
      const previos = await traerTodo(async (desde, hasta) => dato<{ fecha: string; desde: string; hasta: string; equipo: { interno: string } | null }[]>((await db.from("tramos")
        .select("fecha, desde, hasta, equipo:equipos(interno)").eq("estado", "trabajando").not("equipo_id", "is", null).lte("fecha", fecha).order("id").range(desde, hasta)) as never, []));
      const suma = new Map<string, number>();
      for (const t of previos) if (t.equipo) { const k = `${t.equipo.interno}|${t.fecha}`; suma.set(k, (suma.get(k) ?? 0) + (Date.parse(t.hasta) - Date.parse(t.desde)) / 3600e3); }
      const lecturas = dato<{ fecha: string; horas: number | string; equipo: { interno: string } | null }[]>((await db.from("registros_equipo")
        .select("fecha, horas, equipo:equipos(interno)").eq("tipo", "lectura").not("horas", "is", null).lte("fecha", fecha)) as never, []);
      return {
        tramos, viajes, paladas, tn,
        historia: [...suma].map(([k, horas]) => ({ interno: k.split("|")[0], fecha: k.split("|")[1], horas })),
        lecturas: lecturas.flatMap((l) => (l.equipo ? [{ interno: l.equipo.interno, fecha: l.fecha, horas: Number(l.horas) }] : [])),
      };
    },

    async chat() {
      // Solo se pide texto, fecha e id de la persona; los nombres no se leen (la tabla personas no es legible desde la app).
      const mensajes = await traerTodo(async (desde, hasta) => dato<MensajeChatDb[]>((await db.from("mensajes_originales").select("texto, recibido_en, persona_id").eq("estado", "importado")
        .order("recibido_en").order("id").range(desde, hasta)) as never, []));
      const internos = dato<{ interno: string }[]>(await db.from("equipos").select("interno"), []).map((e) => e.interno);
      return armarChat(mensajes, internos);
    },

    async aRevisar() {
      return dato<RevisarFila[]>(
        await db.from("mensajes_originales").select("id, texto, recibido_en, confianza").eq("estado", "a_revisar").order("recibido_en", { ascending: false }).limit(100), []);
    },
  };
}
