import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { TOPES, medirCambio, revisarMedida, revisarPlan } from "./revisar-plan";

const planBueno = `# Plan: filtro por chofer

Modo: cambio
Fecha: 2026-12-09

## Tarea

Que el informe de pesadas se pueda filtrar por chofer.

## Carriles

- No se toca: \`supabase/\` ni el bot
- Datos de prueba inventados, nunca los de \`datos-reales/\`

| Tope | Máximo |
|---|---|
| Archivos de código por PR | 4 |
| Líneas de código por PR | 150 |
| Intentos por hito | 3 |
| Rondas de revisión | 2 |

## Criterio de término

- El filtro devuelve solo las pesadas del chofer — \`npm test -- core/pesadas\` → 0 fallas
- Tipos sin errores — \`npm run tipos\` → sin salida

## Vuelta atrás

- \`git revert <sha>\` del merge

## Dudas

ninguna
`;

const hito = (n: number) => `### ${n}. Hito\n\n- Comprueba: \`npm test\` → 0 fallas\n\n`;
const conHitos = (texto: string, n: number) =>
  texto.replace("## Vuelta atrás", `## Hitos\n\n${Array.from({ length: n }, (_, i) => hito(i + 1)).join("")}## Vuelta atrás`);

describe("revisarPlan", () => {
  it("acepta un plan con tarea, carriles y criterio de término, sin pasos", () => {
    expect(revisarPlan(planBueno)).toEqual({ errores: [], avisos: [] });
  });

  it("rechaza un plan sin modo válido", () => {
    expect(revisarPlan(planBueno.replace("Modo: cambio", "Modo: rapido")).errores.join("\n")).toMatch(/Modo/);
  });

  it.each(["Tarea", "Carriles", "Criterio de término", "Vuelta atrás", "Dudas"])("exige la sección %s", (nombre) => {
    const r = revisarPlan(planBueno.replace(`## ${nombre}`, "## Otra cosa"));
    expect(r.errores.join("\n")).toMatch(nombre);
  });

  it("la tarea va en una sola línea: el cómo lo decide el modelo", () => {
    const r = revisarPlan(planBueno.replace("filtrar por chofer.", "filtrar por chofer.\nPrimero abrí core/pesadas.ts y después editá la línea 12."));
    expect(r.errores.join("\n")).toMatch(/Tarea/);
  });

  it("rechaza un criterio de término sin comando", () => {
    const r = revisarPlan(planBueno.replace(/## Criterio de término[\s\S]*?## Vuelta/, "## Criterio de término\n\n- Que ande bien\n\n## Vuelta"));
    expect(r.errores.join("\n")).toMatch(/Criterio de término/);
  });

  it("rechaza carriles sin ninguna viñeta", () => {
    const r = revisarPlan(planBueno.replace(/- No se toca.*\n- Datos.*\n/, ""));
    expect(r.errores.join("\n")).toMatch(/Carriles/);
  });

  it("rechaza un tope más alto que el máximo", () => {
    const r = revisarPlan(planBueno.replace("| Líneas de código por PR | 150 |", "| Líneas de código por PR | 900 |"));
    expect(r.errores.join("\n")).toMatch(/Líneas de código por PR/);
  });

  it("rechaza si falta un tope en la tabla", () => {
    const r = revisarPlan(planBueno.replace("| Rondas de revisión | 2 |\n", ""));
    expect(r.errores.join("\n")).toMatch(/Rondas de revisión/);
  });

  it("frena con una duda abierta", () => {
    expect(revisarPlan(planBueno.replace("ninguna", "[DUDA: ¿el chofer puede venir vacío?]")).errores.join("\n")).toMatch(/DUDA/);
  });

  it("no cuenta dudas ni marcadores dentro de comentarios", () => {
    expect(revisarPlan(planBueno.replace("ninguna", "ninguna\n<!-- se escribe [DUDA: ...] y <algo> -->")).errores).toEqual([]);
  });

  it("rechaza marcadores de la plantilla sin completar", () => {
    expect(revisarPlan(planBueno.replace("Que el informe", "<qué quiere el dueño> Que el informe")).errores.join("\n")).toMatch(/sin completar/);
  });

  it("la plantilla vacía no pasa", () => {
    const plantilla = readFileSync(".claude/skills/ciclo/plantilla-plan.md", "utf8");
    expect(revisarPlan(plantilla).errores.length).toBeGreaterThan(0);
  });

  describe("hitos", () => {
    it("son opcionales en modo cambio y cada uno se comprueba con un comando", () => {
      expect(revisarPlan(conHitos(planBueno, 2)).errores).toEqual([]);
      const sinComando = conHitos(planBueno, 2).replace(/(### 2\. Hito\n\n)- Comprueba: `npm test` → 0 fallas/, "$1- Comprueba: a ojo");
      expect(revisarPlan(sinComando).errores.join("\n")).toMatch(/Hito 2/);
    });

    it(`modo cambio: más de ${TOPES.hitosCambio} hitos es una receta, no un plan`, () => {
      expect(revisarPlan(conHitos(planBueno, TOPES.hitosCambio + 1)).errores.join("\n")).toMatch(/hitos/);
    });
  });

  it("pide capturas y visto bueno si el trabajo toca app/", () => {
    const texto = planBueno.replace("`npm test -- core/pesadas`", "`npm test -- app/src/lib/pesadas`");
    expect(revisarPlan(texto).errores.join("\n")).toMatch(/visto bueno/);
    expect(revisarPlan(texto.replace("- Tipos sin errores", "- Capturas celular y compu con el visto bueno del dueño — `npm test` → 0 fallas\n- Tipos sin errores")).errores).toEqual([]);
  });

  it("nombrar app/ en los carriles (para no tocarla) no pide visto bueno", () => {
    expect(revisarPlan(planBueno.replace("ni el bot", "ni el bot ni `app/`")).errores).toEqual([]);
  });

  it("avisa cuando el criterio o un hito toca producción, no cuando los carriles la excluyen", () => {
    const enCarriles = planBueno.replace("ni el bot", "ni el bot ni producción");
    expect(revisarPlan(enCarriles).avisos).toEqual([]);
    const enCriterio = planBueno.replace("`npm run tipos` → sin salida", "`npm run configurar bot` → desplegado");
    expect(revisarPlan(enCriterio).avisos.join("\n")).toMatch(/producción/);
  });

  describe("modo desde-cero", () => {
    const desdeCero = conHitos(planBueno.replace("Modo: cambio", "Modo: desde-cero"), 2).replace(
      "## Hitos",
      "## Primera versión\n\n- Cargar pesadas\n- Ver el informe\n\n## Hitos",
    );

    it("acepta con primera versión de hasta 3 funciones y fases", () => {
      expect(revisarPlan(desdeCero).errores).toEqual([]);
    });

    it("exige la sección Primera versión", () => {
      expect(revisarPlan(conHitos(planBueno.replace("Modo: cambio", "Modo: desde-cero"), 1)).errores.join("\n")).toMatch(/Primera versión/);
    });

    it("exige fases (hitos)", () => {
      const sinHitos = desdeCero.replace(/## Hitos[\s\S]*?## Vuelta atrás/, "## Vuelta atrás");
      expect(revisarPlan(sinHitos).errores.join("\n")).toMatch(/fases/);
    });

    it("rechaza más de 3 funciones en la primera versión", () => {
      expect(revisarPlan(desdeCero.replace("- Ver el informe", "- Ver el informe\n- Exportar\n- Avisos")).errores.join("\n")).toMatch(/4 funciones/);
    });

    it(`rechaza más de ${TOPES.fasesDesdeCero} fases`, () => {
      const muchas = desdeCero.replace(/## Hitos[\s\S]*?## Vuelta atrás/, `## Hitos\n\n${Array.from({ length: TOPES.fasesDesdeCero + 1 }, (_, i) => hito(i + 1)).join("")}## Vuelta atrás`);
      expect(revisarPlan(muchas).errores.join("\n")).toMatch(/fases/);
    });
  });
});

describe("ronda de revisión 1", () => {
  it("cada línea del criterio de término necesita comando y salida esperada", () => {
    const sinComando = planBueno.replace("- Tipos sin errores", "- Que ande bien\n- Tipos sin errores");
    expect(revisarPlan(sinComando).errores.join("\n")).toMatch(/Criterio de término/);
    const sinSalida = planBueno.replace("`npm run tipos` → sin salida", "`npm run tipos`");
    expect(revisarPlan(sinSalida).errores.join("\n")).toMatch(/Criterio de término/);
  });

  it("Hitos con contenido pero sin ningún ### es un error, no se ignora", () => {
    const suelto = planBueno.replace("## Vuelta atrás", "## Hitos\n\n- Comprueba: `ls` → ok\n\n## Vuelta atrás");
    expect(revisarPlan(suelto).errores.join("\n")).toMatch(/Hitos/);
  });

  it("el visto bueno tiene que estar en el criterio de término", () => {
    const texto = planBueno
      .replace("`npm test -- core/pesadas`", "`npm test -- app/src/lib/pesadas`")
      .replace("del merge", "del merge (sin visto bueno todavía)");
    expect(revisarPlan(texto).errores.join("\n")).toMatch(/visto bueno/);
  });

  it("detecta app/ entre comillas, en negrita o con ./", () => {
    for (const ruta of ['"app/layout.tsx"', "**app/**", "./app/x.tsx"]) {
      const texto = planBueno.replace("- Tipos sin errores", `- Pantalla ${ruta} — \`npm test\` → 0 fallas\n- Tipos sin errores`);
      expect(revisarPlan(texto).errores.join("\n"), ruta).toMatch(/visto bueno/);
    }
  });

  it("avisa producción también sin tilde", () => {
    const texto = planBueno.replace("`npm run tipos` → sin salida", "`npm run tipos` → sin salida, listo para produccion");
    expect(revisarPlan(texto).avisos.join("\n")).toMatch(/producción/);
  });

  it("un marcador dentro de un comando es parte del comando, no de la plantilla", () => {
    const texto = planBueno.replace("`npm run tipos` → sin salida", "`npm run plan -- revisar <archivo>` → OK");
    expect(revisarPlan(texto).errores).toEqual([]);
  });

  it("medir: renombres cuentan por la ruta nueva; lock, spec y rutas citadas de .md no cuentan", () => {
    const numstat = [
      "4\t1\tsrc/{tests => core}/t.ts",
      "2\t2\tcore/viejo.ts => core/nuevo.spec.ts",
      "50\t10\tyarn.lock",
      '3\t0\t"docs/\\303\\261.md"',
    ].join("\n");
    expect(medirCambio(numstat)).toEqual({ archivos: ["src/core/t.ts"], lineas: 5 });
  });
});

describe("ambición", () => {
  it.each(["Intentar que el informe", "Si se puede, que el informe", "Una versión básica: que el informe", "Lo mínimo para que el informe"])(
    "avisa cuando la tarea se pone un techo: %s",
    (inicio) => {
      const r = revisarPlan(planBueno.replace("Que el informe", inicio));
      expect(r.errores).toEqual([]);
      expect(r.avisos.join("\n")).toMatch(/techo/);
    },
  );

  it("una tarea ambiciosa no genera aviso", () => {
    const r = revisarPlan(planBueno.replace("Que el informe de pesadas se pueda filtrar por chofer.", "Reescribir la app en Swift nativo, igual píxel por píxel a la actual."));
    expect(r.avisos).toEqual([]);
  });
});

describe("medirCambio", () => {
  it("cuenta solo archivos de código y sus líneas", () => {
    const numstat = [
      "10\t2\tcore/pesadas.ts",
      "40\t0\tcore/pesadas.test.ts",
      "5\t1\tdocs/continuidad.md",
      "300\t200\tpackage-lock.json",
      "8\t0\ttests/db/semilla.ts",
      "-\t-\tapp/assets/logo.png",
      "3\t3\tapp/src/app/hoy.tsx",
    ].join("\n");
    const m = medirCambio(numstat);
    expect(m.archivos).toEqual(["core/pesadas.ts", "app/assets/logo.png", "app/src/app/hoy.tsx"]);
    expect(m.lineas).toBe(18);
  });

  it("vacío da cero", () => {
    expect(medirCambio("")).toEqual({ archivos: [], lineas: 0 });
  });
});

describe("revisarMedida", () => {
  it("pasa dentro de los topes", () => {
    expect(revisarMedida({ archivos: ["a.ts"], lineas: 10 })).toEqual([]);
  });

  it("frena si se pasa de archivos o de líneas", () => {
    const archivos = Array.from({ length: TOPES.archivos + 1 }, (_, i) => `f${i}.ts`);
    const e = revisarMedida({ archivos, lineas: TOPES.lineas + 1 });
    expect(e.join("\n")).toMatch(/archivos/);
    expect(e.join("\n")).toMatch(/líneas/);
  });
});

describe("la skill y el código dicen los mismos topes", () => {
  it("cada tope de TOPES figura en la tabla de SKILL.md", () => {
    const skill = readFileSync(".claude/skills/ciclo/SKILL.md", "utf8");
    for (const [nombre, valor] of Object.entries(TOPES)) {
      expect(skill, `tope ${nombre}`).toMatch(new RegExp(`\\|[^|\\n]*\\|\\s*${valor}\\s*\\|`));
    }
  });
});
