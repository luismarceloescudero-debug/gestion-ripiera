import { describe, expect, it } from 'vitest';
import { condicionDiaria, elegirEscenario, fuenteDelDia, type ClimaDia } from './escenario';

// Spec: docs/specs/clima-del-dia-en-la-escena.md

const dia = (d: Partial<ClimaDia>): ClimaDia => ({ condicion: 'despejado', lluviaMm: 0, vientoMaxKmh: 10, ...d });

describe('fuenteDelDia', () => {
  it('hoy → ahora', () => expect(fuenteDelDia('2026-12-16', '2026-12-16')).toBe('ahora'));
  it('ayer → historico', () => expect(fuenteDelDia('2026-12-15', '2026-12-16')).toBe('historico'));
  it('mañana → pronostico', () => expect(fuenteDelDia('2026-12-17', '2026-12-16')).toBe('pronostico'));
  it('dentro de 8 días → pronostico', () => expect(fuenteDelDia('2026-12-24', '2026-12-16')).toBe('pronostico'));
  it('dentro de 9 días → sin-dato', () => expect(fuenteDelDia('2026-12-25', '2026-12-16')).toBe('sin-dato'));
  it('cruza el fin de mes', () => expect(fuenteDelDia('2027-01-02', '2026-12-28')).toBe('pronostico'));
});

describe('condicionDiaria', () => {
  it('seco y calmo → despejado', () => expect(condicionDiaria({ tMax: 30, tMin: 15, lluviaMm: 0, vientoMaxKmh: 20 })).toBe('despejado'));
  it('2 mm → lluvia', () => expect(condicionDiaria({ tMax: 25, tMin: 14, lluviaMm: 2, vientoMaxKmh: 10 })).toBe('lluvia'));
  it('1,9 mm no alcanza para lluvia', () => expect(condicionDiaria({ tMax: 25, tMin: 14, lluviaMm: 1.9, vientoMaxKmh: 10 })).toBe('despejado'));
  it('15 mm → tormenta', () => expect(condicionDiaria({ tMax: 28, tMin: 16, lluviaMm: 15, vientoMaxKmh: 30 })).toBe('tormenta'));
  it('viento de 36 km/h sin lluvia → viento (zonda)', () => expect(condicionDiaria({ tMax: 33, tMin: 18, lluviaMm: 0, vientoMaxKmh: 36 })).toBe('viento'));
  it('lluvia gana al viento', () => expect(condicionDiaria({ tMax: 20, tMin: 10, lluviaMm: 5, vientoMaxKmh: 50 })).toBe('lluvia'));
  it('precipitación con máxima de 2 °C → nieve', () => expect(condicionDiaria({ tMax: 2, tMin: -3, lluviaMm: 1, vientoMaxKmh: 10 })).toBe('nieve'));
  it('cubierto y seco → nublado', () => expect(condicionDiaria({ tMax: 18, tMin: 9, lluviaMm: 0, vientoMaxKmh: 10, cubierto: true })).toBe('nublado'));
});

describe('elegirEscenario', () => {
  it('sin dato → neutro', () => {
    const e = elegirEscenario(undefined, 12, false);
    expect(e.nombre).toBe('neutro');
    expect(e.astro).toBe('ninguno');
  });
  it('despejado a mediodía → soleado con sol', () => {
    const e = elegirEscenario(dia({}), 12, false);
    expect(e.nombre).toBe('soleado');
    expect(e.astro).toBe('sol');
    expect(e.lluvia).toBe(0);
  });
  it('nublado → 3 nubes y sin sol', () => {
    const e = elegirEscenario(dia({ condicion: 'nublado' }), 12, false);
    expect(e.nombre).toBe('nublado');
    expect(e.nubes).toBe(3);
    expect(e.astro).toBe('ninguno');
  });
  it('lluvia → gotas y charco', () => {
    const e = elegirEscenario(dia({ condicion: 'lluvia', lluviaMm: 4 }), 12, false);
    expect(e.nombre).toBe('lluvia');
    expect(e.lluvia).toBe(1);
    expect(e.charco).toBe(true);
  });
  it('tormenta → lluvia fuerte y relámpago', () => {
    const e = elegirEscenario(dia({ condicion: 'tormenta', lluviaMm: 20 }), 12, false);
    expect(e.lluvia).toBe(2);
    expect(e.relampago).toBe(true);
  });
  it('viento → polvo y bandera estirada', () => {
    const e = elegirEscenario(dia({ condicion: 'viento', vientoMaxKmh: 60 }), 12, false);
    expect(e.nombre).toBe('viento');
    expect(e.polvo).toBe(true);
    expect(e.banderaEstirada).toBe(true);
  });
  it('niebla → niebla', () => expect(elegirEscenario(dia({ condicion: 'niebla' }), 12, false).niebla).toBe(true));
  it('nieve → copos y suelo blanco', () => {
    const e = elegirEscenario(dia({ condicion: 'nieve', tMax: 1, tMin: -4, lluviaMm: 3 }), 12, false);
    expect(e.nombre).toBe('nieve');
    expect(e.copos).toBe(true);
    expect(e.escarcha).toBe(true);
  });
  it('mínima bajo cero y despejado → helada con escarcha', () => {
    const e = elegirEscenario(dia({ tMax: 12, tMin: -2 }), 12, false);
    expect(e.nombre).toBe('helada');
    expect(e.escarcha).toBe(true);
    expect(e.astro).toBe('sol');
  });
  it('helada no tapa la lluvia', () => expect(elegirEscenario(dia({ condicion: 'lluvia', tMin: -1, lluviaMm: 3 }), 12, false).nombre).toBe('lluvia'));
  it('de noche despejado → noche con luna', () => {
    const e = elegirEscenario(dia({}), 23, false);
    expect(e.nombre).toBe('noche');
    expect(e.astro).toBe('luna');
    expect(e.momento).toBe('noche');
  });
  it('de noche con lluvia → sigue lloviendo, sin luna', () => {
    const e = elegirEscenario(dia({ condicion: 'lluvia', lluviaMm: 5 }), 2, false);
    expect(e.momento).toBe('noche');
    expect(e.lluvia).toBe(1);
    expect(e.astro).toBe('ninguno');
  });
  it('tema oscuro → noche aunque sea mediodía', () => expect(elegirEscenario(dia({}), 12, true).momento).toBe('noche'));
  it('atardecer despejado cambia el cielo', () => {
    const tarde = elegirEscenario(dia({}), 19, false);
    expect(tarde.momento).toBe('atardecer');
    expect(tarde.cielo).not.toEqual(elegirEscenario(dia({}), 12, false).cielo);
  });
  it('cada escenario tiene un título en castellano', () => {
    expect(elegirEscenario(dia({ condicion: 'viento' }), 12, false).titulo).toMatch(/viento/i);
    expect(elegirEscenario(undefined, 12, false).titulo).toMatch(/sin dato/i);
  });
});
