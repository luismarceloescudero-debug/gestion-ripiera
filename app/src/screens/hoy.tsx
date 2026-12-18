import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Barra } from '@/components/barra';
import { CapasDelDia, colorMaterial, type Capa } from '@/components/capas';
import { Chip } from '@/components/chip';
import { ClimaAqui } from '@/components/clima-aqui';
import { DetalleAtender, DetalleJornada, DetalleProduccion, DetalleStock, DetalleViajes } from '@/components/detalle-contenido';
import { DetalleClima, ICONOS_CONDICION, formatearHoraLocal } from '@/components/detalle-clima';
import { EscenaCantera, type FranjaJornada, type PilaMaterial } from '@/components/escena';
import { usePaleta } from '@/components/paleta';
import { ANCHO_COMPU, useEsCompu } from '@/components/pantalla';
import { SelectorDia } from '@/components/selector-dia';
import { Tarjeta, useTono } from '@/components/tarjeta';
import { Capas as COLORES, Fuentes } from '@/constants/theme';
import { useCarga } from '@/hooks/use-carga';
import { useChecklistDia } from '@/hooks/use-checklist';
import { fallasParaAtender } from '@/lib/checklist-vista';
import { useDiaInicial } from '@/hooks/use-dia-inicial';
import { useClimaDia } from '@/hooks/use-clima-dia';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useContador } from '@/hooks/use-contador';
import { useTheme } from '@/hooks/use-theme';
import { PLANTAS_COORDS, type CondicionClima } from '@/lib/clima';
import { hoy } from '@/lib/consultas';
import { DIAS_PRONOSTICO } from '@/lib/escenario';
import { formatearHoras, formatearM3, formatearTn, formatearViajes, nombreMotivo, porcentaje } from '@/lib/formato';
import { agruparPlantas, armarVistaDia } from '@/lib/ripiera';
import { consultas } from '@/lib/supabase';
import { lineasConsumo, lineasViajesCamion } from '@/lib/tarjetas';

// ── helpers ───────────────────────────────────────────────────────────────────

const colorMotivo = (m: string) =>
  m === 'clima' ? COLORES.clima : m === 'rotura' ? COLORES.rotura : COLORES.otro;

const explicaMotivo = (m: string) =>
  m === 'clima'
    ? 'Paró por lluvia, viento o frío.'
    : m === 'rotura'
      ? 'Paró porque se rompió una máquina.'
      : 'Otro motivo de parada.';

function fechaCompleta(iso: string): string {
  const d = new Date(`${iso}T12:00:00`);
  return d.toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' });
}

// ── sub-componentes ───────────────────────────────────────────────────────────

function Linea({ children, fuerte }: { children: React.ReactNode; fuerte?: boolean }) {
  const c = useTono();
  return <Text style={[styles.cuerpo, { color: fuerte ? c.texto : c.suave }]}>{children}</Text>;
}

function Stock({ material, valor, texto, maximo }: { material: string; valor: number; texto: string; maximo: number }) {
  const c = useTono();
  return (
    <View style={styles.stock}>
      <View style={styles.stockTexto}>
        <Text style={[styles.material, { color: c.texto }]}>{material}</Text>
        <Text style={[styles.material, { color: c.texto }]}>{texto}</Text>
      </View>
      <Barra partes={[{ valor, color: colorMaterial(material) }, { valor: Math.max(maximo - valor, 0), color: 'rgba(20,24,31,0.16)' }]} />
    </View>
  );
}

function CifraGrande({ tn, compu }: { tn: number; compu: boolean }) {
  const c = useTono();
  const v = useContador(tn);
  return (
    <Text style={[styles.grande, { color: c.texto, fontSize: compu ? 140 : 96, lineHeight: compu ? 130 : 92 }]}>
      {formatearTn(v)}
    </Text>
  );
}

