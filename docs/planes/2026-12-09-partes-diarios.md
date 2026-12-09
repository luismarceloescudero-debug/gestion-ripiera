# Plan: reconocer los partes diarios del chat de producción

Modo: cambio
Fecha: 2026-12-09
Estado: en curso

## Tarea

«Que los partes diarios del chat (stock, paladas, bateas, horario, gasoil, viajes y agua) pasen solos a sus tablas, sin IA y mostrando antes qué se carga».

## Carriles

- No se toca: `core/`, `app/`, `supabase/` (ni migraciones ni la función del bot) y lo que ya está cargado en la base
- `datos-reales/` y `privado/` nunca salen del repo; los tests usan nombres y números inventados, nunca copiados del chat
- Las claves de `.env` nunca se imprimen; los comandos que la usan se corren con `--env-file` al `.env` de la carpeta principal
- Producción: escribir los partes en Supabase espera el OK del dueño, después de mostrarle la prueba sin guardar
- Un parte dudoso (material repetido en un stock, día de la semana que no coincide con la fecha, total que no da, dos partes del mismo camión el mismo día, material que no existe) no se carga: sale como aviso para revisar
- Solo tablas que ya existen: `stock_diario`, `jornadas`, `produccion`, `despachos`, `paradas`, `consumos` y `movimientos`; la asistencia no tiene tabla y solo se muestra
- La planta no se adivina: la elige el dueño al cargar

| Tope | Máximo |
|---|---|
| Archivos de código por PR | 4 |
| Líneas de código por PR | 300 |
| Intentos por hito | 3 |
| Rondas de revisión | 1 |

## Criterio de término

- Los tests nuevos se vieron en rojo antes del código — `node node_modules/vitest/vitest.mjs run tools/partes.test.ts tools/partes-carga.test.ts` → falla antes, verde después
- Todos los tests y tipos en verde — `npm test` y `npm run tipos` → sin fallos (salvo el de fines de línea de `preparar-despliegue`, que falla solo en Windows desde el 20/11)
- La prueba sin guardar muestra día por día qué se cargaría y los avisos — `npm run chat partes <ruta del chat> <planta>` → filas por tabla y avisos, `Prueba sin guardar: la base no cambió.`
- El chat del 09/12 se reconoce casi entero — `npm run chat partes` sobre ese chat → 0 partes de stock, producción, horario, viajes o agua sin reconocer que no salgan como aviso
- La carga real, con el OK del dueño — `npm run chat partes-cargar <ruta> <planta>` → las mismas filas que la prueba; repetirla → `0 filas nuevas`
- Entra en sus topes — `npm run plan -- medir` → 4 archivos o menos y 300 líneas o menos por PR

## Hitos

### 1. Reconocedor y prueba sin guardar (hecho 09/12)

- Comprueba: `node node_modules/vitest/vitest.mjs run tools/partes.test.ts` → verde; `npm run chat partes <ruta>` → filas por día y avisos

### 2. Carga en la base, sin duplicar (código hecho 09/12; la carga real espera la planta y el OK del dueño)

- Comprueba: `node node_modules/vitest/vitest.mjs run tools/partes-carga.test.ts` → verde (cargar dos veces no duplica)

## Vuelta atrás

- Código: `git revert <sha>`.
- Datos: las jornadas creadas por la carga quedan con `informo_persona_id` nulo y fecha entre el 17/11/2026 y el 09/12/2026; se borran (con sus filas, por `on delete cascade`) junto con las de `stock_diario` y `movimientos` de esas fechas, con el OK del dueño.

## Dudas

ninguna
