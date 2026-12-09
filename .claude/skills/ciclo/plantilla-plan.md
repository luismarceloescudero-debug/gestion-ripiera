# Plan: <nombre corto>

Modo: cambio
Fecha: AAAA-MM-DD

<!-- Modo: "cambio" (modificar lo que existe) o "desde-cero" (pantalla, módulo o app nueva). -->

## Tarea

<qué tiene que existir o pasar, en una línea y en palabras del dueño>

<!-- Sin "paso 1, paso 2": el cómo lo decide quien ejecuta. Sin techo: lo mejor que se pueda conseguir, aunque sea reescribir en otro lenguaje. -->

## Carriles

- No se toca: <carpeta, archivo, dato o comportamiento>

<!-- Podés bajar un tope, nunca subirlo: los máximos viven en tools/revisar-plan.ts (TOPES). -->
| Tope | Máximo |
|---|---|
| Archivos de código por PR | 8 |
| Líneas de código por PR | 300 |
| Intentos por hito | 3 |
| Rondas de revisión | 3 |

## Criterio de término

<!-- No se termina hasta que cada línea muestre su salida. Es la forma en que el trabajo se verifica solo. -->
- <qué se ve> — `<comando>` → <salida esperada>

## Primera versión

<!-- Solo en modo desde-cero: hasta 3 funciones; lo demás, para después. Borrala en modo cambio. -->
- <función 1>

## Hitos

<!-- Opcional en modo cambio (hasta 5, cuando el trabajo no entra en un PR). Obligatorio en desde-cero: cada hito es una fase con su PR (hasta 6). -->
### 1. <nombre del hito>

- Comprueba: `<comando>` → <salida esperada>

## Vuelta atrás

- <cómo se deshace: `git revert <sha>`, redeploy anterior, etc.>

## Dudas

ninguna
<!-- Una duda abierta se escribe [DUDA: ...] y frena el plan hasta resolverla. -->
