import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Etiqueta } from '@/components/chip';
import { Pantalla } from '@/components/pantalla';
import { SelectorDia } from '@/components/selector-dia';
import { Tarjeta } from '@/components/tarjeta';
import { Fuentes } from '@/constants/theme';
import { useCarga } from '@/hooks/use-carga';
import { useTheme } from '@/hooks/use-theme';
import { hoy } from '@/lib/consultas';
import { formatearHoras, moverDia, numero } from '@/lib/formato';
import { armarRendimiento, type FilaRendimiento } from '@/lib/rendimiento';
import { consultas } from '@/lib/supabase';

const ESTADOS = [
  { id: 'rotura', texto: 'rota', tono: 'alerta' },
  { id: 'mantenimiento', texto: 'mantenimiento', tono: 'aviso' },
  { id: 'parado', texto: 'parada', tono: 'aviso' },
  { id: 'descanso', texto: 'desayuno y almuerzo', tono: 'neutro' },
] as const;

/** Horas reales de cada equipo y planta en un dia: sin desayuno, almuerzo ni paradas (spec horas-reales). */
export function Rendimiento() {
  const t = useTheme();
  const [fecha, setFecha] = useState(() => moverDia(hoy(), -1));
  const datos = useCarga(async () => armarRendimiento(await consultas.rendimiento(fecha)), [fecha]);
  const r = datos.datos;
  return (
    <Pantalla titulo="Rendimiento" explica="Horas reales de cada equipo: sin desayuno, almuerzo ni paradas.">
      <SelectorDia fecha={fecha} onCambio={setFecha} />
      {datos.error ? <Text style={[styles.cuerpo, { color: t.alerta }]}>No pude cargar: {datos.error}</Text> : null}
      {r && r.filas.length === 0 ? <Text style={[styles.cuerpo, { color: t.text }]}>Ese día no tiene horas cargadas por equipo.</Text> : null}
      {r?.jornadas.length ? (
        <Tarjeta titulo="Jornada" dibujo="reloj" explica="Del comienzo al fin del turno, y sin desayuno ni almuerzo.">
          {r.jornadas.map((j) => (
            <View key={j.planta} style={styles.renglon}>
              <Text style={[styles.cuerpo, { color: t.textSecondary }]}>{j.planta}</Text>
              <Text style={[styles.cuerpo, { color: t.text }]}>
                {formatearHoras(j.brutas)} → <Text style={styles.grande}>{formatearHoras(j.netas)} netas</Text>
              </Text>
            </View>
          ))}
        </Tarjeta>
      ) : null}
      {r?.filas.map((f) => <Fila key={f.quien} f={f} />)}
    </Pantalla>
  );
}

function Fila({ f }: { f: FilaRendimiento }) {
  const t = useTheme();
  const rota = (f.horas.rotura ?? 0) > 0;
  return (
    <Tarjeta tono={rota ? 'aviso' : 'normal'}>
      <View style={styles.renglon}>
        <Text style={[styles.interno, { color: t.text }]}>{f.quien}</Text>
        <Text style={[styles.grande, { color: t.text }]}>{formatearHoras(f.horas.trabajando ?? 0)}</Text>
      </View>
      <Text style={[styles.cuerpo, { color: t.textSecondary }]}>
        {[f.esPlanta ? 'produciendo' : 'trabajando', f.lugares.join(', ')].filter(Boolean).join(' · ')}
      </Text>
      <View style={styles.fila}>
        {ESTADOS.filter((e) => (f.horas[e.id] ?? 0) > 0).map((e) => (
          <Etiqueta key={e.id} texto={`${formatearHoras(f.horas[e.id]!)} ${e.texto}`} tono={e.tono} />
        ))}
      </View>
      {f.indicador ? (
        <Text style={[styles.cuerpo, { color: t.text }]}>
          <Text style={styles.grande}>{f.indicador.valor === null ? 'sin dato' : numero(f.indicador.valor)}</Text> {f.indicador.unidad} · {f.indicador.detalle}
        </Text>
      ) : null}
      {f.horometro ? (
        <Text style={[styles.cuerpo, { color: t.textSecondary }]}>
          Horómetro {f.horometro.estimado ? 'estimado' : ''}: {formatearHoras(f.horometro.horas)}
          {f.horometro.conLectura ? '' : ' (sin lectura cargada: cuenta desde el primer parte)'}
        </Text>
      ) : null}
    </Tarjeta>
  );
}

const styles = StyleSheet.create({
  fila: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  renglon: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 12, flexWrap: 'wrap' },
  interno: { fontFamily: Fuentes.display, fontSize: 26, textTransform: 'uppercase' },
  grande: { fontFamily: Fuentes.display, fontSize: 24 },
  cuerpo: { fontFamily: Fuentes.textoFuerte, fontSize: 18, lineHeight: 26 },
});
