import { StyleSheet, Text, View } from 'react-native';

import { Etiqueta } from '@/components/chip';
import { Tarjeta } from '@/components/tarjeta';
import { Fuentes } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { Conjunto, EquipoConjunto, EstadoEquipo } from '../../../core/conjuntos';
import { etiquetaEquipo } from '../../../core/grupos';

export const ESTADO: Record<EstadoEquipo, { texto: string; tono: 'ok' | 'alerta' | 'aviso' }> = {
  operativo: { texto: 'Operativo', tono: 'ok' }, en_reparacion: { texto: 'En taller', tono: 'aviso' },
  fuera_de_servicio: { texto: 'Fuera de servicio', tono: 'alerta' }, baja: { texto: 'Baja', tono: 'alerta' },
};
const dm = (f: string) => `${f.slice(8, 10)}/${f.slice(5, 7)}`;

/** «En taller desde 14/11», con la nota debajo si la hay. */
export function EstadoEquipoVista({ estado, desde, nota }: { estado: EstadoEquipo; desde?: string | null; nota?: string | null }) {
  const t = useTheme();
  return (
    <View style={styles.columna}>
      <Etiqueta texto={ESTADO[estado].texto + (desde && estado !== 'operativo' ? ` desde ${dm(desde)}` : '')} tono={ESTADO[estado].tono} />
      {nota ? <Text style={[styles.nota, { color: t.textSecondary }]}>{nota}</Text> : null}
    </View>
  );
}

const linea = (e: EquipoConjunto) => [e.ejes ? `${e.ejes} ejes` : 'ejes sin dato', e.capacidad].filter(Boolean).join(' · ');

function Equipo({ e, rol }: { e: EquipoConjunto; rol: string }) {
  const t = useTheme();
  return (
    <View style={styles.columna}>
      <Text style={[styles.rol, { color: t.textSecondary }]}>{rol}</Text>
      <Text style={[styles.interno, { color: t.text }]}>{etiquetaEquipo(e.interno, e.dominio)}</Text>
      <Text style={[styles.cuerpo, { color: t.textSecondary }]}>{linea(e)}</Text>
      <EstadoEquipoVista estado={e.estado} desde={e.estadoDesde} nota={e.nota} />
    </View>
  );
}

/** Un conjunto vigente: tractor + acoplado (batea, semi tanque o tolva) + chofer, con Completo / Incompleto. */
export function TarjetaConjunto({ c }: { c: Conjunto }) {
  const t = useTheme();
  const rol = c.acoplado.interno.startsWith('ST') ? 'Semi tanque' : c.acoplado.interno.startsWith('TO') ? 'Tolva' : 'Batea';
  return (
    <Tarjeta tono={c.completo ? 'normal' : 'aviso'}>
      <View style={styles.fila}>
        <Etiqueta texto={c.completo ? 'Completo' : 'Incompleto'} tono={c.completo ? 'ok' : 'aviso'} />
        {c.motivo ? <Text style={[styles.cuerpo, { color: t.text }]}>{c.motivo}</Text> : null}
      </View>
      <View style={styles.par}>
        <Equipo e={c.tractor} rol="Tractor" />
        <Equipo e={c.acoplado} rol={rol} />
      </View>
      <Text style={[styles.cuerpo, { color: t.text }]}>
        {c.ejes !== null ? `${c.tractor.ejes} + ${c.acoplado.ejes} = ${c.ejes} ejes` : 'Ejes sin dato'} · Chofer: {c.chofer ?? 'sin dato'} · desde {dm(c.desde)}
      </Text>
    </Tarjeta>
  );
}

const styles = StyleSheet.create({
  fila: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, alignItems: 'center' }, columna: { gap: 4, minWidth: 120 },
  par: { flexDirection: 'row', flexWrap: 'wrap', gap: 16, marginVertical: 8 },
  rol: { fontFamily: Fuentes.textoFuerte, fontSize: 14, textTransform: 'uppercase', letterSpacing: 1 },
  interno: { fontFamily: Fuentes.display, fontSize: 26, textTransform: 'uppercase' }, 
  cuerpo: { fontFamily: Fuentes.textoFuerte, fontSize: 18, lineHeight: 26 },
  nota: { fontFamily: Fuentes.texto, fontSize: 16, fontStyle: 'italic' },
});
