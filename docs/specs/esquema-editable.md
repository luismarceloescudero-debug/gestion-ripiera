# Spec: esquema editable del proceso de la Ripiera

Pedido del dueño (16/12/2026): «HACER UN ESQUEMA NUEVO EN LA APP, QUE SEA EDITABLE, EN POSICIONAMIENTO AL MENOS, Y QUE
PERMITA EDITAR LAS FLECHAS QUE INDICAN DIRECCIÓN; COMO PARA PODER CORREGIR». El esquema del Excel tiene errores.

## Objetivo

Una pantalla «Esquema» donde el dueño ve el proceso (Pozo → tolvas Dibacco PA04/PA07 → zarandas → trituradora, lavado
de arena con 3 tornillos y piletas → acopios) y lo corrige él mismo.

## Criterio de éxito (medible)

1. Cada caja se arrastra con el dedo (celular) o el mouse (compu) y queda donde se suelta.
2. «Agregar flecha»: tocar la caja de origen y después la de destino crea la flecha.
3. Cada flecha se puede invertir y borrar (desde el punto del medio de la flecha o desde la lista de flechas).
4. Lo cambiado sigue ahí al volver a abrir la app en el mismo aparato.
5. «Volver al original» deja el esquema como lo armó la app (pide confirmar con un segundo toque).

## Invariantes (tests en `app/src/lib/esquema.test.ts`)

- Una flecha nunca une una caja consigo misma.
- Nunca hay dos flechas con el mismo origen y destino.
- Invertir A→B cuando ya existe B→A no hace nada (no se duplica).
- Ninguna caja queda fuera del lienzo.
- Lo guardado roto o de otra versión se ignora y se muestra el original; las flechas a cajas que no existen se descartan.

## Casos borde

- Pantalla angosta: el lienzo se achica entero para entrar a lo ancho; arrastrar respeta la escala.
- Arrastrar una caja no mueve la página.

## Fuentes

- `Downloads/ESQUEMA RIPIERA FV.xlsx` (versión del 16/12 13:51, una hoja «Diagrama de masas + piletas»).
- Estructura confirmada por el dueño el 15/12 (ver memoria del proyecto y `privado/continuidad.md`).

## Fuera de esta versión

- Guardar en la base para verlo igual en todos los aparatos (necesita migración y OK del dueño).
- Agregar o renombrar cajas, cambiar el rótulo de una flecha.
