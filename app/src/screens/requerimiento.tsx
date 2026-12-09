import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Barra } from '@/components/barra';
import { Chip, Etiqueta } from '@/components/chip';
import { Pantalla } from '@/components/pantalla';
import { Tarjeta } from '@/components/tarjeta';
import { Fuentes } from '@/constants/theme';
import { useCarga } from '@/hooks/use-carga';
import { useTheme } from '@/hooks/use-theme';
import { hoy } from '@/lib/consultas';
import { formatearFecha, formatearM3, formatearViajes, moverDia } from '@/lib/formato';
import { consultas } from '@/lib/supabase';

/** Requerimiento de las plantas de hormigon (lo que informan al final del dia) contra lo producido. Solo lectura. */
export function Requerimiento() {
  const t = useTheme();
  const [dia, setDia] = useState<'hoy' | 'manana'>('manana');
  const fecha = dia === 'hoy' ? hoy() : moverDia(hoy(), 1);
  const yaEmpezo = dia === 'hoy';
  const datos = useCarga(() => consultas.requerimiento(fecha), [fecha]);
  const d = datos.datos;

  return (
    <Pantalla titulo="Requerimiento de hormigón">
      <View style={styles.fila}>
        <Chip texto="Hoy" activo={dia === 'hoy'} onPress={() => setDia('hoy')} />
        <Chip texto="Mañana" activo={dia === 'manana'} onPress={() => setDia('manana')} />
      </View>
      <Text style={[styles.cuerpo, { color: t.textSecondary }]}>{formatearFecha(fecha)}. Un viaje = una batea de 20 m³.</Text>
      {datos.error ? <Text style={[styles.cuerpo, { color: t.alerta }]}>No pude cargar: {datos.error}</Text> : null}
      {d && d.informes === 0 ? <Text style={[styles.cuerpo, { color: t.text }]}>Nadie informó requerimiento para este día.</Text> : null}
      {d && d.informes > 0 ? (
        <>
          <Tarjeta titulo="Plantas de hormigón">
            {d.plantas.map((p) => (
              <Text key={p.planta} style={[styles.cuerpo, { color: t.text }]}>{p.planta}: {formatearM3(p.m3Hormigon)} de hormigón</Text>
            ))}
            {d.plantas.length === 0 ? <Text style={[styles.cuerpo, { color: t.textSecondary }]}>Solo informaron viajes de material.</Text> : null}
          </Tarjeta>
          {d.sinReceta ? (
            <Tarjeta tono="aviso">
              <Text style={[styles.cuerpo, { color: t.text }]}>
                Todavía no hay recetas de hormigón cargadas, así que no se calculan los viajes. Se cargan desde el bot con /editar → Recetas de hormigón.
              </Text>
            </Tarjeta>
          ) : null}
          {d.comparacion.map((m) => (
            <Tarjeta key={m.material} tono={yaEmpezo && m.requerido > 0 ? (m.cumplido ? 'ok' : 'aviso') : 'normal'}>
              <Text style={[styles.material, { color: t.text }]}>{m.material}</Text>
              <Text style={[styles.cuerpo, { color: t.text }]}>
                {m.requerido > 0 ? `Pedido: ${formatearViajes(m.requerido)}` : 'Sin pedido de viajes'}
                {yaEmpezo && m.requerido > 0 ? ` · Producido: ${formatearViajes(m.producido)}` : ''}
              </Text>
              {yaEmpezo && m.requerido > 0 ? (
                <>
                  <Barra partes={[{ valor: Math.min(m.producido, m.requerido), color: t.ok }, { valor: m.faltan, color: t.aviso }]} />
                  <Etiqueta texto={m.cumplido ? 'Cumplido' : `Faltan ${formatearViajes(m.faltan)}`} tono={m.cumplido ? 'ok' : 'aviso'} />
                </>
              ) : null}
              {m.enPlanta > 0 ? <Text style={[styles.cuerpo, { color: t.textSecondary }]}>En planta: {formatearViajes(m.enPlanta)}</Text> : null}
            </Tarjeta>
          ))}
          {yaEmpezo && d.sinConvertir > 0 ? (
            <Text style={[styles.cuerpo, { color: t.textSecondary }]}>
              Hay {d.sinConvertir} carga(s) de producción en paladas o toneladas que no se pueden pasar a viajes y no suman acá.
            </Text>
          ) : null}
        </>
      ) : null}
    </Pantalla>
  );
}

const styles = StyleSheet.create({
  fila: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  material: { fontFamily: Fuentes.display, fontSize: 26, textTransform: 'uppercase' },
  cuerpo: { fontFamily: Fuentes.textoFuerte, fontSize: 18, lineHeight: 26 },
});
