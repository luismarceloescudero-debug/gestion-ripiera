import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Chip } from '@/components/chip';
import { Pantalla } from '@/components/pantalla';
import { Tarjeta } from '@/components/tarjeta';
import { Fuentes } from '@/constants/theme';
import { useCarga } from '@/hooks/use-carga';
import { useTheme } from '@/hooks/use-theme';
import { hoy } from '@/lib/consultas';
import { formatearFecha, formatearHoras, formatearTn, formatearViajes, moverDia, nombreMotivo } from '@/lib/formato';
import { agruparPlantas, sumarPorFecha, zarandaPorDia } from '@/lib/ripiera';
import { consultas } from '@/lib/supabase';

const RANGOS = [{ texto: '7 días', dias: 7 }, { texto: '14 días', dias: 14 }, { texto: '30 días', dias: 30 }];

export function Historico() {
  const t = useTheme();
  const [dias, setDias] = useState(14);
  const hasta = hoy();
  const desde = moverDia(hasta, -(dias - 1));
  const [grupoClave, setGrupoClave] = useState<string>();
  const [lugarClave, setLugarClave] = useState<string>();
  const plantas = useCarga(() => consultas.plantas(), []);
  const grupos = agruparPlantas(plantas.datos ?? []);
  const grupo = grupos.find((g) => g.clave === grupoClave) ?? grupos[0];
  const lugar = grupo?.lugares.find((l) => l.clave === lugarClave) ?? grupo?.lugares[0];
  const ids = lugar?.plantaIds ?? [];
  // Total de la Ripiera = suma de PA04 y PA07 (la base ya guarda cada una con su mitad).
  const prod = useCarga(async () => sumarPorFecha(await Promise.all(ids.map((id) => consultas.produccionPorDia(id, desde, hasta)))), [ids, dias]);
  const par = useCarga(async () => (ids.length ? consultas.paradasPorMotivo(ids, desde, hasta) : []), [ids, dias]);
  const via = useCarga(async () => (lugar?.parteViajes ? zarandaPorDia(await consultas.viajesPorDia(desde, hasta), lugar.parteViajes) : {}), [lugar?.clave, ids, dias]);
  const maximo = Math.max(1, ...(prod.datos ?? []).map((d) => d.tn));

  return (
    <Pantalla titulo="Histórico">
      <View style={styles.fila}>
        {grupos.map((g) => (
          <Chip key={g.clave} texto={g.nombre} activo={g.clave === grupo?.clave} onPress={() => { setGrupoClave(g.clave); setLugarClave(undefined); }} />
        ))}
      </View>
      {grupo && grupo.lugares.length > 1 ? (
        <View style={styles.fila}>
          {grupo.lugares.map((l) => (
            <Chip key={l.clave} texto={l.nombre} activo={l.clave === lugar?.clave} onPress={() => setLugarClave(l.clave)} />
          ))}
        </View>
      ) : null}
      <View style={styles.fila}>
        {RANGOS.map((r) => (
          <Chip key={r.dias} texto={r.texto} activo={r.dias === dias} onPress={() => setDias(r.dias)} />
        ))}
      </View>
      <Tarjeta titulo="Producción por día">
        {(prod.datos ?? []).length === 0 ? <Text style={[styles.cuerpo, { color: t.text }]}>{prod.cargando ? 'Cargando…' : 'Sin datos en este período.'}</Text> : null}
        {(prod.datos ?? []).map((d) => (
          <View key={d.fecha} style={styles.item}>
            <Text style={[styles.etiqueta, { color: t.text }]}>{formatearFecha(d.fecha)} · {formatearTn(d.tn)}{via.datos?.[d.fecha] ? ` · zaranda ${formatearViajes(via.datos[d.fecha])}` : ''}</Text>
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
