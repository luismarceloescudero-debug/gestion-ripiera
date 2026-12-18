import { mkdtempSync, readFileSync, readdirSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it } from "vitest";
import { armar } from "../build";

it("la pagina armada pesa menos de 150 KB y no trae React ni Expo", async () => {
  const salida = mkdtempSync(join(tmpdir(), "checklist-"));
  await armar(salida, { funcionUrl: "https://ejemplo.invalid" });
  const archivos = readdirSync(salida);
  expect(archivos).toContain("index.html");
  const total = archivos.reduce((n, f) => n + statSync(join(salida, f)).size, 0);
  expect(total).toBeLessThan(150 * 1024);
  const html = readFileSync(join(salida, "index.html"), "utf8");
  expect(html).not.toMatch(/react|expo/i);
  expect(html).toContain("https://ejemplo.invalid"); // la direccion entra por configuracion al armar
});
