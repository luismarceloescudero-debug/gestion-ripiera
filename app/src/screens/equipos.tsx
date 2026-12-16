import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Chip, Etiqueta } from '@/components/chip';
import { EstadoEquipoVista, ListaConjuntos } from '@/components/conjuntos';
import { Pantalla } from '@/components/pantalla';
import { Tarjeta } from '@/components/tarjeta';
import { Fuentes } from '@/constants/theme';
import { useCarga } from '@/hooks/use-carga';
import { useTheme } from '@/hooks/use-theme';
import { consultas } from '@/lib/supabase';

const VISTAS = [
  { id: 'equipos', texto: 'Equipos' },
  { id: 'conjuntos', texto: 'Conjuntos' },
];
const FILTROS = [
  { id: 'todos', texto: 'Todos' },
  { id: 'operativos', texto: 'Solo operativos' },
  { id: 'problemas', texto: 'Con problemas' },
  { id: 'San Juan', texto: 'San Juan' },
  { id: 'Mendoza', texto: 'Mendoza' },
];

export function Equipos() {
  const t = useTheme();
  const [vista, setVista] = useState('equipos');
  const [filtro, setFiltro] = useState('todos');
  const lista = useCarga(
    () => consultas.equipos({
      soloConProblemas: filtro === 'problemas', soloOperativos: filtro === 'operativos',
      ubicacion: filtro === 'San Juan' || filtro === 'Mendoza' ? filtro : undefined,
    }),
    [filtro],
  );
  const conjuntos = useCarga(() => consultas.conjuntos(), []);
  const filtros = vista === 'conjuntos' ? FILTROS.slice(0, 2) : FILTROS;
  const error = vista === 'conjuntos' ? conjuntos.error : lista.error;

  return (
    <Pantalla titulo="Equipos">
      <View style={styles.fila}>
        {VISTAS.map((v) => (
          <Chip key={v.id} texto={v.texto} activo={v.id === vista} onPress={() => setVista(v.id)} />
        ))}
      </View>
      <View style={styles.fila}>
        {filtros.map((f) => (
          <Chip key={f.id} texto={f.texto} activo={f.id === filtro} onPress={() => setFiltro(f.id)} />
        ))}
      </View>
      {error ? <Text style={[styles.cuerpo, { color: t.alerta }]}>No pude cargar: {error}</Text> : null}
      {vista === 'conjuntos' && conjuntos.datos ? <ListaConjuntos vista={conjuntos.datos} soloOperativos={filtro === 'operativos'} /> : null}
      {vista === 'equipos' && lista.datos?.length === 0 ? <Text style={[styles.cuerpo, { color: t.text }]}>No hay equipos con este filtro.</Text> : null}
      {vista === 'equipos' && lista.datos?.map((e) => (
        <Tarjeta key={e.id} tono={e.estado === 'operativo' ? 'normal' : e.estado === 'en_reparacion' ? 'aviso' : 'alerta'}>
          <Text style={[styles.interno, { color: t.text }]}>{e.interno}</Text>
          <Text style={[styles.cuerpo, { color: t.textSecondary }]}>
            {[e.tipo, e.marca, e.modelo, e.dominio, e.ejes ? `${e.ejes} ejes` : null, e.capacidad].filter(Boolean).join(' · ')}
          </Text>
          <View style={styles.fila}>
            <EstadoEquipoVista estado={e.estado} desde={e.estadoDesde} nota={e.nota} />
            {e.ubicacion ? <Etiqueta texto={e.ubicacion} tono="neutro" /> : null}
          </View>
        </Tarjeta>
      ))}
    </Pantalla>
  );
}

const styles = StyleSheet.create({
  fila: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  interno: { fontFamily: Fuentes.display, fontSize: 26, textTransform: 'uppercase' },
  cuerpo: { fontFamily: Fuentes.textoFuerte, fontSize: 18, lineHeight: 26 },
});
