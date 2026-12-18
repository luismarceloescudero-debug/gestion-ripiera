import { StyleSheet, Text, View } from 'react-native';

import { useIr } from '@/components/detalle-tarjeta';
import { Orbita } from '@/components/orbita';
import { useTono } from '@/components/tarjeta';
import { Fuentes } from '@/constants/theme';
import { useCarga } from '@/hooks/use-carga';
import { useChecklistDia } from '@/hooks/use-checklist';
import { arranquesSinTramo, fallasParaAtender, textoChecklist, ultimoDe, type ChecklistDia } from '@/lib/checklist-vista';
import { formatearHoras, formatearLitros, formatearM3, formatearTn, formatearViajes, nombreMotivo, numero } from '@/lib/formato';
import { armarRendimiento } from '@/lib/rendimiento';
import type { VistaDia } from '@/lib/ripiera';
import { ICONOS, satelites, tituloDe, type Nodo as NodoMapa } from '@/lib/mapa';
import { consultas } from '@/lib/supabase';
import { produccionDeMaterial, quienEstabaA, registrosDeEquipo, resumenDeEquipo, rutaDeDestino, tramosPorEquipo } from '@/lib/tarjetas';

// Cada texto subrayado se puede tocar: abre un nivel más adentro (equipo, planta, destino, hora, material) hasta el último dato.

type Datos = { r: VistaDia; fecha: string };
const hhmm = (iso: string) => new Date(iso).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'America/Argentina/Mendoza' });

function Titulo({ children }: { children: string }) {
  const c = useTono();
  return <Text accessibilityRole="header" style={[s.seccion, { color: c.titulo }]}>{children}</Text>;
}
function Fila({ children, fuerte }: { children: React.ReactNode; fuerte?: boolean }) {
  const c = useTono();
  return <Text style={[s.fila, { color: fuerte ? c.texto : c.suave }]}>{children}</Text>;
}
function Vacio({ children }: { children: string }) {
  const c = useTono();
  return <Text style={[s.fila, { color: c.suave, fontStyle: 'italic' }]}>{children}</Text>;
}
/** Texto subrayado que abre `nodo` un nivel más adentro. */
function Enlace({ titulo, nodo, children }: { titulo: string; nodo: React.ReactNode; children?: React.ReactNode }) {
  const c = useTono();
  const ir = useIr();
  return (
    <Text accessibilityRole="link" accessibilityLabel={`Ver ${titulo}`} onPress={() => ir?.(titulo, nodo)} suppressHighlighting
      style={[s.fila, s.enlace, { color: c.texto }]}>{children ?? titulo}</Text>
  );
}
function useTramos(fecha: string) {
  return useCarga(() => consultas.rendimiento(fecha), [fecha]);
}

// ── enlaces según qué es ──────────────────────────────────────────────────────

const QuienEs = ({ quien, esPlanta, d }: { quien: string; esPlanta: boolean; d: Datos }) =>
  esPlanta ? <Enlace titulo={quien} nodo={<Nodo n={{ k: 'planta', q: quien }} {...d} />} /> : <Enlace titulo={quien} nodo={<Nodo n={{ k: 'equipo', q: quien }} {...d} />} />;
const Destino = ({ destino, d }: { destino: string; d: Datos }) => <Enlace titulo={`Hacia ${destino}`} nodo={<Nodo n={{ k: 'destino', q: destino }} {...d} />}>{destino}</Enlace>;
const Hora = ({ desde, d }: { desde: string; d: Datos }) => <Enlace titulo={`A las ${hhmm(desde)}`} nodo={<Nodo n={{ k: 'hora', t: desde }} {...d} />}>{hhmm(desde)}</Enlace>;

