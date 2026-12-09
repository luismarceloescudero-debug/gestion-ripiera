# Plan: autor por teléfono

Modo: cambio
Fecha: 2026-12-09
Estado: hecho

## Tarea

Que el importador reconozca a la persona cuando el autor del chat es un número de teléfono que ya tiene cargado.

## Carriles

- No se toca: `app/`, `core/`, el bot, las migraciones ni los datos de la base
- NO se carga ningún chat: solo `npm run chat simular` (no escribe en la base)
- `datos-reales/` y `privado/` nunca salen del repo; en tests, docs y commits solo datos inventados (`+54 9 261 555-0101`, «Ana Test»)
- Las claves de `.env` nunca se imprimen

| Tope | Máximo |
|---|---|
| Archivos de código por PR | 1 |
| Líneas de código por PR | 30 |
| Intentos por hito | 3 |
| Rondas de revisión | 1 |

## Criterio de término

- Un autor `+54 9 261 555-0101` cae en la ficha «Ana Test» que tiene ese teléfono (también escrito con otro formato, comparando los últimos 10 dígitos) y no crea una persona nueva — `node node_modules/vitest/vitest.mjs run tools/importar-chat.test.ts` → todos en verde (el test nuevo se vio rojo antes del código)
- Nada más se rompió — `npm test` → mismos resultados que `main` (solo cambian los tests nuevos)
- El chat viejo ya no duplicaría — `npm run chat simular datos-reales/chat-whatsapp.txt` → `Nuevos: 0` y `Personas nuevas: 0`
- El chat de Producción Planta sigue igual — `npm run chat simular datos-reales/chat-produccion-planta-2026-12-09/produccion-planta.txt` → `Nuevos: 0` y `Personas nuevas: 0`
- El cambio entra en los topes — `npm run plan -- medir` → 1 archivo de código, menos de 30 líneas
- La CI pasa — `gh pr checks <N> --watch` → todos en verde

## Vuelta atrás

- `git revert <sha>` del commit del arreglo: el importador vuelve a buscar solo por nombre (la base no cambia con este PR).

## Dudas

ninguna
