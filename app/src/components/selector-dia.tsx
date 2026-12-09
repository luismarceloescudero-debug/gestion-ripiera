import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icono } from '@/components/icono';
import { Fuentes } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { hoy } from '@/lib/consultas';
import { formatearFecha, moverDia } from '@/lib/formato';

export function SelectorDia({ fecha, onCambio }: { fecha: string; onCambio: (f: string) => void }) {
  const t = useTheme();
  const esHoy = fecha >= hoy();
  const flecha = (cual: 'atras' | 'adelante', destino: string, apagada = false) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={cual === 'atras' ? 'Día anterior' : 'Día siguiente'}
      disabled={apagada}
      onPress={() => onCambio(destino)}
      style={({ pressed }) => [styles.flecha, { borderColor: t.borde, backgroundColor: t.backgroundElement, opacity: apagada ? 0.3 : pressed ? 0.7 : 1 }]}>
      <Icono nombre={cual} tamano={22} color={t.text} />
    </Pressable>
  );
  return (
    <View style={styles.fila}>
      {flecha('atras', moverDia(fecha, -1))}
      <Text style={[styles.fecha, { color: t.text }]}>{formatearFecha(fecha)}</Text>
      {flecha('adelante', moverDia(fecha, 1), esHoy)}
    </View>
  );
}

const styles = StyleSheet.create({
  fila: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  fecha: { fontFamily: Fuentes.display, fontSize: 32, flex: 1, textAlign: 'center', textTransform: 'uppercase', letterSpacing: 0.4 },
  flecha: { width: 48, height: 48, borderRadius: 14, borderCurve: 'continuous', borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
});
