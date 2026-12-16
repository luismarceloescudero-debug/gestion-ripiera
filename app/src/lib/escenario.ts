/**
 * Clima del día elegido → escenario de la escena de Hoy.
 * Spec: docs/specs/clima-del-dia-en-la-escena.md. Lógica pura, sin red, para poder testearla.
 */
import type { CondicionClima } from './clima';

export type FuenteClima = 'ahora' | 'pronostico' | 'historico' | 'sin-dato';

/** Lo que se sabe del clima de un día (o de este momento, si es hoy). */
export type ClimaDia = {
  condicion: CondicionClima;
  tMax?: number;
  tMin?: number;
  lluviaMm: number;
  vientoMaxKmh: number;
};

export type NombreEscenario =
  | 'soleado' | 'nublado' | 'lluvia' | 'tormenta' | 'viento' | 'niebla' | 'nieve' | 'helada' | 'noche' | 'neutro';

export type Escenario = {
  nombre: NombreEscenario;
  titulo: string;
  momento: 'amanecer' | 'dia' | 'atardecer' | 'noche';
  cielo: [string, string];
  astro: 'sol' | 'luna' | 'ninguno';
  nubes: 0 | 1 | 2 | 3;
  nubesOscuras: boolean;
  lluvia: 0 | 1 | 2;
  charco: boolean;
  relampago: boolean;
  polvo: boolean;
  banderaEstirada: boolean;
  niebla: boolean;
  copos: boolean;
  escarcha: boolean;
};

/** Días hacia adelante que cubre el pronóstico de MET Norway. */
export const DIAS_PRONOSTICO = 8;

const diaUTC = (iso: string) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / 86_400_000;

/** De dónde sale el clima del día elegido. */
export function fuenteDelDia(fecha: string, hoy: string): FuenteClima {
  const dif = diaUTC(fecha) - diaUTC(hoy);
  if (dif === 0) return 'ahora';
  if (dif < 0) return 'historico';
  return dif <= DIAS_PRONOSTICO ? 'pronostico' : 'sin-dato';
}

/** Condición de un día entero a partir de sus totales (pronóstico juntado o histórico). */
export function condicionDiaria(d: { tMax?: number; tMin?: number; lluviaMm: number; vientoMaxKmh: number; cubierto?: boolean }): CondicionClima {
  if (d.lluviaMm >= 1 && d.tMax !== undefined && d.tMax <= 2) return 'nieve';
  if (d.lluviaMm >= 15) return 'tormenta';
  if (d.lluviaMm >= 2) return 'lluvia';
  if (d.vientoMaxKmh >= 36) return 'viento';
  if (d.cubierto) return 'nublado';
  return 'despejado';
}

const CIELOS: Record<string, [string, string]> = {
  noche: ['#0b1222', '#1a2744'], amanecer: ['#2d1b69', '#c86b48'], atardecer: ['#c2410c', '#fb923c'],
  soleado: ['#0ea5e9', '#bae6fd'], nublado: ['#4b5563', '#9ca3af'], lluvia: ['#1e3a5f', '#4b6b8f'],
  tormenta: ['#111827', '#374151'], viento: ['#b9824a', '#e8c48f'], niebla: ['#9ca3af', '#d1d5db'],
  nieve: ['#94a3b8', '#e2e8f0'], helada: ['#7dd3fc', '#e0f2fe'], neutro: ['#64748b', '#cbd5e1'],
};

const TITULOS: Record<NombreEscenario, string> = {
  soleado: 'Soleado', nublado: 'Nublado', lluvia: 'Lluvia', tormenta: 'Tormenta', viento: 'Viento con polvo (zonda)',
  niebla: 'Niebla', nieve: 'Nieve', helada: 'Helada', noche: 'Noche despejada', neutro: 'Sin dato del clima',
};

/** Elige el escenario según el clima y la hora (0-23). Tema oscuro = misma escena de noche. */
export function elegirEscenario(clima: ClimaDia | undefined, hora: number, oscuro: boolean): Escenario {
  const momento: Escenario['momento'] =
    oscuro || hora < 5 || hora >= 21 ? 'noche' : hora < 9 ? 'amanecer' : hora >= 18 ? 'atardecer' : 'dia';
  const noche = momento === 'noche';
  const c = clima?.condicion;
  const helada = !!clima && clima.tMin !== undefined && clima.tMin <= 0 && (c === 'despejado' || c === 'nublado');
  const nombre: NombreEscenario = !clima ? 'neutro'
    : helada ? 'helada'
    : c === 'despejado' ? (noche ? 'noche' : 'soleado')
    : c!;
  const despejado = nombre === 'soleado' || nombre === 'noche' || nombre === 'helada';
  const cielo = noche ? CIELOS.noche : despejado && momento !== 'dia' ? CIELOS[momento] : CIELOS[nombre];
  return {
    nombre,
    titulo: TITULOS[nombre],
    momento,
    cielo,
    astro: !despejado && nombre !== 'viento' ? 'ninguno' : noche ? 'luna' : 'sol',
    nubes: nombre === 'nublado' || nombre === 'tormenta' ? 3 : nombre === 'lluvia' || nombre === 'nieve' ? 2 : nombre === 'neutro' ? 1 : 0,
    nubesOscuras: nombre === 'tormenta' || nombre === 'lluvia',
    lluvia: nombre === 'tormenta' ? 2 : nombre === 'lluvia' ? 1 : 0,
    charco: nombre === 'lluvia' || nombre === 'tormenta',
    relampago: nombre === 'tormenta',
    polvo: nombre === 'viento',
    banderaEstirada: nombre === 'viento' || nombre === 'tormenta',
    niebla: nombre === 'niebla',
    copos: nombre === 'nieve',
    escarcha: nombre === 'nieve' || nombre === 'helada',
  };
}
