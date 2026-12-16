# Plan: CORREGIR cambia una línea y checklist /viajes

Modo: cambio
Fecha: 2026-12-16
Estado: en curso

## Tarea

En el resumen del bot, CORREGIR deja cambiar una sola línea sin perder las demás, y los choferes cargan sus viajes con /viajes.

## Carriles

- Spec: punto 1 del «Orden sugerido» de `docs/specs/checklist-bot.md`
- No se toca: `app/`, la base real, `datos-reales/` y `privado/`; sin migraciones nuevas (`movimientos` ya existe)
- NO se redespliega el bot: espera el OK del dueño a la mañana
- `/viajes`: camión con los internos activos de tipo `CAMIÓN VOLCADOR` de la base + [Otro / agregar]; destinos fijos de la spec; el total lo suma el bot
- Se guarda en `movimientos` (origen = interno, destino, cantidad, unidad 'viajes'); repetir el mismo camión, día y destino no duplica la fila
- Los tests usan datos inventados

| Tope | Máximo |
|---|---|
| Archivos de código por PR | 8 |
| Líneas de código por PR | 300 |
| Intentos por hito | 3 |
| Rondas de revisión | 1 |

## Criterio de término

- Los tests nuevos se vieron en rojo antes del código — `npx vitest run core/viajes.test.ts supabase/functions/telegram-bot/jornada-pasos.test.ts supabase/functions/telegram-bot/flujo-viajes.test.ts` → falla antes, verde después
- CORREGIR cambia una línea y conserva las demás — `npx vitest run supabase/functions/telegram-bot/flujo.test.ts` → verde
- Todos los tests y tipos en verde — `npx vitest run` y `npm run tipos` → sin fallos (salvo los de fines de línea de `preparar-despliegue`, conocidos)
- Entra en sus topes — `npm run plan -- medir` → 8 archivos o menos y 300 líneas o menos

## Vuelta atrás

- Código: `git revert <sha>`. El bot desplegado no cambia hasta que el dueño dé el OK para redesplegar.

## Dudas

ninguna
