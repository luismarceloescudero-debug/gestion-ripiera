import type { Db } from "../../../tools/db.ts";
import {
  ACCIONES, BOTONES_CONOCIDOS, NAV, VOLVER, avisoLectura, describirRegistro, formatoNumero, internoDeBoton, menuEquipo, menuEquipos, menuTipos, parsearNumero, tipoDeBoton,
  type Pregunta,
} from "../../../core/flota.ts";
import {
  datosEquipo, equiposDelTipo, existeEquipo, guardarRegistro, guardarRotura, resumenPorTipo, tiposServiceDe, type EstadoRotura,
} from "./flota.ts";

// ---------- /flota: la conversacion paso a paso (el estado se guarda en sesiones_bot) ----------

export type EstadoFlota =
  | { paso: "tipos" }
  | { paso: "equipos"; tipo: string; pagina: number }
  | { paso: "equipo"; equipoId: string }
  | { paso: "litros" | "aceite" | "service" | "service_nombre" | "rotura_estado" | "km"; equipoId: string }
  | { paso: "horas"; equipoId: string; km?: number }
  | { paso: "rotura_nota"; equipoId: string; estado: EstadoRotura };

export type Salida = { estado: EstadoFlota; pregunta: Pregunta };
type Ctx = { personaId: string; fecha: string };

const OMITIR = "Omitir";
const ESTADOS: Record<string, EstadoRotura> = { "Fuera de servicio": "fuera_de_servicio", "En reparación": "en_reparacion", "Operativo": "operativo" };
const NO_ENTENDI = "No entendí esa opción. ";
const SOLO_VOLVER: string[][] = [[VOLVER]];
const conAviso = (aviso: string, p: Pregunta): Pregunta => ({ ...p, texto: `${aviso}\n${p.texto}` });
const dePares = (xs: string[]): string[][] => Array.from({ length: Math.ceil(xs.length / 2) }, (_, i) => xs.slice(i * 2, i * 2 + 2));

export async function abrirFlota(db: Db, fecha: string): Promise<Salida> {
  return { estado: { paso: "tipos" }, pregunta: menuTipos(await resumenPorTipo(db, fecha)) };
}

async function pantallaEquipos(db: Db, tipo: string, pagina: number, fecha: string, aviso?: string): Promise<Salida> {
  const m = menuEquipos(tipo, await equiposDelTipo(db, tipo, fecha), pagina);
  return { estado: { paso: "equipos", tipo, pagina: m.pagina }, pregunta: aviso ? conAviso(aviso, m) : m };
}

async function pantallaEquipo(db: Db, equipoId: string, fecha: string, aviso?: string): Promise<Salida> {
  const d = await datosEquipo(db, equipoId, fecha);
  if (!d) {
    const t = await abrirFlota(db, fecha);
    return { ...t, pregunta: conAviso("Ese equipo ya no existe.", t.pregunta) };
  }
  const m = menuEquipo(d, d.hoy, d.ultima);
  return { estado: { paso: "equipo", equipoId }, pregunta: aviso ? conAviso(aviso, m) : m };
}

const pedirNumero = (estado: EstadoFlota, texto: string): Salida => ({ estado, pregunta: { texto, botones: SOLO_VOLVER } });
const NUMERO_MAL = "No entendí el número. Escribilo así: 120 o 12,5.";

