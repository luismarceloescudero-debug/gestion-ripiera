import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeOut, ReduceMotion, ZoomIn, ZoomOut } from 'react-native-reanimated';

import { Fuentes } from '@/constants/theme';

type Colores = { fondo: string; texto: string; suave: string; titulo: string; borde: string; claro: boolean };

/**
 * Hoja de detalle de una tarjeta: se abre con un zoom (acercamiento) y se cierra con el zoom al revés.
 * Con «reducir movimiento» activado en el sistema no hay animación (ReduceMotion.System).
 */
export function DetalleTarjeta({ visible, titulo, colores, onCerrar, children }: {
  visible: boolean; titulo: string; colores: Colores; onCerrar: () => void; children: React.ReactNode;
}) {
  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onCerrar} statusBarTranslucent>
      <Animated.View entering={FadeIn.duration(180).reduceMotion(ReduceMotion.System)} exiting={FadeOut.duration(140).reduceMotion(ReduceMotion.System)} style={styles.fondo}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onCerrar} accessibilityLabel={`Cerrar el detalle de ${titulo}`} />
        <Animated.View
          entering={ZoomIn.duration(260).reduceMotion(ReduceMotion.System)}
          exiting={ZoomOut.duration(180).reduceMotion(ReduceMotion.System)}
          style={[styles.hoja, { backgroundColor: colores.fondo, borderColor: colores.borde, borderWidth: colores.claro ? 0 : 1 }]}>
          <View style={styles.cabecera}>
            <Text accessibilityRole="header" style={[styles.titulo, { color: colores.titulo }]}>{titulo}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Cerrar" onPress={onCerrar} style={[styles.cerrar, { backgroundColor: colores.texto }]}>
              <Text style={[styles.cerrarTexto, { color: colores.fondo }]}>×</Text>
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={styles.cuerpo}>{children}</ScrollView>
        </Animated.View>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fondo: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', alignItems: 'center', padding: 16 },
  hoja: { width: '100%', maxWidth: 560, maxHeight: '88%', borderRadius: 22, borderCurve: 'continuous', padding: 18, gap: 12 },
  cabecera: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  titulo: { flex: 1, fontFamily: Fuentes.display, fontSize: 28, lineHeight: 30, letterSpacing: 0.4, textTransform: 'uppercase' },
  cerrar: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  cerrarTexto: { fontFamily: Fuentes.display, fontSize: 28, lineHeight: 30 },
  cuerpo: { gap: 10, paddingBottom: 4 },
});
