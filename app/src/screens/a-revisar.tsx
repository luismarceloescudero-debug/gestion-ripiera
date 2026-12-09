import { StyleSheet, Text } from 'react-native';

import { Pantalla } from '@/components/pantalla';
import { Tarjeta } from '@/components/tarjeta';
import { Fuentes } from '@/constants/theme';
import { useCarga } from '@/hooks/use-carga';
import { useTheme } from '@/hooks/use-theme';
import { consultas } from '@/lib/supabase';

export function ARevisar() {
  const t = useTheme();
  const lista = useCarga(() => consultas.aRevisar(), []);
  return (
    <Pantalla titulo="A revisar">
      <Text style={[styles.cuerpo, { color: t.textSecondary }]}>
        Mensajes que el bot no pudo entender del todo. Se muestra el texto original.
      </Text>
      {lista.error ? <Text style={[styles.cuerpo, { color: t.alerta }]}>No pude cargar: {lista.error}</Text> : null}
      {lista.datos?.length === 0 ? <Text style={[styles.cuerpo, { color: t.text }]}>No hay nada para revisar.</Text> : null}
      {lista.datos?.map((m) => (
        <Tarjeta key={m.id} tono="aviso">
          <Text style={[styles.texto, { color: t.text }]}>{m.texto}</Text>
          <Text style={[styles.cuerpo, { color: t.textSecondary }]}>{m.recibido_en.slice(0, 16).replace('T', ' ')}</Text>
        </Tarjeta>
      ))}
    </Pantalla>
  );
}

const styles = StyleSheet.create({
  texto: { fontFamily: Fuentes.textoFuerte, fontSize: 18, lineHeight: 26 },
  cuerpo: { fontFamily: Fuentes.texto, fontSize: 16, lineHeight: 23 },
});
