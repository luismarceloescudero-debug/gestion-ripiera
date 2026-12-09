import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { FUNCION, diferenciasDespliegue, prepararDespliegue } from "./preparar-despliegue";

const RAIZ = join(import.meta.dirname, "..");
const todos = (dir: string): string[] =>
  readdirSync(dir).flatMap((n) => (statSync(join(dir, n)).isDirectory() ? todos(join(dir, n)) : [join(dir, n)]));

describe("prepararDespliegue", () => {
  const destino = mkdtempSync(join(tmpdir(), "rip-deploy-"));
  const { funcion } = prepararDespliegue(RAIZ, destino);
  const archivos = todos(funcion);

  it("arma una carpeta autocontenida con la funcion y el codigo compartido", () => {
    for (const f of ["index.ts", "handler.ts", "guardar.ts", "deno.json", "vendor/core/checklist.ts", "vendor/core/interprete.ts", "vendor/core/tn.ts", "vendor/core/horas.ts", "vendor/tools/db.ts"]) {
      expect(existsSync(join(funcion, f)), f).toBe(true);
    }
    expect(existsSync(join(destino, "supabase", "config.toml"))).toBe(true);
  });

  it("ningun archivo importa codigo de afuera de la carpeta de la funcion", () => {
    for (const f of archivos.filter((x) => x.endsWith(".ts"))) {
      const salidas = readFileSync(f, "utf8").match(/from "(\.\.\/\.\.\/\.\.\/[^"]+)"/g);
      expect(salidas, f).toBeNull();
    }
    expect(readFileSync(join(funcion, "jornada-pasos.ts"), "utf8")).toContain('"./vendor/core/checklist.ts"');
  });

  it("incluye los archivos de /flota y /editar", () => {
    for (const f of ["flota.ts", "flota-pasos.ts", "vendor/core/flota.ts", "admin.ts", "editar.ts", "vendor/core/editar.ts"]) expect(existsSync(join(funcion, f)), f).toBe(true);
  });

  it("todo import relativo de la funcion apunta a un archivo que se copio", () => {
    for (const f of archivos.filter((x) => x.endsWith(".ts"))) {
      for (const m of readFileSync(f, "utf8").matchAll(/from "(\.\/[^"]+)"/g)) {
        expect(existsSync(join(f, "..", m[1])), `${f} importa ${m[1]}`).toBe(true);
      }
    }
  });

  it("incluye los archivos de /importar y declara xlsx en el deno.json con la version del proyecto", () => {
    for (const f of ["importar.ts", "invitar.ts", "vendor/core/importar.ts"]) expect(existsSync(join(funcion, f)), f).toBe(true);
    const deno = JSON.parse(readFileSync(join(funcion, "deno.json"), "utf8"));
    const version = JSON.parse(readFileSync(join(RAIZ, "node_modules", "xlsx", "package.json"), "utf8")).version;
    expect(deno.imports.xlsx).toBe(`npm:xlsx@${version}`);
  });
  it("declara zod en el deno.json con la misma version que el proyecto", () => {
    const deno = JSON.parse(readFileSync(join(funcion, "deno.json"), "utf8"));
    const version = JSON.parse(readFileSync(join(RAIZ, "node_modules", "zod", "package.json"), "utf8")).version;
    expect(deno.imports.zod).toBe(`npm:zod@${version}`);
  });

  it("no copia tests ni datos privados", () => {
    expect(archivos.some((f) => /\.test\.ts$|\.env|datos-reales|privado/.test(f))).toBe(false);
  });

  it("todo .ts de la funcion (que no sea test) esta en la lista de despliegue", () => {
    const dir = join(RAIZ, "supabase", "functions", "telegram-bot");
    const reales = readdirSync(dir).filter((n) => n.endsWith(".ts") && !n.endsWith(".test.ts"));
    expect([...reales].sort()).toEqual([...FUNCION].sort());
  });

  it("diferenciasDespliegue detecta un archivo viejo o faltante y ignora fines de linea", () => {
    expect(diferenciasDespliegue(RAIZ, destino)).toEqual([]);
    const f = join(funcion, "vendor", "core", "tn.ts");
    writeFileSync(f, readFileSync(f, "utf8").replaceAll("\n", "\r\n"));
    expect(diferenciasDespliegue(RAIZ, destino)).toEqual([]);
    writeFileSync(f, "// viejo\n");
    expect(diferenciasDespliegue(RAIZ, destino)).toEqual(["vendor/core/tn.ts"]);
    rmSync(join(funcion, "handler.ts"));
    expect(diferenciasDespliegue(RAIZ, destino)).toContain("handler.ts");
  });

  it.skipIf(!existsSync(join(RAIZ, ".deploy", "supabase", "functions", "telegram-bot")))(".deploy local esta al dia con el codigo (si no: npm run configurar bot)", () => {
    expect(diferenciasDespliegue(RAIZ, join(RAIZ, ".deploy"))).toEqual([]);
  });
});
