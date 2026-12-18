export type Unidad = "bateas" | "paladas" | "m3" | "tn";
export type Factores = Record<string, Partial<Record<Unidad, number>>>;
export type EstadoCarga = "por_debajo" | "ok" | "excedido";

/** Ejes de un conjunto con tope conocido: 2 = volcador suelto (VL-11), 5 = tractor 2 + batea 3, 6 = tractor 3 + batea 3. */
export type Ejes = 2 | 5 | 6;
const TOPES: Record<number, number> = { 2: 15, 5: 42, 6: 45 };
/** Decision del plan: menos del 90 % del tope se marca por debajo. */
const UMBRAL_POR_DEBAJO = 0.9;

export function aTn(cantidad: number, unidad: Unidad, material: string, factores: Factores): number | null {
  if (unidad === "tn") return cantidad;
  const factor = factores[material]?.[unidad];
  return factor === undefined ? null : cantidad * factor;
}

export function factoresPorViaje(pesadas: { material: string; netoKg: number }[]): Record<string, number> {
  const acc: Record<string, { suma: number; n: number }> = {};
  for (const p of pesadas) {
    const a = (acc[p.material] ??= { suma: 0, n: 0 });
    a.suma += p.netoKg;
    a.n += 1;
  }
  return Object.fromEntries(Object.entries(acc).map(([m, a]) => [m, Math.round((a.suma / a.n / 1000) * 100) / 100]));
}

export function topeGuiaTn(ejes: Ejes): 15 | 42 | 45 {
  const tope = TOPES[ejes];
  if (tope === undefined) throw new Error(`Configuracion de ejes no soportada: ${ejes}`);
  return tope as 15 | 42 | 45;
}

export function estadoCarga(netoKg: number, ejes: Ejes): EstadoCarga {
  const tope = topeGuiaTn(ejes);
  const tn = netoKg / 1000;
  if (tn > tope) return "excedido";
  if (tn < tope * UMBRAL_POR_DEBAJO) return "por_debajo";
  return "ok";
}
