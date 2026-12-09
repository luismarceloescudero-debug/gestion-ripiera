import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { Fuentes } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type ParteBarra = { valor: number; color: string; texto?: string; textoColor?: string };

function Parte({ p, total }: { p: ParteBarra; total: number }) {
  const t = useTheme();
  const ancho = useSharedValue(0);
  const destino = total > 0 ? (p.valor / total) * 100 : 0;
  useEffect(() => {
    ancho.value = withTiming(destino, { duration: 650, easing: Easing.out(Easing.exp), reduceMotion: ReduceMotion.System });
  }, [destino, ancho]);
  const estilo = useAnimatedStyle(() => ({ width: `${ancho.value}%` }));
  return (
    <Animated.View style={[styles.parte, { backgroundColor: p.color }, estilo]}>
      {p.texto ? <Text numberOfLines={1} style={[styles.texto, { color: p.textoColor ?? t.background }]}>{p.texto}</Text> : null}
    </Animated.View>
  );
}

/** Barra horizontal dividida en partes proporcionales a su valor; las partes crecen al aparecer. */
export function Barra({ partes }: { partes: ParteBarra[] }) {
  const t = useTheme();
  const visibles = partes.filter((p) => p.valor > 0);
  const total = visibles.reduce((s, p) => s + p.valor, 0);
  return (
    <View style={[styles.barra, { backgroundColor: t.background, borderColor: t.borde }]}>
      {visibles.map((p, i) => (
        <Parte key={i} p={p} total={total} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  barra: { flexDirection: 'row', height: 52, borderRadius: 14, borderCurve: 'continuous', borderWidth: 1, overflow: 'hidden' },
  parte: { alignItems: 'center', justifyContent: 'center', height: '100%' },
  texto: { fontFamily: Fuentes.display, fontSize: 24, paddingHorizontal: 6, fontVariant: ['tabular-nums'] },
});
