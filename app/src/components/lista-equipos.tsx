import { StyleSheet, Text, View } from 'react-native';

import { Etiqueta } from '@/components/chip';
import { EstadoEquipoVista } from '@/components/conjuntos';
import { Tarjeta } from '@/components/tarjeta';
import { Fuentes } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { textoEnEquipos, ultimoDe, type ChecklistDia } from '@/lib/checklist-vista';
import type { FlotaFila } from '@/lib/consultas';
import {
  etiquetaEquipo, type Combustible, type EquipoLista,
} from '../../../core/grupos';

const numero = (n: number) => new Intl.NumberFormat('es-AR', { maximumFractionDigits: 2 }).format(n);
const dm = (f: string) => `${f.slice(8, 10)}/${f.slice(5, 7)}`;

type Props = { e: EquipoLista; combustible?: Combustible; lectura?: FlotaFila; checklist: ChecklistDia };

/** Un equipo suelto: interno + dominio, estado, ultima carga de combustible y check list de hoy (de la base, solo lectura). */
export function TarjetaEquipo({ e, combustible, lectura, checklist }: Props) {
  const t = useTheme();
  return (
    <Tarjeta tono={e.estado === 'operativo' ? 'normal' : e.estado === 'en_reparacion' ? 'aviso' : 'alerta'}>
      <Text style={[styles.interno, { color: t.text }]}>{etiquetaEquipo(e.interno, e.dominio)}</Text>
      <Text style={[styles.cuerpo, { color: t.textSecondary }]}>
        {[e.tipo, e.marca, e.modelo, e.ejes ? `${e.ejes} ejes` : null, e.capacidad].filter(Boolean).join(' · ')}
      </Text>
      <View style={styles.fila}>
        <EstadoEquipoVista estado={e.estado} desde={e.estadoDesde} nota={e.nota} />
        {e.ubicacion ? <Etiqueta texto={e.ubicacion} tono="neutro" /> : null}
      </View>
      <Text style={[styles.cuerpo, { color: t.text }]}>
        {combustible ? `Combustible: ${combustible.ultima.litros} L el ${dm(combustible.ultima.fecha)} · ${combustible.litros30} L en 30 días` : 'Combustible: sin cargas en 30 días'}
      </Text>
      <Text style={[styles.cuerpo, { color: t.textSecondary }]}>
        {[
          lectura?.ultimoKm != null ? `${numero(lectura.ultimoKm)} km` : null,
          lectura?.ultimasHoras != null ? `${numero(lectura.ultimasHoras)} h` : null,
          lectura?.ultimoService ? `Service: ${lectura.ultimoService.servicio} (${dm(lectura.ultimoService.fecha)})` : null,
        ].filter(Boolean).join(' · ') || 'Sin lecturas ni service cargados'}
      </Text>
      <Text style={[styles.cuerpo, { color: t.text }]}>{textoEnEquipos(ultimoDe(checklist, e.interno))}</Text>
    </Tarjeta>
  );
}

const styles = StyleSheet.create({
  fila: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, alignItems: 'center' },
  interno: { fontFamily: Fuentes.display, fontSize: 26, textTransform: 'uppercase' },
  cuerpo: { fontFamily: Fuentes.textoFuerte, fontSize: 18, lineHeight: 26 },
});
