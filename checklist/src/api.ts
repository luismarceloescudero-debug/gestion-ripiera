// Cliente de la funcion `checklist` (un solo POST con JSON). La direccion llega al armar (CHECKLIST_FUNCION_URL).
import type { Hecho, Lectura, Punto } from "../../core/checklist-equipo";
import type { Envios, Resultado } from "./cola";

export type EquipoInfo = { id: string; interno: string; dominio: string; estado: string; ultima: Lectura };
export type Inicio = { persona: { nombre: string }; equipos: EquipoInfo[]; puntos: Punto[]; ultimoEquipoId?: string };
export type SubidaFoto = { subirA: string; ruta: string };
export type Api = {
  /** undefined = enlace invalido (401). Tira error si no hay senal. */
  inicio(codigo: string): Promise<Inicio | undefined>;
  guardar(codigo: string, hecho: Hecho): Promise<Resultado>;
  foto(codigo: string, hechoId: string, punto: string): Promise<SubidaFoto | undefined>;
};
type Fetch = typeof fetch;

export function crearApi(funcionUrl: string, anonKey = "", f: Fetch = (...a) => fetch(...a)): Api {
  const url = `${funcionUrl.replace(/\/+$/, "")}/functions/v1/checklist`;
  const llamar = (cuerpo: object) =>
    f(url, { method: "POST", headers: { "content-type": "application/json", ...(anonKey ? { apikey: anonKey, authorization: `Bearer ${anonKey}` } : {}) }, body: JSON.stringify(cuerpo) });
  return {
    async inicio(codigo) {
      const r = await llamar({ accion: "inicio", codigo });
      if (r.status === 401) return undefined;
      if (!r.ok) throw new Error(`inicio ${r.status}`);
      return (await r.json()) as Inicio;
    },
    async guardar(codigo, hecho) {
      try {
        const r = await llamar({ accion: "guardar", codigo, hecho });
        if (r.ok) return "ok";
        if (r.status === 401) return "noautorizado";
        return r.status === 400 ? "rechazado" : "sinsenal";
      } catch { return "sinsenal"; }
    },
    async foto(codigo, hechoId, punto) {
      try {
        const r = await llamar({ accion: "foto", codigo, hechoId, punto });
        return r.ok ? ((await r.json()) as SubidaFoto) : undefined;
      } catch { return undefined; }
    },
  };
}

/** Pasa el codigo a la API y arma los `Envios` que usa la cola. */
export function enviosDe(api: Api, codigo: string, f: Fetch = (...a) => fetch(...a)): Envios {
  return {
    mandar: (h) => api.guardar(codigo, h),
    async subirFoto(hechoId, punto, dataUrl) {
      const s = await api.foto(codigo, hechoId, punto);
      if (!s) return undefined;
      try {
        const r = await f(s.subirA, { method: "PUT", headers: { "content-type": "image/jpeg" }, body: await (await f(dataUrl)).blob() });
        return r.ok ? s.ruta : undefined;
      } catch { return undefined; }
    },
  };
}

/** Modo ?demo=1: todo en memoria. Con &sinsenal=1 simula que no hay senal al enviar. */
export function crearDemo(datos: Inicio, sinSenal: boolean): Api {
  return {
    inicio: async () => datos,
    guardar: async () => (sinSenal ? "sinsenal" : "ok"),
    foto: async () => undefined,
  };
}
