# Plan: skill ciclo

Modo: cambio
Fecha: 2026-12-09
Estado: hecho

## Tarea

Una skill de ciclo, medible con límites, para planificar modificaciones o empezar desde cero con la app.

## Carriles

- No se toca: `core/`, `supabase/`, el bot en producción ni las skills globales de `~/.claude/skills`
- La skill dice qué y hasta dónde, sin receta de pasos (video «El creador de Claude Code dice que borres tus skills», B. Cordero, 01/09/2026)
- Los topes viven en un solo lugar (`TOPES`)

| Tope | Máximo |
|---|---|
| Archivos de código por PR | 3 |
| Líneas de código por PR | 250 |
| Intentos por hito | 3 |
| Rondas de revisión | 1 |

## Criterio de término

- El chequeo aprueba un plan completo y rechaza cada falta — `node node_modules/vitest/vitest.mjs run tools/revisar-plan.test.ts` → 43 passed
- La tabla de la skill y el código no se separan — cambiar un número solo en `SKILL.md` → falla el test «mismos topes»
- Este plan pasa su propio chequeo — `npm run plan -- revisar docs/planes/2026-12-09-skill-ciclo.md` → `OK`
- El cambio entra en sus topes — `npm run plan -- medir` → 3 archivos o menos y 250 líneas o menos
- Tipos sin errores — `npm run tipos` → sin salida

## Vuelta atrás

- `git revert <sha>` del merge: la skill y el script no los usa nada más.

## Dudas

ninguna