/** Horarios (tramos) del día por equipo; el equipo y la hora se pueden tocar. `solo`: limitar a esos equipos. */
export function Tramos({ d, solo, titulo = 'Por hora' }: { d: Datos; solo?: string[]; titulo?: string }) {
  const datos = useTramos(d.fecha);
  const grupos = datos.datos ? tramosPorEquipo(datos.datos.tramos, solo) : [];
  // Equipos con check list pero sin horarios: su arranque es la hora del check list (nunca pisa un tramo real).
  const chk = useChecklistDia(d.fecha);
  const sinTramo = datos.datos && !solo ? arranquesSinTramo(chk.dia, datos.datos.tramos.flatMap((t) => (t.equipo ? [t.equipo.interno] : []))) : [];
  return (
    <View style={s.bloque}>
      <Titulo>{titulo}</Titulo>
      {datos.cargando ? <Vacio>Buscando los horarios…</Vacio> : null}
      {datos.error ? <Vacio>No pude traer los horarios.</Vacio> : null}
      {!datos.cargando && !datos.error && grupos.length === 0 ? <Vacio>Todavía no hay horarios cargados de este día.</Vacio> : null}
      {sinTramo.map((a) => (
        <View key={a.interno} style={s.grupo}>
          <QuienEs quien={a.interno} esPlanta={false} d={d} />
          <Fila>Arranque: {a.texto} (sin horarios cargados)</Fila>
        </View>
      ))}
      {grupos.map((g) => (
        <View key={g.quien} style={s.grupo}>
          <QuienEs quien={g.quien} esPlanta={g.esPlanta} d={d} />
          {g.tramos.map((t, i) => (
            <Fila key={i}><Hora desde={t.desde} d={d} />{t.horario.slice(5)} · {t.estado}{t.lugar ? ` · ${t.lugar}` : ''} · {formatearHoras(t.horas)}</Fila>
          ))}
        </View>
      ))}
    </View>
  );
}

// ── niveles de adentro ────────────────────────────────────────────────────────

/** Un equipo visto a lo largo de toda la jornada. */
export function VistaEquipo({ interno, r, fecha }: { interno: string } & Datos) {
  const datos = useTramos(fecha);
  const regs = useCarga(() => consultas.registrosDelDia(fecha), [fecha]);
  const chk = useChecklistDia(fecha);
  const arranque = arranquesSinTramo(chk.dia, datos.datos?.tramos.flatMap((t) => (t.equipo ? [t.equipo.interno] : [])) ?? []).find((a) => a.interno === interno);
  const cargas = registrosDeEquipo(regs.datos ?? [], interno);
  const e = resumenDeEquipo(r, datos.datos?.tramos ?? [], interno);
  const d = { r, fecha };
  const vacio = cargas.length === 0 && e.viajes.length === 0 && e.gasoil === 0 && e.agua === 0 && e.paradas.length === 0 && !e.rotura && e.tramos.length === 0;
  return (
    <>
      {e.rotura ? <Fila fuerte>Hoy está {e.rotura.estado.replace(/_/g, ' ')}.</Fila> : null}
      {e.viajes.length > 0 ? (
        <View style={s.bloque}>
          <Titulo>Viajes</Titulo>
          {e.viajes.map((v) => <Fila key={`${v.origen}-${v.destino}`}>{v.origen ? `${v.origen} → ` : ''}<Destino destino={v.destino} d={d} />: {formatearViajes(v.viajes)}</Fila>)}
        </View>
      ) : null}
      {e.gasoil > 0 || e.agua > 0 ? (
        <View style={s.bloque}>
          <Titulo>Consumos</Titulo>
          {e.gasoil > 0 ? <Fila>Gasoil: {formatearLitros(e.gasoil)}</Fila> : null}
          {e.agua > 0 ? <Fila>Agua: {formatearViajes(e.agua)}</Fila> : null}
        </View>
      ) : null}
      {cargas.length > 0 ? (
        <View style={s.bloque}>
          <Titulo>Cargas y revisiones (Flota)</Titulo>
          {cargas.map((c, i) => <Fila key={i}>{c}</Fila>)}
        </View>
      ) : null}
      {e.paradas.length > 0 ? (
        <View style={s.bloque}>
          <Titulo>Paradas</Titulo>
          {e.paradas.map((p) => <Fila key={p.motivo}>{nombreMotivo(p.motivo)}: {formatearHoras(p.horas)}</Fila>)}
        </View>
      ) : null}
      <View style={s.bloque}>
        <Titulo>Hora por hora</Titulo>
        {datos.cargando ? <Vacio>Buscando los horarios…</Vacio> : null}
        {!datos.cargando && e.tramos.length === 0 ? <Vacio>Sin horarios cargados de este equipo.</Vacio> : null}
        {!datos.cargando && e.tramos.length === 0 && arranque ? <Fila>Arranque: {arranque.texto}</Fila> : null}
        {e.tramos.map((t, i) => <Fila key={i}><Hora desde={t.desde} d={d} />{t.horario.slice(5)} · {t.estado}{t.lugar ? ` · ${t.lugar}` : ''} · {formatearHoras(t.horas)}</Fila>)}
      </View>
      {vacio && !datos.cargando ? <Vacio>La base no tiene nada de este equipo en este día.</Vacio> : null}
    </>
  );
}

