# Plan: reglas del dueño para el chat viejo y consultas por autor

Modo: cambio
Fecha: 2026-12-16
Estado: en curso

## Tarea

Leer el chat viejo con las reglas del dueño del 15/12 y que lo que no se entiende salga en una lista de consultas por autor.

## Carriles

- No se toca: `app/`, el bot, `datos-reales/` y `privado/` (nunca salen del repo; ahí van el HTML de consultas y la propuesta de carga)
- La base NO se cambia: la simulación es sin planta (`npm run chat partes <ruta>`); `partes-cargar` y la migración del material `crudo` esperan el OK del dueño
- Reglas (dueño, 15/12): paladas sin material = crudo; la batea NUNCA es producción (va a consultas: ¿es despacho?); ripio sin medida = 6/25 sin aviso; parada sin hora = hora del mensaje, salvo publicada al final del turno (consulta); regador VW = MX-89, Scania = MX-63; no se descarta nada
- Las paladas «con la cargadora» siguen siendo movimientos sin cargar (decisión del 09/12), no producción
- Los tests usan datos inventados

| Tope | Máximo |
|---|---|
| Archivos de código por PR | 8 |
| Líneas de código por PR | 300 |
| Intentos por hito | 3 |
| Rondas de revisión | 1 |

## Criterio de término

- Los tests nuevos se vieron en rojo antes del código — `npx vitest run tools/partes.test.ts tools/partes-carga.test.ts tools/consultas.test.ts` → falla antes, verde después
- Todos los tests y tipos en verde — `npx vitest run` y `npm run tipos` → sin fallos (salvo el de fines de línea de `preparar-despliegue`, conocido)
- El chat viejo da menos avisos que antes — `npm run chat partes datos-reales/chat-whatsapp.txt` → menos de 445 avisos y cada cosa sin cargar en la lista de consultas
- Entra en sus topes — `npm run plan -- medir` → 8 archivos o menos y 300 líneas o menos

## Vuelta atrás

- Código: `git revert <sha>`.
- Base (cuando se aplique la migración): `delete from materiales where nombre = 'crudo'` si ninguna fila lo usa.

## Dudas

ninguna
