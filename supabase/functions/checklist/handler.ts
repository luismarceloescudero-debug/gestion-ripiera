// Edge Function `checklist`: la UNICA puerta de escritura del check list de equipos.
// Logica con dependencias inyectadas (probada con vitest); index.ts es solo el pegamento con Deno.
// Contrato (lo usa la pagina de checklist/): ver docs/despliegue.md y docs/planes/2026-12-18-checklist-equipos.md.
import type { Db } from "../../../tools/db.ts";
import { consecuencias, esTarde, plantillaDeEquipo, validar, type Hecho, type Lectura, type Punto, type Respuesta } from "../../../core/checklist-equipo.ts";
import type { Avisar } from "./avisador.ts";

export type Deps = {
  db: Db;
  avisar: Avisar;
  /** URL firmada para SUBIR a `checklist-fotos`. */
  urlFirmada: (ruta: string) => Promise<string>;
  /** URL firmada para VER una foto (la usa el aviso). Opcional: sin ella el aviso va sin foto. */
  urlFoto?: (ruta: string) => Promise<string>;
  ahora?: () => Date;
  log?: (...args: unknown[]) => void;
};
export type Salida = { status: number; json: unknown };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const FECHA = /^\d{4}-\d{2}-\d{2}$/;
const rechazo = (status: number, ...errores: string[]): Salida => ({ status, json: { errores } });
const NO_VALIDO = rechazo(401, "enlace no válido");

type Persona = { id: string; nombre: string };

async function personaDeCodigo(db: Db, codigo: unknown): Promise<Persona | undefined> {
  if (typeof codigo !== "string" || codigo.length < 10 || codigo.length > 200) return undefined;
  const r = await db.query<Persona>(
    `select p.id, p.nombre from checklist_enlaces c join personas p on p.id = c.persona_id
     where c.codigo = $1 and c.activo and p.habilitada and p.activa`, [codigo]);
  return r.rows[0];
}

const num = (x: unknown): number | undefined => (x === null || x === undefined || x === "" ? undefined : Number.isFinite(Number(x)) ? Number(x) : NaN);

async function ultimaLectura(db: Db, equipoId: string): Promise<Lectura> {
  const q = (col: string) => db.query<{ v: string }>(
    `select ${col} v from registros_equipo where equipo_id = $1 and tipo = 'lectura' and ${col} is not null order by fecha desc, creada_en desc limit 1`, [equipoId]);
  const [h, k] = await Promise.all([q("horas"), q("km")]);
  const ultima: Lectura = {};
  if (h.rows[0]) ultima.horometro = Number(h.rows[0].v);
  if (k.rows[0]) ultima.km = Number(k.rows[0].v);
  return ultima;
}

async function inicio(db: Db, persona: Persona): Promise<Salida> {
  const equipos = (await db.query<{ id: string; interno: string; dominio: string | null; estado: string }>(
    `select e.id, e.interno, e.dominio,
            coalesce((select n.estado::text from novedades_equipo n where n.equipo_id = e.id and n.cerrada_en is null
                      order by n.abierta_en desc limit 1), 'operativo') as estado
     from equipos e where e.activo and e.baja_en is null order by e.interno`)).rows;
  const ultimas = await Promise.all(equipos.map((e) => ultimaLectura(db, e.id)));
  const puntos = (await db.query<{ tipo: string; punto: string; orden: number; activo: boolean }>(
    "select tipo, punto, orden, activo from checklist_puntos where activo order by tipo, orden")).rows;
  const ultimo = (await db.query<{ equipo_id: string }>(
    "select equipo_id from checklist_hechos where persona_id = $1 order by hora desc, creada_en desc limit 1", [persona.id])).rows[0];
  const json: Record<string, unknown> = {
    persona: { nombre: persona.nombre },
    equipos: equipos.map((e, i) => ({ id: e.id, interno: e.interno, dominio: e.dominio ?? undefined, estado: e.estado, ultima: ultimas[i] })),
    puntos,
  };
  if (ultimo) json.ultimoEquipoId = ultimo.equipo_id;
  return { status: 200, json };
}

