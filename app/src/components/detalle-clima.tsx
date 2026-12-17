import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Fuentes } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { CondicionClima, PronósticoHora } from '@/lib/clima';

export const ICONOS_CONDICION: Record<CondicionClima, string> = {
  despejado: '☀', nublado: '☁', lluvia: '🌧', viento: '💨', tormenta: '⛈', niebla: '🌫', nieve: '❄',
};

export function formatearHoraLocal(d: Date): string {
  return d.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'America/Argentina/Mendoza' });
}

/** Detalle del clima hora por hora del día elegido (se abre al tocar la escena). */
export function DetalleClima({ visible, titulo, horas, onCerrar }: { visible: boolean; titulo: string; horas: PronósticoHora[]; onCerrar: () => void }) {
  const t = useTheme();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCerrar}>
      <Pressable style={styles.fondo} onPress={onCerrar} accessibilityLabel="Cerrar el detalle del clima">
        <Pressable style={[styles.hoja, { backgroundColor: t.background, borderColor: t.borde }]} onPress={() => undefined}>
          <Text style={[styles.titulo, { color: t.text }]} accessibilityRole="header">{titulo}</Text>
          {horas.length === 0 ? (
            <Text style={[styles.vacio, { color: t.textSecondary }]}>Todavía no hay clima hora por hora de este día.</Text>
          ) : (
            <ScrollView style={styles.lista}>
              <View style={styles.cabecera}>
                <Text style={[styles.col, styles.hora, { color: t.textSecondary }]}>Hora</Text>
                <Text style={[styles.col, styles.icono]}> </Text>
                <Text style={[styles.col, styles.num, { color: t.textSecondary }]}>Temp.</Text>
                <Text style={[styles.col, styles.num, { color: t.textSecondary }]}>Lluvia</Text>
                <Text style={[styles.col, styles.num, { color: t.textSecondary }]}>Viento</Text>
              </View>
              {horas.map((h) => (
                <View key={h.hora.getTime()} style={[styles.fila, { borderColor: t.borde }]}>
                  <Text style={[styles.col, styles.hora, { color: t.text }]}>{formatearHoraLocal(h.hora)}</Text>
                  <Text style={[styles.col, styles.icono]}>{ICONOS_CONDICION[h.condicion]}</Text>
                  <Text style={[styles.col, styles.num, { color: t.text }]}>{h.temperatura}°</Text>
                  <Text style={[styles.col, styles.num, { color: h.lluvia > 0 ? t.acento : t.textSecondary }]}>{h.lluvia > 0 ? `${h.lluvia.toFixed(1)} mm` : '—'}</Text>
                  <Text style={[styles.col, styles.num, { color: t.text }]}>{h.viento} km/h</Text>
                </View>
              ))}
            </ScrollView>
          )}
          <Pressable onPress={onCerrar} style={[styles.cerrar, { borderColor: t.borde }]} accessibilityRole="button">
            <Text style={[styles.cerrarTxt, { color: t.text }]}>Cerrar</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fondo: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'center', alignItems: 'center', padding: 16 },
  hoja: { width: '100%', maxWidth: 480, maxHeight: '85%', borderRadius: 16, borderWidth: 1, padding: 16, gap: 10 },
  titulo: { fontFamily: Fuentes.display, fontSize: 22 },
  vacio: { fontFamily: Fuentes.texto, fontSize: 15, paddingVertical: 12 },
  lista: { flexGrow: 0 },
  cabecera: { flexDirection: 'row', paddingBottom: 4 },
  fila: { flexDirection: 'row', alignItems: 'center', paddingVertical: 7, borderTopWidth: StyleSheet.hairlineWidth },
  col: { fontFamily: Fuentes.texto, fontSize: 15, fontVariant: ['tabular-nums'] },
  hora: { width: 56 },
  icono: { width: 34, fontSize: 18 },
  num: { flex: 1, textAlign: 'right' },
  cerrar: { alignSelf: 'flex-end', borderWidth: 1, borderRadius: 10, paddingVertical: 8, paddingHorizontal: 18, minHeight: 44, justifyContent: 'center' },
  cerrarTxt: { fontFamily: Fuentes.texto, fontSize: 15 },
});
