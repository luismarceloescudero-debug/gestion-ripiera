import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { Chip, Etiqueta } from '@/components/chip';
import { Pantalla } from '@/components/pantalla';
import { Tarjeta } from '@/components/tarjeta';
import { Fuentes } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import {
  editar, ELEMENTOS, GRUPOS_INFRA, leerEdiciones, valorDe, volverAReferencia, type CampoInfra, type Ediciones, type Elemento, type GrupoInfra,
} from '../../../core/infraestructura';

const CLAVE = 'ripiera.infraestructura.v1';

/** Un dato: se escribe y se guarda al salir del campo. Dice «referencia» o «editado». */
function Campo({ c, valor, editado, alGuardar }: { c: CampoInfra; valor: string; editado: boolean; alGuardar: (v: string) => void }) {
  const t = useTheme();
  const [texto, setTexto] = useState(valor);
  return (
    <View style={styles.campo}>
      <Text style={[styles.etiqueta, { color: t.textSecondary }]}>{c.etiqueta}{c.unidad ? ` (${c.unidad})` : ''}</Text>
      <View style={styles.fila}>
        <TextInput
          accessibilityLabel={c.etiqueta}
          value={texto}
          onChangeText={setTexto}
          onEndEditing={() => alGuardar(texto)}
          onBlur={() => alGuardar(texto)}
          style={[styles.entrada, { color: t.text, borderColor: t.borde, backgroundColor: t.backgroundElement }]}
        />
        <Etiqueta texto={editado ? 'editado' : c.fuente === 'esquema' ? 'del esquema' : 'referencia'} tono={editado ? 'ok' : c.fuente === 'esquema' ? 'neutro' : 'aviso'} />
      </View>
    </View>
  );
}

/** Lo fijo de la Ripiera con datos de referencia que el dueño corrige. Se guarda en el aparato, sin base de datos. */
export function Infraestructura() {
  const t = useTheme();
  const [grupo, setGrupo] = useState<GrupoInfra | 'todos'>('todos');
  const [ediciones, setEdiciones] = useState<Ediciones>({});
  const [cargado, setCargado] = useState(false);
  useEffect(() => { AsyncStorage.getItem(CLAVE).then((j) => setEdiciones(leerEdiciones(j))).catch(() => {}).finally(() => setCargado(true)); }, []);
  useEffect(() => { if (cargado) AsyncStorage.setItem(CLAVE, JSON.stringify(ediciones)).catch(() => {}); }, [ediciones, cargado]);

  const grupos = GRUPOS_INFRA.filter((g) => grupo === 'todos' || g.id === grupo);
  return (
    <Pantalla titulo={"Infraes\u00ADtructura"}>
      <Text style={[styles.cuerpo, { color: t.textSecondary }]}>
        Los datos marcados «referencia» son valores típicos, no medidos en la Ripiera. Tocá un dato y escribí el real: queda «editado».
      </Text>
      <View style={styles.fila}>
        <Chip texto="Todo" activo={grupo === 'todos'} onPress={() => setGrupo('todos')} />
        {GRUPOS_INFRA.map((g) => <Chip key={g.id} texto={g.texto} activo={g.id === grupo} onPress={() => setGrupo(g.id)} />)}
      </View>
      {grupos.map((g) => (
        <View key={g.id} style={styles.grupo}>
          <Text style={[styles.tipo, { color: t.textSecondary }]}>{g.texto}</Text>
          {ELEMENTOS.filter((e) => e.grupo === g.id).map((e: Elemento) => (
            <Tarjeta key={e.id} tono="normal">
              <Text style={[styles.nombre, { color: t.text }]}>{e.nombre}</Text>
              {e.campos.map((c) => {
                const v = valorDe(ediciones, e.id, c);
                return <Campo key={`${c.clave}|${v.valor}`} c={c} valor={v.valor} editado={v.editado} alGuardar={(x) => setEdiciones((p) => editar(p, e.id, c, x))} />;
              })}
              <Pressable accessibilityRole="button" onPress={() => setEdiciones((p) => volverAReferencia(p, e.id))}>
                <Text style={[styles.enlace, { color: t.textSecondary }]}>Volver a la referencia</Text>
              </Pressable>
            </Tarjeta>
          ))}
        </View>
      ))}
    </Pantalla>
  );
}

const styles = StyleSheet.create({
  fila: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, alignItems: 'center' },
  grupo: { gap: 12 },
  campo: { gap: 4 },
  tipo: { fontFamily: Fuentes.display, fontSize: 22, textTransform: 'uppercase', letterSpacing: 0.6 },
  nombre: { fontFamily: Fuentes.display, fontSize: 24, textTransform: 'uppercase' },
  etiqueta: { fontFamily: Fuentes.textoFuerte, fontSize: 15 },
  entrada: { fontFamily: Fuentes.textoFuerte, fontSize: 18, borderWidth: 2, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8, minWidth: 160, minHeight: 44 },
  enlace: { fontFamily: Fuentes.textoFuerte, fontSize: 16, textDecorationLine: 'underline', paddingVertical: 8 },
  cuerpo: { fontFamily: Fuentes.textoFuerte, fontSize: 18, lineHeight: 26 },
});
