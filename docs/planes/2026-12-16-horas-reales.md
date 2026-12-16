# Plan: horas reales de la jornada y de cada equipo

Modo: cambio
Fecha: 2026-12-16
Estado: en curso (hitos 1-3 hechos; 4 espera visto bueno, PR 39)

## Tarea

Horas netas de la jornada (sin desayuno ni almuerzo) y de cada equipo, para medir rendimiento real, services y vida útil.

## Carriles

- Spec: `docs/specs/horas-reales.md`
- No se toca: `datos-reales/`, `privado/` (fuera de git); las pantallas Hoy e Historia hasta que el PR 27 esté mergeado
- Migración nueva (0016) se aplica en producción solo con el OK del dueño; la recarga del 15/12 se simula primero
- Los tests usan datos inventados (nombres de prueba)

| Tope | Máximo |
|---|---|
| Archivos de código por PR | 8 |
| Líneas de código por PR | 300 |
| Intentos por hito | 3 |
| Rondas de revisión | 1 |

## Criterio de término

- Los tests nuevos se vieron en rojo antes del código — `npx vitest run core/rendimiento.test.ts tools/partes.test.ts tools/partes-carga.test.ts tests/db/tramos.test.ts` → falla antes, verde después
- Todos los tests y tipos en verde — `npx vitest run` y `npm run tipos` → sin fallos (salvo el de fines de línea de `preparar-despliegue`, conocido)
- El 15/12 recargado — `npx tsx --env-file=.env privado/verificar-tramos-15-12.ts` → jornada neta 11,25 h y VL-09 9,25 h
- Entra en sus topes — `npm run plan -- medir` → 8 archivos o menos y 300 líneas o menos por PR

## Hitos

### 1. Spec y cuentas (core)

- Comprueba: `npx vitest run core/rendimiento.test.ts` → verde

### 2. Base, lector y carga de tramos

- Comprueba: `npx vitest run tools/partes.test.ts tools/partes-carga.test.ts tests/db/tramos.test.ts` → verde

### 3. Recarga del 15/12 (con OK del dueño)

- Comprueba: `npx tsx --env-file=.env privado/verificar-tramos-15-12.ts` → 11,25 h

### 4. App: jornada neta y rendimiento por equipo (capturas y visto bueno)

- Comprueba: `npx vitest run app/src/lib/rendimiento.test.ts` → verde

## Vuelta atrás

- Código: `git revert <sha>`. Base: `drop table tramos; drop type estado_tramo;` (no toca lo demás).

## Dudas

ninguna
