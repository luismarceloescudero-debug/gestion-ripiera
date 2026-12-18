// Datos inventados para probar la pagina sin funcion ni base: ?demo=1 (no son equipos ni personas reales).
import type { Punto } from "../../core/checklist-equipo";
import type { Inicio } from "./api";

const lista = (tipo: string, nombres: string[]): Punto[] => nombres.map((punto, i) => ({ tipo, punto, orden: i + 1, activo: true }));
const camion = ["Aceite motor", "Agua/refrigerante", "Luces y balizas", "Frenos", "Neumáticos", "Pérdidas (aceite, gasoil, aire)", "Espejos y vidrios", "Matafuego", "Cinturón", "Alarma de retroceso"];

export const datosDemo: Inicio = {
  persona: { nombre: "Juan" },
  ultimoEquipoId: "e-cf27",
  equipos: [
    { id: "e-tr05", interno: "TR-05", dominio: "AB123CD", estado: "operativo", ultima: { km: 128400 } },
    { id: "e-ba24", interno: "BA-24", dominio: "AC456EF", estado: "operativo", ultima: {} },
    { id: "e-cf27", interno: "CF-27", dominio: "", estado: "operativo", ultima: { horometro: 4512 } },
    { id: "e-ge01", interno: "GE-01", dominio: "", estado: "operativo", ultima: { horometro: 880 } },
    { id: "e-ex03", interno: "EX-03", dominio: "", estado: "fuera_de_servicio", ultima: { horometro: 2100 } },
  ],
  puntos: [
    ...lista("TR", camion),
    ...lista("BA", ["Neumáticos", "Frenos", "Luces", "Enganche y perno", "Compuerta/traba", "Pérdidas hidráulicas"]),
    ...lista("CF", ["Aceite motor", "Agua/refrigerante", "Hidráulico (nivel y mangueras)", "Engrase de pernos", "Balde/uñas/cuchilla", "Neumáticos", "Luces y alarma de retroceso", "Matafuego", "Cinturón"]),
    ...lista("GE", ["Aceite", "Agua", "Gasoil", "Pérdidas", "Tablero y protecciones"]),
  ],
};
