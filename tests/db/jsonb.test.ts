import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const RAIZ = join(import.meta.dirname, "..", "..");
const fuentes = (dir: string): string[] =>
  readdirSync(dir).flatMap((n) => {
    const ruta = join(dir, n);
    if (n === "node_modules" || n === "vendor") return [];
    return statSync(ruta).isDirectory() ? fuentes(ruta) : /\.ts$/.test(n) && !/\.test\.ts$/.test(n) ? [ruta] : [];
  });

/**
 * El cliente real de Postgres (postgres.js) codifica por segunda vez un texto que se manda como `$n::jsonb`:
 * guarda un JSON *dentro de un texto* y al leerlo de vuelta no es un objeto. PGlite (tests) no lo hace, por eso
 * no se nota en las pruebas. Regla: un parametro JSON se manda siempre como `$n::text::jsonb`.
 */
describe("parametros JSON en el SQL", () => {
  it("ninguna consulta usa $n::jsonb directo (hay que usar $n::text::jsonb)", () => {
    const malos = [...fuentes(join(RAIZ, "supabase", "functions")), ...fuentes(join(RAIZ, "tools"))]
      .filter((f) => /\$\d+::jsonb/.test(readFileSync(f, "utf8")))
      .map((f) => f.replace(RAIZ, ""));
    expect(malos).toEqual([]);
  });
});
