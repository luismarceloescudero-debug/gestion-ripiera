import { StyleSheet, Text, View } from 'react-native';

import { useTono } from '@/components/tarjeta';
import { Fuentes } from '@/constants/theme';
import { useCarga } from '@/hooks/use-carga';
import { formatearHoras, formatearM3, formatearTn, formatearViajes, nombreMotivo } from '@/lib/formato';
import { armarRendimiento } from '@/lib/rendimiento';
import type { VistaDia } from '@/lib/ripiera';
import { consultas } from '@/lib/supabase';
import { lineasConsumo, lineasViajesCamion, tramosPorEquipo } from '@/lib/tarjetas';

const ESTADOS: Record<string, string> = { trabajando: 'trabajando', descanso: 'descanso', parado: 'parado', rotura: 'rotura', clima: 'clima' };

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

/** Horarios (tramos) del día, por equipo. `solo`: limitar a esos equipos; sin `solo`, todos. */
export function Tramos({ fecha, solo, titulo = 'Por hora' }: { fecha: string; solo?: string[]; titulo?: string }) {
  const datos = useCarga(() => consultas.rendimiento(fecha), [fecha]);
  const grupos = datos.datos ? tramosPorEquipo(datos.datos.tramos, solo) : [];
  return (
    <View style={s.bloque}>
      <Titulo>{titulo}</Titulo>
      {datos.cargando ? <Vacio>Buscando los horarios…</Vacio> : null}
      {datos.error ? <Vacio>No pude traer los horarios.</Vacio> : null}
      {!datos.cargando && !datos.error && grupos.length === 0 ? <Vacio>Todavía no hay horarios cargados de este día.</Vacio> : null}
      {grupos.map((g) => (
        <View key={g.quien} style={s.grupo}>
          <Fila fuerte>{g.quien}</Fila>
          {g.tramos.map((t, i) => (
            <Fila key={i}>{t.horario} · {ESTADOS[t.estado] ?? t.estado}{t.lugar ? ` · ${t.lugar}` : ''} · {formatearHoras(t.horas)}</Fila>
          ))}
        </View>
      ))}
    </View>
  );
}

export function DetalleProduccion({ r, fecha }: { r: VistaDia; fecha: string }) {
  const datos = useCarga(() => consultas.rendimiento(fecha), [fecha]);
  const plantas = datos.datos ? armarRendimiento(datos.datos).filas.filter((f) => f.esPlanta) : [];
  const aZaranda = r.viajes_ruta.filter((v) => v.destino === 'zaranda');
  return (
    <>
      <View style={s.bloque}>
        <Titulo>Por planta</Titulo>
        {plantas.length === 0 ? <Vacio>Sin horarios de planta cargados: no se puede repartir por planta.</Vacio> : null}
        {plantas.map((p) => (
          <Fila key={p.quien}>{p.quien}: {p.indicador ? `${p.indicador.detalle} · ${p.indicador.valor === null ? '—' : p.indicador.valor} ${p.indicador.unidad}` : 'sin datos'}</Fila>
        ))}
        {r.anexas_tn.map((a) => <Fila key={a.nombre}>{a.nombre}: {formatearTn(a.tn)} (sale de la arena de las zarandas; no se suma)</Fila>)}
      </View>
      <View style={s.bloque}>
        <Titulo>Qué camión llevó a la zaranda</Titulo>
        {aZaranda.length === 0 ? <Vacio>El detalle por camión se ve en el Total.</Vacio> : null}
        {aZaranda.map((v) => <Fila key={`${v.interno}-${v.origen}`}>{v.interno}{v.origen ? ` · ${v.origen} → zaranda` : ''}: {formatearViajes(v.viajes)}</Fila>)}
      </View>
    </>
  );
}

export function DetalleJornada({ r, fecha }: { r: VistaDia; fecha: string }) {
  return (
    <>
      <View style={s.bloque}>
        <Titulo>Cómo se repartió el día</Titulo>
        <Fila fuerte>Trabajó: {formatearHoras(r.horas_produccion)}</Fila>
        {Object.entries(r.paradas_por_motivo).map(([m, h]) => <Fila key={m}>{nombreMotivo(m)}: {formatearHoras(h)}</Fila>)}
        {r.paradas_equipo.map((p) => <Fila key={`${p.equipo}-${p.motivo}`}>{p.equipo} paró por {nombreMotivo(p.motivo).toLowerCase()}: {formatearHoras(p.horas)}</Fila>)}
      </View>
      <Tramos fecha={fecha} />
    </>
  );
}

