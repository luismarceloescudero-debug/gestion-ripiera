# Plan: chat de Producción Planta (exportado el 09/12)

Modo: cambio
Fecha: 2026-12-09
Estado: en curso

## Tarea

«Sumo chat exportado de la producción diaria»: que el chat nuevo entre completo a la base, sin repetir personas ni mensajes.

## Carriles

- No se toca: `core/`, `app/`, `supabase/` (ni migraciones ni la función del bot) y lo que ya está cargado en la base
- `datos-reales/` y `privado/` nunca salen del repo; los tests usan nombres y números inventados, nunca copiados del chat
- Las claves de `.env` nunca se imprimen; los comandos que la usan se corren con `--env-file` al `.env` de la carpeta principal
- Producción: cargar el chat en Supabase espera el OK del dueño, después de mostrarle qué se va a cargar con la prueba sin guardar
- El chat viejo (formato `5/2/2026, 9:47 p. m.`) se sigue leyendo igual: sus tests no cambian

| Tope | Máximo |
|---|---|
| Archivos de código por PR | 3 |
| Líneas de código por PR | 120 |
| Intentos por hito | 3 |
| Rondas de revisión | 1 |

## Criterio de término

- Los tests nuevos se vieron en rojo antes del código — `node node_modules/vitest/vitest.mjs run tools/importar-chat.test.ts tools/chat-crudo.test.ts` → falla antes, verde después
- Todos los tests y tipos en verde — `npm test` y `npm run tipos` → sin fallos
- La prueba sin guardar dice qué entraría — `npm run chat simular <ruta del chat>` → mensajes leídos, nuevos y personas nuevas, sin escribir en la base
- El chat real entra sin personas repetidas — `npm run chat simular` sobre el chat del 09/12 → 0 personas nuevas
- La carga real, con el OK del dueño — `npm run chat cargar <ruta del chat>` → los mismos nuevos que la prueba; repetirla → `Nuevos: 0`
- Entra en sus topes — `npm run plan -- medir` → 3 archivos o menos y 120 líneas o menos

## Vuelta atrás

- Código: `git revert <sha>`.
- Datos: los mensajes cargados quedan con `estado = 'importado'` y `recibido_en` entre el 17/11/2026 y el 09/12/2026; se borran con un `delete` filtrado por esas fechas y ese estado (con el OK del dueño).

## Dudas

ninguna
