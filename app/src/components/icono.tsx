import type { ComponentProps } from 'react';
import { SymbolView } from 'expo-symbols';

import { useTheme } from '@/hooks/use-theme';

type Nombre = 'hoy' | 'historico' | 'equipos' | 'flota' | 'pesadas' | 'hormigon' | 'chat' | 'revisar' | 'atras' | 'adelante' | 'alerta' | 'reloj' | 'balanza' | 'ok';

// Un mismo dibujo en iOS (SF Symbols) y en Android/web (Material Symbols).
const MAPA: Record<Nombre, { ios: string; android: string }> = {
  hoy: { ios: 'sun.max.fill', android: 'today' },
  historico: { ios: 'chart.bar.fill', android: 'bar_chart' },
  equipos: { ios: 'wrench.and.screwdriver.fill', android: 'construction' },
  flota: { ios: 'truck.box.fill', android: 'local_shipping' },
  pesadas: { ios: 'scalemass.fill', android: 'scale' },
  hormigon: { ios: 'shippingbox.fill', android: 'inventory_2' },
  chat: { ios: 'bubble.left.and.bubble.right.fill', android: 'forum' },
  revisar: { ios: 'exclamationmark.bubble.fill', android: 'rate_review' },
  atras: { ios: 'chevron.left', android: 'chevron_left' },
  adelante: { ios: 'chevron.right', android: 'chevron_right' },
  alerta: { ios: 'exclamationmark.triangle.fill', android: 'warning' },
  reloj: { ios: 'clock.fill', android: 'schedule' },
  balanza: { ios: 'scalemass.fill', android: 'scale' },
  ok: { ios: 'checkmark.circle.fill', android: 'check_circle' },
};

export function Icono({ nombre, tamano = 24, color }: { nombre: Nombre; tamano?: number; color?: string }) {
  const t = useTheme();
  const m = MAPA[nombre];
  return (
    <SymbolView
      name={{ ios: m.ios, android: m.android, web: m.android } as unknown as ComponentProps<typeof SymbolView>['name']}
      size={tamano}
      tintColor={color ?? t.text}
    />
  );
}
