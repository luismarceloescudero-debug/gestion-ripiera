# Plan: /viajes con origen y destino

Modo: cambio
Fecha: 2026-12-16
Estado: en curso

## Tarea

Que cada viaje del volcador diga de dónde sale y adónde va (Pozo es origen del crudo; Zaranda es producción del día).

## Carriles

- No se toca: `app/`, `datos-reales/`, `privado/`; el bot desplegado se redespliega solo con el OK del dueño
- Movimientos (dueño, 16/12): Pozo -> Zaranda o Acopio de crudo; Acopio de crudo -> Zaranda; Acopio de arena común (excedente que no se pudo lavar) -> Reproceso por una Dibacco desviando la banda al triturador; Lavado -> Acopio de arena lavada para bateas; Piletas (barro) -> Rechazo / escombrera; Destape -> Rechazo / escombrera
- Grilla = parrilla de descarga de las Dibacco (filtra por tamaño): descargar en la grilla es llevar a la zaranda
- La trituradora la usan PA04 y PA07 (corrección del dueño, 16/12): aparece en las paradas de las dos
- En `movimientos`: `interno` = camión (columna nueva, migración 0015), `origen` y `destino` = lugares; lo viejo queda con `origen = 'sin dato'`
- Que Zaranda cuente como producción del día 50/50 entre las Dibacco se muestra en la app: tarea aparte (lleva capturas y visto bueno)
- Los tests usan datos inventados

| Tope | Máximo |
|---|---|
| Archivos de código por PR | 8 |
| Líneas de código por PR | 300 |
| Intentos por hito | 3 |
| Rondas de revisión | 1 |

## Criterio de término

- Los tests nuevos se vieron en rojo antes del código — `npx vitest run core/viajes.test.ts supabase/functions/telegram-bot/flujo-viajes.test.ts tools/partes.test.ts tools/partes-carga.test.ts core/checklist.test.ts tests/db/viajes-origen.test.ts` → falla antes, verde después
- Todos los tests y tipos en verde — `npx vitest run` y `npm run tipos` → sin fallos (salvo el de fines de línea de `preparar-despliegue`, conocido)
- Entra en sus topes — `npm run plan -- medir` → 8 archivos o menos y 300 líneas o menos

## Vuelta atrás

- Código: `git revert <sha>`. Base: `update movimientos set origen = interno where interno is not null and origen = 'sin dato'` y `alter table movimientos drop column interno`.

## Dudas

ninguna
