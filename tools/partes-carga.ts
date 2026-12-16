// Carga en la base las filas que propone el reconocedor de partes (partes.ts), en la planta que elige el dueño.
// Todo o nada (una transaccion) y sin duplicar: lo que ya estaba se cuenta y se saltea. Con `simular` solo cuenta.
import type { Db } from "./db";
import type { Fila, Propuesta } from "./partes";

type Tabla = Fila["tabla"];
export type ResultadoCarga = { nuevas: Record<Tabla, number>; yaEstaban: Record<Tabla, number>; avisos: string[] };

const TABLAS: Tabla[] = ["jornadas", "stock_diario", "produccion", "despachos", "paradas", "consumos", "movimientos", "tramos"];
/** Tablas que cuelgan de la jornada: si la jornada ya tiene filas de una, esa tabla no se toca ese dia. */
const DE_JORNADA = ["produccion", "despachos", "paradas", "consumos"] as const;
const HORAS_POR_DEFECTO = 12;

const norm = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
const corta = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
const cero = () => Object.fromEntries(TABLAS.map((t) => [t, 0])) as Record<Tabla, number>;

/** Hora de Mendoza del dia `fecha` como instante; `hasta` pasa al dia siguiente si no es posterior a `desde`. */
function intervalo(fecha: string, desde: string, hasta: string): [string, string] {
  const d = new Date(`${fecha}T${desde}:00-03:00`);
  let h = new Date(`${fecha}T${hasta}:00-03:00`);
  if (h <= d) h = new Date(h.getTime() + 24 * 3600e3);
  return [d.toISOString(), h.toISOString()];
}

/**
 * `plantas`: una o varias. Con varias (las dos Dibacco), produccion y despachos se reparten en partes iguales, salvo que el
 * parte diga de cual es (entonces va entero a esa); jornada, paradas y stock van a todas; los consumos (gasoil del generador,
 * agua del regador) a la primera, una sola vez. Los viajes de camion no tienen planta: van una vez.
 */