/** Una planta: lo que produjo y sus horarios. */
export function VistaPlanta({ nombre, r, fecha }: { nombre: string } & Datos) {
  const datos = useTramos(fecha);
  const fila = datos.datos ? armarRendimiento(datos.datos).filas.find((f) => f.quien === nombre) : undefined;
  return (
    <>
      <View style={s.bloque}>
        <Titulo>Qué hizo</Titulo>
        {fila?.indicador ? <Fila fuerte>{fila.indicador.detalle} · {fila.indicador.valor ?? '—'} {fila.indicador.unidad}</Fila> : <Vacio>Sin producción de esta planta en los horarios cargados.</Vacio>}
        {r.viajes_zaranda > 0 ? <Fila>Viajes que entraron a la zaranda (Ripiera): <Destino destino="zaranda" d={{ r, fecha }} /></Fila> : null}
      </View>
      <Tramos d={{ r, fecha }} solo={[nombre]} titulo="Hora por hora" />
    </>
  );
}

/** A dónde fue el material: qué camiones, de dónde. */
export function VistaDestino({ destino, r, fecha }: { destino: string } & Datos) {
  const x = rutaDeDestino(r, destino);
  return (
    <View style={s.bloque}>
      <Fila fuerte>{formatearViajes(x.total)} en total</Fila>
      {x.filas.length === 0 ? <Vacio>La base no tiene viajes hacia este destino en el Total.</Vacio> : null}
      {x.filas.map((f) => (
        <Fila key={`${f.interno}-${f.origen}`}><Enlace titulo={f.interno} nodo={<Nodo n={{ k: 'equipo', q: f.interno }} r={r} fecha={fecha} />} />{f.origen ? ` · desde ${f.origen}` : ''}: {formatearViajes(f.viajes)}</Fila>
      ))}
    </View>
  );
}

/** Qué hacía cada equipo y planta a una hora. */
export function VistaHora({ instante, r, fecha }: { instante: string } & Datos) {
  const datos = useTramos(fecha);
  const gente = datos.datos ? quienEstabaA(datos.datos.tramos, instante) : [];
  return (
    <View style={s.bloque}>
      {datos.cargando ? <Vacio>Buscando los horarios…</Vacio> : null}
      {!datos.cargando && gente.length === 0 ? <Vacio>Nadie tenía horario cargado a esa hora.</Vacio> : null}
      {gente.map((g) => <Fila key={g.quien}><QuienEs quien={g.quien} esPlanta={g.esPlanta} d={{ r, fecha }} />{' · '}{g.estado}{g.lugar ? ` · ${g.lugar}` : ''}</Fila>)}
    </View>
  );
}

