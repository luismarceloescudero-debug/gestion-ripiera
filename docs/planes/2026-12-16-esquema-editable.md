# Plan: esquema editable del proceso

Modo: cambio
Fecha: 2026-12-16

## Tarea

Pantalla «Esquema» con el proceso de la Ripiera: cajas que se arrastran y flechas que se agregan, borran e invierten.

## Carriles

- No se toca: base de datos (sin migración), bot, Hoy/Historia (los cambia otra sesión), solo una línea en `app-tabs.tsx`.
- Guardado: en el aparato (AsyncStorage = localStorage en la web). Sobrevive entre visitas sin migración ni OK del
  dueño; pasarlo a la base (tabla con RLS + `cambios_admin`) queda para cuando él lo pida.

| Tope | Máximo |
|---|---|
| Archivos de código por PR | 5 |
| Líneas de código por PR | 300 |
| Intentos por hito | 3 |
| Rondas de revisión | 3 |

## Criterio de término

- La lógica del esquema pasa sus tests — `npx vitest run app/src/lib/esquema.test.ts` → todos ok (antes en rojo)
- Tipos sin errores — `npm run tipos` → sin salida de error
- Toda la suite — `npx vitest run` → sin fallas nuevas
- Se ve y se usa en celular (390x844) y compu (1366x768) — skill `capturas` → capturas sin errores de consola
- Visto bueno del dueño antes del merge — `gh pr view <N> --comments` → «OK» del dueño

## Vuelta atrás

- `git revert <sha del merge>`; lo guardado en cada aparato queda sin uso.

## Dudas

ninguna
