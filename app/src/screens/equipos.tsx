import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Chip, Etiqueta } from '@/components/chip';
import { Pantalla } from '@/components/pantalla';
import { Tarjeta } from '@/components/tarjeta';
import { Fuentes } from '@/constants/theme';
import { useCarga } from '@/hooks/use-carga';
import { useTheme } from '@/hooks/use-theme';
import type { EstadoEquipo } from '@/lib/consultas';
import { consultas } from '@/lib/supabase';

const FILTROS = [
  { id: 'todos', texto: 'Todos' },
  { id: 'problemas', texto: 'Con problemas' },
  { id: 'San Juan', texto: 'San Juan' },
  { id: 'Mendoza', texto: 'Mendoza' },
];
const ESTADO: Record<EstadoEquipo, { texto: string; tono: 'ok' | 'alerta' | 'aviso' }> = {
  operativo: { texto: 'Operativo', tono: 'ok' },
  en_reparacion: { texto: 'En reparación', tono: 'aviso' },
  fuera_de_servicio: { texto: 'Fuera de servicio', tono: 'alerta' },
};

export function Equipos() {
  const t = useTheme();
  const [filtro, setFiltro] = useState('todos');
  const lista = useCarga(
    () => consultas.equipos({ soloConProblemas: filtro === 'problemas', ubicacion: filtro === 'San Juan' || filtro === 'Mendoza' ? filtro : undefined }),
    [filtro],
  );

  return (
    <Pantalla titulo="Equipos">
      <View style={styles.fila}>
        {FILTROS.map((f) => (
          <Chip key={f.id} texto={f.texto} activo={f.id === filtro} onPress={() => setFiltro(f.id)} />
        ))}
      </View>
      {lista.error ? <Text style={[styles.cuerpo, { color: t.alerta }]}>No pude cargar: {lista.error}</Text> : null}
      {lista.datos?.length === 0 ? <Text style={[styles.cuerpo, { color: t.text }]}>No hay equipos con este filtro.</Text> : null}
      {lista.datos?.map((e) => (
        <Tarjeta key={e.id} tono={e.estado === 'operativo' ? 'normal' : e.estado === 'en_reparacion' ? 'aviso' : 'alerta'}>
          <Text style={[styles.interno, { color: t.text }]}>{e.interno}</Text>
          <Text style={[styles.cuerpo, { color: t.textSecondary }]}>
            {[e.tipo, e.marca, e.modelo, e.dominio].filter(Boolean).join(' · ')}
          </Text>
          <View style={styles.fila}>
            <Etiqueta texto={ESTADO[e.estado].texto} tono={ESTADO[e.estado].tono} />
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
