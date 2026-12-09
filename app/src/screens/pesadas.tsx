import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Etiqueta } from '@/components/chip';
import { Pantalla } from '@/components/pantalla';
import { SelectorDia } from '@/components/selector-dia';
import { Tarjeta } from '@/components/tarjeta';
import { Fuentes } from '@/constants/theme';
import { useCarga } from '@/hooks/use-carga';
import { useTheme } from '@/hooks/use-theme';
import { hoy, type PesadaFila } from '@/lib/consultas';
import { formatearTn } from '@/lib/formato';
import { consultas } from '@/lib/supabase';

const ESTADO: Record<PesadaFila['estado'], { texto: string; tono: 'ok' | 'alerta' | 'aviso' | 'neutro' }> = {
  ok: { texto: 'Dentro del tope', tono: 'ok' },
  por_debajo: { texto: 'Por debajo del tope', tono: 'aviso' },
  excedido: { texto: 'Se pasó del tope', tono: 'alerta' },
  sin_guia: { texto: 'Sin guía cargada', tono: 'neutro' },
};

export function Pesadas() {
  const t = useTheme();
  const [fecha, setFecha] = useState(hoy());
  const lista = useCarga(() => consultas.pesadas(fecha), [fecha]);
  const filas = lista.datos ?? [];
  const totalTn = filas.reduce((s, p) => s + p.netoKg, 0) / 1000;

  return (
    <Pantalla titulo="Pesadas">
      <SelectorDia fecha={fecha} onCambio={setFecha} />
      <Tarjeta titulo="Resumen del día">
        <Text style={[styles.grande, { color: t.text }]}>
          {filas.length} viajes · {formatearTn(totalTn)}
        </Text>
        <Text style={[styles.cuerpo, { color: t.textSecondary }]}>
          Por debajo del tope: {filas.filter((p) => p.estado === 'por_debajo').length} · Pasados: {filas.filter((p) => p.estado === 'excedido').length}
        </Text>
      </Tarjeta>
      {lista.error ? <Text style={[styles.cuerpo, { color: t.alerta }]}>No pude cargar: {lista.error}</Text> : null}
      {!lista.cargando && filas.length === 0 ? <Text style={[styles.cuerpo, { color: t.text }]}>No hay pesadas este día.</Text> : null}
      {filas.map((p) => (
        <Tarjeta key={p.numero} tono={p.estado === 'excedido' ? 'alerta' : p.estado === 'por_debajo' ? 'aviso' : 'normal'}>
          <View style={styles.cabecera}>
            <Text style={[styles.interno, { color: t.text }]}>{p.patente}</Text>
            <Text style={[styles.interno, { color: t.text }]}>{formatearTn(p.netoKg / 1000)}</Text>
          </View>
          <Text style={[styles.cuerpo, { color: t.textSecondary }]}>
            {p.producto} · {p.chofer} · ticket {p.numero}
          </Text>
          <Etiqueta texto={ESTADO[p.estado].texto} tono={ESTADO[p.estado].tono} />
          {p.tope !== null ? (
            <Text style={[styles.cuerpo, { color: t.text }]}>
              Tope de la guía: {formatearTn(p.tope)} ({p.ejes} ejes)
            </Text>
          ) : null}
        </Tarjeta>
      ))}
    </Pantalla>
  );
}

const styles = StyleSheet.create({
  cabecera: { flexDirection: 'row', justifyContent: 'space-between' },
  interno: { fontFamily: Fuentes.display, fontSize: 26, textTransform: 'uppercase', fontVariant: ['tabular-nums'] },
  grande: { fontFamily: Fuentes.display, fontSize: 28, fontVariant: ['tabular-nums'] },
  cuerpo: { fontFamily: Fuentes.textoFuerte, fontSize: 18, lineHeight: 26 },
});
