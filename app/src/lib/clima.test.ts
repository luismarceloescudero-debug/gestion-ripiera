import { describe, expect, it } from 'vitest';
import { climaPasado, diaDeFila, horaDeFila, mapearSimboloACondicion, parsearHistorico, parsearRespuesta, resumirPronosticoDia, unirHorasDelDia, type FilaClimaDia, type FilaClimaHora } from './clima';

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

// ── clima del día elegido (spec clima-del-dia-en-la-escena) ─────────────────

describe('resumirPronosticoDia', () => {
  // Hora de Mendoza = UTC-3: el 17/12 local va de 03:00Z del 17 a 02:59Z del 18.
  const h = (iso: string, temperatura: number, condicion: any, lluvia: number, viento: number) =>
    ({ hora: new Date(iso), temperatura, condicion, lluvia, viento });
  const horas = [
    h('2026-12-17T02:00:00Z', 40, 'despejado', 0, 90),      // todavía 16/12 en Mendoza: no cuenta
    h('2026-12-17T06:00:00Z', 15, 'nublado', 0.5, 10),
    h('2026-12-17T12:00:00Z', 22, 'lluvia', 1.5, 20),
    h('2026-12-17T18:00:00Z', 28, 'nublado', 0.4, 30),
    h('2026-12-18T02:00:00Z', 18, 'despejado', 0, 12),      // 23 h del 17/12 en Mendoza: cuenta
    h('2026-12-18T04:00:00Z', 5, 'nieve', 9, 99),           // ya es 18/12: no cuenta
  ];
  it('junta máxima, mínima, lluvia y viento del día local', () => {
    const d = resumirPronosticoDia(horas, '2026-12-17')!;
    expect(d.tMax).toBe(28);
    expect(d.tMin).toBe(15);
    expect(d.lluviaMm).toBeCloseTo(2.4);
    expect(d.vientoMaxKmh).toBe(30);
    expect(d.condicion).toBe('lluvia');
  });
  it('día sin horas → undefined', () => expect(resumirPronosticoDia(horas, '2026-12-25')).toBeUndefined());
  it('mayoría de horas nubladas y sin lluvia → nublado', () => {
    const secas = [h('2026-12-20T12:00:00Z', 20, 'nublado', 0, 5), h('2026-12-20T15:00:00Z', 21, 'nublado', 0, 5), h('2026-12-20T18:00:00Z', 22, 'despejado', 0, 5)];
    expect(resumirPronosticoDia(secas, '2026-12-20')!.condicion).toBe('nublado');
  });
});

describe('parsearRespuesta: extendido', () => {
  it('incluye las entradas de 6 horas para los días siguientes', () => {
    const seis = {
      time: '2026-12-20T12:00:00Z',
      data: {
        instant: { details: { air_temperature: 30, wind_speed: 2 } },
        next_6_hours: { summary: { symbol_code: 'rain' }, details: { precipitation_amount: 6 } },
      },
    };
    const json = { properties: { timeseries: [...MOCK.properties.timeseries, seis] } };
    const ext = parsearRespuesta(json as any).extendido;
    expect(ext.length).toBe(4);
    expect(ext[3].lluvia).toBe(6);
    expect(ext[3].condicion).toBe('lluvia');
  });
});

describe('parsearHistorico (NASA POWER)', () => {
  const power = (v: Record<string, number>) => ({
    properties: { parameter: Object.fromEntries(Object.entries(v).map(([k, n]) => [k, { '20261210': n }])) },
  });
  it('arma el clima del día con viento en km/h', () => {
    const d = parsearHistorico(power({ T2M_MAX: 24.3, T2M_MIN: 15, PRECTOTCORR: 13.6, WS10M_MAX: 6.1, ALLSKY_KT: 0.3 }) as any, '2026-12-10')!;
    expect(d.tMax).toBe(24);
    expect(d.tMin).toBe(15);
    expect(d.lluviaMm).toBe(13.6);
    expect(d.vientoMaxKmh).toBe(22);
    expect(d.condicion).toBe('lluvia');
  });
  it('-999 en lo principal → sin dato', () => {
    expect(parsearHistorico(power({ T2M_MAX: -999, T2M_MIN: -999, PRECTOTCORR: -999, WS10M_MAX: -999 }) as any, '2026-12-10')).toBeUndefined();
  });
  it('falta solo la nubosidad → igual hay dato', () => {
    const d = parsearHistorico(power({ T2M_MAX: 30, T2M_MIN: 16, PRECTOTCORR: 0, WS10M_MAX: 4, ALLSKY_KT: -999 }) as any, '2026-12-10');
    expect(d?.condicion).toBe('despejado');
  });
  it('nubosidad baja (KT < 0,35) y seco → nublado', () => {
    const d = parsearHistorico(power({ T2M_MAX: 18, T2M_MIN: 8, PRECTOTCORR: 0.2, WS10M_MAX: 4, ALLSKY_KT: 0.25 }) as any, '2026-12-10');
    expect(d?.condicion).toBe('nublado');
  });
  it('fecha que no está en la respuesta → sin dato', () => {
    expect(parsearHistorico(power({ T2M_MAX: 30, T2M_MIN: 16, PRECTOTCORR: 0, WS10M_MAX: 4 }) as any, '2026-12-11')).toBeUndefined();
  });
});

