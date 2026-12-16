// Pagina para el celular del dueño con lo que hay que preguntarle a cada autor del chat: una seccion por autor, con la
// fecha, la hora y el texto del mensaje (para marcarlo o reenviar una captura) y la pregunta concreta.
import type { Consulta } from "./partes";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const dia = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;

function tarjeta(c: Consulta): string {
  return `<article><p class="cuando">${dia(c.fecha)} · ${c.hora}</p><pre>${esc(c.texto)}</pre>`
    + `<ul>${c.preguntas.map((p) => `<li>${esc(p)}</li>`).join("")}</ul></article>`;
}

/** HTML completo, sin dependencias: autores por orden alfabetico, mensajes por fecha; fotos y audios al final de cada autor. */
export function consultasHtml(consultas: Consulta[], titulo: string): string {
  const autores = [...new Set(consultas.map((c) => c.autor))].sort((a, b) => a.localeCompare(b, "es"));
  const orden = (a: Consulta, b: Consulta) => (a.fecha + a.hora).localeCompare(b.fecha + b.hora);
  const secciones = autores.map((autor, i) => {
    const suyas = consultas.filter((c) => c.autor === autor).sort(orden);
    const datos = suyas.filter((c) => c.tipo === "dato");
    const adjuntos = suyas.filter((c) => c.tipo === "adjunto");
    return `<section id="a${i}"><h2>${esc(autor)} (${suyas.length})</h2>${datos.map(tarjeta).join("")}`
      + (adjuntos.length ? `<details><summary>Fotos y audios sin texto (${adjuntos.length})</summary>${adjuntos.map(tarjeta).join("")}</details>` : "")
      + "</section>";
  });
  return `<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(titulo)}</title>
<style>
body{font:16px/1.45 system-ui,sans-serif;margin:0 auto;max-width:44rem;padding:1rem;color:#1d2433;background:#f6f7f9}
h1{font-size:1.3rem}h2{font-size:1.1rem;margin:1.6rem 0 .6rem;border-bottom:2px solid #c9d1de;padding-bottom:.2rem}
article{background:#fff;border:1px solid #dde3ec;border-radius:.6rem;padding:.7rem .9rem;margin:.6rem 0}
.cuando{margin:0;color:#4a5568;font-weight:600}pre{white-space:pre-wrap;font:inherit;background:#f1f4f8;padding:.5rem;border-radius:.4rem;margin:.4rem 0}
nav{display:flex;flex-wrap:wrap;gap:.4rem}nav a{background:#fff;border:1px solid #c9d1de;border-radius:1rem;padding:.3rem .7rem;color:#1d4ed8;text-decoration:none}
ul{margin:.3rem 0 0;padding-left:1.2rem}li{margin:.2rem 0}summary{cursor:pointer;color:#4a5568;margin:.6rem 0}
</style></head><body>
<h1>${esc(titulo)}</h1>
<p>${consultas.length} mensajes para preguntar, de ${autores.length} personas. Marcá el mensaje en el chat (o reenviá una captura) y preguntá lo que dice debajo.</p>
<nav>${autores.map((a, i) => `<a href="#a${i}">${esc(a)} (${consultas.filter((c) => c.autor === a).length})</a>`).join("")}</nav>
${secciones.join("\n")}
</body></html>
`;
}
