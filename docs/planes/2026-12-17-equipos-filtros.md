# Plan: Equipos con tres filtros que se combinan

Modo: cambio
Fecha: 2026-12-17
Estado: en curso

## Tarea

Equipos arranca en Todos y se filtra por Lugar (Mendoza, San Juan), Tipo (Conjuntos o familia) y Estado (operativos, en taller, fuera de servicio, de baja), combinables.

## Carriles

- No se toca: la base de producción, el bot, `datos-reales/` y `privado/`
- Sin migración; solo la pantalla Equipos y `core/grupos.ts`
- CF son cargadoras frontales (no camionetas)
- Lo visible espera el visto bueno: el PR queda abierto con capturas, sin merge
- Parte de la rama de Infraestructura (parte B)

| Tope | Máximo |
|---|---|
| Archivos de código por PR | 8 |
| Líneas de código por PR | 300 |
| Intentos por hito | 3 |
| Rondas de revisión | 3 |

## Criterio de término

- Tests nuevos vistos en rojo antes del código — `npx vitest run core/grupos.test.ts` → falla antes, verde después
- Todo en verde — `npx vitest run tools supabase core tests` → sin fallos salvo la conocida de `preparar-despliegue`
- Tipos y app compilan — `npm run tipos` → sin errores
- Capturas en celular y compu — skill `capturas` → visto bueno del dueño
- Entra en sus topes — `npm run plan -- medir claude/infraestructura` → 8 archivos o menos y 300 líneas o menos
- CI verde — `gh pr checks <N> --watch` → pass

## Vuelta atrás

- Código: `git revert <sha>`. No hay cambios de base.

## Dudas

ninguna
