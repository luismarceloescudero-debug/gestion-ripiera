import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Chip } from '@/components/chip';
import { TarjetaConjunto } from '@/components/conjuntos';
import { TarjetaEquipo, useChecklist } from '@/components/lista-equipos';
import { Pantalla } from '@/components/pantalla';
import { Fuentes } from '@/constants/theme';
import { useCarga } from '@/hooks/use-carga';
import { useTheme } from '@/hooks/use-theme';
import { hoy } from '@/lib/consultas';
import { consultas } from '@/lib/supabase';
import { armarLista, type FiltroLista } from '../../../core/grupos';

const FILTROS: { id: FiltroLista; texto: string }[] = [
  { id: 'todos', texto: 'Todos' }, { id: 'San Juan', texto: 'San Juan' }, { id: 'Mendoza', texto: 'Mendoza' },
  { id: 'conjuntos', texto: 'Conjuntos' }, { id: 'operativos', texto: 'Operativos' }, { id: 'problemas', texto: 'Con problemas' },
];

/** Una sola lista de equipos, agrupada, con filtros arriba. Los conjuntos (TR+BA, TR+TO) son parte del filtro. */
export function Equipos() {
  const t = useTheme();
  const [filtro, setFiltro] = useState<FiltroLista>('todos');
  const dia = hoy();
  const checklist = useChecklist(dia);
  const datos = useCarga(async () => ({ equipos: await consultas.equipos(), vista: await consultas.conjuntos(), combustible: await consultas.combustible(), flota: await consultas.flota() }), []);
  const secciones = datos.datos ? armarLista(datos.datos.equipos, datos.datos.vista, filtro) : [];

  return (
    <Pantalla titulo="Equipos">
      <View style={styles.fila}>
        {FILTROS.map((f) => <Chip key={f.id} texto={f.texto} activo={f.id === filtro} onPress={() => setFiltro(f.id)} />)}
      </View>
      {datos.error ? <Text style={[styles.cuerpo, { color: t.alerta }]}>No pude cargar: {datos.error}</Text> : null}
      {datos.datos && secciones.length === 0 ? <Text style={[styles.cuerpo, { color: t.text }]}>No hay equipos con este filtro.</Text> : null}
      {secciones.map((s) => (
        <View key={s.grupo} style={styles.grupo}>
          <Text style={[styles.titulo, { color: t.textSecondary }]}>{s.titulo}</Text>
          {s.conjuntos.map((c) => <TarjetaConjunto key={c.tractor.id} c={c} />)}
          {s.equipos.map((e) => <TarjetaEquipo key={e.id} e={e} combustible={datos.datos?.combustible[e.id]} lectura={datos.datos?.flota.find((f) => f.id === e.id)} dia={dia} checklist={checklist} />)}
        </View>
      ))}
    </Pantalla>
  );
}

const styles = StyleSheet.create({
  fila: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  grupo: { gap: 12 },
  titulo: { fontFamily: Fuentes.display, fontSize: 22, textTransform: 'uppercase', letterSpacing: 0.6 },
  cuerpo: { fontFamily: Fuentes.textoFuerte, fontSize: 18, lineHeight: 26 },
});