/** Tira horizontal de las próximas N horas de pronóstico. */
function TiraHoras({ pronostico, compu }: { pronostico: { hora: Date; temperatura: number; condicion: CondicionClima; lluvia: number; viento: number }[]; compu: boolean }) {
  const t = useTheme();
  const mostrar = compu ? 24 : 12;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tiraScroll}>
      <View style={styles.tiraFila}>
        {pronostico.slice(0, mostrar).map((p, i) => (
          <View key={i} style={[styles.celda, { borderColor: t.borde, backgroundColor: t.backgroundElement }]}>
            <Text style={[styles.celdaHora, { color: t.textSecondary }]}>{formatearHoraLocal(p.hora)}</Text>
            <Text style={[styles.celdaIcono]}>{ICONOS_CONDICION[p.condicion]}</Text>
            <Text style={[styles.celdaTemp, { color: t.text }]}>{p.temperatura}°</Text>
            {p.lluvia > 0 ? <Text style={[styles.celdaLluvia, { color: t.acento }]}>{p.lluvia.toFixed(1)} mm</Text> : null}
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

/** Bloque actual del clima. */
function ClimaActual({ temperatura, sensacion, condicion, viento, error, cargando }: {
  temperatura?: number; sensacion?: number; condicion?: CondicionClima;
  viento?: number; error?: string; cargando: boolean;
}) {
  const t = useTheme();
  if (cargando) return <Text style={[styles.cuerpo, { color: t.textSecondary }]}>Buscando el clima…</Text>;
  if (error) return <Text style={[styles.cuerpo, { color: t.alerta }]}>No pude traer el clima</Text>;
  if (!condicion) return null;
  return (
    <View style={styles.climaFila}>
      <Text style={[styles.climaIcono]}>{ICONOS_CONDICION[condicion]}</Text>
      <View>
        <Text style={[styles.climaTemp, { color: t.text }]}>{temperatura}°</Text>
        <Text style={[styles.cuerpo, { color: t.textSecondary }]}>
          Sensación {sensacion}° · Viento {viento} km/h
        </Text>
        <Text style={[styles.cuerpo, { color: t.textSecondary, fontStyle: 'italic', fontSize: 12 }]}>
          Ubicación aproximada · Datos: MET Norway (CC BY 4.0)
        </Text>
      </View>
    </View>
  );
}

// ── pantalla Hoy ─────────────────────────────────────────────────────────────

export function Hoy() {
  const t = useTheme();
  const { chapas } = usePaleta();
  const compu = useEsCompu();
  const esquema = useColorScheme();
  const oscuro = esquema === 'dark';
  const [fecha, setFecha] = useDiaInicial();
  const [grupoClave, setGrupoClave] = useState<string>();
  const [lugarClave, setLugarClave] = useState<string>();

  // Arriba: RIPIERA HORMISERV (total de las dos Dibacco) y Lavado; adentro de la Ripiera, PA04 y PA07 (spec ripiera-hormiserv-app).
  const plantas = useCarga(() => consultas.plantas(), []);
  const grupos = agruparPlantas(plantas.datos ?? []);
  const grupo = grupos.find((g) => g.clave === grupoClave) ?? grupos[0];
  const lugar = grupo?.lugares.find((l) => l.clave === lugarClave) ?? grupo?.lugares[0];
  const coords = PLANTAS_COORDS[lugar?.nombre.toLowerCase() ?? 'mendoza'] ?? PLANTAS_COORDS.default;

  const resumen = useCarga(
    async () => {
      if (!lugar) return undefined;
      const resumir = (ids: string[]) => Promise.all(ids.map((id) => consultas.resumenDia(id, fecha)));
      const [resumenes, deAnexas, detalle] = await Promise.all([resumir(lugar.plantaIds), resumir(lugar.anexas.map((a) => a.id)),
        consultas.detalleDia([...lugar.plantaIds, ...lugar.anexas.map((a) => a.id)], fecha)]);
      return armarVistaDia(resumenes, detalle, lugar.parteViajes, lugar.anexas.map((a, i) => ({ ...a, resumen: deAnexas[i] })));
    },
    [lugar?.clave, lugar?.plantaIds, lugar?.anexas, fecha],
  );
  const r = resumen.datos;
  const fallasChecklist = fallasParaAtender(useChecklistDia(fecha).dia);
  const clima = useClimaDia(coords.lat, coords.lon, fecha, oscuro);
  const [verDetalle, setVerDetalle] = useState(false);

  // Capas de jornada para la escena
  const capasTotal = r
    ? r.horas_produccion +
      Object.values(r.paradas_por_motivo).reduce((s: number, v: unknown) => s + (typeof v === 'number' ? v : 0), 0)
    : 0;
  const franjas: FranjaJornada[] = r && capasTotal > 0
    ? [
        { color: COLORES.produccion, proporcion: r.horas_produccion / capasTotal },
        ...Object.entries(r.paradas_por_motivo).map(([m, h]) => ({
          color: colorMotivo(m),
          proporcion: (h as number) / capasTotal,
        })),
      ]
    : [];

  // Pilas de stock para la escena
  const maxStock = Math.max(1, ...(r?.stock.map((s) => s.m3 ?? s.tn ?? 0) ?? [1]));
  const pilas: PilaMaterial[] = (r?.stock ?? []).map((s) => ({
    nombre: s.material,
    valor: s.m3 ?? s.tn ?? 0,
    maximo: maxStock,
  }));

  // Capas para el widget CapasDelDia
  const capas: Capa[] = r
    ? [
        { valor: r.horas_produccion, color: COLORES.produccion, titulo: 'Trabajó', valorTexto: formatearHoras(r.horas_produccion), explica: 'Horas con la planta produciendo.' },
        ...Object.entries(r.paradas_por_motivo).map(([motivo, horas]) => ({
          valor: horas as number, color: colorMotivo(motivo), titulo: nombreMotivo(motivo), valorTexto: formatearHoras(horas as number), explica: explicaMotivo(motivo),
        })),
      ]
    : [];
  const pct = r ? porcentaje(r.tn_producidas, r.tn_previstas) : 0;

  const produccion = r && r.horas_jornada > 0 ? (
    <Tarjeta key="prod" orden={0} tono="amarillo" dibujo="balanza" titulo="Producción" detalle={<DetalleProduccion r={r} fecha={fecha} />}
      ayuda="Una tonelada (tn) pesa 1.000 kilos, como un auto chico. Acá se compara lo que se produjo hoy con lo que se había planeado producir."
      explica={r.tn_previstas > 0 ? `Se esperaban ${formatearTn(r.tn_previstas)}. Ya se llegó al ${pct} %.` : 'Todavía no hay una meta cargada para hoy.'}>
      <CifraGrande tn={r.tn_producidas} compu={compu} />
      {r.anexas_tn.map((a) => <Linea key={a.nombre}>{a.nombre}: {formatearTn(a.tn)} (sale de la arena de las zarandas; no se suma)</Linea>)}
      {r.viajes_zaranda > 0 ? (
        <Linea fuerte>Entraron a la zaranda: {formatearViajes(r.viajes_zaranda)}{lugar && lugar.parteViajes < 1 ? ' (la mitad de la Ripiera)' : ''}</Linea>
      ) : null}
      {r.tn_previstas > 0 ? (
        <Barra partes={[
          { valor: Math.min(pct, 100), color: chapas.tinta, texto: `${pct} %`, textoColor: chapas.amarillo },
          { valor: Math.max(100 - pct, 0), color: 'rgba(20,24,31,0.16)' },
        ]} />
      ) : null}
    </Tarjeta>
  ) : null;

  const jornada = r && r.horas_jornada > 0 ? (
    <Tarjeta key="jornada" orden={1} tono="papel" dibujo="camion" titulo={`La jornada: ${formatearHoras(r.horas_jornada)}`} detalle={<DetalleJornada r={r} fecha={fecha} />}
      ayuda="La jornada es el día de trabajo de la planta. Verde = trabajando; azul = parada por clima; rojo = rotura."
      explica="Cada capa es una parte del día. Cuanto más gruesa, más horas.">
      <CapasDelDia capas={capas} />
      {r.paradas_equipo.length > 0 ? <Linea fuerte>Equipos que pararon (la planta siguió):</Linea> : null}
      {r.paradas_equipo.map((p) => (
        <Linea key={`${p.equipo}-${p.motivo}`}>{p.equipo} · {nombreMotivo(p.motivo)} · {formatearHoras(p.horas)}</Linea>
      ))}
    </Tarjeta>
  ) : null;

  const stock = r && r.horas_jornada > 0 ? (
    <Tarjeta key="stock" orden={2} tono="celeste" dibujo="pala" titulo="Lo que queda en el patio" detalle={<DetalleStock r={r} fecha={fecha} />}
      ayuda="El stock es lo que hay guardado en el patio, listo para vender. m³ = metros cúbicos."
      explica="El stock de cada material.">
      {r.stock.length === 0 ? <Linea>Nadie informó el stock hoy.</Linea> : null}
      {r.stock.map((s) => (
        <Stock key={s.material} material={s.material} valor={s.m3 ?? s.tn ?? 0} maximo={maxStock}
          texto={s.m3 !== null ? formatearM3(s.m3) : s.tn !== null ? formatearTn(s.tn) : '—'} />
      ))}
    </Tarjeta>
  ) : null;

  const hayMovimiento = r && (r.viajes_otros.length > 0 || r.viajes_camion.length > 0 || r.agua_viajes > 0 || r.gasoil_litros > 0);
  const movimiento = r && r.horas_jornada > 0 && hayMovimiento ? (
    <Tarjeta key="movimiento" orden={3} tono="naranja" dibujo="flota" titulo="Viajes y consumos" detalle={<DetalleViajes r={r} fecha={fecha} enTotal={lugar?.parteViajes === 1} />}
      ayuda="Viajes de los volcadores en el día y lo que se gastó. Los viajes a la zaranda son producción; los otros mueven material de un lugar a otro del patio."
      explica={lugar && lugar.parteViajes < 1 ? 'El gasoil y el agua se anotan en PA07.' : 'Lo que se movió y lo que se gastó hoy.'}>
      {r.viajes_otros.map((v) => <Linea key={v.destino} fuerte>A {v.destino}: {formatearViajes(v.viajes)}</Linea>)}
      {lineasViajesCamion(r.viajes_ruta).map((l) => <Linea key={l}>{l}</Linea>)}
      {lineasConsumo(r.agua_por_equipo.map((a) => ({ equipo: a.equipo, cantidad: a.viajes })), 'viajes').map((l) => <Linea key={`agua-${l}`} fuerte>Agua · {l}</Linea>)}
      {lineasConsumo(r.gasoil_por_equipo.map((g) => ({ equipo: g.equipo, cantidad: g.litros })), 'litros').map((l) => <Linea key={`gasoil-${l}`} fuerte>Gasoil · {l}</Linea>)}
    </Tarjeta>
  ) : null;

  const alerta = r && (r.roturas_abiertas.length > 0 || fallasChecklist.length > 0) ? (
    <Tarjeta key="alerta" orden={4} tono="rojo" dibujo="alerta" titulo="Hay que atender" detalle={<DetalleAtender r={r} fecha={fecha} />}
      ayuda="Máquinas rotas o en reparación, y fallas que los choferes marcaron en el check list de hoy. Mientras no se arreglen, la planta produce menos."
      explica="Máquinas que hoy no están andando bien.">
      {r.roturas_abiertas.map((e) => (
        <Linea key={e.equipo} fuerte>{e.equipo}: {e.estado.replace(/_/g, ' ')}</Linea>
      ))}
      {fallasChecklist.map((f) => <Linea key={f}>Check list · {f}</Linea>)}
    </Tarjeta>
  ) : null;

  return (
    <ScrollView
      style={{ backgroundColor: t.background }}
      contentContainerStyle={{ gap: 0 }}
    >
      {/* Escena ilustrada */}
      <Pressable onPress={() => setVerDetalle(true)} accessibilityRole="button" accessibilityLabel="Ver el clima hora por hora de este día">
        <EscenaCantera
          pilas={pilas}
          produccionTn={r?.tn_producidas ?? 0}
          franjas={franjas}
          escenario={clima.escenario}
          etiqueta={clima.etiqueta}
          oscuro={oscuro}
        />
      </Pressable>
      <DetalleClima visible={verDetalle} titulo={`Clima hora por hora · ${fechaCompleta(fecha)}`} horas={clima.horasDetalle} onCerrar={() => setVerDetalle(false)} />

      <View style={[styles.contenido, compu && styles.contenidoCompu]}>
        {/* Fecha y selector de planta */}
        <View style={styles.cabeceraFecha}>
          <Text style={[styles.fecha, { color: t.text }]}>{fechaCompleta(fecha)}</Text>
          <View style={styles.fila}>
            {grupos.map((g) => (
              <Chip key={g.clave} texto={g.nombre} activo={g.clave === grupo?.clave} onPress={() => { setGrupoClave(g.clave); setLugarClave(undefined); }} />
            ))}
          </View>
          {grupo && grupo.lugares.length > 1 ? (
            <View style={styles.fila}>
              {grupo.lugares.map((l) => (
                <Chip key={l.clave} texto={l.nombre} activo={l.clave === lugar?.clave} onPress={() => setLugarClave(l.clave)} />
              ))}
            </View>
          ) : null}
        </View>

        <SelectorDia fecha={fecha} onCambio={setFecha} diasFuturos={DIAS_PRONOSTICO} />
        <ClimaAqui />

        {/* Clima actual (solo hoy; otro día lo cuenta el cartel de la escena) */}
        {clima.fuente === 'ahora' ? <ClimaActual
          temperatura={clima.actual?.temperatura}
          sensacion={clima.actual?.sensacion}
          condicion={clima.actual?.condicion}
          viento={clima.actual?.viento}
          error={clima.error}
          cargando={clima.cargando}
        /> : null}

        {/* Pronóstico por horas: las próximas horas hoy, o las horas del día futuro elegido */}
        {clima.horasDelDia.length > 0 ? (
          <Tarjeta titulo={clima.fuente === 'ahora' ? 'Pronóstico' : 'Pronóstico de ese día'} dibujo="lluvia" tono="normal" orden={-1}
            ayuda="Cómo va a estar el clima en las próximas horas. Útil para saber si puede llover y parar la producción.">
            <TiraHoras pronostico={clima.horasDelDia} compu={compu} />
          </Tarjeta>
        ) : null}

        {resumen.error
          ? <Text style={[styles.cuerpo, { color: t.alerta }]}>No pude cargar: {resumen.error}</Text>
          : null}

        {!r || r.horas_jornada === 0 ? (
          <Tarjeta dibujo="reloj" titulo={resumen.cargando ? 'Cargando…' : 'Sin datos este día'}
            explica={resumen.cargando ? undefined : fecha > hoy() ? 'Este día todavía no llegó: arriba ves su pronóstico.' : 'Todavía nadie cargó la jornada de este día por Telegram.'}>
            <View />
          </Tarjeta>
        ) : compu ? (
          <View style={styles.columnas}>
            <View style={styles.izquierda}>{produccion}{jornada}</View>
            <View style={styles.derecha}>{movimiento}{stock}{alerta}</View>
          </View>
        ) : (
          <>{produccion}{jornada}{movimiento}{stock}{alerta}</>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  contenido: { paddingHorizontal: 16, paddingBottom: 48, gap: 16 },
  contenidoCompu: { paddingHorizontal: 32, maxWidth: ANCHO_COMPU + 280, alignSelf: 'center', width: '100%' },
  cabeceraFecha: { gap: 6, paddingTop: 12 },
  fecha: { fontFamily: Fuentes.textoFuerte, fontSize: 18, lineHeight: 24, textTransform: 'capitalize' },
  fila: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  columnas: { flexDirection: 'row', gap: 16, alignItems: 'flex-start' },
  izquierda: { flex: 1.35, gap: 16 },
  derecha: { flex: 1, gap: 16 },
  cuerpo: { fontFamily: Fuentes.textoFuerte, fontSize: 18, lineHeight: 26 },
  grande: { fontFamily: Fuentes.display, letterSpacing: -1, fontVariant: ['tabular-nums'] },
  stock: { gap: 8 },
  stockTexto: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  material: { fontFamily: Fuentes.display, fontSize: 26, textTransform: 'uppercase' },
  climaFila: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  climaIcono: { fontSize: 42 },
  climaTemp: { fontFamily: Fuentes.display, fontSize: 48, letterSpacing: -1, fontVariant: ['tabular-nums'] },
  tiraScroll: { marginHorizontal: -4 },
  tiraFila: { flexDirection: 'row', gap: 8, paddingHorizontal: 4, paddingVertical: 4 },
  celda: { borderRadius: 12, borderWidth: 1, padding: 10, alignItems: 'center', minWidth: 68, gap: 4 },
  celdaHora: { fontFamily: Fuentes.textoFuerte, fontSize: 12 },
  celdaIcono: { fontSize: 20 },
  celdaTemp: { fontFamily: Fuentes.display, fontSize: 20, fontVariant: ['tabular-nums'] },
  celdaLluvia: { fontFamily: Fuentes.texto, fontSize: 11 },
});
