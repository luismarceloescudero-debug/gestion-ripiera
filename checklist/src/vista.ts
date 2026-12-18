// Dibuja cada pantalla como texto HTML (funcion pura, se prueba sin navegador). Los toques llevan data-a (accion) y data-v (valor).
import { esAcoplado, esTractor, operativo, unidadDe, type Estado } from "./flujo";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const boton = (a: string, texto: string, v = "", clase = "") => `<button class="b ${clase}" data-a="${a}"${v ? ` data-v="${esc(v)}"` : ""}>${texto}</button>`;
const errores = (e: Estado) => (e.errores.length ? `<div class="aviso mal" role="alert">${e.errores.map(esc).join("<br>")}</div>` : "");
const titulo = (t: string) => `<h1>${t}</h1>`;
const etiqueta = (q: Estado["equipos"][number]) => `<strong>${esc(q.interno)}</strong>${q.dominio ? ` <span class="dom">${esc(q.dominio)}</span>` : ""}`;

function equipos(e: Estado): string {
  const ok = e.equipos.filter((q) => operativo(q) && !e.hechos.includes(q.id) && (!e.soloAcoplados || esAcoplado(q)));
  ok.sort((a, b) => Number(b.id === e.ultimoEquipoId) - Number(a.id === e.ultimoEquipoId));
  const fuera = e.equipos.filter((q) => !operativo(q));
  return `${titulo(e.soloAcoplados ? "¿Cuál es el acoplado?" : `Hola, ${esc(e.persona)}`)}<p>${e.soloAcoplados ? "Elegí el acoplado." : "¿Qué equipo vas a usar?"}</p>
${ok.map((q) => boton("elegir", etiqueta(q) + (q.id === e.ultimoEquipoId ? ' <span class="tag">el de siempre</span>' : ""), q.id)).join("")}
${boton("noEsta", "No está mi equipo", "", "sec")}
${fuera.length ? `<h2>Fuera de servicio</h2><p class="aviso">Hoy no se usan: avisá al encargado.</p>${fuera.map((q) => `<div class="b off">${etiqueta(q)}</div>`).join("")}` : ""}`;
}

function lectura(e: Estado): string {
  const q = e.equipo!, km = unidadDe(q) === "km", ult = km ? q.ultima.km : q.ultima.horometro;
  return `${titulo(esc(q.interno))}<p>${km ? "Kilómetros" : "Horómetro"} <small>(si lo sabés)</small></p>
<input class="num" data-i="escribir" inputmode="decimal" autocomplete="off" value="${esc(e.lectura)}" placeholder="${ult != null ? `Última: ${ult}` : "Número"}" aria-label="${km ? "Kilómetros" : "Horómetro"}">
${errores(e)}
${e.avisos.length ? `<div class="aviso" role="alert">${e.avisos.map(esc).join("<br>")}</div>${boton("confirmar", "Sí, está bien")}${boton("escribir", "No, lo corrijo", "", "sec")}` : boton("siguiente", "Siguiente")}
${boton("volver", "Cambiar de equipo", "", "sec")}`;
}

function puntos(e: Estado): string {
  const fallas = e.hecho!.respuestas.filter((r) => r.estado === "falla").length;
  return `${titulo(esc(e.equipo!.interno))}<p>Tocá solo lo que esté mal.</p>
${errores(e)}
${boton("enviar", fallas ? `Enviar (${fallas} ${fallas === 1 ? "falla" : "fallas"})` : "Todo bien → Enviar", "", "ok")}
<ul class="pts">${e.hecho!.respuestas.map((r) => `<li><button class="p ${r.estado === "falla" ? "falla" : ""}" data-a="tocar" data-v="${esc(r.punto)}"><span>${esc(r.punto)}</span><b>${r.estado === "falla" ? "Falla" : "Bien"}</b></button></li>`).join("")}</ul>`;
}

function falla(e: Estado): string {
  const r = e.hecho!.respuestas.find((x) => x.punto === e.punto)!, sin = e.sinContestar.includes(r.punto);
  return `${titulo(esc(r.punto))}<h2>¿Se puede trabajar igual?</h2>
<div class="par">${boton("grave", "Sí", "si", !sin && !r.grave ? "marca" : "")}${boton("grave", "No", "no", !sin && r.grave ? "marca" : "")}</div>
<p>Escribí qué pasa o sacá una foto.</p>
<textarea class="nota" data-i="nota" rows="3" aria-label="Qué pasa">${esc(r.nota ?? "")}</textarea>
<label class="b sec foto">${r.foto ? "Foto cargada ✓ (cambiar)" : "Sacar foto"}<input type="file" accept="image/*" capture="environment" data-i="foto" hidden></label>
${errores(e)}
${boton("listo", "Listo")}${boton("quitarFalla", "No, está bien", "", "sec")}`;
}

function enviado(e: Estado): string {
  return `${e.pendiente ? `<div class="aviso grande">Guardado, se manda cuando haya señal</div><p>No cierres nada: se manda solo.</p>` : `<div class="aviso ok grande">Enviado ✓</div>`}
${esTractor(e.equipo) ? boton("acoplado", "Hacer el check list del acoplado") : ""}
${boton("otroEquipo", "Cargar otro equipo", "", "sec")}`;
}

export function vista(e: Estado): string {
  switch (e.pantalla) {
    case "cargando": return `${titulo("Abriendo…")}`;
    case "invalido": return `${titulo("Enlace no válido")}<div class="aviso mal grande">Pedile al encargado tu enlace</div>`;
    case "sinsenal": return `${titulo("Sin señal")}<div class="aviso grande">Necesito señal para abrirme la primera vez del día. Probá de nuevo cuando haya.</div>${boton("reintentar", "Probar de nuevo")}`;
    case "equipos": return equipos(e);
    case "lectura": return lectura(e);
    case "puntos": return puntos(e);
    case "falla": return falla(e);
    case "enviado": return enviado(e);
    case "noesta": return `${titulo("No está mi equipo")}<div class="aviso grande">Avisale al encargado: él lo da de alta.</div>${boton("volver", "Volver a la lista")}`;
  }
}
