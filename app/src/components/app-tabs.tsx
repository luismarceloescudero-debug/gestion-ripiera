import { Tabs } from 'expo-router';
import { useWindowDimensions } from 'react-native';

import { BarraPestanas } from '@/components/barra-pestanas';
import { Dibujo, type NombreDibujo } from '@/components/dibujo';
import { usePaleta } from '@/components/paleta';
import { ANCHO_COMPU } from '@/components/pantalla';
import { Fuentes } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

const PANTALLAS: { name: string; title: string; dibujo: NombreDibujo }[] = [
  { name: 'index', title: 'Hoy', dibujo: 'hoy' },
  { name: 'historico', title: 'Historia', dibujo: 'historico' },
  { name: 'equipos', title: 'Equipos', dibujo: 'equipos' },
  { name: 'rendimiento', title: 'Rendimiento', dibujo: 'reloj' },
  { name: 'infraestructura', title: 'Infra', dibujo: 'flota' },
  { name: 'pesadas', title: 'Pesadas', dibujo: 'pesadas' },
  { name: 'requerimiento', title: 'Hormigón', dibujo: 'hormigon' },
  { name: 'chat', title: 'Chat', dibujo: 'chat' },
  { name: 'a-revisar', title: 'Revisar', dibujo: 'revisar' },
  { name: 'esquema', title: 'Esquema', dibujo: 'grafico' },
];

/** En el celular, las pestañas van abajo; en una pantalla grande, en una barra lateral con letra más grande. */
export default function AppTabs() {
  const t = useTheme();
  const { chapas } = usePaleta();
  const compu = useWindowDimensions().width >= ANCHO_COMPU;
  return (
    <Tabs
      tabBar={compu ? undefined : (props) => <BarraPestanas {...props} />}
      screenOptions={{
        headerShown: false,
        tabBarPosition: compu ? 'left' : 'bottom',
        tabBarActiveTintColor: chapas.amarillo,
        tabBarActiveBackgroundColor: 'rgba(255,255,255,0.08)',
        tabBarInactiveTintColor: t.textSecondary,
        tabBarStyle: compu
          ? { backgroundColor: t.backgroundElement, borderRightColor: t.borde, borderRightWidth: 1, width: 190, paddingTop: 12 }
          : { backgroundColor: t.backgroundElement, borderTopColor: t.borde, borderTopWidth: 1 },
        tabBarLabelStyle: { fontFamily: Fuentes.displayMedio, fontSize: compu ? 20 : 13, textTransform: 'uppercase', letterSpacing: 0.3 },
      }}>
      {PANTALLAS.map((p) => (
        <Tabs.Screen
          key={p.name}
          name={p.name}
          options={{
            title: p.title,
            tabBarIcon: ({ color, focused }) => (
              <Dibujo nombre={p.dibujo} tamano={compu ? 34 : 28} trazo={color as string} acento={focused ? chapas.amarillo : (color as string)} />
            ),
          }}
        />
      ))}
    </Tabs>
  );
}
