# Spec: Equipos con estado y conjuntos tractor + acoplado

Fecha: 2026-12-16 · Pedido del dueño (15/12/2026): «equipos, ver operativos» y «mostrar conjunto TR + BA».

## Objetivo

Ver de un vistazo qué equipo anda, cuál está en taller o fuera de servicio, qué tractor va con qué acoplado y qué
equipos quedan libres para armar otro conjunto.

## Modelo (cómo funciona en la ripiera)

- Cada tractor (TR) tiene un **acoplado asignado**: una batea (BA, áridos) o el semi tanque de agua (ST-01). No es fijo.
- Si un equipo del conjunto queda **fuera de servicio o de baja**, el otro queda **disponible**. Si está en taller, el
  conjunto sigue armado pero **incompleto**.
- Tolvas de cemento (TO): fuera de la app (decisión final del dueño, 15/12).
- Cada guía de Telegram dirá qué acoplado viajó de verdad: **no se hace ahora**. Queda lugar: una tabla aparte de viajes
  por guía (fecha, tractor, acoplado) que se compara con `conjuntos` por fecha (`desde`/`hasta`).

## Datos

- **Estado de cada equipo** (se reusa lo que existe, sin columna nueva de estado):
  - `novedades_equipo` abierta (`cerrada_en` nula): `en_reparacion` = en taller, `fuera_de_servicio`; fecha = `abierta_en`,
    nota = `nota` (ej. «reparado, falta el pago»).
  - Baja: `equipos.activo = false` con fecha nueva `equipos.baja_en`. Inactivos sin fecha de baja no se muestran (como hoy).
  - Sin novedad abierta: operativo.
- **Columnas nuevas en `equipos`**: `ejes int`, `baja_en date` (`capacidad` ya viene de la 0012; se agrega si falta).
- **Tabla nueva `conjuntos`**: `tractor_id`, `acoplado_id`, `chofer` (texto, como `despachos.chofer`), `desde`, `hasta`
  (nula = vigente), `nota`. Un tractor y un acoplado tienen como mucho **un conjunto vigente**.
- **Función `cambiar_conjunto(tractor, acoplado, chofer, desde, persona)`**: cierra el conjunto vigente del tractor y el
  del acoplado (`hasta = desde` nuevo), abre el nuevo y anota todo en `cambios_admin`. Nunca borra ni pisa. Si el
  conjunto vigente ya es igual, no hace nada. La app solo lee; la función la usan el script de carga y, después, el bot.

## Qué muestra la app (pantalla Equipos)

- Vista **Equipos**: cada equipo con su estado (Operativo / En taller desde dd/mm / Fuera de servicio desde dd/mm /
  Baja desde dd/mm) y la nota. Filtros: Todos, **Solo operativos**, Con problemas, San Juan, Mendoza.
- Vista **Conjuntos**: cada tractor con dominio y ejes («2 + 3 = 5 ejes»), chofer y acoplado (dominio, ejes, capacidad).
  Etiqueta **Completo** (los dos operativos) o **Incompleto** (con el motivo). Debajo, **Disponibles**: tractores y
  acoplados sin conjunto, o cuyo compañero está fuera de servicio o de baja, cada uno con su estado.

## Criterio de éxito (medible)

- Con datos inventados, `armarConjuntos` da: completo, incompleto por taller, disponible por compañero fuera de servicio,
  tractor sin acoplado, acoplado sin tractor; ejes sumados; tolvas y otros equipos fuera.
- `cambiar_conjunto` deja la historia (`desde`/`hasta`) y una fila por cambio en `cambios_admin`; repetirla con lo mismo
  no agrega nada; dos conjuntos vigentes para el mismo tractor o acoplado son imposibles (índice único).
- Desde la app (`authenticated`) se lee `conjuntos` y no se escribe.

## Invariantes (son tests)

1. Nunca se borra un conjunto: cambiar cierra el anterior con `hasta`.
2. Un tractor o un acoplado no está en dos conjuntos vigentes.
3. Tractor y acoplado no pueden ser el mismo equipo; `hasta >= desde`.
4. Datos reales (choferes, dominios) nunca en git: la carga vive en `privado/`.

## Casos borde

- Equipo del conjunto que no existe en `equipos` (ej. ST-01, TR-26): el script de carga lo avisa y no lo inventa.
- Compañero en taller: conjunto incompleto, el otro **no** queda disponible.
- Tractor en un conjunto con acoplado de baja: el tractor aparece en disponibles y el conjunto como incompleto.
- Ejes desconocidos: se muestra «ejes sin dato», sin sumar.

## Fuentes

`privado/conjuntos-tr-2026-12-15.md` (sección «CONJUNTOS CONFIRMADOS» y «DECISION FINAL»), planilla «Equipos HSV SJ-MZA
2026» del 26/11 (estados). Ninguna se copia al repo.
