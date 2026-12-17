import { describe, expect, it } from 'vitest';
import { buscarLugar } from './lugar';

// Datos inventados con la forma de la búsqueda de lugares de Open-Meteo.
const respuesta = (json: unknown, ok = true) => (async () => ({ ok, json: async () => json })) as unknown as typeof fetch;

describe('buscarLugar', () => {
  it('devuelve latitud, longitud y nombre del primer resultado', async () => {
    const f = respuesta({ results: [{ name: 'Tunuyán', admin1: 'Mendoza', latitude: -33.57, longitude: -69.02 }] });
    expect(await buscarLugar('Tunuyan', f)).toEqual({ lat: -33.57, lon: -69.02, nombre: 'Tunuyán, Mendoza' });
  });
  it('manda solo el nombre escrito, en la dirección de Open-Meteo', async () => {
    let url = '';
    await buscarLugar('San Juan', (async (u: string) => { url = u; return { ok: true, json: async () => ({}) }; }) as unknown as typeof fetch);
    expect(url).toContain('geocoding-api.open-meteo.com');
    expect(url).toContain('name=San%20Juan');
    expect(url).not.toMatch(/key|token/i);
  });
  it('sin resultados → undefined', async () => expect(await buscarLugar('zzzz', respuesta({}))).toBeUndefined());
  it('nombre vacío → undefined y sin pedir nada', async () => {
    let llamado = false;
    expect(await buscarLugar('  ', (async () => { llamado = true; }) as unknown as typeof fetch)).toBeUndefined();
    expect(llamado).toBe(false);
  });
  it('error del servicio o de red → undefined, no revienta', async () => {
    expect(await buscarLugar('Mendoza', respuesta({}, false))).toBeUndefined();
    expect(await buscarLugar('Mendoza', (async () => { throw new Error('red'); }) as unknown as typeof fetch)).toBeUndefined();
  });
});
