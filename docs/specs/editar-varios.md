# Spec: /editar varios datos a la vez

Pedido del dueño (20/11/2026): "editar varios datos a la vez, y no de a uno".

## Objetivo
Dentro de `/editar`, al tocar **✏ Editar dato** de un registro (servicio, persona, equipo, receta), el administrador puede escribir
**varios datos en un solo mensaje** (uno por línea, `Dato: valor`) y confirmar **una sola vez**.

## Formato
- Una línea por dato: `Nombre: Ana Pérez` / `DNI: 12.345.678` / `Teléfono: 261 555-1234` / `Cargo: chofer`.
- El nombre del dato es el que se ve en los botones (sin importar mayúsculas ni tildes: `telefono` vale). También acepta `=` en lugar de `:`.
- Para dejar vacío un dato opcional: `Cargo: -` o `Cargo: vacío`.
- Se mantiene el camino viejo: tocar el botón de **un** dato y escribir su valor.

## Criterios de éxito (medibles)
1. Un mensaje con 4 líneas válidas -> una sola pantalla de confirmación con los 4 cambios (antes → después); un solo SÍ los guarda.
2. Se guarda todo o nada: una transacción; si falla (p. ej. DNI duplicado) no cambia ningún dato.
3. Queda **un** registro en `cambios_admin` por cambio de persona/registro, con `antes` y `despues` de todos los campos cambiados.
4. Si algún dato falla (campo desconocido, repetido, valor inválido, obligatorio vacío) se muestran **todos los errores juntos** y no se guarda nada ni se pasa a confirmar; el estado queda esperando una nueva escritura.
5. Los campos que no cambian (mismo valor) se ignoran; si no queda ninguno, se avisa "no cambia nada".
6. DNI y teléfono se muestran enmascarados (últimos 3 / 4) también en la confirmación y en los errores.

## Invariantes (tests)
- Solo administradores (el permiso lo comprueba `handler.ts` en cada paso; no cambia).
- Lo escrito en `/editar` sigue sin guardarse en `mensajes_originales` (decisión 3.6).
- CORREGIR descarta todo sin tocar nada.
- Un mismo dato repetido en el mensaje es error (no se adivina cuál vale).
- Un texto sin ningún `Dato: valor` reconocible repite la pregunta con un ejemplo, sin romper.

## Casos borde
Líneas en blanco (se ignoran); valores con `:` adentro (se corta en el primero); dato obligatorio con valor vacío (error);
persona borrada mientras se escribe (vuelve a la lista con aviso).

## Fuentes
Decisiones 3.x en `docs/decisiones.md`; código en `core/editar.ts` (parseo) y `supabase/functions/telegram-bot/editar.ts` (conversación).