/** Un producto recorrido hacia atrás: del patio (final de la jornada) a la producción, la planta, el camión y el pozo (inicio). */
function VistaMaterial({ material, r, fecha }: { material: string } & Datos) {
  const d = { r, fecha };
  const x = r.stock.find((m) => m.material === material);
  const prod = useCarga(() => consultas.produccionDelDia(fecha), [fecha]);
  const hecho = produccionDeMaterial(prod.datos ?? [], material);
  const tramos = useTramos(fecha);
  const arranques = tramosPorEquipo(tramos.datos?.tramos ?? [], [...hecho.filas.map((f) => f.planta), ...r.viajes_ruta.filter((v) => v.destino === 'zaranda').map((v) => v.interno)])
    .flatMap((g) => (g.tramos[0] ? [{ quien: g.quien, esPlanta: g.esPlanta, desde: g.tramos[0].desde }] : []));
  const camiones = r.viajes_ruta.filter((v) => v.destino === 'zaranda');
  return (
    <>
      <View style={s.bloque}>
        <Titulo>4 · Final: en el patio</Titulo>
        <Fila fuerte>{[x?.m3 != null ? formatearM3(x.m3) : null, x?.tn != null ? formatearTn(x.tn) : null].filter(Boolean).join(' · ') || 'Sin cantidad'}</Fila>
        <Vacio>El stock se informa una vez por día; no se guarda cómo cambió hora por hora.</Vacio>
      </View>
      <View style={s.bloque}>
        <Titulo>3 · Producido hoy</Titulo>
        {prod.cargando ? <Vacio>Buscando la producción…</Vacio> : null}
        {!prod.cargando && hecho.filas.length === 0 ? <Vacio>Nadie cargó producción de este material hoy.</Vacio> : null}
        {hecho.filas.map((f) => <Fila key={f.planta}><QuienEs quien={f.planta} esPlanta d={d} />{': '}{numero(f.cantidad)} {f.unidad}</Fila>)}
      </View>
      <View style={s.bloque}>
        <Titulo>2 · Lo que se acarreó a la zaranda</Titulo>
        {camiones.length === 0 ? <Vacio>El detalle por camión se ve en el Total.</Vacio> : null}
        {camiones.map((v) => <Fila key={`${v.interno}-${v.origen}`}><QuienEs quien={v.interno} esPlanta={false} d={d} />{v.origen ? ` · ${v.origen} → ` : ': '}<Destino destino="zaranda" d={d} />{': '}{formatearViajes(v.viajes)}</Fila>)}
      </View>
      <View style={s.bloque}>
        <Titulo>1 · Inicio de la jornada</Titulo>
        {arranques.length === 0 ? <Vacio>Sin horarios cargados para ver cuándo empezó cada uno.</Vacio> : null}
        {arranques.map((a) => <Fila key={a.quien}><QuienEs quien={a.quien} esPlanta={a.esPlanta} d={d} />{' empezó a las '}<Hora desde={a.desde} d={d} /></Fila>)}
      </View>
    </>
  );
}

// ── el primer nivel de cada tarjeta ───────────────────────────────────────────

function TextoProduccion({ r, fecha }: Datos) {
  const d = { r, fecha };
  const datos = useTramos(fecha);
  const plantas = datos.datos ? armarRendimiento(datos.datos).filas.filter((f) => f.esPlanta) : [];
  const aZaranda = r.viajes_ruta.filter((v) => v.destino === 'zaranda');
  return (
    <>
      <View style={s.bloque}>
        <Titulo>Por planta</Titulo>
        {plantas.length === 0 ? <Vacio>Sin horarios de planta cargados: no se puede repartir por planta.</Vacio> : null}
        {plantas.map((p) => (
          <Fila key={p.quien}><QuienEs quien={p.quien} esPlanta d={d} />{': '}{p.indicador ? `${p.indicador.detalle} · ${p.indicador.valor ?? '—'} ${p.indicador.unidad}` : 'sin datos'}</Fila>
        ))}
        {r.anexas_tn.map((a) => <Fila key={a.nombre}><QuienEs quien={a.nombre} esPlanta d={d} />{': '}{formatearTn(a.tn)} (sale de la arena de las zarandas; no se suma)</Fila>)}
      </View>
      <View style={s.bloque}>
        <Titulo>Qué camión llevó a la zaranda</Titulo>
        {aZaranda.length === 0 ? <Vacio>El detalle por camión se ve en el Total.</Vacio> : null}
        {aZaranda.map((v) => <Fila key={`${v.interno}-${v.origen}`}><QuienEs quien={v.interno} esPlanta={false} d={d} />{v.origen ? ` · ${v.origen} → ` : ': '}<Destino destino="zaranda" d={d} />: {formatearViajes(v.viajes)}</Fila>)}
      </View>
    </>
  );
}

// ── el mapa: cada nivel es una órbita de íconos y, debajo, el detalle en texto ─────────────────────