/** Un paso de la conversacion: `texto` es lo que tocó o escribió la persona. */
export async function pasoFlota(db: Db, estado: EstadoFlota, texto: string, ctx: Ctx): Promise<Salida> {
  const t = texto.trim();
  const { fecha, personaId } = ctx;
  if (t === VOLVER) return abrirFlota(db, fecha);
  // El equipo puede haberse borrado mientras la sesion seguia abierta.
  if ("equipoId" in estado && !(await existeEquipo(db, estado.equipoId))) {
    const ini = await abrirFlota(db, fecha);
    return { ...ini, pregunta: conAviso("Ese equipo ya no existe.", ini.pregunta) };
  }

  switch (estado.paso) {
    case "tipos": {
      const tipos = await resumenPorTipo(db, fecha);
      const tipo = tipoDeBoton(t);
      if (!tipo || !tipos.some((x) => x.tipo === tipo)) return { estado, pregunta: conAviso(NO_ENTENDI + "Tocá un tipo de la lista.", menuTipos(tipos)) };
      return pantallaEquipos(db, tipo, 0, fecha);
    }
    case "equipos": {
      if (t === NAV.SIGUIENTE) return pantallaEquipos(db, estado.tipo, estado.pagina + 1, fecha);
      if (t === NAV.ANTERIOR) return pantallaEquipos(db, estado.tipo, estado.pagina - 1, fecha);
      const eq = (await equiposDelTipo(db, estado.tipo, fecha)).find((e) => e.interno === internoDeBoton(t));
      if (!eq) return pantallaEquipos(db, estado.tipo, estado.pagina, fecha, NO_ENTENDI + "Tocá un equipo de la lista.");
      return pantallaEquipo(db, eq.id, fecha);
    }
    case "equipo": return elegirAccion(db, estado.equipoId, t, fecha, personaId);

    case "litros":
    case "aceite": {
      const n = parsearNumero(t);
      if (n === null) return pedirNumero(estado, NUMERO_MAL);
      const tipo = estado.paso === "litros" ? "combustible" : "aceite";
      await guardarRegistro(db, { equipoId: estado.equipoId, fecha, tipo, cantidad: n, unidad: "litros", personaId });
      return pantallaEquipo(db, estado.equipoId, fecha, `Guardé: ${describirRegistro({ tipo, cantidad: n })}`);
    }
    case "km": {
      let km: number | undefined;
      if (t !== OMITIR) {
        const n = parsearNumero(t);
        if (n === null) return { estado, pregunta: { texto: NUMERO_MAL + " O tocá Omitir.", botones: [[OMITIR], [VOLVER]] } };
        km = n;
      }
      const d = await datosEquipo(db, estado.equipoId, fecha);
      if (!d) return pantallaEquipo(db, estado.equipoId, fecha);
      const prev = d.ultima.horas !== null ? ` (última lectura: ${formatoNumero(d.ultima.horas)} h)` : "";
      return { estado: { paso: "horas", equipoId: estado.equipoId, km }, pregunta: { texto: `¿Cuántas horas de motor tiene ${d.interno}?${prev} Escribí el número o tocá Omitir.`, botones: [[OMITIR], [VOLVER]] } };
    }
    case "horas": {
      let horas: number | undefined;
      if (t !== OMITIR) {
        const n = parsearNumero(t);
        if (n === null) return { estado, pregunta: { texto: NUMERO_MAL + " O tocá Omitir.", botones: [[OMITIR], [VOLVER]] } };
        horas = n;
      }
      if (estado.km === undefined && horas === undefined) return pantallaEquipo(db, estado.equipoId, fecha, "No cargaste nada.");
      const d = await datosEquipo(db, estado.equipoId, fecha);
      const avisos = [
        estado.km !== undefined ? avisoLectura(estado.km, d?.ultima.km ?? null, "km") : null,
        horas !== undefined ? avisoLectura(horas, d?.ultima.horas ?? null, "horas") : null,
      ].filter((x): x is string => x !== null);
      await guardarRegistro(db, { equipoId: estado.equipoId, fecha, tipo: "lectura", km: estado.km, horas, personaId });
      return pantallaEquipo(db, estado.equipoId, fecha, [`Guardé: ${describirRegistro({ tipo: "lectura", km: estado.km, horas })}`, ...avisos].join("\n"));
    }
    case "service": {
      const d = await datosEquipo(db, estado.equipoId, fecha);
      if (!d) return pantallaEquipo(db, estado.equipoId, fecha);
      const nombres = await tiposServiceDe(db, d.tipo);
      if (!nombres.includes(t)) return { estado, pregunta: { texto: NO_ENTENDI + `¿Qué service le hiciste a ${d.interno}?`, botones: [...dePares(nombres), [VOLVER]] } };
      await guardarRegistro(db, { equipoId: estado.equipoId, fecha, tipo: "service", servicio: t, personaId });
      return pantallaEquipo(db, estado.equipoId, fecha, `Guardé: ${describirRegistro({ tipo: "service", servicio: t })}`);
    }
    case "service_nombre": {
      if (BOTONES_CONOCIDOS.includes(t)) return pedirNumero(estado, "Eso es un botón. Escribí el nombre del service con tus palabras.");
      const nombre = t.slice(0, 80);
      await guardarRegistro(db, { equipoId: estado.equipoId, fecha, tipo: "service", servicio: nombre, personaId });
      return pantallaEquipo(db, estado.equipoId, fecha, `Guardé: ${describirRegistro({ tipo: "service", servicio: nombre })}`);
    }
    case "rotura_estado": {
      const e = ESTADOS[t];
      if (!e) return { estado, pregunta: { texto: NO_ENTENDI + "¿Cómo quedó el equipo?", botones: [["Fuera de servicio", "En reparación"], ["Operativo"], [VOLVER]] } };
      return { estado: { paso: "rotura_nota", equipoId: estado.equipoId, estado: e }, pregunta: { texto: "Escribí qué pasó o tocá Omitir.", botones: [[OMITIR], [VOLVER]] } };
    }
    case "rotura_nota": {
      if (t !== OMITIR && BOTONES_CONOCIDOS.includes(t)) return { estado, pregunta: { texto: "Eso es un botón. Escribí qué pasó con tus palabras o tocá Omitir.", botones: [[OMITIR], [VOLVER]] } };
      const nota = t === OMITIR ? undefined : t.slice(0, 200);
      await guardarRotura(db, { equipoId: estado.equipoId, fecha, estado: estado.estado, nota, personaId });
      return pantallaEquipo(db, estado.equipoId, fecha, `Guardé: ${describirRegistro({ tipo: "rotura", nota })}`);
    }
  }
}

