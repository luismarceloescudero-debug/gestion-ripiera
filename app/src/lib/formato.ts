// Formatos en español rioplatense (punto de miles, coma decimal), sin depender de Intl (Hermes lo trae incompleto).

export const numero = (n: number): string => {
  const [entera, decimal] = n.toFixed(2).replace(/\.?0+$/, "").split(".");
  const miles = entera.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return decimal ? `${miles},${decimal}` : miles;
};

export const formatearTn = (n: number): string => `${numero(n)} tn`;
export const formatearHoras = (h: number): string => `${numero(h)} h`;
export const formatearM3 = (n: number): string => `${numero(n)} m³`;
export const formatearLitros = (n: number): string => `${numero(n)} litros`;
export const formatearViajes = (n: number): string => `${numero(n)} ${n === 1 ? "viaje" : "viajes"}`;

const TEMAS: Record<string, string> = {
  bateas: "Bateas", hormigon: "Hormigón", paros: "Paros", combustible: "Combustible", stock: "Stock", roturas: "Roturas", service: "Service",
};
/** Nombre legible de un tema del chat. */
export const nombreTema = (t: string): string => TEMAS[t] ?? t;

export function porcentaje(real: number, previsto: number): number {
  return previsto > 0 ? Math.round((real / previsto) * 100) : 0;
}

const MOTIVOS: Record<string, string> = {
  clima: "Clima",
  rotura: "Rotura",
  mantenimiento: "Mantenimiento",
  cambio_mallas: "Cambio de mallas",
  falta_personal: "Falta de personal",
  otro: "Otro",
};
export const nombreMotivo = (m: string): string => MOTIVOS[m] ?? m;

const DIAS = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];

/** Suma o resta dias a una fecha YYYY-MM-DD. */
export function moverDia(fecha: string, dias: number): string {
  return new Date(Date.parse(`${fecha}T12:00:00Z`) + dias * 86400000).toISOString().slice(0, 10);
}

/** "2026-11-17" -> "Martes 17/11". */
export function formatearFecha(fecha: string): string {
  const d = new Date(`${fecha}T12:00:00Z`);
  return `${DIAS[d.getUTCDay()]} ${String(d.getUTCDate()).padStart(2, "0")}/${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}
