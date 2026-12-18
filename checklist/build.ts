// Arma la pagina del chofer en un solo index.html (script adentro): npx tsx checklist/build.ts <carpeta-de-salida>
// Variables: CHECKLIST_FUNCION_URL (direccion de la funcion, no es secreta pero no va en git) y CHECKLIST_ANON_KEY (opcional, clave publica).
import { build } from "esbuild";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const aqui = dirname(fileURLToPath(import.meta.url));

export async function armar(salida: string, cfg: { funcionUrl?: string; anonKey?: string } = {}): Promise<void> {
  const r = await build({
    entryPoints: [join(aqui, "src/app.ts")], bundle: true, minify: true, write: false, format: "iife", target: "es2019", legalComments: "none",
    define: { FUNCION_URL: JSON.stringify(cfg.funcionUrl ?? ""), ANON_KEY: JSON.stringify(cfg.anonKey ?? "") },
  });
  const js = r.outputFiles[0].text.replace(/<\/script/gi, "<\\/script");
  const html = readFileSync(join(aqui, "index.html"), "utf8").replace("/*SCRIPT*/", () => js);
  mkdirSync(salida, { recursive: true });
  writeFileSync(join(salida, "index.html"), html);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const salida = process.argv[2] ?? join(aqui, "dist");
  await armar(salida, { funcionUrl: process.env.CHECKLIST_FUNCION_URL, anonKey: process.env.CHECKLIST_ANON_KEY });
  console.log(`checklist armado en ${salida}`);
}
