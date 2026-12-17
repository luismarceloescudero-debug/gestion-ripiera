import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { ICONOS_CONDICION } from '@/components/detalle-clima';
import { Fuentes } from '@/constants/theme';
import { useClima } from '@/hooks/use-clima';
import { useTheme } from '@/hooks/use-theme';
import { PLANTAS_COORDS } from '@/lib/clima';
import { buscarLugar } from '@/lib/lugar';
import { pedirUbicacion, type Ubicacion } from '@/lib/ubicacion';

const AVISOS = {
  permiso: 'No diste permiso para usar tu ubicación. Podés activarlo en los ajustes del navegador o del celular.',
  'no-disponible': 'Tu aparato no pudo decir dónde está. En la compu: activá la ubicación de Windows (Configuración > Privacidad y seguridad > Ubicación). En el celular: encendé el GPS y dale permiso al navegador.',
  tiempo: 'Tardó demasiado en encontrar tu ubicación. Probá de nuevo, mejor al aire libre o con el GPS encendido.',
  'sin-soporte': 'Este aparato no puede decir su ubicación.',
} as const;

/** Clima del lugar donde está el celular. Aparte de la escena (que sigue con la ubicación fija de la planta). */
function ClimaDe({ lat, lon, titulo, onCerrar }: { lat: number; lon: number; titulo: string; onCerrar: () => void }) {
  const t = useTheme();
  const c = useClima(lat, lon);
  return (
    <View style={[styles.tarjeta, { borderColor: t.borde, backgroundColor: t.backgroundElement }]}>
      <Text style={[styles.titulo, { color: t.textSecondary }]}>{titulo}</Text>
      {c.cargando ? <Text style={[styles.cuerpo, { color: t.textSecondary }]}>Buscando el clima…</Text>
        : c.error || !c.actual ? <Text style={[styles.cuerpo, { color: t.alerta }]}>No pude traer el clima de ahí.</Text>
        : <Text style={[styles.cuerpo, { color: t.text }]}>{ICONOS_CONDICION[c.actual.condicion]} {c.actual.temperatura}° · sensación {c.actual.sensacion}° · viento {c.actual.viento} km/h{c.actual.lluvia > 0 ? ` · lluvia ${c.actual.lluvia.toFixed(1)} mm` : ''}</Text>}
      <Pressable onPress={onCerrar} accessibilityRole="button" style={styles.cerrar}><Text style={[styles.cuerpo, { color: t.acento }]}>Ocultar</Text></Pressable>
    </View>
  );
}

export function ClimaAqui() {
  const t = useTheme();
  const [estado, setEstado] = useState<{ pidiendo: boolean; u?: Ubicacion }>({ pidiendo: false });
  const [lugar, setLugar] = useState<{ lat: number; lon: number; nombre: string }>();
  const [texto, setTexto] = useState('');
  const [buscando, setBuscando] = useState(false);
  const [noEncontrado, setNoEncontrado] = useState(false);
  const pedir = async () => { setEstado({ pidiendo: true }); setEstado({ pidiendo: false, u: await pedirUbicacion() }); };
  const buscar = async () => {
    setBuscando(true); setNoEncontrado(false);
    const l = await buscarLugar(texto);
    setBuscando(false);
    if (l) setLugar(l); else setNoEncontrado(true);
  };
  const cerrar = () => { setEstado({ pidiendo: false }); setLugar(undefined); setTexto(''); };
  const u = estado.u;
  const fallo = u && 'error' in u;
  return (
    <View style={styles.caja}>
      {u && 'lat' in u ? <ClimaDe lat={u.lat} lon={u.lon} titulo="Clima donde estás" onCerrar={cerrar} />
        : lugar ? <ClimaDe lat={lugar.lat} lon={lugar.lon} titulo={`Clima en ${lugar.nombre}`} onCerrar={cerrar} /> : (
        <>
          <Pressable onPress={pedir} disabled={estado.pidiendo} accessibilityRole="button" accessibilityLabel="Ver el clima donde estoy"
            style={[styles.boton, { borderColor: t.borde, backgroundColor: t.backgroundElement }]}>
            <Text style={[styles.cuerpo, { color: t.text }]}>{estado.pidiendo ? 'Buscando tu ubicación…' : '📍 clima donde estoy'}</Text>
          </Pressable>
          {fallo ? (
            <>
              <Text style={[styles.cuerpo, { color: t.alerta }]}>{AVISOS[u.error]}</Text>
              <Pressable onPress={() => setLugar({ ...PLANTAS_COORDS.default, nombre: 'la Ripiera (Luján de Cuyo)' })} accessibilityRole="button" accessibilityLabel="Ver el clima de la Ripiera"
                style={[styles.boton, { borderColor: t.borde, backgroundColor: t.backgroundElement }]}>
                <Text style={[styles.cuerpo, { color: t.text }]}>Ver el clima de la Ripiera</Text>
              </Pressable>
              <Text style={[styles.cuerpo, { color: t.text }]}>O escribí otro lugar:</Text>
              <View style={styles.buscador}>
                <TextInput value={texto} onChangeText={setTexto} onSubmitEditing={buscar} placeholder="Ej.: Tunuyán" placeholderTextColor={t.textSecondary}
                  accessibilityLabel="Nombre del lugar" style={[styles.campo, { color: t.text, borderColor: t.borde, backgroundColor: t.backgroundElement }]} />
                <Pressable onPress={buscar} disabled={buscando || !texto.trim()} accessibilityRole="button" accessibilityLabel="Buscar el clima de ese lugar"
                  style={[styles.boton, { borderColor: t.borde, backgroundColor: t.backgroundElement, opacity: texto.trim() ? 1 : 0.5 }]}>
                  <Text style={[styles.cuerpo, { color: t.text }]}>{buscando ? 'Buscando…' : 'Buscar'}</Text>
                </Pressable>
              </View>
              {noEncontrado ? <Text style={[styles.cuerpo, { color: t.alerta }]}>No encontré ese lugar. Probá con otro nombre.</Text> : null}
            </>
          ) : null}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  caja: { gap: 6 },
  boton: { alignSelf: 'flex-start', borderWidth: 1, borderRadius: 999, paddingVertical: 10, paddingHorizontal: 16, minHeight: 44, justifyContent: 'center' },
  tarjeta: { borderWidth: 1, borderRadius: 14, padding: 12, gap: 4 },
  titulo: { fontFamily: Fuentes.texto, fontSize: 13 },
  cuerpo: { fontFamily: Fuentes.texto, fontSize: 15 },
  buscador: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  campo: { flex: 1, borderWidth: 1, borderRadius: 10, paddingVertical: 10, paddingHorizontal: 12, minHeight: 44, fontFamily: Fuentes.texto, fontSize: 15 },
  cerrar: { alignSelf: 'flex-start', minHeight: 36, justifyContent: 'center' },
});