export async function cargarPartes(db: Db, p: Propuesta, plantas: string | string[], op: { simular?: boolean } = {}): Promise<ResultadoCarga> {
  const nombres = Array.isArray(plantas) ? plantas : [plantas];
  const correr = async (tx: Db): Promise<ResultadoCarga> => {
    const escribir = !op.simular;
    const r: ResultadoCarga = { nuevas: cero(), yaEstaban: cero(), avisos: [] };
    const enBase = (await tx.query<{ id: string; nombre: string }>("select id, nombre from plantas")).rows;
    const elegidas = nombres.map((n) => {
      const x = enBase.find((b) => norm(b.nombre) === norm(n));
      if (!x) throw new Error(`Planta desconocida: ${n}. Tiene que ser una de las cargadas en la base.`);
      return x;
    });
    const mats = (await tx.query<{ id: string; nombre: string }>("select id, nombre from materiales")).rows;
    const material = (f: Fila & { material: string }) => {
      const id = mats.find((m) => norm(m.nombre) === norm(f.material))?.id;
      if (!id) r.avisos.push(`${corta(f.fecha)} ${f.tabla}: el material «${f.material}» no está en la base: no se carga`);
      return id;
    };
    /** Parte de la cantidad que le toca a una planta: entera si el parte la nombra, 0 si nombra otra, si no partes iguales. */
    const parte = (f: { planta?: string }, nombre: string) => {
      const duena = f.planta && elegidas.find((e) => norm(e.nombre).includes(norm(f.planta!)));
      return duena ? (duena.nombre === nombre ? 1 : 0) : 1 / elegidas.length;
    };

    for (const fecha of [...new Set(p.filas.map((f) => f.fecha))].sort()) {
      const del = <T extends Tabla>(t: T) => p.filas.filter((f): f is Extract<Fila, { tabla: T }> => f.fecha === fecha && f.tabla === t);
      const horas = del("jornadas").at(-1)?.horas;

      for (const [i, planta] of elegidas.entries()) {
        const principal = i === 0;
        // Lo que le toca a esta planta ese dia, por tabla de la jornada.
        const suyas = {
          produccion: del("produccion").filter((f) => parte(f, planta.nombre) > 0),
          despachos: del("despachos").filter((f) => parte(f, planta.nombre) > 0),
          paradas: del("paradas"),
          consumos: principal ? del("consumos") : [],
        };
        // Jornada: se crea si hace falta (horas del parte de horario, o 12); la que ya existe no se cambia.
        const necesita = horas !== undefined || DE_JORNADA.some((t) => suyas[t].length > 0);
        let jornadaId = (await tx.query<{ id: string }>("select id from jornadas where planta_id = $1 and fecha = $2 and turno = 'dia'", [planta.id, fecha])).rows[0]?.id;
        const existia = Boolean(jornadaId);
        if (necesita && existia) r.yaEstaban.jornadas++;
        if (necesita && !existia) {
          r.nuevas.jornadas++;
          if (escribir) jornadaId = (await tx.query<{ id: string }>(
            "insert into jornadas(planta_id, fecha, turno, horas_jornada) values ($1, $2, 'dia', $3) returning id", [planta.id, fecha, horas ?? HORAS_POR_DEFECTO])).rows[0].id;
        }

        for (const t of DE_JORNADA) {
          const filas = suyas[t];
          if (!filas.length) continue;
          const previas = existia ? (await tx.query<{ n: number }>(`select count(*)::int as n from ${t} where jornada_id = $1`, [jornadaId])).rows[0].n : 0;
          if (previas > 0) {
            r.yaEstaban[t] += filas.length;
            r.avisos.push(`${corta(fecha)} ${t} (${planta.nombre}): la jornada ya tenía ${previas} fila(s): no se carga de nuevo`);
            continue;
          }
          for (const f of filas) {
            let sql: string;
            let valores: unknown[];
            if (f.tabla === "produccion" || f.tabla === "despachos") {
              const mid = material(f);
              if (!mid) continue;
              const k = parte(f, planta.nombre);
              [sql, valores] = f.tabla === "produccion"
                ? ["insert into produccion(jornada_id, material_id, cantidad, unidad) values ($1, $2, $3, 'paladas')", [mid, f.cantidad * k]]
                : ["insert into despachos(jornada_id, material_id, bateas) values ($1, $2, $3)", [mid, f.bateas * k]];
            } else if (f.tabla === "paradas") {
              sql = "insert into paradas(jornada_id, desde, hasta, motivo, nota) values ($1, $2, $3, $4, $5)";
              valores = [...intervalo(fecha, f.desde, f.hasta), f.motivo, f.nota];
            } else {
              // El agua del regador queda con su camion (interno); si el interno no esta en la base, sin camion y con aviso.
              const equipo = f.interno ? (await tx.query<{ id: string }>("select id from equipos where interno = $1", [f.interno])).rows[0]?.id : undefined;
              if (f.interno && !equipo) r.avisos.push(`${corta(fecha)} consumos: el interno ${f.interno} no está en la base: se carga sin camión`);
              sql = "insert into consumos(jornada_id, tipo, cantidad, unidad, nota, equipo_id) values ($1, $2, $3, $4, $5, $6)";
              valores = [f.tipo, f.cantidad, f.unidad, f.nota, equipo ?? null];
            }
            r.nuevas[t]++;
            if (escribir) await tx.query(sql, [jornadaId, ...valores]);
          }
        }

        // Stock: la foto del patio, la misma en cada planta; uno por planta, dia y material (la base lo exige).
        for (const f of del("stock_diario")) {
          const mid = material(f);
          if (!mid) continue;
          const ya = (await tx.query("select 1 from stock_diario where planta_id = $1 and fecha = $2 and material_id = $3", [planta.id, fecha, mid])).rows.length > 0;
          if (ya) { r.yaEstaban.stock_diario++; continue; }
          r.nuevas.stock_diario++;
          if (escribir) await tx.query("insert into stock_diario(planta_id, fecha, material_id, m3) values ($1, $2, $3, $4)", [planta.id, fecha, mid, f.m3]);
        }
      }

      // Tramos horarios: los de la planta van a cada planta elegida; los de un equipo, una vez. Si ese dia la planta o el
      // equipo ya tiene tramos, no se toca (se cuentan como ya cargados).
      const tramos = del("tramos");
      const grupos: { col: "planta_id" | "equipo_id"; id: string; filas: typeof tramos }[] = [];
      if (tramos.some((f) => !f.equipo)) for (const pl of elegidas) grupos.push({ col: "planta_id", id: pl.id, filas: tramos.filter((f) => !f.equipo) });
      for (const interno of new Set(tramos.flatMap((f) => (f.equipo ? [f.equipo] : [])))) {
        const id = (await tx.query<{ id: string }>("select id from equipos where interno = $1", [interno])).rows[0]?.id;
        if (!id) { r.avisos.push(`${corta(fecha)} tramos: el interno ${interno} no está en la base: no se carga`); continue; }
        grupos.push({ col: "equipo_id", id, filas: tramos.filter((f) => f.equipo === interno) });
      }
      for (const g of grupos) {
        const ya = (await tx.query(`select 1 from tramos where ${g.col} = $1 and fecha = $2`, [g.id, fecha])).rows.length > 0;
        if (ya) { r.yaEstaban.tramos += g.filas.length; continue; }
        r.nuevas.tramos += g.filas.length;
        if (escribir) for (const f of g.filas) await tx.query(
          `insert into tramos(fecha, ${g.col}, desde, hasta, estado, lugar, nota) values ($1, $2, $3, $4, $5, $6, $7)`,
          [fecha, g.id, ...intervalo(fecha, f.desde, f.hasta), f.estado, f.lugar ?? null, f.nota]);
      }

      // Viajes de cada camion: uno por dia, camion y destino.
      for (const f of del("movimientos")) {
        // El chat dice el camion y el destino, no de donde cargo: origen «sin dato» (dueño, 16/12: Pozo es origen).
        const ya = (await tx.query("select 1 from movimientos where fecha = $1 and interno = $2 and destino = $3 and unidad = 'viajes'", [fecha, f.interno, f.destino])).rows.length > 0;
        if (ya) { r.yaEstaban.movimientos++; continue; }
        r.nuevas.movimientos++;
        if (escribir) await tx.query(
          "insert into movimientos(fecha, interno, origen, destino, cantidad, unidad, nota) values ($1, $2, 'sin dato', $3, $4, 'viajes', 'parte del chat')", [fecha, f.interno, f.destino, f.cantidad]);
      }
    }
    return r;
  };
  return !op.simular && db.transaccion ? db.transaccion(correr) : correr(db);
}

/** Resumen para la consola: cuantas filas nuevas y cuantas ya estaban, por tabla, y los avisos. */
export function formatearCarga(r: ResultadoCarga, simular: boolean): string {
  const lista = (x: Record<Tabla, number>) => TABLAS.filter((t) => x[t]).map((t) => `${t} ${x[t]}`).join(", ") || "ninguna";
  const total = Object.values(r.nuevas).reduce((a, n) => a + n, 0);
  return [
    `${simular ? "Se cargarían" : "Cargadas"}: ${total} filas nuevas (${lista(r.nuevas)}).`,
    `Ya estaban (no se tocan): ${lista(r.yaEstaban)}.`,
    ...(r.avisos.length ? ["", "Avisos de la carga:", ...r.avisos.map((a) => `  - ${a}`)] : []),
  ].join("\n");
}
