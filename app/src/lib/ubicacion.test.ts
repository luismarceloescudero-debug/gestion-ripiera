import { describe, expect, it } from 'vitest';
import { pedirUbicacion, type GeoNavegador } from './ubicacion';

// Spec docs/specs/clima-del-dia-en-la-escena.md sección 9: sin permiso o sin soporte, no se rompe nada.
const geo = (r: { ok: true; lat: number; lon: number } | { ok: false; codigo: number }): GeoNavegador => ({
  getCurrentPosition: (ok, error) => (r.ok ? ok({ coords: { latitude: r.lat, longitude: r.lon } }) : error({ code: r.codigo })),
});

describe('pedirUbicacion', () => {
  it('con permiso devuelve latitud y longitud', async () => {
    expect(await pedirUbicacion(geo({ ok: true, lat: -32.9, lon: -68.8 }))).toEqual({ lat: -32.9, lon: -68.8 });
  });
  it('sin permiso → motivo "permiso"', async () => {
    expect(await pedirUbicacion(geo({ ok: false, codigo: 1 }))).toEqual({ error: 'permiso' });
  });
  it('otro error del aparato → motivo "no-disponible"', async () => {
    expect(await pedirUbicacion(geo({ ok: false, codigo: 2 }))).toEqual({ error: 'no-disponible' });
  });
  it('tardó demasiado (código 3) → motivo "tiempo"', async () => {
    expect(await pedirUbicacion(geo({ ok: false, codigo: 3 }))).toEqual({ error: 'tiempo' });
  });
  it('sin geolocalización en el navegador → motivo "sin-soporte"', async () => {
    expect(await pedirUbicacion(undefined)).toEqual({ error: 'sin-soporte' });
  });
  it('si getCurrentPosition revienta, no revienta la app', async () => {
    expect(await pedirUbicacion({ getCurrentPosition: () => { throw new Error('x'); } })).toEqual({ error: 'no-disponible' });
  });
});
