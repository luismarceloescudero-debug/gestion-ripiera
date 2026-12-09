/**
 * Cantera ilustrada — 20/11/2026.
 * Dos paletas reales (claro y oscuro) + 3 modos de tema (Claro / Oscuro / Automático).
 * Tipografía: Barlow Condensed (display) + Barlow (texto); elegidos sobre Space Grotesk + Inter
 * porque su x-height elevado y el grosor uniforme al 800 son más legibles al sol en móvil.
 */

import '@/global.css';

import { Platform } from 'react-native';

// Rediseño 20/11/2026 — Cantera ilustrada: paleta OSCURA (escena nocturna)
const PALETA_OSCURA = {
  text: '#f2f5f8',
  background: '#0d1117',
  backgroundElement: '#161c25',
  backgroundSelected: '#212a37',
  textSecondary: '#a9b6c6',
  acento: '#4cc9f0',
  acentoSuave: '#10303d',
  ok: '#3ddc97',
  okSuave: '#0f3a2b',
  alerta: '#ff6b5e',
  alertaSuave: '#40191a',
  aviso: '#ffc233',
  avisoSuave: '#3b2f0c',
  borde: '#2a3441',
} as const;

// Rediseño 20/11/2026 — Cantera ilustrada: paleta CLARA (escena diurna)
const PALETA_CLARA = {
  text: '#1a1f2e',
  background: '#f7f4ee',
  backgroundElement: '#ffffff',
  backgroundSelected: '#ede6d8',
  textSecondary: '#5a6478',
  acento: '#0094cc',
  acentoSuave: '#d0edfb',
  ok: '#1a9e6b',
  okSuave: '#d0f2e5',
  alerta: '#c73a30',
  alertaSuave: '#fce4e2',
  aviso: '#c06400',
  avisoSuave: '#fef1d8',
  borde: '#d8d0c0',
} as const;

// Colores de las "capas de terreno": cada material y cada tipo de parada tiene su color.
export const Capas = {
  ripio: '#e0a33a',
  arena: '#f2d28b',
  granza: '#8fa3b8',
  piedra: '#c8694a',
  produccion: '#3ddc97',
  clima: '#4cc9f0',
  rotura: '#ff6b5e',
  otro: '#b79cff',
} as const;

// "Plano de cantera": chapas de color sólido sobre el tablero oscuro. Texto OSCURO (tinta) sobre las claras.
// Los nombres son lugares, no colores: "amarillo" es el color principal de la paleta elegida, "celeste" el secundario, etc.
export type PaletaChapas = { tinta: string; papel: string; amarillo: string; celeste: string; verde: string; naranja: string; rojo: string };
export type NombrePaleta = 'cantera' | 'rio' | 'atardecer' | 'senal';

export const PALETAS: Record<NombrePaleta, { etiqueta: string; chapas: PaletaChapas }> = {
  cantera: { etiqueta: 'Cantera', chapas: { tinta: '#14181f', papel: '#f4efe3', amarillo: '#ffc400', celeste: '#4cc9f0', verde: '#3ddc97', naranja: '#ff8a3d', rojo: '#ff5a4d' } },
  rio: { etiqueta: 'Río', chapas: { tinta: '#0f1a1f', papel: '#eaf5f6', amarillo: '#2ee6c8', celeste: '#7aa2ff', verde: '#b6f03c', naranja: '#ffb454', rojo: '#ff6b8b' } },
  atardecer: { etiqueta: 'Atardecer', chapas: { tinta: '#1d1420', papel: '#fff0e4', amarillo: '#ff9a3c', celeste: '#c58bff', verde: '#34d399', naranja: '#ff7a8a', rojo: '#ff5252' } },
  senal: { etiqueta: 'Señal', chapas: { tinta: '#14141c', papel: '#fffbe6', amarillo: '#ffe14d', celeste: '#ff5fa2', verde: '#5eead4', naranja: '#ff7849', rojo: '#ff4d4d' } },
};

/** Paleta por defecto (para usos fuera de un componente). Dentro de un componente se usa `usePaleta()`. */
export const Chapas = PALETAS.cantera.chapas;

// Rotulación de señal vial (Barlow Condensed) para títulos y números; Barlow para el texto corrido.
export const Fuentes = {
  display: 'BarlowCondensed_800ExtraBold',
  displayMedio: 'BarlowCondensed_700Bold',
  texto: 'Barlow_500Medium',
  textoFuerte: 'Barlow_700Bold',
} as const;

export const Colors = { light: PALETA_CLARA, dark: PALETA_OSCURA } as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Fonts = Platform.select({
  ios: {
    /** iOS `UIFontDescriptorSystemDesignDefault` */
    sans: 'system-ui',
    /** iOS `UIFontDescriptorSystemDesignSerif` */
    serif: 'ui-serif',
    /** iOS `UIFontDescriptorSystemDesignRounded` */
    rounded: 'ui-rounded',
    /** iOS `UIFontDescriptorSystemDesignMonospaced` */
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 800;