async function elegirAccion(db: Db, equipoId: string, t: string, fecha: string, personaId: string): Promise<Salida> {
  const d = await datosEquipo(db, equipoId, fecha);
  if (!d) return pantallaEquipo(db, equipoId, fecha);
  switch (t) {
    case ACCIONES.combustible: return pedirNumero({ paso: "litros", equipoId }, `¿Cuántos litros de combustible le cargaste a ${d.interno}?`);
    case ACCIONES.aceite: return pedirNumero({ paso: "aceite", equipoId }, `¿Cuántos litros de aceite le pusiste a ${d.interno}?`);
    case ACCIONES.lectura: {
      const prev = d.ultima.km !== null ? ` (última lectura: ${formatoNumero(d.ultima.km)} km)` : "";
      return { estado: { paso: "km", equipoId }, pregunta: { texto: `¿Cuántos km tiene ${d.interno}?${prev} Escribí el número o tocá Omitir.`, botones: [[OMITIR], [VOLVER]] } };
    }
    case ACCIONES.rotura: return { estado: { paso: "rotura_estado", equipoId }, pregunta: { texto: `¿Cómo quedó ${d.interno}?`, botones: [["Fuera de servicio", "En reparación"], ["Operativo"], [VOLVER]] } };
    case ACCIONES.service: {
      const nombres = await tiposServiceDe(db, d.tipo);
      if (nombres.length === 0) return pedirNumero({ paso: "service_nombre", equipoId }, `¿Qué service le hiciste a ${d.interno}? Escribilo.`);
      if (nombres.length === 1) {
        await guardarRegistro(db, { equipoId, fecha, tipo: "service", servicio: nombres[0], personaId });
        return pantallaEquipo(db, equipoId, fecha, `Guardé: ${describirRegistro({ tipo: "service", servicio: nombres[0] })}`);
      }
      return { estado: { paso: "service", equipoId }, pregunta: { texto: `¿Qué service le hiciste a ${d.interno}?`, botones: [...dePares(nombres), [VOLVER]] } };
    }
    default: return pantallaEquipo(db, equipoId, fecha, NO_ENTENDI + "Tocá un botón.");
  }
}
