import { StyleSheet, Text } from 'react-native';

import { Pantalla } from '@/components/pantalla';
import { Tarjeta } from '@/components/tarjeta';
import { Fuentes } from '@/constants/theme';
import { useCarga } from '@/hooks/use-carga';
import { useTheme } from '@/hooks/use-theme';
import { nombreTema } from '@/lib/formato';
import { consultas } from '@/lib/supabase';

const MAX_EQUIPOS = 15;
const MAX_PERSONAS = 8;

/** Qué sale del chat de WhatsApp de la planta: solo cantidades, sin nombres ni mensajes, para decidir qué más mostrar en la app. */
export function Chat() {
  const t = useTheme();
  const datos = useCarga(() => consultas.chat(), []);
  const d = datos.datos;
  const linea = (k: string, a: string, b: string) => (
    <Text key={k} style={[styles.cuerpo, { color: t.text }]}>{a}: {b}</Text>
  );
  return (
    <Pantalla titulo="Chat de WhatsApp">
      <Text style={[styles.cuerpo, { color: t.textSecondary }]}>
        Resumen del chat histórico. Solo cantidades: no se muestran nombres ni mensajes.
      </Text>
      {datos.error ? <Text style={[styles.cuerpo, { color: t.alerta }]}>No pude cargar: {datos.error}</Text> : null}
      {d && d.mensajes === 0 ? <Text style={[styles.cuerpo, { color: t.text }]}>Todavía no se cargó el chat.</Text> : null}
      {d && d.mensajes > 0 ? (
        <>
          <Tarjeta titulo="En total">
            <Text style={[styles.grande, { color: t.text }]}>{d.mensajes} mensajes en {d.dias} días</Text>
            <Text style={[styles.cuerpo, { color: t.textSecondary }]}>Escribieron {d.autores} personas distintas.</Text>
          </Tarjeta>
          <Tarjeta titulo="Por mes">{d.porMes.map((m) => linea(m.mes, m.mes, String(m.mensajes)))}</Tarjeta>
          <Tarjeta titulo="De qué hablan">
            {d.temas.map((x) => linea(x.tema, nombreTema(x.tema), `${x.mensajes} mensajes`))}
          </Tarjeta>
          <Tarjeta titulo={`Equipos más nombrados (${d.internos.length} distintos)`}>
            {d.internos.slice(0, MAX_EQUIPOS).map((e) => linea(e.interno, e.interno, `${e.menciones} veces`))}
            {d.internos.length === 0 ? <Text style={[styles.cuerpo, { color: t.textSecondary }]}>Ninguno.</Text> : null}
          </Tarjeta>
          <Tarjeta titulo="Quién escribe más (sin nombres)">
            {d.repartoAutores.slice(0, MAX_PERSONAS).map((n, i) => linea(String(i), `Persona ${i + 1}`, `${n} mensajes`))}
          </Tarjeta>
        </>
      ) : null}
    </Pantalla>
  );
}

const styles = StyleSheet.create({
  grande: { fontFamily: Fuentes.display, fontSize: 28, fontVariant: ['tabular-nums'] },
  cuerpo: { fontFamily: Fuentes.textoFuerte, fontSize: 18, lineHeight: 26 },
});
