# Plan: equipos con estado y conjuntos tractor + acoplado

Modo: cambio
Fecha: 2026-12-16
Estado: hecho en código; PR 24 abierto esperando el visto bueno del dueño (capturas) y la migración 0014

## Tarea

«Equipos, ver operativos» y «mostrar conjunto TR + BA»: estado de cada equipo, conjuntos con historia y disponibles.

## Carriles

- No se toca: el bot, `datos-reales/` y `privado/` (nunca salen del repo); la spec es `docs/specs/equipos-conjuntos.md`
- La base de producción NO se cambia: la migración 0014 se prueba en una transacción deshecha y se aplica con el OK del dueño. El script de carga de `privado/` no se corre con `--cargar`
- Lo visible espera el visto bueno: el PR queda abierto con capturas, sin merge
- Tolvas (TO) fuera; las guías de Telegram no se hacen ahora
- Los tests usan datos inventados

| Tope | Máximo |
|---|---|
| Archivos de código por PR | 8 |
| Líneas de código por PR | 300 |
| Intentos por hito | 3 |
| Rondas de revisión | 1 |

## Criterio de término

- Los tests nuevos se vieron en rojo antes del código — `npx vitest run core/conjuntos.test.ts tests/db/conjuntos.test.ts` → falla antes, verde después
- Todos los tests y tipos en verde — `npx vitest run` y `npm run tipos` → sin fallos (salvo la falla conocida de fines de línea de `preparar-despliegue`)
- La app compila y pasa lint — `cd app && npx tsc --noEmit` y `npx @expo/agent-cli lint` → sin errores
- La migración anda contra la base real sin guardar — `npx tsx --env-file=.env privado/probar-0014.ts` → conjuntos de prueba, «Prueba sin guardar: la base no cambió»
- El script de carga simula sin escribir — `npx tsx --env-file=.env privado/cargar-conjuntos.ts` → lista de conjuntos y avisos de equipos que faltan, «Simulación: no se guardó nada»
- Capturas en celular y compu — skill `capturas` → archivos en `privado/capturas-equipos-conjuntos/`
- Entra en sus topes — `npm run plan -- medir` → 8 archivos o menos y 300 líneas o menos
- CI verde — `gh pr checks <N> --watch` → verificar pass

## Vuelta atrás

- Código: `git revert <sha>`.
- Base (cuando se aplique): `drop function cambiar_conjunto; drop table conjuntos; alter table equipos drop column ejes, drop column baja_en;` en una migración nueva.

## Dudas

ninguna
