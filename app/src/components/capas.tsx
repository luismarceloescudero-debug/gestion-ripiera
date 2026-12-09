import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

import { useTono } from '@/components/tarjeta';
import { Capas as COLORES, Fuentes } from '@/constants/theme';

export type Capa = { valor: number; color: string; titulo: string; valorTexto: string; explica: string };

/** Color de cada material, para que "ripio" se vea siempre igual en todas las pantallas. */
export function colorMaterial(nombre: string): string {
  const n = nombre.toLowerCase();
  if (n.includes('arena')) return COLORES.arena;
  if (n.includes('granza')) return COLORES.granza;
  if (n.includes('ripio')) return COLORES.ripio;
  return COLORES.piedra;
}

const ALTO = 232;

function Franja({ c, total, orden }: { c: Capa; total: number; orden: number }) {
  const alto = useSharedValue(0);
  const destino = total > 0 ? (c.valor / total) * ALTO : 0;
  useEffect(() => {
    alto.value = withDelay(orden * 110, withTiming(destino, { duration: 600, easing: Easing.out(Easing.exp), reduceMotion: ReduceMotion.System }));
  }, [destino, orden, alto]);
  const estilo = useAnimatedStyle(() => ({ height: alto.value }));
  const tono = useTono();
  return <Animated.View style={[{ backgroundColor: c.color, borderBottomWidth: 2, borderBottomColor: tono.texto }, estilo]} />;
}

/**
 * Las horas del día como capas de terreno, dibujadas como en un plano: cuanto más gruesa la capa, más horas.
 * A la derecha, cada capa se explica con palabras simples. Se lee bien sobre la chapa de papel.
 */
export function CapasDelDia({ capas }: { capas: Capa[] }) {
  const tono = useTono();
  const visibles = capas.filter((c) => c.valor > 0);
  const total = visibles.reduce((s, c) => s + c.valor, 0);
  return (
    <View style={styles.fila}>
      <View style={[styles.columna, { borderColor: tono.texto, backgroundColor: 'rgba(20,24,31,0.08)' }]}>
        {visibles.map((c, i) => (
          <Franja key={c.titulo} c={c} total={total} orden={i} />
        ))}
      </View>
      <View style={styles.leyenda}>
        {visibles.map((c) => (
          <View key={c.titulo} style={styles.item}>
            <View style={[styles.punto, { backgroundColor: c.color, borderColor: tono.texto }]} />
            <View style={styles.itemTexto}>
              <Text style={[styles.itemTitulo, { color: tono.texto }]}>
                {c.titulo} · {c.valorTexto}
              </Text>
              <Text style={[styles.itemExplica, { color: tono.suave }]}>{c.explica}</Text>
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fila: { flexDirection: 'row', gap: 16, alignItems: 'flex-start' },
  columna: { width: 84, height: ALTO, borderRadius: 8, borderWidth: 2, overflow: 'hidden', justifyContent: 'flex-start' },
  leyenda: { flex: 1, gap: 14, minHeight: ALTO, justifyContent: 'center' },
  item: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  punto: { width: 16, height: 16, borderRadius: 3, borderWidth: 2, marginTop: 5 },
  itemTexto: { flex: 1, gap: 1 },
  itemTitulo: { fontFamily: Fuentes.display, fontSize: 26, lineHeight: 28, textTransform: 'uppercase', fontVariant: ['tabular-nums'] },
  itemExplica: { fontFamily: Fuentes.texto, fontSize: 15, lineHeight: 20 },
});