/** Un nivel del recorrido: el dato al centro, los íconos que siguen alrededor y el detalle escrito abajo. */
export function Nodo({ n, r, fecha, enTotal }: { n: NodoMapa; enTotal?: boolean } & Datos) {
  const ir = useIr();
  const tr = useTramos(fecha);
  const regs = useCarga(() => consultas.registrosDelDia(fecha), [fecha]);
  const prod = useCarga(() => consultas.produccionDelDia(fecha), [fecha]);
  const chk = useChecklistDia(fecha);
  const sats = satelites(n, { r, tramos: tr.datos?.tramos ?? [], regs: regs.datos ?? [], prod: prod.datos ?? [], checklist: chk.dia });
  return (
    <>
      <Orbita icono={ICONOS[n.k]} etiqueta={tituloDe(n)} sats={sats} onElegir={(s) => ir?.(tituloDe(s.nodo), <Nodo n={s.nodo} r={r} fecha={fecha} />)} />
      <TextoNodo n={n} r={r} fecha={fecha} enTotal={enTotal ?? r.viajes_ruta.length > 0} regs={regs.datos ?? []} fallaChecklist={chk.error} checklist={chk.dia} />
    </>
  );
}

function TextoNodo({ n, r, fecha, enTotal, regs, checklist, fallaChecklist }: { n: NodoMapa; enTotal: boolean; regs: Parameters<typeof registrosDeEquipo>[0]; checklist: ChecklistDia; fallaChecklist?: string } & Datos) {
  const d = { r, fecha };
  switch (n.k) {
    case 'produccion': return <TextoProduccion {...d} />;
    case 'planta': return <VistaPlanta nombre={n.q} {...d} />;
    case 'equipo': return <VistaEquipo interno={n.q} {...d} />;
    case 'destino': return <VistaDestino destino={n.q} {...d} />;
    case 'hora': return <VistaHora instante={n.t} {...d} />;
    case 'material': return <VistaMaterial material={n.q} {...d} />;
    case 'viajes': return n.q ? <VistaViajesDe interno={n.q} {...d} /> : <TextoViajes {...d} enTotal={enTotal} />;
    case 'combustible': return <VistaCombustible q={n.q} regs={regs} {...d} />;
    case 'paradas': return <VistaParadas interno={n.q} {...d} />;
    case 'mantenimiento': return <VistaMantenimiento interno={n.q} regs={regs} checklist={checklist} fallo={!!fallaChecklist} />;
  }
}

function VistaViajesDe({ interno, r, fecha }: { interno: string } & Datos) {
  const d = { r, fecha };
  const filas = r.viajes_ruta.filter((v) => v.interno === interno);
  return (
    <View style={s.bloque}>
      {filas.length === 0 ? <Vacio>La base no tiene viajes de este camión.</Vacio> : null}
      {filas.map((v) => <Fila key={`${v.origen}-${v.destino}`}>{v.origen ? `${v.origen} → ` : ''}<Destino destino={v.destino} d={d} />: {formatearViajes(v.viajes)}</Fila>)}
    </View>
  );
}

/** Las cargas de la jornada: de cada equipo, o solo de uno. */
function VistaCombustible({ q, regs, r, fecha }: { q?: string; regs: Parameters<typeof registrosDeEquipo>[0] } & Datos) {
  const d = { r, fecha };
  const gasoil = r.gasoil_por_equipo.filter((g) => !q || g.equipo === q);
  const cargas = regs.filter((x) => x.tipo === 'combustible' && (!q || x.interno === q));
  return (
    <View style={s.bloque}>
      <Titulo>Gasoil informado</Titulo>
      {gasoil.length === 0 ? <Vacio>Nadie informó gasoil.</Vacio> : null}
      {gasoil.map((g) => <Fila key={g.equipo ?? '-'}>{g.equipo ? <QuienEs quien={g.equipo} esPlanta={false} d={d} /> : 'Equipo sin informar'}: {formatearLitros(g.litros)}</Fila>)}
      {!q && gasoil.some((g) => g.equipo === null) ? <Vacio>«Equipo sin informar»: quien cargó no dijo a qué equipo.</Vacio> : null}
      {cargas.length > 0 ? <Titulo>Cargas en Flota</Titulo> : null}
      {cargas.map((x, i) => <Fila key={i}><QuienEs quien={x.interno} esPlanta={false} d={d} />{': '}{registrosDeEquipo([x], x.interno)[0]}</Fila>)}
    </View>
  );
}