/** Arma el Hecho desde lo que mando la pagina, quedandose solo con los campos conocidos. Devuelve errores si la forma no sirve. */
function leerHecho(x: unknown): { hecho?: Hecho; errores: string[] } {
  const o = (x ?? {}) as Record<string, unknown>;
  const errores: string[] = [];
  if (typeof o.id !== "string" || !UUID.test(o.id)) errores.push("El id del check list no es válido");
  if (typeof o.equipoId !== "string" || !UUID.test(o.equipoId)) errores.push("El equipo no es válido");
  if (typeof o.fecha !== "string" || !FECHA.test(o.fecha)) errores.push("La fecha no es válida");
  if (typeof o.hora !== "string" || !Number.isFinite(Date.parse(o.hora))) errores.push("La hora no es válida");
  if (!Array.isArray(o.respuestas)) errores.push("Faltan las respuestas");
  const horometro = num(o.horometro), km = num(o.km);
  if (Number.isNaN(horometro) || (horometro ?? 0) < 0) errores.push("El horómetro no es válido");
  if (Number.isNaN(km) || (km ?? 0) < 0) errores.push("Los km no son válidos");
  if (errores.length) return { errores };
  const respuestas: Respuesta[] = (o.respuestas as Record<string, unknown>[]).map((r) => ({
    punto: String(r?.punto ?? ""),
    estado: (["bien", "falla", "no_aplica"].includes(String(r?.estado)) ? r.estado : "bien") as Respuesta["estado"],
    grave: r?.grave === true,
    ...(typeof r?.nota === "string" && r.nota.trim() ? { nota: r.nota.trim().slice(0, 500) } : {}),
    ...(typeof r?.foto === "string" && r.foto ? { foto: r.foto.slice(0, 300) } : {}),
  }));
  const turno = typeof o.turno === "string" && o.turno.trim() ? o.turno.trim().slice(0, 20) : "dia";
  return {
    errores,
    hecho: {
      id: o.id as string, equipoId: o.equipoId as string, fecha: o.fecha as string, turno, hora: o.hora as string,
      ...(horometro !== undefined ? { horometro } : {}), ...(km !== undefined ? { km } : {}),
      origen: o.origen === "bot" ? "bot" : "web", tarde: false, respuestas,
    },
  };
}

/** El turno de dia arranca a las 6, el de noche a las 18 (hora de Argentina). */
const inicioDelTurno = (fecha: string, turno: string) => `${fecha}T${turno === "noche" ? "18" : "06"}:00:00-03:00`;

