# Plan: Ripiera Hormiserv en la app

Modo: cambio
Estado: hecho
Fecha: 2026-12-16

## Tarea

La app muestra «RIPIERA HORMISERV» con el total y adentro PA04 y PA07 al 50 %, paradas de equipos aparte, viajes y consumos.

## Carriles

- Spec: `docs/specs/ripiera-hormiserv-app.md`
- No se toca: el bot, el lector de partes, `datos-reales/`, `privado/` (nunca salen del repo); sin migraciones nuevas
- `supabase/politicas.sql` suma lectura de `movimientos`; aplicarlo en la base real espera el OK del dueño
- «Lavado de arena» va adentro de la Ripiera (dueño 16/12) y sus tn no se suman al Total
- Capturas en celular y compu en modo DEMO y visto bueno del dueño antes de mergear
- Los tests usan datos inventados

| Tope | Máximo |
|---|---|
| Archivos de código por PR | 8 |
| Líneas de código por PR | 300 |
| Intentos por hito | 3 |
| Rondas de revisión | 1 |

## Criterio de término

- Los tests nuevos se vieron en rojo antes del código — `npx vitest run app/src/lib/ripiera.test.ts tests/db/politicas.test.ts` → falla antes, verde después
- Todos los tests y tipos en verde — `npx vitest run` y `npm run tipos` → sin fallos
- La app compila y se ve — `npx tsc --noEmit` en `app/` → sin errores
- Capturas celular y compu en DEMO con el visto bueno del dueño — skill `capturas` → visto bueno del dueño en el PR
- Entra en sus topes — `npm run plan -- medir` → 8 archivos o menos y 300 líneas o menos

## Vuelta atrás

- Código: `git revert <sha>`. Base: `revoke select on movimientos from authenticated` si hiciera falta.

## Dudas

ninguna
