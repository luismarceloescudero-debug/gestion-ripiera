import { describe, expect, it } from 'vitest';

import { consultasDemo } from './consultas-demo';
import { diaInicial } from './consultas';

describe('dia inicial de las pantallas', () => {
  it('la demo informa su ultimo dia con datos', async () => {
    expect(await consultasDemo.ultimoDia()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
  it('sin dato todavia abre en hoy', () => {
    expect(diaInicial(undefined, '2026-12-16')).toBe('2026-12-16');
  });
  it('con dato abre en el ultimo dia cargado, aunque sea anterior a hoy', () => {
    expect(diaInicial('2026-12-15', '2026-12-16')).toBe('2026-12-15');
  });
  it('si el ultimo dia cargado es futuro, abre en hoy', () => {
    expect(diaInicial('2026-12-20', '2026-12-16')).toBe('2026-12-16');
  });
});