async function guardar(deps: Deps, persona: Persona, bruto: unknown): Promise<Salida> {
  const { db } = deps;
  const log = deps.log ?? console.error;
  const { hecho, errores } = leerHecho(bruto);
  if (!hecho) return rechazo(400, ...errores);

  const equipo = (await db.query<{ id: string; interno: string }>(
    "select id, interno from equipos where id = $1 and activo and baja_en is null", [hecho.equipoId])).rows[0];
  if (!equipo) return rechazo(400, "El equipo no está disponible (inexistente, inactivo o dado de baja)");

  const puntos = (await db.query<Punto>("select tipo, punto, orden, activo from checklist_puntos where activo")).rows;
  const v = validar(hecho, plantillaDeEquipo(equipo.interno, puntos), await ultimaLectura(db, equipo.id));
  if (v.errores.length) return rechazo(400, ...v.errores);

  hecho.tarde = esTarde(hecho.hora, inicioDelTurno(hecho.fecha, hecho.turno));
  const cons = consecuencias(hecho, { equipo: equipo.interno, quien: persona.nombre });

  const trabajo = async (tx: Db) => {
    const ins = await tx.query<{ id: string }>(
      `insert into checklist_hechos(id, equipo_id, persona_id, fecha, turno, hora, horometro, km, origen, tarde)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) on conflict (id) do nothing returning id`,
      [hecho.id, equipo.id, persona.id, hecho.fecha, hecho.turno, hecho.hora, hecho.horometro ?? null, hecho.km ?? null, hecho.origen, hecho.tarde]);
    if (ins.rows.length === 0) return { duplicado: true, novedad: false };
    for (const r of hecho.respuestas) {
      await tx.query(
        "insert into checklist_respuestas(hecho_id, punto, estado, grave, nota, foto) values ($1,$2,$3,$4,$5,$6)",
        [hecho.id, r.punto, r.estado, r.grave, r.nota ?? null, r.foto ?? null]);
    }
    if (hecho.horometro !== undefined || hecho.km !== undefined) {
      await tx.query(
        "insert into registros_equipo(equipo_id, fecha, tipo, horas, km, persona_id, nota) values ($1,$2,'lectura',$3,$4,$5,$6)",
        [equipo.id, hecho.fecha, hecho.horometro ?? null, hecho.km ?? null, persona.id, `Check list ${hecho.id}`]);
    }
    let novedad = false;
    if (cons.fueraDeServicio) {
      const hay = await tx.query("select 1 from novedades_equipo where equipo_id = $1 and cerrada_en is null and nota like $2", [equipo.id, `%${hecho.id}%`]);
      if (hay.rows.length === 0) {
        const graves = hecho.respuestas.filter((r) => r.grave).map((r) => r.punto).join(", ");
        await tx.query(
          "insert into novedades_equipo(equipo_id, tipo, estado, nota) values ($1,'rotura','fuera_de_servicio',$2)",
          [equipo.id, `Check list ${hecho.id}: ${graves}`]);
        novedad = true;
      }
    }
    return { duplicado: false, novedad };
  };
  const r = db.transaccion ? await db.transaccion(trabajo) : await trabajo(db);
  if (r.duplicado) return { status: 200, json: { ok: true, duplicado: true, avisos: [] } };

  // El aviso va DESPUES de guardar: si falla, lo guardado queda y solo se anota en el log.
  if (r.novedad && cons.aviso) {
    try {
      let foto: string | undefined;
      const ruta = hecho.respuestas.find((x) => x.grave && x.foto)?.foto;
      if (ruta && deps.urlFoto) foto = await deps.urlFoto(ruta).catch((e) => { log("checklist: no pude firmar la foto del aviso:", String(e)); return undefined; });
      await deps.avisar(cons.aviso, foto);
    } catch (e) {
      log("checklist: el aviso fallo (el check list quedo guardado):", String(e), "hecho", hecho.id);
    }
  }
  return { status: 200, json: { ok: true, duplicado: false, avisos: v.avisos } };
}

async function foto(deps: Deps, o: Record<string, unknown>): Promise<Salida> {
  if (typeof o.hechoId !== "string" || !UUID.test(o.hechoId)) return rechazo(400, "El id del check list no es válido");
  const ruta = `${o.hechoId}/${crypto.randomUUID()}.jpg`;
  return { status: 200, json: { subirA: await deps.urlFirmada(ruta), ruta } };
}

export async function manejar(body: unknown, deps: Deps): Promise<Salida> {
  if (!body || typeof body !== "object" || Array.isArray(body)) return rechazo(400, "Pedido inválido");
  const o = body as Record<string, unknown>;
  if (o.accion !== "inicio" && o.accion !== "guardar" && o.accion !== "foto") return rechazo(400, "Acción desconocida");
  const persona = await personaDeCodigo(deps.db, o.codigo);
  if (!persona) return NO_VALIDO;
  if (o.accion === "inicio") return inicio(deps.db, persona);
  if (o.accion === "guardar") return guardar(deps, persona, o.hecho);
  return foto(deps, o);
}
