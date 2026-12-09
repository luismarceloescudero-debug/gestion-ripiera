# Plan: redespliegue del bot

Modo: cambio
Fecha: 2026-12-09
Estado: en curso

## Tarea

Redesplegá el bot con la skill ciclo.

## Carriles

- No se toca: el código del bot, `core/`, `app/`, los datos de la base ni `datos-reales/`
- Las claves de `.env` nunca se imprimen, se pegan ni se commitean (tampoco `.deploy/.env.funcion`)
- Producción: el OK del dueño está en la orden «redesplegá el bot con la skill ciclo» (09/12/2026)
- Se despliega desde la carpeta principal en `main`, al día con `origin/main`
- Mismo error de deploy dos veces: freno, «BLOQUEADO» en la continuidad y aviso al dueño con el error sin claves
- Ramas viejas nunca a `origin` (guardia `pre-push`)

| Tope | Máximo |
|---|---|
| Archivos de código por PR | 1 |
| Líneas de código por PR | 1 |
| Intentos por hito | 2 |
| Rondas de revisión | 1 |

## Criterio de término

- `.env` tiene todo lo que pide el bot — `npm run configurar revisar` → cada línea dice `listo`
- El proyecto de Supabase está prendido (el primer deploy dio `status 'INACTIVE'`: plan gratis, pausa por 7 días sin uso; restaurar es gratis y no borra datos) — `GET /v1/projects/<ref>` de la API de gestión → `ACTIVE_HEALTHY`
- La función `telegram-bot` quedó desplegada con el código de `main` — `npm run configurar bot` → `Bot desplegado en https://…/functions/v1/telegram-bot`
- Telegram apunta al bot — `npm run configurar telegram` → `Token válido` y `Webhook conectado`
- `.deploy` igual al código — `node node_modules/vitest/vitest.mjs run tools/preparar-despliegue.test.ts` → «.deploy local esta al dia con el codigo» en verde (el de «fines de linea» falla solo en Windows desde el 20/11, fuera de esta tarea)
- La función desplegada arranca y rechaza a desconocidos — `POST` sin secreto a la URL del bot → `401 no autorizado`
- El bot contesta en Telegram — el dueño manda `/jornada` y `/flota` → aparece el checklist con botones y el menú de tipos de equipo
- Este cambio no suma código — `npm run plan -- medir` → 0 archivos de código y 0 líneas

## Vuelta atrás

- El código de antes del refactor vive en `archivo/main`, antes del PR 9. Para volver: worktree de ese commit con `.env` copiado y `npm run configurar bot` desde ahí. Supabase guarda solo la última versión de la función.

## Dudas

ninguna
