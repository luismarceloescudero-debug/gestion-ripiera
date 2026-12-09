import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Chip, Etiqueta } from '@/components/chip';
import { Pantalla } from '@/components/pantalla';
import { Tarjeta } from '@/components/tarjeta';
import { Fuentes } from '@/constants/theme';
import { useCarga } from '@/hooks/use-carga';
import { useTheme } from '@/hooks/use-theme';
import type { FlotaFila } from '@/lib/consultas';
import { formatearFecha } from '@/lib/formato';
import { consultas } from '@/lib/supabase';

const FILTROS = [
  { id: 'todos', texto: 'Todos' },
  { id: 'sin', texto: 'Sin carga hoy' },
  { id: 'con', texto: 'Con carga hoy' },
];

const numero = (n: number) => new Intl.NumberFormat('es-AR', { maximumFractionDigits: 2 }).format(n);

/** Estado de la flota: lo que se cargo desde el bot (/flota), agrupado por tipo de equipo. Solo lectura. */
export function Flota() {
  const t = useTheme();
  const [filtro, setFiltro] = useState('todos');
  const lista = useCarga(() => consultas.flota(), []);

  const filas = (lista.datos ?? []).filter((e) => filtro === 'todos' || (filtro === 'con') === e.hoy);
  const porTipo = filas.reduce<Record<string, FlotaFila[]>>((acc, e) => ({ ...acc, [e.tipo]: [...(acc[e.tipo] ?? []), e] }), {});
  const conCarga = (lista.datos ?? []).filter((e) => e.hoy).length;

  return (
    <Pantalla titulo="Flota">
      {lista.datos ? (
        <Text style={[styles.cuerpo, { color: t.text }]}>
          Hoy hubo carga en {conCarga} de {lista.datos.length} equipos.
        </Text>
      ) : null}
      <View style={styles.fila}>
        {FILTROS.map((f) => (
          <Chip key={f.id} texto={f.texto} activo={f.id === filtro} onPress={() => setFiltro(f.id)} />
        ))}
      </View>
      {lista.error ? <Text style={[styles.cuerpo, { color: t.alerta }]}>No pude cargar: {lista.error}</Text> : null}
      {lista.datos && filas.length === 0 ? <Text style={[styles.cuerpo, { color: t.text }]}>No hay equipos con este filtro.</Text> : null}
      {Object.entries(porTipo).map(([tipo, equipos]) => (
        <View key={tipo} style={styles.grupo}>
          <Text style={[styles.tipo, { color: t.textSecondary }]}>{tipo}</Text>
          {equipos.map((e) => (
            <Tarjeta key={e.id} tono={e.hoy ? 'normal' : 'aviso'}>
              <Text style={[styles.interno, { color: t.text }]}>{e.interno}</Text>
              <View style={styles.fila}>
                <Etiqueta texto={e.hoy ? 'Con carga hoy' : 'Sin carga hoy'} tono={e.hoy ? 'ok' : 'aviso'} />
                {e.ultimaCarga ? <Etiqueta texto={`Última carga: ${formatearFecha(e.ultimaCarga)}`} tono="neutro" /> : null}
              </View>
              <Text style={[styles.cuerpo, { color: t.textSecondary }]}>
                {[
                  e.ultimoKm !== null ? `${numero(e.ultimoKm)} km` : null,
                  e.ultimasHoras !== null ? `${numero(e.ultimasHoras)} h` : null,
                  e.ultimoService ? `Service: ${e.ultimoService.servicio} (${formatearFecha(e.ultimoService.fecha)})` : null,
                ].filter(Boolean).join(' · ') || 'Sin lecturas ni service cargados'}
              </Text>
            </Tarjeta>
          ))}
        </View>
      ))}
    </Pantalla>
  );
}

const styles = StyleSheet.create({
  fila: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  grupo: { gap: 12 },
  tipo: { fontFamily: Fuentes.display, fontSize: 22, textTransform: 'uppercase', letterSpacing: 0.6 },
  interno: { fontFamily: Fuentes.display, fontSize: 26, textTransform: 'uppercase' },
  cuerpo: { fontFamily: Fuentes.textoFuerte, fontSize: 18, lineHeight: 26 },
});
