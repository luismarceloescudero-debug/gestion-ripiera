# Plan: la escena de Hoy con el clima del día elegido

Modo: cambio
Fecha: 2026-12-16

## Tarea

La pantalla Hoy cambia de escenario según el clima del día elegido: real hoy, histórico atrás y pronóstico adelante.

## Carriles

- No se toca: base de datos, bot, Historia, Esquema, cálculo de producción y stock. Sin librerías nuevas.
- `hoy.tsx` lo cambia también el PR 27: acá solo se tocan unas pocas líneas (hook del clima, escena, selector).
- Spec: `docs/specs/clima-del-dia-en-la-escena.md`.

| Tope | Máximo |
|---|---|
| Archivos de código por PR | 7 |
| Líneas de código por PR | 300 |
| Intentos por hito | 3 |
| Rondas de revisión | 3 |

## Criterio de término

- La lógica clima → escenario pasa — `npx vitest run app/src/lib/escenario.test.ts` → todos ok (antes en rojo)
- Pronóstico diario y NASA POWER pasan — `npx vitest run app/src/lib/clima.test.ts` → todos ok (antes en rojo)
- Tipos sin errores — `npm run tipos` → sin salida de error
- Toda la suite — `npx vitest run` → sin fallas nuevas
- 10 escenarios en celular (390x844) y compu (1366x768) — skill `capturas` → capturas sin errores de consola
- Página privada con el recorrido — `publish_files` → enlace de claude.ai
- Visto bueno del dueño antes del merge — `gh pr view <N> --comments` → «OK» del dueño

## Vuelta atrás

- `git revert <sha del merge>`: vuelve la escena con el clima de este momento.

## Dudas

ninguna
