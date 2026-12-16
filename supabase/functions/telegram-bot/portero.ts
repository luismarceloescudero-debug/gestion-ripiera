// ---------- el portero: quien puede usar cada comando y cada conversacion del bot ----------

export type Regla = {
  /** Obligatorio: un comando nuevo no compila hasta que dice quien lo usa. */
  quien: "todos" | "admin";
  /** Tiene datos personales: solo por chat privado (en un grupo lo veria todo el grupo). */
  soloPrivado?: boolean;
  /** Acepta texto despues del comando (/asignar administrador 123). Sin esto el comando tiene que venir solo y exacto. */
  conArgumentos?: boolean;
};

/** Todos los comandos del bot (menos /start, que es la puerta de entrada y lo usa cualquiera). */
export const PERMISOS = {
  cancelar: { quien: "todos" },
  chatid: { quien: "todos" },
  jornada: { quien: "todos" },
  flota: { quien: "todos" },
  viajes: { quien: "todos" },
  requerimiento: { quien: "todos" },
  deshacer: { quien: "todos" },
  editar: { quien: "admin", conArgumentos: true },
  asignar: { quien: "admin", conArgumentos: true },
  quitar: { quien: "admin", conArgumentos: true },
  importar: { quien: "admin", soloPrivado: true, conArgumentos: true },
  invitar: { quien: "admin", soloPrivado: true, conArgumentos: true },
} as const satisfies Record<string, Regla>;

export type NombreComando = keyof typeof PERMISOS;

/** Las conversaciones abiertas: se revisa de nuevo en cada paso (alguien pudo dejar de ser administrador en el medio). */
export const MODOS = {
  checklist: { quien: "todos" },
  planta: { quien: "todos" },
  completar: { quien: "todos" },
  confirmar: { quien: "todos" },
  corregir: { quien: "todos" },
  corregir_linea: { quien: "todos" },
  viajes: { quien: "todos" },
  flota: { quien: "todos" },
  deshacer: { quien: "todos" },
  editar: { quien: "admin" },
  importar: { quien: "admin" },
} as const satisfies Record<string, Regla>;

export const SOLO_ADMIN = "Eso es solo para administradores.";
export const SOLO_PRIVADO = "Esto tiene datos personales: usá el chat privado conmigo, no el grupo.";

/** El comando que pide el texto, si es uno del bot. */
export function buscarComando(texto: string): { nombre: NombreComando; args: string } | undefined {
  const m = /^\/(\w+)\b\s*(.*)$/.exec(texto);
  if (!m) return undefined;
  const nombre = m[1].toLowerCase();
  if (!Object.hasOwn(PERMISOS, nombre)) return undefined;
  const regla: Regla = PERMISOS[nombre as NombreComando];
  if (regla.conArgumentos) return { nombre: nombre as NombreComando, args: m[2].trim() };
  return texto === `/${nombre}` ? { nombre: nombre as NombreComando, args: "" } : undefined;
}

/** null = pasa. Si no pasa, devuelve el mensaje para la persona. Solo pregunta si es administrador cuando hace falta. */
export async function portero(regla: Regla, quien: { chatId: number; esAdmin: () => Promise<boolean> }): Promise<string | null> {
  if (regla.quien === "admin" && !(await quien.esAdmin())) return SOLO_ADMIN;
  if (regla.soloPrivado && quien.chatId < 0) return SOLO_PRIVADO;
  return null;
}
