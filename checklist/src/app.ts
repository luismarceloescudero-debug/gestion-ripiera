// Pegamento con el navegador: lee el enlace, dibuja la vista, guarda cada toque y reintenta la cola.
import { crearApi, crearDemo, enviosDe, type Api } from "./api";
import { guardarFotoLocal, guardarYEncolar, vaciar, type Envios } from "./cola";
import { datosDemo } from "./demo";
import { achicar } from "./foto";
import { plantillaDeEquipo } from "../../core/checklist-equipo";
import { inicial, leerEnlace, reducir, type Accion, type Ctx, type Estado } from "./flujo";
import { vista } from "./vista";

declare const FUNCION_URL: string, ANON_KEY: string; // los pone el armado (build.ts)

const raiz = document.getElementById("app")!;
const { codigo, demo } = leerEnlace(location.search);
const params = new URLSearchParams(location.search);
const ctx: Ctx = { id: () => crypto.randomUUID(), ahora: () => new Date() };
const guardado = localStorage;
const CLAVE_INICIO = `checklist-inicio:${codigo ?? "demo"}`, CLAVE_BORRADOR = `checklist-borrador:${codigo ?? "demo"}`;
const api: Api = demo ? crearDemo(datosDemo, params.get("sinsenal") === "1") : crearApi(FUNCION_URL, ANON_KEY);
const envios: Envios = demo ? { mandar: (h) => api.guardar("demo", h), subirFoto: async () => undefined } : enviosDe(api, codigo ?? "");

let e: Estado = inicial;
const dibujar = () => { raiz.innerHTML = vista(e); };
// Lo cargado se guarda desde el primer toque: si se cierra el navegador, al volver sigue ahi.
const guardarBorrador = () => {
  if (e.hecho && e.pantalla !== "enviado") guardado.setItem(CLAVE_BORRADOR, JSON.stringify({ equipoId: e.equipo?.id, hecho: e.hecho, sinContestar: e.sinContestar }));
  else guardado.removeItem(CLAVE_BORRADOR);
};

const refrescarEnviado = (vacia: boolean) => { if (e.pantalla === "enviado") { e = reducir(e, { t: "enviado", pendiente: !vacia }, ctx); dibujar(); } };

async function enviarCola(): Promise<boolean> {
  const r = await vaciar(guardado, envios);
  return r.quedan === 0;
}

function mover(a: Accion) {
  const antes = e.pantalla;
  e = reducir(e, a, ctx);
  guardarBorrador();
  if (e.pantalla === "enviado" && antes !== "enviado" && e.hecho) {
    guardarYEncolar(guardado, e.hecho); // primero al celular, despues a la red
    e = reducir(e, { t: "enviado", pendiente: true }, ctx);
    dibujar();
    void enviarCola().then(refrescarEnviado);
    return;
  }
  dibujar();
}

raiz.addEventListener("click", (ev) => {
  const el = (ev.target as HTMLElement).closest<HTMLElement>("[data-a]");
  if (!el) return;
  const { a, v } = el.dataset;
  if (a === "reintentar") return void arrancar();
  if (a === "escribir") { e = reducir(e, { t: "escribir", v: e.lectura }, ctx); dibujar(); return void raiz.querySelector<HTMLInputElement>("input.num")?.focus(); }
  mover({ t: a, v } as Accion);
});
// Escribir no vuelve a dibujar (se perderia el foco): solo actualiza el estado y el borrador.
raiz.addEventListener("input", (ev) => {
  const el = ev.target as HTMLInputElement;
  if (el.dataset.i === "escribir" || el.dataset.i === "nota") { e = reducir(e, { t: el.dataset.i === "nota" ? "nota" : "escribir", v: el.value } as Accion, ctx); guardarBorrador(); }
});
raiz.addEventListener("change", async (ev) => {
  const el = ev.target as HTMLInputElement;
  if (el.dataset.i !== "foto" || !el.files?.[0] || !e.hecho || !e.punto) return;
  const hechoId = e.hecho.id, punto = e.punto;
  const dataUrl = await achicar(el.files[0]);
  let marca = guardarFotoLocal(guardado, hechoId, punto, dataUrl); // sin senal queda guardada y sube con el envio
  if (!demo) {
    const ruta = await envios.subirFoto(hechoId, punto, dataUrl);
    if (ruta) { guardado.removeItem(`checklist-foto:${hechoId}:${punto}`); marca = ruta; }
  }
  mover({ t: "foto", v: marca });
});

async function arrancar() {
  if (!codigo && !demo) { e = reducir(e, { t: "invalido" }, ctx); return dibujar(); }
  dibujar();
  try {
    const datos = await api.inicio(codigo ?? "demo");
    if (!datos) { guardado.removeItem(CLAVE_INICIO); e = reducir(e, { t: "invalido" }, ctx); return dibujar(); }
    guardado.setItem(CLAVE_INICIO, JSON.stringify(datos));
    e = reducir(e, { t: "inicio", datos }, ctx);
  } catch {
    // Sin senal: se usa lo que se bajo la ultima vez, si hay.
    const viejo = guardado.getItem(CLAVE_INICIO);
    if (!viejo) { e = reducir(e, { t: "sinSenal" }, ctx); return dibujar(); }
    e = reducir(e, { t: "inicio", datos: JSON.parse(viejo) }, ctx);
  }
  retomar();
  dibujar();
  void enviarCola();
}

/** Si quedo un check list a medias (se cerro el navegador), vuelve a donde estaba. */
function retomar() {
  try {
    const b = JSON.parse(guardado.getItem(CLAVE_BORRADOR) ?? "null");
    const eq = e.equipos.find((q) => q.id === b?.equipoId);
    if (!eq || !b?.hecho) return;
    e = { ...e, pantalla: "puntos", equipo: eq, hecho: b.hecho, plantilla: plantillaDeEquipo(eq.interno, e.puntos), sinContestar: b.sinContestar ?? [] };
  } catch { guardado.removeItem(CLAVE_BORRADOR); }
}

addEventListener("online", () => void enviarCola().then(refrescarEnviado));
setInterval(() => { if (!demo) void enviarCola().then(refrescarEnviado); }, 20_000);
void arrancar();
