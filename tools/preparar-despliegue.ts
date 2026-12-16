import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export const FUNCION = ["index.ts", "handler.ts", "sesiones.ts", "portero.ts", "jornada-pasos.ts", "guardar.ts", "flota.ts", "flota-pasos.ts", "deshacer.ts", "admin.ts", "editar.ts", "requerimiento.ts", "importar.ts", "invitar.ts"];
export const CORE = ["tn.ts", "horas.ts", "interprete.ts", "checklist.ts", "viajes.ts", "flota.ts", "editar.ts", "requerimiento.ts", "importar.ts"];

/**
 * Arma una carpeta autocontenida para `supabase functions deploy`: copia la funcion y el codigo compartido
 * (core/ y tools/db.ts) adentro de la propia funcion y reescribe los imports, porque el despliegue solo
 * empaqueta lo que esta dentro de la carpeta de la funcion. No modifica el codigo original.
 */
export function prepararDespliegue(raiz: string, destino: string): { funcion: string } {
  const origen = join(raiz, "supabase", "functions", "telegram-bot");
  const proyecto = join(destino, "supabase");
  const funcion = join(proyecto, "functions", "telegram-bot");
  rmSync(proyecto, { recursive: true, force: true });
  mkdirSync(join(funcion, "vendor", "core"), { recursive: true });
  mkdirSync(join(funcion, "vendor", "tools"), { recursive: true });

  for (const f of FUNCION) {
    const codigo = readFileSync(join(origen, f), "utf8")
      .replaceAll('"../../../core/', '"./vendor/core/')
      .replaceAll('"../../../tools/', '"./vendor/tools/');
    writeFileSync(join(funcion, f), codigo);
  }
  for (const f of CORE) copyFileSync(join(raiz, "core", f), join(funcion, "vendor", "core", f));
  copyFileSync(join(raiz, "tools", "db.ts"), join(funcion, "vendor", "tools", "db.ts"));

  const zod = JSON.parse(readFileSync(join(raiz, "node_modules", "zod", "package.json"), "utf8")).version as string;
  writeFileSync(join(funcion, "deno.json"), JSON.stringify({ imports: { zod: `npm:zod@${zod}`, xlsx: `npm:xlsx@${JSON.parse(readFileSync(join(raiz, "node_modules", "xlsx", "package.json"), "utf8")).version}` } }, null, 2) + "\n");
  writeFileSync(join(proyecto, "config.toml"), 'project_id = "ripiera"\n');
  return { funcion };
}

const normal = (t: string) => t.replaceAll("\r\n", "\n");

/** Archivos de `destino` (p. ej. `.deploy`) que difieren de lo que armaria hoy `prepararDespliegue`. Ignora fines de linea. */
export function diferenciasDespliegue(raiz: string, destino: string): string[] {
  const tmp = mkdtempSync(join(tmpdir(), "rip-dif-"));
  try {
    const { funcion: esperado } = prepararDespliegue(raiz, tmp);
    const real = join(destino, "supabase", "functions", "telegram-bot");
    const lista = (d: string, pre = ""): string[] =>
      readdirSync(d).flatMap((n) => (statSync(join(d, n)).isDirectory() ? lista(join(d, n), `${pre}${n}/`) : [`${pre}${n}`]));
    const dif: string[] = [];
    for (const f of lista(esperado)) {
      const r = join(real, f);
      if (!existsSync(r) || normal(readFileSync(r, "utf8")) !== normal(readFileSync(join(esperado, f), "utf8"))) dif.push(f);
    }
    return dif;
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}
