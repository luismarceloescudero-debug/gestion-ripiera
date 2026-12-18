import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Chip, Etiqueta } from '@/components/chip';
import { EstadoEquipoVista } from '@/components/conjuntos';
import { Tarjeta } from '@/components/tarjeta';
import { Fuentes } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { FlotaFila } from '@/lib/consultas';
import {
  alternarItem, etiquetaEquipo, ITEMS_CHECKLIST, itemsTildados, leerChecklist, type Checklist, type Combustible, type EquipoLista,
} from '../../../core/grupos';

const CLAVE = 'ripiera.checklist.v1';
const numero = (n: number) => new Intl.NumberFormat('es-AR', { maximumFractionDigits: 2 }).format(n);
const dm = (f: string) => `${f.slice(8, 10)}/${f.slice(5, 7)}`;

/** Checklist del dia por equipo: se guarda en el aparato (como el esquema), sin base de datos. */
export function useChecklist(dia: string) {
  const [lista, setLista] = useState<Checklist>({});
  const [cargado, setCargado] = useState(false);
  useEffect(() => { AsyncStorage.getItem(CLAVE).then((j) => setLista(leerChecklist(j))).catch(() => {}).finally(() => setCargado(true)); }, []);
  useEffect(() => { if (cargado) AsyncStorage.setItem(CLAVE, JSON.stringify(lista)).catch(() => {}); }, [lista, cargado]);
  return { lista, alternar: (id: string, item: string) => setLista((l) => alternarItem(l, id, dia, item)) };
}

type Props = { e: EquipoLista; combustible?: Combustible; lectura?: FlotaFila; dia: string; checklist: ReturnType<typeof useChecklist> };

/** Un equipo suelto: interno + dominio, estado, ultima carga de combustible y checklist del dia. */
export function TarjetaEquipo({ e, combustible, lectura, dia, checklist }: Props) {
  const t = useTheme();
  const [abierto, setAbierto] = useState(false);
  const tildados = itemsTildados(checklist.lista, e.id, dia);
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
      <Chip texto={`Checklist ${tildados.length}/${ITEMS_CHECKLIST.length}`} activo={abierto} onPress={() => setAbierto(!abierto)} />
      {abierto ? (
        <View style={styles.fila}>
          {ITEMS_CHECKLIST.map((i) => <Chip key={i} texto={`${tildados.includes(i) ? '✓ ' : ''}${i}`} activo={tildados.includes(i)} onPress={() => checklist.alternar(e.id, i)} />)}
        </View>
      ) : null}
    </Tarjeta>
  );
}

const styles = StyleSheet.create({
  fila: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, alignItems: 'center' },
  interno: { fontFamily: Fuentes.display, fontSize: 26, textTransform: 'uppercase' },
  cuerpo: { fontFamily: Fuentes.textoFuerte, fontSize: 18, lineHeight: 26 },
});
