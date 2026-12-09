# Plan: dos plantas Dibacco (PA07 y PA04), 50/50, y toneladas por palada

Modo: cambio
Fecha: 2026-12-09
Estado: hecho

## Tarea

«Son dos plantas, 50/50 por ahora, y salvo que se indique expresamente en los mensajes»; «las paladas son todas de 2 m3»; PA07 es DIBACCO DB900 y PA04 DIBACCO DB600.

## Carriles

- No se toca: `app/` (la app ya lee las plantas y las tn de la base), `datos-reales/` y `privado/` (nunca salen del repo)
- Los tests usan datos inventados, nunca textos ni números copiados del chat
- Las claves de `.env` nunca se imprimen; producción solo con `--env-file` al `.env` de la carpeta principal
- Producción: prueba sin guardar antes de escribir; repetir la carga da `0 filas nuevas`
- Qué se reparte y qué se comparte (decisión de esta tarea):
  - Producción y despachos se reparten en partes iguales entre las dos plantas, salvo que el mensaje nombre una (PA07/DB900 o PA04/DB600): entonces van enteros a esa.
  - Jornada (horas) y paradas van a las dos: paró el patio entero.
  - Stock va a las dos con el mismo valor: es la foto del patio, no se suma entre plantas.
  - Gasoil del generador y agua del regador van una sola vez, a PA07: son consumos del patio y no se pueden contar dos veces.
  - Viajes de camiones (`movimientos`) no tienen planta: una sola vez, como hoy.
- Toneladas: una palada son 2 m3 y la densidad del esquema del dueño es 1,55 tn/m3 (18.853,6 tn / 12.163,6 m3 en PA07; 8.811,9 / 5.685,1 en PA04): 3,1 tn por palada. Las tn se calculan al sumar (pedido del dueño: «calcular después en los totales»), no se guardan fila por fila: `tn_de` en la base, usada por `resumen_diario` (vale también para lo que carga el bot). Mostrar la equivalencia en la app y calcularla en Historia es un PR de `app/` aparte, con capturas.
- Los partes dudosos se cargan solo con lo que apruebe el dueño

| Tope | Máximo |
|---|---|
| Archivos de código por PR | 8 |
| Líneas de código por PR | 300 |
| Intentos por hito | 3 |
| Rondas de revisión | 1 |

## Criterio de término

- Los tests nuevos se vieron en rojo antes del código — `node node_modules/vitest/vitest.mjs run tools/partes-carga.test.ts tools/partes.test.ts tests/db/dos-plantas.test.ts` → falla antes, verde después
- Todos los tests y tipos en verde — `npm test` y `npm run tipos` → sin fallos (salvo el de fines de línea de `preparar-despliegue`, que falla solo en Windows desde el 20/11)
- Los equipos existen — `npx tsx --env-file=<.env> tools/consultar.ts "select interno, marca, modelo from equipos where interno like 'PA0%'"` → PA07 DIBACCO DB900 y PA04 DIBACCO DB600, cada uno con su planta
- Dos plantas con los partes repartidos — `tools/consultar.ts` con jornadas y paladas por planta → `Dibacco PA07` y `Dibacco PA04` con 15 jornadas cada una y la mitad de las paladas en cada una (suma igual a la de antes)
- Las toneladas se ven — `tools/consultar.ts` con `resumen_diario(<planta>, '2026-12-07')` → `tn_producidas` mayor que 0 (paladas × 3,1 / 2)
- Repetir la carga no duplica — `npm run chat partes <chat> "Dibacco PA07" "Dibacco PA04"` → `0 filas nuevas`
- Los dudosos aprobados por el dueño, cargados — `tools/consultar.ts` sobre cada fecha → está en su tabla
- Entra en sus topes — `npm run plan -- medir` → 8 archivos o menos y 300 líneas o menos

## Vuelta atrás

- Código: `git revert <sha>`.
- Base: la migración `0011` renombra `Dibaco` a `Dibacco PA07`, crea `Dibacco PA04` y parte las cantidades a la mitad. Para deshacer: sumar las cantidades de PA04 a PA07, borrar la planta PA04 (con sus jornadas, por `on delete cascade`) y su stock, y renombrar PA07 a `Dibaco`, con una migración nueva.

## Dudas

ninguna
