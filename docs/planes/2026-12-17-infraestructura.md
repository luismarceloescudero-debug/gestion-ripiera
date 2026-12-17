# Plan: Infraestructura (ex Flota), bloque 3 parte B

Modo: cambio
Fecha: 2026-12-17
Estado: en curso

## Tarea

La pestaña Flota pasa a «Infraestructura»: plantas Dibacco PA04 y PA07, tolvas, cintas y bandas, zarandas, trituradora, tornillos de lavado y motores, con valores de referencia editables (marcados «referencia» hasta que el dueño los cambie). Km, horas y service de Flota pasan a la tarjeta de cada equipo.

## Carriles

- No se toca: la base de producción, el bot, `datos-reales/` y `privado/`
- Los valores de referencia son típicos del rubro, no medidos: siempre con la marca «referencia»
- Se guardan en el aparato, sin migración
- Lo visible espera el visto bueno: el PR queda abierto con capturas y vista previa, sin merge
- Parte de la rama del PR de Equipos (parte A)

| Tope | Máximo |
|---|---|
| Archivos de código por PR | 8 |
| Líneas de código por PR | 300 |
| Intentos por hito | 3 |
| Rondas de revisión | 3 |

## Criterio de término

- Tests nuevos vistos en rojo antes del código — `npx vitest run core/infraestructura.test.ts` → falla antes, verde después
- Todo en verde — `npx vitest run tools supabase core tests` → sin fallos salvo la conocida de `preparar-despliegue`
- Tipos y app compilan — `npm run tipos` → sin errores
- Capturas en celular y compu — skill `capturas` → archivos en `privado/capturas-infraestructura/` y visto bueno del dueño
- Entra en sus topes frente a la parte A — `npm run plan -- medir claude/equipos-una-lista` → 8 archivos o menos y 300 líneas o menos
- CI verde — `gh pr checks <N> --watch` → pass

## Vuelta atrás

- Código: `git revert <sha>`. No hay cambios de base.

## Dudas

ninguna