function VistaParadas({ interno, r, fecha }: { interno: string } & Datos) {
  const datos = useTramos(fecha);
  const e = resumenDeEquipo(r, datos.datos?.tramos ?? [], interno);
  const quietos = e.tramos.filter((t) => t.estado !== 'trabajando');
  return (
    <View style={s.bloque}>
      {e.rotura ? <Fila fuerte>Hoy está {e.rotura.estado.replace(/_/g, ' ')}.</Fila> : null}
      {e.paradas.map((p) => <Fila key={p.motivo}>{nombreMotivo(p.motivo)}: {formatearHoras(p.horas)}</Fila>)}
      {quietos.map((t, i) => <Fila key={i}>{t.horario} · {t.estado}{t.lugar ? ` · ${t.lugar}` : ''} · {formatearHoras(t.horas)}</Fila>)}
      {!e.rotura && e.paradas.length === 0 && quietos.length === 0 ? <Vacio>Sin paradas ni roturas cargadas.</Vacio> : null}
    </View>
  );
}

function VistaMantenimiento({ interno, regs, checklist, fallo }: { interno: string; regs: Parameters<typeof registrosDeEquipo>[0]; checklist: ChecklistDia; fallo: boolean }) {
  const lineas = registrosDeEquipo(regs.filter((x) => ['service', 'aceite', 'rotura'].includes(x.tipo)), interno);
  return (
    <View style={s.bloque}>
      {lineas.length === 0 ? <Vacio>Sin service, aceite ni roturas cargados.</Vacio> : null}
      {lineas.map((l, i) => <Fila key={i}>{l}</Fila>)}
      {fallo ? <Vacio>No pude traer el check list.</Vacio> : <Fila fuerte={!!ultimoDe(checklist, interno)}>{textoChecklist(checklist, interno)}</Fila>}
    </View>
  );
}

// ── raíces de las tarjetas ──

export const DetalleProduccion = ({ r, fecha }: Datos) => <Nodo n={{ k: 'produccion' }} r={r} fecha={fecha} />;
export const DetalleViajes = ({ r, fecha, enTotal }: Datos & { enTotal: boolean }) => <Nodo n={{ k: 'viajes' }} r={r} fecha={fecha} enTotal={enTotal} />;

export function DetalleJornada({ r, fecha }: Datos) {
  const d = { r, fecha };
  return (
    <>
      <View style={s.bloque}>
        <Titulo>Cómo se repartió el día</Titulo>
        <Fila fuerte>Trabajó: {formatearHoras(r.horas_produccion)}</Fila>
        {Object.entries(r.paradas_por_motivo).map(([m, h]) => <Fila key={m}>{nombreMotivo(m)}: {formatearHoras(h)}</Fila>)}
        {r.paradas_equipo.map((p) => <Fila key={`${p.equipo}-${p.motivo}`}><QuienEs quien={p.equipo} esPlanta={false} d={d} /> paró por {nombreMotivo(p.motivo).toLowerCase()}: {formatearHoras(p.horas)}</Fila>)}
      </View>
      <Tramos d={d} />
    </>
  );
}

