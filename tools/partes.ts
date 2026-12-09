import type { MensajeChat } from "./importar-chat";

export type Motivo = "clima" | "rotura" | "mantenimiento" | "cambio_mallas" | "falta_personal" | "otro";
export type Fila =
  | { tabla: "stock_diario"; fecha: string; material: string; m3: number }
  | { tabla: "produccion"; fecha: string; material: string; cantidad: number }
  | { tabla: "despachos"; fecha: string; material: string; bateas: number }
  | { tabla: "paradas"; fecha: string; desde: string; hasta: string; motivo: Motivo; nota: string }
  | { tabla: "consumos"; fecha: string; tipo: "gasoil" | "agua"; cantidad: number; unidad: "litros" | "viajes"; nota: string }
  | { tabla: "movimientos"; fecha: string; origen: string; destino: string; cantidad: number }
  | { tabla: "jornadas"; fecha: string; horas: number };
export type Propuesta = { filas: Fila[]; avisos: string[]; asistencia: { fecha: string; texto: string }[]; sinReconocer: string[] };

export function proponer(_mensajes: MensajeChat[]): Propuesta {
  throw new Error("sin hacer");
}
