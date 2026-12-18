// @vitest-environment node
import { createElement } from 'react';
// @ts-ignore: sin tipos de react-dom en la app (solo se usa en esta prueba)
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

// @ts-ignore: react-native-web no trae tipos
vi.mock('react-native', async () => await import('react-native-web'));
vi.mock('react-native-reanimated', async () => {
  // @ts-ignore: react-native-web no trae tipos
  const { View } = await import('react-native-web');
  const anim = { delay: () => anim, duration: () => anim, reduceMotion: () => anim };
  return { default: { View }, FadeIn: anim, FadeInDown: anim, ReduceMotion: { System: 'system' } };
});
vi.mock('@/components/detalle-tarjeta', () => ({ DetalleTarjeta: () => null }));
vi.mock('@/components/dibujo', () => ({ Dibujo: () => null }));
vi.mock('@/components/paleta', () => ({ usePaleta: () => ({ chapas: { papel: '#fff', amarillo: '#ff0', celeste: '#0ff', verde: '#0f0', naranja: '#f80', rojo: '#f00', tinta: '#111' } }) }));
vi.mock('@/hooks/use-theme', () => ({ useTheme: () => ({ backgroundElement: '#eee', text: '#111', textSecondary: '#555', acento: '#07f', borde: '#ccc', alerta: '#f00', alertaSuave: '#fee', ok: '#0a0', okSuave: '#efe', aviso: '#fa0', avisoSuave: '#ffe' }) }));
vi.mock('@/constants/theme', () => ({ Fuentes: { display: 'd', texto: 't', textoFuerte: 'tf' } }));

import { Tarjeta } from './tarjeta';

/** Cuenta cuántos controles «botón» quedan anidados dentro de otro (HTML inválido en web). */
function botonesAnidados(html: string): number {
  const re = /<(\/?)(button|[a-z]+)([^>]*)>/gi;
  const pila: boolean[] = [];
  let anidados = 0;
  for (const m of html.matchAll(re)) {
    const [, cierra, tag, attrs] = m;
    if (/^(br|img|input|hr|meta|link)$/i.test(tag)) continue;
    if (cierra) { pila.pop(); continue; }
    const esBoton = tag.toLowerCase() === 'button' || /role="button"/.test(attrs);
    if (esBoton && pila.some(Boolean)) anidados++;
    if (!/\/$/.test(attrs)) pila.push(esBoton);
  }
  return anidados;
}

describe('Tarjeta con detalle y ayuda', () => {
  it('el botón «?» no queda adentro del botón de la tarjeta', () => {
    const html = renderToStaticMarkup(createElement(Tarjeta, { titulo: 'Equipos', ayuda: 'texto', detalle: createElement('div'), children: createElement('div', null, 'hola') }));
    expect(html).toContain('Explicámelo');
    expect(html).toContain('Ver el detalle de Equipos');
    expect(botonesAnidados(html)).toBe(0);
  });
});
