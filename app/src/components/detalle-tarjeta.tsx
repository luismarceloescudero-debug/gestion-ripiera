import { createContext, useContext, useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeOut, ReduceMotion, ZoomIn, ZoomOut } from 'react-native-reanimated';

import { Fuentes } from '@/constants/theme';

type Colores = { fondo: string; texto: string; suave: string; titulo: string; borde: string; claro: boolean };
type Paso = { titulo: string; nodo: React.ReactNode };

const NavCtx = createContext<((titulo: string, nodo: React.ReactNode) => void) | null>(null);
/** Para abrir un nivel más adentro (un equipo, un destino, una hora…): `ir('VL-09', <VistaEquipo … />)`. */
export const useIr = () => useContext(NavCtx);

/**
 * Hoja de detalle de una tarjeta: se abre con un zoom y cada enlace que se toca acerca un nivel más (zoom hiperbólico),
 * hasta el último dato. Arriba queda el camino («Viajes y consumos › VL-09 › a las 07:30») para volver a cualquier nivel.
 * Con «reducir movimiento» en el sistema no hay animación (ReduceMotion.System).
 */
export function DetalleTarjeta({ visible, titulo, colores, onCerrar, children }: {
  visible: boolean; titulo: string; colores: Colores; onCerrar: () => void; children: React.ReactNode;
}) {
  const [pila, setPila] = useState<Paso[]>([]);
  useEffect(() => { if (!visible) setPila([]); }, [visible]);
  const actual = pila.length > 0 ? pila[pila.length - 1] : null;
  const camino = [titulo, ...pila.map((p) => p.titulo)];
  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={() => (pila.length > 0 ? setPila(pila.slice(0, -1)) : onCerrar())} statusBarTranslucent>
      <Animated.View entering={FadeIn.duration(180).reduceMotion(ReduceMotion.System)} exiting={FadeOut.duration(140).reduceMotion(ReduceMotion.System)} style={styles.fondo}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onCerrar} accessibilityLabel={`Cerrar el detalle de ${titulo}`} />
        <Animated.View
          entering={ZoomIn.duration(260).reduceMotion(ReduceMotion.System)}
          exiting={ZoomOut.duration(180).reduceMotion(ReduceMotion.System)}
          style={[styles.hoja, { backgroundColor: colores.fondo, borderColor: colores.borde, borderWidth: colores.claro ? 0 : 1 }]}>
          <View style={styles.cabecera}>
            {pila.length > 0 ? (
              <Pressable accessibilityRole="button" accessibilityLabel="Volver un nivel" onPress={() => setPila(pila.slice(0, -1))} style={[styles.boton, { borderColor: colores.texto, borderWidth: 2 }]}>
                <Text style={[styles.botonTexto, { color: colores.texto }]}>‹</Text>
              </Pressable>
            ) : null}
            <Text accessibilityRole="header" numberOfLines={2} style={[styles.titulo, { color: colores.titulo }]}>{actual ? actual.titulo : titulo}</Text>
            {pila.length > 1 ? (
              <Pressable accessibilityRole="button" accessibilityLabel="Inicio: volver a la tarjeta" onPress={() => setPila([])} style={[styles.boton, { borderColor: colores.texto, borderWidth: 2 }]}>
                <Text style={[styles.botonTexto, { color: colores.texto, fontSize: 22 }]}>⌂</Text>
              </Pressable>
            ) : null}
            <Pressable accessibilityRole="button" accessibilityLabel="Cerrar" onPress={onCerrar} style={[styles.boton, { backgroundColor: colores.texto }]}>
              <Text style={[styles.botonTexto, { color: colores.fondo }]}>×</Text>
            </Pressable>
          </View>
          {camino.length > 1 ? (
            <View style={styles.camino}>
              {camino.map((c, i) => (
                <Pressable key={`${i}-${c}`} disabled={i === camino.length - 1} accessibilityRole="button" accessibilityLabel={`Volver a ${c}`}
                  onPress={() => setPila(pila.slice(0, i))} style={styles.migaja}>
                  <Text style={[styles.migajaTexto, { color: i === camino.length - 1 ? colores.texto : colores.suave }]}>{c}{i < camino.length - 1 ? ' ›' : ''}</Text>
                </Pressable>
              ))}
            </View>
          ) : null}
          <NavCtx.Provider value={(t, n) => setPila((p) => [...p, { titulo: t, nodo: n }])}>
            <ScrollView contentContainerStyle={styles.cuerpo}>
              <Animated.View key={pila.length} entering={pila.length > 0 ? ZoomIn.duration(220).reduceMotion(ReduceMotion.System) : undefined} style={styles.nivel}>
                {actual ? actual.nodo : children}
              </Animated.View>
            </ScrollView>
          </NavCtx.Provider>
        </Animated.View>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fondo: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', alignItems: 'center', padding: 16 },
  hoja: { width: '100%', maxWidth: 560, maxHeight: '88%', borderRadius: 22, borderCurve: 'continuous', padding: 18, gap: 10 },
  cabecera: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  titulo: { flex: 1, fontFamily: Fuentes.display, fontSize: 28, lineHeight: 30, letterSpacing: 0.4, textTransform: 'uppercase' },
  boton: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  botonTexto: { fontFamily: Fuentes.display, fontSize: 28, lineHeight: 30 },
  camino: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' },
  migaja: { paddingVertical: 6, paddingRight: 6, minHeight: 32, justifyContent: 'center' },
  migajaTexto: { fontFamily: Fuentes.textoFuerte, fontSize: 14, lineHeight: 18 },
  cuerpo: { paddingBottom: 4 },
  nivel: { gap: 10 },
});
