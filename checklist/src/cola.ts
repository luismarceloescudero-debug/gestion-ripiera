// Cola sin senal de la pagina del chofer. Todo vive en el almacen del celular (localStorage) desde el primer toque.
import { encolar, leerCola, quitarEnviado, type Cola, type Hecho } from "../../core/checklist-equipo";

export type Almacen = { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void };
/** ok: guardado; rechazado: 400 (no sirve reintentar); sinsenal: red o servidor caido; noautorizado: 401. */
export type Resultado = "ok" | "rechazado" | "sinsenal" | "noautorizado";
export type Envios = {
  mandar(hecho: Hecho): Promise<Resultado>;
  /** Sube la foto guardada en el celular y devuelve la ruta en el deposito (undefined si no hay senal). */
  subirFoto(hechoId: string, punto: string, dataUrl: string): Promise<string | undefined>;
};

const COLA = "checklist-cola", RECHAZADOS = "checklist-rechazados", FOTO = "checklist-foto:", LOCAL = "local:";
const claveFoto = (hechoId: string, punto: string) => `${FOTO}${hechoId}:${punto}`;

export const pendientes = (a: Almacen): Cola => leerCola(a.getItem(COLA));
export const rechazados = (a: Almacen): Cola => leerCola(a.getItem(RECHAZADOS));
const guardar = (a: Almacen, clave: string, cola: Cola) => (cola.length ? a.setItem(clave, JSON.stringify(cola)) : a.removeItem(clave));

/** Mismo id = misma entrada: mandarlo dos veces no duplica. */
export function guardarYEncolar(a: Almacen, hecho: Hecho): Cola {
  const cola = encolar(pendientes(a), hecho);
  guardar(a, COLA, cola);
  return cola;
}

/** Guarda la foto achicada en el celular y devuelve la marca que va en `foto` hasta que se suba. */
export function guardarFotoLocal(a: Almacen, hechoId: string, punto: string, dataUrl: string): string {
  a.setItem(claveFoto(hechoId, punto), dataUrl);
  return LOCAL + punto;
}

async function subirFotos(a: Almacen, hecho: Hecho, envios: Envios): Promise<Hecho | undefined> {
  const respuestas = [];
  for (const r of hecho.respuestas) {
    if (!r.foto?.startsWith(LOCAL)) { respuestas.push(r); continue; }
    const clave = claveFoto(hecho.id, r.punto), dataUrl = a.getItem(clave);
    const ruta = dataUrl ? await envios.subirFoto(hecho.id, r.punto, dataUrl) : undefined;
    if (dataUrl && !ruta) return undefined; // sin senal: se reintenta entero mas tarde
    if (ruta) a.removeItem(clave);
    respuestas.push({ ...r, foto: ruta });
  }
  return { ...hecho, respuestas };
}

/** Manda de a uno, en orden. Sin senal corta; un rechazo se aparta; un 401 se deja en la cola. */
export async function vaciar(a: Almacen, envios: Envios): Promise<{ enviados: number; quedan: number }> {
  let enviados = 0;
  for (const h of pendientes(a)) {
    const listo = await subirFotos(a, h, envios);
    if (!listo) break;
    const r = await envios.mandar(listo);
    if (r === "sinsenal" || r === "noautorizado") break;
    guardar(a, COLA, quitarEnviado(pendientes(a), h.id));
    if (r === "ok") enviados++;
    else guardar(a, RECHAZADOS, encolar(rechazados(a), h));
  }
  return { enviados, quedan: pendientes(a).length };
}
