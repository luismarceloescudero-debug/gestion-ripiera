import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Fuentes, PALETAS, type NombrePaleta, type PaletaChapas } from '@/constants/theme';
import { useModoTema, type ModoTema } from '@/hooks/tema';

const CLAVE = 'ripiera.paleta';
type Valor = { nombre: NombrePaleta; chapas: PaletaChapas; elegir: (n: NombrePaleta) => void };
const Ctx = createContext<Valor>({ nombre: 'cantera', chapas: PALETAS.cantera.chapas, elegir: () => {} });

/** La paleta elegida por la persona; se recuerda entre una vez y otra. Si no se puede guardar, igual funciona. */
export function PaletaProvider({ children }: { children: React.ReactNode }) {
  const [nombre, setNombre] = useState<NombrePaleta>('cantera');
  useEffect(() => {
    AsyncStorage.getItem(CLAVE)
      .then((v) => { if (v && v in PALETAS) setNombre(v as NombrePaleta); })
      .catch(() => {});
  }, []);
  const elegir = useCallback((n: NombrePaleta) => {
    setNombre(n);
    AsyncStorage.setItem(CLAVE, n).catch(() => {});
  }, []);
  const valor = useMemo(() => ({ nombre, chapas: PALETAS[nombre].chapas, elegir }), [nombre, elegir]);
  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>;
}

export const usePaleta = () => useContext(Ctx);

/** Muestras de color para probar las otras combinaciones. */
export function SelectorPaleta() {
  const { nombre, elegir } = usePaleta();
  return (
    <View style={styles.fila} accessibilityRole="radiogroup">
      <Text style={styles.titulo}>COLORES</Text>
      {(Object.keys(PALETAS) as NombrePaleta[]).map((n) => {
        const c = PALETAS[n].chapas;
        const activa = n === nombre;
        return (
          <Pressable
            key={n}
            accessibilityRole="radio"
            accessibilityLabel={`Colores ${PALETAS[n].etiqueta}`}
            accessibilityState={{ selected: activa }}
            onPress={() => elegir(n)}
            style={({ pressed }) => [styles.muestra, { borderColor: activa ? '#ffffff' : 'transparent', transform: [{ scale: pressed ? 0.92 : 1 }] }]}>
            <View style={[styles.mitad, { backgroundColor: c.amarillo }]} />
            <View style={[styles.mitad, { backgroundColor: c.celeste }]} />
            <View style={[styles.mitad, { backgroundColor: c.papel }]} />
          </Pressable>
        );
      })}
    </View>
  );
}

const MODOS: { id: ModoTema; etiqueta: string }[] = [
  { id: 'claro', etiqueta: '☀' },
  { id: 'auto', etiqueta: 'A' },
  { id: 'oscuro', etiqueta: '◑' },
];

/** Botones Claro / Automático / Oscuro para elegir el tema. */
export function SelectorTema() {
  const { modo, elegir } = useModoTema();
  return (
    <View style={styles.fila} accessibilityRole="radiogroup">
      {MODOS.map((m) => {
        const activo = m.id === modo;
        return (
          <Pressable
            key={m.id}
            accessibilityRole="radio"
            accessibilityLabel={`Tema ${m.etiqueta}`}
            accessibilityState={{ selected: activo }}
            onPress={() => elegir(m.id)}
            style={({ pressed }) => [
              styles.botonTema,
              activo && styles.botonTemaActivo,
              { transform: [{ scale: pressed ? 0.92 : 1 }] },
            ]}>
            <Text style={[styles.botonTemaTexto, activo && styles.botonTemaTextoActivo]}>{m.etiqueta}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  fila: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  titulo: { fontFamily: Fuentes.displayMedio, fontSize: 14, letterSpacing: 0.8, color: '#a9b6c6', marginRight: 4 },
  muestra: { width: 40, height: 28, borderRadius: 8, borderWidth: 2, flexDirection: 'row', overflow: 'hidden' },
  mitad: { flex: 1 },
  botonTema: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: 'rgba(128,128,128,0.3)' },
  botonTemaActivo: { backgroundColor: 'rgba(255,255,255,0.15)', borderColor: 'rgba(255,255,255,0.6)' },
  botonTemaTexto: { fontFamily: Fuentes.textoFuerte, fontSize: 16, color: '#a9b6c6' },
  botonTemaTextoActivo: { color: '#ffffff' },
});
