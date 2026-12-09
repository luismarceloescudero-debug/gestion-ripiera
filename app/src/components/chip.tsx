import { Pressable, StyleSheet, Text, View } from 'react-native';

import { usePaleta } from '@/components/paleta';
import { Fuentes } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** Botón tipo filtro: chapa de color con letra oscura cuando está activo; rebota un poco al tocarlo. */
export function Chip({ texto, activo, onPress }: { texto: string; activo: boolean; onPress: () => void }) {
  const t = useTheme();
  const { chapas } = usePaleta();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: activo }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        { borderColor: activo ? chapas.amarillo : t.borde, backgroundColor: activo ? chapas.amarillo : t.backgroundElement, opacity: pressed ? 0.8 : 1, transform: [{ scale: pressed ? 0.94 : 1 }] },
      ]}>
      <Text style={[styles.texto, { color: activo ? chapas.tinta : t.text }]}>{texto}</Text>
    </Pressable>
  );
}

type Tono = 'ok' | 'alerta' | 'aviso' | 'neutro';

/** Etiqueta chica de estado (no es un botón). */
export function Etiqueta({ texto, tono }: { texto: string; tono: Tono }) {
  const t = useTheme();
  const fondo = { ok: t.okSuave, alerta: t.alertaSuave, aviso: t.avisoSuave, neutro: t.backgroundSelected }[tono];
  const color = { ok: t.ok, alerta: t.alerta, aviso: t.aviso, neutro: t.textSecondary }[tono];
  return (
    <View style={[styles.etiqueta, { backgroundColor: fondo }]}>
      <Text style={[styles.etiquetaTexto, { color }]}>{texto}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: { borderWidth: 2, borderRadius: 10, borderCurve: 'continuous', paddingVertical: 8, paddingHorizontal: 18, minHeight: 44, justifyContent: 'center' },
  texto: { fontFamily: Fuentes.display, fontSize: 22, letterSpacing: 0.4, textTransform: 'uppercase' },
  etiqueta: { alignSelf: 'flex-start', borderRadius: 6, paddingVertical: 3, paddingHorizontal: 10 },
  etiquetaTexto: { fontFamily: Fuentes.displayMedio, fontSize: 17, letterSpacing: 0.4, textTransform: 'uppercase' },
});
