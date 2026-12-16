import type { SupabaseClient } from "@supabase/supabase-js";
import { horasUnidas } from "../../../core/horas";
import {
  armarChat, armarFlota, armarPesadas, armarRequerimientoDia, hoy, traerTodo, type Consultas, type EquipoFila, type EstadoEquipo, type GuiaDb, type ParadaMotivo,
  type MensajeChatDb, type PesadaDb, type Planta, type ProduccionDia, type ProduccionDiaDb, type RecetaDb, type RegistroDb, type RequerimientoDb, type ResumenDia, type RevisarFila,
} from "./consultas";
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
        .select(`planta_id, paradas(${PARADA}), consumos(tipo, cantidad, unidad)`).in("planta_id", plantaIds).eq("fecha", fecha)) as never, []);
      // «*» y no una lista: la columna `interno` (migración 0015) puede no estar todavía en la base; sin ella el camión es el origen.
      const viajes = dato<ViajeDb[]>(await db.from("movimientos").select("*").eq("fecha", fecha).eq("unidad", "viajes"), []);
      return { paradas: jornadas.flatMap((j) => j.paradas.map((p) => ({ ...p, plantaId: j.planta_id }))), consumos: jornadas.flatMap((j) => j.consumos), viajes };
    },

    async viajesPorDia(desde, hasta) {
      return dato<{ fecha: string; destino: string; cantidad: number | string | null }[]>(
        await db.from("movimientos").select("fecha, destino, cantidad").eq("unidad", "viajes").gte("fecha", desde).lte("fecha", hasta), []);
    },

    async equipos(filtro) {
      type Fila = Omit<EquipoFila, "estado"> & { novedades_equipo: { estado: EstadoEquipo; cerrada_en: string | null }[] };
      let q = db.from("equipos").select("id, interno, tipo, marca, modelo, dominio, ubicacion, novedades_equipo(estado, cerrada_en)").eq("activo", true).order("interno");
      if (filtro?.ubicacion) q = q.eq("ubicacion", filtro.ubicacion);
      const filas = dato<Fila[]>(await q, []);
      const todas = filas.map(({ novedades_equipo, ...e }): EquipoFila => ({ ...e, estado: novedades_equipo.find((n) => n.cerrada_en === null)?.estado ?? "operativo" }));
      return filtro?.soloConProblemas ? todas.filter((e) => e.estado !== "operativo") : todas;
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
