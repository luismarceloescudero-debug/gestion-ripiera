import { ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { SelectorPaleta, SelectorTema, usePaleta } from '@/components/paleta';
import { DEMO } from '@/lib/supabase';
import { useTheme } from '@/hooks/use-theme';
import { Fuentes, MaxContentWidth } from '@/constants/theme';

/** Ancho desde el cual la app se arma como en una compu (barra lateral y columnas) y no como en un celular. */
export const ANCHO_COMPU = 900;
export const useEsCompu = () => useWindowDimensions().width >= ANCHO_COMPU;

/** Contenedor común de cada pantalla: título en rotulación, frase que explica para qué sirve, aviso de datos de ejemplo y scroll. */
export function Pantalla({ titulo, explica, children }: { titulo: string; explica?: string; children: React.ReactNode }) {
  const t = useTheme();
  const { chapas } = usePaleta();
  const compu = useEsCompu();
  const insets = useSafeAreaInsets();
  return (
    <ScrollView
      style={{ backgroundColor: t.background }}
      contentContainerStyle={[styles.contenido, { paddingTop: insets.top + 20, maxWidth: compu ? 1180 : MaxContentWidth, padding: compu ? 32 : 16 }]}>
      <View style={styles.cabecera}>
        <Text accessibilityRole="header" style={[styles.titulo, { color: chapas.amarillo, fontSize: compu ? 88 : 64, lineHeight: compu ? 88 : 64 }]}>{titulo}</Text>
        {explica ? <Text style={[styles.explica, { color: t.textSecondary }]}>{explica}</Text> : null}
      </View>
      <View style={styles.barra}>
        {DEMO ? (
          <View style={[styles.demo, { backgroundColor: chapas.celeste }]}>
            <Text style={[styles.demoTexto, { color: chapas.tinta }]}>DATOS DE EJEMPLO · PRUEBA DE VISTA PREVIA</Text>
          </View>
        ) : null}
        <SelectorTema />
        <SelectorPaleta />
      </View>
      {children}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  contenido: { paddingBottom: 48, gap: 16, width: '100%', alignSelf: 'center' },
  cabecera: { gap: 2 },
  titulo: { fontFamily: Fuentes.display, letterSpacing: 0.5, textTransform: 'uppercase' },
  explica: { fontFamily: Fuentes.texto, fontSize: 18, lineHeight: 25 },
  barra: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  demo: { alignSelf: 'flex-start', borderRadius: 6, paddingVertical: 4, paddingHorizontal: 10 },
  demoTexto: { fontFamily: Fuentes.displayMedio, fontSize: 15, letterSpacing: 0.8 },
});
