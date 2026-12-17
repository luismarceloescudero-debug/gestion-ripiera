import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ICONOS_CONDICION } from '@/components/detalle-clima';
import { Fuentes } from '@/constants/theme';
import { useClima } from '@/hooks/use-clima';
import { useTheme } from '@/hooks/use-theme';
import { pedirUbicacion, type Ubicacion } from '@/lib/ubicacion';

const AVISOS = {
  permiso: 'No diste permiso para usar tu ubicación. Podés activarlo en los ajustes del navegador o del celular.',
  'no-disponible': 'Tu aparato no pudo decir dónde está. En la compu: activá la ubicación de Windows (Configuración > Privacidad y seguridad > Ubicación). En el celular: encendé el GPS y dale permiso al navegador.',
  tiempo: 'Tardó demasiado en encontrar tu ubicación. Probá de nuevo, mejor al aire libre o con el GPS encendido.',
  'sin-soporte': 'Este aparato no puede decir su ubicación.',
} as const;

/** Clima del lugar donde está el celular. Aparte de la escena (que sigue con la ubicación fija de la planta). */
function ClimaDe({ lat, lon, onCerrar }: { lat: number; lon: number; onCerrar: () => void }) {
  const t = useTheme();
  const c = useClima(lat, lon);
  return (
    <View style={[styles.tarjeta, { borderColor: t.borde, backgroundColor: t.backgroundElement }]}>
      <Text style={[styles.titulo, { color: t.textSecondary }]}>Clima donde estás</Text>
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
  const pedir = async () => { setEstado({ pidiendo: true }); setEstado({ pidiendo: false, u: await pedirUbicacion() }); };
  const u = estado.u;
  return (
    <View style={styles.caja}>
      {u && 'lat' in u ? <ClimaDe lat={u.lat} lon={u.lon} onCerrar={() => setEstado({ pidiendo: false })} /> : (
        <>
          <Pressable onPress={pedir} disabled={estado.pidiendo} accessibilityRole="button" accessibilityLabel="Ver el clima donde estoy"
            style={[styles.boton, { borderColor: t.borde, backgroundColor: t.backgroundElement }]}>
            <Text style={[styles.cuerpo, { color: t.text }]}>{estado.pidiendo ? 'Buscando tu ubicación…' : '📍 clima donde estoy'}</Text>
          </Pressable>
          {u && 'error' in u ? <Text style={[styles.cuerpo, { color: t.alerta }]}>{AVISOS[u.error]}</Text> : null}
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
  cerrar: { alignSelf: 'flex-start', minHeight: 36, justifyContent: 'center' },
});
