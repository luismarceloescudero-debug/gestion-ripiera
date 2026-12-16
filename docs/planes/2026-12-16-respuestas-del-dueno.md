# Plan: respuestas del dueño del 16/12 en el bot y el lector de partes

Modo: cambio
Fecha: 2026-12-16
Estado: en curso

## Tarea

Que el bot tenga el destino «Pozo» y que el lector de partes lea bien arena, crudo a zaranda, 6/30, pozo y las horas de equipos.

## Carriles

- No se toca: `app/`, `datos-reales/`, `privado/` (nunca salen del repo), la base y el bot desplegado (redesplegar espera el OK del dueño)
- Reglas (dueño, 16/12): arena sin aclarar = común (lavada solo si lo dice); «PLANTA LAVADO/LAVADORA N paladas» = crudo que va a la zaranda (palada 2 m3); «RIPIO 6/30» no existe = 6/25; «Pozo» = de donde se saca el crudo; los partes que cuentan la actividad por hora (Maxi Alvarado, «Horas trabajadas de los equipos») no dan paladas ni viajes
- «Pozo» en `movimientos` no necesita migración: `destino` es texto libre y el bot lo guarda en minúsculas (`pozo`)
- Los tests usan datos inventados

| Tope | Máximo |
|---|---|
| Archivos de código por PR | 8 |
| Líneas de código por PR | 300 |
| Intentos por hito | 3 |
| Rondas de revisión | 1 |

## Criterio de término

- Los tests nuevos se vieron en rojo antes del código — `npx vitest run core/viajes.test.ts tools/partes.test.ts` → falla antes, verde después
- Todos los tests y tipos en verde — `npx vitest run` y `npm run tipos` → sin fallos (salvo el de fines de línea de `preparar-despliegue`, conocido)
- El parte del 15/12 ya no inventa viajes ni agua con las horas — `npx tsx tools/chat-cli.ts partes <copia del parte>` → sin «agua 45 viajes» ni «VL-09 desacopio arena lavada 20»
- Entra en sus topes — `npm run plan -- medir` → 8 archivos o menos y 300 líneas o menos

## Vuelta atrás

- Código: `git revert <sha>`. Base: nada que deshacer (no hay migración).

## Dudas

ninguna
