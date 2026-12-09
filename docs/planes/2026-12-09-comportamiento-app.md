# Plan: comportamiento de la app según los videos

Modo: cambio
Fecha: 2026-12-09
Estado: hecho

## Tarea

Mirar los videos de cómo debería comportarse la app, escribirlo como spec medible y compararlo con la app y el bot de hoy.

## Carriles

- No se toca: código de `app/`, `core/`, `supabase/` ni `tools/` (solo se describe y se compara)
- No se suben cuadros ni videos al repo: los cuadros quedan en el scratchpad de la sesión
- Nada de datos personales reales de los videos en los docs: «chofer A», «interno X»

| Tope | Máximo |
|---|---|
| Archivos de código por PR | 1 |
| Líneas de código por PR | 1 |
| Intentos por hito | 3 |
| Rondas de revisión | 1 |

## Criterio de término

- Cada comportamiento cita video y segundo — `grep -c "mp4 [0-9]" docs/specs/comportamiento-app.md` → 25 líneas o más
- Cada comportamiento dice cómo se comprueba — `grep -c "Comprueba:" docs/specs/comportamiento-app.md` → 20 o más
- La tabla dice ya está / distinto / falta con archivo y línea — `grep -cE "\| (Ya está|Distinto|Falta) \|" docs/specs/comportamiento-app.md` → 30 o más
- Ningún archivo de código cambió — `npm run plan -- medir` → 0 archivos de código y 0 líneas
- Ningún cuadro ni video en el repo — `git diff --name-only origin/main | grep -E "\.(png|jpg|mp4)$"` → sin salida
- Este plan pasa su propio chequeo — `npm run plan -- revisar docs/planes/2026-12-09-comportamiento-app.md` → `OK`
- La CI sigue en verde — `gh pr checks <N> --watch` → todos `pass`

## Vuelta atrás

- `git revert <sha>` del merge: son solo documentos.

## Dudas

ninguna
