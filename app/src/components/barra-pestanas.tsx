import type { Tabs } from 'expo-router';
import { useEffect, useRef, useState, type ComponentProps, type ComponentRef } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { usePaleta } from '@/components/paleta';
import { Fuentes } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { desplazamientoPestana } from '@/lib/pestanas';

export const ANCHO_PESTANA = 84;
/** Lo que recibe la barra de pestañas de expo-router (sin depender de @react-navigation directo). */
type BarraProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

/** Barra de pestañas del celular: se desplaza hacia el costado y cada pestaña tiene ancho fijo (con 10 no entran apretadas). */
export function BarraPestanas({ state, descriptors, navigateToTab, insets }: BarraProps) {
  const t = useTheme();
  const { chapas } = usePaleta();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const [visible, setVisible] = useState(0);

  useEffect(() => {
    if (visible > 0) scroll.current?.scrollTo({ x: desplazamientoPestana(state.index, ANCHO_PESTANA, state.routes.length, visible), animated: true });
  }, [state.index, state.routes.length, visible]);

  return (
    <View onLayout={(e) => setVisible(e.nativeEvent.layout.width)} style={{ backgroundColor: t.backgroundElement, borderTopColor: t.borde, borderTopWidth: 1, paddingBottom: insets.bottom }}>
      <ScrollView ref={scroll} horizontal showsHorizontalScrollIndicator={false} accessibilityRole="tablist">
        {state.routes.map((ruta, i) => {
          const { options } = descriptors[ruta.key];
          const activa = state.index === i;
          const color = activa ? chapas.amarillo : t.textSecondary;
          return (
            <Pressable
              key={ruta.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: activa }}
              accessibilityLabel={options.title}
              onPress={() => { if (!activa) navigateToTab(ruta.key); }}
              style={[styles.pestana, activa && { backgroundColor: 'rgba(255,255,255,0.08)' }]}>
              {options.tabBarIcon?.({ focused: activa, color, size: 28 })}
              <Text numberOfLines={1} style={[styles.rotulo, { color }]}>{options.title}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  pestana: { width: ANCHO_PESTANA, alignItems: 'center', justifyContent: 'center', gap: 2, paddingVertical: 8 },
  rotulo: { fontFamily: Fuentes.displayMedio, fontSize: 13, textTransform: 'uppercase', letterSpacing: 0.3 },
});
