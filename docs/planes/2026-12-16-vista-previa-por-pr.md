# Plan: vista previa en vivo por PR

Modo: cambio
Estado: hecho (PR 32 y 34; probado con el PR 35 de prueba, cerrado)
Fecha: 2026-12-16

## Tarea

Ver la app en vivo por cada sesión/PR (enlace propio y puerto 3000 en la PC) para mirar los cambios, pedir otros, volver atrás o confirmar antes del merge.

## Carriles

- No se toca: `app/src`, `core/`, la base, el bot. Ningún servicio pago ni acción de terceros nueva.
- Las vistas previas van en modo DEMO (`EXPO_PUBLIC_DEMO=1`): datos de ejemplo, nunca la base real.
- Solo se arman PRs de ramas del mismo repo (nunca de forks): el código de un PR corre con permiso de solo lectura.
- La app de `main` sigue publicada igual en la raíz del sitio.

| Tope | Máximo |
|---|---|
| Archivos de código por PR | 4 |
| Líneas de código por PR | 300 |
| Intentos por hito | 3 |
| Rondas de revisión | 3 |

## Criterio de término

- La lógica de las vistas pasa sus tests — `npx vitest run tools/vista-previa.test.ts` → todos ok (antes en rojo)
- Tipos sin errores — `npm run tipos` → sin salida de error
- Toda la suite — `npx vitest run` → sin fallas nuevas
- Un PR de prueba tiene su enlace comentado — `gh pr view <N> --comments` → comentario con `.../gestion-ripiera/pr-<N>/`
- El enlace abre en celular (390x844) y compu (1366x768) — skill `capturas` → capturas sin errores de consola
- La raíz sigue andando — skill `capturas` sobre `https://luismarceloescudero-debug.github.io/gestion-ripiera/` → se ve la app
- Al cerrar el PR de prueba la vista se borra — `curl -s -o /dev/null -w "%{http_code}" .../pr-<N>/` → la página manda a la raíz
- Puerto 3000 en la PC — `tools/vista-local.ps1` → `http://localhost:3000` responde 200

## Vuelta atrás

- `git revert <sha del merge>`: vuelve el flujo viejo; el próximo push a `main` publica solo la raíz.

## Dudas

ninguna