export function DetalleViajes({ r, fecha, enTotal }: { r: VistaDia; fecha: string; enTotal: boolean }) {
  const camiones = [...new Set(r.viajes_ruta.map((v) => v.interno))];
  const consumidores = [...r.gasoil_por_equipo, ...r.agua_por_equipo].flatMap((x) => (x.equipo ? [x.equipo] : []));
  return (
    <>
      <View style={s.bloque}>
        <Titulo>Viajes: camión, de dónde a dónde</Titulo>
        {!enTotal && r.viajes_ruta.length === 0 ? <Vacio>El detalle por camión se ve en «Total».</Vacio> : null}
        {r.viajes_ruta.map((v) => (
          <Fila key={`${v.interno}-${v.origen}-${v.destino}`}>{v.interno}: {v.origen ? `${v.origen} → ` : ''}{v.destino} · {formatearViajes(v.viajes)}</Fila>
        ))}
        {lineasViajesCamion(r.viajes_ruta).map((l) => <Fila key={l} fuerte>{l}</Fila>)}
      </View>
      <View style={s.bloque}>
        <Titulo>Agua</Titulo>
        {r.agua_por_equipo.length === 0 ? <Vacio>Nadie informó agua.</Vacio> : null}
        {lineasConsumo(r.agua_por_equipo.map((a) => ({ equipo: a.equipo, cantidad: a.viajes })), 'viajes').map((l) => <Fila key={l}>{l}</Fila>)}
      </View>
      <View style={s.bloque}>
        <Titulo>Gasoil</Titulo>
        {r.gasoil_por_equipo.length === 0 ? <Vacio>Nadie informó gasoil.</Vacio> : null}
        {lineasConsumo(r.gasoil_por_equipo.map((g) => ({ equipo: g.equipo, cantidad: g.litros })), 'litros').map((l) => <Fila key={l}>{l}</Fila>)}
        {r.gasoil_por_equipo.some((g) => g.equipo === null) ? <Vacio>«Equipo sin informar»: quien cargó el gasoil no dijo a qué equipo.</Vacio> : null}
      </View>
      <Tramos fecha={fecha} solo={[...camiones, ...consumidores]} titulo="Por hora (camiones y equipos de arriba)" />
    </>
  );
}

export function DetalleStock({ r }: { r: VistaDia }) {
  const max = Math.max(1, ...r.stock.map((s) => s.m3 ?? s.tn ?? 0));
  return (
    <View style={s.bloque}>
      <Titulo>Material por material</Titulo>
      {r.stock.length === 0 ? <Vacio>Nadie informó el stock hoy.</Vacio> : null}
      {r.stock.map((x) => (
        <Fila key={x.material}>{x.material}: {[x.m3 !== null ? formatearM3(x.m3) : null, x.tn !== null ? formatearTn(x.tn) : null].filter(Boolean).join(' · ') || '—'} · {Math.round(((x.m3 ?? x.tn ?? 0) / max) * 100)} % del montón más grande</Fila>
      ))}
    </View>
  );
}

export function DetalleAtender({ r, fecha }: { r: VistaDia; fecha: string }) {
  return (
    <>
      <View style={s.bloque}>
        <Titulo>Qué equipo y desde cuándo</Titulo>
        {r.roturas_abiertas.map((e) => (
          <Fila key={e.equipo} fuerte>{e.equipo}: {e.estado.replace(/_/g, ' ')}{e.desde ? ` · desde ${new Date(e.desde).toLocaleDateString('es-AR', { day: 'numeric', month: 'long', timeZone: 'America/Argentina/Mendoza' })}` : ''}</Fila>
        ))}
      </View>
      <Tramos fecha={fecha} solo={r.roturas_abiertas.map((e) => e.equipo)} titulo="Por hora de hoy (esos equipos)" />
    </>
  );
}


const s = StyleSheet.create({
  bloque: { gap: 4 },
  grupo: { gap: 2, paddingTop: 4 },
  seccion: { fontFamily: Fuentes.display, fontSize: 20, lineHeight: 24, letterSpacing: 0.3, textTransform: 'uppercase' },
  fila: { fontFamily: Fuentes.textoFuerte, fontSize: 17, lineHeight: 24 },
});
