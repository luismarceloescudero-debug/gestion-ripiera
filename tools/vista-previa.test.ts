import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { comentarioVista, destino404, MARCA, pagina404, paginaFallo, prsParaVista } from "./vista-previa.ts";

const REPO = "gestion-ripiera";
const BASE = "https://usuario.github.io/gestion-ripiera";

describe("prsParaVista", () => {
  it("arma solo los PR de ramas del mismo repo, nunca de forks, ordenados", () => {
    const prs = [
      { number: 31, headRefOid: "c".repeat(40), isCrossRepository: false },
      { number: 7, headRefOid: "f".repeat(40), isCrossRepository: true },
      { number: 24, headRefOid: "a".repeat(40), isCrossRepository: false },
    ];
    expect(prsParaVista(prs)).toEqual([
      { numero: 24, sha: "a".repeat(40) },
      { numero: 31, sha: "c".repeat(40) },
    ]);
  });

  it("descarta lo que no parece un PR (número o sha raros no llegan al shell)", () => {
    const prs = [
      { number: 5, headRefOid: "abc; rm -rf /", isCrossRepository: false },
      { number: -1, headRefOid: "a".repeat(40), isCrossRepository: false },
    ];
    expect(prsParaVista(prs)).toEqual([]);
  });
});

describe("destino404", () => {
  it("una ruta honda de un PR vuelve al inicio de ese PR", () => {
    expect(destino404("/gestion-ripiera/pr-27/historia", REPO)).toBe("/gestion-ripiera/pr-27/");
  });
  it("un PR que ya no existe manda a la app principal (sin dar vueltas para siempre)", () => {
    expect(destino404("/gestion-ripiera/pr-27/", REPO)).toBe("/gestion-ripiera/");
    expect(destino404("/gestion-ripiera/pr-27", REPO)).toBe("/gestion-ripiera/");
  });
  it("las rutas de la app principal no se tocan", () => {
    expect(destino404("/gestion-ripiera/historia", REPO)).toBeNull();
    expect(destino404("/gestion-ripiera/pr-x/", REPO)).toBeNull();
  });
});

describe("pagina404", () => {
  it("es la app principal con la redirección de PRs antes que todo lo demás", () => {
    const html = "<!DOCTYPE html><html><head><title>Ripiera</title></head><body></body></html>";
    const salida = pagina404(html, REPO);
    expect(salida.indexOf("<script>")).toBeLessThan(salida.indexOf("<title>"));
    expect(salida).toContain("location.replace");
    expect(salida).toContain(JSON.stringify(REPO));
    expect(salida).toContain("<title>Ripiera</title>");
  });
  it("sin <head> no inventa: falla para que se vea en Actions", () => {
    expect(() => pagina404("<html></html>", REPO)).toThrow();
  });
});

describe("comentarioVista", () => {
  const sha = "0123456789abcdef0123456789abcdef01234567";
  it("lista: trae el enlace del PR, el commit corto y la marca para reusarlo", () => {
    const texto = comentarioVista({ estado: "lista", numero: 32, sha, base: BASE, corrida: "https://x/run/1" });
    expect(texto.startsWith(MARCA)).toBe(true);
    expect(texto).toContain(`${BASE}/pr-32/`);
    expect(texto).toContain("0123456");
    expect(texto).toContain("datos reales");
    expect(texto).not.toContain("datos de ejemplo");
  });
  it("falló: lo dice y apunta a la corrida", () => {
    const texto = comentarioVista({ estado: "fallo", numero: 32, sha, base: BASE, corrida: "https://x/run/1" });
    expect(texto).toContain("https://x/run/1");
    expect(texto).not.toContain(`${BASE}/pr-32/)`);
  });
  it("borrada: avisa que ya no está", () => {
    const texto = comentarioVista({ estado: "borrada", numero: 32, sha, base: BASE, corrida: "" });
    expect(texto).toMatch(/borrada/i);
  });
});

describe("paginaFallo", () => {
  it("es una página que explica que el armado falló", () => {
    const html = paginaFallo(32, "https://x/run/1");
    expect(html).toMatch(/^<!DOCTYPE html>/);
    expect(html).toContain("https://x/run/1");
  });
});

describe("pages.yml (invariantes de seguridad)", () => {
  const yml = readFileSync(".github/workflows/pages.yml", "utf8");
  const armar = yml.slice(yml.indexOf("  armar:"), yml.indexOf("  publicar:"));

  it("se arma cuando termina la CI de un PR (pull_request_target está bloqueado en repos públicos)", () => {
    expect(yml).not.toContain("pull_request_target");
    expect(yml).toMatch(/workflow_run:\s*\n\s*workflows: \[CI\]\s*\n\s*types: \[completed\]/);
    expect(armar).toContain("github.event.workflow_run.event == 'pull_request'");
  });
  it("la CI corre también al cerrar un PR (para borrar su vista), sin verificar nada", () => {
    const ci = readFileSync(".github/workflows/ci.yml", "utf8");
    expect(ci).toMatch(/pull_request:\s*\n\s*types: \[opened, synchronize, reopened, closed\]/);
    expect(ci).toContain("github.event.action != 'closed'");
  });
  it("los PR cerrados quedan avisados como «borrada»", () => {
    expect(yml).toContain("--state closed");
    expect(yml).toContain("borrada");
  });
  it("el código de los PR corre sin permiso de escribir ni publicar", () => {
    expect(armar).not.toMatch(/pages: write|id-token: write|contents: write|pull-requests: write/);
    expect(armar).toContain("persist-credentials: false");
    expect(armar).not.toContain("secrets.");
  });
  it("las vistas previas usan datos reales solo con la clave publica (usuario y clave + RLS), nunca llaves de servicio", () => {
    expect(armar).not.toMatch(/EXPO_PUBLIC_DEMO/);
    expect(armar).toContain("vars.EXPO_PUBLIC_SUPABASE_URL");
    expect(armar).toContain("vars.EXPO_PUBLIC_SUPABASE_ANON_KEY");
    expect(armar).not.toMatch(/SERVICE_ROLE|service_role/i);
  });
  it("la lista de PR pasa por el filtro (nada de forks)", () => {
    expect(armar).toContain("node tools/vista-previa.ts lista");
  });
});
