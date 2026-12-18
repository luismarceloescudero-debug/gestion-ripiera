# Spec: Infraestructura (ex Flota), bloque 3 parte B

Fecha: 2026-12-17 · Pedido del dueño: «Flota → Infraestructura: plantas Dibacco PA04 y PA07, tolvas, cintas transportadoras y
bandas (tipo, medidas), zarandas, trituradora, tornillos de lavado y motores (características)». Y el 17/12: «que no espere y
ponga medidas de referencia editables, al igual de características de motores, etc.».

## Objetivo
Una pantalla «Infraestructura» con lo fijo de la Ripiera (no los camiones y máquinas, que están en Equipos), con **valores de
referencia ya cargados** que el dueño corrige en la app. Cada dato dice si es «referencia» (puesto por nosotros, típico del
rubro, **no medido**) o «editado» (lo cambió el dueño).

## Datos (`core/infraestructura.ts`)
- Grupos: Plantas (PA04 DB600, PA07 DB900, del esquema), Tolvas, Cintas y bandas, Zarandas, Trituradora, Tornillos de lavado, Motores.
- Tornillos: capacidad 110 / 110 / 180 m3 por turno **del esquema del dueño** (fuente «esquema»); mallas 6 y 25 mm de las zarandas, también del esquema.
- Todo lo demás (anchos de cinta, largos, velocidades, potencias, polos, tensión) es **referencia típica**, no medida de la Ripiera.
- Cada campo: `clave`, `etiqueta`, `unidad`, `ref` y `fuente` («referencia» o «esquema»).

## Cómo se edita
- Se guarda **en el aparato** (AsyncStorage, como el esquema editable, PR 28): sin migración. Lo corregido en el celular no se ve en la compu.
- Si el dueño borra el valor o lo deja igual a la referencia, el dato vuelve a «referencia». Un botón «Volver a la referencia» por elemento.
- Si después quiere verlo igual en todos lados: tabla nueva con RLS + `cambios_admin` (migración con su OK).

## Criterio de éxito (medible)
- `valorDe` devuelve el valor de referencia si no hay edición y el editado si lo hay, con la marca `editado`.
- `editar` guarda, y con vacío o con el mismo valor de referencia borra la edición; no toca otros campos.
- `leerEdiciones` ignora JSON roto o valores que no son texto.
- Todos los elementos tienen id único, al menos un campo, y cada campo `ref` no vacío y `fuente` válida.
- Todos los grupos pedidos por el dueño tienen al menos un elemento.

## Invariantes
1. Nunca se muestra una referencia sin la marca «referencia».
2. Editar un elemento no cambia otro.

## Equipos: lo que pasa con lo viejo de Flota
Km, horas y último service (lo que cargaba el bot con /flota) pasan a la tarjeta de cada equipo en Equipos.
