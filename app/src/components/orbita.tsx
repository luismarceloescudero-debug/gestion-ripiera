import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { ReduceMotion, ZoomIn } from 'react-native-reanimated';

import { useTono } from '@/components/tarjeta';
import { Fuentes } from '@/constants/theme';
import type { Sat } from '@/lib/mapa';

/**
 * Un nivel del recorrido: el dato tocado grande al centro y una sola corona de íconos (máx. 8) con lo que sigue.
 * Tocar un ícono acerca un nivel. Con «reducir movimiento» no hay animación (ReduceMotion.System).
 */
export function Orbita({ icono, etiqueta, sats, onElegir }: { icono: string; etiqueta: string; sats: Sat[]; onElegir: (s: Sat) => void }) {
  const c = useTono();
  const [ancho, setAncho] = useState(0);
  if (sats.length === 0) return null;
  const lado = Math.min(ancho || 320, 420);
  const radio = lado * 0.34;
  const centro = lado * 0.27;
  const sat = Math.max(52, lado * 0.17);
  return (
    <View onLayout={(e) => setAncho(e.nativeEvent.layout.width)} style={styles.marco}>
      <View style={{ width: lado, height: lado }}>
        <View style={[styles.corona, { width: radio * 2, height: radio * 2, left: lado / 2 - radio, top: lado / 2 - radio, borderColor: c.borde }]} />
        <View accessibilityLabel={etiqueta} style={[styles.centro, { width: centro, height: centro, left: lado / 2 - centro / 2, top: lado / 2 - centro / 2, backgroundColor: c.fondo, borderColor: c.texto }]}>
          <Text style={{ fontSize: centro * 0.46 }}>{icono}</Text>
        </View>
        {sats.map((s, i) => {
          const a = -Math.PI / 2 + (i * 2 * Math.PI) / sats.length;
          const x = lado / 2 + radio * Math.cos(a);
          const y = lado / 2 + radio * Math.sin(a);
          return (
            <Animated.View key={`${s.nodo.k}-${s.etiqueta}-${i}`} entering={ZoomIn.delay(60 + i * 35).duration(220).reduceMotion(ReduceMotion.System)}
              style={[styles.sat, { left: x - 48, top: y - sat / 2, width: 96 }]}>
              <Pressable accessibilityRole="button" accessibilityLabel={`Abrir ${s.etiqueta}${s.dato ? `, ${s.dato}` : ''}`} onPress={() => onElegir(s)} style={styles.toque}>
                <View style={[styles.bola, { width: sat, height: sat, borderRadius: sat / 2, borderColor: c.texto, backgroundColor: c.fondo }]}>
                  <Text style={{ fontSize: sat * 0.44 }}>{s.icono}</Text>
                </View>
                <Text numberOfLines={1} style={[styles.etiqueta, { color: c.texto }]}>{s.etiqueta}</Text>
                {s.dato ? <Text numberOfLines={1} style={[styles.dato, { color: c.suave }]}>{s.dato}</Text> : null}
              </Pressable>
            </Animated.View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  marco: { alignItems: 'center', alignSelf: 'stretch', paddingVertical: 4 },
  corona: { position: 'absolute', borderRadius: 999, borderWidth: 1, opacity: 0.5 },
  centro: { position: 'absolute', borderRadius: 999, borderWidth: 4, alignItems: 'center', justifyContent: 'center' },
  sat: { position: 'absolute', alignItems: 'center' },
  toque: { alignItems: 'center', minWidth: 48, minHeight: 48 },
  bola: { borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  etiqueta: { fontFamily: Fuentes.textoFuerte, fontSize: 13, lineHeight: 16, marginTop: 2, textAlign: 'center' },
  dato: { fontFamily: Fuentes.textoFuerte, fontSize: 12, lineHeight: 14, textAlign: 'center' },
});
