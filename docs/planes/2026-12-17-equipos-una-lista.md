# Plan: Equipos en una sola lista (bloque 3, parte A)

Modo: cambio
Fecha: 2026-12-17
Estado: en curso

## Tarea

Una sola lista de Equipos con chips (Todos, San Juan, Mendoza, Conjuntos, Operativos), «interno + dominio», grupos por prefijo, combustible y checklist por equipo. Parte de la rama del PR 24.

## Carriles

- No se toca: la base de producción (la 0014 sigue sin aplicar: espera el OK textual del dueño), el bot, `datos-reales/` y `privado/`
- Lo visible espera el visto bueno del dueño: el PR queda abierto con capturas y vista previa, sin merge
- El checklist se guarda en el aparato, sin migración; los tests usan datos inventados
- Infraestructura (ex Flota) va en otro PR

| Tope | Máximo |
|---|---|
| Archivos de código por PR | 8 |
| Líneas de código por PR | 300 |
| Intentos por hito | 3 |
| Rondas de revisión | 3 |

## Criterio de término

- Tests nuevos vistos en rojo antes del código — `npx vitest run core/grupos.test.ts` → falla antes, verde después
- Todo en verde — `npx vitest run core supabase tools tests app/src/lib` → sin fallos salvo la conocida de `preparar-despliegue`
- Tipos y app compilan — `npm run tipos` → sin errores
- Capturas en celular y compu — skill `capturas` → archivos en `privado/capturas-equipos-lista/` y visto bueno del dueño
- Entra en sus topes frente al PR 24 — `npm run plan -- medir origin/feat/equipos-conjuntos` → 8 archivos o menos y 300 líneas o menos
- CI verde — `gh pr checks <N> --watch` → pass

## Vuelta atrás

- Código: `git revert <sha>`. No hay cambios de base en este PR.

## Dudas

ninguna
