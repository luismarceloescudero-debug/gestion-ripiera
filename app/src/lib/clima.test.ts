import { describe, expect, it } from 'vitest';
import { mapearSimboloACondicion, parsearRespuesta } from './clima';

// ── mapearSimboloACondicion ─────────────────────────────────────────────────

describe('mapearSimboloACondicion', () => {
  it('clearsky_day → despejado', () => expect(mapearSimboloACondicion('clearsky_day')).toBe('despejado'));
  it('clearsky_night → despejado', () => expect(mapearSimboloACondicion('clearsky_night')).toBe('despejado'));
  it('fair_day → despejado', () => expect(mapearSimboloACondicion('fair_day')).toBe('despejado'));
  it('thunder → tormenta', () => expect(mapearSimboloACondicion('thunder')).toBe('tormenta'));
  it('lightrainandthunder → tormenta', () => expect(mapearSimboloACondicion('lightrainandthunder')).toBe('tormenta'));
  it('fog → niebla', () => expect(mapearSimboloACondicion('fog')).toBe('niebla'));
  it('rain → lluvia', () => expect(mapearSimboloACondicion('rain')).toBe('lluvia'));
  it('lightrain → lluvia', () => expect(mapearSimboloACondicion('lightrain')).toBe('lluvia'));
  it('heavyrain → lluvia', () => expect(mapearSimboloACondicion('heavyrain')).toBe('lluvia'));
  it('heavyrainshowers_day → lluvia', () => expect(mapearSimboloACondicion('heavyrainshowers_day')).toBe('lluvia'));
  it('lightsleet → nieve', () => expect(mapearSimboloACondicion('lightsleet')).toBe('nieve'));
  it('snow → nieve', () => expect(mapearSimboloACondicion('snow')).toBe('nieve'));
  it('heavysnow → nieve', () => expect(mapearSimboloACondicion('heavysnow')).toBe('nieve'));
  it('cloudy → nublado', () => expect(mapearSimboloACondicion('cloudy')).toBe('nublado'));
  it('partlycloudy_day → nublado', () => expect(mapearSimboloACondicion('partlycloudy_day')).toBe('nublado'));
});

// ── parsearRespuesta ────────────────────────────────────────────────────────

function entrada(time: string, temp: number, wind: number, symbol: string, precip: number) {
  return {
    time,
    data: {
      instant: { details: { air_temperature: temp, wind_speed: wind } },
      next_1_hours: { summary: { symbol_code: symbol }, details: { precipitation_amount: precip } },
    },
  };
}

const AHORA = new Date().toISOString();
const EN_1H = new Date(Date.now() + 3_600_000).toISOString();
const EN_2H = new Date(Date.now() + 7_200_000).toISOString();

const MOCK: { properties: { timeseries: ReturnType<typeof entrada>[] } } = {
  properties: {
    timeseries: [
      entrada(AHORA, 22, 3, 'clearsky_day', 0),
      entrada(EN_1H, 20, 5, 'partlycloudy_day', 0.5),
      entrada(EN_2H, 18, 7, 'rain', 2.1),
    ],
  },
};

describe('parsearRespuesta', () => {
  it('devuelve temperatura actual redondeada', () => {
    expect(parsearRespuesta(MOCK as any).actual.temperatura).toBe(22);
  });
  it('condición despejada con viento bajo', () => {
    expect(parsearRespuesta(MOCK as any).actual.condicion).toBe('despejado');
  });
  it('convierte viento a km/h', () => {
    // 3 m/s × 3.6 = 10.8 → 11
    expect(parsearRespuesta(MOCK as any).actual.viento).toBe(11);
  });
  it('devuelve pronóstico con todas las entradas que tienen next_1_hours', () => {
    expect(parsearRespuesta(MOCK as any).pronostico.length).toBe(3);
  });
  it('la segunda hora del pronóstico es nublado', () => {
    expect(parsearRespuesta(MOCK as any).pronostico[1].condicion).toBe('nublado');
  });
  it('la tercera hora del pronóstico es lluvia', () => {
    expect(parsearRespuesta(MOCK as any).pronostico[2].condicion).toBe('lluvia');
  });
  it('lluvia de la primera hora es 0', () => {
    expect(parsearRespuesta(MOCK as any).pronostico[0].lluvia).toBe(0);
  });
  it('viento > 10 m/s con cielo despejado → condición "viento"', () => {
    const mock = {
      properties: {
        timeseries: [entrada(AHORA, 22, 12, 'clearsky_day', 0)],
      },
    };
    expect(parsearRespuesta(mock as any).actual.condicion).toBe('viento');
  });
  it('sensación = temperatura cuando temp > 10 °C', () => {
    expect(parsearRespuesta(MOCK as any).actual.sensacion).toBe(22);
  });
});