function TextoViajes({ r, fecha, enTotal }: Datos & { enTotal: boolean }) {
  const d = { r, fecha };
  const camiones = [...new Set(r.viajes_ruta.map((v) => v.interno))];
  return (
    <>
      <View style={s.bloque}>
        <Titulo>Viajes: camión, de dónde a dónde</Titulo>
        {!enTotal && r.viajes_ruta.length === 0 ? <Vacio>El detalle por camión se ve en «Total».</Vacio> : null}
        {camiones.map((c) => (
          <View key={c} style={s.grupo}>
            <QuienEs quien={c} esPlanta={false} d={d} />
            {r.viajes_ruta.filter((v) => v.interno === c).map((v) => (
              <Fila key={`${v.origen}-${v.destino}`}>{v.origen ? `${v.origen} → ` : ''}<Destino destino={v.destino} d={d} />: {formatearViajes(v.viajes)}</Fila>
            ))}
          </View>
        ))}
      </View>
      <View style={s.bloque}>
        <Titulo>Agua</Titulo>
        {r.agua_por_equipo.length === 0 ? <Vacio>Nadie informó agua.</Vacio> : null}
        {r.agua_por_equipo.map((a) => <Fila key={a.equipo ?? '-'}>{a.equipo ? <QuienEs quien={a.equipo} esPlanta={false} d={d} /> : 'Equipo sin informar'}: {formatearViajes(a.viajes)}</Fila>)}
      </View>
      <View style={s.bloque}>
        <Titulo>Gasoil</Titulo>
        {r.gasoil_por_equipo.length === 0 ? <Vacio>Nadie informó gasoil.</Vacio> : null}
        {r.gasoil_por_equipo.map((g) => <Fila key={g.equipo ?? '-'}>{g.equipo ? <QuienEs quien={g.equipo} esPlanta={false} d={d} /> : 'Equipo sin informar'}: {formatearLitros(g.litros)}</Fila>)}
        {r.gasoil_por_equipo.some((g) => g.equipo === null) ? <Vacio>«Equipo sin informar»: quien cargó el gasoil no dijo a qué equipo.</Vacio> : null}
      </View>
      <Tramos d={d} solo={[...camiones, ...[...r.gasoil_por_equipo, ...r.agua_por_equipo].flatMap((x) => (x.equipo ? [x.equipo] : []))]} titulo="Por hora (camiones y equipos de arriba)" />
    </>
  );
}

export function DetalleStock({ r, fecha }: Datos) {
  const max = Math.max(1, ...r.stock.map((x) => x.m3 ?? x.tn ?? 0));
  return (
    <View style={s.bloque}>
      <Titulo>Material por material</Titulo>
      {r.stock.length === 0 ? <Vacio>Nadie informó el stock hoy.</Vacio> : null}
      {r.stock.map((x) => (
        <Fila key={x.material}>
          <Enlace titulo={x.material} nodo={<Nodo n={{ k: 'material', q: x.material }} r={r} fecha={fecha} />} />
          {[x.m3 !== null ? formatearM3(x.m3) : null, x.tn !== null ? formatearTn(x.tn) : null].filter(Boolean).join(' · ') || '—'} · {Math.round(((x.m3 ?? x.tn ?? 0) / max) * 100)} % del montón más grande
        </Fila>
      ))}
    </View>
  );
}

export function DetalleAtender({ r, fecha }: Datos) {
  const d = { r, fecha };
  const fallas = fallasParaAtender(useChecklistDia(fecha).dia);
  return (
    <>
      <View style={s.bloque}>
        <Titulo>Qué equipo y desde cuándo</Titulo>
        {r.roturas_abiertas.map((e) => (
          <Fila key={e.equipo} fuerte><QuienEs quien={e.equipo} esPlanta={false} d={d} />{': '}{e.estado.replace(/_/g, ' ')}{e.desde ? ` · desde ${new Date(e.desde).toLocaleDateString('es-AR', { day: 'numeric', month: 'long', timeZone: 'America/Argentina/Mendoza' })}` : ''}</Fila>
        ))}
      </View>
      {fallas.length > 0 ? (
        <View style={s.bloque}>
          <Titulo>Fallas del check list de hoy</Titulo>
          {fallas.map((f) => <Fila key={f}>{f}</Fila>)}
        </View>
      ) : null}
      <Tramos d={d} solo={r.roturas_abiertas.map((e) => e.equipo)} titulo="Por hora de hoy (esos equipos)" />
    </>
  );
}

const s = StyleSheet.create({
  bloque: { gap: 4 },
  grupo: { gap: 2, paddingTop: 4 },
  seccion: { fontFamily: Fuentes.display, fontSize: 20, lineHeight: 24, letterSpacing: 0.3, textTransform: 'uppercase' },
  fila: { fontFamily: Fuentes.textoFuerte, fontSize: 17, lineHeight: 26 },
  enlace: { textDecorationLine: 'underline' },
});
