import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Chip } from '@/components/chip';
import { Pantalla } from '@/components/pantalla';
import { Tarjeta } from '@/components/tarjeta';
import { Fuentes } from '@/constants/theme';
import { useCarga } from '@/hooks/use-carga';
import { useTheme } from '@/hooks/use-theme';
import { hoy } from '@/lib/consultas';
import { formatearFecha, formatearHoras, formatearTn, moverDia, nombreMotivo } from '@/lib/formato';
import { consultas } from '@/lib/supabase';

const RANGOS = [{ texto: '7 días', dias: 7 }, { texto: '14 días', dias: 14 }, { texto: '30 días', dias: 30 }];

export function Historico() {
  const t = useTheme();
  const [dias, setDias] = useState(14);
  const hasta = hoy();
  const desde = moverDia(hasta, -(dias - 1));
  const plantas = useCarga(() => consultas.plantas(), []);
  const plantaId = plantas.datos?.[0]?.id;
  const prod = useCarga(async () => (plantaId ? consultas.produccionPorDia(plantaId, desde, hasta) : []), [plantaId, dias]);
  const par = useCarga(async () => (plantaId ? consultas.paradasPorMotivo(plantaId, desde, hasta) : []), [plantaId, dias]);
  const maximo = Math.max(1, ...(prod.datos ?? []).map((d) => d.tn));

  return (
    <Pantalla titulo="Histórico">
      <View style={styles.fila}>
        {RANGOS.map((r) => (
          <Chip key={r.dias} texto={r.texto} activo={r.dias === dias} onPress={() => setDias(r.dias)} />
        ))}
      </View>
      <Tarjeta titulo="Producción por día">
        {(prod.datos ?? []).length === 0 ? <Text style={[styles.cuerpo, { color: t.text }]}>{prod.cargando ? 'Cargando…' : 'Sin datos en este período.'}</Text> : null}
        {(prod.datos ?? []).map((d) => (
          <View key={d.fecha} style={styles.item}>
            <Text style={[styles.etiqueta, { color: t.text }]}>{formatearFecha(d.fecha)} · {formatearTn(d.tn)}</Text>
            <View style={[styles.pista, { borderColor: t.borde }]}>
              <View style={[styles.relleno, { width: `${(d.tn / maximo) * 100}%`, backgroundColor: t.aviso }]} />
            </View>
          </View>
        ))}
      </Tarjeta>
      <Tarjeta titulo="Horas paradas por motivo">
        {(par.datos ?? []).length === 0 ? <Text style={[styles.cuerpo, { color: t.text }]}>{par.cargando ? 'Cargando…' : 'Sin paradas en este período.'}</Text> : null}
        {(par.datos ?? []).map((p) => (
          <Text key={p.motivo} style={[styles.cuerpo, { color: t.text }]}>
            {nombreMotivo(p.motivo)}: {formatearHoras(p.horas)}
          </Text>
        ))}
      </Tarjeta>
    </Pantalla>
  );
}

const styles = StyleSheet.create({
  fila: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  cuerpo: { fontFamily: Fuentes.textoFuerte, fontSize: 18, lineHeight: 26 },
  item: { gap: 4 },
  etiqueta: { fontFamily: Fuentes.textoFuerte, fontSize: 18, lineHeight: 25, fontVariant: ['tabular-nums'] },
  pista: { height: 22, borderWidth: 2, borderRadius: 8, overflow: 'hidden' },
  relleno: { height: '100%' },
});