// ── clima guardado en la base (spec sección 9) ──────────────────────────────

const fila = (p: Partial<FilaClimaDia> = {}): FilaClimaDia => ({
  fecha: '2026-12-16', t_max: '31.4', t_min: '14.2', lluvia_mm: '0', viento_max_kmh: '22.6', nublado: false, horas: 20, fuente: 'MET Norway', ...p,
});

describe('diaDeFila', () => {
  it('convierte el texto numérico de la base y redondea como NASA', () => {
    expect(diaDeFila(fila())).toEqual({ condicion: 'despejado', tMax: 31, tMin: 14, lluviaMm: 0, vientoMaxKmh: 23 });
  });
  it('lluvia de 2 mm o más → lluvia; viento fuerte sin lluvia → viento; nublado → nublado', () => {
    expect(diaDeFila(fila({ lluvia_mm: '4.5' })).condicion).toBe('lluvia');
    expect(diaDeFila(fila({ viento_max_kmh: '40' })).condicion).toBe('viento');
    expect(diaDeFila(fila({ nublado: true })).condicion).toBe('nublado');
  });
});

describe('climaPasado: guardado → NASA → sin dato', () => {
  const guardado = diaDeFila(fila());
  const nasa = { condicion: 'lluvia' as const, tMax: 20, tMin: 10, lluviaMm: 9, vientoMaxKmh: 10 };
  it('usa primero lo guardado', () => expect(climaPasado(guardado, nasa)).toBe(guardado));
  it('sin guardado usa NASA', () => expect(climaPasado(undefined, nasa)).toBe(nasa));
  it('sin ninguno → undefined', () => expect(climaPasado(undefined, undefined)).toBeUndefined());
});

describe('horas guardadas y detalle por hora', () => {
  const h = (hora: string, temperatura: string, lluvia = '0', viento = '10', simbolo = 'clearsky_day'): FilaClimaHora =>
    ({ hora, temperatura, lluvia_mm: lluvia, viento_kmh: viento, simbolo });
  it('horaDeFila arma la hora del pronóstico', () => {
    const r = horaDeFila(h('2026-12-16T15:00:00Z', '25.6', '1.5', '30', 'rain'));
    expect(r).toMatchObject({ temperatura: 26, lluvia: 1.5, viento: 30, condicion: 'lluvia' });
    expect(r.hora.toISOString()).toBe('2026-12-16T15:00:00.000Z');
  });
  it('unirHorasDelDia junta lo guardado con el pronóstico, sin repetir horas y ordenado, solo del día de Mendoza', () => {
    const guardadas = [h('2026-12-16T12:00:00Z', '20'), h('2026-12-16T13:00:00Z', '22'), h('2026-12-15T12:00:00Z', '5')];
    const pronostico = [
      { hora: new Date('2026-12-16T13:00:00Z'), temperatura: 99, condicion: 'despejado' as const, lluvia: 0, viento: 0 },
      { hora: new Date('2026-12-16T14:00:00Z'), temperatura: 24, condicion: 'despejado' as const, lluvia: 0, viento: 5 },
    ];
    const r = unirHorasDelDia(guardadas, pronostico, '2026-12-16');
    expect(r.map((x) => x.hora.toISOString())).toEqual(['2026-12-16T12:00:00.000Z', '2026-12-16T13:00:00.000Z', '2026-12-16T14:00:00.000Z']);
    expect(r[1].temperatura).toBe(22); // lo guardado manda sobre el pronóstico de la misma hora
  });
});
