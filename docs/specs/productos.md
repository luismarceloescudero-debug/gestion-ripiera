# Spec: gestionar productos (agregar, editar, quitar)

Pedido del dueño (17/12/2026): «podemos agregar que se cargue un nuevo producto? agregar, editar, quitar, etc».

## Dónde se gestiona (decisión)

En el **bot, dentro de `/editar`**, como una sección más: «Productos». Es donde ya se gestionan equipos, personal y recetas
(con confirmación SÍ/CORREGIR y registro en `cambios_admin`). La app web solo lee (las pantallas de datos no escriben en la
base), así que no lleva cambios visibles: sigue mostrando los productos por nombre y suma las toneladas con la conversión nueva.

## Cómo está hoy

Tabla `materiales(id, nombre unique, unidad_base)`. La usan `produccion`, `despachos`, `stock_diario`, `previsto` y
`movimientos` (todas con `material_id`). La conversión paladas/m3 → tn está **fija** en la función `tn_de`
(palada = 2 m3; 1,55 tn/m3) y la usa `resumen_diario`.

## Qué se agrega

Migración `0018_productos.sql` (NO se aplica en producción sin OK del dueño):
- `materiales.activo boolean default true`: «quitar» = dar de baja, nunca borrar.
- `materiales.tn_por_m3` y `materiales.m3_por_palada` (opcionales; vacío = 1,55 y 2, o sea nada cambia para los existentes).
- índice único por nombre sin mayúsculas ni espacios de más.
- `tn_de(cantidad, unidad, tn, material_id)`: usa la conversión del producto; la de 3 parámetros queda igual.
  `resumen_diario` pasa a usar la nueva (se reemplaza la línea que suma, sin copiar la función a mano).

Bot: sección «Productos» en `/editar` con lista (los inactivos con ⏸), Agregar, Editar dato, Quitar y Reactivar.
Datos: Nombre (obligatorio), Toneladas por m3 (opcional), m3 por palada (opcional).

## Criterios de éxito (medibles, cada uno es un test)

1. El menú de `/editar` ofrece «Productos» y la lista muestra los 9 sembrados y Agregar.
2. Agregar «Grancilla» (con confirmación) crea el producto en minúscula, activo, con registro en `cambios_admin`.
3. Nombre repetido (aunque cambie mayúscula, espacios o tilde) se rechaza y no guarda.
4. Toneladas por m3 y m3 por palada: aceptan coma; rechazan 0, negativos y texto.
5. Editar el nombre o la conversión funciona y deja registro; la conversión editada cambia `tn_de` (4 parámetros) y
   `resumen_diario.tn_producidas`.
6. Quitar deja `activo = false` sin borrar; Reactivar lo devuelve. Un producto quitado **sigue** sirviendo para guardar
   partes viejos y sus filas no se tocan.
7. Con producción o despachos cargados, borrar la fila de `materiales` falla (la base lo impide); el bot nunca borra.

## Invariantes

- Los 9 productos existentes quedan con la misma conversión y las mismas toneladas que antes (test con valores de hoy).
- Los alias del lector del chat (`tools/partes.ts`) no se tocan.
- La conversión por defecto sigue en un solo lugar (la función `tn_de`).

## Fuera de alcance (a propósito)

- Que el **lector del chat** reconozca un producto nuevo por nombre: hoy sus alias están en el código. Un producto nuevo
  se carga igual por el bot (`/jornada`, `/viajes`, texto libre, que buscan el nombre en la base). Queda como siguiente paso.
- Pantalla de la app para editar productos.
