// Chequeo de los planes de la skill `ciclo` (.claude/skills/ciclo/SKILL.md).
// Uso: npm run plan -- revisar docs/planes/<archivo>.md
//      npm run plan -- medir [base]   (por defecto origin/main)
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

// Fuente única de los topes. SKILL.md los repite en su tabla y un test comprueba que coincidan.
export const TOPES = {
  archivos: 8,
  lineas: 300,
  intentos: 3,
  rondas: 3,
  hitosCambio: 5,
  fasesDesdeCero: 6,
  funcionesPrimeraVersion: 3,
  largoTarea: 200,
} as const;

const FILAS_TOPES: Record<string, number> = {
  "Archivos de código por PR": TOPES.archivos,
  "Líneas de código por PR": TOPES.lineas,
  "Intentos por hito": TOPES.intentos,
  "Rondas de revisión": TOPES.rondas,
};

// El plan dice qué y hasta dónde, nunca el cómo: tarea, carriles y criterio de término.
const SECCIONES = ["Tarea", "Carriles", "Criterio de término", "Vuelta atrás", "Dudas"];
const PRODUCCION = /npm run configurar|supabase functions deploy|supabase db push|producci[oó]n/i;
const COMANDO = /`[^`]+`/;
const CRITERIO = /`[^`]+`[^\n]*→\s*\S/;
// Palabras que le ponen techo a la tarea antes de empezar (la ambición va en la tarea; los topes, en los carriles).
const TECHO = /\b(intentar|tratar de|si se puede|en lo posible|b[aá]sic[oa]s?|m[ií]nim[oa]s?|provisori[oa]|parcial(mente)?)\b/i;
const TOCA_APP = /(^|[\s`("'*]|\.\/)app\//m;

export type Revision = { errores: string[]; avisos: string[] };
export type Medida = { archivos: string[]; lineas: number };

function secciones(texto: string): Map<string, string> {
  const mapa = new Map<string, string>();
  const partes = texto.split(/^## +(.+?)\s*$/m);
  for (let i = 1; i < partes.length; i += 2) mapa.set(partes[i], partes[i + 1] ?? "");
  return mapa;
}

function vinetas(cuerpo: string): string[] {
  return cuerpo.split("\n").filter((l) => /^\s*- /.test(l));
}

function lineasConTexto(cuerpo: string): string[] {
  return cuerpo.split("\n").map((l) => l.trim()).filter(Boolean);
}

export function revisarPlan(original: string): Revision {
  const errores: string[] = [];
  const avisos: string[] = [];
  const texto = original.replace(/\r\n/g, "\n").replace(/<!--[\s\S]*?-->/g, "");

  const modo = texto.match(/^Modo:\s*(cambio|desde-cero)\s*$/m)?.[1];
  if (!modo) errores.push('Falta "Modo: cambio" o "Modo: desde-cero".');

  // `<sha...>` se permite: el sha del merge no se conoce hasta mergear.
  const sinComandos = texto.replace(/`[^`\n]*`/g, "");
  const marcadores = sinComandos.match(/(?<![\w])<[a-záéíóúñ][^<>\n]*>/gi)?.filter((m) => !/^<sha/i.test(m));
  if (marcadores?.length) errores.push(`Hay marcadores de la plantilla sin completar: ${[...new Set(marcadores)].join(", ")}`);

  if (/\[DUDA/i.test(texto)) errores.push("Hay una [DUDA] abierta: se resuelve antes de empezar.");

  const sec = secciones(texto);
  for (const nombre of SECCIONES) if (!sec.has(nombre)) errores.push(`Falta la sección "## ${nombre}".`);

  const tarea = sec.get("Tarea");
  if (tarea !== undefined) {
    const lineas = lineasConTexto(tarea);
    if (lineas.length !== 1 || lineas[0].length > TOPES.largoTarea)
      errores.push(`Tarea: va en una sola línea de hasta ${TOPES.largoTarea} caracteres; el cómo lo decide quien ejecuta.`);
    const techo = lineas.join(" ").match(TECHO)?.[0];
    if (techo) avisos.push(`Tarea: "${techo}" le pone techo antes de empezar; pedí lo mejor que se pueda conseguir.`);
  }

  const carriles = sec.get("Carriles");
  if (carriles !== undefined) {
    if (vinetas(carriles).length === 0) errores.push("Carriles: falta al menos una viñeta con lo que no se toca.");
    for (const [fila, maximo] of Object.entries(FILAS_TOPES)) {
      const valor = carriles.match(new RegExp(`^\\|\\s*${fila}\\s*\\|\\s*(\\d+)\\s*\\|`, "m"))?.[1];
      if (valor === undefined) errores.push(`Carriles: falta la fila de tope "${fila}".`);
      else if (Number(valor) < 1 || Number(valor) > maximo)
        errores.push(`Carriles: "${fila}" es ${valor}; tiene que estar entre 1 y ${maximo}.`);
    }
  }

  const criterio = sec.get("Criterio de término");
  if (criterio !== undefined && (vinetas(criterio).length === 0 || !vinetas(criterio).every((l) => CRITERIO.test(l))))
    errores.push("Criterio de término: cada línea necesita su `comando` y la salida esperada.");

  if (modo === "desde-cero") {
    const primera = sec.get("Primera versión");
    if (primera === undefined) errores.push('Modo desde-cero: falta la sección "## Primera versión".');
    else {
      const n = vinetas(primera).length;
      if (n < 1 || n > TOPES.funcionesPrimeraVersion)
        errores.push(`Primera versión: tiene ${n} funciones; van de 1 a ${TOPES.funcionesPrimeraVersion}. Lo demás, para después.`);
    }
  }

  const cuerpoHitos = sec.get("Hitos") ?? "";
  const hitos = cuerpoHitos.split(/^### +/m).slice(1);
  if (cuerpoHitos.trim() !== "" && hitos.length === 0) errores.push('Hitos: hay contenido pero ningún "### N. nombre"; así no se revisa.');
  if (modo === "desde-cero" && hitos.length === 0) errores.push('Modo desde-cero: faltan las fases en "## Hitos" (una por PR).');
  if (modo === "desde-cero" && hitos.length > TOPES.fasesDesdeCero)
    errores.push(`Hitos: hay ${hitos.length} fases; el tope es ${TOPES.fasesDesdeCero}. Partí el plan.`);
  if (modo === "cambio" && hitos.length > TOPES.hitosCambio)
    errores.push(`Hitos: hay ${hitos.length} hitos; el tope es ${TOPES.hitosCambio}. Eso ya es una receta: dejá la tarea y el criterio.`);
  hitos.forEach((bloque, i) => {
    const comprueba = bloque.match(/^\s*- Comprueba:(.*)$/m)?.[1] ?? "";
    if (!COMANDO.test(comprueba)) errores.push(`Hito ${i + 1}: falta "- Comprueba:" con un \`comando\` y la salida esperada.`);
  });

  // Lo que el trabajo hace: todo menos los carriles, que nombran lo que NO se toca.
  const trabajo = [...sec].filter(([nombre]) => nombre !== "Carriles").map(([, cuerpo]) => cuerpo).join("\n");
  const ejecucion = [criterio ?? "", cuerpoHitos].join("\n");
  if (TOCA_APP.test(trabajo) && !/visto bueno/i.test(ejecucion))
    errores.push("El trabajo toca app/: falta en el criterio de término las capturas (celular y compu) con el visto bueno del dueño.");
  if (PRODUCCION.test(ejecucion)) avisos.push("El criterio o un hito toca producción: pedir el OK del dueño antes de ese paso.");

  return { errores, avisos };
}

function esCodigo(ruta: string): boolean {
  if (/\.md$/i.test(ruta) || /(^|\/)package-lock\.json$/.test(ruta) || /\.lock$/.test(ruta)) return false;
  if (/\.(test|spec)\.[jt]sx?$/.test(ruta) || /^tests\//.test(ruta)) return false;
  return true;
}

// numstat: rutas citadas ("docs/\303\261.md") y renombres (a => b, dir/{x => y}/f) se cuentan por la ruta nueva.
function rutaFinal(cruda: string): string {
  const ruta = cruda.trim().replace(/^"(.*)"$/, "$1").replace(/\{[^{}]*? => ([^{}]*)\}/g, "$1").replace(/\/\//g, "/");
  return ruta.includes(" => ") ? ruta.split(" => ").pop()!.trim() : ruta;
}

export function medirCambio(numstat: string): Medida {
  const archivos: string[] = [];
  let lineas = 0;
  for (const linea of numstat.split(/\r?\n/)) {
    const [mas, menos, ...resto] = linea.split("\t");
    const ruta = rutaFinal(resto.join("\t"));
    if (!ruta || !esCodigo(ruta)) continue;
    archivos.push(ruta);
    lineas += (Number(mas) || 0) + (Number(menos) || 0);
  }
  return { archivos, lineas };
}

export function revisarMedida(m: Medida): string[] {
  const errores: string[] = [];
  if (m.archivos.length > TOPES.archivos)
    errores.push(`El cambio toca ${m.archivos.length} archivos de código; el tope es ${TOPES.archivos}. Partilo en dos PR.`);
  if (m.lineas > TOPES.lineas)
    errores.push(`El cambio tiene ${m.lineas} líneas de código; el tope es ${TOPES.lineas}. Partilo en dos PR.`);
  return errores;
}

function principal(args: string[]): number {
  try {
    return ejecutar(args);
  } catch (e) {
    console.log(`ERROR  ${e instanceof Error ? e.message.split("\n")[0] : String(e)}`);
    return 2;
  }
}

function ejecutar(args: string[]): number {
  const [orden, valor] = args;
  if (orden === "revisar" && valor) {
    const r = revisarPlan(readFileSync(valor, "utf8"));
    for (const a of r.avisos) console.log(`AVISO  ${a}`);
    for (const e of r.errores) console.log(`FALTA  ${e}`);
    console.log(r.errores.length === 0 ? `OK  ${valor} cumple el ciclo` : `NO  ${r.errores.length} cosa(s) para arreglar`);
    return r.errores.length === 0 ? 0 : 1;
  }
  if (orden === "medir") {
    const base = valor ?? "origin/main";
    const git = (...a: string[]) =>
      execFileSync("git", ["-c", "core.quotepath=false", ...a], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
    const numstat = git("diff", "--numstat", `${base}...HEAD`);
    if (git("status", "--porcelain").trim() !== "") console.log("AVISO  Hay cambios sin commitear: medir cuenta solo lo commiteado.");
    const m = medirCambio(numstat);
    const errores = revisarMedida(m);
    console.log(`Código contra ${base}: ${m.archivos.length}/${TOPES.archivos} archivos, ${m.lineas}/${TOPES.lineas} líneas (sin tests, .md ni package-lock)`);
    for (const e of errores) console.log(`FALTA  ${e}`);
    console.log(errores.length === 0 ? "OK  dentro de los topes" : "NO  se pasa de los topes");
    return errores.length === 0 ? 0 : 1;
  }
  console.log("Uso: npm run plan -- revisar <plan.md>  |  npm run plan -- medir [base]");
  return 2;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.exit(principal(process.argv.slice(2)));
