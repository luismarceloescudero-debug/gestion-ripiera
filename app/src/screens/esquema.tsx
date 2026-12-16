import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useMemo, useRef, useState } from 'react';
import { PanResponder, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, { Line, Polygon, Text as SvgText } from 'react-native-svg';

import { Chip } from '@/components/chip';
import { usePaleta } from '@/components/paleta';
import { Pantalla, useEsCompu } from '@/components/pantalla';
import { Fuentes } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { ALTO, ANCHO, ESQUEMA_INICIAL, agregarFlecha, borrarFlecha, invertirFlecha, leerGuardado, moverCaja, puntoDeBorde, type Caja, type Esquema } from '@/lib/esquema';

const CLAVE = 'ripiera.esquema';
type Modo = 'mover' | 'flecha';

export function EsquemaProceso() {
  const t = useTheme();
  const { chapas } = usePaleta();
  const compu = useEsCompu();
  const [esquema, setEsquema] = useState<Esquema>(ESQUEMA_INICIAL);
  const [cargado, setCargado] = useState(false);
  const [modo, setModo] = useState<Modo>('mover');
  const [origen, setOrigen] = useState<string | null>(null);
  const [elegida, setElegida] = useState<string | null>(null);
  const [confirmar, setConfirmar] = useState(false);
  const [anchoVisible, setAnchoVisible] = useState(0);
  const [cerca, setCerca] = useState(!compu);

  useEffect(() => {
    AsyncStorage.getItem(CLAVE).then((g) => setEsquema(leerGuardado(g))).catch(() => {}).finally(() => setCargado(true));
  }, []);
  useEffect(() => {
    if (cargado) AsyncStorage.setItem(CLAVE, JSON.stringify(esquema)).catch(() => {});
  }, [esquema, cargado]);

  const ajustada = anchoVisible ? Math.min(1, anchoVisible / ANCHO) : 0.5;
  const escala = cerca ? Math.max(ajustada, 0.62) : ajustada;
  const color = { origen: chapas.naranja, planta: chapas.amarillo, equipo: chapas.celeste, lavado: chapas.verde, pileta: chapas.verde, acopio: chapas.papel };
  const nombre = (id: string) => esquema.cajas.find((c) => c.id === id)?.nombre ?? id;

  const tocarCaja = (id: string) => {
    if (modo !== 'flecha') return;
    if (!origen) return setOrigen(id);
    setEsquema((e) => agregarFlecha(e, origen, id));
    setOrigen(null);
  };
  const cambiarModo = (m: Modo) => { setModo(m); setOrigen(null); setElegida(null); };

  const ayuda = modo === 'mover'
    ? 'Arrastrá una caja para moverla. Tocá el punto de una flecha para invertirla o borrarla.'
    : origen ? `Desde «${nombre(origen)}»: ahora tocá la caja de destino.` : 'Tocá la caja donde EMPIEZA la flecha.';
  const flechaElegida = esquema.flechas.find((f) => f.id === elegida);

  return (
    <Pantalla titulo="Esquema" explica="El proceso de la Ripiera. Movelo y corregí las flechas: se guarda solo, en este aparato.">
      <View style={styles.fila}>
        <Chip texto="Mover cajas" activo={modo === 'mover'} onPress={() => cambiarModo('mover')} />
        <Chip texto="Agregar flecha" activo={modo === 'flecha'} onPress={() => cambiarModo('flecha')} />
        <Chip texto={cerca ? 'Ver todo' : 'Acercar'} activo={false} onPress={() => setCerca(!cerca)} />
      </View>
      <Text style={[styles.ayuda, { color: t.text }]}>{ayuda}</Text>
      {/* Siempre visible, para que el dibujo no salte al elegir una flecha. */}
      <View style={[styles.panel, { borderColor: flechaElegida ? chapas.amarillo : t.borde, backgroundColor: t.backgroundElement }]}>
        <Text style={[styles.ayuda, { color: flechaElegida ? t.text : t.textSecondary }]}>
          {flechaElegida ? `Flecha: ${nombre(flechaElegida.desde)} → ${nombre(flechaElegida.hasta)}` : 'Ninguna flecha elegida'}
        </Text>
        <View style={[styles.fila, { opacity: flechaElegida ? 1 : 0.4 }]} pointerEvents={flechaElegida ? 'auto' : 'none'}>
          <Chip texto="Invertir" activo={false} onPress={() => flechaElegida && setEsquema((e) => invertirFlecha(e, flechaElegida.id))} />
          <Chip texto="Borrar" activo={false} onPress={() => { if (flechaElegida) setEsquema((e) => borrarFlecha(e, flechaElegida.id)); setElegida(null); }} />
          <Chip texto="Listo" activo onPress={() => setElegida(null)} />
        </View>
      </View>
      <View onLayout={(ev) => setAnchoVisible(ev.nativeEvent.layout.width)}>
        <ScrollView horizontal style={[styles.marco, { borderColor: t.borde }]}>
          <View style={{ width: ANCHO * escala, height: ALTO * escala, backgroundColor: t.backgroundElement }}>
            <Svg width={ANCHO * escala} height={ALTO * escala} style={StyleSheet.absoluteFill}>
              {esquema.flechas.map((f) => {
                const a = esquema.cajas.find((c) => c.id === f.desde)!, b = esquema.cajas.find((c) => c.id === f.hasta)!;
                const ida = esquema.flechas.some((o) => o.desde === f.hasta && o.hasta === f.desde) ? 7 : 0;
                const p1 = puntoDeBorde(a, centro(b)), p2 = puntoDeBorde(b, centro(a));
                const largo = Math.hypot(p2.x - p1.x, p2.y - p1.y) || 1, ux = (p2.x - p1.x) / largo, uy = (p2.y - p1.y) / largo;
                const n = { x: -uy * ida, y: ux * ida }, fin = { x: (p2.x + n.x) * escala, y: (p2.y + n.y) * escala };
                const punta = 14 * escala + 4, col = f.id === elegida ? chapas.amarillo : t.text;
                return [
                  <Line key={f.id} x1={(p1.x + n.x) * escala} y1={(p1.y + n.y) * escala} x2={fin.x - ux * punta} y2={fin.y - uy * punta} stroke={col} strokeWidth={f.id === elegida ? 4 : 2} />,
                  <Polygon key={f.id + 'p'} fill={col} points={`${fin.x},${fin.y} ${fin.x - ux * punta - uy * punta * 0.5},${fin.y - uy * punta + ux * punta * 0.5} ${fin.x - ux * punta + uy * punta * 0.5},${fin.y - uy * punta - ux * punta * 0.5}`} />,
                  f.rotulo ? <SvgText key={f.id + 't'} x={((p1.x + p2.x) / 2 + n.x + 8) * escala} y={((p1.y + p2.y) / 2 + n.y - 8) * escala} fill={t.textSecondary} fontSize={Math.max(11, 14 * escala)}>{f.rotulo}</SvgText> : null,
                ];
              })}
            </Svg>
            {esquema.flechas.map((f) => {
              const a = esquema.cajas.find((c) => c.id === f.desde)!, b = esquema.cajas.find((c) => c.id === f.hasta)!;
              const m = { x: (centro(a).x + centro(b).x) / 2, y: (centro(a).y + centro(b).y) / 2 };
              return (
                <Pressable key={f.id} accessibilityLabel={`Flecha ${nombre(f.desde)} a ${nombre(f.hasta)}`} onPress={() => { setModo('mover'); setElegida(f.id); }} hitSlop={10}
                  style={[styles.punto, { left: m.x * escala - 9, top: m.y * escala - 9, backgroundColor: f.id === elegida ? chapas.amarillo : t.background, borderColor: t.text }]} />
              );
            })}
            {esquema.cajas.map((c) => (
              <CajaMovil key={c.id} caja={c} escala={escala} fondo={color[c.tipo]} tinta={chapas.tinta} marcada={c.id === origen}
                alSoltar={(x, y) => setEsquema((e) => moverCaja(e, c.id, x, y))} alTocar={() => tocarCaja(c.id)} />
            ))}
          </View>
        </ScrollView>
      </View>
      <Text style={[styles.subtitulo, { color: chapas.amarillo }]}>Flechas ({esquema.flechas.length})</Text>
      {esquema.flechas.map((f) => (
        <Pressable key={f.id} onPress={() => setElegida(f.id)} style={[styles.renglon, { borderColor: f.id === elegida ? chapas.amarillo : t.borde }]}>
          <Text style={[styles.ayuda, { color: t.text }]}>{nombre(f.desde)} → {nombre(f.hasta)}{f.rotulo ? `  (${f.rotulo})` : ''}</Text>
        </Pressable>
      ))}
      <Chip texto={confirmar ? 'Tocá otra vez: vuelve al original' : 'Volver al esquema original'} activo={confirmar}
        onPress={() => { if (confirmar) { setEsquema(ESQUEMA_INICIAL); setElegida(null); } setConfirmar(!confirmar); }} />
    </Pantalla>
  );
}

const centro = (c: Caja) => ({ x: c.x + c.ancho / 2, y: c.y + c.alto / 2 });

/** Caja que se arrastra con el dedo o el mouse; si casi no se movió, cuenta como un toque. */
function CajaMovil({ caja, escala, fondo, tinta, marcada, alSoltar, alTocar }: { caja: Caja; escala: number; fondo: string; tinta: string; marcada: boolean; alSoltar: (x: number, y: number) => void; alTocar: () => void }) {
  const [arrastre, setArrastre] = useState({ dx: 0, dy: 0 });
  const ultimo = useRef({ caja, escala, alSoltar, alTocar });
  ultimo.current = { caja, escala, alSoltar, alTocar };
  const pan = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponderCapture: () => true,
    onPanResponderTerminationRequest: () => false,
    onPanResponderMove: (_, g) => setArrastre({ dx: g.dx, dy: g.dy }),
    onPanResponderRelease: (_, g) => {
      const u = ultimo.current;
      setArrastre({ dx: 0, dy: 0 });
      if (Math.abs(g.dx) + Math.abs(g.dy) < 6) return u.alTocar();
      u.alSoltar(u.caja.x + g.dx / u.escala, u.caja.y + g.dy / u.escala);
    },
    onPanResponderTerminate: () => setArrastre({ dx: 0, dy: 0 }),
  }), []);
  const letra = Math.max(11, 17 * escala);
  return (
    <View {...pan.panHandlers} accessibilityLabel={caja.nombre}
      style={[styles.caja, { left: caja.x * escala + arrastre.dx, top: caja.y * escala + arrastre.dy, width: caja.ancho * escala, height: caja.alto * escala, backgroundColor: fondo, borderColor: marcada ? '#ff3b30' : tinta, borderWidth: marcada ? 4 : 2, zIndex: arrastre.dx || arrastre.dy ? 10 : 1 }, NO_DESPLAZAR]}>
      <Text numberOfLines={2} style={{ fontFamily: Fuentes.displayMedio, fontSize: letra, lineHeight: letra * 1.05, color: tinta, textAlign: 'center' }}>{caja.nombre}</Text>
      {caja.detalle ? <Text numberOfLines={1} style={{ fontFamily: Fuentes.texto, fontSize: letra * 0.72, color: tinta, textAlign: 'center' }}>{caja.detalle}</Text> : null}
    </View>
  );
}

// En la web, que arrastrar una caja con el dedo no mueva la página.
const NO_DESPLAZAR = { touchAction: 'none', userSelect: 'none', cursor: 'grab' } as object;

const styles = StyleSheet.create({
  fila: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  ayuda: { fontFamily: Fuentes.texto, fontSize: 17, lineHeight: 23 },
  subtitulo: { fontFamily: Fuentes.display, fontSize: 28, textTransform: 'uppercase' },
  panel: { borderWidth: 2, borderRadius: 10, padding: 12, gap: 10 },
  marco: { borderWidth: 1, borderRadius: 10 },
  caja: { position: 'absolute', borderRadius: 8, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 4 },
  punto: { position: 'absolute', width: 18, height: 18, borderRadius: 9, borderWidth: 2, zIndex: 5 },
  renglon: { borderWidth: 1, borderRadius: 8, paddingVertical: 8, paddingHorizontal: 12 },
});
