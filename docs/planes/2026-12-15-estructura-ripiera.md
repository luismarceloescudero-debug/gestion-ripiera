# Plan: estructura de la Ripiera (sin Tecmaq, trituradora y tornillos)

Modo: cambio
Fecha: 2026-12-15
Estado: en curso

## Tarea

«Tecmaq ya no existe; es Ripiera, y la estructura»: Dibacco PA07, Dibacco PA04 (con trituradora) y Lavado de arena (3 tornillos).

## Carriles

- No se toca: `app/` (lee las plantas de la base; un texto «Ripiera» en la app lleva capturas y visto bueno, va aparte), `datos-reales/` y `privado/` (nunca salen del repo)
- La base de producción NO se cambia en esta tarea: la migración se prueba en una transacción deshecha y se aplica a la mañana con el OK del dueño. El bot tampoco se redespliega
- La zaranda NO se separa de su planta (hoy es un solo equipo «PLANTA ZARANDA»): lo decide el dueño
- Tecmaq se borra solo si nada la usa; si algo la usa, queda `activa = false`
- «Ripiera» es un texto (`LUGAR` en `core/checklist.ts`), sin tablas nuevas
- Equipos nuevos con marca, modelo e interno «a confirmar»: trituradora `TRIT-PA04` en PA04; tornillos `TORN-1`, `TORN-2`, `TORN-3` en el lavado, de 110, 110 y 180 m3 por turno (columna nueva `equipos.capacidad`, texto con su unidad)
- Los tests usan datos inventados

| Tope | Máximo |
|---|---|
| Archivos de código por PR | 8 |
| Líneas de código por PR | 300 |
| Intentos por hito | 3 |
| Rondas de revisión | 1 |

## Criterio de término

- Los tests nuevos se vieron en rojo antes del código — `npx vitest run core/checklist.test.ts tests/db/estructura-ripiera.test.ts` → falla antes, verde después
- Todos los tests y tipos en verde — `npx vitest run` y `npm run tipos` → sin fallos (salvo los 2 de fines de línea de `preparar-despliegue`, conocidos)
- El bot ya no ofrece Tecmaq y cada planta muestra solo sus equipos — `npx vitest run core/checklist.test.ts` → verde (trituradora solo en PA04, tornillos solo en el lavado)
- La migración anda contra la base real sin guardar — `npx tsx --env-file=.env privado/probar-0012.ts` → Tecmaq fuera (o inactiva), 4 equipos nuevos, «Prueba sin guardar: la base no cambió»
- Entra en sus topes — `npm run plan -- medir` → 8 archivos o menos y 300 líneas o menos

## Vuelta atrás

- Código: `git revert <sha>`.
- Base (cuando se aplique): borrar los equipos `TRIT-PA04` y `TORN-1..3`, volver a insertar la planta `Tecmaq` (o `activa = true`) y quitar las columnas `plantas.activa` y `equipos.capacidad`, con una migración nueva.

## Dudas

ninguna
