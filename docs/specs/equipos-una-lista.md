# Spec: Equipos en una sola lista (bloque 3, parte A)

Fecha: 2026-12-17 · Pedido del dueño (17/12): «Equipos y Conjuntos no deberían estar juntos; que Conjuntos sea parte del
filtro: Equipos; Todos; San Juan, Mendoza; Conjuntos; Operativos, etc.» Retoma el PR 24 (migración 0014, sin aplicar).

## Objetivo
Una sola lista de equipos con chips de filtro arriba. Cada equipo se lee «interno + dominio» (MX-63 OXZ911; CF-27 sin dominio).
La lista está agrupada y trae, por equipo, la última carga de combustible y el check list de hoy.

## Qué muestra
- Tres filas de chips que se **combinan** (cambio del 17/12, a pedido del dueño; arranca en Todos): **Lugar** (Todos · Mendoza · San Juan), **Tipo** (Todos · Conjuntos · y una familia por cada grupo que haya: Tractores, Bateas, Cargadoras frontales, Volcadores, Regadores…) y **Estado** (Todos · Operativos · En taller · Fuera de servicio · De baja). Sin pestañas «Equipos / Conjuntos».
- Grupos, en este orden: **TR+BA, TR+TO** (conjuntos armados, con chofer y ejes), **TR, BA, TO** (sueltos), **CF, EX, GE, VL, MX, TP, CH, CM**; lo que no entra en ninguno va a «Otros».
- Los grupos salen del prefijo del interno. **MX-63 y MX-89 son regadores de agua** (cambiaron de función): van al grupo «Agua (regadores)», no a MX. Es una tabla chica (`FUNCION_ACTUAL`) fácil de cambiar.
- Tipo **Conjuntos**: solo conjuntos, sin sueltos. Tipo = una familia: solo ese grupo (Tractores/Bateas/Tolvas muestran todos, también los que están en un conjunto). **CF son cargadoras frontales**, no camionetas. Estado **Operativos**: conjuntos completos y equipos operativos; **En taller / Fuera de servicio / De baja**: cada equipo suelto (sin agrupar en conjuntos). Lugar: por la ubicación del equipo (del tractor, en un conjunto; si el conjunto no entra por eso, su acoplado aparece suelto).
- **Combustible**: última carga (litros y fecha) y litros de los últimos 30 días, de `registros_equipo` (lo carga el bot con /flota). Solo lectura.
- **Check list de hoy** (cambio del 18/12, plan `docs/planes/2026-12-18-checklist-equipos.md`, T5): ya no se tilda en la app ni se guarda en el aparato. Lo carga el chofer con su enlace personal y la app **solo lo lee** de la vista `checklist_del_dia`: «Check list de hoy: 06:12 ✓», «06:12 ⚠️ 1 falla» o «sin check list». Si la tabla todavía no existe en la base (migración 0022 sin aplicar) se ve «sin check list», no un error. Texto en `app/src/lib/checklist-vista.ts`.

## Criterio de éxito (medible)
- `etiquetaEquipo` da «MX-63 OXZ911» con dominio y «CF-27» sin dominio (o con dominio vacío).
- `grupoDe`: TR-1→TR, BA-3→BA, TO-2→TO, CF-27→CF, MX-63 y MX-89→Agua, el resto por prefijo, desconocido→Otros.
- `armarLista` con datos inventados: un TR con BA y otro con TO forman «TR+BA» y «TR+TO»; los sueltos quedan en TR/BA/TO; filtro Conjuntos, Operativos y ubicación como arriba; ningún equipo se repite ni se pierde.
- `resumenCombustible`: última carga y suma de 30 días; sin cargas → null.
- Check list: sin dato dice «sin check list», nunca «todo bien»; con falla dice ⚠️ y cuántas; la tabla que falta da «sin check list» (tests en `app/src/lib/checklist-vista.test.ts`).

## Invariantes (son tests)
1. Cada equipo aparece exactamente una vez en la lista (sin filtro), dentro de un conjunto o suelto.
2. Un conjunto nunca queda partido entre dos grupos.
3. Sin dominio no se muestra «null» ni espacios sobrantes.

## Casos borde
- Conjunto con equipo de otra ubicación: se muestra por la ubicación del tractor.
- TO sin conjunto: grupo TO. Tolvas de cemento ahora SÍ entran (el dueño lo pidió el 17/12; antes quedaban fuera).
- Equipos con prefijo nuevo: «Otros», sin romper.

## Fuera de esta parte
«Infraestructura» (ex Flota): parte B, PR aparte, con la spec `docs/specs/infraestructura.md`.
