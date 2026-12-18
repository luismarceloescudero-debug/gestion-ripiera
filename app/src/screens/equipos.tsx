import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { Chip } from '@/components/chip';
import { TarjetaConjunto } from '@/components/conjuntos';
import { TarjetaEquipo } from '@/components/lista-equipos';
import { Pantalla } from '@/components/pantalla';
import { Fuentes } from '@/constants/theme';
import { useCarga } from '@/hooks/use-carga';
import { useChecklistDia } from '@/hooks/use-checklist';
import { useTheme } from '@/hooks/use-theme';
import { hoy } from '@/lib/consultas';
import { consultas } from '@/lib/supabase';
import { armarLista, familiasDe, type Filtros, SIN_FILTROS } from '../../../core/grupos';

const LUGARES: { id: Filtros['ubicacion']; texto: string }[] = [{ id: 'todas', texto: 'Todos' }, { id: 'Mendoza', texto: 'Mendoza' }, { id: 'San Juan', texto: 'San Juan' }];
const ESTADOS: { id: Filtros['estado']; texto: string }[] = [
  { id: 'todos', texto: 'Todos' }, { id: 'operativo', texto: 'Operativos' }, { id: 'en_reparacion', texto: 'En taller' },
  { id: 'fuera_de_servicio', texto: 'Fuera de servicio' }, { id: 'baja', texto: 'De baja' },
];

/** Una sola lista de equipos, agrupada. Tres filtros que se combinan: lugar, tipo (conjuntos o familia) y estado. */
export function Equipos() {
  const t = useTheme();
  const [f, setF] = useState<Filtros>(SIN_FILTROS);
  const dia = hoy();
  const checklist = useChecklistDia(dia);
  const datos = useCarga(async () => ({ equipos: await consultas.equipos(), vista: await consultas.conjuntos(), combustible: await consultas.combustible(), flota: await consultas.flota() }), []);
  const secciones = datos.datos ? armarLista(datos.datos.equipos, datos.datos.vista, f) : [];
  const tipos: [string, string][] = [['todas', 'Todos'], ['conjuntos', 'Conjuntos'], ...(datos.datos ? familiasDe(datos.datos.equipos) : [])];
  const fila = (rotulo: string, chips: [string, string][], actual: string, poner: (id: string) => void) => (
    <View style={styles.bloque}>
      <Text style={[styles.rotulo, { color: t.textSecondary }]}>{rotulo}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.fila}>{chips.map(([id, texto]) => <Chip key={id} texto={texto} activo={id === actual} onPress={() => poner(id)} />)}</ScrollView>
    </View>
  );

  return (
    <Pantalla titulo="Equipos">
      {fila('Lugar', LUGARES.map((x) => [x.id, x.texto]), f.ubicacion, (id) => setF({ ...f, ubicacion: id as Filtros['ubicacion'] }))}
      {fila('Tipo', tipos, f.familia, (id) => setF({ ...f, familia: id }))}
      {fila('Estado', ESTADOS.map((x) => [x.id, x.texto]), f.estado, (id) => setF({ ...f, estado: id as Filtros['estado'] }))}
      {datos.error ? <Text style={[styles.cuerpo, { color: t.alerta }]}>No pude cargar: {datos.error}</Text> : null}
      {datos.datos && secciones.length === 0 ? <Text style={[styles.cuerpo, { color: t.text }]}>No hay equipos con este filtro.</Text> : null}
      {secciones.map((s) => (
        <View key={s.grupo} style={styles.grupo}>
          <Text style={[styles.titulo, { color: t.textSecondary }]}>{s.titulo}</Text>
          {s.conjuntos.map((c) => <TarjetaConjunto key={c.tractor.id} c={c} />)}
          {s.equipos.map((e) => <TarjetaEquipo key={e.id} e={e} combustible={datos.datos?.combustible[e.id]} lectura={datos.datos?.flota.find((f) => f.id === e.id)} checklist={checklist.dia} />)}
        </View>
      ))}
    </Pantalla>
  );
}

const styles = StyleSheet.create({
  bloque: { gap: 6 },
  rotulo: { fontFamily: Fuentes.textoFuerte, fontSize: 14, textTransform: 'uppercase', letterSpacing: 0.6 },
  fila: { flexDirection: 'row', gap: 10 },
  grupo: { gap: 12 },
  titulo: { fontFamily: Fuentes.display, fontSize: 22, textTransform: 'uppercase', letterSpacing: 0.6 },
  cuerpo: { fontFamily: Fuentes.textoFuerte, fontSize: 18, lineHeight: 26 },
});
