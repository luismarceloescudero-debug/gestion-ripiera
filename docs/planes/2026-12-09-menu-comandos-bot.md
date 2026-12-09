# Plan: menú de comandos del bot

Modo: cambio
Fecha: 2026-12-09
Estado: hecho (falta que el dueño lo mire en el celular)

## Tarea

Agregale a arenita el menú de comandos que aparece al tocar «/».

## Carriles

- No se toca: el código de la función (`supabase/functions/`), `core/`, `app/`, la base ni `datos-reales/`
- Cada persona ve solo lo que puede usar: los comandos de administrador no aparecen en el menú de todos, y los de datos personales (`/importar`, `/invitar`) no aparecen en grupos
- Un comando nuevo en `PERMISOS` sin texto de menú no compila
- Producción: cargar el menú con `npm run configurar telegram` tiene el OK del dueño («Sí», 09/12/2026); no cambia el webhook ni la función
- Las claves de `.env` nunca se imprimen ni se commitean

| Tope | Máximo |
|---|---|
| Archivos de código por PR | 2 |
| Líneas de código por PR | 80 |
| Intentos por hito | 3 |
| Rondas de revisión | 1 |

## Criterio de término

- Los tests del menú se vieron en rojo antes del código — `node node_modules/vitest/vitest.mjs run tools/telegram.test.ts` → falla antes, verde después
- Tipos sin errores — `npm run tipos` → sin salida
- El menú quedó cargado en Telegram — `npm run configurar telegram` → `Menú de comandos cargado`
- Telegram lo devuelve — `getMyCommands` (todos, administradores de grupo y chat del dueño) → 6, 9 y 11 comandos
- El dueño lo ve — escribe `/` en el chat con arenita → aparece la lista con descripciones
- Entra en sus topes — `npm run plan -- medir` → 2 archivos o menos y 80 líneas o menos

## Vuelta atrás

- `git revert <sha>` y `deleteMyCommands` para cada alcance (o cargar otra lista con `npm run configurar telegram`).

## Dudas

ninguna
