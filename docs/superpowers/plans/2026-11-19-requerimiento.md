# Plan: requerimiento de plantas de hormigón y app (trabajos 3 y 4)

Spec: `docs/superpowers/specs/2026-11-19-requerimiento-design.md`. TDD: test rojo, código, test verde, commit. Tests de a un archivo: `bash privado/correr.sh <archivo>`.

1. **core/requerimiento.ts** + test: `M3_POR_VIAJE`, `armarRequerimiento` (último informe gana, receta, redondeo), `viajesProducidos`, `compararConProduccion`, `parsearM3PorM3`.
2. **Intérprete**: evento `requerimiento` (validación, concepto, fecha) en `core/interprete.ts` + test.
3. **Migración 0008** + `politicas.sql` + test de base (PGlite): tablas, restricciones, RLS, receta única.
4. **guardar.ts**: guarda requerimientos (sin planta de la ripiera si solo hay de esos) + test.
5. **handler.ts / requerimiento.ts (bot)**: salta "¿de qué planta?", describe el evento, responde con el cálculo o el aviso de recetas vacías, `/requerimiento` + test de flujo. Sumar archivos a `tools/preparar-despliegue.ts`.
6. **/editar → Recetas de hormigón** (`core/editar.ts`, `editar.ts`) + tests.
7. **App**: `core/informe-chat.ts` (puro, anónimo), `Consultas.requerimiento` y `Consultas.chat` (Supabase y demo), pantallas y pestañas + tests de `app/src/lib`.
8. Revisión final con un solo agente `code-reviewer` → pasada de arreglos con test primero.
9. `base` y `bot` en la base real, docs (`mapa`, `despliegue`, `decisiones`, `continuidad`), push al PR 1.
