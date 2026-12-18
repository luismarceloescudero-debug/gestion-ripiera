// Vistas previas por PR en GitHub Pages (lo usa .github/workflows/pages.yml).
// La app de main vive en la raíz del sitio y cada PR abierto en /pr-<N>/, con los datos reales (tras usuario y clave).
// Corre con Node 24 tal cual (sin compilar): node tools/vista-previa.ts <orden> ...
//   lista <prs.json>                         -> "<N> <sha>" por línea (solo PR del mismo repo)
//   404 <carpeta dist> <repo>                -> escribe 404.html = index.html + redirección de PRs
//   fallo <carpeta> <N> <url corrida>        -> escribe un index.html que explica que el armado falló
//   comentario <estado> <N> <sha> <base> <url corrida> -> imprime el comentario del PR
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

export const MARCA = "<!-- vista-previa -->";

type PrGh = { number: number; headRefOid: string; isCrossRepository: boolean };

// Solo ramas del mismo repo: el código de un fork nunca se arma. Número y sha se validan porque llegan al shell.
export function prsParaVista(prs: PrGh[]): { numero: number; sha: string }[] {
  return prs
    .filter((p) => !p.isCrossRepository && Number.isInteger(p.number) && p.number > 0 && /^[0-9a-f]{40}$/.test(p.headRefOid))
    .map((p) => ({ numero: p.number, sha: p.headRefOid }))
    .sort((a, b) => a.numero - b.numero);
}

// GitHub Pages responde 404.html a toda ruta que no es un archivo. La app es de una sola página, así que una ruta
// honda de un PR (al recargar) vuelve al inicio de ese PR; si el PR ya no existe, a la app principal.
// Esta función se copia tal cual adentro de 404.html (por eso es JS simple, sin nada de afuera).
export function destino404(ruta: string, repo: string): string | null {
  const m = ruta.match(new RegExp("^/" + repo + "/pr-(\\d+)(/.*)?$"));
  if (!m) return null;
  const inicio = "/" + repo + "/pr-" + m[1] + "/";
  if (ruta === inicio || ruta + "/" === inicio) return "/" + repo + "/";
  return inicio;
}

export function pagina404(indexHtml: string, repo: string): string {
  if (!/<head>/i.test(indexHtml)) throw new Error("index.html sin <head>: no puedo armar 404.html");
  const script =
    "<script>(function(){var destino404=" + destino404.toString() + ";" +
    "var d=destino404(location.pathname," + JSON.stringify(repo) + ");if(d)location.replace(d);})();</script>";
  return indexHtml.replace(/<head>/i, (h) => h + script);
}

export function paginaFallo(numero: number, corrida: string): string {
  return `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>PR ${numero}: falló el armado</title></head><body style="font-family:sans-serif;padding:24px;max-width:600px">
<h1>La vista previa del PR ${numero} no se pudo armar</h1>
<p>El código de este PR no compila para la web. El detalle está en <a href="${corrida}">la corrida de GitHub Actions</a>.</p>
</body></html>`;
}

type Estado = "lista" | "fallo" | "borrada";

export function comentarioVista(d: { estado: Estado; numero: number; sha: string; base: string; corrida: string }): string {
  const corto = d.sha.slice(0, 7);
  const enlace = `${d.base}/pr-${d.numero}/`;
  if (d.estado === "borrada") {
    return `${MARCA}\n**Vista previa borrada**: el PR se cerró. Lo que entró a \`main\` se ve en ${d.base}/`;
  }
  if (d.estado === "fallo") {
    return `${MARCA}\n**La vista previa no se pudo armar** (commit \`${corto}\`). Detalle: ${d.corrida}`;
  }
  return [
    MARCA,
    `**Vista previa en vivo**: [${enlace}](${enlace})`,
    "",
    `- Commit \`${corto}\`. Se vuelve a armar sola con cada cambio del PR (tarda unos 5 minutos).`,
    "- Muestra los **datos reales** y pide usuario y clave (la misma sesión de la app principal). Ojo: es la base real, no cargues nada de prueba.",
    "- Para pedir cambios: comentá acá o en la sesión. Para confirmar: «OK» y se mergea. Para volver atrás: se cierra el PR y la vista se borra.",
  ].join("\n");
}

function principal(args: string[]): void {
  const [orden, ...resto] = args;
  if (orden === "lista") {
    for (const p of prsParaVista(JSON.parse(readFileSync(resto[0], "utf8")))) console.log(`${p.numero} ${p.sha}`);
  } else if (orden === "404") {
    const [dist, repo] = resto;
    writeFileSync(join(dist, "404.html"), pagina404(readFileSync(join(dist, "index.html"), "utf8"), repo));
  } else if (orden === "fallo") {
    const [carpeta, numero, corrida] = resto;
    mkdirSync(carpeta, { recursive: true });
    writeFileSync(join(carpeta, "index.html"), paginaFallo(Number(numero), corrida));
  } else if (orden === "comentario") {
    const [estado, numero, sha, base, corrida] = resto;
    console.log(comentarioVista({ estado: estado as Estado, numero: Number(numero), sha, base, corrida }));
  } else {
    throw new Error(`Orden desconocida: ${orden}`);
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) principal(process.argv.slice(2));
