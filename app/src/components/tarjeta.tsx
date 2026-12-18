import { createContext, useContext, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, ReduceMotion } from 'react-native-reanimated';

import { DetalleTarjeta } from '@/components/detalle-tarjeta';
import { Dibujo, type NombreDibujo } from '@/components/dibujo';
import { usePaleta } from '@/components/paleta';
import { Fuentes, type PaletaChapas } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** Chapas de color sólido (texto oscuro) y tarjetas oscuras (texto claro). */
export type Tono = 'normal' | 'alerta' | 'ok' | 'aviso' | 'papel' | 'amarillo' | 'celeste' | 'verde' | 'naranja' | 'rojo';

type Colores = { fondo: string; texto: string; suave: string; titulo: string; dibujo: string; acento: string; borde: string; claro: boolean };

/** Colores de la tarjeta que contiene al hijo: así el texto siempre se lee (oscuro sobre chapa clara, claro sobre oscura). */
const TonoCtx = createContext<Colores | null>(null);
export function useTono(): Colores {
  const t = useTheme();
  const c = useContext(TonoCtx);
  return c ?? { fondo: t.backgroundElement, texto: t.text, suave: t.textSecondary, titulo: t.text, dibujo: t.text, acento: t.acento, borde: t.borde, claro: false };
}

function coloresDe(tono: Tono, t: ReturnType<typeof useTheme>, p: PaletaChapas): Colores {
  const claras: Record<string, string> = { papel: p.papel, amarillo: p.amarillo, celeste: p.celeste, verde: p.verde, naranja: p.naranja, rojo: p.rojo };
  const clara = claras[tono];
  if (clara) {
    return { fondo: clara, texto: p.tinta, suave: 'rgba(20,24,31,0.74)', titulo: p.tinta, dibujo: p.tinta, acento: tono === 'papel' ? p.naranja : p.tinta, borde: 'transparent', claro: true };
  }
  const fondo = { normal: t.backgroundElement, alerta: t.alertaSuave, ok: t.okSuave, aviso: t.avisoSuave }[tono as 'normal'];
  const acento = { normal: t.acento, alerta: t.alerta, ok: t.ok, aviso: t.aviso }[tono as 'normal'];
  return { fondo, texto: t.text, suave: t.textSecondary, titulo: acento === t.acento ? t.text : acento, dibujo: t.text, acento, borde: t.borde, claro: false };
}

/**
 * Chapa de una sección: título en rotulación condensada, un dibujo técnico, una frase que explica en simple qué se mira
 * y un botón "?" que abre un globo con la explicación para principiantes.
 * Entra con una animación corta, escalonada por `orden`, que se apaga si el sistema pide menos movimiento.
 */
export function Tarjeta({
  titulo, explica, ayuda, dibujo, tono = 'normal', orden = 0, detalle, children,
}: { titulo?: string; explica?: string; ayuda?: string; dibujo?: NombreDibujo; tono?: Tono; orden?: number; detalle?: React.ReactNode; children: React.ReactNode }) {
  const t = useTheme();
  const { chapas } = usePaleta();
  const c = coloresDe(tono, t, chapas);
  const [abierta, setAbierta] = useState(false);
  const [verDetalle, setVerDetalle] = useState(false);
  const [altoCabecera, setAltoCabecera] = useState(48);
  const conDetalle = Boolean(detalle && titulo);
  return (
    <TonoCtx.Provider value={c}>
      <Animated.View
        entering={FadeInDown.delay(orden * 70).duration(420).reduceMotion(ReduceMotion.System)}
        style={[styles.caja, { backgroundColor: c.fondo, borderColor: c.borde, borderWidth: c.claro ? 0 : 1 }]}>
        <Pressable
          disabled={!conDetalle}
          accessibilityRole={conDetalle ? 'button' : undefined}
          accessibilityLabel={conDetalle ? `Ver el detalle de ${titulo}` : undefined}
          onPress={() => setVerDetalle(true)}
          style={styles.interior}>
        {titulo ? (
          <View style={styles.cabecera} onLayout={(e) => setAltoCabecera(e.nativeEvent.layout.height)}>
            {dibujo ? <Dibujo nombre={dibujo} tamano={48} trazo={c.dibujo} acento={c.claro ? chapas.tinta : c.acento} /> : null}
            <View style={styles.titulos}>
              <Text accessibilityRole="header" style={[styles.titulo, { color: c.titulo }]}>{titulo}</Text>
              {explica ? <Text style={[styles.explica, { color: c.suave }]}>{explica}</Text> : null}
            </View>
            {ayuda ? <View style={styles.hueco} /> : null}
          </View>
        ) : null}
        {ayuda && abierta ? (
          <Animated.View entering={FadeIn.duration(250).reduceMotion(ReduceMotion.System)} style={[styles.globo, { backgroundColor: c.texto }]}>
            <Text style={[styles.globoTexto, { color: c.fondo }]}>{ayuda}</Text>
          </Animated.View>
        ) : null}
        {children}
        {conDetalle ? <Text style={[styles.verMas, { color: c.suave }]}>Tocá para ver el detalle ›</Text> : null}
        </Pressable>
        {titulo && ayuda ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={abierta ? 'Cerrar la explicación' : 'Explicámelo'}
            accessibilityState={{ expanded: abierta }}
            onPress={() => setAbierta((a) => !a)}
            style={({ pressed }) => [styles.ayuda, { top: 18 + Math.max(0, (altoCabecera - 40) / 2), backgroundColor: c.texto, transform: [{ scale: pressed ? 0.9 : 1 }] }]}>
            <Text style={[styles.ayudaTexto, { color: c.fondo }]}>{abierta ? '×' : '?'}</Text>
          </Pressable>
        ) : null}
      </Animated.View>
      {conDetalle ? (
        <DetalleTarjeta visible={verDetalle} titulo={titulo!} colores={c} onCerrar={() => setVerDetalle(false)}>{verDetalle ? detalle : null}</DetalleTarjeta>
      ) : null}
    </TonoCtx.Provider>
  );
}

const styles = StyleSheet.create({
  caja: { borderRadius: 22, borderCurve: 'continuous' },
  interior: { padding: 18, gap: 14 },
  verMas: { fontFamily: Fuentes.textoFuerte, fontSize: 14, lineHeight: 18, textAlign: 'right' },
  cabecera: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  titulos: { flex: 1, gap: 2 },
  titulo: { fontFamily: Fuentes.display, fontSize: 28, lineHeight: 30, letterSpacing: 0.4, textTransform: 'uppercase' },
  explica: { fontFamily: Fuentes.texto, fontSize: 16, lineHeight: 22 },
  hueco: { width: 40, height: 40 },
  ayuda: { position: 'absolute', right: 18, width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  ayudaTexto: { fontFamily: Fuentes.display, fontSize: 26, lineHeight: 28 },
  globo: { borderRadius: 16, borderCurve: 'continuous', padding: 14 },
  globoTexto: { fontFamily: Fuentes.textoFuerte, fontSize: 16, lineHeight: 23 },
});
