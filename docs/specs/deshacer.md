# Spec: /deshacer en el bot

Pedido del dueño (16/12/2026): «agregar comando para borrar últimos cambios». Origen: la carga de prueba de `/viajes`
(VL-10, Pozo → Zaranda, 56 viajes) que hubo que borrar a mano en la base.

## Objetivo

Que quien cargó algo por el bot lo pueda borrar solo, sin tocar la base, y que quede constancia.

## Cómo se usa

1. La persona escribe `/deshacer`.
2. El bot muestra lo último que guardó **esa persona** hoy, por ejemplo
   «Lo último que guardaste: 56 viajes de VL-10 (Pozo → Zaranda: 56), 16/12. ¿Lo borro?» con botones SÍ / NO.
3. Con SÍ lo borra y avisa «Borrado: …». Con NO no toca nada. Un nuevo `/deshacer` ofrece la carga anterior de hoy.

## Qué cubre

Cada vez que el bot guarda, anota la **carga** en una tabla nueva `cargas_bot` (migración `0017`): quién, cuándo, un
resumen y la lista de filas que tocó, con cómo estaban antes y cómo quedaron.

- `/viajes`: filas de `movimientos` nuevas o reemplazadas (al reemplazar vuelve la cantidad anterior).
- `/flota`: `registros_equipo` y, en una rotura, las novedades abiertas o cerradas en `novedades_equipo`.
- Partes (`/jornada` y texto libre): `jornadas`, `produccion`, `despachos`, `stock_diario`, `paradas`, `consumos`,
  `novedades_equipo` y `requerimientos`.
- Queda para después: `/editar`, `/importar` e `/invitar` (son de administradores y ya dejan rastro en `cambios_admin`).

## Criterio de éxito (medible)

- Después de `/deshacer` + SÍ, las tablas quedan exactamente como antes de esa carga (test con la base en memoria).
- Una carga de otra persona nunca se ofrece ni se borra.
- Una carga de ayer o anterior no se ofrece (solo las de hoy, hora de Mendoza).
- El borrado queda en `cargas_bot.deshecha_en` y en `cambios_admin` (acción `deshacer`, con las filas borradas).

## Invariantes (son tests)

- Todo o nada: si una fila ya no está como la dejó la carga (otra carga o alguien la cambió después), no se borra nada
  y el bot avisa «eso ya lo cambió otra carga después; pedile al administrador».
- Una jornada creada por la carga se borra solo si quedó vacía (sin producción, despachos, paradas ni consumos de otras
  cargas): `jornadas` borra en cascada.
- Un doble toque en SÍ deshace una sola vez.
- Deshacer no borra nada que la carga no haya creado.

## Casos borde

- Sin cargas de hoy: «No tenés cargas de hoy para deshacer».
- La carga ya deshecha no vuelve a ofrecerse.
- `/viajes` que reemplazó una cantidad: deshacer devuelve la cantidad anterior, no borra la fila.
- Rotura que cerró una novedad abierta: deshacer la vuelve a abrir.

## Fuentes

- `supabase/functions/telegram-bot/guardar.ts`, `flota.ts`, `handler.ts`; `supabase/migrations/0001`, `0006`, `0007`.
